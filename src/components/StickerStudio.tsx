import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  Sparkles,
  Tag,
  Upload,
} from 'lucide-react';
import {
  BUNDLES,
  SIZES,
  STICKER_STYLES,
  getPromoDiscountRate,
  quoteSheets,
  type PetType,
  type SheetCount,
  type StickerSizeId,
} from '../utils/catalog';
import {
  processImageWithProgress,
  submitLeadForPromo,
  type GenerationProgress,
} from '../services/api';
import { trackAddToCart, trackPhotoUploaded, trackStyleGenerated } from '../utils/tracking';

import bottleMockupImg from '../assets/images/mockup_water_bottle_1798532511137.jpg';
import laptopMockupImg from '../assets/images/mockup_laptop_lid_1798532513105.jpg';

const BOTTLE_MOCKUP_IMG = bottleMockupImg;
const LAPTOP_MOCKUP_IMG = laptopMockupImg;

type PreviewMode = 'sticker' | 'sheet' | 'bottle' | 'laptop';

export interface GeneratedArtEntry {
  uri: string;
  firebaseUrl: string | null;
  usedFallback?: boolean;
}

export interface StudioState {
  originalPhoto: string | null;
  isSampleMode: boolean;
  petType: PetType;
  selectedStyleId: string;
  generatedByStyle: Record<string, GeneratedArtEntry>;
  sizeId: StickerSizeId;
  sheets: SheetCount;
  mixSizes: boolean;
  includeDigitalPack: boolean;
  promoCode: string;
}

interface StickerStudioProps {
  studio: StudioState;
  setStudio: React.Dispatch<React.SetStateAction<StudioState>>;
  autoGenerateOnMount?: boolean;
  onConsumedAutoGenerate?: () => void;
  onProceedToCheckout: () => void;
}

