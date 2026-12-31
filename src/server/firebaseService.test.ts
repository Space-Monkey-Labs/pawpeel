import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildSignedJwt,
  normalizePrivateKeyPem,
  parseServiceAccountString,
} from './firebaseService.ts';

test('parseServiceAccountString handles raw JSON, single-quoted JSON, double-encoded JSON, base64, and space-mangled PEMs', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  // Simulate a single-line secret input turning PEM newlines into spaces
  const mangledPem = privateKey.replace(/\n/g, ' ');
  const saObj = {
    type: 'service_account',
    project_id: 'pawpeel-47e81',
    client_email: 'firebase-adminsdk@pawpeel-47e81.iam.gserviceaccount.com',
    private_key: mangledPem,
  };
  const rawJson = JSON.stringify(saObj);

  const variants = [
    rawJson,
    `'${rawJson}'`,
    JSON.stringify(rawJson),
    Buffer.from(rawJson, 'utf8').toString('base64'),
    rawJson.replace(/\\n/g, '\\\\n'),
  ];

  for (const variant of variants) {
    const parsed = parseServiceAccountString(variant);
    assert.ok(parsed, 'Expected variant to parse cleanly');
    assert.equal(parsed.project_id, 'pawpeel-47e81');

    // Verify we can sign an RS256 JWT and validate it with the matching public key
    const jwt = buildSignedJwt(parsed, 1700000000);
    const [h, p, s] = jwt.split('.');
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${h}.${p}`);
    assert.equal(verifier.verify(publicKey, s, 'base64url'), true);
  }
});

test('normalizePrivateKeyPem restores 64-char PEM wrapping cleanly', () => {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const normalized = normalizePrivateKeyPem(privateKey.replace(/\n/g, ''));
  assert.ok(normalized.startsWith('-----BEGIN PRIVATE KEY-----\n'));
  assert.ok(normalized.endsWith('\n-----END PRIVATE KEY-----\n'));
});
