import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, GraduationCap, Loader2, AlertCircle, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';

function tokenRequiresLocation(token: string | null): boolean {
  if (!token) return false;
  try {
    const payload = token.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)).requires_location === true;
  } catch {
    return false;
  }
}

function getCurrentLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser does not support location services.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      error => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new Error('Location permission was denied. Allow location access in your browser and try again.'));
        } else if (error.code === error.TIMEOUT) {
          reject(new Error('Your location took too long to find. Move near a window and try again.'));
        } else {
          reject(new Error('Your location is unavailable right now. Please try again.'));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export default function StudentAttendance() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const isDemo = token === 'demo';
  const locationRequired = !isDemo && tokenRequiresLocation(token);
  const [vunetId, setVunetId] = useState(isDemo ? 'abc123' : '');
  const [firstName, setFirstName] = useState(isDemo ? 'Jane' : '');
  const [lastName, setLastName] = useState(isDemo ? 'Doe' : '');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !vunetId.trim() || !firstName.trim() || !lastName.trim()) return;
    setSubmitting(true);
    setResult(null);

    if (isDemo) {
      await new Promise(r => setTimeout(r, 1200));
      setSubmitting(false);
      setResult({ success: true, message: 'Attendance recorded successfully (demo)' });
      return;
    }

    let coordinates: { latitude: number; longitude: number } | null = null;
    if (locationRequired) {
      try {
        coordinates = await getCurrentLocation();
      } catch (error) {
        setResult({ success: false, message: error instanceof Error ? error.message : 'Could not confirm your location.' });
        setSubmitting(false);
        return;
      }
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/submit-attendance`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          token,
          student_id: vunetId.trim(),
          student_name: fullName,
          ...(coordinates ?? {}),
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setResult({ success: true, message: data.message });
      } else {
        setResult({ success: false, message: data.error || 'Something went wrong' });
      }
    } catch {
      setResult({ success: false, message: 'Network error. Please try again.' });
    }
    setSubmitting(false);
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="w-full max-w-md">
            <CardContent className="py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="h-7 w-7 text-destructive" />
              </div>
              <h2 className="text-lg font-bold text-foreground mb-2">Invalid Link</h2>
              <p className="text-muted-foreground text-sm">
                Please scan the QR code displayed in your classroom to mark attendance.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (result?.success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="w-full max-w-md">
            <CardContent className="py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="h-8 w-8 text-success" />
              </div>
              <h2 className="text-xl font-bold text-foreground mb-2">Marked Present!</h2>
              <p className="text-muted-foreground text-sm">{result.message}</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl vu-gradient mb-3">
            <GraduationCap className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-xl font-bold text-foreground">VU Attendance</h1>
          <p className="text-sm text-muted-foreground">Confirm your attendance</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Mark Attendance</CardTitle>
            <CardDescription>Enter your VUnet ID and name to confirm your presence.</CardDescription>
          </CardHeader>
          <CardContent>
            {locationRequired && (
              <div className="mb-4 p-3 rounded-xl bg-accent border border-primary/15 flex gap-3">
                <MapPin className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-xs text-accent-foreground leading-relaxed">
                  This session requires your current location. It is used once to check that you are inside the classroom area and is not saved.
                </p>
              </div>
            )}
            {result && !result.success && (
              <div className="mb-4 p-3 rounded-xl bg-destructive/10 border border-destructive/20">
                <p className="text-sm text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {result.message}
                </p>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vunetId">VUnet ID *</Label>
                <Input
                  id="vunetId"
                  placeholder="e.g., abc123"
                  value={vunetId}
                  onChange={e => setVunetId(e.target.value.toLowerCase())}
                  required
                  maxLength={20}
                  pattern="[a-zA-Z]{3}[0-9]{3}"
                  title="VUnet ID format: 3 letters followed by 3 digits (e.g., abc123)"
                  className="h-11"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input
                    id="firstName"
                    placeholder="First name"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    required
                    maxLength={50}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input
                    id="lastName"
                    placeholder="Last name"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    required
                    maxLength={50}
                    className="h-11"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full h-11 font-semibold" disabled={submitting || !vunetId.trim() || !firstName.trim() || !lastName.trim()}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting && locationRequired ? 'Checking location…' : 'Confirm Attendance'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-[11px] text-muted-foreground text-center mt-5 leading-relaxed">
          Attendance can only be submitted from the active classroom QR link.
        </p>
      </motion.div>
    </div>
  );
}