export const StickerStudio: React.FC<StickerStudioProps> = ({
  studio,
  setStudio,
  autoGenerateOnMount,
  onConsumedAutoGenerate,
  onProceedToCheckout,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('sticker');
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress>({
    step: '',
    message: '',
    progress: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState(studio.promoCode || '');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [leadEmail, setLeadEmail] = useState('');
  const [isSendingLead, setIsSendingLead] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [isDownloadingPreview, setIsDownloadingPreview] = useState(false);

  const selectedStyle =
    STICKER_STYLES.find((s) => s.id === studio.selectedStyleId) || STICKER_STYLES[2];
  const currentGenerated = studio.generatedByStyle[selectedStyle.id] || null;
  const activePreviewImage = currentGenerated?.uri || selectedStyle.previewImage;
  const quote = quoteSheets(
    studio.sizeId,
    studio.sheets,
    studio.promoCode,
    studio.includeDigitalPack,
    studio.mixSizes
  );
  const hasGeneratedArtwork = Boolean(currentGenerated);

  const runGeneration = async (
    photoDataUrl: string,
    styleId: string,
    petType: PetType,
    forceRegenerate = false
  ) => {
    if (!forceRegenerate && studio.generatedByStyle[styleId]) {
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    setProgress({ step: 'starting', message: 'Preparing your pet photo...', progress: 12 });

    try {
      const result = await processImageWithProgress(
        photoDataUrl,
        styleId,
        (evt) => setProgress(evt),
        petType
      );
      setStudio((prev) => ({
        ...prev,
        generatedByStyle: {
          ...prev.generatedByStyle,
          [styleId]: {
            uri: result.uri,
            firebaseUrl: result.firebaseUrl,
            usedFallback: result.usedFallback,
          },
        },
      }));
      trackStyleGenerated(styleId, petType);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate sticker preview right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (autoGenerateOnMount && studio.originalPhoto) {
      onConsumedAutoGenerate?.();
      void runGeneration(studio.originalPhoto, studio.selectedStyleId, studio.petType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerateOnMount]);

  const handlePhotoFile = (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Please choose a photo under 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        trackPhotoUploaded(studio.petType);
        setStudio((prev) => ({
          ...prev,
          originalPhoto: dataUrl,
          isSampleMode: false,
          generatedByStyle: {},
        }));
        void runGeneration(dataUrl, studio.selectedStyleId, studio.petType, true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectStyle = (styleId: string) => {
    setStudio((prev) => ({ ...prev, selectedStyleId: styleId }));
    if (studio.originalPhoto && !studio.generatedByStyle[styleId]) {
      void runGeneration(studio.originalPhoto, styleId, studio.petType);
    }
  };

  const handlePetTypeChange = (nextType: PetType) => {
    if (nextType === studio.petType) return;
    setStudio((prev) => ({
      ...prev,
      petType: nextType,
      generatedByStyle: {},
    }));
    if (studio.originalPhoto) {
      void runGeneration(studio.originalPhoto, studio.selectedStyleId, nextType, true);
    }
  };

  const handleTrySample = () => {
    const sampleStyle = STICKER_STYLES.find((s) => s.id === studio.selectedStyleId) || STICKER_STYLES[2];
    setStudio((prev) => ({
      ...prev,
      originalPhoto: null,
      isSampleMode: true,
      generatedByStyle: {
        ...prev.generatedByStyle,
        [sampleStyle.id]: {
          uri: sampleStyle.previewImage,
          firebaseUrl: null,
          usedFallback: true,
        },
      },
    }));
  };

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) {
      setStudio((prev) => ({ ...prev, promoCode: '' }));
      setPromoFeedback(null);
      return;
    }
    if (getPromoDiscountRate(cleaned) > 0) {
      setStudio((prev) => ({ ...prev, promoCode: cleaned }));
      setPromoFeedback(`${cleaned} applied — 15% off sheets`);
    } else {
      setPromoFeedback('Code not recognized. Try SAVE15 for 15% off.');
    }
  };

  const handleUnlockPromoEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = leadEmail.trim();
    if (!cleanedEmail) return;
    setLeadError(null);
    setIsSendingLead(true);
    try {
      const res = await submitLeadForPromo({
        email: cleanedEmail,
        styleId: selectedStyle.id,
        petType: studio.petType,
        sheets: studio.sheets,
      });
      setStudio((prev) => ({ ...prev, promoCode: res.promoCode || 'SAVE15' }));
      setPromoInput(res.promoCode || 'SAVE15');
      setPromoFeedback(`${res.promoCode || 'SAVE15'} unlocked — 15% off applied`);
      setLeadEmail('');
    } catch (err) {
      setLeadError(err instanceof Error ? err.message : 'Unable to apply code right now.');
    } finally {
      setIsSendingLead(false);
    }
  };

  const handleDownloadShareCard = async () => {
    setIsDownloadingPreview(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FAFAF8';
      ctx.fillRect(0, 0, 1080, 1080);

      // Subtle print dot grid
      ctx.fillStyle = 'rgba(24,24,27,0.06)';
      for (let x = 40; x < 1080; x += 36) {
        for (let y = 40; y < 1080; y += 36) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Preview image load failed'));
        img.src = activePreviewImage;
      });

      const maxDim = 740;
      const scale = Math.min(maxDim / img.width, maxDim / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.shadowColor = 'rgba(24,24,27,0.16)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(img, (1080 - drawW) / 2, (980 - drawH) / 2, drawW, drawH);

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#18181B';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`PawPeel · ${selectedStyle.name} Vinyl Sticker Preview`, 540, 990);
      ctx.fillStyle = '#57534E';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('pawpeel.com', 540, 1030);

      const link = document.createElement('a');
      link.download = `pawpeel-${selectedStyle.id}-preview.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      // Safe silent fallback if CORS prevents canvas export
    } finally {
      setIsDownloadingPreview(false);
    }
  };

  const handleContinueCheckout = () => {
    if (!hasGeneratedArtwork && !studio.originalPhoto) {
      fileInputRef.current?.click();
      return;
    }
    trackAddToCart(quote.total, selectedStyle.id, studio.sheets);
    onProceedToCheckout();
  };

  // Relative visual scaling on mockups for 2", 3", 4"
  const bottleStickerWidth =
    studio.sizeId === 'small' ? 'w-[22%]' : studio.sizeId === 'medium' ? 'w-[30%]' : 'w-[37%]';
  const laptopStickerWidth =
    studio.sizeId === 'small' ? 'w-[17%]' : studio.sizeId === 'medium' ? 'w-[24%]' : 'w-[31%]';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      {/* Image-to-Ship Workflow Bar */}
      <div className="sticker-card rounded-2xl px-5 py-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFC83D]" style={{ backgroundColor: '#FFC83D' }}>
        <div>
          <p className="text-xs font-extrabold text-[#1F1815]/75">
            Step 1 of 2 · Image-to-Ship Studio
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1815]">
            Design & preview your custom sheet
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#1F1815]">
          <span>1. Upload & Style</span>
          <span aria-hidden="true">→</span>
          <span>2. Preview Mockup</span>
          <span aria-hidden="true">→</span>
          <span className="opacity-60">3. Express Pay & Ship</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* LEFT COLUMN: Sticky Interactive Preview Stage */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          {/* Interactive View Switcher (Segmented Control) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Sticker preview surface"
              className="inline-flex items-center p-1 bg-white border-2 border-[#1F1815] rounded-xl shadow-[3px_3px_0_0_#1F1815]"
            >
              {(
                [
                  { id: 'sticker', label: 'Die-cut' },
                  { id: 'sheet', label: 'Sheet' },
                  { id: 'bottle', label: 'Bottle' },
                  { id: 'laptop', label: 'Laptop' },
                ] as { id: PreviewMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={previewMode === tab.id}
                  onClick={() => setPreviewMode(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    previewMode === tab.id
                      ? 'bg-[#FFC83D] text-[#1F1815]'
                      : 'text-[#4A403A] hover:text-[#1F1815]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {studio.originalPhoto && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    void runGeneration(
                      studio.originalPhoto!,
                      selectedStyle.id,
                      studio.petType,
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFFBF0] rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
              )}
              <button
                type="button"
                disabled={isDownloadingPreview || isGenerating}
                onClick={() => void handleDownloadShareCard()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFFBF0] rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Save preview
              </button>
            </div>
          </div>

          {/* Primary Preview Canvas */}
          <div className="sticker-card relative aspect-square w-full rounded-3xl overflow-hidden bg-white flex items-center justify-center">
            {previewMode === 'sticker' && (
              <div className="w-full h-full studio-dot-grid flex items-center justify-center p-10 sm:p-14">
                <img
                  src={activePreviewImage}
                  alt={`${selectedStyle.name} die-cut vinyl pet sticker preview`}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain sticker-drop transition-opacity duration-200"
                />
              </div>
            )}

            {previewMode === 'sheet' && (
              <div className="w-full h-full bg-[#F3F1EC] p-6 sm:p-10 flex items-center justify-center">
                <div className="w-full max-w-[380px] aspect-[8.5/11] bg-white rounded-lg border border-stone-200 shadow-md p-4 sm:p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[10px] font-medium text-stone-400 pb-2 border-b border-stone-100">
                    <span>PawPeel Kiss-Cut Vinyl Sheet</span>
                    <span className="tabular-nums">
                      {quote.size.stickersPerSheet} × {quote.size.size}
                    </span>
                  </div>
                  <div
                    className="grid gap-2 flex-1 place-items-center py-2"
                    style={{
                      gridTemplateColumns: `repeat(${quote.size.gridCols}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: quote.size.stickersPerSheet }).map((_, idx) => (
                      <div
                        key={idx}
                        className="w-full aspect-square flex items-center justify-center p-0.5 rounded-md border border-dashed border-stone-200/80"
                      >
                        <img
                          src={activePreviewImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="text-[10px] text-stone-400 text-center pt-2 border-t border-stone-100">
                    {selectedStyle.name} · Waterproof UV-Resistant Vinyl
                  </div>
                </div>
              </div>
            )}

            {previewMode === 'bottle' && (
              <div className="relative w-full h-full bg-[#F3F1EC]">
                <img
                  src={BOTTLE_MOCKUP_IMG}
                  alt="Matte insulated water bottle preview surface"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <img
                  src={activePreviewImage}
                  alt={`${selectedStyle.name} sticker applied to water bottle`}
                  referrerPolicy="no-referrer"
                  className={`absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 object-contain sticker-applied-bottle transition-all duration-200 ${bottleStickerWidth}`}
                />
              </div>
            )}

            {previewMode === 'laptop' && (
              <div className="relative w-full h-full bg-[#F3F1EC]">
                <img
                  src={LAPTOP_MOCKUP_IMG}
                  alt="Brushed silver laptop lid preview surface"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <img
                  src={activePreviewImage}
                  alt={`${selectedStyle.name} sticker applied to laptop`}
                  referrerPolicy="no-referrer"
                  className={`absolute left-[53%] top-[52%] -translate-x-1/2 -translate-y-1/2 -rotate-3 object-contain sticker-applied-laptop transition-all duration-200 ${laptopStickerWidth}`}
                />
              </div>
            )}

            {/* Live SSE Generation Overlay */}
            {isGenerating && (
              <div className="absolute inset-0 z-20 bg-white/90 backdrop-blur-xs flex flex-col items-center justify-center p-8 text-center">
                <Loader2 className="w-8 h-8 text-[#E04F33] animate-spin mb-4" />
                <p className="font-display text-lg font-bold text-stone-900">
                  Illustrating your {studio.petType} in {selectedStyle.name}
                </p>
                <p className="text-sm text-stone-600 mt-1">
                  {progress.message || 'Crafting custom die-cut artwork...'}
                </p>
                <div className="w-full max-w-xs h-1.5 bg-stone-200 rounded-full overflow-hidden mt-5">
                  <div
                    className="h-full bg-[#E04F33] transition-all duration-300"
                    style={{ width: `${Math.max(12, progress.progress)}%` }}
                  />
                </div>
                <p className="text-xs text-stone-500 mt-2 tabular-nums">
                  {Math.round(progress.progress)}% complete
                </p>
              </div>
            )}
          </div>

          {/* Clean Unboxed Artwork Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 px-1">
            <span>
              {hasGeneratedArtwork && studio.originalPhoto
                ? `Your custom ${selectedStyle.name} artwork`
                : `Example ${selectedStyle.name} preview — upload your pet to personalize`}
            </span>
            <span className="tabular-nums">
              {quote.stickerCount} stickers · {quote.size.size} longest edge
            </span>
          </div>

          {currentGenerated?.usedFallback && studio.originalPhoto && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              Preview studio is showing a local style sample because the live illustration server
              could not be reached right now. Tap Regenerate to retry live generation.
            </p>
          )}
        </div>

        {/* RIGHT COLUMN: Contiguous Configuration & Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          {/* 1. Pet Photo & Pet Type */}
          <section className="sticker-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-lg font-bold text-[#1F1815]">1. Your pet photo</h2>
              <div
                role="group"
                aria-label="Pet type"
                className="inline-flex items-center p-1 bg-[#FFFBF0] border-2 border-[#1F1815] rounded-xl"
              >
                {(['dog', 'cat'] as PetType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handlePetTypeChange(type)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors capitalize ${
                      studio.petType === type
                        ? 'bg-[#FFC83D] text-[#1F1815]'
                        : 'text-[#4A403A] hover:text-[#1F1815]'
                    }`}
                  >
                    {type === 'dog' ? 'Dog' : 'Cat'}
                  </button>
                ))}
              </div>
            </div>

            {studio.originalPhoto ? (
              <div className="flex items-center justify-between gap-4 p-3 bg-[#FAFAF8] border border-stone-200 rounded-xl">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={studio.originalPhoto}
                    alt="Uploaded original pet photo"
                    className="w-14 h-14 rounded-lg object-cover border border-stone-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900 truncate">
                      Original photo saved
                    </p>
                    <p className="text-xs text-stone-500">
                      Switch any style below without re-uploading
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-semibold text-stone-800 bg-white border border-stone-300 hover:border-stone-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Change photo
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-stone-300 hover:border-[#E04F33] bg-[#FAFAF8] rounded-xl p-5 text-center transition-colors"
                >
                  <Upload className="w-5 h-5 text-[#E04F33] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-stone-900">
                    Upload your {studio.petType}’s photo
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Clear, well-lit face photo · JPG, PNG, WEBP up to 10 MB
                  </p>
                </button>
                {!studio.isSampleMode && (
                  <button
                    type="button"
                    onClick={handleTrySample}
                    className="text-xs font-semibold text-stone-600 hover:text-[#E04F33] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Or preview with a sample dog first
                  </button>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhotoFile(file);
                e.target.value = '';
              }}
              className="hidden"
            />

            {errorMsg && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-600">
                {errorMsg}
              </p>
            )}
          </section>

          {/* 2. Choose Illustrated Style */}
          <section className="sticker-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-lg font-bold text-[#1F1815]">
                2. Choose style
              </h2>
              <span className="text-xs font-bold text-[#EF6D55]">{selectedStyle.name} selected</span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {STICKER_STYLES.map((style) => {
                const active = studio.selectedStyleId === style.id;
                const cached = Boolean(studio.generatedByStyle[style.id]);
                return (
                  <button
                    key={style.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleSelectStyle(style.id)}
                    aria-pressed={active}
                    className={`p-2 rounded-2xl border-2 text-center transition-all flex flex-col items-center ${
                      active
                        ? 'border-[#1F1815] bg-[#FFC83D] shadow-[3px_3px_0_0_#1F1815]'
                        : 'border-[#1F1815]/20 bg-[#FFFBF0] hover:border-[#1F1815]'
                    }`}
                  >
                    <div className="w-full aspect-square p-1.5 flex items-center justify-center relative">
                      <img
                        src={studio.generatedByStyle[style.id]?.uri || style.previewImage}
                        alt={style.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                      {cached && studio.originalPhoto && (
                        <span
                          aria-label="Preview generated"
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#8BC34A] border border-[#1F1815] text-[#1F1815] flex items-center justify-center"
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#1F1815] mt-1 truncate w-full">
                      {style.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Size & Sheet Bundle Selection */}
          <section className="sticker-card rounded-3xl p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1F1815] mb-3">
                3. Sticker size
              </h2>
              <div className="grid grid-cols-3 gap-3">
                {SIZES.map((size) => {
                  const active = studio.sizeId === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStudio((prev) => ({ ...prev, sizeId: size.id }))}
                      className={`p-3 rounded-2xl border-2 text-left transition-all ${
                        active
                          ? 'border-[#1F1815] bg-[#1F1815] text-[#FFFBF0] shadow-[3px_3px_0_0_#EF6D55]'
                          : 'border-[#1F1815]/25 bg-[#FFFBF0] text-[#1F1815] hover:border-[#1F1815]'
                      }`}
                    >
                      <span className="font-display text-xl font-bold block tabular-nums">
                        {size.size}
                      </span>
                      <span
                        className={`text-xs font-semibold block mt-0.5 tabular-nums ${
                          active ? 'text-[#FFC83D]' : 'text-[#6A5D55]'
                        }`}
                      >
                        {size.stickersPerSheet} / sheet
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-medium text-[#6A5D55] mt-2">
                Best for: {quote.size.bestFor}
              </p>
            </div>

            <div className="pt-5 border-t border-stone-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-display text-lg font-bold text-[#1F1815]">
                  4. Choose sheet pack
                </h2>
                <span className="text-xs font-bold text-emerald-700">
                  Free U.S. shipping on every order
                </span>
              </div>

              <div className="space-y-2.5">
                {BUNDLES.map((bundle) => {
                  const active = studio.sheets === bundle.sheets;
                  const bundlePreview = quoteSheets(
                    studio.sizeId,
                    bundle.sheets,
                    '',
                    false,
                    Boolean(bundle.supportsMixSizes && studio.mixSizes)
                  );
                  const perSheet = (bundle.cents / 100 / bundle.sheets).toFixed(2);
                  return (
                    <button
                      key={bundle.sheets}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStudio((prev) => ({ ...prev, sheets: bundle.sheets }))}
                      className={`w-full p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-4 transition-all ${
                        active
                          ? 'border-[#1F1815] bg-[#FFC83D] shadow-[4px_4px_0_0_#1F1815]'
                          : 'border-[#1F1815]/25 bg-[#FFFBF0] hover:border-[#1F1815]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-[#1F1815]">
                            {bundle.name} — {bundle.sheets} sheet{bundle.sheets > 1 ? 's' : ''}
                          </span>
                          {bundle.callout && (
                            <span className="text-xs font-extrabold text-[#EF6D55]">
                              · {bundle.callout}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#4A403A] mt-0.5 tabular-nums">
                          {bundlePreview.packSummary} · Free U.S. shipping
                        </p>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <span className="font-display text-lg font-bold text-[#1F1815] block">
                          ${(bundle.cents / 100).toFixed(2)}
                        </span>
                        <span className="text-xs font-semibold text-[#4A403A]">
                          ${perSheet}/sheet
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mix Sizes Toggle on Multi-Sheet Packs */}
              {studio.sheets >= 2 && (
                <label className="mt-3 flex items-start gap-3 p-3.5 rounded-xl bg-[#FFFBF0] border-2 border-[#1F1815]/20 hover:border-[#1F1815] cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={studio.mixSizes}
                    onChange={(e) =>
                      setStudio((prev) => ({ ...prev, mixSizes: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#EF6D55] rounded"
                  />
                  <span className="text-xs leading-snug">
                    <strong className="text-[#1F1815] block">
                      Mix sizes at no extra cost ({quote.isMixedSizes ? quote.packSummary : 'split between 3" & 2" mini sheets'})
                    </strong>
                    <span className="text-[#6A5D55]">
                      Get big stickers for water bottles & laptops plus 20/sheet minis for phones & friends.
                    </span>
                  </span>
                </label>
              )}
            </div>

            {/* Promo Code Inline Input + Optional 15% Lead Unlock */}
            <div className="pt-5 border-t border-stone-100 space-y-3">
              {getPromoDiscountRate(studio.promoCode) === 0 && (
                <form
                  onSubmit={handleUnlockPromoEmail}
                  className="p-3.5 rounded-xl bg-[#FAFAF8] border border-stone-200 space-y-2"
                >
                  <p className="text-xs font-semibold text-stone-900">
                    Unlock 15% off this pack now
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        placeholder="Enter email for instant 15% off"
                        aria-label="Email for 15% discount"
                        className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSendingLead}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-stone-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                    >
                      {isSendingLead ? 'Applying...' : 'Get 15% off'}
                    </button>
                  </div>
                  {leadError && <p className="text-xs text-red-600">{leadError}</p>}
                </form>
              )}

              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Have a promo code?"
                    aria-label="Promo code"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 uppercase font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Apply
                </button>
              </form>
              {promoFeedback && (
                <p
                  className={`text-xs font-medium ${
                    getPromoDiscountRate(studio.promoCode) > 0
                      ? 'text-emerald-700'
                      : 'text-stone-600'
                  }`}
                >
                  {promoFeedback}
                </p>
              )}
            </div>

            {/* Order Total & Primary Checkout Button */}
            <div className="pt-5 border-t border-stone-200 space-y-2 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>{quote.packSummary}</span>
                <span className="tabular-nums font-medium text-stone-900">
                  ${quote.subtotal.toFixed(2)}
                </span>
              </div>

              {quote.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo ({studio.promoCode})</span>
                  <span className="tabular-nums font-medium">-${quote.discount.toFixed(2)}</span>
                </div>
              )}

              {quote.digitalPack > 0 && (
                <div className="flex justify-between text-stone-700">
                  <span>Digital iMessage / WhatsApp PNG Pack</span>
                  <span className="tabular-nums font-medium text-stone-900">
                    +${quote.digitalPack.toFixed(2)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-stone-600">
                <span>U.S. tracked letter shipping</span>
                <span className="tabular-nums font-bold text-emerald-700">Free</span>
              </div>

              <div className="flex justify-between items-baseline pt-3 border-t border-stone-200">
                <span className="font-display text-base font-bold text-stone-900">Total</span>
                <span className="font-display text-2xl font-extrabold text-stone-900 tabular-nums">
                  ${quote.total.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleContinueCheckout}
              className="btn-paw-primary w-full py-4 px-5 font-display text-base sm:text-lg font-bold rounded-2xl disabled:opacity-60 inline-flex items-center justify-center gap-2 min-h-[52px]"
            >
              {!hasGeneratedArtwork && !studio.originalPhoto ? (
                <>
                  <Upload className="w-4 h-4" />
                  Upload Pet Photo to Continue
                </>
              ) : (
                <>
                  Approve Artwork & Checkout · ${quote.total.toFixed(2)}
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>

            <p className="text-xs text-stone-500 text-center">
              Apple Pay, Google Pay & major cards · 14-day happiness guarantee
            </p>
          </section>
        </div>
      </div>
    </main>
  );
};
