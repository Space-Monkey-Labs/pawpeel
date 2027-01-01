import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LIVE_TEST_CENTS,
  STRIPE_MIN_LIVE_TEST_CENTS,
  applyLiveTestPromoUse,
  clampTestPromoCents,
  generateLiveTestPromoCode,
  isValidTestPromoCode,
  matchLiveTestPromoCode,
  resolveEffectiveLiveTestPromo,
  type LiveTestPromoDoc,
} from './liveTestPromo.ts';

test('clampTestPromoCents enforces Stripe $0.50 USD minimum and $5.00 upper bound', () => {
  assert.equal(clampTestPromoCents(2), STRIPE_MIN_LIVE_TEST_CENTS);
  assert.equal(clampTestPromoCents(0), STRIPE_MIN_LIVE_TEST_CENTS);
  assert.equal(clampTestPromoCents(-50), STRIPE_MIN_LIVE_TEST_CENTS);
  assert.equal(clampTestPromoCents(undefined), STRIPE_MIN_LIVE_TEST_CENTS);
  assert.equal(clampTestPromoCents(50), 50);
  assert.equal(clampTestPromoCents(125), 125);
  assert.equal(clampTestPromoCents(9999), MAX_LIVE_TEST_CENTS);
});

test('isValidTestPromoCode validates format and blocks collisions with public 15% promo codes', () => {
  assert.equal(isValidTestPromoCode('LIVE50-A1B2C3'), true);
  assert.equal(isValidTestPromoCode('my_test_code'), true);
  assert.equal(isValidTestPromoCode('AB'), false); // too short
  assert.equal(isValidTestPromoCode('BAD CODE!'), false); // spaces/punctuation
  assert.equal(isValidTestPromoCode('SAVE15'), false); // collides with public promo
  assert.equal(isValidTestPromoCode('save15'), false);
});

test('generateLiveTestPromoCode creates valid non-empty high-entropy codes', () => {
  const a = generateLiveTestPromoCode();
  const b = generateLiveTestPromoCode();
  assert.ok(a.startsWith('LIVE50-'));
  assert.equal(isValidTestPromoCode(a), true);
  assert.notEqual(a, b);
});

