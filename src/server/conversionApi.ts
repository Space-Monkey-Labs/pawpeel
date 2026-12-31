import crypto from 'node:crypto';
import type { PersistedOrderRecord } from './firebaseService.ts';

const DEFAULT_META_PIXEL_ID = '1314776403753236';
const DEFAULT_TIKTOK_PIXEL_ID = 'D9DHFCBC77U2EG6DME1G';
const DEFAULT_EVENT_SOURCE_URL = 'https://pawpeel.com/';

export interface ConversionUserContext {
  email?: string | null;
  fullName?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  ttclid?: string | null;
  eventSourceUrl?: string | null;
}

export interface ConversionEventInput {
  eventName: 'Purchase' | 'InitiateCheckout' | 'Lead';
  eventId: string;
  eventTimeSec?: number;
  value?: number;
  currency?: string;
  contentName?: string;
  contentIds?: string[];
  numItems?: number;
  user: ConversionUserContext;
}

export function getMetaPixelId(): string {
  return (process.env.META_PIXEL_ID || DEFAULT_META_PIXEL_ID).trim();
}

export function getTikTokPixelId(): string {
  return (process.env.TIKTOK_PIXEL_ID || DEFAULT_TIKTOK_PIXEL_ID).trim();
}

export function isMetaCapiConfigured(): boolean {
  return Boolean((process.env.META_CAPI_ACCESS_TOKEN || '').trim() && getMetaPixelId());
}

export function isTikTokEventsConfigured(): boolean {
  return Boolean((process.env.TIKTOK_EVENTS_ACCESS_TOKEN || '').trim() && getTikTokPixelId());
}

export function hashForCapi(value?: string | null): string | undefined {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return undefined;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function splitFullName(fullName?: string | null): { firstName?: string; lastName?: string } {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

function normalizeSafeUrl(url?: string | null): string {
  const raw = String(url || '').trim();
  if (!raw) return DEFAULT_EVENT_SOURCE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // fallback below
  }
  return DEFAULT_EVENT_SOURCE_URL;
}

export function extractClientIp(
  forwardedFor?: string | string[],
  remoteAddress?: string | null
): string | undefined {
  const header = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  const candidate = (header ? header.split(',')[0] : remoteAddress || '').trim();
  if (!candidate) return undefined;
  return candidate.replace(/^::ffff:/, '').slice(0, 64);
}

export function buildMetaCapiPayload(
  input: ConversionEventInput,
  options?: { testEventCode?: string }
): Record<string, unknown> {
  const eventTime = input.eventTimeSec ?? Math.floor(Date.now() / 1000);
  const { firstName, lastName } = splitFullName(input.user.fullName);

  const userData: Record<string, unknown> = {};
  const emHash = hashForCapi(input.user.email);
  const fnHash = hashForCapi(firstName);
  const lnHash = hashForCapi(lastName);
  const ctHash = hashForCapi(input.user.city?.replace(/[^a-zA-Z0-9]/g, ''));
  const stHash = hashForCapi(input.user.state?.replace(/[^a-zA-Z0-9]/g, ''));
  const zpHash = hashForCapi(input.user.zip?.replace(/[^a-zA-Z0-9]/g, ''));
  const countryHash = hashForCapi(input.user.country || 'us');

  if (emHash) userData.em = [emHash];
  if (fnHash) userData.fn = [fnHash];
  if (lnHash) userData.ln = [lnHash];
  if (ctHash) userData.ct = [ctHash];
  if (stHash) userData.st = [stHash];
  if (zpHash) userData.zp = [zpHash];
  if (countryHash) userData.country = [countryHash];
  if (input.user.clientIp) userData.client_ip_address = input.user.clientIp;
  if (input.user.userAgent) userData.client_user_agent = input.user.userAgent.slice(0, 300);
  if (input.user.fbp) userData.fbp = input.user.fbp.slice(0, 128);
  if (input.user.fbc) userData.fbc = input.user.fbc.slice(0, 128);

  const customData: Record<string, unknown> = {
    currency: input.currency || 'USD',
  };
  if (typeof input.value === 'number' && Number.isFinite(input.value)) {
    customData.value = Number(input.value.toFixed(2));
  }
  if (input.contentName) customData.content_name = input.contentName;
  if (input.contentIds && input.contentIds.length > 0) {
    customData.content_ids = input.contentIds;
    customData.content_type = 'product';
  }
  if (typeof input.numItems === 'number' && input.numItems > 0) {
    customData.num_items = input.numItems;
  }

  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: input.eventName,
        event_time: eventTime,
        event_id: input.eventId,
        action_source: 'website',
        event_source_url: normalizeSafeUrl(input.user.eventSourceUrl),
        user_data: userData,
        custom_data: customData,
      },
    ],
  };

  const testCode = (options?.testEventCode || process.env.META_TEST_EVENT_CODE || '').trim();
  if (testCode) {
    payload.test_event_code = testCode;
  }

  return payload;
}

const META_TO_TIKTOK_EVENT: Record<ConversionEventInput['eventName'], string> = {
  Purchase: 'CompletePayment',
  InitiateCheckout: 'InitiateCheckout',
  Lead: 'SubmitForm',
};

