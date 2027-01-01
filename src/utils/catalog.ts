export const CATALOG_VERSION = 'sheets-v2';

export type StickerSizeId = 'small' | 'medium' | 'large';
export type SheetCount = 1 | 2 | 4;
export type PetType = 'dog' | 'cat';

export const DIGITAL_PACK_CENTS = 399;

export interface StickerSize {
  id: StickerSizeId;
  name: string;
  size: string;
  inches: number;
  stickersPerSheet: number;
  bestFor: string;
  gridCols: number;
  gridRows: number;
}

export interface SheetBundle {
  sheets: SheetCount;
  name: string;
  cents: number;
  callout?: string;
  savingsLabel?: string;
  supportsMixSizes?: boolean;
}

export interface StickerStyle {
  id: string;
  name: string;
  tagline: string;
  previewImage: string;
  accentTint: string;
}

export interface CustomerReview {
  id: string;
  customer: string;
  petName: string;
  petBreedOrType: string;
  styleUsed: string;
  surface: string;
  img: string;
  rating: number;
  quote: string;
}

export const SIZES: StickerSize[] = [
  {
    id: 'small',
    name: '2-inch',
    size: '2"',
    inches: 2,
    stickersPerSheet: 20,
    bestFor: 'Phone cases, notebooks, Kindle',
    gridCols: 4,
    gridRows: 5,
  },
  {
    id: 'medium',
    name: '3-inch',
    size: '3"',
    inches: 3,
    stickersPerSheet: 9,
    bestFor: 'Water bottles, laptops, tumblers',
    gridCols: 3,
    gridRows: 3,
  },
  {
    id: 'large',
    name: '4-inch',
    size: '4"',
    inches: 4,
    stickersPerSheet: 4,
    bestFor: 'Coolers, car windows, luggage',
    gridCols: 2,
    gridRows: 2,
  },
];

export const BUNDLES: SheetBundle[] = [
  {
    sheets: 1,
    name: 'Starter',
    cents: 1699,
  },
  {
    sheets: 2,
    name: 'Pet Lover',
    cents: 2499,
    callout: 'Most popular',
    savingsLabel: 'Save $8.99 · Mix 3-inch & 2-inch sheets',
    supportsMixSizes: true,
  },
  {
    sheets: 4,
    name: 'Gift & Share',
    cents: 3699,
    callout: 'Best value',
    savingsLabel: 'Save $30.97 · Mix sizes included',
    supportsMixSizes: true,
  },
];

// Style IDs match backend/config.py STYLE_PROMPTS keys verbatim
export const STICKER_STYLES: StickerStyle[] = [
  {
    id: 'kawaii',
    name: 'Kawaii',
    tagline: 'Soft pastel vector art with expressive eyes',
    previewImage: '/images/styles/kawaii-preview.png',
    accentTint: '#FCE7F3',
  },
  {
    id: 'toon',
    name: 'Cartoon',
    tagline: 'Classic hand-drawn animation with bold lines',
    previewImage: '/images/styles/cartoon-preview.png',
    accentTint: '#FEF3C7',
  },
  {
    id: 'tactical',
    name: 'Tactical',
    tagline: 'Full field vest, helmet, goggles, and tags',
    previewImage: '/images/styles/tactical-preview.png',
    accentTint: '#DCFCE7',
  },
  {
    id: 'hypebeast',
    name: 'Hypebeast',
    tagline: 'Puffer jacket, gold chain, retro shades',
    previewImage: '/images/styles/hypebeast-preview.png',
    accentTint: '#E0E7FF',
  },
  {
    id: 'royalty',
    name: 'Royalty',
    tagline: 'Crimson velvet cape and jeweled crown',
    previewImage: '/images/styles/royalty-preview.png',
    accentTint: '#FFE4E6',
  },
  {
    id: 'astronaut',
    name: 'Astronaut',
    tagline: 'Bubble helmet and zero-gravity spacesuit',
    previewImage: '/images/styles/astronaut-preview.png',
    accentTint: '#E0F2FE',
  },
  {
    id: 'camper',
    name: 'Cozy Camper',
    tagline: 'Knit sweater, trail backpack, and bandana',
    previewImage: '/images/styles/camper-preview.png',
    accentTint: '#FFEDD5',
  },
];

