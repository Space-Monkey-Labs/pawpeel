import type { PetType, SheetCount } from './catalog.ts';

export type CorePageRoute =
  | 'home'
  | 'studio'
  | 'checkout'
  | 'howItWorks'
  | 'gallery'
  | 'support'
  | 'refund-shipping'
  | 'privacy-terms'
  | 'admin';

export type LandingSlug =
  | 'custom-dog-stickers'
  | 'custom-cat-stickers'
  | 'pet-memorial-stickers'
  | 'waterproof-pet-stickers'
  | 'tactical'
  | 'kawaii'
  | 'gifts';

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface MarketingPageConfig {
  slug: LandingSlug;
  canonicalPath: string;
  aliases: string[];
  navLabel: string;
  badge: string;
  title: string;
  description: string;
  heroHeading: string;
  heroHighlight: string;
  heroSubheading: string;
  ctaLabel: string;
  defaultPetType: PetType;
  defaultStyleId: string;
  defaultSheets: SheetCount;
  featuredStyles: string[];
  highlights: Array<{ title: string; body: string }>;
  faqs: SeoFaqItem[];
  ogImage: string;
}

export const SITE_ORIGIN = 'https://pawpeel.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/images/og-pawpeel-showcase.jpg`;

export const MARKETING_PAGES: Record<LandingSlug, MarketingPageConfig> = {
  'custom-dog-stickers': {
    slug: 'custom-dog-stickers',
    canonicalPath: '/custom-dog-stickers',
    aliases: ['/dogs', '/dog-stickers'],
    navLabel: 'Custom Dog Stickers',
    badge: 'Dog Lovers Favorite',
    title: 'Custom Dog Stickers from Your Photo — PawPeel Vinyl Sheets',
    description:
      'Turn any dog photo into waterproof, dishwasher-safe die-cut vinyl stickers. Preview your custom dog sticker free in 20 seconds with free U.S. shipping.',
    heroHeading: 'Turn your dog into',
    heroHighlight: 'waterproof vinyl stickers.',
    heroSubheading:
      'Upload one clear photo of your pup and preview 7 illustrated die-cut styles free before you buy. Printed on thick 3-mil UV-laminated vinyl in the U.S.',
    ctaLabel: 'Upload Your Dog Photo',
    defaultPetType: 'dog',
    defaultStyleId: 'tactical',
    defaultSheets: 2,
    featuredStyles: ['tactical', 'toon', 'kawaii', 'hypebeast'],
    highlights: [
      {
        title: 'True-to-breed likeness',
        body: 'Captures your dog’s exact coat markings, ear flop, and goofy grin instead of generic clip art.',
      },
      {
        title: 'Dishwasher & outdoor proof',
        body: 'Thick 3-mil matte vinyl with UV laminate survives Stanley cups, Yeti bottles, laptops, and car windows.',
      },
      {
        title: 'Up to 58 stickers per pack',
        body: 'Mix 3" bottle stickers with 2" mini phone stickers at no extra cost—free U.S. shipping on every order.',
      },
    ],
    faqs: [
      {
        question: 'How do I turn my dog’s photo into custom vinyl stickers?',
        answer:
          'Upload any clear, well-lit photo of your dog’s face in the PawPeel Sticker Studio, pick from 7 art styles, preview your transparent die-cut sticker free in about 20 seconds, and choose a 1, 2, or 4 sheet pack.',
      },
      {
        question: 'Are PawPeel dog stickers waterproof and dishwasher-safe?',
        answer:
          'Yes. Every sheet is printed on thick 3-mil weatherproof vinyl with a protective UV laminate so your dog stickers stay bright on water bottles, tumblers, coolers, and laptops.',
      },
      {
        question: 'How many dog stickers come on each sheet?',
        answer:
          'Choose 2" minis (20 stickers/sheet), 3" classic size (9 stickers/sheet), or 4" jumbo (4 stickers/sheet). Multi-sheet packs let you mix 3" and 2" sheets for free.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/tactical-preview.png`,
  },

  'custom-cat-stickers': {
    slug: 'custom-cat-stickers',
    canonicalPath: '/custom-cat-stickers',
    aliases: ['/cats', '/cat-stickers'],
    navLabel: 'Custom Cat Stickers',
    badge: 'Purr-fect Cat Portraits',
    title: 'Custom Cat Stickers from Your Photo — PawPeel Vinyl Sheets',
    description:
      'Make custom die-cut cat stickers from your cat’s funniest photo. Preview Kawaii, Royalty, Astronaut & more free in seconds. Waterproof vinyl, free U.S. shipping.',
    heroHeading: 'Turn your cat into',
    heroHighlight: 'custom die-cut stickers.',
    heroSubheading:
      'From sweet Kawaii portraits to dramatic Renaissance Royalty—upload your cat’s photo for an instant free sticker preview printed on waterproof 3-mil vinyl.',
    ctaLabel: 'Upload Your Cat Photo',
    defaultPetType: 'cat',
    defaultStyleId: 'kawaii',
    defaultSheets: 2,
    featuredStyles: ['kawaii', 'royalty', 'astronaut', 'toon'],
    highlights: [
      {
        title: 'Every whisker & tabby stripe',
        body: 'Preserves calico patches, tuxedo markings, eye color, and your cat’s signature attitude.',
      },
      {
        title: 'Peel-and-stick anywhere',
        body: 'Zero white boxes—every sticker is precision die-cut with a crisp white vinyl border.',
      },
      {
        title: 'Instant digital pack option',
        body: 'Add the $3.99 transparent PNG download at checkout to use your cat in iMessage & WhatsApp right away.',
      },
    ],
    faqs: [
      {
        question: 'Do PawPeel styles work well for cats?',
        answer:
          'Yes! Select Cat in the Sticker Studio and our illustration workflow tailors every outfit and expression—Kawaii, Royalty, Astronaut, Cartoon, Hypebeast, Cozy Camper, and Tactical—specifically for cats.',
      },
      {
        question: 'Can I preview my cat sticker before paying?',
        answer:
          'Always. You see the exact die-cut sticker and bottle/laptop mockups free before entering checkout, backed by our 14-day happiness guarantee.',
      },
      {
        question: 'How fast do custom cat sticker sheets ship?',
        answer:
          'Sheets are printed and die-cut in our U.S. studio within 1–3 business days and delivered free via tracked U.S. letter mail in 5–7 business days.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/kawaii-preview.png`,
  },

  'pet-memorial-stickers': {
    slug: 'pet-memorial-stickers',
    canonicalPath: '/pet-memorial-stickers',
    aliases: ['/memorial', '/dog-memorial-stickers'],
    navLabel: 'Pet Memorial Stickers',
    badge: 'Thoughtful Keepsake',
    title: 'Custom Pet Memorial Stickers — Honor Your Pet | PawPeel',
    description:
      'Create lasting waterproof vinyl memorial stickers from a favorite photo of your dog or cat. Meaningful keepsakes to keep close or share with family. Free U.S. shipping.',
    heroHeading: 'Keep their memory close with',
    heroHighlight: 'custom pet tribute stickers.',
    heroSubheading:
      'Turn a cherished photo of your dog or cat into warm, storybook-quality vinyl stickers to place on journals, laptops, water bottles, or share with family.',
    ctaLabel: 'Create a Tribute Preview',
    defaultPetType: 'dog',
    defaultStyleId: 'royalty',
    defaultSheets: 2,
    featuredStyles: ['royalty', 'toon', 'camper', 'kawaii'],
    highlights: [
      {
        title: 'Gentle, respectful artwork',
        body: 'Royalty, Cartoon, and Cozy Camper styles honor your pet’s real markings and warmth.',
      },
      {
        title: 'Made to last for years',
        body: 'Scratch-resistant, waterproof UV laminate keeps colors vivid without fading or peeling.',
      },
      {
        title: 'Easy to share with loved ones',
        body: 'The 2-sheet (29 stickers) and 4-sheet (58 stickers) packs make sharing keepsakes effortless.',
      },
    ],
    faqs: [
      {
        question: 'Can I use an older phone photo for a pet memorial sticker?',
        answer:
          'Yes. As long as your pet’s face is clearly visible, PawPeel turns older phone snapshots into crisp, print-ready illustrations that you can review free before ordering.',
      },
      {
        question: 'Which style works best for a pet memorial gift?',
        answer:
          'Most families love Cartoon (classic friendly portrait), Royalty (regal storybook tribute), or Cozy Camper (warm sweater portrait). You can preview all 7 styles free before choosing.',
      },
      {
        question: 'What if I am not happy with how the sticker turns out?',
        answer:
          'Every order is covered by our 14-day happiness guarantee—if you aren’t completely thrilled, we provide free reprints or a full refund.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/royalty-preview.png`,
  },

  'waterproof-pet-stickers': {
    slug: 'waterproof-pet-stickers',
    canonicalPath: '/waterproof-pet-stickers',
    aliases: ['/waterproof-stickers', '/vinyl-pet-stickers'],
    navLabel: 'Waterproof Vinyl Specs',
    badge: '3-Mil UV-Laminated Vinyl',
    title: 'Waterproof Pet Stickers for Water Bottles & Laptops — PawPeel',
    description:
      'Dishwasher-safe, UV-resistant 3-mil custom pet vinyl stickers made from your photo. Built for Stanley tumblers, Yeti bottles, laptops & cars. Free U.S. shipping.',
    heroHeading: 'Built for bottles & laptops:',
    heroHighlight: 'true waterproof pet vinyl.',
    heroSubheading:
      'No flimsy paper labels. Every PawPeel sheet is printed on thick 3-mil weatherproof vinyl with a protective matte UV laminate and clean peel-and-stick adhesive.',
    ctaLabel: 'Design Waterproof Stickers',
    defaultPetType: 'dog',
    defaultStyleId: 'camper',
    defaultSheets: 2,
    featuredStyles: ['camper', 'tactical', 'astronaut', 'toon'],
    highlights: [
      {
        title: 'Dishwasher & rain tested',
        body: 'Sealed under a protective UV laminate layer so hot water, soap, and sunlight won’t smudge ink.',
      },
      {
        title: 'Residue-free removal',
        body: 'Hugs curved Yeti & Stanley tumblers tightly yet peels cleanly off laptops and phone cases.',
      },
      {
        title: 'Precision die-cut kiss-cut sheets',
        body: 'Every sticker peels effortlessly off the backing sheet with a crisp white vinyl border.',
      },
    ],
    faqs: [
      {
        question: 'Will PawPeel stickers survive the dishwasher on a water bottle?',
        answer:
          'Yes. Our 3-mil vinyl with UV laminate is waterproof and top-rack dishwasher safe. For maximum longevity on insulated tumblers, let the adhesive cure for 24 hours after applying to a clean, dry surface.',
      },
      {
        question: 'What sizes fit best on Stanley cups, Yeti bottles, and phones?',
        answer:
          'Our 3" size (9 stickers/sheet) is ideal for water bottles and laptops, while 2" minis (20 stickers/sheet) fit phone cases, AirPods, and notebooks. Multi-sheet packs let you mix both sizes free.',
      },
      {
        question: 'Are PawPeel stickers made in the USA?',
        answer:
          'Yes—every sheet is printed, laminated, die-cut, and shipped from our PawPeel Studio in the United States with free U.S. shipping.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/camper-preview.png`,
  },

  tactical: {
    slug: 'tactical',
    canonicalPath: '/tactical',
    aliases: ['/tactical-pet-stickers', '/tactical-dog-stickers'],
    navLabel: 'Tactical Pet Stickers',
    badge: '#1 Viral Meta Style',
    title: 'Tactical Dog & Cat Stickers — Custom Pet Vinyl | PawPeel',
    description:
      'Turn your dog or cat into a Tactical Operator vinyl sticker with night-vision helmet, camo vest & dog tags. Preview your pet free in 20 seconds!',
    heroHeading: 'Your pet, geared up as a',
    heroHighlight: 'Tactical Operator sticker.',
    heroSubheading:
      'Camo vest, combat helmet with night-vision goggles, dog tags, and bone pouches—illustrated straight from your pet’s real photo and printed on waterproof vinyl.',
    ctaLabel: 'Make My Tactical Sticker',
    defaultPetType: 'dog',
    defaultStyleId: 'tactical',
    defaultSheets: 2,
    featuredStyles: ['tactical', 'hypebeast', 'astronaut', 'royalty'],
    highlights: [
      {
        title: 'Most popular gift for dog dads',
        body: 'Instant laugh on range cases, Yeti coolers, truck windows, hard hats, and laptops.',
      },
      {
        title: 'Free 20-second preview',
        body: 'Upload your dog or cat photo and see your exact Tactical die-cut sticker before paying a cent.',
      },
      {
        title: '29 stickers for $24.99',
        body: 'Our Pet Lover 2-sheet pack mixes 3" and 2" sizes with free U.S. shipping.',
      },
    ],
    faqs: [
      {
        question: 'Does the Tactical style work for any dog breed or cat?',
        answer:
          'Yes! Whether you have a Golden Retriever, Frenchie, German Shepherd, black Lab, or tabby cat, PawPeel preserves your pet’s real face, ears, and fur markings inside the Tactical gear.',
      },
      {
        question: 'Can I preview other styles with the same uploaded photo?',
        answer:
          'Yes—upload your photo once and tap between Tactical, Hypebeast, Royalty, Astronaut, Kawaii, Cartoon, and Cozy Camper for free.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/tactical-preview.png`,
  },

  kawaii: {
    slug: 'kawaii',
    canonicalPath: '/kawaii',
    aliases: ['/kawaii-pet-stickers', '/cute-pet-stickers'],
    navLabel: 'Kawaii Pet Stickers',
    badge: 'Ultra-Cute Pastel Style',
    title: 'Kawaii Custom Pet Stickers from Your Photo — PawPeel',
    description:
      'Transform your dog or cat into adorable pastel Kawaii die-cut vinyl stickers! Preview free in seconds—waterproof for tumblers, laptops & journals.',
    heroHeading: 'Turn your pet into an',
    heroHighlight: 'ultra-cute Kawaii sticker.',
    heroSubheading:
      'Soft rounded vector lines, sweet pastel colors, and rosy-cheek charm—drawn from your pet’s real photo and printed on thick waterproof vinyl.',
    ctaLabel: 'Make My Kawaii Sticker',
    defaultPetType: 'cat',
    defaultStyleId: 'kawaii',
    defaultSheets: 2,
    featuredStyles: ['kawaii', 'toon', 'camper', 'royalty'],
    highlights: [
      {
        title: 'Journal & tumbler obsessed',
        body: '20 mini 2" stickers per sheet plus 3" classics make decorating planners, Kindles, and Stanley cups effortless.',
      },
      {
        title: 'Add iMessage & WhatsApp PNGs',
        body: 'Grab the $3.99 Digital Pack at checkout for instant transparent stickers in group chats.',
      },
      {
        title: 'Free U.S. shipping',
        body: 'Every pack ships free from our U.S. studio with a 14-day happiness guarantee.',
      },
    ],
    faqs: [
      {
        question: 'Do Kawaii stickers work for both cats and dogs?',
        answer:
          'Yes! Toggle Dog or Cat right inside the Sticker Studio—Kawaii is our #1 favorite style for cats, puppies, and fluffy dogs alike.',
      },
      {
        question: 'Are the white sticker borders die-cut cleanly?',
        answer:
          'Every Kawaii sticker is kiss-cut around its custom white border on a transparent background so there are never clunky squares.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/kawaii-preview.png`,
  },

  gifts: {
    slug: 'gifts',
    canonicalPath: '/gifts',
    aliases: ['/pet-lover-gifts', '/custom-pet-gifts'],
    navLabel: 'Pet Lover Gifts',
    badge: 'Best Personalized Gift Under $25',
    title: 'Personalized Pet Lover Gifts Under $25 — Custom Stickers | PawPeel',
    description:
      'Surprise any dog or cat parent with custom waterproof vinyl stickers made from their pet’s photo. Preview free in 20 seconds. Packs from $16.99 with free U.S. shipping.',
    heroHeading: 'The personalized pet gift',
    heroHighlight: 'they’ll stick everywhere.',
    heroSubheading:
      'Just grab a cute photo of their dog or cat from Instagram or your camera roll. Preview their custom sticker sheet free in 20 seconds—ships free across the U.S.',
    ctaLabel: 'Create Their Gift Preview',
    defaultPetType: 'dog',
    defaultStyleId: 'toon',
    defaultSheets: 4,
    featuredStyles: ['toon', 'tactical', 'kawaii', 'royalty'],
    highlights: [
      {
        title: 'Unbeatable gift value',
        body: 'Starter packs start at $16.99, Pet Lover (29 stickers) is $24.99, and Gift & Share (58 stickers) is $36.99.',
      },
      {
        title: 'Ships straight to their door',
        body: 'Printed in 1–3 business days and mailed in sturdy protective packaging with free U.S. shipping.',
      },
      {
        title: 'Zero guesswork',
        body: 'Approve the exact custom sticker artwork before you pay—backed by our 14-day happiness guarantee.',
      },
    ],
    faqs: [
      {
        question: 'Can I use a photo of my friend’s pet from Instagram or text messages?',
        answer:
          'Yes! Any clear phone photo or screenshot where the pet’s face is well-lit works great. You can preview the finished sticker free before checking out.',
      },
      {
        question: 'Which pack is best for gifting?',
        answer:
          'Our Pet Lover 2-sheet pack ($24.99 · 29 stickers) and Gift & Share 4-sheet pack ($36.99 · 58 stickers) are the most popular gifts because they include both 3" bottle stickers and 2" mini stickers.',
      },
    ],
    ogImage: `${SITE_ORIGIN}/images/styles/cartoon-preview.png`,
  },
};

export const MARKETING_PAGE_LIST: MarketingPageConfig[] = Object.values(MARKETING_PAGES);

export interface CoreSeoMeta {
  route: CorePageRoute;
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
  ogImage?: string;
}

export const CORE_SEO_PAGES: Record<CorePageRoute, CoreSeoMeta> = {
  home: {
    route: 'home',
    path: '/',
    title: 'PawPeel — Custom Pet Vinyl Stickers from Your Photos',
    description:
      'Turn your pet’s best photo into waterproof, dishwasher-safe vinyl stickers. Preview your custom pet sticker free in seconds. Sheets from $16.99 with free U.S. shipping.',
    ogImage: DEFAULT_OG_IMAGE,
  },
  studio: {
    route: 'studio',
    path: '/create',
    title: 'Sticker Studio — Design Custom Pet Stickers | PawPeel',
    description:
      'Upload your dog or cat photo and preview 7 custom waterproof die-cut vinyl sticker styles free in 20 seconds. Sheets from $16.99 with free U.S. shipping.',
    ogImage: `${SITE_ORIGIN}/images/styles/tactical-preview.png`,
  },
  checkout: {
    route: 'checkout',
    path: '/checkout',
    title: 'Express Checkout — PawPeel',
    description: 'Complete your custom waterproof pet vinyl sticker order with free U.S. shipping.',
    noindex: true,
  },
  howItWorks: {
    route: 'howItWorks',
    path: '/how-it-works',
    title: 'How It Works & Sticker Sheet Pricing — PawPeel',
    description:
      'See how PawPeel turns your pet’s photo into 3-mil waterproof vinyl sticker sheets in 3 easy steps. Compare 1, 2, and 4 sheet packs with free U.S. shipping.',
  },
  gallery: {
    route: 'gallery',
    path: '/gallery',
    title: 'Real Pet Sticker Gallery — 7 Custom Styles | PawPeel',
    description:
      'Browse real custom dog and cat vinyl stickers in Tactical, Kawaii, Cartoon, Hypebeast, Royalty, Astronaut, and Cozy Camper styles.',
  },
  support: {
    route: 'support',
    path: '/support',
    title: 'Support & FAQ — PawPeel Custom Pet Stickers',
    description:
      'Answers to common questions about custom pet sticker sizing, waterproof vinyl durability, U.S. shipping times, and our 14-day happiness guarantee.',
  },
  'refund-shipping': {
    route: 'refund-shipping',
    path: '/refund-shipping',
    title: 'Shipping & 14-Day Happiness Guarantee — PawPeel',
    description:
      'Free tracked U.S. shipping on every custom pet sticker order, printed in 1–3 business days and backed by our 14-day free reprint or full refund guarantee.',
  },
  'privacy-terms': {
    route: 'privacy-terms',
    path: '/privacy-terms',
    title: 'Privacy Policy & Terms of Service — PawPeel',
    description:
      'Read PawPeel’s privacy policy and terms of service for custom pet photo uploads, sticker orders, and customer data protection.',
  },
  admin: {
    route: 'admin',
    path: '/admin',
    title: 'Order Fulfillment Portal — PawPeel',
    description: 'PawPeel Studio internal order fulfillment portal.',
    noindex: true,
  },
};

export type ResolvedRoute =
  | { kind: 'core'; page: CorePageRoute }
  | { kind: 'marketing'; config: MarketingPageConfig };

const PATH_TO_CORE: Record<string, CorePageRoute> = {
  '/': 'home',
  '/create': 'studio',
  '/studio': 'studio',
  '/checkout': 'checkout',
  '/how-it-works': 'howItWorks',
  '/gallery': 'gallery',
  '/support': 'support',
  '/faq': 'support',
  '/refund-shipping': 'refund-shipping',
  '/shipping': 'refund-shipping',
  '/privacy-terms': 'privacy-terms',
  '/admin': 'admin',
};

const HASH_TO_CORE: Record<string, CorePageRoute> = {
  '': 'home',
  '#': 'home',
  '#create': 'studio',
  '#studio': 'studio',
  '#checkout': 'checkout',
  '#how-it-works': 'howItWorks',
  '#gallery': 'gallery',
  '#support': 'support',
  '#refund-shipping': 'refund-shipping',
  '#privacy-terms': 'privacy-terms',
  '#admin': 'admin',
};

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!clean || clean === '/') return '/';
  return clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

export function resolvePathOrHash(pathname: string, hash = ''): ResolvedRoute {
  const normalizedPath = normalizePathname(pathname);

  // Check marketing/SEO landing pages & aliases first
  for (const config of MARKETING_PAGE_LIST) {
    if (
      normalizedPath === config.canonicalPath ||
      config.aliases.includes(normalizedPath)
    ) {
      return { kind: 'marketing', config };
    }
  }

  // Check clean core paths (non-root)
  if (normalizedPath !== '/' && PATH_TO_CORE[normalizedPath]) {
    return { kind: 'core', page: PATH_TO_CORE[normalizedPath] };
  }

  // Backwards-compatible hash links (#create, #admin, #checkout, etc.)
  const cleanHash = (hash || '').trim().toLowerCase();
  if (cleanHash && HASH_TO_CORE[cleanHash]) {
    return { kind: 'core', page: HASH_TO_CORE[cleanHash] };
  }

  return { kind: 'core', page: 'home' };
}

export function getCanonicalPathForCorePage(page: CorePageRoute): string {
  return CORE_SEO_PAGES[page]?.path || '/';
}
