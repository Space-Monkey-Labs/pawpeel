import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildMetaCapiPayload,
  buildTikTokEventPayload,
  extractClientIp,
  hashForCapi,
  sanitizeCheckoutEventId,
  sendMetaCapiEvent,
  sendTikTokServerEvent,
} from './conversionApi.ts';

test('hashForCapi normalizes whitespace and casing before SHA-256 hashing', () => {
  const expected = crypto.createHash('sha256').update('hello@pawpeel.com').digest('hex');
  assert.equal(hashForCapi('  HeLLo@PawPeel.COM  '), expected);
  assert.equal(hashForCapi('   '), undefined);
  assert.equal(hashForCapi(null), undefined);
});

test('buildMetaCapiPayload hashes all PII fields and preserves event_id for deduplication', () => {
  const payload = buildMetaCapiPayload(
    {
      eventName: 'Purchase',
      eventId: 'ORD-20261230-ABC123',
      eventTimeSec: 1735600000,
      value: 24.99,
      currency: 'USD',
      contentName: 'PawPeel tactical vinyl stickers',
      contentIds: ['tactical'],
      numItems: 2,
      user: {
        email: 'DogLover@Example.com',
        fullName: 'Alex Rivera',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        country: 'US',
        clientIp: '203.0.113.5',
        userAgent: 'Mozilla/5.0',
        fbp: 'fb.1.1700000000.123456',
        fbc: 'fb.1.1700000000.IwAR0123',
        eventSourceUrl: 'https://pawpeel.com/checkout',
      },
    },
    { testEventCode: 'TEST1234' }
  ) as {
    test_event_code?: string;
    data: Array<{
      event_name: string;
      event_id: string;
      event_time: number;
      action_source: string;
      user_data: Record<string, unknown>;
      custom_data: Record<string, unknown>;
    }>;
  };

  assert.equal(payload.test_event_code, 'TEST1234');
  assert.equal(payload.data.length, 1);
  const evt = payload.data[0];
  assert.equal(evt.event_name, 'Purchase');
  assert.equal(evt.event_id, 'ORD-20261230-ABC123');
  assert.equal(evt.action_source, 'website');
  assert.deepEqual(evt.user_data.em, [hashForCapi('doglover@example.com')]);
  assert.deepEqual(evt.user_data.fn, [hashForCapi('alex')]);
  assert.deepEqual(evt.user_data.ln, [hashForCapi('rivera')]);
  assert.deepEqual(evt.user_data.zp, [hashForCapi('78701')]);
  assert.equal(evt.user_data.fbp, 'fb.1.1700000000.123456');
  assert.equal(evt.user_data.fbc, 'fb.1.1700000000.IwAR0123');
  assert.equal(evt.custom_data.value, 24.99);
  assert.equal(evt.custom_data.num_items, 2);
});

test('buildTikTokEventPayload maps Purchase to CompletePayment with hashed email and ttclid', () => {
  const payload = buildTikTokEventPayload(
    {
      eventName: 'Purchase',
      eventId: 'ORD-20261230-XYZ999',
      eventTimeSec: 1735600000,
      value: 36.99,
      currency: 'USD',
      contentName: 'PawPeel kawaii vinyl stickers',
      contentIds: ['kawaii'],
      numItems: 4,
      user: {
        email: 'catfan@example.com',
        ttclid: 'E.C.P.ttclid123',
        clientIp: '198.51.100.4',
        userAgent: 'Safari/605',
        eventSourceUrl: 'https://pawpeel.com/kawaii',
      },
    },
    'D9DHFCBC77U2EG6DME1G'
  ) as {
    event_source: string;
    event_source_id: string;
    data: Array<{
      event: string;
      event_id: string;
      user: Record<string, unknown>;
      properties: Record<string, unknown>;
    }>;
  };

  assert.equal(payload.event_source, 'web');
  assert.equal(payload.event_source_id, 'D9DHFCBC77U2EG6DME1G');
  assert.equal(payload.data[0].event, 'CompletePayment');
  assert.equal(payload.data[0].event_id, 'ORD-20261230-XYZ999');
  assert.equal(payload.data[0].user.email, hashForCapi('catfan@example.com'));
  assert.equal(payload.data[0].user.ttclid, 'E.C.P.ttclid123');
  assert.equal(payload.data[0].properties.value, 36.99);
});