export const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'sarah-milo',
    customer: 'Sarah M.',
    petName: 'Milo',
    petBreedOrType: 'Tabby Cat',
    styleUsed: 'Kawaii',
    surface: '32oz insulated bottle · 4 months daily wash',
    img: '/images/sarah-milo.png',
    rating: 5,
    quote:
      'Uploaded a quick phone photo of Milo and got his Kawaii preview in under 20 seconds. Three months on my daily bottle and the colors still look fresh.',
  },
  {
    id: 'jake-buddy',
    customer: 'Jake R.',
    petName: 'Buddy',
    petBreedOrType: 'Golden Retriever',
    styleUsed: 'Tactical',
    surface: 'Work laptop & cooler · Pet Lover 2-sheet pack',
    img: '/images/jake-buddy.png',
    rating: 5,
    quote:
      'Tactical Buddy actually captured his exact ear flop and grin. Ended up handing out half the pack to coworkers who asked where I printed them.',
  },
  {
    id: 'marcus-luna',
    customer: 'Marcus T.',
    petName: 'Luna',
    petBreedOrType: 'French Bulldog',
    styleUsed: 'Hypebeast',
    surface: 'MacBook Pro lid · 3-inch vinyl',
    img: '/images/marcus-luna.png',
    rating: 5,
    quote:
      'The detail on Luna’s puffer jacket and bone chain is ridiculous. Thick glossy vinyl with a crisp die-cut border—zero peeling at the corners.',
  },
  {
    id: 'emma-whiskers',
    customer: 'Emma L.',
    petName: 'Whiskers',
    petBreedOrType: 'Ginger Tabby',
    styleUsed: 'Royalty',
    surface: 'Sketchbooks & gift envelopes · 2-inch pack',
    img: '/images/emma-whiskers.png',
    rating: 5,
    quote:
      'Got the 2-inch sheet so I get 20 stickers per page. Used them as envelope seals for holiday cards and kept the rest for my sketchbook.',
  },
  {
    id: 'olivia-snowball',
    customer: 'Olivia K.',
    petName: 'Snowball',
    petBreedOrType: 'White Pomeranian',
    styleUsed: 'Cartoon',
    surface: 'Hydro Flask · top-rack dishwasher tested',
    img: '/images/olivia-snowball.png',
    rating: 5,
    quote:
      'Snowball’s Cartoon sheet survived dozens of bottle washes without fading. Being able to approve the exact artwork before paying made ordering easy.',
  },
  {
    id: 'alex-pepper',
    customer: 'Alex P.',
    petName: 'Pepper',
    petBreedOrType: 'Tuxedo Cat',
    styleUsed: 'Tactical',
    surface: 'Travel tumbler & suitcase · Gift & Share pack',
    img: '/images/alex-pepper.png',
    rating: 5,
    quote:
      'It nailed Pepper’s tuxedo fur markings right away. Ordered a second Gift & Share pack as a birthday gift for my sister’s dog the same week.',
  },
];

export const STRIPE_MIN_CHARGE_CENTS = 50;

export const VALID_PROMO_CODES = ['SAVE15', 'INFLUENCER15', 'WELCOME15', 'PAW15', 'IG15'] as const;

export interface PromoOverride {
  code: string;
  kind: 'fixed_total';
  fixedTotalCents: number;
  label?: string;
}

export function getPromoDiscountRate(code: string): number {
  const normalized = (code || '').trim().toUpperCase();
  return (VALID_PROMO_CODES as readonly string[]).includes(normalized) ? 0.15 : 0;
}

export interface OrderLineItem {
  size: StickerSizeId;
  quantity: number;
}

export interface SheetQuote {
  size: StickerSize;
  bundle: SheetBundle;
  isMixedSizes: boolean;
  items: OrderLineItem[];
  packSummary: string;
  stickerCount: number;
  subtotalCents: number;
  digitalPackCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  subtotal: number;
  digitalPack: number;
  discount: number;
  shipping: number;
  total: number;
}

