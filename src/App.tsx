import { useEffect, useState } from 'react';
import { Header, type PageRoute } from './components/Header';
import { Footer } from './components/Footer';
import { LandingPage } from './components/LandingPage';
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
import { STICKER_STYLES, type PetType } from './utils/catalog';

const HASH_TO_PAGE: Record<string, PageRoute> = {
  '#': 'home',
  '': 'home',
  '#create': 'studio',
  '#studio': 'studio',
  '#checkout': 'checkout',
  '#how-it-works': 'howItWorks',
  '#gallery': 'gallery',
  '#support': 'support',
  '#refund-shipping': 'refund-shipping',
  '#privacy-terms': 'privacy-terms',
  '#admin': 'admin',
};

const PAGE_TO_HASH: Record<PageRoute, string> = {
  home: '',
  studio: '#create',
  checkout: '#checkout',
  howItWorks: '#how-it-works',
  gallery: '#gallery',
  support: '#support',
  'refund-shipping': '#refund-shipping',
  'privacy-terms': '#privacy-terms',
  admin: '#admin',
};

const PAGE_TITLES: Record<PageRoute, string> = {
  home: 'PawPeel — Custom Pet Vinyl Stickers from Your Photos',
  studio: 'Sticker Studio — PawPeel Custom Pet Stickers',
  checkout: 'Express Checkout — PawPeel',
  howItWorks: 'How It Works & Pricing — PawPeel',
  gallery: 'Real Pet Sticker Gallery — PawPeel',
  support: 'Support & FAQ — PawPeel',
  'refund-shipping': 'Shipping & 14-Day Refund Policy — PawPeel',
  'privacy-terms': 'Privacy & Terms — PawPeel',
  admin: 'Order Fulfillment — PawPeel',
};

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
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageRoute>(() => {
    if (typeof window === 'undefined') return 'home';
    return HASH_TO_PAGE[window.location.hash] || 'home';
  });

  const [studio, setStudio] = useState<StudioState>(INITIAL_STUDIO);
  const [autoGenerateOnStudio, setAutoGenerateOnStudio] = useState(false);
  const [promoBanner, setPromoBanner] = useState<string | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);

  // Initialize URL UTM / referral / auto-promo tracking once on boot
  useEffect(() => {
    const tracking = initUrlTracking();
    if (tracking.appliedPromo) {
      setStudio((prev) => ({ ...prev, promoCode: tracking.appliedPromo || '' }));
      setPromoBanner(`15% off applied automatically with code ${tracking.appliedPromo}`);
    }
  }, []);

  // Sync browser hash navigation & document title
  useEffect(() => {
    document.title = PAGE_TITLES[currentPage] || PAGE_TITLES.home;
  }, [currentPage]);

  useEffect(() => {
    const onHashChange = () => {
      const next = HASH_TO_PAGE[window.location.hash] || 'home';
      setCurrentPage(next);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (page: PageRoute) => {
    setCurrentPage(page);
    const targetHash = PAGE_TO_HASH[page];
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash || window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartWithPhoto = (photoDataUrl: string, petType: PetType, styleId = 'tactical') => {
    trackPhotoUploaded(petType);
    setStudio((prev) => ({
      ...prev,
      originalPhoto: photoDataUrl,
      isSampleMode: false,
      petType,
      selectedStyleId: styleId,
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
      promoCode: prev.promoCode,
    }));
    navigate('studio');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF0] paw-dot-bg text-[#1F1815]">
      <Header
        currentPage={currentPage}
        onNavigate={navigate}
        onStartStudio={() => navigate('studio')}
        promoBanner={promoBanner}
        onDismissPromo={() => setPromoBanner(null)}
      />

      <div className="flex-1">
        {currentPage === 'home' && (
          <LandingPage
            onStartWithPhoto={handleStartWithPhoto}
            onStartWithStyle={handleStartWithStyle}
            onTrySample={handleTrySample}
            onOpenStudio={() => navigate('studio')}
          />
        )}

        {currentPage === 'studio' && (
          <StickerStudio
            studio={studio}
            setStudio={setStudio}
            autoGenerateOnMount={autoGenerateOnStudio}
            onConsumedAutoGenerate={() => setAutoGenerateOnStudio(false)}
            onProceedToCheckout={() => navigate('checkout')}
          />
        )}

        {currentPage === 'checkout' && (
          <CheckoutFlow
            studio={studio}
            setStudio={setStudio}
            onBackToStudio={() => navigate('studio')}
            onStartNewOrder={handleStartNewOrder}
          />
        )}

        {currentPage === 'howItWorks' && (
          <HowItWorksPage onStartStudio={(styleId) => handleStartWithStyle(styleId || 'tactical')} />
        )}

        {currentPage === 'gallery' && (
          <GalleryPage onStartStudio={(styleId) => handleStartWithStyle(styleId || 'tactical')} />
        )}

        {currentPage === 'support' && (
          <SupportPage onOpenContact={() => setShowContactModal(true)} />
        )}

        {currentPage === 'refund-shipping' && <RefundShippingPage />}

        {currentPage === 'privacy-terms' && <PrivacyTermsPage />}

        {currentPage === 'admin' && <AdminDashboard onBack={() => navigate('home')} />}
      </div>

      <Footer
        onNavigate={navigate}
        onOpenContact={() => setShowContactModal(true)}
        extraBottomSpace={currentPage === 'studio'}
      />

      {showContactModal && <ContactModal onClose={() => setShowContactModal(false)} />}
    </div>
  );
}
