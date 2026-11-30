import { describe, expect, it } from 'vitest';
import { distanceInMeters, isValidSessionLocationSettings } from '@/lib/location';

const validSettings = {
  latitude: 52.3339,
  longitude: 4.8655,
  radius: 100,
  qrRefreshSeconds: 30,
};

describe('session location settings', () => {
  it('accepts the VU classroom defaults', () => {
    expect(isValidSessionLocationSettings(validSettings)).toBe(true);
  });

  it.each([9, 121])('rejects a QR refresh interval of %i seconds', (qrRefreshSeconds) => {
    expect(isValidSessionLocationSettings({ ...validSettings, qrRefreshSeconds })).toBe(false);
  });

  it.each([24, 1001])('rejects an attendance radius of %i meters', (radius) => {
    expect(isValidSessionLocationSettings({ ...validSettings, radius })).toBe(false);
  });

  it('rejects coordinates outside valid latitude and longitude bounds', () => {
    expect(isValidSessionLocationSettings({ ...validSettings, latitude: 90.1 })).toBe(false);
    expect(isValidSessionLocationSettings({ ...validSettings, longitude: -180.1 })).toBe(false);
  });
});

describe('distanceInMeters', () => {
  it('returns zero for the same classroom coordinate', () => {
    expect(distanceInMeters(52.3339, 4.8655, 52.3339, 4.8655)).toBe(0);
  });

  it('calculates one degree of latitude as approximately 111 kilometres', () => {
    expect(distanceInMeters(52, 4.8655, 53, 4.8655)).toBeCloseTo(111195, -2);
  });
});
