import React, { useRef, useState } from 'react';
import {
  ArrowRight,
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 lg:pt-12 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Playful Headline + Tactile Upload Card */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-bold text-[#4A403A] mb-3 flex items-center gap-2">
              <span className="inline-flex items-center text-[#F59E0B]" aria-hidden="true">
                <Star className="w-4 h-4 fill-current" />
              </span>
              <span className="tabular-nums">4.9 / 5 from 128 pet parents</span>
              <span aria-hidden="true" className="text-[#1F1815]/30">·</span>
              <span>Free preview before you pay</span>
            </p>

            <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#1F1815] leading-[1.04] mb-5">
              Your pet.{' '}
              <span className="inline-block bg-[#FFC83D] px-3 py-0.5 border-2 border-[#1F1815] rounded-2xl shadow-[4px_4px_0_0_#1F1815] -rotate-1">
                On everything.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#4A403A] font-medium leading-relaxed max-w-xl mb-7">
              Upload one phone photo and watch your dog or cat turn into glossy, waterproof vinyl
              stickers in 20 seconds. Packs start at{' '}
              <span className="font-bold text-[#1F1815] tabular-nums">$16.99</span> with{' '}
              <span className="font-bold text-[#1F1815]">free U.S. shipping on every order</span>.
            </p>

            {/* Instant Above-the-Fold Image-to-Sticker Card */}
            <div className="sticker-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <span className="font-display text-base font-bold text-[#1F1815]">
                  1. Upload your pet photo
                </span>
                <div
                  role="group"
                  aria-label="Pet type"
                  className="inline-flex items-center p-1 bg-[#FFFBF0] border-2 border-[#1F1815] rounded-xl"
                >
                  {(['dog', 'cat'] as PetType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPetType(type)}
                      className={`px-3.5 py-1 text-xs font-bold rounded-lg transition-colors capitalize ${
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

              {/* Quick Starter Style Strip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3">
                {STICKER_STYLES.slice(0, 5).map((st) => {
                  const active = starterStyleId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStarterStyleId(st.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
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
                className={`border-2 border-dashed rounded-2xl px-5 py-6 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[#EF6D55] bg-[#EF6D55]/10'
                    : 'border-[#1F1815]/40 hover:border-[#EF6D55] bg-[#FFFBF0]'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#EF6D55] text-white border-2 border-[#1F1815] shadow-[3px_3px_0_0_#1F1815] flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="font-display text-lg font-bold text-[#1F1815]">
                  Tap to upload your {petType}’s photo
                </p>
                <p className="text-xs font-medium text-[#6A5D55] mt-1">
                  Instant free preview in{' '}
                  <span className="font-bold text-[#1F1815]">
                    {STICKER_STYLES.find((s) => s.id === starterStyleId)?.name}
                  </span>{' '}
                  · JPG, PNG, WEBP up to 10 MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                  }}
                  className="hidden"
                />
              </div>

              {uploadError && (
                <p role="alert" className="mt-3 text-xs font-bold text-red-600">
                  {uploadError}
                </p>
              )}

              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-200">
                <p className="text-xs font-semibold text-[#6A5D55]">
                  No signup · Approve artwork before paying
                </p>
                <button
                  type="button"
                  onClick={onTrySample}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EF6D55] hover:text-[#1F1815] transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try with a sample dog
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Tactile Framed Product Showcase */}
          <div className="lg:col-span-6 flex">
            <div className="sticker-card rounded-3xl overflow-hidden w-full flex flex-col bg-white">
              <div className="relative flex-1 min-h-[300px] lg:min-h-[420px] bg-[#F3F1EC]">
                <img
                  src={HERO_STUDIO_IMAGE}
                  alt="Custom die-cut PawPeel waterproof vinyl pet stickers arranged beside a kiss-cut sheet, matte sand water bottle, and laptop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1815]/85 via-[#1F1815]/40 to-transparent p-6 text-white">
                  <p className="font-display text-lg font-bold">
                    Kiss-cut vinyl sheets · Ready to peel and stick
                  </p>
                  <p className="text-xs text-stone-200 mt-1">
                    Lasts 4+ years · Weatherproof · Dishwasher safe · Peels clean
                  </p>
                </div>
              </div>

              {/* Clean 4-Spec Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#1F1815]/15 bg-[#FFFBF0] border-t-2 border-[#1F1815] text-center">
                <div className="p-3">
                  <p className="font-display text-sm font-bold text-[#1F1815]">Lasts 4+ yrs</p>
                  <p className="text-[11px] text-[#6A5D55]">3-mil thick vinyl</p>
                </div>
                <div className="p-3">
                  <p className="font-display text-sm font-bold text-[#1F1815]">Waterproof</p>
                  <p className="text-[11px] text-[#6A5D55]">Dishwasher safe</p>
                </div>
                <div className="p-3">
                  <p className="font-display text-sm font-bold text-[#1F1815]">UV proof</p>
                  <p className="text-[11px] text-[#6A5D55]">Zero sun fade</p>
                </div>
                <div className="p-3">
                  <p className="font-display text-sm font-bold text-[#1F1815]">Peels clean</p>
                  <p className="text-[11px] text-[#6A5D55]">No sticky residue</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Pick A Style — Tactile Die-Cut Card Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-extrabold text-[#EF6D55] tracking-wide mb-1">
              Seven custom sticker styles
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F1815]">
              Pick a style that fits their vibe.
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#1F1815] hover:text-[#EF6D55] transition-colors whitespace-nowrap shrink-0"
          >
            Compare all 7 in Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STICKER_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => onStartWithStyle(style.id)}
              className="sticker-card-interactive rounded-3xl overflow-hidden text-left flex flex-col group"
            >
              <div
                className="aspect-square w-full p-6 flex items-center justify-center studio-dot-grid border-b-2 border-[#1F1815]"
                style={{ backgroundColor: style.accentTint }}
              >
                <img
                  src={style.previewImage}
                  alt={`${style.name} custom pet sticker style`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain sticker-drop group-hover:scale-105 group-hover:-rotate-2 transition-transform duration-200"
                />
              </div>
              <div className="p-5 bg-white flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#1F1815]">{style.name}</h3>
                    <span className="text-xs font-bold text-[#6A5D55] tabular-nums">$16.99+</span>
                  </div>
                  <p className="text-sm text-[#4A403A] mt-1 leading-snug">{style.tagline}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#EF6D55]">
                  Try {style.name} on my pet
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}

          {/* 8th Card: Pop Marigold Studio Launcher */}
          <button
            type="button"
            onClick={onOpenStudio}
            className="sticker-card-interactive rounded-3xl p-6 text-left flex flex-col justify-between bg-[#FFC83D] group"
            style={{ backgroundColor: '#FFC83D' }}
          >
            <div>
              <p className="text-xs font-extrabold text-[#1F1815]/70">Can’t pick just one?</p>
              <h3 className="font-display text-2xl font-bold text-[#1F1815] mt-2 leading-tight">
                Upload once and preview every style on your pet.
              </h3>
              <p className="text-sm font-medium text-[#1F1815]/80 mt-3 leading-relaxed">
                Your photo stays saved inside the studio so you can flip between Kawaii, Tactical,
                and Hypebeast before you order.
              </p>
            </div>
            <span className="mt-8 inline-flex items-center gap-2 font-display text-base font-bold text-[#1F1815]">
              Open Sticker Studio
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        </div>
      </section>

      {/* SECTION 3: Sunny Marigold "How It Works" + Matcha "Built For Real Life" */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24 space-y-8">
        <div className="sticker-card rounded-3xl bg-[#FFC83D] p-7 sm:p-10" style={{ backgroundColor: '#FFC83D' }}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1815]">
              How PawPeel works
            </h2>
            <p className="text-sm font-bold text-[#1F1815]/80">
              Image to doorstep in 3 simple steps
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                className="bg-white border-2 border-[#1F1815] rounded-2xl p-6 shadow-[4px_4px_0_0_#1F1815]"
              >
                <div
                  className={`w-11 h-11 rounded-xl border-2 border-[#1F1815] ${step.bg} ${step.text} font-display text-xl font-bold flex items-center justify-center mb-4`}
                >
                  {step.num}
                </div>
                <h3 className="font-display text-xl font-bold text-[#1F1815]">{step.title}</h3>
                <p className="text-sm font-medium text-[#4A403A] mt-2 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Built for Real Life — Signature Matcha Green Vinyl Proof Block */}
        <div
          className="sticker-card rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          style={{ backgroundColor: '#9ED25A' }}
        >
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1815]">
              Built for real life.
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#1F1815]/85 mt-2 leading-relaxed">
              Stick them on Hydro Flasks, work laptops, car windows, treat jars, and phone cases—our
              laminated vinyl shrugs off water, sun, and everyday scratches.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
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
                  className="bg-white border-2 border-[#1F1815] rounded-2xl p-4 shadow-[3px_3px_0_0_#1F1815] flex flex-col justify-between gap-3"
                >
                  <Icon className="w-5 h-5 text-[#1F1815]" />
                  <p className="font-display text-sm font-bold text-[#1F1815] leading-snug">
                    {item.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: Real Pets, Real Stickers Social Proof + Closing CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-extrabold text-[#EF6D55] tracking-wide mb-1">
              Verified pet parent reviews
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1815]">
              Real pets, real stickers.
            </h2>
          </div>
          <p className="text-sm font-bold text-[#4A403A] tabular-nums">
            4.9 / 5 average across 128 U.S. orders
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
          {CUSTOMER_REVIEWS.map((review) => (
            <article
              key={review.id}
              className="sticker-card rounded-3xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#FFFBF0] border-2 border-[#1F1815] p-1.5 shrink-0 flex items-center justify-center">
                    <img
                      src={review.img}
                      alt={`${review.petName} custom ${review.styleUsed} pet sticker`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-[#1F1815] truncate">
                      {review.customer} & {review.petName}
                    </h3>
                    <p className="text-xs font-semibold text-[#6A5D55]">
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
                <p className="text-sm font-medium text-[#3A302B] leading-relaxed">
                  “{review.quote}”
                </p>
              </div>
              <p className="mt-4 pt-3 border-t border-stone-200 text-xs font-semibold text-[#6A5D55]">
                {review.surface}
              </p>
            </article>
          ))}
        </div>

        {/* Vibrant Closing Conversion Banner */}
        <div
          className="sticker-card rounded-3xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1815]">
              Your pet belongs on a sticker.
            </h2>
            <p className="text-base font-medium text-[#1F1815]/85 mt-2 leading-relaxed">
              Upload one photo, test all 7 styles free, and order waterproof sheets delivered right
              to your door.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="btn-paw-primary px-7 py-4 font-display text-lg font-bold rounded-2xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[52px]"
          >
            Create My Stickers
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>
    </main>
  );
};
