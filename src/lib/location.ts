export const DEFAULT_CLASSROOM_LOCATION = {
  latitude: 52.3339,
  longitude: 4.8655,
} as const;

export const LOCATION_RADIUS_MIN_METERS = 25;
export const LOCATION_RADIUS_MAX_METERS = 1000;
export const QR_REFRESH_MIN_SECONDS = 10;
export const QR_REFRESH_MAX_SECONDS = 120;

export interface SessionLocationSettings {
  latitude: number;
  longitude: number;
  radius: number;
  qrRefreshSeconds: number;
}

export function isValidSessionLocationSettings(settings: SessionLocationSettings): boolean {
  return (
    Number.isFinite(settings.latitude) &&
    settings.latitude >= -90 &&
    settings.latitude <= 90 &&
    Number.isFinite(settings.longitude) &&
    settings.longitude >= -180 &&
    settings.longitude <= 180 &&
    Number.isInteger(settings.radius) &&
    settings.radius >= LOCATION_RADIUS_MIN_METERS &&
    settings.radius <= LOCATION_RADIUS_MAX_METERS &&
    Number.isInteger(settings.qrRefreshSeconds) &&
    settings.qrRefreshSeconds >= QR_REFRESH_MIN_SECONDS &&
    settings.qrRefreshSeconds <= QR_REFRESH_MAX_SECONDS
  );
}

export function distanceInMeters(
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
