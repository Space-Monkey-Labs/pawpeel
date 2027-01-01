import {
  BUNDLES,
  DIGITAL_PACK_CENTS,
  SIZES,
  STRIPE_MIN_CHARGE_CENTS,
  getPromoDiscountRate,
  type SheetCount,
} from './catalog.ts';

export interface ServerOrderItem {
  size: string;
  quantity: number;
}

export interface ServerShippingDetails {
  fullName: string;
  email: string;
  address: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
}

export interface ServerPromoOverride {
  fixedTotalCents: number;
}

const VALID_SIZE_LABELS = new Set<string>(SIZES.flatMap((s) => [s.size, s.id]));
const EXTRA_SHEET_CENTS = 925; // Matches 4-sheet bundle per-sheet rate ($9.25) for custom quantities

export function validateOrderItems(rawItems: unknown): ServerOrderItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 10) {
    throw new Error('Order must contain between 1 and 10 sticker sheet line items.');
  }

  const normalized: ServerOrderItem[] = [];
  let totalSheets = 0;

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid order item.');
    }
    const candidate = item as { size?: unknown; quantity?: unknown };
    const size = typeof candidate.size === 'string' ? candidate.size.trim() : '';
    const quantity = Number(candidate.quantity);

    if (!VALID_SIZE_LABELS.has(size)) {
      throw new Error(`Unsupported sticker size '${size}'.`);
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new Error('Sheet quantity must be a whole number between 1 and 20.');
    }
    totalSheets += quantity;
    normalized.push({ size, quantity });
  }

  if (totalSheets < 1 || totalSheets > 20) {
    throw new Error('Total sheets per order must be between 1 and 20.');
  }

  return normalized;
}

export function calculateAuthoritativeOrderCents(params: {
  items: ServerOrderItem[];
  promoCode?: string;
  digitalPack?: boolean;
  promoOverride?: ServerPromoOverride | null;
}): {
  totalSheets: number;
  totalStickers: number;
  subtotalCents: number;
  discountCents: number;
  digitalPackCents: number;
  totalCents: number;
} {
  const totalSheets = params.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalStickers = params.items.reduce((sum, item) => {
    const matchedSize = SIZES.find((s) => s.size === item.size || s.id === item.size);
    return sum + (matchedSize ? matchedSize.stickersPerSheet : 9) * item.quantity;
  }, 0);
  const matchingBundle = BUNDLES.find((b) => b.sheets === (totalSheets as SheetCount));

  let subtotalCents: number;
  if (matchingBundle) {
    subtotalCents = matchingBundle.cents;
  } else if (totalSheets === 3) {
    // 2-sheet bundle + 1 extra sheet
    subtotalCents = BUNDLES[1].cents + EXTRA_SHEET_CENTS;
  } else {
    subtotalCents = BUNDLES[2].cents + Math.max(0, totalSheets - 4) * EXTRA_SHEET_CENTS;
  }

  const digitalPackCents = params.digitalPack ? DIGITAL_PACK_CENTS : 0;
  let discountCents: number;
  let totalCents: number;

  if (params.promoOverride) {
    const preDiscountCents = subtotalCents + digitalPackCents;
    const targetCents = Math.max(
      STRIPE_MIN_CHARGE_CENTS,
      Math.round(Number(params.promoOverride.fixedTotalCents) || STRIPE_MIN_CHARGE_CENTS)
    );
    totalCents = Math.min(preDiscountCents, targetCents);
    discountCents = Math.max(0, preDiscountCents - totalCents);
  } else {
    const discountRate = getPromoDiscountRate(params.promoCode || '');
    const discountPct = Math.round(discountRate * 100);
    discountCents = Math.floor((subtotalCents * discountPct + 50) / 100);
    totalCents = Math.max(
      STRIPE_MIN_CHARGE_CENTS,
      subtotalCents - discountCents + digitalPackCents
    );
  }

  return {
    totalSheets,
    totalStickers,
    subtotalCents,
    discountCents,
    digitalPackCents,
    totalCents,
  };
}

export function validateShippingDetails(raw: unknown): ServerShippingDetails {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Shipping details are required.');
  }
  const s = raw as Record<string, unknown>;
  const fullName = typeof s.fullName === 'string' ? s.fullName.trim() : '';
  const email = typeof s.email === 'string' ? s.email.trim() : '';
  const address = typeof s.address === 'string' ? s.address.trim() : '';
  const address2 = typeof s.address2 === 'string' ? s.address2.trim() : '';
  const city = typeof s.city === 'string' ? s.city.trim() : '';
  const state = typeof s.state === 'string' ? s.state.trim().toUpperCase() : '';
  const zip = typeof s.zip === 'string' ? s.zip.trim() : '';
  const country = typeof s.country === 'string' && s.country.trim() ? s.country.trim().toUpperCase() : 'US';

  if (!fullName || fullName.length > 120) {
    throw new Error('Please enter a valid full name.');
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new Error('Please enter a valid email address for order tracking.');
  }
  if (!address || address.length > 200) {
    throw new Error('Please enter a valid street address.');
  }
  if (!city || city.length > 100) {
    throw new Error('Please enter a valid city.');
  }
  if (!/^[A-Z]{2}$/.test(state)) {
    throw new Error('Please enter a valid 2-letter U.S. state code (e.g. TX).');
  }
  if (!/^\d{5}(-\d{4})?$/.test(zip)) {
    throw new Error('Please enter a valid 5-digit U.S. ZIP code.');
  }

  return { fullName, email, address, address2, city, state, zip, country };
}
