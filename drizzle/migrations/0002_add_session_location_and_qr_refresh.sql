ALTER TABLE public.sessions
  ADD COLUMN location_latitude double precision,
  ADD COLUMN location_longitude double precision,
  ADD COLUMN location_radius_m integer NOT NULL DEFAULT 100,
  ADD COLUMN location_required boolean NOT NULL DEFAULT false,
  ADD COLUMN qr_refresh_seconds integer NOT NULL DEFAULT 30;

ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_location_latitude_valid CHECK (location_latitude IS NULL OR location_latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT sessions_location_longitude_valid CHECK (location_longitude IS NULL OR location_longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT sessions_location_radius_valid CHECK (location_radius_m BETWEEN 25 AND 1000),
  ADD CONSTRAINT sessions_qr_refresh_valid CHECK (qr_refresh_seconds BETWEEN 10 AND 120),
  ADD CONSTRAINT sessions_location_complete CHECK (NOT location_required OR (location_latitude IS NOT NULL AND location_longitude IS NOT NULL));