import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildMetaCapiPayload,
  buildTikTokEventPayload,
  extractClientIp,
  hashForCapi,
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

test('extractClientIp returns first forwarded IP and strips IPv4-mapped IPv6 prefix', () => {
  assert.equal(extractClientIp('203.0.113.10, 10.0.0.1', '::ffff:127.0.0.1'), '203.0.113.10');
  assert.equal(extractClientIp(undefined, '::ffff:192.0.2.55'), '192.0.2.55');
});
