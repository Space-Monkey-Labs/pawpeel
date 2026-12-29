import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Droplets,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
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
      {/* SECTION 1: Vibrant PawPeel Pop-Sticker Hero + Instant Image-to-Sticker Upload */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pt-8 sm:pb-16 lg:pt-12 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Playful Headline + Tactile Upload Card */}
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
              Upload one phone photo and watch your dog or cat turn into glossy, waterproof vinyl
              stickers in 20 seconds. Packs from{' '}
              <span className="font-bold text-[#1F1815] tabular-nums">$16.99</span> with{' '}
              <span className="font-bold text-[#1F1815]">free U.S. shipping</span>.
            </p>

            {/* Instant Above-the-Fold Image-to-Sticker Card */}
            <div className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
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

              {/* Quick Starter Style Horizontal Swipe Strip (All 7 styles reachable via thumb swipe) */}
              <div className="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-1 px-1 pb-2.5 mb-2.5 sm:pb-3 sm:mb-3">
                {STICKER_STYLES.map((st) => {
                  const active = starterStyleId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStarterStyleId(st.id)}
                      className={`snap-start flex items-center gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl border-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[42px] sm:min-h-[36px] ${
                        active
                          ? 'border-[#1F1815] bg-[#FFC83D] text-[#1F1815] shadow-[2px_2px_0_0_#1F1815]'
                          : 'border-[#1F1815]/20 bg-[#FFFBF0] text-[#4A403A] hover:border-[#1F1815]'
                      }`}
                    >
                      <img
                        src={st.previewImage}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 object-contain"
                      />
                      {st.name}
                    </button>
                  );
                })}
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
                    : 'border-[#1F1815]/40 hover:border-[#EF6D55] bg-[#FFFBF0]'
                }`}
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#EF6D55] text-white border-2 border-[#1F1815] shadow-[3px_3px_0_0_#1F1815] flex items-center justify-center mx-auto mb-2.5 sm:mb-3">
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
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EF6D55] hover:text-[#1F1815] transition-colors whitespace-nowrap shrink-0 min-h-[40px] px-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try sample dog
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Tactile Framed Product Showcase */}
          <div className="lg:col-span-6 flex">
            <div className="sticker-card rounded-2xl sm:rounded-3xl overflow-hidden w-full flex flex-col bg-white">
              <div className="relative flex-1 aspect-[4/3] sm:aspect-auto sm:min-h-[320px] lg:min-h-[420px] bg-[#F3F1EC]">
                <img
                  src={HERO_STUDIO_IMAGE}
                  alt="Custom die-cut PawPeel waterproof vinyl pet stickers arranged beside a kiss-cut sheet, matte sand water bottle, and laptop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1815]/85 via-[#1F1815]/45 to-transparent p-4 sm:p-6 text-white">
                  <p className="font-display text-base sm:text-lg font-bold">
                    Kiss-cut vinyl sheets · Ready to peel and stick
                  </p>
                  <p className="text-[11px] sm:text-xs text-stone-200 mt-0.5 sm:mt-1">
                    Lasts 4+ years · Weatherproof · Dishwasher safe · Peels clean
                  </p>
                </div>
              </div>

              {/* Clean 4-Spec Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#1F1815]/15 bg-[#FFFBF0] border-t-2 border-[#1F1815] text-center">
                <div className="p-2.5 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">Lasts 4+ yrs</p>
                  <p className="text-[11px] text-[#6A5D55]">3-mil thick vinyl</p>
                </div>
                <div className="p-2.5 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">Waterproof</p>
                  <p className="text-[11px] text-[#6A5D55]">Dishwasher safe</p>
                </div>
                <div className="p-2.5 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">UV proof</p>
                  <p className="text-[11px] text-[#6A5D55]">Zero sun fade</p>
                </div>
                <div className="p-2.5 sm:p-3">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815]">Peels clean</p>
                  <p className="text-[11px] text-[#6A5D55]">No sticky residue</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Pick A Style — Compact 2-Column Mobile Grid / 4-Column Desktop Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-10">
          <div>
            <p className="text-xs font-extrabold text-[#EF6D55] tracking-wide mb-1">
              Seven custom sticker styles
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1F1815]">
              Pick a style that fits their vibe.
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1F1815] hover:text-[#EF6D55] transition-colors whitespace-nowrap shrink-0 min-h-[40px] self-start sm:self-auto"
          >
            Compare all 7 in Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {STICKER_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => onStartWithStyle(style.id)}
              className="sticker-card-interactive rounded-2xl sm:rounded-3xl overflow-hidden text-left flex flex-col group"
            >
              <div
                className="aspect-square w-full p-3.5 sm:p-6 flex items-center justify-center studio-dot-grid border-b-2 border-[#1F1815]"
                style={{ backgroundColor: style.accentTint }}
              >
                <img
                  src={style.previewImage}
                  alt={`${style.name} custom pet sticker style`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain sticker-drop group-hover:scale-105 group-hover:-rotate-2 transition-transform duration-200"
                />
              </div>
              <div className="p-3 sm:p-5 bg-white flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="font-display text-base sm:text-xl font-bold text-[#1F1815] truncate">
                      {style.name}
                    </h3>
                    <span className="text-[11px] sm:text-xs font-bold text-[#6A5D55] tabular-nums shrink-0">
                      $16.99+
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#4A403A] mt-0.5 sm:mt-1 leading-snug line-clamp-2">
                    {style.tagline}
                  </p>
                </div>
                <span className="mt-2.5 sm:mt-4 inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold text-[#EF6D55]">
                  Try {style.name}
                  <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}

          {/* 8th Card: Pop Marigold Studio Launcher */}
          <button
            type="button"
            onClick={onOpenStudio}
            className="sticker-card-interactive rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 text-left flex flex-col justify-between bg-[#FFC83D] group"
            style={{ backgroundColor: '#FFC83D' }}
          >
            <div>
              <p className="text-[11px] sm:text-xs font-extrabold text-[#1F1815]/70">
                Can’t pick one?
              </p>
              <h3 className="font-display text-lg sm:text-2xl font-bold text-[#1F1815] mt-1.5 sm:mt-2 leading-tight">
                Preview every style on your pet.
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#1F1815]/80 mt-2 sm:mt-3 leading-relaxed hidden sm:block">
                Your photo stays saved inside the studio so you can flip between Kawaii, Tactical,
                and Hypebeast before you order.
              </p>
            </div>
            <span className="mt-4 sm:mt-8 inline-flex items-center gap-1.5 sm:gap-2 font-display text-sm sm:text-base font-bold text-[#1F1815]">
              Open Studio
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        </div>
      </section>

      {/* SECTION 3: Sunny Marigold "How It Works" + Matcha "Built For Real Life" */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24 space-y-5 sm:space-y-8">
        <div
          className="sticker-card rounded-2xl sm:rounded-3xl bg-[#FFC83D] p-5 sm:p-10"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4 mb-5 sm:mb-8">
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
              How PawPeel works
            </h2>
            <p className="text-xs sm:text-sm font-bold text-[#1F1815]/80">
              Image to doorstep in 3 simple steps
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-6">
            {[
              {
                num: '1',
                bg: 'bg-[#8BC34A]',
                text: 'text-[#1F1815]',
                title: 'Upload a phone photo',
                desc: 'Any bright photo of your dog or cat works. We preserve their real fur patterns, ears, and expression.',
              },
              {
                num: '2',
                bg: 'bg-[#EF6D55]',
                text: 'text-white',
                title: 'Preview & pick your pack',
                desc: 'See your custom sticker on a kiss-cut sheet, water bottle, or laptop before you pay a cent.',
              },
              {
                num: '3',
                bg: 'bg-[#E91E63]',
                text: 'text-white',
                title: 'Printed & mailed to you',
                desc: 'Die-cut on thick waterproof vinyl in 1–3 business days and mailed with email tracking updates.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white border-2 border-[#1F1815] rounded-2xl p-4 sm:p-6 shadow-[3px_3px_0_0_#1F1815] sm:shadow-[4px_4px_0_0_#1F1815] flex flex-row md:flex-col items-start gap-3.5 md:gap-0"
              >
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border-2 border-[#1F1815] ${step.bg} ${step.text} font-display text-lg sm:text-xl font-bold flex items-center justify-center shrink-0 md:mb-4`}
                >
                  {step.num}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#1F1815]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-medium text-[#4A403A] mt-1 sm:mt-2 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Built for Real Life — Signature Matcha Green Vinyl Proof Block */}
        <div
          className="sticker-card rounded-2xl sm:rounded-3xl p-5 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center"
          style={{ backgroundColor: '#9ED25A' }}
        >
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
              Built for real life.
            </h2>
            <p className="text-xs sm:text-base font-medium text-[#1F1815]/85 mt-1.5 sm:mt-2 leading-relaxed">
              Stick them on Hydro Flasks, work laptops, car windows, treat jars, and phone cases—our
              laminated vinyl shrugs off water, sun, and everyday scratches.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
            {[
              { icon: Droplets, label: '100% Dishwasher Safe' },
              { icon: Sun, label: 'UV & Sun Fade Proof' },
              { icon: ShieldCheck, label: 'Scratch Resistant' },
              { icon: Check, label: 'Peels Residue-Free' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="bg-white border-2 border-[#1F1815] rounded-2xl p-3.5 sm:p-4 shadow-[3px_3px_0_0_#1F1815] flex flex-col justify-between gap-2.5 sm:gap-3"
                >
                  <Icon className="w-5 h-5 text-[#1F1815]" />
                  <p className="font-display text-xs sm:text-sm font-bold text-[#1F1815] leading-snug">
                    {item.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: Real Pets, Real Stickers Social Proof (Swipeable on Mobile) + Closing CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 mb-5 sm:mb-10">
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

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 -mx-4 px-4 pb-4 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:mx-0 md:px-0 md:pb-0 mb-8 sm:mb-16">
          {CUSTOMER_REVIEWS.map((review) => (
            <article
              key={review.id}
              className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-col justify-between w-[82vw] max-w-[310px] shrink-0 snap-center md:w-auto md:max-w-none"
            >
              <div>
                <div className="flex items-center gap-3.5 sm:gap-4 mb-3.5 sm:mb-4">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#FFFBF0] border-2 border-[#1F1815] p-1.5 shrink-0 flex items-center justify-center">
                    <img
                      src={review.img}
                      alt={`${review.petName} custom ${review.styleUsed} pet sticker`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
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
              <p className="mt-3.5 sm:mt-4 pt-2.5 sm:pt-3 border-t border-stone-200 text-[11px] sm:text-xs font-semibold text-[#6A5D55]">
                {review.surface}
              </p>
            </article>
          ))}
        </div>

        {/* Vibrant Closing Conversion Banner */}
        <div
          className="sticker-card rounded-2xl sm:rounded-3xl p-6 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-8"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1F1815]">
              Your pet belongs on a sticker.
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#1F1815]/85 mt-1.5 sm:mt-2 leading-relaxed">
              Upload one photo, test all 7 styles free, and order waterproof sheets delivered right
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