test('resolveEffectiveLiveTestPromo prioritizes env LIVE_TEST_PROMO_CODE over admin config', () => {
  const stored: LiveTestPromoDoc = {
    enabled: true,
    code: 'ADMIN-TEST-01',
    targetCents: 75,
    autoDisableAfterUse: true,
    useCount: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const fromEnv = resolveEffectiveLiveTestPromo({
    envCode: 'secret_live_50',
    envCents: '10', // should clamp up to 50 cents for Stripe minimum
    storedConfig: stored,
  });
  assert.equal(fromEnv.source, 'env');
  assert.equal(fromEnv.enabled, true);
  assert.equal(fromEnv.code, 'SECRET_LIVE_50');
  assert.equal(fromEnv.targetCents, 50);

  const fromAdmin = resolveEffectiveLiveTestPromo({
    envCode: '',
    storedConfig: stored,
  });
  assert.equal(fromAdmin.source, 'admin');
  assert.equal(fromAdmin.code, 'ADMIN-TEST-01');
  assert.equal(fromAdmin.targetCents, 75);
  assert.equal(fromAdmin.autoDisableAfterUse, true);
});

test('matchLiveTestPromoCode performs case-insensitive timing-safe match only when enabled', () => {
  const active = resolveEffectiveLiveTestPromo({
    storedConfig: {
      enabled: true,
      code: 'LIVE50-9F8E7D',
      targetCents: 50,
      autoDisableAfterUse: true,
      useCount: 0,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });

  const hit = matchLiveTestPromoCode('  live50-9f8e7d ', active);
  assert.equal(hit.matched, true);
  assert.equal(hit.fixedTotalCents, 50);
  assert.equal(hit.code, 'LIVE50-9F8E7D');

  assert.equal(matchLiveTestPromoCode('WRONG-CODE', active).matched, false);
  assert.equal(matchLiveTestPromoCode('', active).matched, false);

  const disabled = resolveEffectiveLiveTestPromo({
    storedConfig: {
      enabled: false,
      code: 'LIVE50-9F8E7D',
      targetCents: 50,
      autoDisableAfterUse: true,
      useCount: 1,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });
  assert.equal(matchLiveTestPromoCode('LIVE50-9F8E7D', disabled).matched, false);
});

test('applyLiveTestPromoUse increments useCount and auto-disables when configured', () => {
  const oneShot: LiveTestPromoDoc = {
    enabled: true,
    code: 'LIVE50-AAA111',
    targetCents: 50,
    autoDisableAfterUse: true,
    useCount: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const afterOneShot = applyLiveTestPromoUse(oneShot);
  assert.equal(afterOneShot.useCount, 1);
  assert.equal(afterOneShot.enabled, false);

  const reusable: LiveTestPromoDoc = {
    ...oneShot,
    autoDisableAfterUse: false,
  };
  const afterReuse = applyLiveTestPromoUse(reusable);
  assert.equal(afterReuse.useCount, 1);
  assert.equal(afterReuse.enabled, true);
});

test('Express routes enforce admin auth, validate live-test code, charge $0.50, and block disabled codes', async () => {
  const savedEnv = {
    ADMIN_SECRET: process.env.ADMIN_SECRET,
    FIREBASE_CREDENTIALS: process.env.FIREBASE_CREDENTIALS,
    STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    LIVE_TEST_PROMO_CODE: process.env.LIVE_TEST_PROMO_CODE,
    LIVE_TEST_PROMO_CENTS: process.env.LIVE_TEST_PROMO_CENTS,
  };

  process.env.ADMIN_SECRET = 'unit-test-admin-passphrase';
  delete process.env.FIREBASE_CREDENTIALS;
  delete process.env.STRIPE_PUBLISHABLE_KEY;
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.LIVE_TEST_PROMO_CODE;
  delete process.env.LIVE_TEST_PROMO_CENTS;

  const { createApiApp } = await import('./apiApp.ts');
  const app = createApiApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const base = `http://127.0.0.1:${address.port}`;

    // 1. Admin endpoint rejects unauthenticated caller
    const unauthResp = await fetch(`${base}/api/admin/live-test-promo`);
    assert.equal(unauthResp.status, 401);

    // 2. Admin generates a $0.50 live test code
    const genResp = await fetch(`${base}/api/admin/live-test-promo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'unit-test-admin-passphrase',
      },
      body: JSON.stringify({ action: 'generate', targetCents: 2, autoDisableAfterUse: true }),
    });
    assert.equal(genResp.status, 200);
    const generated = (await genResp.json()) as {
      enabled: boolean;
      code: string;
      targetCents: number;
    };
    assert.equal(generated.enabled, true);
    assert.ok(generated.code.startsWith('LIVE50-'));
    assert.equal(generated.targetCents, 50); // Clamped to Stripe $0.50 minimum

    // 3. Public /api/promo/validate accepts generated code & SAVE15, rejects invalid
    const validTestResp = await fetch(`${base}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: generated.code.toLowerCase() }),
    });
    const validTestJson = (await validTestResp.json()) as {
      valid: boolean;
      kind: string;
      fixedTotalCents: number;
    };
    assert.equal(validTestJson.valid, true);
    assert.equal(validTestJson.kind, 'fixed_total');
    assert.equal(validTestJson.fixedTotalCents, 50);

    const save15Resp = await fetch(`${base}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'SAVE15' }),
    });
    const save15Json = (await save15Resp.json()) as { valid: boolean; kind: string };
    assert.equal(save15Json.valid, true);
    assert.equal(save15Json.kind, 'percent');

    const badResp = await fetch(`${base}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'NOTAREALCODE' }),
    });
    const badJson = (await badResp.json()) as { valid: boolean };
    assert.equal(badJson.valid, false);

    // 4. Authoritative order pricing charges $0.50 even with 2-sheet bundle + digital pack
    const orderResp = await fetch(`${base}/api/preview-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        styleId: 'tactical',
        items: [
          { size: 'medium', quantity: 1 },
          { size: 'small', quantity: 1 },
        ],
        promoCode: generated.code,
        digitalPack: true,
        shipping: {
          fullName: 'Jordan Taylor',
          email: 'jordan@example.com',
          address: '123 Oak Street',
          city: 'Austin',
          state: 'TX',
          zip: '78701',
        },
      }),
    });
    assert.equal(orderResp.status, 200);
    const orderJson = (await orderResp.json()) as { total: number };
    assert.equal(orderJson.total, 0.5);

    // 5. Disabling the code immediately invalidates validation & blocks stale checkout submission
    const disableResp = await fetch(`${base}/api/admin/live-test-promo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'unit-test-admin-passphrase',
      },
      body: JSON.stringify({ action: 'disable' }),
    });
    assert.equal(disableResp.status, 200);
    const disabledState = (await disableResp.json()) as { enabled: boolean };
    assert.equal(disabledState.enabled, false);

    const postDisableValidate = await fetch(`${base}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: generated.code }),
    });
    const postDisableJson = (await postDisableValidate.json()) as { valid: boolean };
    assert.equal(postDisableJson.valid, false);

    const staleOrderResp = await fetch(`${base}/api/preview-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        styleId: 'tactical',
        items: [{ size: 'medium', quantity: 2 }],
        promoCode: generated.code,
        digitalPack: false,
        shipping: {
          fullName: 'Jordan Taylor',
          email: 'jordan@example.com',
          address: '123 Oak Street',
          city: 'Austin',
          state: 'TX',
          zip: '78701',
        },
      }),
    });
    assert.equal(staleOrderResp.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

