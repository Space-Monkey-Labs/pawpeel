import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { CATALOG_VERSION, getPromoDiscountRate } from '../utils/catalog.ts';
import {
  STYLE_LABELS,
  buildStickerPrompt,
  normalizeMimeType,
  normalizePetType,
} from '../utils/stickerPrompts.ts';
import {
  calculateAuthoritativeOrderCents,
  validateOrderItems,
  validateShippingDetails,
} from '../utils/orderPricing.ts';
import {
  createOrderInFirestore,
  deleteOrderFromFirestore,
  getFirebaseHealth,
  getOrderFromFirestore,
  isValidFirestoreDocId,
  listOrdersFromFirestore,
  loadClaimedAdminHash,
  loadLiveTestPromoConfig,
  saveClaimedAdminHashOnce,
  saveLeadInFirestore,
  saveLiveTestPromoConfig,
  updateOrderInFirestore,
  uploadStickerToFirebaseStorage,
  type AdminAuthHashDoc,
  type PersistedOrderRecord,
} from './firebaseService.ts';
import {
  PAWPEEL_CONTACT_EMAIL,
  isResendConfigured,
  isTelegramConfigured,
  maskEmail,
  sendNewOrderNotifications,
  sendOrderShippedEmail,
  sendPreviewRecoveryEmail,
  sendTelegramMessage,
  sendTestNotificationEmail,
} from './notifications.ts';
import {
  extractClientIp,
  isMetaCapiConfigured,
  sanitizeCheckoutEventId,
  isTikTokEventsConfigured,
  trackServerInitiateCheckout,
  trackServerLead,
  trackServerPurchase,
  type ConversionUserContext,
} from './conversionApi.ts';
import {
  hashAdminPasscode,
  isAllowedArtworkDownloadUrl,
  isAllowedTrackingUrl,
  timingSafeStringEqual,
  verifyScryptPasscode,
  verifyStripeWebhookSignature,
} from './adminSecurity.ts';
import {
  applyLiveTestPromoUse,
  clampTestPromoCents,
  generateLiveTestPromoCode,
  isValidTestPromoCode,
  matchLiveTestPromoCode,
  normalizeTestPromoCode,
  resolveEffectiveLiveTestPromo,
  type EffectiveLiveTestPromo,
  type LiveTestPromoDoc,
} from './liveTestPromo.ts';

function getStripeConfig(): {
  publishableKey: string;
  secretKey: string;
  configured: boolean;
  mode: 'live' | 'test' | 'preview';
} {
  const publishableKey = (process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const validPub = publishableKey.startsWith('pk_');
  const validSec = secretKey.startsWith('sk_') || secretKey.startsWith('rk_');
  const configured = validPub && validSec;
  const mode = !configured
    ? 'preview'
    : publishableKey.startsWith('pk_live_')
      ? 'live'
      : 'test';
  return {
    publishableKey: validPub ? publishableKey : '',
    secretKey: validSec ? secretKey : '',
    configured,
    mode,
  };
}

function generateOrderId(prefix = 'ORD'): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}

// Session fallback store used only when Firebase credentials are unavailable or revoked
const sessionOrders = new Map<string, PersistedOrderRecord>();

function recordSessionOrder(record: PersistedOrderRecord): void {
  if (sessionOrders.size >= 500) {
    const oldestKey = sessionOrders.keys().next().value;
    if (oldestKey) sessionOrders.delete(oldestKey);
  }
  sessionOrders.set(record.orderId, record);
}

// Admin authentication: env ADMIN_SECRET takes precedence; otherwise one-time claimed scrypt hash
let claimedAdminHashMemory: AdminAuthHashDoc | null = null;
let loadedClaimedHashFromFirestore = false;

// Live payment test discount code: env LIVE_TEST_PROMO_CODE takes precedence; otherwise admin-managed Firestore/memory config
let liveTestPromoMemory: LiveTestPromoDoc | null = null;
let loadedLiveTestPromoFromFirestore = false;

async function getStoredLiveTestPromo(): Promise<LiveTestPromoDoc | null> {
  if (!loadedLiveTestPromoFromFirestore) {
    loadedLiveTestPromoFromFirestore = true;
    const persisted = await loadLiveTestPromoConfig();
    if (persisted) {
      liveTestPromoMemory = persisted;
    }
  }
  return liveTestPromoMemory;
}

async function getEffectiveLiveTestPromo(): Promise<EffectiveLiveTestPromo> {
  const stored = await getStoredLiveTestPromo();
  return resolveEffectiveLiveTestPromo({
    envCode: process.env.LIVE_TEST_PROMO_CODE,
    envCents: process.env.LIVE_TEST_PROMO_CENTS,
    storedConfig: stored,
  });
}

async function recordLiveTestPromoConsumption(promoCode: string | null | undefined): Promise<void> {
  if (!promoCode) return;
  const effective = await getEffectiveLiveTestPromo();
  const matched = matchLiveTestPromoCode(promoCode, effective);
  if (!matched.matched || matched.source !== 'admin') return;
  const stored = await getStoredLiveTestPromo();
  if (!stored) return;
  const updated = applyLiveTestPromoUse(stored);
  liveTestPromoMemory = updated;
  await saveLiveTestPromoConfig(updated).catch(() => false);
}

async function getClaimedAdminHash(): Promise<AdminAuthHashDoc | null> {
  if (claimedAdminHashMemory) return claimedAdminHashMemory;
  if (!loadedClaimedHashFromFirestore) {
    loadedClaimedHashFromFirestore = true;
    const persisted = await loadClaimedAdminHash();
    if (persisted) {
      claimedAdminHashMemory = persisted;
    }
  }
  return claimedAdminHashMemory;
}

async function getAdminAuthMode(): Promise<'env' | 'claimed' | 'unclaimed'> {
  const envSecret = (process.env.ADMIN_SECRET || '').trim();
  if (envSecret) return 'env';
  const claimed = await getClaimedAdminHash();
  return claimed ? 'claimed' : 'unclaimed';
}

async function isValidAdminSecret(candidate: string | undefined): Promise<boolean> {
  const raw = (candidate || '').trim();
  if (!raw) return false;
  const envSecret = (process.env.ADMIN_SECRET || '').trim();
  if (envSecret) {
    return timingSafeStringEqual(raw, envSecret);
  }
  const claimed = await getClaimedAdminHash();
  if (!claimed) return false;
  return verifyScryptPasscode(raw, claimed);
}

async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const headerSecret = String(req.headers['x-admin-secret'] || '').trim();
  const valid = await isValidAdminSecret(headerSecret);
  if (!valid) {
    res.status(401).json({ detail: 'Unauthorized. Please sign in to the Fulfillment Portal.' });
    return false;
  }
  return true;
}

function getRailwayApiUrl(): string {
  return (process.env.RAILWAY_API_URL || '').replace(/\/$/, '');
}

