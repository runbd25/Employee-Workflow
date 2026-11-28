import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSupportedProfileImageType,
  computeScaledDimensions,
  MAX_AVATAR_DIMENSION,
} from './imageUtils';

test('isSupportedProfileImageType accepts JPG, PNG, WEBP and rejects unsupported types', () => {
  assert.equal(isSupportedProfileImageType('image/jpeg'), true);
  assert.equal(isSupportedProfileImageType('image/png'), true);
  assert.equal(isSupportedProfileImageType('image/webp'), true);
  assert.equal(isSupportedProfileImageType('IMAGE/PNG'), true);
  assert.equal(isSupportedProfileImageType('', 'avatar.jpg'), true);
  assert.equal(isSupportedProfileImageType('', 'photo.webp'), true);

  assert.equal(isSupportedProfileImageType('image/svg+xml'), false);
  assert.equal(isSupportedProfileImageType('application/pdf'), false);
  assert.equal(isSupportedProfileImageType('', 'document.pdf'), false);
});

test('computeScaledDimensions scales down oversized images proportionally within 300px max', () => {
  assert.deepEqual(computeScaledDimensions(1200, 800, MAX_AVATAR_DIMENSION), {
    width: 300,
    height: 200,
  });

  assert.deepEqual(computeScaledDimensions(600, 1200, MAX_AVATAR_DIMENSION), {
    width: 150,
    height: 300,
  });

  // Does not upscale already-small images
  assert.deepEqual(computeScaledDimensions(180, 180, MAX_AVATAR_DIMENSION), {
    width: 180,
    height: 180,
  });
});
