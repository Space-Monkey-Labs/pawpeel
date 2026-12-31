import test from 'node:test';
import assert from 'node:assert/strict';
import { describeOrderItem, maskEmail, sendOrderShippedEmail } from './notifications.ts';
import type { PersistedOrderRecord } from './firebaseService.ts';

test('maskEmail hides the local part for Telegram alerts', () => {
  assert.equal(maskEmail('DogLover@Example.com'), 'd***@example.com');
  assert.equal(maskEmail('not-an-email'), '***');
  assert.equal(maskEmail(''), '***');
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
    assert.ok(seenSignal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.RESEND_API_KEY;
  }
});

test('describeOrderItem spells out sheets and inches for emails', () => {
  assert.equal(describeOrderItem({ size: 'medium', quantity: 1 }), '1 sheet of 3-inch stickers (9 stickers)');
  assert.equal(describeOrderItem({ size: 'small', quantity: 2 }), '2 sheets of 2-inch stickers (40 stickers)');
});
