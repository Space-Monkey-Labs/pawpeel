import { getApiUrl } from './apiConfig';
import { CATALOG_VERSION, type PetType } from '../utils/catalog';
import { formatGenerationHttpError, parseSseChunk } from '../utils/sseParser';
import type { UtmData } from '../utils/tracking';

export interface GenerationProgress {
  step: string;
  message: string;
  progress: number;
}

export interface GeneratedStickerResult {
  uri: string;
  firebaseUrl: string | null;
  usedFallback?: boolean;
}

export interface OrderItemPayload {
  size: string;
  quantity: number;
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  address: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface OrderResult {
  orderId: string;
  status: string;
  total: number;
  items: OrderItemPayload[];
  shipping: ShippingDetails;
  estimatedDelivery: string;
  createdAt: string;
}

export function dataURItoBlob(dataURI: string): Blob {
  if (!dataURI || !dataURI.includes(',')) {
    return new Blob([], { type: 'image/png' });
  }
  const [header, base64] = dataURI.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mimeString = mimeMatch ? mimeMatch[1] : 'image/png';
  const byteString = atob(base64);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mimeString });
}

const MAX_UPLOAD_DIMENSION = 1024;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read pet photo data.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read pet photo data.'));
    reader.readAsDataURL(blob);
  });
}

async function normalizeImageBlobForUpload(blob: Blob): Promise<{ blob: Blob; filename: string }> {
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const needsConversion = !allowedMimes.has(blob.type) || blob.size > 400 * 1024;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { blob, filename: 'pet-photo.jpg' };
  }

  try {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const maxSide = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
      if (!needsConversion && maxSide <= MAX_UPLOAD_DIMENSION) {
        const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
        return { blob, filename: `pet-photo.${ext}` };
      }

      const scale = maxSide > MAX_UPLOAD_DIMENSION ? MAX_UPLOAD_DIMENSION / maxSide : 1;
      const targetW = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
      const targetH = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return { blob, filename: 'pet-photo.jpg' };
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const resizedBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((out) => resolve(out), 'image/jpeg', 0.86)
      );

      if (resizedBlob && resizedBlob.size > 0) {
        return {
          blob: resizedBlob,
          filename: 'pet-photo.jpg',
        };
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall through to original blob if browser canvas conversion is unavailable
  }

  return { blob, filename: 'pet-photo.png' };
}

