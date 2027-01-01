import { useEffect, useState } from 'react';
import { Header, type PageRoute } from './components/Header';
import { Footer } from './components/Footer';
import { LandingPage } from './components/LandingPage';
import { MarketingLandingPage } from './components/MarketingLandingPage';
import { StickerStudio, type StudioState } from './components/StickerStudio';
import { CheckoutFlow } from './components/CheckoutFlow';
import {
  GalleryPage,
  HowItWorksPage,
  PrivacyTermsPage,
  RefundShippingPage,
  SupportPage,
} from './components/SecondaryPages';
import { ContactModal } from './components/ContactModal';
import { AdminDashboard } from './components/AdminDashboard';
import { initUrlTracking, trackPhotoUploaded } from './utils/tracking';
import {
  STICKER_STYLES,
  getPromoDiscountRate,
  type PetType,
  type SheetCount,
} from './utils/catalog';
import {
  CORE_SEO_PAGES,
  getCanonicalPathForCorePage,
  resolvePathOrHash,
  type ResolvedRoute,
} from './utils/seoPages';

const VALID_STYLE_IDS = new Set(STICKER_STYLES.map((s) => s.id));

function getInitialRoute(): ResolvedRoute {
  if (typeof window === 'undefined') {
    return { kind: 'core', page: 'home' };
  }
  return resolvePathOrHash(window.location.pathname, window.location.hash);
}

const INITIAL_STUDIO: StudioState = {
  originalPhoto: null,
  isSampleMode: false,
  petType: 'dog',
  selectedStyleId: 'tactical',
  generatedByStyle: {},
  sizeId: 'medium',
  sheets: 2, // Default to Pet Lover 2-sheet pack ($24.99 · Most popular · Free shipping)
  mixSizes: true,
  includeDigitalPack: false,
  promoCode: '',
  promoOverride: null,
};

function getInitialStudio(initialRoute: ResolvedRoute): StudioState {
  const base: StudioState = { ...INITIAL_STUDIO };
  if (initialRoute.kind === 'marketing') {
    base.petType = initialRoute.config.defaultPetType;
    base.selectedStyleId = initialRoute.config.defaultStyleId;
    base.sheets = initialRoute.config.defaultSheets;
  }
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramStyle = (params.get('style') || '').trim().toLowerCase();
    if (paramStyle && VALID_STYLE_IDS.has(paramStyle)) {
      base.selectedStyleId = paramStyle;
    }
    const paramPet = (params.get('pet') || '').trim().toLowerCase();
    if (paramPet === 'cat' || paramPet === 'dog') {
      base.petType = paramPet;
    }
  }
  return base;
}

