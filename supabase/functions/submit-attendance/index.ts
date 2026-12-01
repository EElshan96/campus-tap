import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };

function base64urlDecode(str: string): Uint8Array {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyToken(token: string, secret: string): Promise<Record<string, unknown> | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const enc = new TextEncoder();
  const data = `${parts[0]}.${parts[1]}`;
  const signature = base64urlDecode(parts[2]);
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
  );
  const valid = await crypto.subtle.verify("HMAC", key, signature, enc.encode(data));
  if (!valid) return null;

  const payload = JSON.parse(new TextDecoder().decode(base64urlDecode(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) return null;
  return payload;
}

function distanceInMeters(
  firstLatitude: number,
  firstLongitude: number,
  secondLatitude: number,
  secondLongitude: number,
): number {
  const earthRadiusMeters = 6371000;
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(secondLatitude - firstLatitude);
  const longitudeDelta = toRadians(secondLongitude - firstLongitude);
  const firstLatitudeRadians = toRadians(firstLatitude);
  const secondLatitudeRadians = toRadians(secondLatitude);
  const a = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitudeRadians) * Math.cos(secondLatitudeRadians) * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Simple in-memory rate limiting (per function instance)
const rateLimits = new Map<string, { count: number; resetAt: number }>();
function isRateLimited(sessionId: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(sessionId);
  if (!entry || entry.resetAt < now) {
    rateLimits.set(sessionId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  entry.count++;
  return entry.count > 30;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, student_id, student_name, latitude, longitude } = await req.json();

    if (!token || !student_id) {
      return new Response(JSON.stringify({ error: 'token and VUnet ID are required' }), {
        status: 400, headers: jsonHeaders,
      });
    }

    if (!/^[a-zA-Z0-9]{1,20}$/.test(student_id)) {
      return new Response(JSON.stringify({ error: 'Invalid VUnet ID format. Use alphanumeric characters only (max 20).' }), {
        status: 400, headers: jsonHeaders,
      });
    }

    const cleanName = student_name ? String(student_name).slice(0, 100).replace(/[<>&"']/g, '') : null;
    const parts = token.split('.');
    if (parts.length !== 3) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), { status: 400, headers: jsonHeaders });
    }

    let rawPayload: Record<string, unknown>;
    try {
      const decoded = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
      rawPayload = JSON.parse(decoded);
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid token' }), { status: 400, headers: jsonHeaders });
    }

    const sessionId = rawPayload.session_id as string;
    if (!sessionId) {
      return new Response(JSON.stringify({ error: 'Invalid token payload' }), { status: 400, headers: jsonHeaders });
    }

    if (isRateLimited(sessionId)) {
      return new Response(JSON.stringify({ error: 'Too many submissions. Please try again later.' }), {
        status: 429, headers: jsonHeaders,
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('id, token_secret, class_id, ends_at, location_required, location_latitude, location_longitude, location_radius_m')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return new Response(JSON.stringify({ error: 'Session not found' }), { status: 404, headers: jsonHeaders });
    }

    if (session.ends_at && new Date(session.ends_at) < new Date()) {
      return new Response(JSON.stringify({ error: 'This session has ended' }), { status: 400, headers: jsonHeaders });
    }

    const payload = await verifyToken(token, session.token_secret);
    if (!payload) {
      return new Response(JSON.stringify({ error: 'Invalid or expired token. Please scan the QR code again.' }), {
        status: 401, headers: jsonHeaders,
      });
    }

    if (session.location_required) {
      const coordinatesValid = typeof latitude === 'number' && Number.isFinite(latitude) &&
        latitude >= -90 && latitude <= 90 && typeof longitude === 'number' &&
        Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;

      if (!coordinatesValid) {
        return new Response(JSON.stringify({ error: 'Location permission is required for this session. Please enable it and scan the QR code again.' }), {
          status: 400, headers: jsonHeaders,
        });
      }

      const distance = distanceInMeters(
        latitude,
        longitude,
        session.location_latitude,
        session.location_longitude,
      );
      const radius = session.location_radius_m ?? 100;

      if (distance > radius) {
        return new Response(JSON.stringify({
          error: `Your phone's location puts you approximately ${Math.round(distance)} m from the classroom center (allowed radius: ${radius} m). You are outside the attendance area. Move closer to the classroom and try again.`,
        }), { status: 403, headers: jsonHeaders });
      }
      // Student coordinates are checked in memory only and are never stored or logged.
    }

    const { error: insertError } = await supabase
      .from('attendance')
      .insert({
        session_id: sessionId,
        student_id: student_id.toUpperCase(),
        student_name: cleanName,
      });

    if (insertError) {
      if (insertError.code === '23505') {
        return new Response(JSON.stringify({ error: 'You have already marked attendance for this session.' }), {
          status: 409, headers: jsonHeaders,
        });
      }
      console.error('Insert error:', insertError);
      return new Response(JSON.stringify({ error: 'Failed to record attendance' }), { status: 500, headers: jsonHeaders });
    }

    return new Response(JSON.stringify({ success: true, message: 'Attendance recorded successfully!' }), {
      headers: jsonHeaders,
    });
  } catch (err) {
    console.error('Error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: jsonHeaders });
  }
});
