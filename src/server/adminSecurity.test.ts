import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  hashAdminPasscode,
  isAllowedArtworkDownloadUrl,
  isAllowedTrackingUrl,
  verifyScryptPasscode,
  verifyStripeWebhookSignature,
} from './adminSecurity.ts';

test('scrypt passcode hashing verifies valid passcode and rejects wrong passcode', () => {
  const stored = hashAdminPasscode('MyStrongPawPeelKey99!');
  assert.equal(verifyScryptPasscode('MyStrongPawPeelKey99!', stored), true);
  assert.equal(verifyScryptPasscode('wrong-passcode', stored), false);
});

test('verifyStripeWebhookSignature validates fresh HMAC signature and rejects tampered or stale payloads', () => {
  const secret = 'whsec_test_secret_12345';
  const body = JSON.stringify({ id: 'evt_1', type: 'payment_intent.succeeded' });
  const now = 1700000000;
  const sig = crypto.createHmac('sha256', secret).update(`${now}.${body}`, 'utf8').digest('hex');

  assert.equal(
    verifyStripeWebhookSignature({
      rawBody: body,
      signatureHeader: `t=${now},v1=${sig}`,
      webhookSecret: secret,
      nowSeconds: now + 30,
    }),
    true
  );

  // Tampered payload
  assert.equal(
    verifyStripeWebhookSignature({
      rawBody: body + ' ',
      signatureHeader: `t=${now},v1=${sig}`,
      webhookSecret: secret,
      nowSeconds: now + 30,
    }),
    false
  );

  // Stale timestamp (>5 min)
  assert.equal(
    verifyStripeWebhookSignature({
      rawBody: body,
      signatureHeader: `t=${now},v1=${sig}`,
      webhookSecret: secret,
      nowSeconds: now + 600,
    }),
    false
  );
});

test('artwork and tracking URL allowlists block SSRF and non-HTTPS URLs', () => {
  assert.equal(
    isAllowedArtworkDownloadUrl(
      'https://firebasestorage.googleapis.com/v0/b/pawpeel-47e81.firebasestorage.app/o/stickers%2Fabc.png?alt=media'
    ),
    true
  );
  assert.equal(
    isAllowedArtworkDownloadUrl('https://storage.googleapis.com/pawpeel-47e81/stickers/abc.png'),
    true
  );
  assert.equal(isAllowedArtworkDownloadUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedArtworkDownloadUrl('https://evil.example.com/sticker.png'), false);

  assert.equal(isAllowedTrackingUrl('https://letter-track.com/track/12345'), true);
  assert.equal(isAllowedTrackingUrl('https://app.lettertrackpro.com/t/abc'), true);
  assert.equal(isAllowedTrackingUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedTrackingUrl('https://evil.com/letter-track.com'), false);
});