export async function processImageWithProgress(
  imageSource: Blob | string,
  styleId: string,
  onProgress?: (event: GenerationProgress) => void,
  petType: PetType = 'dog',
  signal?: AbortSignal
): Promise<GeneratedStickerResult> {
  let rawBlob: Blob;
  if (typeof imageSource === 'string') {
    if (imageSource.startsWith('data:')) {
      rawBlob = dataURItoBlob(imageSource);
    } else {
      const resp = await fetch(imageSource, { signal });
      rawBlob = await resp.blob();
    }
  } else {
    rawBlob = imageSource;
  }

  if (!rawBlob || rawBlob.size === 0) {
    throw new Error('Could not read the selected pet photo. Please try choosing another image.');
  }

  onProgress?.({
    step: 'uploading',
    message: 'Preparing your pet photo...',
    progress: 18,
  });

  const { blob: uploadBlob } = await normalizeImageBlobForUpload(rawBlob);
  const imageDataUrl = await blobToDataUrl(uploadBlob);

  onProgress?.({
    step: 'generating',
    message: 'Illustrating your custom vinyl sticker...',
    progress: 32,
  });

  const jsonApiUrl = getApiUrl('/generate-sticker');
  let response: Response;
  try {
    response = await fetch(jsonApiUrl, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        imageDataUrl,
        style: styleId,
        petType,
      }),
      signal,
    });
  } catch (err) {
    if (
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      throw err;
    }
    throw new Error(
      'Unable to reach the PawPeel sticker generator right now. Please check your connection and try again.'
    );
  }

  let contentType = (response.headers.get('content-type') || '').toLowerCase();

  if (response.redirected && response.url.includes('__cookie_check')) {
    throw new Error(
      'Your preview session timed out while idle. Please refresh the page and tap Try again.'
    );
  }

  // Transparently fall back to /api/process-image-stream if a running server hasn't restarted to mount /api/generate-sticker yet
  if (
    (response.status === 404 || (response.ok && !contentType.includes('application/json'))) &&
    !response.redirected
  ) {
    const formData = new FormData();
    formData.append('file', uploadBlob, 'pet-photo.jpg');
    formData.append('style', styleId);
    formData.append('pet_type', petType);
    response = await fetch(getApiUrl('/process-image-stream'), {
      method: 'POST',
      credentials: 'same-origin',
      body: formData,
      signal,
    });
    contentType = (response.headers.get('content-type') || '').toLowerCase();
  }

  if (!response.ok) {
    let errorDetail = '';
    try {
      const json = (await response.json()) as {
        error?: string;
        detail?: string;
        message?: string;
      };
      errorDetail = json.detail || json.error || json.message || '';
    } catch {
      errorDetail = (await response.text().catch(() => '')).trim();
    }
    throw new Error(formatGenerationHttpError(response.status, errorDetail));
  }

  if (contentType.includes('application/json')) {
    const data = (await response.json()) as {
      ok?: boolean;
      image?: string;
      image_url?: string;
      detail?: string;
      error?: string;
    };
    if (!data.image) {
      throw new Error(
        data.detail ||
          data.error ||
          'Sticker generation ended without returning an image. Please try again.'
      );
    }
    onProgress?.({
      step: 'complete',
      message: 'Your sticker preview is ready!',
      progress: 100,
    });
    return {
      uri: data.image,
      firebaseUrl: data.image_url || null,
      usedFallback: false,
    };
  }

  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalImageUri: string | null = null;
    let finalFirebaseUrl: string | null = null;

    const handleEvents = (events: ReturnType<typeof parseSseChunk>['events']) => {
      for (const payload of events) {
        onProgress?.({
          step: payload.step,
          message: payload.message,
          progress: payload.progress,
        });
        if (payload.step === 'error') {
          throw new Error(payload.message || 'Sticker generation failed. Please try again.');
        }
        if (payload.step === 'complete' && payload.image) {
          finalImageUri = payload.image;
          if (payload.image_url) {
            finalFirebaseUrl = payload.image_url;
          }
        }
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunkText = decoder.decode(value, { stream: true });
      const parsed = parseSseChunk(buffer, chunkText, false);
      buffer = parsed.remainder;
      handleEvents(parsed.events);
    }

    const finalParsed = parseSseChunk(buffer, decoder.decode(), true);
    handleEvents(finalParsed.events);

    if (!finalImageUri) {
      throw new Error('Sticker generation ended without returning an image. Please try again.');
    }

    return {
      uri: finalImageUri,
      firebaseUrl: finalFirebaseUrl,
      usedFallback: false,
    };
  }

  throw new Error(
    'Your preview session refreshed in the background. Please reload the page and tap Try again.'
  );
}

export interface PaymentConfig {
  mode: 'stripe' | 'preview';
  publishableKey: string | null;
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  const envKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
  if (envKey && envKey.startsWith('pk_')) {
    return { mode: 'stripe', publishableKey: envKey };
  }

