import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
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
  type PromoOverride,
  type SheetCount,
  type StickerSizeId,
} from '../utils/catalog';
import {
  processImageWithProgress,
  submitLeadForPromo,
  validatePromoCode,
  type GenerationProgress,
} from '../services/api';
import { mergeGenerationProgress, tickSmoothProgress } from '../utils/sseParser';
import {
  getAdAttributionContext,
  trackAddToCart,
  trackPhotoUploaded,
  trackStyleGenerated,
} from '../utils/tracking';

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
  promoOverride?: PromoOverride | null;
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
  const previewStageRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const generationTokenRef = useRef(0);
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
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [promoSectionOpen, setPromoSectionOpen] = useState(() => Boolean(studio.promoCode));
  const [leadEmail, setLeadEmail] = useState('');
  const [isSendingLead, setIsSendingLead] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [isDownloadingPreview, setIsDownloadingPreview] = useState(false);

  const selectedStyle =
    STICKER_STYLES.find((s) => s.id === studio.selectedStyleId) || STICKER_STYLES[2];
  const currentGenerated = studio.generatedByStyle[selectedStyle.id] || null;
  const hasGeneratedArtwork = Boolean(currentGenerated);
  const hasCustomGenerated = Boolean(
    currentGenerated && !currentGenerated.usedFallback && studio.originalPhoto
  );
  const isAwaitingCustomSticker = Boolean(studio.originalPhoto && !hasCustomGenerated);
  const activePreviewImage = hasCustomGenerated
    ? currentGenerated!.uri
    : studio.originalPhoto
      ? studio.originalPhoto
      : currentGenerated?.uri || selectedStyle.previewImage;
  const quote = quoteSheets(
    studio.sizeId,
    studio.sheets,
    studio.promoCode,
    studio.includeDigitalPack,
    studio.mixSizes,
    studio.promoOverride || null
  );
  const hasActivePromo =
    getPromoDiscountRate(studio.promoCode) > 0 ||
    Boolean(
      studio.promoOverride &&
        studio.promoCode &&
        studio.promoOverride.code.toUpperCase() === studio.promoCode.toUpperCase()
    );
  const needsPhotoFirst = !hasGeneratedArtwork && !studio.originalPhoto;

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => tickSmoothProgress(prev));
    }, 1400);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
    generationTokenRef.current += 1;
    setIsGenerating(false);
    setProgress({ step: '', message: '', progress: 0 });
  };

  const runGeneration = async (
    photoDataUrl: string,
    styleId: string,
    petType: PetType,
    forceRegenerate = false
  ) => {
    if (!forceRegenerate && studio.generatedByStyle[styleId]) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const token = ++generationTokenRef.current;

    setErrorMsg(null);
    setIsGenerating(true);
    setProgress({ step: 'starting', message: 'Preparing your pet photo...', progress: 12 });

    try {
      const result = await processImageWithProgress(
        photoDataUrl,
        styleId,
        (evt) => {
          if (generationTokenRef.current === token) {
            setProgress((prev) => mergeGenerationProgress(prev, evt));
          }
        },
        petType,
        controller.signal
      );

      if (generationTokenRef.current !== token) {
        return;
      }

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
      if (
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError') ||
        generationTokenRef.current !== token
      ) {
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate sticker preview right now.'
      );
    } finally {
      if (generationTokenRef.current === token) {
        setIsGenerating(false);
      }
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
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          previewStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        void runGeneration(dataUrl, studio.selectedStyleId, studio.petType, true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectStyle = (styleId: string) => {
    setErrorMsg(null);
    setStudio((prev) => ({ ...prev, selectedStyleId: styleId }));
    if (studio.originalPhoto && !studio.generatedByStyle[styleId]) {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        previewStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      void runGeneration(studio.originalPhoto, styleId, studio.petType, true);
    } else if (isGenerating) {
      abortControllerRef.current?.abort();
      generationTokenRef.current += 1;
      setIsGenerating(false);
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
    const sampleStyle =
      STICKER_STYLES.find((s) => s.id === studio.selectedStyleId) || STICKER_STYLES[2];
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

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) {
      setStudio((prev) => ({ ...prev, promoCode: '', promoOverride: null }));
      setPromoFeedback(null);
      return;
    }
    if (getPromoDiscountRate(cleaned) > 0) {
      setStudio((prev) => ({ ...prev, promoCode: cleaned, promoOverride: null }));
      setPromoFeedback(`${cleaned} applied — 15% off sheets`);
      return;
    }

    setIsApplyingPromo(true);
    try {
      const result = await validatePromoCode(cleaned);
      if (result.valid && result.kind === 'fixed_total' && result.fixedTotalCents) {
        const appliedCode = result.code || cleaned;
        setStudio((prev) => ({
          ...prev,
          promoCode: appliedCode,
          promoOverride: {
            code: appliedCode,
            kind: 'fixed_total',
            fixedTotalCents: result.fixedTotalCents!,
            label: result.label,
          },
        }));
        setPromoFeedback(
          `${appliedCode} applied — ${result.label || `$${(result.fixedTotalCents / 100).toFixed(2)} checkout total`}`
        );
      } else if (result.valid && result.kind === 'percent') {
        const appliedCode = result.code || cleaned;
        setStudio((prev) => ({ ...prev, promoCode: appliedCode, promoOverride: null }));
        setPromoFeedback(`${appliedCode} applied — 15% off sheets`);
      } else {
        setPromoFeedback(result.detail || 'Code not recognized. Try SAVE15 for 15% off.');
      }
    } catch {
      setPromoFeedback('Code not recognized. Try SAVE15 for 15% off.');
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const handleUnlockPromoEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = leadEmail.trim();
    if (!cleanedEmail) return;
    setLeadError(null);
    setIsSendingLead(true);
    try {
      const adAttribution = getAdAttributionContext();
      const res = await submitLeadForPromo({
        email: cleanedEmail,
        styleId: selectedStyle.id,
        petType: studio.petType,
        sheets: studio.sheets,
        artworkUrl: currentGenerated?.firebaseUrl || null,
        ...adAttribution,
      });
      setStudio((prev) => ({ ...prev, promoCode: res.promoCode || 'SAVE15' }));
      setPromoInput(res.promoCode || 'SAVE15');
      setPromoFeedback(
        res.emailSent
          ? `${res.promoCode || 'SAVE15'} unlocked (15% off applied) — we emailed your preview too!`
          : `${res.promoCode || 'SAVE15'} unlocked — 15% off applied`
      );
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

  const needsGenerationRetry = Boolean(studio.originalPhoto) && !hasGeneratedArtwork;

  const handleContinueCheckout = () => {
    if (needsPhotoFirst) {
      fileInputRef.current?.click();
      return;
    }
    if (needsGenerationRetry && studio.originalPhoto) {
      void runGeneration(studio.originalPhoto, selectedStyle.id, studio.petType, true);
      return;
    }
    trackAddToCart(quote.total, selectedStyle.id, studio.sheets);
    onProceedToCheckout();
  };

  // Relative visual scaling for 2-inch, 3-inch, 4-inch stickers.
  // Preview tab scales proportionally too (capped by max-h-full on the img).
  const previewStickerWidth =
    studio.sizeId === 'small' ? 'w-[52%]' : studio.sizeId === 'medium' ? 'w-[68%]' : 'w-[84%]';
  const bottleStickerWidth =
    studio.sizeId === 'small' ? 'w-[22%]' : studio.sizeId === 'medium' ? 'w-[30%]' : 'w-[37%]';
  const laptopStickerWidth =
    studio.sizeId === 'small' ? 'w-[17%]' : studio.sizeId === 'medium' ? 'w-[24%]' : 'w-[31%]';

  return (
    <>
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-28 sm:py-8 lg:py-10">
        {/* Shared Hidden File Input */}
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

        {/* Compact Studio Header Banner (hides redundant mobile step label since nav already displays it) */}
        <div
          className="sticker-card rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-4 mb-3.5 sm:mb-7 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4 bg-[#FFC83D]"
          style={{ backgroundColor: '#FFC83D' }}
        >
          <div>
            <p className="hidden md:block text-xs font-extrabold text-[#1F1815]/75">
              Step 1 of 2 · Sticker Studio
            </p>
            <h1 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-[#1F1815] leading-tight">
              Design &amp; preview your sheet
            </h1>
          </div>
          <div className="hidden md:flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#1F1815]">
            <span>1. Upload &amp; Style</span>
            <span aria-hidden="true">→</span>
            <span>2. Preview Mockup</span>
            <span aria-hidden="true">→</span>
            <span className="opacity-60">3. Express Pay &amp; Ship</span>
          </div>
        </div>

        {/* Mobile First-Run Upload Prompt: If user landed directly on Studio with no photo yet, make upload 1-tap above the fold */}
        {needsPhotoFirst && (
          <div className="lg:hidden sticker-card rounded-2xl p-4 mb-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-base font-bold text-[#1F1815]">
                Upload your {studio.petType}’s photo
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
                    onClick={() => handlePetTypeChange(type)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors capitalize min-h-[34px] ${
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

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-paw-primary w-full py-3.5 px-4 rounded-xl font-display text-base font-bold inline-flex items-center justify-center gap-2 min-h-[48px]"
            >
              <Camera className="w-4 h-4" />
              Choose Photo or Take One
            </button>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6A5D55] font-medium">Free preview in 20 sec</span>
              <button
                type="button"
                onClick={handleTrySample}
                className="font-bold text-[#EF6D55] inline-flex items-center gap-1 min-h-[36px]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Try sample dog
              </button>
            </div>
            {errorMsg && (
              <p role="alert" className="text-xs font-bold text-red-600">
                {errorMsg}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-start">
          {/* LEFT COLUMN: Sticky Interactive Preview Stage */}
          <div ref={previewStageRef} className="lg:col-span-6 lg:sticky lg:top-24 space-y-3 sm:space-y-4">
            {/* Interactive View Switcher (Full-width 4-tab bar on mobile, inline on desktop) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div
                role="tablist"
                aria-label="Sticker preview surface"
                className="grid grid-cols-4 sm:inline-flex items-center p-1 bg-white border-2 border-[#1F1815] rounded-xl shadow-[3px_3px_0_0_#1F1815] w-full sm:w-auto"
              >
                {(
                  [
                    { id: 'sticker', label: 'Preview' },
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
                    className={`px-2 sm:px-3.5 py-2 sm:py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap min-h-[38px] sm:min-h-[32px] ${
                      previewMode === tab.id
                        ? 'bg-[#FFC83D] text-[#1F1815]'
                        : 'text-[#4A403A] hover:text-[#1F1815]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2">
                {hasCustomGenerated && (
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
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFFBF0] rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap min-h-[38px] sm:min-h-[34px]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                    Regenerate
                  </button>
                )}
                {!isAwaitingCustomSticker && (
                  <button
                    type="button"
                    disabled={isDownloadingPreview || isGenerating}
                    onClick={() => void handleDownloadShareCard()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFFBF0] rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap min-h-[38px] sm:min-h-[34px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save preview
                  </button>
                )}
              </div>
            </div>

            {/* Primary Preview Canvas (Compact 4:3 on mobile so styles sit right below it in view) */}
            <div
              data-testid="sticker-preview-stage"
              data-generating={isGenerating ? 'true' : 'false'}
              data-custom-generated={
                hasGeneratedArtwork && !currentGenerated?.usedFallback && Boolean(studio.originalPhoto)
                  ? 'true'
                  : 'false'
              }
              className="sticker-card relative aspect-[4/3] sm:aspect-square w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-white flex items-center justify-center"
            >
              {isAwaitingCustomSticker ? (
                <div
                  className="w-full h-full studio-dot-grid flex flex-col items-center justify-center p-5 sm:p-10 gap-3 transition-colors duration-200"
                  style={{ backgroundColor: selectedStyle.accentTint }}
                >
                  <div className="relative max-w-[78%] max-h-[78%] rounded-2xl overflow-hidden border-2 border-[#1F1815] bg-white shadow-[4px_4px_0_0_#1F1815]">
                    <img
                      data-testid="sticker-preview-image"
                      src={studio.originalPhoto!}
                      alt="Your uploaded pet photo"
                      className="block max-w-full max-h-[210px] sm:max-h-[340px] object-contain"
                    />
                  </div>
                  <p className="text-xs font-bold text-[#1F1815]/80 bg-white/90 border border-[#1F1815]/20 rounded-lg px-2.5 py-1">
                    Your photo · {selectedStyle.name} sticker pending
                  </p>
                </div>
              ) : (
                <>
                  {previewMode === 'sticker' && (
                    <div
                      className="w-full h-full studio-dot-grid flex items-center justify-center p-6 sm:p-12 transition-colors duration-200"
                      style={{ backgroundColor: selectedStyle.accentTint }}
                    >
                      <img
                        data-testid="sticker-preview-image"
                        src={activePreviewImage}
                        alt={`${selectedStyle.name} vinyl pet sticker preview`}
                        referrerPolicy="no-referrer"
                        className={`max-w-full max-h-full object-contain sticker-drop preview-sticker-scale ${previewStickerWidth}`}
                      />
                    </div>
                  )}

              {previewMode === 'sheet' && (
                <div className="w-full h-full bg-[#F3F1EC] p-3.5 sm:p-10 flex items-center justify-center">
                  <div className="h-full max-h-full aspect-[8.5/11] bg-white rounded-lg border border-stone-200 shadow-md p-3 sm:p-5 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-medium text-stone-400 pb-1.5 sm:pb-2 border-b border-stone-100">
                      <span>PawPeel Vinyl Sheet</span>
                      <span className="tabular-nums">
                        {quote.size.stickersPerSheet} × {quote.size.name} per sheet
                      </span>
                    </div>
                    <div
                      className="grid gap-1.5 sm:gap-2 flex-1 place-items-center py-1.5 sm:py-2 min-h-0"
                      style={{
                        gridTemplateColumns: `repeat(${quote.size.gridCols}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: quote.size.stickersPerSheet }).map((_, idx) => (
                        <div
                          key={idx}
                          className="w-full aspect-square flex items-center justify-center p-0.5 rounded-md border border-dashed border-stone-200/80 min-h-0"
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
                    <div className="text-[9px] sm:text-[10px] text-stone-400 text-center pt-1.5 sm:pt-2 border-t border-stone-100">
                      {selectedStyle.name} · Waterproof Vinyl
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
                  <div
                    className={`mockup-bottle-wrap absolute left-1/2 top-[56%] ${bottleStickerWidth}`}
                    aria-hidden="false"
                  >
                    <img
                      src={activePreviewImage}
                      alt={`${selectedStyle.name} sticker applied to water bottle`}
                      referrerPolicy="no-referrer"
                      className="block w-full max-h-full object-contain sticker-applied-bottle"
                    />
                    <span className="mockup-gloss mockup-gloss-bottle" aria-hidden="true" />
                  </div>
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
                  <div className={`mockup-laptop-wrap absolute left-[53%] top-[52%] ${laptopStickerWidth}`}>
                    <img
                      src={activePreviewImage}
                      alt={`${selectedStyle.name} sticker applied to laptop`}
                      referrerPolicy="no-referrer"
                      className="block w-full max-h-full object-contain sticker-applied-laptop"
                    />
                    <span className="mockup-gloss mockup-gloss-laptop" aria-hidden="true" />
                  </div>
                </div>
              )}
                </>
              )}

              {/* Live SSE Generation Overlay */}
              {isGenerating && (
                <div className="absolute inset-0 z-20 bg-white/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 sm:p-8 text-center">
                  <Loader2 className="w-8 h-8 text-[#E04F33] animate-spin mb-3 sm:mb-4" />
                  <p className="font-display text-base sm:text-lg font-bold text-stone-900">
                    Illustrating your {studio.petType} in {selectedStyle.name}
                  </p>
                  <p className="text-xs sm:text-sm text-stone-600 mt-1">
                    {progress.message || 'Crafting custom sticker artwork...'}
                  </p>
                  <div className="w-full max-w-xs h-2 bg-stone-200 rounded-full overflow-hidden mt-4">
                    <div
                      className="h-full bg-[#E04F33] transition-all duration-300"
                      style={{ width: `${Math.max(12, progress.progress)}%` }}
                    />
                  </div>
                  <p className="text-xs text-stone-500 mt-2 tabular-nums font-medium">
                    {Math.round(progress.progress)}% complete
                  </p>
                  <button
                    type="button"
                    onClick={handleCancelGeneration}
                    className="mt-4 px-3.5 py-1.5 text-xs font-bold text-[#1F1815] bg-white hover:bg-[#FFFBF0] border-2 border-[#1F1815]/30 hover:border-[#1F1815] rounded-xl transition-colors min-h-[34px]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Clean Unboxed Artwork Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-stone-500 px-1">
              <span>
                {hasCustomGenerated
                  ? `Your custom ${selectedStyle.name} artwork`
                  : isAwaitingCustomSticker
                    ? `Your uploaded photo · ${selectedStyle.name} not generated yet`
                    : `Example ${selectedStyle.name} preview`}
              </span>
              <span className="tabular-nums font-medium text-stone-600">
                {quote.stickerCount} stickers · {quote.size.name}
              </span>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-medium text-red-900 bg-red-50 border-2 border-red-300 rounded-xl px-3.5 py-3"
              >
                <p className="leading-snug">{errorMsg}</p>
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
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#EF6D55] hover:bg-[#DC5840] border-2 border-[#1F1815] rounded-lg whitespace-nowrap shrink-0 min-h-[34px]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Try again
                  </button>
                )}
              </div>
            )}
            {hasCustomGenerated && !hasActivePromo && !isGenerating && (
              <form
                onSubmit={handleUnlockPromoEmail}
                className="sticker-card rounded-2xl p-3.5 sm:p-4 bg-[#FFFBF0] space-y-2.5 animate-fade-up"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-[#1F1815] inline-flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-[#EF6D55] shrink-0" />
                    Email this preview &amp; unlock 15% off
                  </p>
                  <span className="text-[11px] font-extrabold text-emerald-700 whitespace-nowrap">
                    Code SAVE15
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Email address to receive sticker preview and 15% off code"
                    className="flex-1 px-3.5 py-2 text-base sm:text-xs bg-white border-2 border-[#1F1815]/25 focus:border-[#1F1815] rounded-xl focus:outline-none min-h-[42px]"
                  />
                  <button
                    type="submit"
                    disabled={isSendingLead}
                    className="px-4 py-2 text-xs font-bold text-[#1F1815] bg-[#FFC83D] hover:bg-[#f5bc28] border-2 border-[#1F1815] rounded-xl transition-colors whitespace-nowrap disabled:opacity-60 min-h-[42px]"
                  >
                    {isSendingLead ? 'Sending...' : 'Send & Apply 15% Off'}
                  </button>
                </div>
                {leadError && <p className="text-xs font-medium text-red-600">{leadError}</p>}
              </form>
            )}
          </div>

          {/* RIGHT COLUMN: Contiguous Configuration & Purchase Module */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-6">
            {/* 2. Choose Illustrated Style (Placed right beneath Preview on mobile via order for instant visual comparison!) */}
            <section className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1F1815]">
                  Choose style
                </h2>
                <span className="text-xs font-bold text-[#EF6D55]">
                  {selectedStyle.name}
                  <span className="sm:hidden"> · swipe all 7</span>
                  <span className="hidden sm:inline"> · 7 styles</span>
                </span>
              </div>

              {/* Horizontal thumb-swipe carousel on mobile; 4-column grid on sm+ */}
              <div className="relative">
                <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pr-6 pb-1.5 no-scrollbar sm:grid sm:grid-cols-4 sm:overflow-visible sm:pr-0 sm:pb-0">
                  {STICKER_STYLES.map((style) => {
                    const active = studio.selectedStyleId === style.id;
                    const cached = Boolean(studio.generatedByStyle[style.id]);
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => handleSelectStyle(style.id)}
                        aria-pressed={active}
                        className={`snap-start w-[82px] shrink-0 sm:w-auto p-2 rounded-2xl border-2 text-center transition-all flex flex-col items-center ${
                          active
                            ? 'border-[#1F1815] bg-[#FFC83D] shadow-[2px_2px_0_0_#1F1815]'
                            : 'border-[#1F1815]/15 bg-[#FFFBF0] hover:border-[#1F1815]/60'
                        }`}
                      >
                        <div className="w-full aspect-square p-1 flex items-center justify-center relative">
                          <img
                            src={studio.generatedByStyle[style.id]?.uri || style.previewImage}
                            alt={style.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain sticker-drop-sm"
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
                        <span className="text-[11px] sm:text-xs font-bold text-[#1F1815] mt-1 leading-tight line-clamp-1 w-full">
                          {style.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white to-transparent sm:hidden"
                />
              </div>
            </section>

            {/* 1. Pet Photo & Pet Type (Always shown on desktop; shown compactly on mobile when photo uploaded or in sample mode) */}
            <section
              className={`sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 ${
                needsPhotoFirst ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-3.5 sm:mb-4">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1F1815]">
                  Your pet photo
                </h2>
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
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors capitalize min-h-[34px] sm:min-h-[30px] ${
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
                <div className="flex items-center justify-between gap-3 p-3 bg-[#FFFBF0] border-2 border-[#1F1815]/15 rounded-2xl">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={studio.originalPhoto}
                      alt="Uploaded original pet photo"
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border-2 border-[#1F1815]/20 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1F1815] truncate">
                        Original photo saved
                      </p>
                      <p className="text-xs text-[#6A5D55]">
                        Switch any style without re-uploading
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFC83D] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-[#1F1815]/30 hover:border-[#EF6D55] bg-[#FFFBF0] rounded-2xl p-4 sm:p-5 text-center transition-colors min-h-[96px]"
                  >
                    <Upload className="w-5 h-5 text-[#EF6D55] mx-auto mb-1.5" />
                    <p className="text-sm font-bold text-[#1F1815]">
                      Upload your {studio.petType}’s photo
                    </p>
                    <p className="text-xs text-[#6A5D55] mt-0.5">
                      Clear, well-lit face photo · JPG, PNG, WEBP up to 10 MB
                    </p>
                  </button>
                  {!studio.isSampleMode && (
                    <button
                      type="button"
                      onClick={handleTrySample}
                      className="text-xs font-semibold text-stone-600 hover:text-[#E04F33] inline-flex items-center gap-1.5 transition-colors min-h-[36px]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Or preview with a sample dog first
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* 3. Size & Sheet Bundle Selection */}
            <section className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5 sm:space-y-6">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1F1815] mb-2.5 sm:mb-3">
                  Sticker size
                </h2>
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {SIZES.map((size) => {
                    const active = studio.sizeId === size.id;
                    return (
                      <button
                        key={size.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStudio((prev) => ({ ...prev, sizeId: size.id }))}
                        className={`p-3 rounded-2xl border-2 text-left transition-all min-h-[68px] ${
                          active
                            ? 'border-[#1F1815] bg-[#1F1815] text-[#FFFBF0] shadow-[3px_3px_0_0_#EF6D55]'
                            : 'border-[#1F1815]/25 bg-[#FFFBF0] text-[#1F1815] hover:border-[#1F1815]'
                        }`}
                      >
                        <span className="font-display text-lg sm:text-xl font-bold block tabular-nums">
                          {size.name}
                        </span>
                        <span
                          className={`text-[11px] sm:text-xs font-semibold block mt-0.5 tabular-nums ${
                            active ? 'text-[#FFC83D]' : 'text-[#6A5D55]'
                          }`}
                        >
                          {size.stickersPerSheet} stickers per sheet
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs font-medium text-[#6A5D55] mt-2">
                  Best for: {quote.size.bestFor}
                </p>
              </div>

              <div className="pt-4 sm:pt-5 border-t border-stone-200">
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5 sm:mb-3">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1F1815]">
                    Choose sheet pack
                  </h2>
                  <span className="text-xs font-bold text-emerald-700">
                    Free U.S. shipping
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
                        className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all min-h-[68px] ${
                          active
                            ? 'border-[#1F1815] bg-[#FFC83D] shadow-[2px_2px_0_0_#1F1815]'
                            : 'border-[#1F1815]/20 bg-[#FFFBF0] hover:border-[#1F1815]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-display text-sm sm:text-base font-bold text-[#1F1815]">
                              {bundle.name} — {bundle.sheets} sheet{bundle.sheets > 1 ? 's' : ''}
                            </span>
                            {bundle.callout && (
                              <span className="text-[11px] sm:text-xs font-extrabold text-[#EF6D55]">
                                · {bundle.callout}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#4A403A] mt-0.5 tabular-nums">
                            {bundlePreview.packSummary}
                          </p>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <span className="font-display text-base sm:text-lg font-bold text-[#1F1815] block">
                            ${(bundle.cents / 100).toFixed(2)}
                          </span>
                          <span className="text-[11px] sm:text-xs font-semibold text-[#4A403A]">
                            ${perSheet} per sheet
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Mix Sizes Toggle on Multi-Sheet Packs */}
                {studio.sheets >= 2 && (
                  <label className="mt-3 flex items-start gap-3 p-3.5 rounded-xl bg-[#FFFBF0] border-2 border-[#1F1815]/20 hover:border-[#1F1815] cursor-pointer transition-colors min-h-[56px]">
                    <input
                      type="checkbox"
                      checked={studio.mixSizes}
                      onChange={(e) =>
                        setStudio((prev) => ({ ...prev, mixSizes: e.target.checked }))
                      }
                      className="mt-0.5 h-5 w-5 accent-[#EF6D55] rounded shrink-0"
                    />
                    <span className="text-xs leading-snug">
                      <strong className="text-[#1F1815] block">
                        Mix sizes at no extra cost ·{' '}
                        {quote.isMixedSizes
                          ? quote.packSummary
                          : '1 sheet of 3-inch + 1 sheet of 2-inch'}
                      </strong>
                      <span className="text-[#6A5D55]">
                        Big stickers for bottles &amp; laptops plus 20-per-sheet minis for phones &amp; friends.
                      </span>
                    </span>
                  </label>
                )}
              </div>

              {/* Collapsible Promo / 15% Off Drawer — keeps mobile path fast & uncluttered */}
              <div className="pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setPromoSectionOpen((prev) => !prev)}
                  aria-expanded={promoSectionOpen}
                  className="w-full flex items-center justify-between gap-2 py-2 text-left min-h-[44px]"
                >
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1F1815]">
                    <Tag className="w-4 h-4 text-[#EF6D55]" />
                    {hasActivePromo
                      ? `Promo ${studio.promoCode} applied (-$${quote.discount.toFixed(2)})`
                      : 'Have a promo code or want 15% off?'}
                  </span>
                  {promoSectionOpen ? (
                    <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
                  )}
                </button>

                {promoSectionOpen && (
                  <div className="mt-2.5 space-y-3 animate-fade-up">
                    {!hasActivePromo && (
                      <form
                        onSubmit={handleUnlockPromoEmail}
                        className="p-3.5 rounded-xl bg-[#FAFAF8] border border-stone-200 space-y-2.5"
                      >
                        <p className="text-xs font-semibold text-stone-900">
                          Unlock 15% off this pack now
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="email"
                              inputMode="email"
                              autoCapitalize="none"
                              autoCorrect="off"
                              required
                              value={leadEmail}
                              onChange={(e) => setLeadEmail(e.target.value)}
                              placeholder="Enter email for instant 15% off"
                              aria-label="Email for 15% discount"
                              className="w-full pl-9 pr-3 py-2.5 text-base sm:text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 min-h-[44px]"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={isSendingLead}
                            className="px-4 py-2.5 text-xs font-bold text-white bg-[#18181B] hover:bg-stone-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap min-h-[44px]"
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
                          autoCapitalize="characters"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value)}
                          placeholder="Promo code (e.g. SAVE15)"
                          aria-label="Promo code"
                          className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 uppercase font-mono min-h-[44px]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isApplyingPromo}
                        className="px-4 py-2.5 text-xs font-bold text-stone-800 bg-stone-100 hover:bg-stone-200 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap min-h-[44px]"
                      >
                        {isApplyingPromo ? 'Checking...' : 'Apply'}
                      </button>
                    </form>
                    {promoFeedback && (
                      <p
                        className={`text-xs font-medium ${
                          hasActivePromo ? 'text-emerald-700' : 'text-stone-600'
                        }`}
                      >
                        {promoFeedback}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Order Total & Primary Checkout Button */}
              <div className="pt-4 border-t border-stone-200 space-y-2 text-sm">
                <div className="flex justify-between gap-2 text-stone-600">
                  <span className="truncate">{quote.packSummary}</span>
                  <span className="tabular-nums font-medium text-stone-900 shrink-0">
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
                className="btn-paw-primary w-full py-4 px-5 font-display text-base sm:text-lg font-bold rounded-2xl disabled:opacity-60 inline-flex items-center justify-center gap-2 min-h-[54px]"
              >
                {needsPhotoFirst ? (
                  <>
                    <Upload className="w-4 h-4" />
                    Upload Pet Photo to Continue
                  </>
                ) : needsGenerationRetry ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Generate {selectedStyle.name} Preview
                  </>
                ) : (
                  <>
                    Approve Artwork &amp; Checkout · ${quote.total.toFixed(2)}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <p className="text-xs text-stone-500 text-center">
                Apple Pay, Google Pay &amp; major cards · 14-day happiness guarantee
              </p>
            </section>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Thumb-Zone Checkout Bar (~68px, strictly under 15% mobile sticky cap since Header is non-sticky on Studio) */}
      <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#FFFBF0]/95 backdrop-blur-md border-t-2 border-[#1F1815] px-3.5 pt-2.5 pb-safe shadow-[0_-6px_20px_rgba(31,24,21,0.12)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl border-2 border-[#1F1815] shrink-0 flex items-center justify-center overflow-hidden ${
                isAwaitingCustomSticker ? 'p-0' : 'p-1'
              }`}
              style={{ backgroundColor: selectedStyle.accentTint }}
            >
              <img
                src={activePreviewImage}
                alt=""
                referrerPolicy="no-referrer"
                className={
                  isAwaitingCustomSticker
                    ? 'w-full h-full object-cover'
                    : 'w-full h-full object-contain sticker-drop-sm'
                }
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] tabular-nums leading-tight">
                ${quote.total.toFixed(2)}{' '}
                <span className="text-[11px] font-sans font-bold text-emerald-700">· Free ship</span>
              </p>
              <p className="text-[11px] font-semibold text-[#4A403A] truncate">
                {selectedStyle.name} · {studio.sheets} sheet{studio.sheets > 1 ? 's' : ''} ({quote.stickerCount} stickers)
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleContinueCheckout}
            className="btn-paw-primary px-4 py-2.5 rounded-xl font-display text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[46px] disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : needsPhotoFirst ? (
              <>
                <Camera className="w-4 h-4" />
                Upload Photo
              </>
            ) : needsGenerationRetry ? (
              <>
                <RefreshCw className="w-4 h-4" />
                Generate
              </>
            ) : (
              <>
                Checkout
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
};