export function buildOrderItems(
  sizeId: StickerSizeId,
  sheets: SheetCount,
  mixSizes: boolean
): { items: OrderLineItem[]; stickerCount: number; packSummary: string; isMixedSizes: boolean } {
  const size = SIZES.find((s) => s.id === sizeId) || SIZES[1];

  if (mixSizes && sheets >= 2) {
    // Mix Sizes splits sheets evenly between primary 3" (bottles/laptops) and 2" mini (phones/gifting)
    const half = sheets / 2;
    const primarySize = sizeId === 'small' ? SIZES[1] : size; // 3" or 4"
    const miniSize = SIZES[0]; // 2" (20/sheet)
    const stickerCount = half * primarySize.stickersPerSheet + half * miniSize.stickersPerSheet;
    return {
      isMixedSizes: true,
      items: [
        { size: primarySize.id, quantity: half },
        { size: miniSize.id, quantity: half },
      ],
      stickerCount,
      packSummary: `${half} sheet${half === 1 ? '' : 's'} of ${primarySize.name} (${half * primarySize.stickersPerSheet} stickers) + ${half} sheet${half === 1 ? '' : 's'} of ${miniSize.name} (${half * miniSize.stickersPerSheet} stickers) · ${stickerCount} stickers`,
    };
  }

  const stickerCount = sheets * size.stickersPerSheet;
  return {
    isMixedSizes: false,
    items: [{ size: size.id, quantity: sheets }],
    stickerCount,
    packSummary: `${sheets} sheet${sheets > 1 ? 's' : ''} · ${stickerCount} × ${size.name} stickers`,
  };
}

export function quoteSheets(
  sizeId: StickerSizeId,
  sheets: SheetCount,
  promoCode = '',
  includeDigitalPack = false,
  mixSizes = false,
  promoOverride: PromoOverride | null = null
): SheetQuote {
  const size = SIZES.find((s) => s.id === sizeId) || SIZES[1];
  const bundle = BUNDLES.find((b) => b.sheets === sheets) || BUNDLES[1];

  const { items, stickerCount, packSummary, isMixedSizes } = buildOrderItems(
    size.id,
    bundle.sheets,
    mixSizes
  );

  const normalizedPromo = (promoCode || '').trim().toUpperCase();
  const subtotalCents = bundle.cents;
  const digitalPackCents = includeDigitalPack ? DIGITAL_PACK_CENTS : 0;
  // Free U.S. shipping on every order
  const shippingCents = 0;

  let discountCents: number;
  let totalCents: number;

  if (
    promoOverride &&
    promoOverride.kind === 'fixed_total' &&
    normalizedPromo &&
    promoOverride.code.trim().toUpperCase() === normalizedPromo
  ) {
    const preDiscountCents = subtotalCents + digitalPackCents + shippingCents;
    const targetCents = Math.max(
      STRIPE_MIN_CHARGE_CENTS,
      Math.round(Number(promoOverride.fixedTotalCents) || STRIPE_MIN_CHARGE_CENTS)
    );
    totalCents = Math.min(preDiscountCents, targetCents);
    discountCents = Math.max(0, preDiscountCents - totalCents);
  } else {
    const rate = getPromoDiscountRate(normalizedPromo);
    // Matches backend/pricing.py integer rounding on sheet subtotal
    const discountPct = Math.round(rate * 100);
    discountCents = Math.floor((subtotalCents * discountPct + 50) / 100);
    totalCents = subtotalCents - discountCents + digitalPackCents + shippingCents;
  }

  return {
    size,
    bundle,
    isMixedSizes,
    items,
    packSummary,
    stickerCount,
    subtotalCents,
    digitalPackCents,
    discountCents,
    shippingCents,
    totalCents,
    subtotal: subtotalCents / 100,
    digitalPack: digitalPackCents / 100,
    discount: discountCents / 100,
    shipping: shippingCents / 100,
    total: totalCents / 100,
  };
}
