import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidLatLng,
  roundCoord,
  formatCoords,
  formatAccuracy,
  buildGoogleMapsPlaceUrl,
  encodeLocationTag,
  extractLocationFromNote,
  stripLocationTagFromNote,
  appendLocationTagToNote,
  getLocationFromAttendanceRecord,
  hasPunchInLocation,
} from './locationUtils';

test('isValidLatLng validates latitude and longitude bounds strictly', () => {
  assert.equal(isValidLatLng(23.810332, 90.412518), true);
  assert.equal(isValidLatLng(-90, -180), true);
  assert.equal(isValidLatLng(90, 180), true);
  assert.equal(isValidLatLng(91, 90), false);
  assert.equal(isValidLatLng(23, 181), false);
  assert.equal(isValidLatLng(NaN, 90), false);
  assert.equal(isValidLatLng(23, Infinity), false);
  assert.equal(isValidLatLng(undefined, 90), false);
  assert.equal(isValidLatLng('23.8', '90.4'), false);
});

test('roundCoord, formatCoords, formatAccuracy, and buildGoogleMapsPlaceUrl format cleanly', () => {
  assert.equal(roundCoord(23.81033249), 23.810332);
  assert.equal(formatCoords(23.81033249, 90.41251812), '23.810332, 90.412518');
  assert.equal(formatCoords(999, 90), '');
  assert.equal(formatAccuracy(18.4), '±18m');
  assert.equal(formatAccuracy(1250), '±1.3km');
  assert.equal(formatAccuracy(0), '');
  assert.equal(formatAccuracy(undefined), '');
  assert.equal(
    buildGoogleMapsPlaceUrl(23.810332, 90.412518),
    'https://www.google.com/maps/search/?api=1&query=23.810332%2C90.412518'
  );
  assert.equal(buildGoogleMapsPlaceUrl(NaN, 90), '');
});

test('location tag codec round-trips coordinates, accuracy, and timestamp while keeping notes clean', () => {
  const capturedAt = '2026-12-23T04:15:00.000Z';
  const loc = {
    lat: 23.810332,
    lng: 90.412518,
    accuracy: 16,
    capturedAt,
  };

  const tag = encodeLocationTag(loc);
  assert.match(tag, /^\[\[loc:23\.810332,90\.412518,16,\d+\]\]$/);

  const combined = appendLocationTagToNote('Client visit', loc);
  assert.equal(combined, `Client visit ${tag}`);

  // Replacing an existing tag avoids duplicates
  const updated = appendLocationTagToNote(combined, {
    lat: 23.7925,
    lng: 90.4078,
    accuracy: 12,
  });
  assert.equal(updated, 'Client visit [[loc:23.7925,90.4078,12]]');

  const extracted = extractLocationFromNote(combined);
  assert.equal(extracted.cleanNote, 'Client visit');
  assert.deepEqual(extracted.location, loc);

  // Empty user note with location only
  const locOnly = appendLocationTagToNote('', { lat: 23.81, lng: 90.41 });
  assert.equal(locOnly, '[[loc:23.81,90.41]]');
  assert.equal(stripLocationTagFromNote(locOnly), '');
});

test('extractLocationFromNote strips malformed tags safely without returning invalid coordinates', () => {
  const malformed = extractLocationFromNote('Traffic [[loc:999,500]] delay [[loc:abc]]');
  assert.equal(malformed.cleanNote, 'Traffic delay');
  assert.equal(malformed.location, undefined);
});

test('getLocationFromAttendanceRecord prefers typed GPS fields and falls back to note tag', () => {
  const fromFields = getLocationFromAttendanceRecord({
    checkInLat: 23.810332,
    checkInLng: 90.412518,
    checkInAccuracy: 22,
    checkInLocationAt: '2026-12-23T04:00:00.000Z',
    notes: 'Office [[loc:23.70,90.30,10]]',
  });
  assert.deepEqual(fromFields, {
    lat: 23.810332,
    lng: 90.412518,
    accuracy: 22,
    capturedAt: '2026-12-23T04:00:00.000Z',
  });

  const fromNote = getLocationFromAttendanceRecord({
    notes: 'Office [[loc:23.7925,90.4078,14]]',
  });
  assert.deepEqual(fromNote, {
    lat: 23.7925,
    lng: 90.4078,
    accuracy: 14,
  });

  assert.equal(hasPunchInLocation({ notes: 'Office only' }), false);
  assert.equal(hasPunchInLocation({ checkInLat: 23.81, checkInLng: 90.41 }), true);
});