export function buildTikTokEventPayload(
  input: ConversionEventInput,
  pixelCode = getTikTokPixelId()
): Record<string, unknown> {
  const eventTime = input.eventTimeSec ?? Math.floor(Date.now() / 1000);
  const emHash = hashForCapi(input.user.email);

  const user: Record<string, unknown> = {};
  if (emHash) user.email = emHash;
  if (input.user.clientIp) user.ip = input.user.clientIp;
  if (input.user.userAgent) user.user_agent = input.user.userAgent.slice(0, 300);
  if (input.user.ttclid) user.ttclid = input.user.ttclid.slice(0, 128);

  const properties: Record<string, unknown> = {
    currency: input.currency || 'USD',
  };
  if (typeof input.value === 'number' && Number.isFinite(input.value)) {
    properties.value = Number(input.value.toFixed(2));
  }
  if (input.contentIds && input.contentIds.length > 0) {
    properties.contents = input.contentIds.map((id) => ({
      content_id: id,
      content_type: 'product',
      content_name: input.contentName || 'Custom Pet Stickers',
      quantity: input.numItems || 1,
    }));
  }

  return {
    event_source: 'web',
    event_source_id: pixelCode,
    data: [
      {
        event: META_TO_TIKTOK_EVENT[input.eventName],
        event_time: eventTime,
        event_id: input.eventId,
        user,
        page: {
          url: normalizeSafeUrl(input.user.eventSourceUrl),
        },
        properties,
      },
    ],
  };
}

export async function sendMetaCapiEvent(
  input: ConversionEventInput
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || '').trim();
  const pixelId = getMetaPixelId();
  if (!accessToken || !pixelId) {
    return { ok: false, skipped: true };
  }

  try {
    const payload = buildMetaCapiPayload(input);
    const resp = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!resp.ok) {
      const detail = await resp.text().catch(() => `HTTP ${resp.status}`);
      return { ok: false, error: detail.slice(0, 200) };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Meta CAPI request failed.',
    };
  }
}

export async function sendTikTokServerEvent(
  input: ConversionEventInput
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const accessToken = (process.env.TIKTOK_EVENTS_ACCESS_TOKEN || '').trim();
  const pixelId = getTikTokPixelId();
  if (!accessToken || !pixelId) {
    return { ok: false, skipped: true };
  }

  try {
    const payload = buildTikTokEventPayload(input, pixelId);
    const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Access-Token': accessToken,
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => `HTTP ${resp.status}`);
      return { ok: false, error: detail.slice(0, 200) };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'TikTok Events API request failed.',
    };
  }
}

async function dispatchServerConversion(input: ConversionEventInput): Promise<void> {
  await Promise.allSettled([sendMetaCapiEvent(input), sendTikTokServerEvent(input)]);
}

export async function trackServerPurchase(
  order: PersistedOrderRecord,
  context?: Partial<ConversionUserContext>
): Promise<void> {
  const ship = order.shipping || {};
  const utm = (order.utmData && typeof order.utmData === 'object'
    ? order.utmData
    : {}) as Record<string, unknown>;

  await dispatchServerConversion({
    eventName: 'Purchase',
    eventId: order.orderId,
    value: Number(order.total || 0),
    currency: 'USD',
    contentName: `PawPeel ${order.styleId || 'custom'} vinyl stickers`,
    contentIds: [order.styleId || 'custom-pet-stickers'],
    numItems: order.sheetCount || 1,
    user: {
      email: ship.email || context?.email,
      fullName: ship.fullName || context?.fullName,
      city: ship.city || context?.city,
      state: ship.state || context?.state,
      zip: ship.zip || context?.zip,
      country: ship.country || context?.country || 'US',
      clientIp: context?.clientIp,
      userAgent: context?.userAgent,
      fbp: context?.fbp || (typeof utm.fbp === 'string' ? utm.fbp : undefined),
      fbc: context?.fbc || (typeof utm.fbc === 'string' ? utm.fbc : undefined),
      ttclid: context?.ttclid || (typeof utm.ttclid === 'string' ? utm.ttclid : undefined),
      eventSourceUrl:
        context?.eventSourceUrl ||
        (typeof utm.eventSourceUrl === 'string' ? utm.eventSourceUrl : 'https://pawpeel.com/checkout'),
    },
  });
}

export async function trackServerInitiateCheckout(params: {
  orderId: string;
  value: number;
  styleId: string;
  sheetCount: number;
  user: ConversionUserContext;
}): Promise<void> {
  await dispatchServerConversion({
    eventName: 'InitiateCheckout',
    eventId: `ic_${params.orderId}`,
    value: params.value,
    currency: 'USD',
    contentName: `PawPeel ${params.styleId} vinyl stickers`,
    contentIds: [params.styleId],
    numItems: params.sheetCount,
    user: params.user,
  });
}

export async function trackServerLead(params: {
  leadId: string;
  styleId: string;
  petType: string;
  user: ConversionUserContext;
}): Promise<void> {
  await dispatchServerConversion({
    eventName: 'Lead',
    eventId: `lead_${params.leadId}`,
    value: 0,
    currency: 'USD',
    contentName: `PawPeel ${params.petType} ${params.styleId} preview`,
    contentIds: [params.styleId],
    numItems: 1,
    user: params.user,
  });
}
