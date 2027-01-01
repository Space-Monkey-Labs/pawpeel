import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import {
  PAWPEEL_CONTACT_EMAIL,
  buildOrderConfirmationEmailHtml,
  describeOrderItem,
  maskEmail,
  sendOrderShippedEmail,
  sendTestNotificationEmail,
} from './notifications.ts';
import { createApiApp } from './apiApp.ts';
import type { PersistedOrderRecord } from './firebaseService.ts';

test('maskEmail hides the local part for Telegram alerts', () => {
  assert.equal(maskEmail('DogLover@Example.com'), 'd***@example.com');
  assert.equal(maskEmail('not-an-email'), '***');
  assert.equal(maskEmail(''), '***');
});

test('buildOrderConfirmationEmailHtml uses PawPeel receipt branding and official support contact only', () => {
  const html = buildOrderConfirmationEmailHtml({
    orderId: 'ORD-20261231-ABC123',
    status: 'pending',
    total: 24.99,
    createdAt: '2026-12-31T20:00:00.000Z',
    promoCode: 'SAVE15',
    items: [{ size: 'medium', quantity: 2 }],
    shipping: {
      fullName: 'Sam Taylor',
      email: 'sam@example.com',
      address: '500 Oak Ave',
      city: 'Austin',
      state: 'TX',
      zip: '78701',
      country: 'US',
    },
  });

  assert.ok(html.includes('Order Confirmation &amp; Receipt'));
  assert.ok(html.includes('ORD-20261231-ABC123'));
  assert.ok(html.includes('2 sheets of 3-inch stickers (18 stickers)'));
  assert.ok(html.includes('$24.99'));
  assert.ok(html.includes('SAVE15'));
  assert.ok(html.includes(PAWPEEL_CONTACT_EMAIL));
  assert.equal(html.toLowerCase().includes('gozzed'), false);
});

test('sendOrderShippedEmail includes clickable trackingUrl and reply-to', async () => {
  process.env.RESEND_API_KEY = 'test-resend-key';
  const originalFetch = globalThis.fetch;
  let seenBody: Record<string, unknown> = {};
  let seenSignal: unknown;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    seenBody = JSON.parse(String(init.body));
    seenSignal = init.signal;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  try {
    const order = {
      orderId: 'ORD-TEST-123',
      status: 'shipped',
      total: 21.24,
      createdAt: new Date().toISOString(),
      trackingNumber: 'LT-12345',
      trackingUrl: 'https://lettertrack.example/track/LT-12345',
      items: [{ size: 'medium', quantity: 1 }],
      shipping: {
        fullName: 'Alex Rivera',
        email: 'buyer@example.com',
        address: '1 Main St',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        country: 'US',
      },
    } as PersistedOrderRecord;
    const ok = await sendOrderShippedEmail(order);
    assert.equal(ok, true);
    assert.equal(seenBody.reply_to, 'official@updates.pawpeel.com');
    assert.ok(String(seenBody.html).includes('https://lettertrack.example/track/LT-12345'));
    assert.ok(String(seenBody.html).includes('Track your shipment'));
    assert.ok(String(seenBody.html).includes('official@updates.pawpeel.com'));
    assert.ok(seenSignal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.RESEND_API_KEY;
  }
});

test('sendTestNotificationEmail surfaces Resend error details cleanly', async () => {
  process.env.RESEND_API_KEY = 'test-resend-key';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    return new Response(JSON.stringify({ message: 'Domain not verified' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    const result = await sendTestNotificationEmail({
      to: 'owner@example.com',
      template: 'order-confirmation',
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.error, 'Domain not verified');
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.RESEND_API_KEY;
  }
});

test('describeOrderItem spells out sheets and inches for emails', () => {
  assert.equal(describeOrderItem({ size: 'medium', quantity: 1 }), '1 sheet of 3-inch stickers (9 stickers)');
  assert.equal(describeOrderItem({ size: 'small', quantity: 2 }), '2 sheets of 2-inch stickers (40 stickers)');
});

test('POST /api/create-payment-intent omits Stripe receipt_email and /api/admin/test-email enforces auth', async () => {
  const prevPub = process.env.STRIPE_PUBLISHABLE_KEY;
  const prevSec = process.env.STRIPE_SECRET_KEY;
  const prevAdmin = process.env.ADMIN_SECRET;
  const prevResend = process.env.RESEND_API_KEY;
  const originalFetch = globalThis.fetch;

  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_12345';
  process.env.STRIPE_SECRET_KEY = 'sk_test_12345';
  process.env.ADMIN_SECRET = 'super-secret-admin-key';
  process.env.RESEND_API_KEY = 're_test_12345';

  let stripeBody = '';
  const resendPayloads: Array<Record<string, unknown>> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url === 'https://api.stripe.com/v1/payment_intents') {
      stripeBody = String(init?.body || '');
      return new Response(
        JSON.stringify({ id: 'pi_test_123', client_secret: 'pi_test_123_secret_abc' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url === 'https://api.resend.com/emails') {
      resendPayloads.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
      return new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input as Parameters<typeof fetch>[0], init);
  }) as typeof fetch;

  const app = createApiApp();
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1) PaymentIntent creation must NOT set receipt_email
    const piResp = await originalFetch(`${baseUrl}/api/create-payment-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        styleId: 'kawaii',
        items: [{ size: 'medium', quantity: 2 }],
        shipping: {
          fullName: 'Sam Taylor',
          email: 'buyer@example.com',
          address: '500 Oak Ave',
          city: 'Austin',
          state: 'TX',
          zip: '78701',
          country: 'US',
        },
      }),
    });
    assert.equal(piResp.status, 200);
    const parsedStripeParams = new URLSearchParams(stripeBody);
    assert.equal(parsedStripeParams.has('receipt_email'), false);
    assert.equal(parsedStripeParams.get('metadata[shipping_email]'), 'buyer@example.com');

    // 2) /api/admin/test-email rejects unauthenticated requests
    const unauthResp = await originalFetch(`${baseUrl}/api/admin/test-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'buyer@example.com' }),
    });
    assert.equal(unauthResp.status, 401);

    // 3) /api/admin/test-email rejects invalid email addresses
    const badEmailResp = await originalFetch(`${baseUrl}/api/admin/test-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'super-secret-admin-key',
      },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    assert.equal(badEmailResp.status, 400);

    // 4) /api/admin/test-email sends PawPeel-branded test email via Resend
    const okResp = await originalFetch(`${baseUrl}/api/admin/test-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'super-secret-admin-key',
      },
      body: JSON.stringify({ email: 'buyer@example.com', template: 'order-confirmation' }),
    });
    assert.equal(okResp.status, 200);
    const okJson = (await okResp.json()) as { ok: boolean; from: string };
    assert.equal(okJson.ok, true);
    assert.equal(okJson.from, 'official@updates.pawpeel.com');
    assert.equal(resendPayloads.length, 1);
    assert.equal(resendPayloads[0]?.to, 'buyer@example.com');
    assert.equal(resendPayloads[0]?.from, 'PawPeel <official@updates.pawpeel.com>');
  } finally {
    server.close();
    globalThis.fetch = originalFetch;
    if (prevPub === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY;
    else process.env.STRIPE_PUBLISHABLE_KEY = prevPub;
    if (prevSec === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = prevSec;
    if (prevAdmin === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = prevAdmin;
    if (prevResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResend;
  }
});