export default function App() {
  const [route, setRoute] = useState<ResolvedRoute>(() => getInitialRoute());
  const [studio, setStudio] = useState<StudioState>(() => getInitialStudio(getInitialRoute()));
  const [autoGenerateOnStudio, setAutoGenerateOnStudio] = useState(false);
  const [promoBanner, setPromoBanner] = useState<string | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);

  const currentCorePage: PageRoute = route.kind === 'core' ? route.page : 'home';

  // Initialize URL UTM / referral / auto-promo tracking once on boot
  useEffect(() => {
    const tracking = initUrlTracking();
    if (tracking.appliedPromo) {
      setStudio((prev) => ({ ...prev, promoCode: tracking.appliedPromo || '' }));
      setPromoBanner(`15% off applied automatically with code ${tracking.appliedPromo}`);
    }
  }, []);

  // Sync browser document title & meta description on SPA navigation
  useEffect(() => {
    const meta =
      route.kind === 'marketing'
        ? { title: route.config.title, description: route.config.description }
        : CORE_SEO_PAGES[route.page] || CORE_SEO_PAGES.home;

    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }
  }, [route]);

  // Listen to both browser back/forward (popstate) and legacy #hash navigation
  useEffect(() => {
    const syncFromLocation = () => {
      const next = resolvePathOrHash(window.location.pathname, window.location.hash);
      setRoute(next);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  const navigate = (page: PageRoute) => {
    const nextPath = getCanonicalPathForCorePage(page);
    setRoute({ kind: 'core', page });
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPath = (path: string) => {
    const resolved = resolvePathOrHash(path, '');
    setRoute(resolved);
    if (resolved.kind === 'marketing') {
      setStudio((prev) => ({
        ...prev,
        petType: prev.originalPhoto ? prev.petType : resolved.config.defaultPetType,
        selectedStyleId: resolved.config.defaultStyleId,
        sheets: resolved.config.defaultSheets,
      }));
    }
    if (window.location.pathname !== path || window.location.hash) {
      window.history.pushState(null, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartWithPhoto = (
    photoDataUrl: string,
    petType: PetType,
    styleId = 'tactical',
    sheets?: SheetCount
  ) => {
    trackPhotoUploaded(petType);
    setStudio((prev) => ({
      ...prev,
      originalPhoto: photoDataUrl,
      isSampleMode: false,
      petType,
      selectedStyleId: styleId,
      ...(sheets ? { sheets } : {}),
      generatedByStyle: {},
    }));
    setAutoGenerateOnStudio(true);
    navigate('studio');
  };

  const handleStartWithStyle = (styleId: string) => {
    setStudio((prev) => ({
      ...prev,
      selectedStyleId: styleId,
    }));
    navigate('studio');
  };

  const handleOpenStudioPreset = (petType: PetType, styleId: string, sheets: SheetCount) => {
    setStudio((prev) => ({
      ...prev,
      petType,
      selectedStyleId: styleId,
      sheets,
    }));
    navigate('studio');
  };

  const handleTrySample = () => {
    const style = STICKER_STYLES.find((s) => s.id === 'tactical') || STICKER_STYLES[0];
    setStudio((prev) => ({
      ...prev,
      originalPhoto: null,
      isSampleMode: true,
      selectedStyleId: style.id,
      generatedByStyle: {
        ...prev.generatedByStyle,
        [style.id]: {
          uri: style.previewImage,
          firebaseUrl: null,
          usedFallback: true,
        },
      },
    }));
    navigate('studio');
  };

  const handleStartNewOrder = () => {
    setStudio((prev) => ({
      ...INITIAL_STUDIO,
      promoCode: getPromoDiscountRate(prev.promoCode) > 0 ? prev.promoCode : '',
      promoOverride: null,
    }));
    navigate('studio');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF0] paw-dot-bg text-[#1F1815]">
      <Header
        currentPage={currentCorePage}
        onNavigate={navigate}
        onStartStudio={() => navigate('studio')}
        promoBanner={promoBanner}
        onDismissPromo={() => setPromoBanner(null)}
      />

      <div className="flex-1">
        {route.kind === 'marketing' && (
          <MarketingLandingPage
            config={route.config}
            onStartWithPhoto={handleStartWithPhoto}
            onOpenStudioPreset={handleOpenStudioPreset}
            onNavigatePath={navigateToPath}
          />
        )}

        {route.kind === 'core' && route.page === 'home' && (
          <LandingPage
            onStartWithPhoto={handleStartWithPhoto}
            onStartWithStyle={handleStartWithStyle}
            onTrySample={handleTrySample}
            onOpenStudio={() => navigate('studio')}
          />
        )}

        {route.kind === 'core' && route.page === 'studio' && (
          <StickerStudio
            studio={studio}
            setStudio={setStudio}
            autoGenerateOnMount={autoGenerateOnStudio}
            onConsumedAutoGenerate={() => setAutoGenerateOnStudio(false)}
            onProceedToCheckout={() => navigate('checkout')}
          />
        )}

        {route.kind === 'core' && route.page === 'checkout' && (
          <CheckoutFlow
            studio={studio}
            setStudio={setStudio}
            onBackToStudio={() => navigate('studio')}
            onStartNewOrder={handleStartNewOrder}
          />
        )}

        {route.kind === 'core' && route.page === 'howItWorks' && (
          <HowItWorksPage onStartStudio={(styleId) => handleStartWithStyle(styleId || 'tactical')} />
        )}

        {route.kind === 'core' && route.page === 'gallery' && (
          <GalleryPage onStartStudio={(styleId) => handleStartWithStyle(styleId || 'tactical')} />
        )}

        {route.kind === 'core' && route.page === 'support' && (
          <SupportPage onOpenContact={() => setShowContactModal(true)} />
        )}

        {route.kind === 'core' && route.page === 'refund-shipping' && <RefundShippingPage />}

        {route.kind === 'core' && route.page === 'privacy-terms' && <PrivacyTermsPage />}

        {route.kind === 'core' && route.page === 'admin' && (
          <AdminDashboard onBack={() => navigate('home')} />
        )}
      </div>

      <Footer
        onNavigate={navigate}
        onNavigatePath={navigateToPath}
        onOpenContact={() => setShowContactModal(true)}
        extraBottomSpace={route.kind === 'core' && route.page === 'studio'}
      />

      {showContactModal && <ContactModal onClose={() => setShowContactModal(false)} />}
    </div>
  );
}
