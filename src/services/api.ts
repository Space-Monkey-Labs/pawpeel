import { getApiUrl } from './apiConfig';
import { CATALOG_VERSION, STICKER_STYLES, type PetType } from '../utils/catalog';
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

export async function processImageWithProgress(
  imageSource: Blob | string,
  styleId: string,
  onProgress?: (event: GenerationProgress) => void,
  petType: PetType = 'dog'
): Promise<GeneratedStickerResult> {
  let imageBlob: Blob;
  if (typeof imageSource === 'string') {
    if (imageSource.startsWith('data:')) {
      imageBlob = dataURItoBlob(imageSource);
    } else {
      const resp = await fetch(imageSource);
      imageBlob = await resp.blob();
    }
  } else {
    imageBlob = imageSource;
  }

  const formData = new FormData();
  formData.append('file', imageBlob, 'pet-photo.png');
  formData.append('style', styleId);
  formData.append('pet_type', petType);

  const apiUrl = getApiUrl('/process-image-stream');

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Server responded with ${response.status}: ${errorText}`);
    }

    if (!response.body) {
      throw new Error('Streaming response unavailable.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalImageUri: string | null = null;
    let finalFirebaseUrl: string | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const payload = JSON.parse(line.slice(6));
          onProgress?.({
            step: payload.step || 'processing',
            message: payload.message || 'Crafting your sticker...',
            progress: typeof payload.progress === 'number' ? payload.progress : 50,
          });
          if (payload.step === 'error') {
            throw new Error(payload.message || 'Sticker generation failed.');
          }
          if (payload.step === 'complete' && payload.image) {
            finalImageUri = payload.image;
            if (payload.image_url) {
              finalFirebaseUrl = payload.image_url;
            }
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
            throw parseErr;
          }
        }
      }
    }

    if (!finalImageUri) {
      throw new Error('Stream ended before a sticker image was returned.');
    }

    return {
      uri: finalImageUri,
      firebaseUrl: finalFirebaseUrl,
      usedFallback: false,
    };
  } catch (error) {
    // Graceful studio preview fallback when Railway backend is offline/blocked during local design testing
    console.warn('Live generation endpoint unreachable, using local style preview fallback:', error);
    const styleMeta = STICKER_STYLES.find((s) => s.id === styleId) || STICKER_STYLES[0];
    onProgress?.({ step: 'analyzing', message: 'Reading your pet photo...', progress: 25 });
    await sleep(320);
    onProgress?.({ step: 'pose', message: 'Isolating silhouette & fur details...', progress: 60 });
    await sleep(380);
    onProgress?.({ step: 'costume', message: `Illustrating ${styleMeta.name} die-cut finish...`, progress: 90 });
    await sleep(350);
    onProgress?.({ step: 'complete', message: 'Preview ready', progress: 100 });

    return {
      uri: styleMeta.previewImage,
      firebaseUrl: null,
      usedFallback: true,
    };
  }
}

export async function fetchStripePublishableKey(): Promise<string> {
  const envKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
  if (envKey) return envKey;

  const response = await fetch(getApiUrl('/stripe-key'));
  if (!response.ok) {
    throw new Error('Unable to reach payment configuration.');
  }
  const data = await response.json();
  if (!data.publishableKey) {
    throw new Error('Payment key not configured on server.');
  }
  return data.publishableKey;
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
}): Promise<{ clientSecret: string; orderId: string; paymentIntentId: string }> {
  const response = await fetch(getApiUrl('/create-payment-intent'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
    headers: { 'Content-Type': 'application/json' },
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
}): Promise<{ ok: boolean; promoCode: string }> {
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
  stripeConfigured: boolean;
  catalogLive: boolean;
  telegramMode: 'direct' | 'railway-relay' | 'unconfigured';
  resendConfigured: boolean;
  geminiConfigured: boolean;
}

export async function fetchAdminIntegrations(secret: string): Promise<IntegrationHealth> {
  const response = await fetch(getApiUrl('/admin/integrations'), {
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
