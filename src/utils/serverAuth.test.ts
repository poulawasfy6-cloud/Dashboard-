import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  isAllowedAudioMime,
  isAllowedVideoMime,
  parseJwtToken,
  validateFirebaseJwtClaims,
  verifyRs256Signature,
} from './serverAuth';

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

test('parseJwtToken, validateFirebaseJwtClaims, and verifyRs256Signature verify genuine RS256 tokens and reject tampered ones', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', kid: 'test-kid', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      aud: 'spheric-mason-zdrm3',
      iss: 'https://securetoken.google.com/spheric-mason-zdrm3',
      sub: 'user-uid-123',
      email: 'Brother@Gmail.com',
      email_verified: true,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), privateKey);
  const token = `${signingInput}.${toBase64Url(sig)}`;

  const parsed = parseJwtToken(token);
  assert.ok(parsed);
  assert.equal(parsed.header.kid, 'test-kid');

  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  assert.equal(verifyRs256Signature(parsed.signingInput, parsed.signature, publicPem), true);
  assert.equal(
    verifyRs256Signature(`${parsed.signingInput}tamper`, parsed.signature, publicPem),
    false,
  );

  const valid = validateFirebaseJwtClaims(parsed.payload, 'spheric-mason-zdrm3', nowSec);
  assert.deepEqual(valid, {
    ok: true,
    uid: 'user-uid-123',
    email: 'brother@gmail.com',
  });

  // Unverified email rejected
  assert.equal(
    validateFirebaseJwtClaims(
      { ...parsed.payload, email_verified: false },
      'spheric-mason-zdrm3',
      nowSec,
    ).ok,
    false,
  );

  // Expired token rejected
  assert.equal(
    validateFirebaseJwtClaims(
      { ...parsed.payload, exp: nowSec - 1 },
      'spheric-mason-zdrm3',
      nowSec,
    ).ok,
    false,
  );

  // Wrong audience rejected
  assert.equal(
    validateFirebaseJwtClaims(parsed.payload, 'other-project', nowSec).ok,
    false,
  );
});

test('MIME allowlists block non-audio and non-video uploads', () => {
  assert.equal(isAllowedAudioMime('audio/webm;codecs=opus'), true);
  assert.equal(isAllowedAudioMime('audio/mpeg'), true);
  assert.equal(isAllowedAudioMime('video/webm'), true);
  assert.equal(isAllowedAudioMime('text/html'), false);
  assert.equal(isAllowedAudioMime('application/javascript'), false);

  assert.equal(isAllowedVideoMime('video/mp4'), true);
  assert.equal(isAllowedVideoMime('video/webm;codecs=vp9'), true);
  assert.equal(isAllowedVideoMime('image/svg+xml'), false);
});