// Dedicated v1beta Gemini client for gemini-nano-banana-3 native transparent PNG generation
function getImageBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please select a billing-enabled API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function extractImageFromInteraction(
  interaction: unknown,
  apiKey: string
): Promise<{ data: string; mimeType: string } | null> {
  const res = interaction as {
    output_image?: { data?: string; uri?: string; mime_type?: string };
    outputs?: Array<{ type?: string; data?: string; uri?: string; mime_type?: string }>;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; uri?: string; mime_type?: string }>;
    }>;
  };

  const candidates: Array<{ data?: string; uri?: string; mime_type?: string }> = [];
  if (res?.output_image) candidates.push(res.output_image);
  for (const out of res?.outputs ?? []) {
    if (out?.type === 'image') candidates.push(out);
  }
  for (const step of res?.steps ?? []) {
    if (step?.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block?.type === 'image') candidates.push(block);
      }
    }
  }

  for (const candidate of candidates) {
    if (candidate?.data) {
      return {
        data: candidate.data,
        mimeType: candidate.mime_type || 'image/png',
      };
    }
    if (candidate?.uri) {
      const parsedUri = new URL(candidate.uri);
      if (
        parsedUri.protocol === 'https:' &&
        parsedUri.hostname === 'generativelanguage.googleapis.com'
      ) {
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': apiKey },
        });
        if (upstream.ok) {
          const buf = Buffer.from(await upstream.arrayBuffer());
          return {
            data: buf.toString('base64'),
            mimeType: candidate.mime_type || upstream.headers.get('content-type') || 'image/png',
          };
        }
      }
    }
  }
  return null;
}

