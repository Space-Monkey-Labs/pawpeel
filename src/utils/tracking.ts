import { getPromoDiscountRate } from './catalog';

const STORAGE_KEY = 'pawpeel_tracking';
const DEFAULT_15_PROMO = 'SAVE15';
const META_PIXEL_ID = '1314776403753236';
const META_AD_UTM_SOURCES = new Set([
  'facebook',
  'fb',
  'instagram',
  'ig',
  'meta',
  'meta_ads',
  'fb_ads',
]);

export function resolveAutoPromoCode(params: {
  rawPromo?: string | null;
  rawRef?: string | null;
  utmSource?: string | null;
}): string | null {
  const formattedPromo = (params.rawPromo || '').trim().toUpperCase();
  if (formattedPromo) {
    if (formattedPromo === 'NONE' || formattedPromo === 'OFF' || formattedPromo === '0') {
      return null;
    }
    if (formattedPromo === '15' || formattedPromo === '15%' || formattedPromo === '0.15') {
      return DEFAULT_15_PROMO;
    }
    if (getPromoDiscountRate(formattedPromo) > 0) {
      return formattedPromo;
    }
  }

  const normalizedSource = (params.utmSource || '').trim().toLowerCase();
  if ((params.rawRef || '').trim() || META_AD_UTM_SOURCES.has(normalizedSource)) {
    return DEFAULT_15_PROMO;
  }

  return null;
}

export interface UtmData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

export interface TrackingData {
  referralSource: string | null;
  appliedPromo: string | null;
  utmData: UtmData;
  fbp?: string | null;
  fbc?: string | null;
  ttclid?: string | null;
  lastUpdated?: string;
}

export interface AdAttributionContext {
  fbp?: string;
  fbc?: string;
  ttclid?: string;
  eventSourceUrl?: string;
}

export interface InitTrackingResult extends TrackingData {
  newlyAppliedPromo: boolean;
  newlyTrackedReferral: boolean;
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    ttq?: {
      track: (
        event: string,
        data?: Record<string, unknown>,
        options?: { event_id?: string }
      ) => void;
      identify: (data: Record<string, unknown>) => void;
      page: () => void;
    };
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function getTrackingData(): TrackingData {
  if (typeof window === 'undefined') {
    return { referralSource: null, appliedPromo: null, utmData: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      referralSource: parsed?.referralSource ?? null,
      appliedPromo: parsed?.appliedPromo ?? null,
      utmData: parsed?.utmData ?? {},
      fbp: readCookie('_fbp') || parsed?.fbp || null,
      fbc: readCookie('_fbc') || parsed?.fbc || null,
      ttclid: parsed?.ttclid || null,
      lastUpdated: parsed?.lastUpdated,
    };
  } catch {
    return { referralSource: null, appliedPromo: null, utmData: {} };
  }
}

export function getAdAttributionContext(): AdAttributionContext {
  if (typeof window === 'undefined') return {};
  const data = getTrackingData();
  return {
    ...(data.fbp ? { fbp: data.fbp } : {}),
    ...(data.fbc ? { fbc: data.fbc } : {}),
    ...(data.ttclid ? { ttclid: data.ttclid } : {}),
    eventSourceUrl: window.location.href,
  };
}

export function initUrlTracking(): InitTrackingResult {
  if (typeof window === 'undefined') {
    return {
      referralSource: null,
      appliedPromo: null,
      utmData: {},
      newlyAppliedPromo: false,
      newlyTrackedReferral: false,
    };
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const existing = getTrackingData();
    const updated: TrackingData = {
      ...existing,
      utmData: { ...(existing.utmData || {}) },
    };

    let newlyAppliedPromo = false;
    let newlyTrackedReferral = false;

    const rawRef = params.get('ref') || params.get('referral') || params.get('creator');
    const rawPromo = params.get('promo') || params.get('code') || params.get('discount');
    const utmSource = params.get('utm_source');
    const utmMedium = params.get('utm_medium');
    const utmCampaign = params.get('utm_campaign');
    const utmContent = params.get('utm_content');
    const utmTerm = params.get('utm_term');
    const hasUtm = Boolean(utmSource || utmMedium || utmCampaign || utmContent || utmTerm);

    if (rawRef) {
      const cleanRef = rawRef.trim().toLowerCase();
      if (cleanRef && updated.referralSource !== cleanRef) {
        updated.referralSource = cleanRef;
        newlyTrackedReferral = true;
      }
    } else if (utmCampaign && !updated.referralSource) {
      updated.referralSource = utmCampaign.trim().toLowerCase();
    }

    if (hasUtm) {
      updated.utmData = {
        utm_source: utmSource || updated.utmData.utm_source || '',
        utm_medium: utmMedium || updated.utmData.utm_medium || '',
        utm_campaign: utmCampaign || updated.utmData.utm_campaign || '',
        utm_content: utmContent || updated.utmData.utm_content || '',
        utm_term: utmTerm || updated.utmData.utm_term || '',
      };
    }

    const promoToApply = resolveAutoPromoCode({
      rawPromo,
      rawRef,
      utmSource,
    });

    if (promoToApply && updated.appliedPromo !== promoToApply) {
      updated.appliedPromo = promoToApply;
      newlyAppliedPromo = true;
    }

    const fbclid = params.get('fbclid');
    const ttclid = params.get('ttclid');
    const cookieFbp = readCookie('_fbp');
    const cookieFbc = readCookie('_fbc');
    let hasClickIds = false;

    if (cookieFbp && updated.fbp !== cookieFbp) {
      updated.fbp = cookieFbp;
      hasClickIds = true;
    }
    if (cookieFbc && updated.fbc !== cookieFbc) {
      updated.fbc = cookieFbc;
      hasClickIds = true;
    } else if (fbclid) {
      updated.fbc = `fb.1.${Date.now()}.${fbclid.trim().slice(0, 100)}`;
      hasClickIds = true;
    }
    if (ttclid && updated.ttclid !== ttclid) {
      updated.ttclid = ttclid.trim().slice(0, 128);
      hasClickIds = true;
    }

    if (newlyTrackedReferral || newlyAppliedPromo || hasUtm || hasClickIds) {
      updated.lastUpdated = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }

    return {
      ...updated,
      newlyAppliedPromo,
      newlyTrackedReferral,
    };
  } catch {
    return {
      ...getTrackingData(),
      newlyAppliedPromo: false,
      newlyTrackedReferral: false,
    };
  }
}

export interface CustomerMatchInfo {
  fullName?: string;
  email?: string;
  city?: string;
  state?: string;
  zip?: string;
}

function getAdvancedMatchingData(details?: CustomerMatchInfo): Record<string, string> {
  if (!details) return {};
  const nameParts = (details.fullName || '').trim().split(/\s+/);
  const fn = nameParts[0]?.toLowerCase() || '';
  const ln = nameParts.slice(1).join(' ').toLowerCase() || '';
  const em = (details.email || '').trim().toLowerCase();
  const ct = (details.city || '').trim().toLowerCase().replace(/\s+/g, '');
  const st = (details.state || '').trim().toLowerCase();
  const zp = (details.zip || '').trim().toLowerCase();

  const out: Record<string, string> = {};
  if (em) out.em = em;
  if (fn) out.fn = fn;
  if (ln) out.ln = ln;
  if (ct) out.ct = ct;
  if (st) out.st = st;
  if (zp) out.zp = zp;
  return out;
}

// Mid-funnel Meta & TikTok conversion events to train ad algorithms faster
export function trackPhotoUploaded(petType: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.fbq?.('track', 'ViewContent', {
      content_name: 'Pet Photo Uploaded',
      content_category: petType,
      content_type: 'product',
    });
    window.ttq?.track('ViewContent', {
      content_name: 'Pet Photo Uploaded',
      content_type: 'product',
    });
  } catch {
    // Non-blocking analytics
  }
}

