import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Mail, Star } from 'lucide-react';
import { CUSTOMER_REVIEWS, STICKER_STYLES, SIZES, BUNDLES } from '../utils/catalog';

interface StartProps {
  onStartStudio: (styleId?: string) => void;
}

export const HowItWorksPage: React.FC<StartProps> = ({ onStartStudio }) => {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20">
      <div className="max-w-2xl mb-9 sm:mb-14">
        <p className="text-xs font-semibold tracking-wide text-[#E04F33] mb-1.5 sm:mb-2">Process</p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900">
          From phone photo to waterproof sticker sheets in three steps.
        </h1>
        <p className="text-sm sm:text-base text-stone-600 mt-3 sm:mt-4 leading-relaxed">
          No design skills or account required. You preview your pet’s exact custom illustration
          before spending a dollar.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-stone-200">
        {[
          {
            step: '01. Upload any clear photo',
            detail:
              'Natural daylight photos where your dog or cat’s face and markings are clear give the sharpest results. Phone photos work great (JPG, PNG, WEBP up to 10 MB).',
          },
          {
            step: '02. Pick and compare styles',
            detail:
              'Generate a die-cut illustration in Kawaii, Cartoon, Tactical, Hypebeast, Royalty, Astronaut, or Cozy Camper. Your original photo stays saved so you can compare multiple looks.',
          },
          {
            step: '03. Choose pack & check out',
            detail:
              'Preview your sticker on a kiss-cut sheet, water bottle, or laptop. Pick Starter (1 sheet), Pet Lover (2 sheets with mix-sizes), or Gift & Share (4 sheets) with free U.S. shipping on every order.',
          },
        ].map((item) => (
          <div key={item.step} className="bg-white border border-stone-200 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-stone-900 mb-2">{item.step}</h2>
            <p className="text-sm text-stone-600 leading-relaxed">{item.detail}</p>
          </div>
        ))}
      </div>

      <div className="py-14 border-b border-stone-200">
        <h2 className="font-display text-2xl font-extrabold text-stone-900 mb-6">
          Sheet sizes & transparent pricing
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-stone-900 mb-4">
              Stickers per sheet by size
            </h3>
            <div className="divide-y divide-stone-100">
              {SIZES.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">{s.name} die-cut</p>
                    <p className="text-xs text-stone-500">{s.bestFor}</p>
                  </div>
                  <span className="font-semibold text-stone-900 tabular-nums shrink-0">
                    {s.stickersPerSheet} / sheet
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-stone-900 mb-4">
              Bundle savings
            </h3>
            <div className="divide-y divide-stone-100">
              {BUNDLES.map((b) => (
                <div key={b.sheets} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">
                      {b.name} — {b.sheets} sheet{b.sheets > 1 ? 's' : ''}
                    </p>
                    <p className="text-xs text-stone-500">
                      Free U.S. letter shipping{b.supportsMixSizes ? ' · Mix 3" & 2" sizes available' : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-stone-900 tabular-nums shrink-0">
                    ${(b.cents / 100).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-stone-900">
            See your own pet in seconds
          </h2>
          <p className="text-sm text-stone-600 mt-1">Free preview · No account needed</p>
        </div>
        <button
          type="button"
          onClick={() => onStartStudio()}
          className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold text-white bg-[#E04F33] hover:bg-[#C84026] rounded-xl transition-colors inline-flex items-center justify-center gap-2 min-h-[48px]"
        >
          Open Sticker Studio
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
};

export const GalleryPage: React.FC<StartProps> = ({ onStartStudio }) => {
  const [filterStyle, setFilterStyle] = useState<string>('all');

  const filteredReviews =
    filterStyle === 'all'
      ? CUSTOMER_REVIEWS
      : CUSTOMER_REVIEWS.filter((r) => r.styleUsed.toLowerCase() === filterStyle.toLowerCase());

  const styleFilters = ['all', ...Array.from(new Set(CUSTOMER_REVIEWS.map((r) => r.styleUsed)))];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-7 sm:mb-10">
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-wide text-[#E04F33] mb-1.5 sm:mb-2">
            Community showcase
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900">
            Real pets turned into vinyl stickers.
          </h1>
          <p className="text-sm sm:text-base text-stone-600 mt-2.5 sm:mt-3">
            Explore styles printed by PawPeel pet parents across the United States.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter gallery by style"
          className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl overflow-x-auto no-scrollbar max-w-full self-stretch md:self-start"
        >
          {styleFilters.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => setFilterStyle(label)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors capitalize whitespace-nowrap shrink-0 min-h-[38px] ${
                filterStyle === label
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {label === 'all' ? 'All styles' : label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-12 sm:mb-16">
        {filteredReviews.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/3] bg-[#F3F1EC] p-8 flex items-center justify-center">
              <img
                src={item.img}
                alt={`${item.petName} ${item.styleUsed} sticker`}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain sticker-drop"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-stone-900">
                    {item.customer} & {item.petName}
                  </h2>
                  <div className="flex items-center text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span className="text-xs font-semibold text-stone-700 ml-1 tabular-nums">
                      {item.rating}.0
                    </span>
                  </div>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  {item.petBreedOrType} · {item.styleUsed} · {item.surface}
                </p>
                <p className="text-sm text-stone-700 mt-3 leading-relaxed">“{item.quote}”</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const matched = STICKER_STYLES.find(
                    (s) => s.name.toLowerCase() === item.styleUsed.toLowerCase()
                  );
                  onStartStudio(matched?.id);
                }}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#E04F33] hover:text-[#C84026] transition-colors"
              >
                Try {item.styleUsed} on my pet
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};

const FAQS = [
  {
    q: 'What if I am not happy with my generated preview or printed stickers?',
    a: 'You can switch styles and preview your pet before paying. Once printed, every order is covered by our 14-day happiness guarantee—email us with your order number for a replacement or full refund.',
  },
  {
    q: 'How long does printing and shipping take?',
    a: 'Printing, die-cutting, and quality inspection take 1–3 business days. U.S. standard letter shipping is free on every order and takes an estimated 5–7 business days with email tracking updates.',
  },
  {
    q: 'Are the stickers genuinely waterproof and dishwasher-safe?',
    a: 'Yes. We print on thick glossy waterproof vinyl with a UV-resistant laminate so they hold up on water bottles, tumblers, laptops, coolers, and car windows.',
  },
  {
    q: 'What kind of pet photo produces the best sticker?',
    a: 'Use a bright, clear photo where your pet’s face and markings are fully visible. Standard phone photos work great—we accept JPG, PNG, and WEBP files up to 10 MB.',
  },
  {
    q: 'Can I mix multiple pets on a single sheet?',
    a: 'Each sticker sheet order features one pet artwork repeated across the sheet (20 × 2", 9 × 3", or 4 × 4"). You can place separate orders for additional pets.',
  },
  {
    q: 'Do you ship outside the United States?',
    a: 'We currently ship across the United States only.',
  },
];

interface SupportPageProps {
  onOpenContact: () => void;
}

export const SupportPage: React.FC<SupportPageProps> = ({ onOpenContact }) => {
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20">
      <div className="mb-8 sm:mb-12">
        <p className="text-xs font-semibold tracking-wide text-[#E04F33] mb-1.5 sm:mb-2">Support</p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900">
          Questions &amp; help center
        </h1>
        <p className="text-sm sm:text-base text-stone-600 mt-2.5 sm:mt-3 max-w-xl">
          Replies within 24 hours · 14-day refund guarantee · 7-day support.
        </p>
      </div>

      <div className="divide-y divide-stone-200 border-y border-stone-200 mb-10 sm:mb-14">
        {FAQS.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={faq.q} className="py-3.5 sm:py-5">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="w-full flex items-center justify-between gap-4 text-left min-h-[48px]"
                aria-expanded={isOpen}
              >
                <span className="font-display text-base sm:text-lg font-bold text-stone-900">
                  {faq.q}
                </span>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-stone-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-stone-500 shrink-0" />
                )}
              </button>
              {isOpen && (
                <p className="mt-2.5 pb-1 text-sm text-stone-600 leading-relaxed max-w-2xl">{faq.a}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-900">Still have a question?</h2>
          <p className="text-sm text-stone-600 mt-1">
            Message our team directly or email{' '}
            <a
              href="mailto:official@updates.pawpeel.com"
              className="font-medium text-stone-900 underline"
            >
              official@updates.pawpeel.com
            </a>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenContact}
          className="px-5 py-3 text-sm font-semibold text-white bg-[#18181B] hover:bg-stone-800 rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Mail className="w-4 h-4" />
          Send a message
        </button>
      </div>
    </main>
  );
};

export const RefundShippingPage: React.FC = () => (
  <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
    <div className="mb-10">
      <p className="text-xs font-semibold tracking-wide text-[#E04F33] mb-2">Shop policies</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-stone-900">
        Shipping & Refund Policy
      </h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <section className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-stone-900">Shipping Policy</h2>
        <div className="space-y-3 text-sm text-stone-600 leading-relaxed">
          <p>
            <strong className="text-stone-900">Production time:</strong> All sticker sheets are
            custom printed, die-cut, and inspected to order in 1–3 business days.
          </p>
          <p>
            <strong className="text-stone-900">Delivery speed:</strong> U.S. standard letter
            shipping takes an estimated 5–7 business days after production with email tracking
            updates.
          </p>
          <p>
            <strong className="text-stone-900">Shipping rates:</strong> Free U.S. standard letter
            shipping is included on every PawPeel order—Starter (1 sheet), Pet Lover (2 sheets), and
            Gift & Share (4 sheets).
          </p>
        </div>
      </section>

      <section className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-stone-900">14-Day Refund Guarantee</h2>
        <div className="space-y-3 text-sm text-stone-600 leading-relaxed">
          <p>
            <strong className="text-stone-900">Quality guarantee:</strong> If your stickers arrive
            damaged, misprinted, or you are unsatisfied with the finished print, contact us within
            14 days of delivery with your order ID.
          </p>
          <p>
            <strong className="text-stone-900">Fast resolution:</strong> We will issue a free
            reprint or a full refund back to your original payment method—no return shipping needed.
          </p>
          <p>
            <strong className="text-stone-900">Contact:</strong> Reach us anytime at{' '}
            <a href="mailto:official@updates.pawpeel.com" className="text-stone-900 underline">
              official@updates.pawpeel.com
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  </main>
);

export const PrivacyTermsPage: React.FC = () => (
  <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
    <div className="mb-10">
      <p className="text-xs font-semibold tracking-wide text-[#E04F33] mb-2">Legal</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-stone-900">
        Privacy & Terms of Service
      </h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <section className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-stone-900">Privacy Policy</h2>
        <div className="space-y-3 text-sm text-stone-600 leading-relaxed">
          <p>
            We collect only the information required to produce and ship your custom stickers: name,
            shipping address, email address, and payment metadata processed securely through Stripe.
          </p>
          <p>
            Uploaded pet photos are used strictly to generate your custom sticker artwork and
            fulfill your order. We never sell customer personal information to third parties.
          </p>
          <p>
            We use essential storage and standard conversion pixels (Meta and TikTok) to measure ad
            performance and improve site checkout flow.
          </p>
        </div>
      </section>

      <section className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-stone-900">Terms of Service</h2>
        <div className="space-y-3 text-sm text-stone-600 leading-relaxed">
          <p>
            By uploading a photo, you confirm you own or have permission to use the image. You
            approve the generated digital preview before completing payment.
          </p>
          <p>
            All pricing is verified server-side in USD prior to charging via Stripe. Promo codes
            apply to sheet subtotals before shipping.
          </p>
          <p>
            For data deletion requests or questions regarding these terms, email{' '}
            <a href="mailto:official@updates.pawpeel.com" className="text-stone-900 underline">
              official@updates.pawpeel.com
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  </main>
);
