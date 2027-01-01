import crypto from 'node:crypto';
import { STRIPE_MIN_CHARGE_CENTS, VALID_PROMO_CODES } from '../utils/catalog.ts';
import { timingSafeStringEqual } from './adminSecurity.ts';

export const STRIPE_MIN_LIVE_TEST_CENTS = STRIPE_MIN_CHARGE_CENTS; // $0.50 USD minimum required by Stripe
export const MAX_LIVE_TEST_CENTS = 500; // $5.00 upper bound for live-test promo codes

export interface LiveTestPromoDoc {
  enabled: boolean;
  code: string;
  targetCents: number;
  autoDisableAfterUse: boolean;
  useCount: number;
  updatedAt: string;
}

export interface EffectiveLiveTestPromo {
  source: 'env' | 'admin' | 'none';
  enabled: boolean;
  code: string | null;
  targetCents: number;
  autoDisableAfterUse: boolean;
  useCount: number;
  updatedAt: string | null;
}

const TEST_CODE_RE = /^[A-Z0-9_-]{4,32}$/;
const PUBLIC_PROMOS = new Set<string>(VALID_PROMO_CODES);

export function normalizeTestPromoCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase();
}

export function isValidTestPromoCode(raw: unknown): boolean {
  const code = normalizeTestPromoCode(raw);
  if (!TEST_CODE_RE.test(code)) return false;
  if (PUBLIC_PROMOS.has(code)) return false;
  return true;
}

export function clampTestPromoCents(raw: unknown): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return STRIPE_MIN_LIVE_TEST_CENTS;
  return Math.max(
    STRIPE_MIN_LIVE_TEST_CENTS,
    Math.min(MAX_LIVE_TEST_CENTS, Math.round(parsed))
  );
}

export function generateLiveTestPromoCode(): string {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LIVE50-${suffix}`;
}

export function formatCentsUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function resolveEffectiveLiveTestPromo(params: {
  envCode?: string;
  envCents?: string | number;
  storedConfig?: LiveTestPromoDoc | null;
}): EffectiveLiveTestPromo {
  const envCode = normalizeTestPromoCode(params.envCode);
  if (envCode && isValidTestPromoCode(envCode)) {
    return {
      source: 'env',
      enabled: true,
      code: envCode,
      targetCents: clampTestPromoCents(params.envCents ?? STRIPE_MIN_LIVE_TEST_CENTS),
      autoDisableAfterUse: false,
      useCount: params.storedConfig?.useCount || 0,
      updatedAt: null,
    };
  }

  const stored = params.storedConfig;
  if (stored && isValidTestPromoCode(stored.code)) {
    return {
      source: 'admin',
      enabled: Boolean(stored.enabled),
      code: normalizeTestPromoCode(stored.code),
      targetCents: clampTestPromoCents(stored.targetCents),
      autoDisableAfterUse: Boolean(stored.autoDisableAfterUse),
      useCount: Math.max(0, Math.round(Number(stored.useCount) || 0)),
      updatedAt: stored.updatedAt || null,
    };
  }

  return {
    source: 'none',
    enabled: false,
    code: null,
    targetCents: STRIPE_MIN_LIVE_TEST_CENTS,
    autoDisableAfterUse: true,
    useCount: 0,
    updatedAt: null,
  };
}

export function matchLiveTestPromoCode(
  candidate: unknown,
  effective: EffectiveLiveTestPromo
): {
  matched: boolean;
  code?: string;
  fixedTotalCents?: number;
  source?: 'env' | 'admin';
  label?: string;
} {
  if (!effective.enabled || !effective.code || effective.source === 'none') {
    return { matched: false };
  }
  const normalized = normalizeTestPromoCode(candidate);
  if (!normalized || !timingSafeStringEqual(normalized, effective.code)) {
    return { matched: false };
  }
  return {
    matched: true,
    code: effective.code,
    fixedTotalCents: clampTestPromoCents(effective.targetCents),
    source: effective.source,
    label: `Live payment test (${formatCentsUsd(effective.targetCents)} total)`,
  };
}

export function applyLiveTestPromoUse(doc: LiveTestPromoDoc): LiveTestPromoDoc {
  const nextUseCount = Math.max(0, Math.round(Number(doc.useCount) || 0)) + 1;
  return {
    ...doc,
    useCount: nextUseCount,
    enabled: doc.autoDisableAfterUse ? false : doc.enabled,
    updatedAt: new Date().toISOString(),
  };
}