  try {
    const response = await fetch(getApiUrl('/stripe-key'), {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { mode: 'preview', publishableKey: null };
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { mode: 'preview', publishableKey: null };
    }
    const data = (await response.json()) as {
      mode?: string;
      publishableKey?: string | null;
    };
    if (data.publishableKey && data.publishableKey.startsWith('pk_')) {
      return { mode: 'stripe', publishableKey: data.publishableKey };
    }
    return { mode: 'preview', publishableKey: null };
  } catch {
    return { mode: 'preview', publishableKey: null };
  }
}

export async function fetchStripePublishableKey(): Promise<string> {
  const config = await fetchPaymentConfig();
  if (config.mode === 'stripe' && config.publishableKey) {
    return config.publishableKey;
  }
  throw new Error('Stripe keys not configured yet.');
}

export async function submitPreviewOrder(params: {
  styleId: string;
  shipping: ShippingDetails;
  items: OrderItemPayload[];
  promoCode: string;
  digitalPack?: boolean;
  total: number;
}): Promise<OrderResult & { digitalPack?: boolean }> {
  const response = await fetch(getApiUrl('/preview-order'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(params),
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (response.ok && contentType.includes('application/json')) {
    return response.json();
  }

  if (contentType.includes('application/json')) {
    const failure = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(failure.detail || `Preview order failed (HTTP ${response.status})`);
  }

  // Fallback if the dev server hasn't restarted to mount /api/preview-order yet
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = Math.random().toString(16).slice(2, 8).toUpperCase();
  return {
    orderId: `PP-TEST-${datePart}-${randomPart}`,
    status: 'preview',
    total: params.total,
    items: params.items,
    shipping: params.shipping,
    digitalPack: params.digitalPack,
    estimatedDelivery: 'Preview test order (no card charged)',
    createdAt: new Date().toISOString(),
  };
}

export async function createPaymentIntent(params: {
  total: number;
  styleId: string;
  shipping: ShippingDetails;
  items: OrderItemPayload[];
  imageUrl: string | null;
  promoCode: string;
  digitalPack?: boolean;
  referralSource: string | null;
  utmData: UtmData | null;
  fbp?: string;
  fbc?: string;
  ttclid?: string;
  eventSourceUrl?: string;
  checkoutEventId?: string;
}): Promise<{ clientSecret: string; orderId: string; paymentIntentId: string }> {
  const response = await fetch(getApiUrl('/create-payment-intent'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      ...params,
      catalogVersion: CATALOG_VERSION,
    }),
  });

  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || `Payment setup failed (HTTP ${response.status})`);
  }

  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data;
}

export async function confirmOrderWithBackend(orderData: {
  orderId: string;
  paymentIntentId: string;
  items: OrderItemPayload[];
  shipping: ShippingDetails;
  total: number;
  imageUrl: string | null;
  promoCode: string;
  digitalPack?: boolean;
}): Promise<OrderResult & { digitalPack?: boolean }> {
  const response = await fetch(getApiUrl('/order'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      orderId: orderData.orderId,
      paymentIntentId: orderData.paymentIntentId,
    }),
  });

  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || `Order confirmation failed (${response.status})`);
  }

  return {
    orderId: orderData.orderId,
    status: 'confirmed',
    total: orderData.total,
    items: orderData.items,
    shipping: orderData.shipping,
    digitalPack: orderData.digitalPack,
    estimatedDelivery: '5–7 business days after 1–3 day printing',
    createdAt: new Date().toISOString(),
  };
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  message: string;
  context?: string;
}): Promise<{ delivery?: string }> {
  const response = await fetch(getApiUrl('/contact'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || 'Could not send message right now.');
  }
  const data = await response.json().catch(() => ({}));
  if (data.ok === false) {
    throw new Error(data.error || 'Could not send message right now.');
  }
  return data;
}

export async function submitLeadForPromo(payload: {
  email: string;
  styleId: string;
  petType: PetType;
  sheets: number;
  artworkUrl?: string | null;
  fbp?: string;
  fbc?: string;
  ttclid?: string;
  eventSourceUrl?: string;
}): Promise<{ ok: boolean; promoCode: string; emailSent?: boolean; leadSaved?: boolean }> {
  const response = await fetch(getApiUrl('/notify/lead'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || 'Unable to apply offer right now.');
  }
  return response.json();
}

export interface IntegrationHealth {
  railwayUrl: string;
  railwayHealthy: boolean;
  firebaseConnected?: boolean;
  firebaseProjectId?: string | null;
  firebaseStorageBucket?: string | null;
  firebaseError?: string | null;
  stripeConfigured: boolean;
  stripeMode?: 'live' | 'test' | 'preview';
  catalogLive: boolean;
  telegramMode: 'direct' | 'railway-relay' | 'unconfigured';
  resendConfigured: boolean;
  geminiConfigured: boolean;
  metaCapiConfigured?: boolean;
  tiktokEventsConfigured?: boolean;
}

