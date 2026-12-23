import { AttendanceRecord } from '../types';

export interface PunchLocation {
  lat: number;
  lng: number;
  accuracy?: number; // meters
  capturedAt?: string; // ISO string
  label?: string;
}

export type GeolocationFailureCode =
  | 'unsupported'
  | 'permission_denied'
  | 'timeout'
  | 'unavailable';

export type GeolocationResult =
  | { ok: true; location: PunchLocation }
  | { ok: false; code: GeolocationFailureCode; message: string };

export const DEFAULT_MAP_CENTER = { lat: 23.8103, lng: 90.4125 };

const LOCATION_TAG_REGEX = /\s*\[\[loc:([^\]]*)\]\]/gi;

export function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoords(lat: number, lng: number): string {
  if (!isValidLatLng(lat, lng)) return '';
  return `${roundCoord(lat).toFixed(6)}, ${roundCoord(lng).toFixed(6)}`;
}

export function formatAccuracy(accuracy?: number): string {
  if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy <= 0) {
    return '';
  }
  if (accuracy >= 1000) {
    return `±${(accuracy / 1000).toFixed(1)}km`;
  }
  return `±${Math.round(accuracy)}m`;
}

export function buildGoogleMapsPlaceUrl(lat: number, lng: number): string {
  if (!isValidLatLng(lat, lng)) return '';
  const latStr = roundCoord(lat);
  const lngStr = roundCoord(lng);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latStr},${lngStr}`)}`;
}

/**
 * Encodes a punch-in GPS location into a compact hidden tag so cross-device
 * sync works on the existing Supabase `attendance.note` column even before
 * optional dedicated GPS columns are added via SQL migration.
 */
export function encodeLocationTag(location: PunchLocation): string {
  if (!isValidLatLng(location.lat, location.lng)) return '';
  const lat = roundCoord(location.lat);
  const lng = roundCoord(location.lng);
  const parts: string[] = [String(lat), String(lng)];

  const hasAccuracy =
    typeof location.accuracy === 'number' &&
    Number.isFinite(location.accuracy) &&
    location.accuracy > 0;
  const epochSeconds = location.capturedAt
    ? Math.floor(Date.parse(location.capturedAt) / 1000)
    : NaN;
  const hasTimestamp = Number.isFinite(epochSeconds) && epochSeconds > 0;

  if (hasAccuracy || hasTimestamp) {
    parts.push(hasAccuracy ? String(Math.round(location.accuracy!)) : '');
  }
  if (hasTimestamp) {
    parts.push(String(epochSeconds));
  }

  return `[[loc:${parts.join(',')}]]`;
}

/**
 * Parses and strips any `[[loc:...]]` tags from an attendance note so raw tag
 * text never appears in the UI, reports, CSV exports, or Google Sheets.
 */
export function extractLocationFromNote(rawNote?: string | null): {
  cleanNote: string;
  location?: PunchLocation;
} {
  if (!rawNote) {
    return { cleanNote: '' };
  }

  let parsedLocation: PunchLocation | undefined;
  const regex = new RegExp(LOCATION_TAG_REGEX.source, 'gi');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawNote)) !== null) {
    const payload = (match[1] || '').trim();
    if (!payload) continue;
    const [latRaw, lngRaw, accRaw, tsRaw] = payload.split(',').map((s) => s.trim());
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!latRaw || !lngRaw || !isValidLatLng(lat, lng)) continue;

    const loc: PunchLocation = {
      lat: roundCoord(lat),
      lng: roundCoord(lng),
    };

    if (accRaw) {
      const acc = Number(accRaw);
      if (Number.isFinite(acc) && acc > 0) {
        loc.accuracy = Math.round(acc);
      }
    }

    if (tsRaw) {
      const epochSec = Number(tsRaw);
      if (Number.isFinite(epochSec) && epochSec > 0) {
        loc.capturedAt = new Date(epochSec * 1000).toISOString();
      }
    }

    parsedLocation = loc;
  }

  const cleanNote = rawNote.replace(LOCATION_TAG_REGEX, '').trim();
  return parsedLocation ? { cleanNote, location: parsedLocation } : { cleanNote };
}

export function stripLocationTagFromNote(rawNote?: string | null): string {
  return extractLocationFromNote(rawNote).cleanNote;
}

export function appendLocationTagToNote(
  note: string | undefined | null,
  location?: PunchLocation
): string {
  const cleanNote = stripLocationTagFromNote(note);
  if (!location || !isValidLatLng(location.lat, location.lng)) {
    return cleanNote;
  }
  const tag = encodeLocationTag(location);
  if (!tag) return cleanNote;
  return cleanNote ? `${cleanNote} ${tag}` : tag;
}

export function getLocationFromAttendanceRecord(
  record?: Partial<AttendanceRecord> | null
): PunchLocation | undefined {
  if (!record) return undefined;
  if (isValidLatLng(record.checkInLat, record.checkInLng)) {
    return {
      lat: roundCoord(record.checkInLat),
      lng: roundCoord(record.checkInLng!),
      ...(typeof record.checkInAccuracy === 'number' &&
      Number.isFinite(record.checkInAccuracy) &&
      record.checkInAccuracy > 0
        ? { accuracy: Math.round(record.checkInAccuracy) }
        : {}),
      ...(record.checkInLocationAt ? { capturedAt: record.checkInLocationAt } : {}),
      ...(record.checkInLocationLabel ? { label: record.checkInLocationLabel } : {}),
    };
  }
  return extractLocationFromNote(record.notes).location;
}

export function hasPunchInLocation(record?: Partial<AttendanceRecord> | null): boolean {
  return Boolean(getLocationFromAttendanceRecord(record));
}

export function requestLiveDeviceLocation(options?: {
  timeoutMs?: number;
  maximumAgeMs?: number;
}): Promise<GeolocationResult> {
  return new Promise((resolve) => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      typeof navigator.geolocation.getCurrentPosition !== 'function'
    ) {
      resolve({
        ok: false,
        code: 'unsupported',
        message: 'GPS location is not supported on this device or browser.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (!isValidLatLng(latitude, longitude)) {
          resolve({
            ok: false,
            code: 'unavailable',
            message: 'Received invalid GPS coordinates from device.',
          });
          return;
        }
        resolve({
          ok: true,
          location: {
            lat: roundCoord(latitude),
            lng: roundCoord(longitude),
            ...(Number.isFinite(accuracy) && accuracy > 0
              ? { accuracy: Math.round(accuracy) }
              : {}),
            capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          resolve({
            ok: false,
            code: 'permission_denied',
            message:
              'Location permission denied. Please allow GPS access in your browser settings.',
          });
          return;
        }
        if (error.code === error.TIMEOUT) {
          resolve({
            ok: false,
            code: 'timeout',
            message: 'GPS request timed out. Move to an open area and tap Retry.',
          });
          return;
        }
        resolve({
          ok: false,
          code: 'unavailable',
          message: 'Unable to determine your live location right now.',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: options?.timeoutMs ?? 12000,
        maximumAge: options?.maximumAgeMs ?? 0,
      }
    );
  });
}