test('extractClientIp uses rightmost public forwarded IP (spoof-resistant) and strips IPv4-mapped prefix', () => {
  assert.equal(extractClientIp('203.0.113.10, 10.0.0.1', '::ffff:127.0.0.1'), '203.0.113.10');
  // Caller-spoofed first entry must not win over the proxy-appended client IP.
  assert.equal(extractClientIp('198.51.100.99, 203.0.113.10', undefined), '203.0.113.10');
  assert.equal(extractClientIp(undefined, '::ffff:192.0.2.55'), '192.0.2.55');
  assert.equal(extractClientIp('10.0.0.1, 192.168.1.5', '::ffff:192.0.2.55'), '192.0.2.55');
});

test('sanitizeCheckoutEventId accepts shared checkout IDs and rejects junk', () => {
  assert.equal(sanitizeCheckoutEventId('ic_123e4567-e89b-12d3-a456'), 'ic_123e4567-e89b-12d3-a456');
  assert.equal(sanitizeCheckoutEventId('  ic_abcdefgh  '), 'ic_abcdefgh');
  assert.equal(sanitizeCheckoutEventId('short'), undefined);
  assert.equal(sanitizeCheckoutEventId('bad id with spaces!!'), undefined);
  assert.equal(sanitizeCheckoutEventId(42), undefined);
  assert.equal(sanitizeCheckoutEventId(undefined), undefined);
});

const baseInput = {
  eventName: 'InitiateCheckout' as const,
  eventId: 'ic_shared-session-123',
  value: 21.24,
  currency: 'USD',
  contentIds: ['tactical'],
  numItems: 2,
  user: { email: 'buyer@example.com', eventSourceUrl: 'https://pawpeel.com/checkout' },
};

test('sendMetaCapiEvent sends token via Authorization header, not URL, with timeout signal', async () => {
  process.env.META_CAPI_ACCESS_TOKEN = 'test-meta-token';
  process.env.META_PIXEL_ID = '1234567890';
  let seenUrl = '';
  let seenInit: RequestInit | undefined;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    seenUrl = String(url);
    seenInit = init;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  const result = await sendMetaCapiEvent(baseInput, fakeFetch);
  assert.equal(result.ok, true);
  assert.ok(!seenUrl.includes('access_token'));
  assert.ok(!seenUrl.includes('test-meta-token'));
  const headers = seenInit?.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer test-meta-token');
  assert.ok(seenInit?.signal instanceof AbortSignal);
  const body = JSON.parse(String(seenInit?.body));
  assert.equal(body.data[0].event_id, 'ic_shared-session-123');
  delete process.env.META_CAPI_ACCESS_TOKEN;
  delete process.env.META_PIXEL_ID;
});

test('sendTikTokServerEvent treats HTTP 200 with non-zero code as failure', async () => {
  process.env.TIKTOK_EVENTS_ACCESS_TOKEN = 'test-tiktok-token';
  process.env.TIKTOK_PIXEL_ID = 'TESTPIXEL';
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ code: 40001, message: 'invalid event' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;
  const result = await sendTikTokServerEvent(baseInput, fakeFetch);
  assert.equal(result.ok, false);
  assert.equal(result.code, 40001);
  assert.equal(result.status, 200);

  const okFetch = (async () =>
    new Response(JSON.stringify({ code: 0, message: 'OK' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;
  const ok = await sendTikTokServerEvent(baseInput, okFetch);
  assert.equal(ok.ok, true);
  assert.equal(ok.code, 0);
  delete process.env.TIKTOK_EVENTS_ACCESS_TOKEN;
  delete process.env.TIKTOK_PIXEL_ID;
});