export async function fetchAdminAuthStatus(): Promise<{
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
}> {
  const response = await fetch(getApiUrl('/admin/auth-status'), {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    return { configured: true, mode: 'env' };
  }
  return response.json();
}

export async function claimAdminPasscode(passcode: string): Promise<{ ok: boolean }> {
  const response = await fetch(getApiUrl('/admin/claim'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(failure.detail || 'Could not set Fulfillment Portal password.');
  }
  return response.json();
}

export async function fetchAdminIntegrations(secret: string): Promise<IntegrationHealth> {
  const response = await fetch(getApiUrl('/admin/integrations'), {
    credentials: 'same-origin',
    headers: { 'X-Admin-Secret': secret },
  });
  if (!response.ok) {
    throw new Error('Unable to check backend integrations.');
  }
  return response.json();
}

export async function sendTestTelegramNotification(
  secret: string
): Promise<{ ok: boolean; delivery: string }> {
  const response = await fetch(getApiUrl('/admin/test-telegram'), {
    method: 'POST',
    headers: { 'X-Admin-Secret': secret },
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || 'Test Telegram notification failed.');
  }
  return response.json();
}

export async function sendTestEmailNotification(
  secret: string,
  email: string,
  template: 'order-confirmation' | 'order-shipped' = 'order-confirmation'
): Promise<{ ok: boolean; delivery: string; from: string; template: string }> {
  const response = await fetch(getApiUrl('/admin/test-email'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Secret': secret,
    },
    body: JSON.stringify({ email, template }),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || 'Test email delivery failed.');
  }
  return response.json();
}

export interface PromoValidationResult {
  valid: boolean;
  code?: string;
  kind?: 'percent' | 'fixed_total';
  discountRate?: number;
  fixedTotalCents?: number;
  label?: string;
  detail?: string;
}

export async function validatePromoCode(code: string): Promise<PromoValidationResult> {
  const response = await fetch(getApiUrl('/promo/validate'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (response.status === 429) {
    const failure = (await response.json().catch(() => ({}))) as { detail?: string };
    return {
      valid: false,
      detail: failure.detail || 'Too many promo checks. Please wait a few minutes.',
    };
  }

  if (!response.ok) {
    return { valid: false };
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return { valid: false };
  }
  return response.json();
}

export interface AdminLiveTestPromoStatus {
  source: 'env' | 'admin' | 'none';
  enabled: boolean;
  code: string | null;
  targetCents: number;
  autoDisableAfterUse: boolean;
  useCount: number;
  updatedAt: string | null;
}

export async function fetchAdminLiveTestPromo(
  secret: string
): Promise<AdminLiveTestPromoStatus> {
  const response = await fetch(getApiUrl('/admin/live-test-promo'), {
    credentials: 'same-origin',
    headers: { 'X-Admin-Secret': secret, Accept: 'application/json' },
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(failure.detail || 'Unable to load live test discount code.');
  }
  return response.json();
}

export async function updateAdminLiveTestPromo(
  secret: string,
  payload: {
    action?: 'generate' | 'save' | 'disable';
    code?: string;
    targetCents?: number;
    enabled?: boolean;
    autoDisableAfterUse?: boolean;
  }
): Promise<AdminLiveTestPromoStatus> {
  const response = await fetch(getApiUrl('/admin/live-test-promo'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Secret': secret,
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(failure.detail || 'Unable to update live test discount code.');
  }
  return response.json();
}

export async function fetchAdminArtworkBlob(
  secret: string,
  url: string,
  orderId: string
): Promise<Blob> {
  const response = await fetch(getApiUrl('/admin/download-artwork'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Secret': secret,
    },
    body: JSON.stringify({ url, orderId }),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.detail || 'Could not download artwork.');
  }
  return response.blob();
}

export async function downloadAdminArtwork(
  secret: string,
  url: string,
  orderId: string
): Promise<void> {
  const blob = await fetchAdminArtworkBlob(secret, url, orderId);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `pawpeel-${orderId.replace(/[^a-zA-Z0-9_-]/g, '')}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
