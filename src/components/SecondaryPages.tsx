import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Mail, Star } from 'lucide-react';
import { CUSTOMER_REVIEWS, STICKER_STYLES, SIZES, BUNDLES } from '../utils/catalog';

interface StartProps {
  onStartStudio: (styleId?: string) => void;
}

export const HowItWorksPage: React.FC<StartProps> = ({ onStartStudio }) => {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20">
      <div className="max-w-2xl mb-8 sm:mb-12">
        <p className="text-xs font-extrabold tracking-wide text-[#EF6D55] mb-1.5 sm:mb-2">Process</p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815]">
          From phone photo to waterproof sticker sheets in three steps.
        </h1>
        <p className="text-sm sm:text-base text-[#4A403A] font-medium mt-3 sm:mt-4 leading-relaxed">
          No design skills or account required. You preview your pet’s exact custom illustration
          before spending a dollar.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 pb-12 sm:pb-16 border-b border-[#1F1815]/15">
        {[
          {
            num: '1',
            badge: 'bg-[#8BC34A] text-[#1F1815]',
            step: 'Upload any clear photo',
            detail:
              'Natural daylight photos where your dog or cat’s face and markings are clear give the sharpest results. Phone photos work great (JPG, PNG, WEBP up to 10 MB).',
          },
          {
            num: '2',
            badge: 'bg-[#EF6D55] text-white',
            step: 'Pick and compare styles',
            detail:
              'Generate a die-cut illustration in Kawaii, Cartoon, Tactical, Hypebeast, Royalty, Astronaut, or Cozy Camper. Your original photo stays saved so you can compare multiple looks.',
          },
          {
            num: '3',
            badge: 'bg-[#FFC83D] text-[#1F1815]',
            step: 'Choose pack & check out',
            detail:
              'Preview your sticker on a kiss-cut sheet, water bottle, or laptop. Pick Starter (1 sheet), Pet Lover (2 sheets with mix-sizes), or Gift & Share (4 sheets) with free U.S. shipping on every order.',
          },
        ].map((item) => (
          <div key={item.num} className="sticker-card rounded-2xl p-5 sm:p-6">
            <div
              className={`w-9 h-9 rounded-xl border-2 border-[#1F1815] ${item.badge} font-display text-base font-bold flex items-center justify-center mb-3.5`}
            >
              {item.num}
            </div>
            <h2 className="font-display text-lg font-bold text-[#1F1815] mb-2">{item.step}</h2>
            <p className="text-sm text-[#4A403A] leading-relaxed">{item.detail}</p>
          </div>
        ))}
      </div>

      <div className="py-10 sm:py-14 border-b border-[#1F1815]/15">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815] mb-6">
          Sheet sizes &amp; transparent pricing
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          <div className="sticker-card rounded-2xl p-5 sm:p-6">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#1F1815] mb-4">
              Stickers per sheet by size
            </h3>
            <div className="divide-y divide-stone-200">
              {SIZES.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-bold text-[#1F1815]">{s.name} die-cut</p>
                    <p className="text-xs text-[#6A5D55]">{s.bestFor}</p>
                  </div>
                  <span className="font-bold text-[#1F1815] tabular-nums shrink-0">
                    {s.stickersPerSheet} / sheet
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="sticker-card rounded-2xl p-5 sm:p-6">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#1F1815] mb-4">
              Bundle savings
            </h3>
            <div className="divide-y divide-stone-200">
              {BUNDLES.map((b) => (
                <div key={b.sheets} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-bold text-[#1F1815]">
                      {b.name} — {b.sheets} sheet{b.sheets > 1 ? 's' : ''}
                    </p>
                    <p className="text-xs text-[#6A5D55]">
                      Free U.S. letter shipping{b.supportsMixSizes ? ' · Mix 3" & 2" sizes available' : ''}
                    </p>
                  </div>
                  <span className="font-bold text-[#1F1815] tabular-nums shrink-0">
                    ${(b.cents / 100).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        className="mt-10 sm:mt-12 sticker-card rounded-2xl sm:rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5"
        style={{ backgroundColor: '#FFC83D' }}
      >
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1815]">
            See your own pet in seconds
          </h2>
          <p className="text-sm font-medium text-[#1F1815]/80 mt-1">
            Free preview · No account needed
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartStudio()}
          className="btn-paw-primary w-full sm:w-auto px-6 py-3.5 font-display text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 min-h-[48px] whitespace-nowrap shrink-0"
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
          <p className="text-xs font-extrabold tracking-wide text-[#EF6D55] mb-1.5 sm:mb-2">
            Community showcase
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815]">
            Real pets turned into vinyl stickers.
          </h1>
          <p className="text-sm sm:text-base text-[#4A403A] font-medium mt-2.5 sm:mt-3">
            Explore styles printed by PawPeel pet parents across the United States.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter gallery by style"
          className="flex items-center gap-1 p-1 bg-white border-2 border-[#1F1815] rounded-xl overflow-x-auto no-scrollbar max-w-full self-stretch md:self-start"
        >
          {styleFilters.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => setFilterStyle(label)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors capitalize whitespace-nowrap shrink-0 min-h-[38px] ${
                filterStyle === label
                  ? 'bg-[#FFC83D] text-[#1F1815]'
                  : 'text-[#4A403A] hover:text-[#1F1815]'
              }`}
            >
              {label === 'all' ? 'All styles' : label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-12 sm:mb-16">
        {filteredReviews.map((item) => {
          const matchedStyle = STICKER_STYLES.find(
            (s) => s.name.toLowerCase() === item.styleUsed.toLowerCase()
          );
          return (
            <article
              key={item.id}
              className="sticker-card rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col"
            >
              <div
                className="aspect-[4/3] studio-dot-grid border-b-2 border-[#1F1815] p-6 flex items-center justify-center gap-4"
                style={{ backgroundColor: matchedStyle?.accentTint || '#FFFBF0' }}
              >
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border-2 border-[#1F1815] shadow-[3px_3px_0_0_#1F1815] bg-white shrink-0">
                  <img
                    src={item.img}
                    alt={`${item.petName} portrait`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                {matchedStyle && (
                  <img
                    src={matchedStyle.previewImage}
                    alt={`${matchedStyle.name} die-cut sticker style`}
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 sm:w-32 sm:h-32 object-contain sticker-drop shrink-0"
                  />
                )}
              </div>
              <div className="p-5 sm:p-6 bg-white flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-[#1F1815]">
                      {item.customer} &amp; {item.petName}
                    </h2>
                    <div className="flex items-center text-[#F59E0B]">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span className="text-xs font-bold text-[#1F1815] ml-1 tabular-nums">
                        {item.rating}.0
                      </span>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-[#6A5D55] mt-1">
                    {item.petBreedOrType} · {item.styleUsed} · {item.surface}
                  </p>
                  <p className="text-sm text-[#3A302B] mt-3 leading-relaxed">“{item.quote}”</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartStudio(matchedStyle?.id)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#EF6D55] hover:text-[#1F1815] transition-colors self-start"
                >
                  Try {item.styleUsed} on my pet
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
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
        <p className="text-xs font-extrabold tracking-wide text-[#EF6D55] mb-1.5 sm:mb-2">Support</p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815]">
          Questions &amp; help center
        </h1>
        <p className="text-sm sm:text-base text-[#4A403A] font-medium mt-2.5 sm:mt-3 max-w-xl">
          Replies within 24 hours · 14-day refund guarantee · 7-day support.
        </p>
      </div>

      <div className="sticker-card rounded-2xl sm:rounded-3xl divide-y divide-stone-200 px-5 sm:px-7 mb-10 sm:mb-12">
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
                <span className="font-display text-base sm:text-lg font-bold text-[#1F1815]">
                  {faq.q}
                </span>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-[#6A5D55] shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#6A5D55] shrink-0" />
                )}
              </button>
              {isOpen && (
                <p className="mt-2.5 pb-1 text-sm text-[#4A403A] leading-relaxed max-w-2xl">
                  {faq.a}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div
        className="sticker-card rounded-2xl sm:rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        style={{ backgroundColor: '#FFC83D' }}
      >
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F1815]">Still have a question?</h2>
          <p className="text-sm font-medium text-[#1F1815]/80 mt-1">
            Message our team directly or email{' '}
            <a
              href="mailto:official@updates.pawpeel.com"
              className="font-bold text-[#1F1815] underline"
            >
              official@updates.pawpeel.com
            </a>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenContact}
          className="btn-paw-primary px-5 py-3 font-display text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 min-h-[46px]"
        >
          <Mail className="w-4 h-4" />
          Send a message
        </button>
      </div>
    </main>
  );
};

export const RefundShippingPage: React.FC = () => (
  <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
    <div className="mb-8 sm:mb-10">
      <p className="text-xs font-extrabold tracking-wide text-[#EF6D55] mb-2">Shop policies</p>
      <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815]">
        Shipping &amp; Refund Policy
      </h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
      <section className="sticker-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#1F1815]">Shipping Policy</h2>
        <div className="space-y-3 text-sm text-[#4A403A] leading-relaxed">
          <p>
            <strong className="text-[#1F1815]">Production time:</strong> All sticker sheets are
            custom printed, die-cut, and inspected to order in 1–3 business days.
          </p>
          <p>
            <strong className="text-[#1F1815]">Delivery speed:</strong> U.S. standard letter
            shipping takes an estimated 5–7 business days after production with email tracking
            updates.
          </p>
          <p>
            <strong className="text-[#1F1815]">Shipping rates:</strong> Free U.S. standard letter
            shipping is included on every PawPeel order—Starter (1 sheet), Pet Lover (2 sheets), and
            Gift &amp; Share (4 sheets).
          </p>
        </div>
      </section>

      <section className="sticker-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#1F1815]">14-Day Refund Guarantee</h2>
        <div className="space-y-3 text-sm text-[#4A403A] leading-relaxed">
          <p>
            <strong className="text-[#1F1815]">Quality guarantee:</strong> If your stickers arrive
            damaged, misprinted, or you are unsatisfied with the finished print, contact us within
            14 days of delivery with your order ID.
          </p>
          <p>
            <strong className="text-[#1F1815]">Fast resolution:</strong> We will issue a free
            reprint or a full refund back to your original payment method—no return shipping needed.
          </p>
          <p>
            <strong className="text-[#1F1815]">Contact:</strong> Reach us anytime at{' '}
            <a href="mailto:official@updates.pawpeel.com" className="text-[#1F1815] font-bold underline">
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
  <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
    <div className="mb-8 sm:mb-10">
      <p className="text-xs font-extrabold tracking-wide text-[#EF6D55] mb-2">Legal</p>
      <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815]">
        Privacy &amp; Terms of Service
      </h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
      <section className="sticker-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#1F1815]">Privacy Policy</h2>
        <div className="space-y-3 text-sm text-[#4A403A] leading-relaxed">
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

      <section className="sticker-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#1F1815]">Terms of Service</h2>
        <div className="space-y-3 text-sm text-[#4A403A] leading-relaxed">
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
            <a href="mailto:official@updates.pawpeel.com" className="text-[#1F1815] font-bold underline">
              official@updates.pawpeel.com
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  </main>
);