function formatGeminiGenerationError(err: unknown): { status: number; message: string } {
  const errObj = err as { message?: string; body?: string; status?: number; statusCode?: number };
  const raw = [
    err instanceof Error ? err.message : String(err || ''),
    typeof errObj?.body === 'string' ? errObj.body : '',
    errObj?.status ? String(errObj.status) : '',
    errObj?.statusCode ? String(errObj.statusCode) : '',
  ].join(' ');
  const upper = raw.toUpperCase();
  if (upper.includes('ACCOUNT_STATE_INVALID') || upper.includes('SERVICE ACCOUNT IS DELETED')) {
    return {
      status: 401,
      message:
        'The Gemini API key currently configured is linked to a disabled Google Cloud account. Please select an active billing-enabled Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (
    upper.includes('401') ||
    upper.includes('UNAUTHENTICATED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key authentication failed. Please verify an active billing-enabled API key is selected in Settings > Secrets and try again.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429') || upper.includes('QUOTA')) {
    return {
      status: 429,
      message:
        'Image generation quota reached. Please verify your billing-enabled API key in Settings > Secrets or retry shortly.',
    };
  }
  if (upper.includes('SAFETY') || upper.includes('PROHIBITED') || upper.includes('BLOCKED')) {
    return {
      status: 422,
      message:
        'Could not illustrate this photo due to safety filters. Try a clear, well-lit photo of your pet.',
    };
  }
  return {
    status: 500,
    message: 'Unable to generate sticker artwork right now. Please try again.',
  };
}

async function generateStickerArtwork(params: {
  base64Input: string;
  mimeType: string;
  styleId: string;
  petType: 'dog' | 'cat';
}): Promise<{ dataUri: string; firebaseUrl: string | null }> {
  const prompt = buildStickerPrompt(params.styleId, params.petType);
  if (!prompt) {
    throw new Error(`Unknown style '${params.styleId}'.`);
  }

  const imageBetaAi = getImageBetaClient();
  const interaction = await imageBetaAi.interactions.create({
    model: 'gemini-nano-banana-3',
    input: [
      {
        type: 'image',
        data: params.base64Input,
        mime_type: normalizeMimeType(params.mimeType),
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    response_format: {
      type: 'image',
      aspect_ratio: '1:1',
      image_size: '1K',
      mime_type: 'image/png',
      background: 'transparent',
    },
    store: false,
  });

  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  const generated = await extractImageFromInteraction(interaction, apiKey);
  if (!generated?.data) {
    throw new Error(
      'No sticker artwork was returned for this photo. Try another clear, well-lit photo of your pet.'
    );
  }

  const dataUri = `data:${generated.mimeType};base64,${generated.data}`;
  let firebaseUrl: string | null = null;
  try {
    const pngBuffer = Buffer.from(generated.data, 'base64');
    firebaseUrl = await uploadStickerToFirebaseStorage(pngBuffer, generated.mimeType);
  } catch {
    firebaseUrl = null;
  }

  return { dataUri, firebaseUrl };
}

function buildOrderRecordFromStripeMetadata(params: {
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  metadata: Record<string, string>;
}): PersistedOrderRecord {
  const { orderId, paymentIntentId, amountCents, metadata } = params;
  let parsedItems: PersistedOrderRecord['items'] = [];
  if (metadata.items) {
    try {
      const raw = JSON.parse(metadata.items);
      if (Array.isArray(raw)) parsedItems = raw;
    } catch {
      parsedItems = [];
    }
  }

  let parsedUtm: Record<string, unknown> | null = null;
  if (metadata.utmData) {
    try {
      parsedUtm = JSON.parse(metadata.utmData);
    } catch {
      parsedUtm = null;
    }
  }

  return {
    orderId,
    status: 'pending',
    archived: false,
    total: Number((amountCents / 100).toFixed(2)),
    createdAt: new Date().toISOString(),
    catalogVersion: metadata.catalogVersion || CATALOG_VERSION,
    styleId: metadata.styleId || metadata.style_id || 'tactical',
    sheetCount: Number(metadata.sheetCount || metadata.sheets || 0),
    stickerCount: Number(metadata.stickerCount || 0),
    digitalPack:
      String(metadata.digitalPack || metadata.digital_pack || '').toLowerCase() === 'true',
    pricing: {
      subtotalCents: Number(metadata.subtotalCents || 0),
      discountCents: Number(metadata.discountCents || 0),
      digitalPackCents: Number(metadata.digitalPackCents || 0),
      shippingCents: 0,
      totalCents: amountCents,
    },
    paymentStatus: 'paid',
    paymentIntentId,
    shippingMethod: metadata.shippingMethod || 'us_standard_letter',
    trackingProvider: 'Letter-Track',
    trackingReference: null,
    trackingNumber: null,
    trackingUrl: null,
    artworkApproved: true,
    imageUrl: metadata.imageUrl || null,
    promoCode: metadata.promoCode || metadata.promo_code || null,
    referralSource: metadata.referralSource || null,
    utmData: parsedUtm,
    items: parsedItems,
    shipping: {
      fullName: metadata.shipping_fullName || '',
      email: metadata.shipping_email || '',
      address: metadata.shipping_address || '',
      address2: metadata.shipping_address2 || null,
      city: metadata.shipping_city || '',
      state: metadata.shipping_state || '',
      zip: metadata.shipping_zip || '',
      country: metadata.shipping_country || 'US',
    },
  };
}

// Sliding-window IP rate limiter for lead/email recovery endpoint (5 requests / 10 min per IP)
const LEAD_RATE_WINDOW_MS = 10 * 60 * 1000;
const LEAD_RATE_MAX_REQUESTS = 5;
const leadRateBuckets = new Map<string, number[]>();

function isLeadRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const key = ipKey || 'unknown';
  const prev = (leadRateBuckets.get(key) || []).filter((ts) => now - ts < LEAD_RATE_WINDOW_MS);
  if (prev.length >= LEAD_RATE_MAX_REQUESTS) {
    leadRateBuckets.set(key, prev);
    return true;
  }
  prev.push(now);
  if (leadRateBuckets.size > 1000) {
    const oldest = leadRateBuckets.keys().next().value;
    if (oldest) leadRateBuckets.delete(oldest);
  }
  leadRateBuckets.set(key, prev);
  return false;
}

// Sliding-window IP rate limiter for promo validation (20 requests / 10 min per IP)
const PROMO_RATE_WINDOW_MS = 10 * 60 * 1000;
const PROMO_RATE_MAX_REQUESTS = 20;
const promoRateBuckets = new Map<string, number[]>();

function isPromoRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const key = ipKey || 'unknown';
  const prev = (promoRateBuckets.get(key) || []).filter((ts) => now - ts < PROMO_RATE_WINDOW_MS);
  if (prev.length >= PROMO_RATE_MAX_REQUESTS) {
    promoRateBuckets.set(key, prev);
    return true;
  }
  prev.push(now);
  if (promoRateBuckets.size > 1000) {
    const oldest = promoRateBuckets.keys().next().value;
    if (oldest) promoRateBuckets.delete(oldest);
  }
  promoRateBuckets.set(key, prev);
  return false;
}

async function fulfillPaidOrder(
  order: PersistedOrderRecord,
  conversionContext?: Partial<ConversionUserContext>
): Promise<{
  persistedToFirestore: boolean;
  duplicate: boolean;
}> {
  let persistedToFirestore = false;
  let duplicate = false;

  try {
    const fsResult = await createOrderInFirestore(order);
    persistedToFirestore = fsResult.saved;
    duplicate = fsResult.duplicate;
  } catch (err) {
    console.error('[PawPeel] Firestore fulfillment save failed:', err);
  }

  if (!persistedToFirestore) {
    if (sessionOrders.has(order.orderId)) {
      duplicate = true;
    } else {
      recordSessionOrder(order);
    }
  } else {
    recordSessionOrder(order);
  }

  if (!duplicate) {
    await recordLiveTestPromoConsumption(order.promoCode).catch(() => {});
    await sendNewOrderNotifications(order);
    void trackServerPurchase(order, conversionContext).catch(() => {});
  }

  return { persistedToFirestore, duplicate };
}

function summarizeOrders(orders: PersistedOrderRecord[]) {
  let totalSales = 0;
  let pending = 0;
  let printing = 0;
  let shipped = 0;
  for (const order of orders) {
    if (!order.archived) {
      totalSales += Number(order.total || 0);
    }
    const status = order.status || 'pending';
    if (status === 'pending') pending += 1;
    else if (status === 'printing') printing += 1;
    else if (status === 'shipped') shipped += 1;
  }
  return {
    totalSales: Number(totalSales.toFixed(2)),
    pending,
    printing,
    shipped,
  };
}


function shippedEmailTrackingKey(order: PersistedOrderRecord): string {
  return String(order.trackingUrl || order.trackingNumber || order.trackingReference || '');
}

export function createApiApp(): express.Express {
  const app = express();

  // Mount Stripe webhook BEFORE express.json so we have the exact raw payload bytes for HMAC verification
  app.post(
    '/api/webhooks/stripe',
    express.raw({ type: 'application/json', limit: '2mb' }),
    async (req, res) => {
      const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
      if (!webhookSecret) {
        res.status(503).json({ detail: 'Stripe webhook secret is not configured.' });
        return;
      }

      const sigHeader = String(req.headers['stripe-signature'] || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''));
      if (
        !verifyStripeWebhookSignature({
          rawBody,
          signatureHeader: sigHeader,
          webhookSecret,
        })
      ) {
        res.status(400).json({ detail: 'Invalid Stripe webhook signature.' });
        return;
      }

      let event: {
        type?: string;
        data?: {
          object?: {
            id?: string;
            amount_received?: number;
            amount?: number;
            metadata?: Record<string, string>;
          };
        };
      };
      try {
        event = JSON.parse(rawBody.toString('utf8'));
      } catch {
        res.status(400).json({ detail: 'Malformed Stripe webhook JSON.' });
        return;
      }

      if (event.type === 'payment_intent.succeeded' && event.data?.object) {
        const pi = event.data.object;
        const metadata = pi.metadata || {};
        const orderId = metadata.orderId || metadata.order_id;
        if (orderId && isValidFirestoreDocId(orderId) && pi.id) {
          const amountCents = Number(pi.amount_received ?? pi.amount ?? 0);
          const orderRecord = buildOrderRecordFromStripeMetadata({
            orderId,
            paymentIntentId: pi.id,
            amountCents,
            metadata,
          });
          await fulfillPaidOrder(orderRecord);
        }
      }

      res.json({ status: 'success' });
    }
  );

  app.use('/api', express.json({ limit: '15mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.get('/api/health', async (_req, res) => {
    const firebase = await getFirebaseHealth();
    const stripe = getStripeConfig();
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY),
      stripeMode: stripe.mode,
      firebaseConnected: firebase.connected,
      firebaseCredentialSource: firebase.credentialSource,
      firebaseErrorCode: firebase.errorCode,
      telegramConfigured: isTelegramConfigured(),
      resendConfigured: isResendConfigured(),
      metaCapiConfigured: isMetaCapiConfigured(),
      tiktokEventsConfigured: isTikTokEventsConfigured(),
      railwayConfigured: Boolean(getRailwayApiUrl()),
    });
  });

  // Primary JSON Pet Sticker Generation endpoint (proxy-safe across mobile browsers & Cloud Run)
  app.post('/api/generate-sticker', async (req, res) => {
    const styleId = String(req.body?.style || 'tactical').trim().toLowerCase();
    const petType = normalizePetType(req.body?.petType ?? req.body?.pet_type);
    const imageDataUrl = String(req.body?.imageDataUrl || '');

    if (!buildStickerPrompt(styleId, petType)) {
      res.status(400).json({ detail: `Unknown style '${styleId}'.` });
      return;
    }

    const dataUriMatch = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!dataUriMatch || !dataUriMatch[2]) {
      res.status(400).json({ detail: 'Please upload a valid pet photo.' });
      return;
    }

    try {
      const { dataUri, firebaseUrl } = await generateStickerArtwork({
        mimeType: dataUriMatch[1],
        base64Input: dataUriMatch[2],
        styleId,
        petType,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        styleId,
        image: dataUri,
        ...(firebaseUrl ? { image_url: firebaseUrl } : {}),
      });
    } catch (err) {
      console.error('[PawPeel] JSON sticker generation error:', err);
      const formatted = formatGeminiGenerationError(err);
      res.status(formatted.status).json({
        ok: false,
        detail: formatted.message,
      });
    }
  });

  // SSE Pet Sticker Generation endpoint (kept for backwards compatibility)
  app.post('/api/process-image-stream', upload.single('file'), async (req, res) => {
    const file = req.file;
    const styleId = String(req.body?.style || 'tactical').trim().toLowerCase();
    const petType = normalizePetType(req.body?.pet_type);

    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({ detail: 'Please upload a valid pet photo.' });
      return;
    }

    if (!buildStickerPrompt(styleId, petType)) {
      res.status(400).json({ detail: `Unknown style '${styleId}'.` });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const styleLabel = STYLE_LABELS[styleId] || styleId;
    sendEvent({
      step: 'uploading',
      message: 'Reading your pet photo...',
      progress: 18,
    });

    const heartbeats: Array<{ step: string; message: string; progress: number }> = [
      { step: 'analyzing', message: 'Capturing fur markings & expression...', progress: 38 },
      { step: 'generating', message: `Illustrating your ${styleLabel} sticker...`, progress: 56 },
      { step: 'outlining', message: 'Drawing bold lines & white sticker border...', progress: 72 },
      { step: 'processing', message: 'Refining transparent vinyl cutout...', progress: 84 },
    ];
    let hbIdx = 0;

    const hbTimer = setInterval(() => {
      if (closed || res.writableEnded) return;
      if (hbIdx < heartbeats.length) {
        sendEvent(heartbeats[hbIdx]);
        hbIdx += 1;
      } else {
        res.write(': keep-alive\n\n');
      }
    }, 2200);

    try {
      sendEvent({
        step: 'generating',
        message: `Crafting your ${styleLabel} ${petType} sticker...`,
        progress: 28,
      });

      const { dataUri, firebaseUrl } = await generateStickerArtwork({
        base64Input: file.buffer.toString('base64'),
        mimeType: file.mimetype,
        styleId,
        petType,
      });

      clearInterval(hbTimer);
      if (closed) return;

      sendEvent({
        step: 'complete',
        message: 'Your sticker preview is ready!',
        progress: 100,
        image: dataUri,
        ...(firebaseUrl ? { image_url: firebaseUrl } : {}),
      });
    } catch (err) {
      clearInterval(hbTimer);
      console.error('[PawPeel] SSE sticker generation error:', err);
      const formatted = formatGeminiGenerationError(err);
      sendEvent({
        step: 'error',
        message: formatted.message,
        progress: 100,
      });
    } finally {
      clearInterval(hbTimer);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Promo lead unlock & preview recovery -> Firestore lead + Resend recovery email + Telegram + Meta/TikTok CAPI
  app.post('/api/notify/lead', async (req, res) => {
    const clientIp = extractClientIp(req.headers['x-forwarded-for'], req.socket?.remoteAddress);
    if (isLeadRateLimited(clientIp || 'local')) {
      res.status(429).json({
        detail: 'Too many requests. Please check your inbox for your SAVE15 code or retry in a few minutes.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ detail: 'Please enter a valid email address.' });
      return;
    }

    const petType = req.body?.petType === 'cat' ? 'cat' : 'dog';
    const styleId = String(req.body?.styleId || 'custom')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 40) || 'custom';
    const sheets = Math.max(1, Math.min(20, Math.round(Number(req.body?.sheets || 2) || 2)));
    const rawArtworkUrl = typeof req.body?.artworkUrl === 'string' ? req.body.artworkUrl.trim() : '';
    const safeArtworkUrl =
      rawArtworkUrl && isAllowedArtworkDownloadUrl(rawArtworkUrl) && rawArtworkUrl.length <= 500
        ? rawArtworkUrl
        : null;
    const fbp = typeof req.body?.fbp === 'string' ? req.body.fbp.trim().slice(0, 128) : undefined;
    const fbc = typeof req.body?.fbc === 'string' ? req.body.fbc.trim().slice(0, 128) : undefined;
    const ttclid = typeof req.body?.ttclid === 'string' ? req.body.ttclid.trim().slice(0, 128) : undefined;
    const eventSourceUrl =
      typeof req.body?.eventSourceUrl === 'string'
        ? req.body.eventSourceUrl.trim().slice(0, 500)
        : undefined;

    const leadId = generateOrderId('LEAD');
    const promoCode = 'SAVE15';

    // Persist lead to Firestore; awaited (bounded by Firestore fetch) so the
    // response can honestly report leadSaved instead of fire-and-forget.
    const leadSaved = await saveLeadInFirestore({
      leadId,
      email,
      petType,
      styleId,
      sheets,
      promoCode,
      artworkUrl: safeArtworkUrl,
      sourceUrl: eventSourceUrl || null,
      createdAt: new Date().toISOString(),
    }).catch(() => false);
    if (!leadSaved) {
      console.warn(
        JSON.stringify({ scope: 'pawpeel-lead', leadId, ok: false, step: 'firestore-save' })
      );
    }

    // Send branded preview + SAVE15 recovery email via Resend
    const emailSent = await sendPreviewRecoveryEmail({
      email,
      petType,
      styleId,
      promoCode,
      artworkUrl: safeArtworkUrl,
      leadId,
    }).catch(() => false);

    // Notify studio owner via Telegram
    if (isTelegramConfigured()) {
      void sendTelegramMessage(
        [
          'New PawPeel Promo Lead',
          `Email: ${maskEmail(email)}`,
          `Lead saved: ${leadSaved ? 'Yes' : 'No'} (${leadId})`,
          `Pet: ${petType}`,
          `Style: ${styleId}`,
          `Pack viewed: ${sheets} sheet(s)`,
          `Preview attached: ${safeArtworkUrl ? 'Yes' : 'No'}`,
          `Recovery email sent: ${emailSent ? 'Yes' : 'No'}`,
          `Code unlocked: ${promoCode}`,
        ].join('\n')
      ).catch(() => {});
    }

    // Fire server-side Meta CAPI Lead & TikTok SubmitForm events
    void trackServerLead({
      leadId,
      styleId,
      petType,
      user: {
        email,
        clientIp,
        userAgent: String(req.headers['user-agent'] || ''),
        fbp,
        fbc,
        ttclid,
        eventSourceUrl,
      },
    }).catch(() => {});

    res.json({ ok: true, promoCode, emailSent, leadSaved });
  });

  // Contact form -> Direct Telegram alert when configured
  app.post('/api/contact', async (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 150);
    const email = String(req.body?.email || '').trim().slice(0, 200);
    const message = String(req.body?.message || '').trim().slice(0, 2000);
    const context = String(req.body?.context || '').trim().slice(0, 200);
    if (!name || !email || !message) {
      res.status(400).json({ detail: 'Please fill out name, email, and message.' });
      return;
    }
    if (isTelegramConfigured()) {
      const lines = ['New PawPeel Message', `Name: ${name}`, `Email: ${email}`];
      if (context) lines.push(`Context: ${context}`);
      lines.push('', `Message:\n${message}`);
      const tg = await sendTelegramMessage(lines.join('\n'));
      if (!tg.ok) {
        console.warn(JSON.stringify({ scope: 'pawpeel-contact', ok: false, delivery: 'telegram' }));
      }
      if (tg.ok) {
        res.json({ ok: true, delivery: 'telegram' });
        return;
      }
    }
    res.json({ ok: true, delivery: 'studio-inbox' });
  });

  // Server-authoritative promo validation (supports public 15% promos + private live-test code without exposing it in client code)
  app.post('/api/promo/validate', async (req, res) => {
    const clientIp = extractClientIp(req.headers['x-forwarded-for'], req.socket?.remoteAddress);
    if (isPromoRateLimited(clientIp || 'local')) {
      res.status(429).json({
        valid: false,
        detail: 'Too many promo checks. Please wait a few minutes and try again.',
      });
      return;
    }

    const cleaned = normalizeTestPromoCode(req.body?.code);
    res.setHeader('Cache-Control', 'no-store');
    if (!cleaned || cleaned.length > 32) {
      res.json({ valid: false });
      return;
    }

    const publicRate = getPromoDiscountRate(cleaned);
    if (publicRate > 0) {
      res.json({
        valid: true,
        code: cleaned,
        kind: 'percent',
        discountRate: publicRate,
        label: '15% off sheets',
      });
      return;
    }

    const effective = await getEffectiveLiveTestPromo();
    const matched = matchLiveTestPromoCode(cleaned, effective);
    if (matched.matched && matched.fixedTotalCents) {
      res.json({
        valid: true,
        code: matched.code,
        kind: 'fixed_total',
        fixedTotalCents: matched.fixedTotalCents,
        label: matched.label || 'Live payment test discount',
      });
      return;
    }

    res.json({ valid: false });
  });

  // Stripe Payment & Order Routes
  app.get('/api/stripe-key', (_req, res) => {
    const stripe = getStripeConfig();
    res.setHeader('Cache-Control', 'no-store');
    if (stripe.configured) {
      res.json({ mode: 'stripe', publishableKey: stripe.publishableKey });
      return;
    }
    res.json({ mode: 'preview', publishableKey: null });
  });

  app.post('/api/create-payment-intent', async (req, res) => {
    const stripe = getStripeConfig();
    if (!stripe.configured) {
      res.status(503).json({
        detail:
          'Stripe keys are not configured yet. Add STRIPE_PUBLISHABLE_KEY and STRIPE_SECRET_KEY in Settings > Secrets to charge live payments.',
      });
      return;
    }

    try {
      const items = validateOrderItems(req.body?.items);
      const shipping = validateShippingDetails(req.body?.shipping);
      const styleId = String(req.body?.styleId || 'tactical').trim().toLowerCase().slice(0, 40);
      const promoCode = String(req.body?.promoCode || '').trim().toUpperCase().slice(0, 32);
      const digitalPack = Boolean(req.body?.digitalPack);
      const rawImageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
      const safeImageUrl =
        rawImageUrl && isAllowedArtworkDownloadUrl(rawImageUrl) && rawImageUrl.length <= 500
          ? rawImageUrl
          : '';
      const referralSource = String(req.body?.referralSource || '').trim().slice(0, 120);
      const fbp = typeof req.body?.fbp === 'string' ? req.body.fbp.trim().slice(0, 128) : '';
      const fbc = typeof req.body?.fbc === 'string' ? req.body.fbc.trim().slice(0, 128) : '';
      const ttclid = typeof req.body?.ttclid === 'string' ? req.body.ttclid.trim().slice(0, 128) : '';
      const eventSourceUrl =
        typeof req.body?.eventSourceUrl === 'string'
          ? req.body.eventSourceUrl.trim().slice(0, 500)
          : '';
      const mergedUtm = {
        ...(req.body?.utmData && typeof req.body.utmData === 'object' ? req.body.utmData : {}),
        ...(fbp ? { fbp } : {}),
        ...(fbc ? { fbc } : {}),
        ...(ttclid ? { ttclid } : {}),
        ...(eventSourceUrl ? { eventSourceUrl } : {}),
      };
      const utmDataStr = Object.keys(mergedUtm).length > 0 ? JSON.stringify(mergedUtm).slice(0, 450) : '';

      const effectiveTestPromo = await getEffectiveLiveTestPromo();
      const matchedTestPromo = matchLiveTestPromoCode(promoCode, effectiveTestPromo);

      if (promoCode && getPromoDiscountRate(promoCode) === 0 && !matchedTestPromo.matched) {
        res.status(400).json({
          detail: 'This promo code is no longer active. Remove it or enter a valid code to continue.',
        });
        return;
      }

      const pricing = calculateAuthoritativeOrderCents({
        items,
        promoCode,
        digitalPack,
        promoOverride:
          matchedTestPromo.matched && matchedTestPromo.fixedTotalCents
            ? { fixedTotalCents: matchedTestPromo.fixedTotalCents }
            : null,
      });

      const orderId = generateOrderId('ORD');
      const params = new URLSearchParams();
      params.set('amount', String(pricing.totalCents));
      params.set('currency', 'usd');
      params.set('automatic_payment_methods[enabled]', 'true');
      // Intentionally omit Stripe's receipt_email so Stripe does not auto-email a generic LLC receipt
      // exposing personal support contact details; PawPeel sends branded receipts via Resend instead.
      params.set('description', `PawPeel ${styleId} vinyl stickers (${pricing.totalSheets} sheets)`);

      // Store full fulfillment metadata (matching backend/main.py schema for both /api/order & webhook)
      const metadataEntries: Record<string, string> = {
        orderId,
        order_id: orderId,
        styleId,
        catalogVersion: CATALOG_VERSION,
        shippingMethod: 'us_standard_letter',
        digitalPack: String(digitalPack),
        items: JSON.stringify(items).slice(0, 490),
        promoCode,
        referralSource,
        utmData: utmDataStr,
        subtotalCents: String(pricing.subtotalCents),
        discountCents: String(pricing.discountCents),
        digitalPackCents: String(pricing.digitalPackCents),
        totalCents: String(pricing.totalCents),
        sheetCount: String(pricing.totalSheets),
        stickerCount: String(pricing.totalStickers),
        shipping_fullName: shipping.fullName,
        shipping_email: shipping.email,
        shipping_address: shipping.address,
        shipping_address2: shipping.address2 || '',
        shipping_city: shipping.city,
        shipping_state: shipping.state,
        shipping_zip: shipping.zip,
        shipping_country: shipping.country || 'US',
      };
      if (safeImageUrl) {
        metadataEntries.imageUrl = safeImageUrl;
      }

      for (const [k, v] of Object.entries(metadataEntries)) {
        if (v !== undefined && v !== null) {
          params.set(`metadata[${k}]`, v.slice(0, 500));
        }
      }

      const stripeResp = await fetch('https://api.stripe.com/v1/payment_intents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripe.secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const stripeJson = (await stripeResp.json().catch(() => ({}))) as {
        id?: string;
        client_secret?: string;
        error?: { message?: string };
      };

      if (!stripeResp.ok || !stripeJson.id || !stripeJson.client_secret) {
        res.status(stripeResp.status >= 400 && stripeResp.status < 500 ? 400 : 502).json({
          detail: stripeJson.error?.message || 'Unable to initialize Stripe payment.',
        });
        return;
      }

      // Fire server-side InitiateCheckout to Meta CAPI & TikTok Events API.
      // Shared checkout-session event ID dedupes against the browser event.
      void trackServerInitiateCheckout({
        orderId,
        eventId: sanitizeCheckoutEventId(req.body?.checkoutEventId),
        value: Number((pricing.totalCents / 100).toFixed(2)),
        styleId,
        sheetCount: pricing.totalSheets,
        user: {
          email: shipping.email,
          fullName: shipping.fullName,
          city: shipping.city,
          state: shipping.state,
          zip: shipping.zip,
          country: shipping.country || 'US',
          clientIp: extractClientIp(req.headers['x-forwarded-for'], req.socket?.remoteAddress),
          userAgent: String(req.headers['user-agent'] || ''),
          fbp: fbp || undefined,
          fbc: fbc || undefined,
          ttclid: ttclid || undefined,
          eventSourceUrl: eventSourceUrl || undefined,
        },
      }).catch(() => {});

      res.json({
        clientSecret: stripeJson.client_secret,
        orderId,
        paymentIntentId: stripeJson.id,
        amountCents: pricing.totalCents,
      });
    } catch (err) {
      res.status(400).json({
        detail: err instanceof Error ? err.message : 'Invalid checkout request.',
      });
    }
  });

  app.post('/api/order', async (req, res) => {
    const stripe = getStripeConfig();
    if (!stripe.configured) {
      res.status(503).json({ detail: 'Stripe payment verification is not configured.' });
      return;
    }

    const orderId = String(req.body?.orderId || '').trim();
    const paymentIntentId = String(req.body?.paymentIntentId || '').trim();
    if (!isValidFirestoreDocId(orderId) || !/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
      res.status(400).json({ detail: 'Valid orderId and Stripe paymentIntentId are required.' });
      return;
    }

    try {
      const verifyResp = await fetch(
        `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${stripe.secretKey}` },
        }
      );

      const pi = (await verifyResp.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        amount_received?: number;
        amount?: number;
        metadata?: Record<string, string>;
        error?: { message?: string };
      };

      if (!verifyResp.ok) {
        res.status(502).json({
          detail: pi.error?.message || 'Could not verify payment status with Stripe.',
        });
        return;
      }

      if (pi.status !== 'succeeded') {
        res.status(402).json({
          detail: `Payment has not completed (status: ${pi.status || 'unknown'}).`,
        });
        return;
      }

      const metaOrderId = pi.metadata?.orderId || pi.metadata?.order_id;
      if (metaOrderId && metaOrderId !== orderId) {
        res.status(403).json({ detail: 'Payment confirmation does not match this order.' });
        return;
      }

      const amountCents = Number(pi.amount_received ?? pi.amount ?? 0);
      const orderRecord = buildOrderRecordFromStripeMetadata({
        orderId,
        paymentIntentId,
        amountCents,
        metadata: pi.metadata || {},
      });

      const fulfillment = await fulfillPaidOrder(orderRecord, {
        clientIp: extractClientIp(req.headers['x-forwarded-for'], req.socket?.remoteAddress),
        userAgent: String(req.headers['user-agent'] || ''),
      });

      res.json({
        ok: true,
        orderId,
        status: 'confirmed',
        amountCents,
        persistedToFirestore: fulfillment.persistedToFirestore,
      });
    } catch {
      res.status(502).json({ detail: 'Could not verify payment with Stripe right now.' });
    }
  });

  // Preview-mode test order route (strictly disabled once live Stripe keys are configured)
  app.post('/api/preview-order', async (req, res) => {
    const stripe = getStripeConfig();
    if (stripe.configured) {
      res.status(403).json({
        detail: 'Live Stripe payments are active; preview test orders are disabled.',
      });
      return;
    }

    try {
      const items = validateOrderItems(req.body?.items);
      const shipping = validateShippingDetails(req.body?.shipping);
      const promoCode = String(req.body?.promoCode || '').trim().toUpperCase().slice(0, 32);
      const digitalPack = Boolean(req.body?.digitalPack);
      const effectiveTestPromo = await getEffectiveLiveTestPromo();
      const matchedTestPromo = matchLiveTestPromoCode(promoCode, effectiveTestPromo);
      if (promoCode && getPromoDiscountRate(promoCode) === 0 && !matchedTestPromo.matched) {
        res.status(400).json({
          detail: 'This promo code is no longer active. Remove it or enter a valid code to continue.',
        });
        return;
      }
      const pricing = calculateAuthoritativeOrderCents({
        items,
        promoCode,
        digitalPack,
        promoOverride:
          matchedTestPromo.matched && matchedTestPromo.fixedTotalCents
            ? { fixedTotalCents: matchedTestPromo.fixedTotalCents }
            : null,
      });
      const orderId = generateOrderId('PP-TEST');
      const createdAt = new Date().toISOString();

      recordSessionOrder({
        orderId,
        status: 'pending',
        archived: false,
        total: Number((pricing.totalCents / 100).toFixed(2)),
        createdAt,
        styleId: String(req.body?.styleId || 'tactical').slice(0, 40),
        sheetCount: pricing.totalSheets,
        stickerCount: pricing.totalStickers,
        digitalPack,
        paymentStatus: 'preview',
        paymentIntentId: null,
        promoCode: promoCode || null,
        items,
        shipping,
      });

      res.json({
        orderId,
        status: 'preview',
        total: Number((pricing.totalCents / 100).toFixed(2)),
        items,
        shipping,
        digitalPack,
        estimatedDelivery: 'Preview test order (no card charged)',
        createdAt,
      });
    } catch (err) {
      res.status(400).json({
        detail: err instanceof Error ? err.message : 'Please complete all required shipping fields.',
      });
    }
  });

  // --- Fulfillment Portal / Admin Endpoints (ported from backend/main.py) ---

  app.get('/api/admin/auth-status', async (_req, res) => {
    const mode = await getAdminAuthMode();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: mode !== 'unclaimed',
      mode,
    });
  });

  app.post('/api/admin/claim', async (req, res) => {
    const mode = await getAdminAuthMode();
    if (mode !== 'unclaimed') {
      res.status(403).json({
        detail: 'Fulfillment Portal password is already configured. Please sign in.',
      });
      return;
    }

    const passcode = String(req.body?.passcode || req.body?.secret || '').trim();
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ detail: 'Choose an admin password between 8 and 128 characters.' });
      return;
    }

    const hashed = hashAdminPasscode(passcode);
    claimedAdminHashMemory = hashed;
    loadedClaimedHashFromFirestore = true;
    await saveClaimedAdminHashOnce(hashed);

    res.json({ ok: true, mode: 'claimed' });
  });

  app.post('/api/admin/verify', async (req, res) => {
    const candidate = String(req.body?.passcode ?? req.body?.secret ?? '').trim();
    const mode = await getAdminAuthMode();
    if (mode === 'unclaimed') {
      res.status(409).json({
        detail: 'No admin password has been set yet. Create your Fulfillment Portal password first.',
      });
      return;
    }
    const valid = await isValidAdminSecret(candidate);
    if (!valid) {
      res.status(401).json({ detail: 'Invalid admin key.' });
      return;
    }
    res.json({ valid: true });
  });

  app.get('/api/admin/integrations', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const [firebase, stripe] = [await getFirebaseHealth(), getStripeConfig()];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      railwayUrl: firebase.projectId ? `Firebase · ${firebase.projectId}` : 'PawPeel Server',
      railwayHealthy: firebase.connected,
      firebaseConnected: firebase.connected,
      firebaseProjectId: firebase.projectId,
      firebaseStorageBucket: firebase.storageBucket,
      firebaseError: firebase.error,
      stripeConfigured: stripe.configured,
      stripeMode: stripe.mode,
      catalogLive: true,
      telegramMode: isTelegramConfigured() ? 'direct' : 'unconfigured',
      resendConfigured: isResendConfigured(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY),
      metaCapiConfigured: isMetaCapiConfigured(),
      tiktokEventsConfigured: isTikTokEventsConfigured(),
    });
  });

  app.get('/api/admin/orders', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const firestoreOrders = await listOrdersFromFirestore();
      if (firestoreOrders !== null) {
        res.json({
          orders: firestoreOrders,
          metrics: summarizeOrders(firestoreOrders),
          storageMode: 'firestore',
        });
        return;
      }

      const fallbackOrders = Array.from(sessionOrders.values()).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      res.json({
        orders: fallbackOrders,
        metrics: summarizeOrders(fallbackOrders),
        storageMode: 'session-fallback',
      });
    } catch (err) {
      res.status(502).json({
        detail: err instanceof Error ? err.message : 'Unable to load orders from Firebase.',
      });
    }
  });

  const ALLOWED_STATUSES = new Set(['pending', 'printing', 'shipped', 'delivered']);

  app.post('/api/admin/orders/:orderId/status', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const orderId = String(req.params.orderId || '').trim();
    const nextStatus = String(req.body?.status || '').trim().toLowerCase();
    if (!isValidFirestoreDocId(orderId) || !ALLOWED_STATUSES.has(nextStatus)) {
      res.status(400).json({ detail: 'Invalid order ID or status value.' });
      return;
    }

    try {
      const existingFs = await getOrderFromFirestore(orderId);
      if (existingFs === null) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }

      if (existingFs) {
        const oldStatus = existingFs.status || 'pending';
        await updateOrderInFirestore(orderId, { status: nextStatus });
        let shippedEmailSent: boolean | undefined;
        if (nextStatus === 'shipped' && oldStatus !== 'shipped') {
          shippedEmailSent = await sendOrderShippedEmail({ ...existingFs, status: nextStatus });
          if (shippedEmailSent) {
            await updateOrderInFirestore(orderId, {
              shippedEmailSentAt: new Date().toISOString(),
              shippedEmailTrackingKey: shippedEmailTrackingKey(existingFs),
            }).catch(() => null);
          }
        }
        res.json({
          success: true,
          message: `Order status updated to ${nextStatus}`,
          ...(shippedEmailSent !== undefined
            ? {
                shippedEmailSent,
                ...(shippedEmailSent
                  ? {}
                  : { warning: 'Status updated, but the shipped email failed to send.' }),
              }
            : {}),
        });
        return;
      }

      // Session fallback
      const mem = sessionOrders.get(orderId);
      if (!mem) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }
      const oldStatus = mem.status || 'pending';
      mem.status = nextStatus;
      let shippedEmailSent: boolean | undefined;
      if (nextStatus === 'shipped' && oldStatus !== 'shipped') {
        shippedEmailSent = await sendOrderShippedEmail(mem);
        if (shippedEmailSent) {
          mem.shippedEmailSentAt = new Date().toISOString();
          mem.shippedEmailTrackingKey = shippedEmailTrackingKey(mem);
        }
      }
      res.json({
        success: true,
        message: `Order status updated to ${nextStatus}`,
        ...(shippedEmailSent !== undefined
          ? {
              shippedEmailSent,
              ...(shippedEmailSent
                ? {}
                : { warning: 'Status updated, but the shipped email failed to send.' }),
            }
          : {}),
      });
    } catch (err) {
      res.status(500).json({
        detail: err instanceof Error ? err.message : 'Error updating order status.',
      });
    }
  });

  app.post('/api/admin/orders/:orderId/tracking', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const orderId = String(req.params.orderId || '').trim();
    if (!isValidFirestoreDocId(orderId)) {
      res.status(400).json({ detail: 'Invalid order ID.' });
      return;
    }

    const reference = String(req.body?.trackingReference || req.body?.trackingNumber || '').trim();
    const trackingUrl = String(req.body?.trackingUrl || '').trim();

    if (reference.length > 200 || trackingUrl.length > 1000) {
      res.status(400).json({ detail: 'Tracking details are too long.' });
      return;
    }
    if (trackingUrl && !isAllowedTrackingUrl(trackingUrl)) {
      res.status(400).json({ detail: 'Use an HTTPS Letter-Track tracking link.' });
      return;
    }

    try {
      const existingFs = await getOrderFromFirestore(orderId);
      if (existingFs === null) {
        res.status(404).json({ detail: 'Order not found.' });
        return;
      }
      const updatedFs = await updateOrderInFirestore(
        orderId,
        {
          trackingProvider: 'Letter-Track',
          trackingReference: reference || null,
          trackingNumber: reference || null,
          trackingUrl: trackingUrl || null,
          trackingUpdatedAt: new Date().toISOString(),
        },
        ['trackingUpdatedAt']
      );
      if (updatedFs === false) {
        res.status(404).json({ detail: 'Order not found.' });
        return;
      }
      if (updatedFs === true && existingFs) {
        // Tracking added after the order was marked shipped: send one updated
        // shipped email if no shipped email carrying tracking went out yet.
        const newKey = trackingUrl || reference || '';
        const alreadyEmailedWithTracking = Boolean(
          existingFs.shippedEmailSentAt && existingFs.shippedEmailTrackingKey
        );
        const trackingChanged = shippedEmailTrackingKey(existingFs) !== newKey;
        let shippedEmailSent: boolean | undefined;
        if (
          existingFs.status === 'shipped' &&
          newKey &&
          trackingChanged &&
          !alreadyEmailedWithTracking
        ) {
          shippedEmailSent = await sendOrderShippedEmail({
            ...existingFs,
            trackingNumber: reference || null,
            trackingUrl: trackingUrl || null,
          });
          if (shippedEmailSent) {
            await updateOrderInFirestore(orderId, {
              shippedEmailSentAt: new Date().toISOString(),
              shippedEmailTrackingKey: newKey,
            }).catch(() => null);
          }
        }
        res.json({
          success: true,
          ...(shippedEmailSent !== undefined
            ? {
                shippedEmailSent,
                ...(shippedEmailSent
                  ? {}
                  : { warning: 'Tracking saved, but the shipped email failed to send.' }),
              }
            : {}),
        });
        return;
      }

      const mem = sessionOrders.get(orderId);
      if (!mem) {
        res.status(404).json({ detail: 'Order not found.' });
        return;
      }
      const prevKey = shippedEmailTrackingKey(mem);
      const alreadyEmailedWithTracking = Boolean(
        mem.shippedEmailSentAt && mem.shippedEmailTrackingKey
      );
      mem.trackingProvider = 'Letter-Track';
      mem.trackingReference = reference || null;
      mem.trackingNumber = reference || null;
      mem.trackingUrl = trackingUrl || null;
      const newKey = trackingUrl || reference || '';
      let shippedEmailSent: boolean | undefined;
      if (
        mem.status === 'shipped' &&
        newKey &&
        prevKey !== newKey &&
        !alreadyEmailedWithTracking
      ) {
        shippedEmailSent = await sendOrderShippedEmail(mem);
        if (shippedEmailSent) {
          mem.shippedEmailSentAt = new Date().toISOString();
          mem.shippedEmailTrackingKey = newKey;
        }
      }
      res.json({
        success: true,
        ...(shippedEmailSent !== undefined
          ? {
              shippedEmailSent,
              ...(shippedEmailSent
                ? {}
                : { warning: 'Tracking saved, but the shipped email failed to send.' }),
            }
          : {}),
      });
    } catch (err) {
      res.status(500).json({
        detail: err instanceof Error ? err.message : 'Unable to save tracking details.',
      });
    }
  });

  app.post('/api/admin/orders/:orderId/archive', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const orderId = String(req.params.orderId || '').trim();
    if (!isValidFirestoreDocId(orderId)) {
      res.status(400).json({ detail: 'Invalid order ID.' });
      return;
    }
    const archived = Boolean(req.body?.archived);

    try {
      const updatedFs = await updateOrderInFirestore(orderId, { archived });
      if (updatedFs === false) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }
      if (updatedFs === true) {
        res.json({ success: true });
        return;
      }

      const mem = sessionOrders.get(orderId);
      if (!mem) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }
      mem.archived = archived;
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        detail: err instanceof Error ? err.message : 'Unable to archive order.',
      });
    }
  });

  app.delete('/api/admin/orders/:orderId', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const orderId = String(req.params.orderId || '').trim();
    if (!isValidFirestoreDocId(orderId)) {
      res.status(400).json({ detail: 'Invalid order ID.' });
      return;
    }

    try {
      const deletedFs = await deleteOrderFromFirestore(orderId);
      if (deletedFs === false) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }
      if (deletedFs === true) {
        sessionOrders.delete(orderId);
        res.json({ success: true });
        return;
      }

      if (!sessionOrders.delete(orderId)) {
        res.status(404).json({ detail: `Order ${orderId} not found.` });
        return;
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        detail: err instanceof Error ? err.message : 'Unable to delete order.',
      });
    }
  });

  app.post('/api/admin/test-telegram', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    if (!isTelegramConfigured()) {
      res.status(503).json({
        detail:
          'Telegram bot credentials are not configured yet. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Settings > Secrets.',
      });
      return;
    }
    const result = await sendTelegramMessage(
      'PawPeel Admin Test Notification\nConnected and ready for orders & inquiries.'
    );
    if (!result.ok) {
      res.status(502).json({ detail: result.error || 'Telegram test failed.' });
      return;
    }
    res.json({ ok: true, delivery: 'Telegram Bot API' });
  });

  app.post('/api/admin/test-email', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    if (!isResendConfigured()) {
      res.status(503).json({
        detail:
          'Resend email is not configured yet. Add RESEND_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const recipient = String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      res.status(400).json({ detail: 'Enter a valid email address for the test email.' });
      return;
    }

    const rawTemplate = String(req.body?.template || 'order-confirmation').trim().toLowerCase();
    const template = rawTemplate === 'order-shipped' ? 'order-shipped' : 'order-confirmation';

    const result = await sendTestNotificationEmail({
      to: recipient,
      template,
    });
    if (!result.ok) {
      res.status(502).json({
        detail: result.error || 'Test email delivery failed via Resend.',
      });
      return;
    }

    res.json({
      ok: true,
      delivery: 'Resend',
      from: PAWPEEL_CONTACT_EMAIL,
      template,
    });
  });

  app.get('/api/admin/live-test-promo', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const effective = await getEffectiveLiveTestPromo();
    res.setHeader('Cache-Control', 'no-store');
    res.json(effective);
  });

  app.post('/api/admin/live-test-promo', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const envCode = normalizeTestPromoCode(process.env.LIVE_TEST_PROMO_CODE);
    if (envCode && isValidTestPromoCode(envCode)) {
      res.status(409).json({
        detail:
          'LIVE_TEST_PROMO_CODE is currently set in Settings > Secrets and overrides dashboard changes. Remove or edit that secret to manage it here.',
      });
      return;
    }

    const action = String(req.body?.action || 'save').trim().toLowerCase();
    const existing = await getStoredLiveTestPromo();

    if (action === 'disable') {
      if (existing) {
        const disabledDoc: LiveTestPromoDoc = {
          ...existing,
          enabled: false,
          updatedAt: new Date().toISOString(),
        };
        liveTestPromoMemory = disabledDoc;
        await saveLiveTestPromoConfig(disabledDoc).catch(() => false);
      }
      const effective = await getEffectiveLiveTestPromo();
      res.json(effective);
      return;
    }

    const requestedCode =
      action === 'generate'
        ? generateLiveTestPromoCode()
        : normalizeTestPromoCode(req.body?.code || existing?.code || generateLiveTestPromoCode());

    if (!isValidTestPromoCode(requestedCode)) {
      res.status(400).json({
        detail:
          'Choose a unique test code (4–32 letters, numbers, dashes, or underscores, different from public 15% promo codes).',
      });
      return;
    }

    const targetCents = clampTestPromoCents(
      req.body?.targetCents ?? existing?.targetCents ?? 50
    );
    const enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : true;
    const autoDisableAfterUse =
      req.body?.autoDisableAfterUse !== undefined
        ? Boolean(req.body.autoDisableAfterUse)
        : existing?.autoDisableAfterUse ?? true;

    const nextDoc: LiveTestPromoDoc = {
      enabled,
      code: requestedCode,
      targetCents,
      autoDisableAfterUse,
      useCount: existing && existing.code === requestedCode ? existing.useCount : 0,
      updatedAt: new Date().toISOString(),
    };

    liveTestPromoMemory = nextDoc;
    loadedLiveTestPromoFromFirestore = true;
    await saveLiveTestPromoConfig(nextDoc).catch(() => false);

    const effective = await getEffectiveLiveTestPromo();
    res.json(effective);
  });

  app.post('/api/admin/download-artwork', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const url = String(req.body?.url || '').trim();
    const orderId = String(req.body?.orderId || 'order').trim();
    const safeOrderId = orderId.replace(/[^a-zA-Z0-9_-]/g, '') || 'order';

    if (!isAllowedArtworkDownloadUrl(url)) {
      res.status(400).json({ detail: 'Invalid artwork storage URL.' });
      return;
    }

    try {
      const upstream = await fetch(url, { redirect: 'error' });
      if (!upstream.ok) {
        res.status(upstream.status).json({ detail: 'Failed to fetch artwork from Firebase Storage.' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="pawpeel-${safeOrderId}.png"`);
      res.send(buffer);
    } catch {
      res.status(502).json({ detail: 'Error fetching artwork from Firebase Storage.' });
    }
  });

  return app;
}
