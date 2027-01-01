import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Confetti from 'react-confetti';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import type { StripeExpressCheckoutElementConfirmEvent } from '@stripe/stripe-js';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import {
  BUNDLES,
  SIZES,
  STICKER_STYLES,
  getPromoDiscountRate,
  quoteSheets,
  type SheetCount,
  type StickerSizeId,
} from '../utils/catalog';
import {
  confirmOrderWithBackend,
  createPaymentIntent,
  fetchPaymentConfig,
  submitPreviewOrder,
  validatePromoCode,
  type OrderResult,
  type ShippingDetails,
} from '../services/api';
import {
  createCheckoutEventId,
  getAdAttributionContext,
  getTrackingData,
  trackInitiateCheckout,
  trackPurchase,
} from '../utils/tracking';
import type { StudioState } from './StickerStudio';

let cachedStripePromise: Promise<Stripe | null> | null = null;

interface CheckoutFlowProps {
  studio: StudioState;
  setStudio: React.Dispatch<React.SetStateAction<StudioState>>;
  onBackToStudio: () => void;
  onStartNewOrder: () => void;
}

interface CheckoutFormInnerProps {
  studio: StudioState;
  setStudio: React.Dispatch<React.SetStateAction<StudioState>>;
  onBackToStudio: () => void;
  onStartNewOrder: () => void;
  paymentMode: 'stripe' | 'preview';
  stripe: Stripe | null;
  elements: ReturnType<typeof useElements>;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[46px] transition-colors';

const CheckoutFormInner: React.FC<CheckoutFormInnerProps> = ({
  studio,
  setStudio,
  onBackToStudio,
  onStartNewOrder,
  paymentMode,
  stripe,
  elements,
}) => {
  const errorAlertRef = useRef<HTMLDivElement>(null);

  const selectedStyle =
    STICKER_STYLES.find((s) => s.id === studio.selectedStyleId) || STICKER_STYLES[2];
  const generatedEntry = studio.generatedByStyle[selectedStyle.id];
  const artworkPreview =
    generatedEntry?.uri || studio.originalPhoto || selectedStyle.previewImage;
  const firebaseUrl = generatedEntry?.firebaseUrl || null;
  const quote = quoteSheets(
    studio.sizeId,
    studio.sheets,
    studio.promoCode,
    studio.includeDigitalPack,
    studio.mixSizes,
    studio.promoOverride || null
  );

  const [shipping, setShipping] = useState<ShippingDetails>({
    fullName: '',
    email: '',
    address: '',
    address2: '',
    city: '',
    state: '',
    zip: '',
    country: 'US',
  });

  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [promoInput, setPromoInput] = useState(studio.promoCode || '');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoSuccess, setPromoSuccess] = useState<string | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [expressReady, setExpressReady] = useState(false);
  const [orderComplete, setOrderComplete] = useState<
    (OrderResult & { digitalPack?: boolean }) | null
  >(null);
  const [copiedOrderNum, setCopiedOrderNum] = useState(false);
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  useEffect(() => {
    const onResize = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // One checkout-session event ID shared by browser + server InitiateCheckout
  // so Meta/TikTok can deduplicate. Browser event fires exactly once on open.
  const checkoutEventIdRef = useRef(createCheckoutEventId());
  const initiateCheckoutFiredRef = useRef(false);

  useEffect(() => {
    if (initiateCheckoutFiredRef.current) return;
    initiateCheckoutFiredRef.current = true;
    trackInitiateCheckout(quote.total, shipping, checkoutEventIdRef.current);
    // Fire once when checkout opens; total changes must not re-fire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (elements) {
      elements.update({ amount: quote.totalCents });
    }
  }, [elements, quote.totalCents]);

  useEffect(() => {
    if (paymentError) {
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [paymentError]);

  const isFormValid =
    shipping.fullName.trim() !== '' &&
    shipping.email.trim() !== '' &&
    shipping.address.trim() !== '' &&
    shipping.city.trim() !== '' &&
    shipping.state.trim() !== '' &&
    shipping.zip.trim() !== '';

  const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setShipping((prev) => ({
      ...prev,
      [name]: name === 'state' ? value.toUpperCase() : value,
    }));
  };

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) {
      setStudio((prev) => ({ ...prev, promoCode: '', promoOverride: null }));
      setPromoError(null);
      setPromoSuccess(null);
      return;
    }
    if (getPromoDiscountRate(cleaned) > 0) {
      setStudio((prev) => ({ ...prev, promoCode: cleaned, promoOverride: null }));
      setPromoError(null);
      setPromoSuccess(`${cleaned} applied — 15% off sheets`);
      return;
    }

    setIsApplyingPromo(true);
    setPromoError(null);
    setPromoSuccess(null);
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
        setPromoSuccess(
          `${appliedCode} applied — ${result.label || `$${(result.fixedTotalCents / 100).toFixed(2)} checkout total`}`
        );
      } else if (result.valid && result.kind === 'percent') {
        const appliedCode = result.code || cleaned;
        setStudio((prev) => ({ ...prev, promoCode: appliedCode, promoOverride: null }));
        setPromoSuccess(`${appliedCode} applied — 15% off sheets`);
      } else {
        setPromoError(result.detail || 'Invalid promo code. Try SAVE15 for 15% off.');
      }
    } catch {
      setPromoError('Invalid promo code. Try SAVE15 for 15% off.');
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const executeOrderPayment = async (activeShipping: ShippingDetails) => {
    if (!stripe || !elements) return;

    setPaymentError(null);
    setIsProcessing(true);

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setPaymentError(submitError.message || 'Please check your payment details.');
        setIsProcessing(false);
        return;
      }

      const items = quote.items;
      const trackingData = getTrackingData();
      const adAttribution = getAdAttributionContext();

      const intentData = await createPaymentIntent({
        total: quote.total,
        styleId: selectedStyle.id,
        shipping: activeShipping,
        items,
        imageUrl: firebaseUrl,
        promoCode: studio.promoCode,
        digitalPack: studio.includeDigitalPack,
        referralSource: trackingData.referralSource || null,
        utmData: trackingData.utmData || null,
        checkoutEventId: checkoutEventIdRef.current,
        ...adAttribution,
      });

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret: intentData.clientSecret,
        confirmParams: { return_url: window.location.href },
        redirect: 'if_required',
      });

      if (confirmError) {
        throw new Error(confirmError.message || 'Payment declined.');
      }

      if (paymentIntent?.status !== 'succeeded') {
        throw new Error(
          'Payment is still processing. Please check your confirmation email before trying again.'
        );
      }

      const result = await confirmOrderWithBackend({
        orderId: intentData.orderId,
        paymentIntentId: intentData.paymentIntentId,
        items,
        shipping: activeShipping,
        total: quote.total,
        imageUrl: firebaseUrl,
        promoCode: studio.promoCode,
        digitalPack: studio.includeDigitalPack,
      });

      trackPurchase(intentData.orderId, quote.total, studio.sheets, activeShipping);
      setOrderComplete(result);
    } catch (err) {
      setPaymentError(
        err instanceof Error
          ? err.message
          : 'Unable to complete checkout. Please contact support before retrying.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExpressConfirm = async (event: StripeExpressCheckoutElementConfirmEvent) => {
    const billing = event.billingDetails;
    const shipAddr = event.shippingAddress;
    const resolvedShipping: ShippingDetails = {
      fullName: shipAddr?.name || billing?.name || shipping.fullName || 'Express Customer',
      email: billing?.email || shipping.email || '',
      address: shipAddr?.address?.line1 || billing?.address?.line1 || shipping.address || '',
      address2: shipAddr?.address?.line2 || billing?.address?.line2 || shipping.address2 || '',
      city: shipAddr?.address?.city || billing?.address?.city || shipping.city || '',
      state: shipAddr?.address?.state || billing?.address?.state || shipping.state || '',
      zip: shipAddr?.address?.postal_code || billing?.address?.postal_code || shipping.zip || '',
      country: shipAddr?.address?.country || billing?.address?.country || 'US',
    };
    setShipping(resolvedShipping);
    await executeOrderPayment(resolvedShipping);
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) {
      setPaymentError('Please complete all required shipping fields before paying.');
      return;
    }
    if (paymentMode === 'preview') {
      setPaymentError(null);
      setIsProcessing(true);
      try {
        const result = await submitPreviewOrder({
          styleId: selectedStyle.id,
          shipping,
          items: quote.items,
          promoCode: studio.promoCode,
          digitalPack: studio.includeDigitalPack,
          total: quote.total,
        });
        setOrderComplete(result);
      } catch (err) {
        setPaymentError(
          err instanceof Error ? err.message : 'Unable to place preview test order.'
        );
      } finally {
        setIsProcessing(false);
      }
      return;
    }
    await executeOrderPayment(shipping);
  };

  // Shared Order Summary & Quick Adjuster body used in both mobile collapsible top card and desktop sticky sidebar
  const renderOrderSummaryDetails = () => (
    <div className="space-y-4 sm:space-y-5">
      {/* Quick Size & Sheet Upgrade Controls */}
      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold text-stone-700 mb-2">Sticker size</p>
          <div className="grid grid-cols-3 gap-2">
            {SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  setStudio((prev) => ({ ...prev, sizeId: s.id as StickerSizeId }))
                }
                className={`py-2.5 px-2 rounded-xl border-2 text-xs font-bold transition-colors tabular-nums min-h-[42px] ${
                  studio.sizeId === s.id
                    ? 'border-[#1F1815] bg-[#1F1815] text-white'
                    : 'border-stone-200 bg-[#FAFAF8] text-stone-700 hover:border-stone-400'
                }`}
              >
                {s.name} ({s.stickersPerSheet} per sheet)
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-stone-700 mb-2">Sheet pack</p>
          <div className="grid grid-cols-3 gap-2">
            {BUNDLES.map((b) => (
              <button
                key={b.sheets}
                type="button"
                onClick={() =>
                  setStudio((prev) => ({ ...prev, sheets: b.sheets as SheetCount }))
                }
                className={`py-2.5 px-2 rounded-xl border-2 text-xs font-bold transition-colors tabular-nums min-h-[42px] ${
                  studio.sheets === b.sheets
                    ? 'border-[#1F1815] bg-[#FFC83D] text-[#1F1815]'
                    : 'border-stone-200 bg-[#FAFAF8] text-stone-700 hover:border-stone-400'
                }`}
              >
                {b.sheets} sh · ${(b.cents / 100).toFixed(2)}
              </button>
            ))}
          </div>
        </div>

        {studio.sheets >= 2 && (
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FFFBF0] border border-stone-200 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={studio.mixSizes}
              onChange={(e) =>
                setStudio((prev) => ({ ...prev, mixSizes: e.target.checked }))
              }
              className="h-4 w-4 accent-[#EF6D55] rounded shrink-0"
            />
            <span className="text-xs font-semibold text-[#1F1815]">
              Mix 3&quot; &amp; 2&quot; mini sizes (free)
            </span>
          </label>
        )}
      </div>

      {/* Promo Input */}
      <form onSubmit={handleApplyPromo} className="pt-3.5 border-t border-stone-100">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Tag className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoCapitalize="characters"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Promo code"
              aria-label="Promo code"
              className="w-full pl-9 pr-3 py-2 text-base sm:text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] uppercase font-mono min-h-[44px]"
            />
          </div>
          <button
            type="submit"
            disabled={isApplyingPromo}
            className="px-4 py-2 text-xs font-bold text-stone-800 bg-stone-100 hover:bg-stone-200 disabled:opacity-60 rounded-xl transition-colors min-h-[44px] whitespace-nowrap"
          >
            {isApplyingPromo ? 'Checking...' : 'Apply'}
          </button>
        </div>
        {promoSuccess && <p className="text-xs font-medium text-emerald-700 mt-1.5">{promoSuccess}</p>}
        {promoError && <p className="text-xs text-red-600 mt-1.5">{promoError}</p>}
      </form>

      {/* Price Breakdown */}
      <div className="pt-3.5 border-t border-stone-200 space-y-2 text-sm">
        <div className="flex justify-between gap-2 text-stone-600">
          <span>
            {quote.bundle.name} ({studio.sheets} sheet{studio.sheets > 1 ? 's' : ''})
          </span>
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
            <span>Digital Sticker PNG Pack</span>
            <span className="tabular-nums font-medium text-stone-900">
              +${quote.digitalPack.toFixed(2)}
            </span>
          </div>
        )}

        <div className="flex justify-between text-stone-600">
          <span>U.S. standard letter shipping</span>
          <span className="tabular-nums font-bold text-emerald-700">Free</span>
        </div>

        <div className="flex justify-between items-baseline pt-3 border-t border-stone-200">
          <span className="font-display text-base font-bold text-stone-900">Total</span>
          <span className="font-display text-2xl font-extrabold text-stone-900 tabular-nums">
            ${quote.total.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="pt-3.5 border-t border-stone-100 space-y-2 text-xs text-stone-600">
        <p className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-stone-400 shrink-0" />
          Printed in 1–3 business days · 5–7 day tracked U.S. delivery
        </p>
        <p className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-stone-400 shrink-0" />
          14-day happiness guarantee · Waterproof 3-mil vinyl
        </p>
      </div>
    </div>
  );

  if (orderComplete) {
    return (
      <div className="max-w-2xl mx-auto px-3.5 sm:px-4 py-8 sm:py-14 text-center animate-fade-up">
        {createPortal(
          <Confetti
            width={viewport.width}
            height={viewport.height}
            recycle={false}
            numberOfPieces={240}
            gravity={0.18}
            style={{ position: 'fixed', top: 0, left: 0, zIndex: 100, pointerEvents: 'none' }}
          />,
          document.body
        )}

        <div className="sticker-card rounded-2xl sm:rounded-3xl p-5 sm:p-10 space-y-5 sm:space-y-6">
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">
              {orderComplete.status === 'preview'
                ? 'Preview test order recorded (no card charged)'
                : 'Order confirmed'}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-stone-900">
              {orderComplete.status === 'preview'
                ? 'Preview checkout complete!'
                : 'Your stickers are headed to print.'}
            </h1>
            <p className="text-sm text-stone-600 mt-2">
              {orderComplete.status === 'preview'
                ? `Nice work, ${orderComplete.shipping.fullName.split(' ')[0]}! Add your Stripe keys in Settings > Secrets whenever you are ready to accept live card, Apple Pay, and Google Pay orders.`
                : (
                  <>
                    Thank you, {orderComplete.shipping.fullName.split(' ')[0]}. Confirmation and
                    tracking updates will be sent to{' '}
                    <span className="font-medium text-stone-900 break-all">
                      {orderComplete.shipping.email}
                    </span>
                    .
                  </>
                )}
            </p>
          </div>

          <div className="bg-[#FAFAF8] border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3">
            <p className="text-xs text-stone-500">Order number — screenshot or copy for support</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <span className="font-mono text-lg sm:text-xl font-semibold text-stone-900">
                {orderComplete.orderId}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(orderComplete.orderId);
                  setCopiedOrderNum(true);
                  setTimeout(() => setCopiedOrderNum(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-stone-300 hover:border-stone-500 rounded-xl text-stone-800 transition-colors min-h-[40px]"
              >
                {copiedOrderNum ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="text-left border-t border-stone-200 pt-4 sm:pt-5 space-y-2.5 text-sm">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 text-stone-600">
              <span>Style &amp; pack</span>
              <span className="font-medium text-stone-900">
                {selectedStyle.name} · {quote.packSummary}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-stone-600">
              <span>Estimated arrival</span>
              <span className="font-medium text-stone-900 text-right">
                {orderComplete.estimatedDelivery}
              </span>
            </div>
            <div className="flex justify-between text-stone-900 font-bold pt-2 border-t border-stone-100">
              <span>Total paid</span>
              <span className="tabular-nums">${orderComplete.total.toFixed(2)}</span>
            </div>
          </div>

          {orderComplete.digitalPack && (
            <div className="bg-[#FFC83D]/25 border-2 border-[#1F1815] rounded-2xl p-4 space-y-2.5">
              <p className="font-display text-sm font-bold text-[#1F1815]">
                Your Digital Sticker Pack is ready!
              </p>
              <a
                href={artworkPreview}
                download={`pawpeel-${selectedStyle.id}-digital-sticker.png`}
                className="btn-paw-primary inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold rounded-xl w-full min-h-[46px]"
              >
                <Download className="w-4 h-4" />
                Download Transparent PNG (iMessage &amp; WhatsApp)
              </a>
            </div>
          )}

          <button
            type="button"
            onClick={onStartNewOrder}
            className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#18181B] hover:bg-stone-800 rounded-xl transition-colors min-h-[48px]"
          >
            Make another pet sticker
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-12 sm:py-8 lg:py-10">
      {/* Compact Step 2 Header */}
      <div
        className="sticker-card rounded-2xl px-4 py-3 sm:px-5 sm:py-4 mb-4 sm:mb-8 flex items-center justify-between gap-3 bg-[#FFC83D]"
        style={{ backgroundColor: '#FFC83D' }}
      >
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-extrabold text-[#1F1815]/75">
            Step 2 of 2 · Express Checkout
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[#1F1815] truncate">
            Complete your order
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToStudio}
          className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-bold text-[#1F1815] bg-white border-2 border-[#1F1815] hover:bg-[#FFFBF0] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Edit design
        </button>
      </div>

      {/* Mobile Collapsible Top Order Summary & Quick Editor (Shoppers verify artwork & edit pack/promo BEFORE Apple Pay!) */}
      <div className="lg:hidden sticker-card rounded-2xl mb-4 overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((prev) => !prev)}
          aria-expanded={mobileSummaryOpen}
          className="w-full p-3.5 flex items-center justify-between gap-3 text-left bg-white min-h-[68px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-xl border-2 border-[#1F1815] p-1 shrink-0 flex items-center justify-center"
              style={{ backgroundColor: selectedStyle.accentTint }}
            >
              <img
                src={artworkPreview}
                alt={`${selectedStyle.name} approved sticker artwork`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain sticker-drop-sm"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] truncate">
                {selectedStyle.name} · {studio.sheets} sh ({quote.stickerCount})
              </p>
              <p className="text-xs font-semibold text-[#EF6D55] inline-flex items-center gap-1">
                {mobileSummaryOpen ? 'Hide summary' : 'Edit pack or promo'}
                {mobileSummaryOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0 tabular-nums">
            <p className="font-display text-lg font-extrabold text-[#1F1815] leading-tight">
              ${quote.total.toFixed(2)}
            </p>
            <p className="text-[11px] font-bold text-emerald-700">Free ship</p>
          </div>
        </button>

        {mobileSummaryOpen && (
          <div className="px-4 pb-4 pt-3 border-t border-stone-200 bg-white animate-fade-up">
            {renderOrderSummaryDetails()}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-start">
        {/* LEFT COLUMN: Express Checkout + Shipping + Stripe Card */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          {/* 1-Tap Wallet Express Checkout (Apple Pay / Google Pay / Link) when Stripe is connected */}
          {paymentMode === 'stripe' && (
            <>
              <section className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-bold text-stone-900">
                    Express checkout
                  </h2>
                  <span className="text-xs font-semibold text-emerald-700">1-tap fastest pay</span>
                </div>
                <div className="min-h-[48px]">
                  <ExpressCheckoutElement
                    onReady={({ availablePaymentMethods }) => {
                      setExpressReady(Boolean(availablePaymentMethods));
                    }}
                    onConfirm={handleExpressConfirm}
                    options={{
                      buttonType: {
                        applePay: 'buy',
                        googlePay: 'buy',
                      },
                      emailRequired: true,
                      shippingAddressRequired: true,
                      allowedShippingCountries: ['US'],
                    }}
                  />
                </div>
                {!expressReady && (
                  <p className="text-xs text-stone-500 mt-2">
                    Apple Pay and Google Pay appear automatically on supported devices and browsers.
                  </p>
                )}
              </section>

              <div className="flex items-center gap-3 px-2" aria-hidden="true">
                <div className="h-px flex-1 bg-[#1F1815]/15" />
                <span className="text-xs font-bold text-[#6A5D55] whitespace-nowrap">
                  Or ship &amp; pay with card
                </span>
                <div className="h-px flex-1 bg-[#1F1815]/15" />
              </div>
            </>
          )}

          {/* Standard Shipping + Card Payment Form */}
          <form onSubmit={handleCardSubmit} className="space-y-4 sm:space-y-6">
            <section className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
              <h2 className="font-display text-base font-bold text-stone-900">
                Shipping address (U.S.)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label
                    htmlFor="ship-fullName"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="ship-fullName"
                    name="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={shipping.fullName}
                    onChange={handleFieldChange}
                    placeholder="Jordan Taylor"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ship-email"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Email for tracking updates
                  </label>
                  <input
                    id="ship-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    autoComplete="email"
                    enterKeyHint="next"
                    value={shipping.email}
                    onChange={handleFieldChange}
                    placeholder="you@example.com"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ship-address"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Street address
                </label>
                <input
                  id="ship-address"
                  name="address"
                  type="text"
                  required
                  autoComplete="address-line1"
                  enterKeyHint="next"
                  value={shipping.address}
                  onChange={handleFieldChange}
                  placeholder="123 Oak Street"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="ship-address2"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Apartment, suite, unit (optional)
                </label>
                <input
                  id="ship-address2"
                  name="address2"
                  type="text"
                  autoComplete="address-line2"
                  enterKeyHint="next"
                  value={shipping.address2}
                  onChange={handleFieldChange}
                  placeholder="Apt 4B"
                  className={INPUT_CLASS}
                />
              </div>

              {/* Mobile-Friendly City / State / ZIP Layout: Full-width City + 2-col State & ZIP on phones */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div className="col-span-2 sm:col-span-3">
                  <label
                    htmlFor="ship-city"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    City
                  </label>
                  <input
                    id="ship-city"
                    name="city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    enterKeyHint="next"
                    value={shipping.city}
                    onChange={handleFieldChange}
                    placeholder="Austin"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="col-span-1 sm:col-span-1">
                  <label
                    htmlFor="ship-state"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    State
                  </label>
                  <input
                    id="ship-state"
                    name="state"
                    type="text"
                    required
                    maxLength={2}
                    autoCapitalize="characters"
                    autoComplete="address-level1"
                    enterKeyHint="next"
                    value={shipping.state}
                    onChange={handleFieldChange}
                    placeholder="TX"
                    className={`${INPUT_CLASS} uppercase`}
                  />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label
                    htmlFor="ship-zip"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    ZIP code
                  </label>
                  <input
                    id="ship-zip"
                    name="zip"
                    type="text"
                    inputMode="numeric"
                    required
                    autoComplete="postal-code"
                    enterKeyHint="done"
                    value={shipping.zip}
                    onChange={handleFieldChange}
                    placeholder="78701"
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>
            </section>

            {/* High-Margin Checkout Order Bump (+$3.99 Digital Sticker Pack) */}
            <label
              className={`block rounded-2xl sm:rounded-3xl p-4 sm:p-5 border-2 cursor-pointer transition-all ${
                studio.includeDigitalPack
                  ? 'border-[#1F1815] bg-[#FFC83D] shadow-[4px_4px_0_0_#1F1815] sm:shadow-[5px_5px_0_0_#1F1815]'
                  : 'border-[#1F1815] bg-white shadow-[4px_4px_0_0_#1F1815] sm:shadow-[5px_5px_0_0_#1F1815] hover:bg-[#FFFBF0]'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={studio.includeDigitalPack}
                  onChange={(e) =>
                    setStudio((prev) => ({ ...prev, includeDigitalPack: e.target.checked }))
                  }
                  className="mt-1 h-5 w-5 accent-[#EF6D55] rounded shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-sm sm:text-base font-bold text-[#1F1815] inline-flex items-center gap-1.5 leading-snug">
                      <Sparkles className="w-4 h-4 text-[#EF6D55] shrink-0" />
                      Add Digital Sticker Pack (iMessage &amp; WhatsApp)
                    </span>
                    <span className="font-display text-sm sm:text-base font-bold text-[#1F1815] tabular-nums shrink-0">
                      +$3.99
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#4A403A] mt-1 leading-relaxed">
                    Instant transparent PNG download right after checkout for texts, Instagram
                    Stories, and group chats while your vinyl sheets ship.
                  </p>
                </div>
              </div>
            </label>

            <section className="sticker-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#1F1815]">Payment details</h2>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6A5D55]">
                  <Lock className="w-3.5 h-3.5" />
                  {paymentMode === 'stripe' ? 'Encrypted by Stripe' : 'Stripe ready'}
                </span>
              </div>

              {paymentMode === 'stripe' ? (
                <PaymentElement />
              ) : (
                <div className="rounded-2xl border-2 border-[#1F1815]/20 bg-[#FFFBF0] p-4 space-y-2 text-xs text-[#4A403A]">
                  <p className="font-bold text-[#1F1815]">
                    Connect Stripe for live cards, Apple Pay &amp; Google Pay
                  </p>
                  <p className="leading-relaxed">
                    Add your <code className="font-mono font-semibold">STRIPE_PUBLISHABLE_KEY</code>{' '}
                    and <code className="font-mono font-semibold">STRIPE_SECRET_KEY</code> in{' '}
                    <strong className="text-[#1F1815]">Settings &gt; Secrets</strong> to activate live
                    Stripe checkout. You can place a test order below right now to preview the full
                    confirmation flow without being charged.
                  </p>
                </div>
              )}

              {paymentError && (
                <div
                  ref={errorAlertRef}
                  role="alert"
                  className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-3"
                >
                  {paymentError}
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing || (paymentMode === 'stripe' && !stripe)}
                className="btn-paw-primary w-full py-4 px-5 font-display text-base sm:text-lg font-bold rounded-2xl disabled:opacity-60 inline-flex items-center justify-center gap-2 min-h-[54px]"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {paymentMode === 'stripe' ? 'Processing payment...' : 'Creating preview order...'}
                  </>
                ) : paymentMode === 'stripe' ? (
                  <>
                    <Lock className="w-4 h-4" />
                    Pay ${quote.total.toFixed(2)} &amp; Print Stickers
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Place Preview Order · ${quote.total.toFixed(2)} (No Charge)
                  </>
                )}
              </button>

              <p className="text-xs text-stone-500 text-center leading-relaxed">
                Free U.S. shipping · 14-day happiness guarantee. Free reprints or full refund if you
                aren’t thrilled.
              </p>
            </section>
          </form>
        </div>

        {/* RIGHT COLUMN (Desktop): Sticky Order Summary & Quick Bundle Adjuster */}
        <aside className="hidden lg:block sticker-card lg:col-span-5 lg:sticky lg:top-24 rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-4 pb-5 border-b border-stone-100">
            <div
              className="w-20 h-20 rounded-2xl border-2 border-[#1F1815] studio-dot-grid p-1.5 shrink-0 flex items-center justify-center"
              style={{ backgroundColor: selectedStyle.accentTint }}
            >
              <img
                src={artworkPreview}
                alt={`${selectedStyle.name} approved sticker artwork`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain sticker-drop-sm"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-stone-500">Approved artwork</p>
              <h2 className="font-display text-lg font-bold text-stone-900">
                {selectedStyle.name} Vinyl Sheets
              </h2>
              <p className="text-xs text-stone-600 mt-0.5 tabular-nums">{quote.packSummary}</p>
            </div>
          </div>

          {renderOrderSummaryDetails()}
        </aside>
      </div>
    </main>
  );
};

const StripeCheckoutInner: React.FC<CheckoutFlowProps> = (props) => {
  const stripe = useStripe();
  const elements = useElements();
  return (
    <CheckoutFormInner
      {...props}
      paymentMode="stripe"
      stripe={stripe}
      elements={elements}
    />
  );
};

export const CheckoutFlow: React.FC<CheckoutFlowProps> = ({
  studio,
  setStudio,
  onBackToStudio,
  onStartNewOrder,
}) => {
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(
    () => cachedStripePromise
  );
  const [paymentMode, setPaymentMode] = useState<'loading' | 'stripe' | 'preview'>(() =>
    cachedStripePromise ? 'stripe' : 'loading'
  );
  const quote = quoteSheets(
    studio.sizeId,
    studio.sheets,
    studio.promoCode,
    studio.includeDigitalPack,
    studio.mixSizes,
    studio.promoOverride || null
  );

  useEffect(() => {
    if (cachedStripePromise) {
      setPaymentMode('stripe');
      return;
    }
    let cancelled = false;
    fetchPaymentConfig()
      .then((cfg) => {
        if (cancelled) return;
        if (cfg.mode === 'stripe' && cfg.publishableKey) {
          cachedStripePromise = loadStripe(cfg.publishableKey);
          setStripePromise(cachedStripePromise);
          setPaymentMode('stripe');
        } else {
          setPaymentMode('preview');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPaymentMode('preview');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (paymentMode === 'loading') {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 sm:py-24 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#E04F33] mx-auto mb-3" />
        <p className="text-sm font-medium text-stone-600">Loading secure checkout...</p>
      </main>
    );
  }

  if (paymentMode === 'preview' || !stripePromise) {
    return (
      <CheckoutFormInner
        studio={studio}
        setStudio={setStudio}
        onBackToStudio={onBackToStudio}
        onStartNewOrder={onStartNewOrder}
        paymentMode="preview"
        stripe={null}
        elements={null}
      />
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        mode: 'payment',
        amount: quote.totalCents,
        currency: 'usd',
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#EF6D55',
            colorText: '#1F1815',
            colorBackground: '#FFFFFF',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
            borderRadius: '12px',
          },
        },
      }}
    >
      <StripeCheckoutInner
        studio={studio}
        setStudio={setStudio}
        onBackToStudio={onBackToStudio}
        onStartNewOrder={onStartNewOrder}
      />
    </Elements>
  );
};
