import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ShieldCheck,
  Star,
  Truck,
  Upload,
} from 'lucide-react';
import { CUSTOMER_REVIEWS, STICKER_STYLES, type PetType } from '../utils/catalog';

import heroStudioImg from '../assets/images/hero_pet_stickers_studio_1798532511550.jpg';

const HERO_STUDIO_IMAGE = heroStudioImg;

interface LandingPageProps {
  onStartWithPhoto: (photoDataUrl: string, petType: PetType, styleId?: string) => void;
  onStartWithStyle: (styleId: string) => void;
  onTrySample: () => void;
  onOpenStudio: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartWithPhoto,
  onStartWithStyle,
  onTrySample,
  onOpenStudio,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [petType, setPetType] = useState<PetType>('dog');
  const [starterStyleId, setStarterStyleId] = useState<string>('kawaii');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const selectedStarterStyle =
    STICKER_STYLES.find((s) => s.id === starterStyleId) || STICKER_STYLES[0];

  const handleFile = (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Please choose a photo under 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onStartWithPhoto(reader.result, petType, starterStyleId);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <main className="w-full">
      {/* SECTION 1: Hero + Instant Image-to-Sticker Creator */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pt-8 sm:pb-16 lg:pt-12 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Headline + Instant Upload Card */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-bold text-[#4A403A] mb-2.5 sm:mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" aria-hidden="true" />
                <span className="text-[#4A403A] tabular-nums">4.9 / 5 (128 pet parents)</span>
              </span>
              <span aria-hidden="true" className="text-[#1F1815]/30">·</span>
              <span>Free preview before you pay</span>
            </p>

            <h1 className="font-display text-[2.35rem] leading-[1.06] sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#1F1815] mb-3.5 sm:mb-5">
              Your pet.{' '}
              <span className="inline-block bg-[#FFC83D] px-2.5 sm:px-3 py-0.5 border-2 border-[#1F1815] rounded-xl sm:rounded-2xl shadow-[3px_3px_0_0_#1F1815] sm:shadow-[4px_4px_0_0_#1F1815] -rotate-1 mt-1 sm:mt-0">
                On everything.
              </span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-[#4A403A] font-medium leading-relaxed max-w-xl mb-5 sm:mb-7">
              Upload one phone photo and turn your dog or cat into glossy, waterproof vinyl
              stickers in 20 seconds. Packs from{' '}
              <span className="font-bold text-[#1F1815] tabular-nums">$16.99</span> with{' '}
              <span className="font-bold text-[#1F1815]">free U.S. shipping</span>.
            </p>

            {/* Instant Above-the-Fold Image-to-Sticker Card */}
            <div className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3 sm:mb-3.5">
                <span className="font-display text-sm sm:text-base font-bold text-[#1F1815]">
                  1. Pick pet &amp; starter style
                </span>
                <div
                  role="group"
                  aria-label="Pet type"
                  className="inline-flex items-center p-1 bg-[#FFFBF0] border-2 border-[#1F1815] rounded-xl shrink-0"
                >
                  {(['dog', 'cat'] as PetType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPetType(type)}
                      className={`px-3.5 py-1.5 sm:py-1 text-xs font-bold rounded-lg transition-colors capitalize min-h-[36px] sm:min-h-[32px] ${
                        petType === type
                          ? 'bg-[#FFC83D] text-[#1F1815]'
                          : 'text-[#4A403A] hover:text-[#1F1815]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Starter Style Horizontal Swipe Strip with subtle right-edge fade */}
              <div className="relative mb-3">
                <div className="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar pr-6 pb-1">
                  {STICKER_STYLES.map((st) => {
                    const active = starterStyleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStarterStyleId(st.id)}
                        aria-pressed={active}
                        className={`snap-start inline-flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-xl border-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-[38px] ${
                          active
                            ? 'border-[#1F1815] bg-[#FFC83D] text-[#1F1815] shadow-[2px_2px_0_0_#1F1815]'
                            : 'border-[#1F1815]/15 bg-[#FFFBF0] text-[#4A403A] hover:border-[#1F1815]/50'
                        }`}
                      >
                        <img
                          src={st.previewImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 object-contain sticker-drop-sm shrink-0"
                        />
                        {st.name}
                      </button>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white to-transparent"
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-2xl px-4 py-5 sm:px-5 sm:py-6 text-center transition-colors cursor-pointer active:scale-[0.99] ${
                  isDragging
                    ? 'border-[#EF6D55] bg-[#EF6D55]/10'
                    : 'border-[#1F1815]/35 hover:border-[#EF6D55] bg-[#FFFBF0]'
                }`}
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#EF6D55] text-white border-2 border-[#1F1815] shadow-[2px_2px_0_0_#1F1815] flex items-center justify-center mx-auto mb-2.5 sm:mb-3">
                  <Camera className="w-5 h-5 sm:hidden" />
                  <Upload className="w-5 h-5 hidden sm:block" />
                </div>
                <p className="font-display text-base sm:text-lg font-bold text-[#1F1815]">
                  Tap to upload your {petType}’s photo
                </p>
                <p className="text-xs font-medium text-[#6A5D55] mt-1">
                  Free preview in{' '}
                  <span className="font-bold text-[#1F1815]">{selectedStarterStyle.name}</span> ·
                  Camera roll or take a photo
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              {uploadError && (
                <p role="alert" className="mt-2.5 text-xs font-bold text-red-600">
                  {uploadError}
                </p>
              )}

              <div className="mt-3 sm:mt-4 flex items-center justify-between gap-2 pt-2.5 sm:pt-3 border-t border-stone-200">
                <p className="text-[11px] sm:text-xs font-semibold text-[#6A5D55]">
                  No signup · Approve before paying
                </p>
                <button
                  type="button"
                  onClick={onTrySample}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#EF6D55] hover:text-[#1F1815] transition-colors whitespace-nowrap shrink-0 min-h-[40px] px-1"
                >
                  Try sample dog
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Tactile Framed Product Showcase */}
          <div className="lg:col-span-6 flex">
            <div className="sticker-card rounded-2xl sm:rounded-3xl overflow-hidden w-full flex flex-col bg-white">
              <div className="relative flex-1 aspect-[4/3] sm:aspect-auto sm:min-h-[340px] lg:min-h-[430px] bg-[#F3F1EC]">
                <img
                  src={HERO_STUDIO_IMAGE}
                  alt="Custom die-cut PawPeel waterproof vinyl pet stickers arranged beside a kiss-cut sheet, matte sand water bottle, and laptop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1815]/85 via-[#1F1815]/40 to-transparent p-4 sm:p-6 text-white">
                  <p className="font-display text-base sm:text-lg font-bold leading-snug">
                    Kiss-cut vinyl sheets, ready to peel &amp; stick
                  </p>
                  <p className="text-xs text-stone-200 mt-0.5">
                    Hydro Flasks · Laptops · Car windows · Phone cases
                  </p>
                </div>
              </div>

              {/* Material Proof Strip (Single authoritative home for vinyl durability specs) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#1F1815]/12 bg-[#FFFBF0] border-t-2 border-[#1F1815] text-center">
                <div className="py-2.5 px-2 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">
                    3-mil vinyl
                  </p>
                  <p className="text-[11px] text-[#6A5D55]">Lasts 4+ years</p>
                </div>
                <div className="py-2.5 px-2 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">
                    Waterproof
                  </p>
                  <p className="text-[11px] text-[#6A5D55]">Dishwasher safe</p>
                </div>
                <div className="py-2.5 px-2 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">
                    UV laminated
                  </p>
                  <p className="text-[11px] text-[#6A5D55]">Scratch &amp; sun proof</p>
                </div>
                <div className="py-2.5 px-2 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">
                    Peels clean
                  </p>
                  <p className="text-[11px] text-[#6A5D55]">Zero sticky residue</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Pick A Style — Transparent Die-Cut Sticker Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 mb-6 sm:mb-9">
          <div>
            <p className="text-xs font-extrabold text-[#EF6D55] tracking-wide mb-1">
              Seven illustrated styles · Sheets from $16.99
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1F1815]">
              Pick a style that fits their vibe.
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1F1815] hover:text-[#EF6D55] transition-colors whitespace-nowrap shrink-0 min-h-[40px] self-start sm:self-auto"
          >
            Compare all 7 in Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
          {STICKER_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => onStartWithStyle(style.id)}
              className="sticker-card-interactive rounded-2xl sm:rounded-3xl overflow-hidden text-left flex flex-col group"
            >
              <div
                className="aspect-square w-full p-4 sm:p-6 flex items-center justify-center studio-dot-grid border-b-2 border-[#1F1815]"
                style={{ backgroundColor: style.accentTint }}
              >
                <img
                  src={style.previewImage}
                  alt={`${style.name} custom die-cut pet sticker style`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain sticker-drop group-hover:scale-105 group-hover:-rotate-2 transition-transform duration-200"
                />
              </div>
              <div className="p-3.5 sm:p-5 bg-white flex-1 flex flex-col justify-between gap-2.5 sm:gap-3.5">
                <div>
                  <h3 className="font-display text-base sm:text-xl font-bold text-[#1F1815] leading-snug">
                    {style.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A403A] mt-1 leading-snug line-clamp-2">
                    {style.tagline}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#EF6D55]">
                  Try {style.name}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}

          {/* 8th Card: Marigold Studio Launcher */}
          <button
            type="button"
            onClick={onOpenStudio}
            className="sticker-card-interactive rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-left flex flex-col justify-between group"
            style={{ backgroundColor: '#FFC83D' }}
          >
            <div>
              <p className="text-xs font-extrabold text-[#1F1815]/70">Can’t pick one?</p>
              <h3 className="font-display text-lg sm:text-2xl font-bold text-[#1F1815] mt-1.5 sm:mt-2 leading-tight">
                Preview every style on your pet.
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#1F1815]/80 mt-2 sm:mt-3 leading-relaxed">
                Upload once and flip between Kawaii, Tactical, and Hypebeast free before you order.
              </p>
            </div>
            <span className="mt-5 sm:mt-8 inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-[#1F1815]">
              Open Studio
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        </div>
      </section>

      {/* SECTION 3: How PawPeel Works + U.S. Print & Guarantee Strip (Single-Elevation, Zero Duplication) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24">
        <div
          className="sticker-card rounded-2xl sm:rounded-3xl overflow-hidden"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div className="p-5 sm:p-9 lg:p-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-1.5 sm:gap-4 mb-5 sm:mb-8">
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
                How PawPeel works
              </h2>
              <p className="text-xs sm:text-sm font-bold text-[#1F1815]/80">
                Phone photo to mailbox in 3 simple steps
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5">
              {[
                {
                  num: '1',
                  bg: 'bg-[#8BC34A]',
                  text: 'text-[#1F1815]',
                  title: 'Upload a phone photo',
                  desc: 'Any bright photo of your dog or cat works. We preserve their real fur markings, ears, and grin.',
                },
                {
                  num: '2',
                  bg: 'bg-[#EF6D55]',
                  text: 'text-white',
                  title: 'Preview & pick your pack',
                  desc: 'Check your sticker on a kiss-cut sheet, water bottle, or laptop before you spend a cent.',
                },
                {
                  num: '3',
                  bg: 'bg-[#E91E63]',
                  text: 'text-white',
                  title: 'Printed & mailed free',
                  desc: 'Die-cut on thick waterproof vinyl in 1–3 business days and mailed with email tracking updates.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="bg-white border-2 border-[#1F1815] rounded-2xl p-4 sm:p-6 flex flex-row md:flex-col items-start gap-3.5 md:gap-0"
                >
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 border-[#1F1815] ${step.bg} ${step.text} font-display text-base sm:text-lg font-bold flex items-center justify-center shrink-0 md:mb-4`}
                  >
                    {step.num}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base sm:text-xl font-bold text-[#1F1815]">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-[#4A403A] mt-1 sm:mt-1.5 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Matcha Promise Footer Strip — complementary fulfillment guarantees without nested boxes */}
          <div
            className="border-t-2 border-[#1F1815] px-5 py-4 sm:px-9 sm:py-5 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6"
            style={{ backgroundColor: '#9ED25A' }}
          >
            <div className="flex items-center gap-2.5 text-[#1F1815]">
              <Truck className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold leading-snug">
                Free U.S. shipping <span className="font-medium text-[#1F1815]/80">on every order</span>
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-[#1F1815]">
              <Check className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold leading-snug">
                1–3 day U.S. printing <span className="font-medium text-[#1F1815]/80">with tracking</span>
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-[#1F1815]">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold leading-snug">
                14-day guarantee <span className="font-medium text-[#1F1815]/80">reprint or refund</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Real Pets, Real Stickers Social Proof + Closing CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-4 mb-5 sm:mb-9">
          <div>
            <p className="text-xs font-extrabold text-[#EF6D55] tracking-wide mb-1">
              Verified pet parent reviews
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
              Real pets, real stickers.
            </h2>
          </div>
          <p className="text-xs sm:text-sm font-bold text-[#4A403A] tabular-nums">
            4.9 / 5 average across 128 U.S. orders
          </p>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 -mx-4 px-4 pb-3 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:mx-0 md:px-0 md:pb-0 mb-8 sm:mb-14">
          {CUSTOMER_REVIEWS.map((review) => (
            <article
              key={review.id}
              className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-col justify-between w-[84vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none"
            >
              <div>
                <div className="flex items-center gap-3.5 mb-3.5">
                  <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-[#1F1815] bg-[#FFFBF0] shrink-0">
                    <img
                      src={review.img}
                      alt={`${review.petName} portrait`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#1F1815] truncate">
                      {review.customer} &amp; {review.petName}
                    </h3>
                    <p className="text-xs font-semibold text-[#6A5D55] truncate">
                      {review.petBreedOrType} · {review.styleUsed}
                    </p>
                    <div
                      className="flex items-center gap-0.5 text-[#F59E0B] mt-1"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-xs sm:text-sm font-medium text-[#3A302B] leading-relaxed">
                  “{review.quote}”
                </p>
              </div>
              <p className="mt-3.5 pt-2.5 border-t border-stone-200 text-[11px] sm:text-xs font-semibold text-[#6A5D55]">
                {review.surface}
              </p>
            </article>
          ))}
        </div>

        {/* Closing Conversion Banner */}
        <div
          className="sticker-card rounded-2xl sm:rounded-3xl p-5 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-8"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
              Your pet belongs on a sticker.
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#1F1815]/85 mt-1.5 sm:mt-2 leading-relaxed">
              Upload one photo, test all 7 styles free, and get waterproof sheets mailed straight
              to your door.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="btn-paw-primary w-full sm:w-auto px-7 py-4 font-display text-base sm:text-lg font-bold rounded-2xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 min-h-[52px]"
          >
            Create My Stickers
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>
    </main>
  );
};