export function trackStyleGenerated(styleId: string, petType: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.fbq?.('track', 'CustomizeProduct', {
      content_name: `Sticker Preview - ${styleId}`,
      content_ids: [styleId],
      content_category: petType,
    });
    window.ttq?.track('ClickButton', {
      content_name: `Generate Style ${styleId}`,
      content_id: styleId,
    });
  } catch {
    // Non-blocking analytics
  }
}

export function trackAddToCart(value: number, styleId: string, sheets: number): void {
  if (typeof window === 'undefined') return;
  try {
    const rounded = Number(value.toFixed(2));
    window.fbq?.('track', 'AddToCart', {
      value: rounded,
      currency: 'USD',
      content_ids: [styleId || 'custom_stickers'],
      content_type: 'product',
      num_items: sheets,
    });
    window.ttq?.track('AddToCart', {
      value: rounded,
      currency: 'USD',
      content_id: styleId || 'custom_stickers',
      content_type: 'product',
      quantity: sheets,
    });
  } catch {
    // Non-blocking analytics
  }
}

export function createCheckoutEventId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `ic_${crypto.randomUUID()}`;
    }
  } catch {
    // fall through
  }
  return `ic_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function trackInitiateCheckout(
  value: number,
  details?: CustomerMatchInfo,
  eventId?: string
): void {
  if (typeof window === 'undefined' || !value) return;
  try {
    const rounded = Number(value.toFixed(2));
    const userData = getAdvancedMatchingData(details);
    if (window.ttq) {
      if (details?.email) {
        window.ttq.identify({ email: details.email.trim().toLowerCase() });
      }
      window.ttq.track(
        'InitiateCheckout',
        {
          value: rounded,
          currency: 'USD',
          content_id: 'custom_stickers',
          content_type: 'product_group',
        },
        eventId ? { event_id: eventId } : undefined
      );
    }
    if (window.fbq) {
      if (Object.keys(userData).length > 0) {
        window.fbq('init', META_PIXEL_ID, userData);
      }
      window.fbq(
        'track',
        'InitiateCheckout',
        {
          value: rounded,
          currency: 'USD',
          content_ids: ['custom_stickers'],
          content_type: 'product_group',
        },
        eventId ? { eventID: eventId } : undefined
      );
    }
  } catch {
    // Non-blocking analytics
  }
}

export function trackPurchase(
  orderId: string,
  value: number,
  quantity: number,
  details?: CustomerMatchInfo
): void {
  if (typeof window === 'undefined') return;
  try {
    const rounded = Number(value.toFixed(2));
    const userData = getAdvancedMatchingData(details);
    if (window.ttq) {
      if (details?.email) {
        window.ttq.identify({
          email: details.email.trim().toLowerCase(),
          external_id: orderId,
        });
      }
      // TikTok dedup reads event_id from the options argument, not properties.
      window.ttq.track(
        'CompletePayment',
        {
          value: rounded,
          currency: 'USD',
          content_type: 'product',
          content_id: orderId,
          quantity,
        },
        { event_id: orderId }
      );
    }
    if (window.fbq) {
      if (Object.keys(userData).length > 0) {
        window.fbq('init', META_PIXEL_ID, userData);
      }
      window.fbq(
        'track',
        'Purchase',
        {
          value: rounded,
          currency: 'USD',
          content_type: 'product',
          content_ids: [orderId],
          num_items: quantity,
        },
        { eventID: orderId }
      );
    }
  } catch {
    // Non-blocking analytics
  }
}
