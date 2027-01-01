import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { BUNDLES, STICKER_STYLES, type PetType, type SheetCount } from '../utils/catalog';
import { MARKETING_PAGE_LIST, type MarketingPageConfig } from '../utils/seoPages';

interface MarketingLandingPageProps {
  config: MarketingPageConfig;
  onStartWithPhoto: (
    photoDataUrl: string,
    petType: PetType,
    styleId: string,
    sheets?: SheetCount
  ) => void;
  onOpenStudioPreset: (petType: PetType, styleId: string, sheets: SheetCount) => void;
  onNavigatePath: (path: string) => void;
}

export const MarketingLandingPage: React.FC<MarketingLandingPageProps> = ({
  config,
  onStartWithPhoto,
  onOpenStudioPreset,
  onNavigatePath,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [petType, setPetType] = useState<PetType>(config.defaultPetType);
  const [activeStyleId, setActiveStyleId] = useState<string>(config.defaultStyleId);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setPetType(config.defaultPetType);
    setActiveStyleId(config.defaultStyleId);
    setOpenFaqIndex(0);
    setUploadError(null);
  }, [config]);

  const featuredStyleObjects = config.featuredStyles
    .map((id) => STICKER_STYLES.find((s) => s.id === id))
    .filter((s): s is (typeof STICKER_STYLES)[number] => Boolean(s));

  const activeStyle =
    STICKER_STYLES.find((s) => s.id === activeStyleId) ||
    featuredStyleObjects[0] ||
    STICKER_STYLES[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose a JPG, PNG, or WEBP photo of your pet.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Please choose a photo under 10 MB.');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onStartWithPhoto(reader.result, petType, activeStyle.id, config.defaultSheets);
      }
    };
    reader.readAsDataURL(file);
  };

  const siblingPages = MARKETING_PAGE_LIST.filter((p) => p.slug !== config.slug);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:py-12 space-y-12 sm:space-y-16">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Split Conversion Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FFC83D] border-2 border-[#1F1815] shadow-[2px_2px_0_0_#1F1815] text-xs font-extrabold text-[#1F1815]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{config.badge}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1F1815] leading-[1.08]">
            {config.heroHeading}{' '}
            <span className="text-[#EF6D55]">{config.heroHighlight}</span>
          </h1>

          <p className="text-base sm:text-lg text-[#4A403A] leading-relaxed max-w-xl">
            {config.heroSubheading}
          </p>

          {/* Instant Upload & Pet Type Selector */}
          <div className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-3.5 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-sm sm:text-base font-bold text-[#1F1815]">
                Start your free {activeStyle.name} preview
              </span>
              <div
                role="group"
                aria-label="Choose pet type"
                className="inline-flex items-center p-1 bg-[#FFFBF0] border-2 border-[#1F1815] rounded-xl"
              >
                {(['dog', 'cat'] as PetType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPetType(type)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors capitalize min-h-[32px] ${
                      petType === type
                        ? 'bg-[#FFC83D] text-[#1F1815]'
                        : 'text-[#4A403A] hover:text-[#1F1815]'
                    }`}
                  >
                    {type === 'dog' ? 'Dog' : 'Cat'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-paw-primary flex-1 py-3.5 px-5 rounded-xl font-display text-base font-bold inline-flex items-center justify-center gap-2 min-h-[52px]"
              >
                <Camera className="w-5 h-5 shrink-0" />
                <span>{config.ctaLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenStudioPreset(petType, activeStyle.id, config.defaultSheets)}
                className="px-4 py-3.5 rounded-xl font-display text-sm font-bold text-[#1F1815] bg-[#FFFBF0] hover:bg-[#FFC83D] border-2 border-[#1F1815] transition-colors inline-flex items-center justify-center gap-1.5 min-h-[52px] whitespace-nowrap"
              >
                Open Studio
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {uploadError && (
              <p role="alert" className="text-xs font-bold text-red-600">
                {uploadError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-semibold text-[#6A5D55]">
              <span className="inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                Confirm style &amp; generate free
              </span>
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-emerald-700" />
                Free U.S. shipping
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                14-day guarantee
              </span>
            </div>
          </div>
        </div>

        {/* Right Interactive Die-Cut Style Stage */}
        <div className="lg:col-span-6 space-y-3.5">
          <div
            className="sticker-card rounded-3xl p-6 sm:p-8 studio-dot-grid aspect-square max-w-[460px] mx-auto w-full flex flex-col items-center justify-center relative overflow-hidden transition-colors duration-200"
            style={{ backgroundColor: activeStyle.accentTint }}
          >
            <img
              src={activeStyle.previewImage}
              alt={`${activeStyle.name} custom waterproof pet vinyl sticker example`}
              referrerPolicy="no-referrer"
              className="w-[78%] h-[78%] object-contain sticker-drop transition-transform duration-200"
            />
            <div className="absolute bottom-3.5 inset-x-4 flex items-center justify-between gap-2 bg-white/95 border-2 border-[#1F1815] rounded-xl px-3.5 py-2 shadow-[2px_2px_0_0_#1F1815]">
              <span className="font-display text-sm font-bold text-[#1F1815]">
                {activeStyle.name} Style
              </span>
              <span className="text-xs font-bold text-[#EF6D55]">
                Waterproof 3-mil die-cut
              </span>
            </div>
          </div>

          {/* Clickable Featured Styles Strip */}
          <div className="grid grid-cols-4 gap-2.5 max-w-[460px] mx-auto">
            {featuredStyleObjects.map((style) => {
              const selected = style.id === activeStyle.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setActiveStyleId(style.id)}
                  aria-pressed={selected}
                  className={`p-2 rounded-2xl border-2 transition-all flex flex-col items-center ${
                    selected
                      ? 'border-[#1F1815] bg-[#FFC83D] shadow-[2px_2px_0_0_#1F1815]'
                      : 'border-[#1F1815]/20 bg-white hover:border-[#1F1815]'
                  }`}
                >
                  <img
                    src={style.previewImage}
                    alt={style.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 sm:w-14 sm:h-14 object-contain sticker-drop-sm"
                  />
                  <span className="text-[11px] font-bold text-[#1F1815] mt-1 line-clamp-1">
                    {style.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Highlights Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {config.highlights.map((item) => (
          <div key={item.title} className="sticker-card rounded-2xl p-5 sm:p-6 bg-white space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1F1815]">{item.title}</h2>
            <p className="text-sm text-[#4A403A] leading-relaxed">{item.body}</p>
          </div>
        ))}
      </section>

      {/* Transparent Sheet Pricing Strip */}
      <section className="sticker-card rounded-3xl p-6 sm:p-8 bg-white space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815]">
              Simple vinyl sheet pricing
            </h2>
            <p className="text-sm text-[#4A403A] mt-1">
              Every pack includes free tracked U.S. shipping and free size mixing on 2+ sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenStudioPreset(petType, activeStyle.id, config.defaultSheets)}
            className="text-sm font-bold text-[#EF6D55] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            Preview your pet free
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BUNDLES.map((bundle) => {
            const isDefault = bundle.sheets === config.defaultSheets;
            return (
              <button
                key={bundle.sheets}
                type="button"
                onClick={() => onOpenStudioPreset(petType, activeStyle.id, bundle.sheets)}
                className={`p-5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-3 ${
                  isDefault
                    ? 'border-[#1F1815] bg-[#FFC83D] shadow-[3px_3px_0_0_#1F1815]'
                    : 'border-[#1F1815]/20 bg-[#FFFBF0] hover:border-[#1F1815]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold text-[#1F1815]">
                      {bundle.name}
                    </span>
                    {bundle.callout && (
                      <span className="text-xs font-extrabold text-[#EF6D55]">
                        {bundle.callout}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#4A403A]">
                    {bundle.sheets} vinyl sheet{bundle.sheets > 1 ? 's' : ''} ·{' '}
                    {bundle.sheets === 1
                      ? 'Up to 20 stickers'
                      : bundle.sheets === 2
                        ? '29 mixed stickers (3" + 2")'
                        : '58 mixed stickers (3" + 2")'}
                  </p>
                </div>

                <div className="flex items-baseline justify-between pt-2 border-t border-[#1F1815]/15">
                  <span className="font-display text-2xl font-extrabold text-[#1F1815] tabular-nums">
                    ${(bundle.cents / 100).toFixed(2)}
                  </span>
                  <span className="text-xs font-bold text-emerald-800">Free U.S. ship</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Page-Specific FAQ Accordion (1:1 synced with JSON-LD FAQPage) */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815] text-center">
          Frequently asked questions
        </h2>
        <div className="space-y-3">
          {config.faqs.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={faq.question}
                className="sticker-card rounded-2xl bg-white overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-display text-base font-bold text-[#1F1815]"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[#4A403A] leading-relaxed border-t border-stone-100 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Crawlable Sibling Collection Links for SEO & Shoppers */}
      <section className="pt-6 border-t-2 border-[#1F1815]/10 space-y-3">
        <h2 className="font-display text-base font-bold text-[#1F1815]">
          Explore more PawPeel collections
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {siblingPages.map((page) => (
            <a
              key={page.slug}
              href={page.canonicalPath}
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath(page.canonicalPath);
              }}
              className="px-3.5 py-2 rounded-xl bg-white border-2 border-[#1F1815]/20 hover:border-[#1F1815] hover:bg-[#FFC83D] text-xs font-bold text-[#1F1815] transition-colors"
            >
              {page.navLabel}
            </a>
          ))}
        </div>
      </section>
    </main>
  );
};
