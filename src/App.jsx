import React, { useState, Suspense, lazy, useEffect } from 'react'
import Header from './components/Header'
import PhotoUpload from './components/PhotoUpload'
import StyleSelector from './components/StyleSelector'
import CustomizationPanel from './components/CustomizationPanel'
import CheckoutFlow from './components/CheckoutFlow'
import HowItWorksPage from './components/HowItWorksPage'
import GalleryPage from './components/GalleryPage'
import SupportPage from './components/SupportPage'
import AdminDashboard from './components/AdminDashboard'
import PrivacyTermsPage from './components/PrivacyTermsPage'
import RefundShippingPage from './components/RefundShippingPage'
import Footer from './components/Footer'
import ContactModal from './components/ContactModal'
import { Heart, Star, Sparkles, Loader2, Check } from 'lucide-react'

import { initUrlTracking } from './utils/tracking'

// Lazy load LandingPage
const LandingPage = lazy(() => import('./components/LandingPage'))

function App() {
  const [showLanding, setShowLanding] = useState(true)
  const [currentPage, setCurrentPage] = useState('home') // 'home' | 'howItWorks' | 'gallery' | 'support'
  const [currentStep, setCurrentStep] = useState(1)
  const [uploadedImage, setUploadedImage] = useState(null)
  const [firebaseUrl, setFirebaseUrl] = useState(null)
  const [selectedStyle, setSelectedStyle] = useState(null)
  const [customization, setCustomization] = useState({
    outlineWidth: 2,
    size: 'medium',
    quantity: 1,
    backgroundColor: 'transparent',
    rotation: 0,
    scale: 1
  })
  const [petInfo, setPetInfo] = useState({ petType: 'dog' })
  const [showContactModal, setShowContactModal] = useState(false)
  const [promoBanner, setPromoBanner] = useState(null)

  // Lifted Dark Mode State
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const trackingInfo = initUrlTracking();
    if (trackingInfo.appliedPromo) {
      const refText = trackingInfo.referralSource ? ` from @${trackingInfo.referralSource}` : '';
      setPromoBanner(`15% Influencer Discount Auto-Applied${refText}! Code: ${trackingInfo.appliedPromo}`);
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const PAGE_MAP = {
    'how-it-works': 'howItWorks',
    'howitworks': 'howItWorks',
    'gallery': 'gallery',
    'support': 'support',
    'faq': 'support',
    'privacy-terms': 'privacy-terms',
    'refund-shipping': 'refund-shipping',
    'admin': 'admin'
  };

  const REVERSE_PAGE_MAP = {
    howItWorks: 'how-it-works',
    gallery: 'gallery',
    support: 'support',
    'privacy-terms': 'privacy-terms',
    'refund-shipping': 'refund-shipping',
    admin: 'admin'
  };

  const PAGE_METADATA = {
    home: {
      title: 'PawPeel - Custom Pet Stickers from Photos | Waterproof Vinyl Stickers',
      desc: "Turn your pet's cutest photos into custom vinyl stickers! Waterproof, UV-resistant, dishwasher-safe, and printed in vibrant styles. Sheets from $14.99 with free U.S. shipping."
    },
    create: {
      title: 'Make Custom Pet Stickers - Upload & Customize | PawPeel',
      desc: 'Upload your pet photo and preview custom sticker styles in real-time. Choose from Kawaii, Cartoon, Tactical, and Hypebeast styles.'
    },
    howItWorks: {
      title: 'How It Works - Custom Pet Vinyl Stickers in 3 Steps | PawPeel',
      desc: 'Learn how PawPeel turns pet photos into die-cut waterproof vinyl stickers in 3 easy steps. Upload, choose a style, and receive your sticker sheets.'
    },
    gallery: {
      title: 'Pet Sticker Gallery - Real Dogs, Cats & Pet Stickers | PawPeel',
      desc: 'Explore real custom pet vinyl stickers created by PawPeel customers. See cute dogs, cats, and pets in Kawaii, Cartoon, Tactical, and Hypebeast styles.'
    },
    support: {
      title: 'Support & FAQs - Shipping, Durability & Guarantee | PawPeel',
      desc: 'Get answers to frequently asked questions about PawPeel custom stickers, waterproof durability, shipping times, and our 100% satisfaction guarantee.'
    },
    'privacy-terms': {
      title: 'Privacy Policy & Terms of Service | PawPeel',
      desc: 'Read PawPeel privacy policy, security standards, and terms of service for ordering custom pet stickers.'
    },
    'refund-shipping': {
      title: 'Refund Policy & Shipping Rates | PawPeel',
      desc: 'PawPeel shipping speeds, delivery times, and 14-day refund policy details.'
    },
    admin: {
      title: 'Admin Dashboard | PawPeel',
      desc: 'PawPeel administrative portal.'
    }
  };

  useEffect(() => {
    const metaKey = (!showLanding && currentPage === 'home') ? 'create' : (PAGE_METADATA[currentPage] ? currentPage : 'home');
    const meta = PAGE_METADATA[metaKey];
    if (meta) {
      document.title = meta.title;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', meta.desc);
      }
    }
  }, [currentPage, showLanding]);

  useEffect(() => {
    const handleHash = () => {
      const cleanHash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
      if (PAGE_MAP[cleanHash]) {
        const targetPage = PAGE_MAP[cleanHash];
        setCurrentPage(targetPage);
        setShowLanding(false);
      } else if (cleanHash === 'create') {
        setCurrentPage('home');
        setShowLanding(false);
      } else if (cleanHash === '' || cleanHash === 'home') {
        setCurrentPage('home');
        setShowLanding(true);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
  };

  const navigate = (page) => {
    setCurrentPage(page);
    setShowLanding(page === 'home');
    const targetHash = REVERSE_PAGE_MAP[page] ? `#${REVERSE_PAGE_MAP[page]}` : '';
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash || window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
  };

  const goHome = () => {
    window.history.pushState(null, '', window.location.pathname + window.location.search);
    setShowLanding(true);
    setCurrentPage('home');
    setCurrentStep(1);
    setUploadedImage(null);
    setSelectedStyle(null);
    window.scrollTo(0, 0);
  };

  const startCreating = () => {
    setShowLanding(false);
    setCurrentPage('home');
    setCurrentStep(1);
    window.history.pushState(null, '', '#create');
    window.scrollTo(0, 0);
  };

  const steps = [
    { id: 1, title: 'Upload', component: PhotoUpload },
    { id: 2, title: 'Style', component: StyleSelector },
    { id: 3, title: 'Edit', component: CustomizationPanel },
    { id: 4, title: 'Buy', component: CheckoutFlow }
  ]

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const getCurrentComponent = () => {
    const step = steps.find(s => s.id === currentStep)
    const Component = step.component

    const commonProps = {
      onNext: handleNext,
      onBack: handleBack,
      uploadedImage,
      setUploadedImage,
      firebaseUrl,
      setFirebaseUrl,
      selectedStyle,
      setSelectedStyle,
      customization,
      setCustomization,
      petInfo,
      setPetInfo
    }

    return (
      <div key={currentStep} className="animate-slide-up">
        <Component {...commonProps} />
      </div>
    )
  }

  const renderPromoBanner = () => {
    if (!promoBanner) return null;
    return (
      <div className="bg-gradient-to-r from-primary via-secondary to-kawaii text-slate-900 font-display font-black text-xs sm:text-sm py-2.5 px-4 text-center border-b-4 border-black flex items-center justify-center gap-2 relative z-50 shadow-md">
        <Sparkles className="w-4 h-4 fill-amber-300 text-black animate-spin" />
        <span>{promoBanner}</span>
        <button 
          onClick={() => setPromoBanner(null)}
          className="ml-3 bg-black text-white hover:bg-slate-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold transition-colors"
          title="Dismiss notification"
        >
          ✕
        </button>
      </div>
    );
  };

  // Landing page
  if (showLanding && currentPage === 'home') {
    return (
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-background-light">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </div>
      }>
        <div className="min-h-screen flex flex-col justify-between">
          {renderPromoBanner()}
          <LandingPage onStart={startCreating} darkMode={darkMode} toggleDarkMode={toggleDarkMode} onNavigate={navigate} />
          <Footer onNavigate={navigate} onOpenContact={() => setShowContactModal(false)} />
        </div>
        {showContactModal && <ContactModal onClose={() => setShowContactModal(false)} />}
      </Suspense>
    )
  }

  // Sub-pages (How it works, Gallery, Support)
  const renderPage = () => {
    switch (currentPage) {
      case 'howItWorks':
        return <HowItWorksPage onStart={startCreating} />;
      case 'gallery':
        return <GalleryPage onStart={startCreating} />;
      case 'support':
        return <SupportPage />;
      case 'privacy-terms':
        return <PrivacyTermsPage />;
      case 'refund-shipping':
        return <RefundShippingPage />;
      case 'admin':
        return <AdminDashboard onBack={goHome} />;
      default:
        return null;
    }
  };

  const isSubPage = currentPage !== 'home';

  return (
    <div className="min-h-screen bg-background-light text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300 relative flex flex-col justify-between">
      <div className="fixed inset-0 bg-grid pointer-events-none z-0"></div>

      {renderPromoBanner()}

      <Header
        darkMode={darkMode}
        toggleDarkMode={toggleDarkMode}
        onLogoClick={goHome}
        onNavigate={navigate}
        currentPage={currentPage}
      />

      <div className="flex-1">
        {isSubPage ? (
          renderPage()
        ) : (
          <>
            {/* Main Container */}
            <div className="max-w-4xl mx-auto px-4 py-8 relative z-10 pt-28">

              {/* Sticker-style Progress Bar */}
              <div className="mb-10 px-4">
                <div className="relative flex items-center justify-between">
                  {/* Connecting Line */}
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-3 bg-white border-2 border-black rounded-full z-0"></div>
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-3 bg-primary border-y-2 border-l-2 border-black rounded-full z-0 transition-all duration-500"
                    style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
                  ></div>

                  {steps.map((step, index) => {
                    const isActive = currentStep >= step.id;
                    const isCurrent = currentStep === step.id;

                    return (
                      <div key={step.id} className="relative z-10 flex flex-col items-center group cursor-default">
                        <div
                          className={`
                            w-12 h-12 rounded-full flex items-center justify-center border-4 border-black transition-all duration-300
                            ${isActive
                              ? 'bg-primary text-white shadow-hard scale-110'
                              : 'bg-white text-gray-400'
                            }
                            ${isCurrent ? 'rotate-[-6deg]' : ''}
                          `}
                        >
                          {currentStep > step.id ? (
                            <Check className="w-6 h-6 stroke-[4]" />
                          ) : (
                            <span className="font-display font-black text-lg">{step.id}</span>
                          )}
                        </div>
                        <span className={`
                          absolute top-14 font-display font-bold text-sm uppercase tracking-wide
                          ${isActive ? 'text-black dark:text-white' : 'text-gray-400'}
                        `}>
                          {step.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Main Content Card */}
              <div className="bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard p-4 sm:p-6 md:p-10 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-secondary to-kawaii"></div>
                {getCurrentComponent()}
              </div>

            </div>

            {/* Background decorations */}
            <div className="fixed top-32 right-10 w-6 h-6 rounded-full bg-secondary border-4 border-black rotate-45 pointer-events-none z-0"></div>
            <div className="fixed bottom-10 left-10 w-8 h-8 rounded-lg bg-kawaii border-4 border-black -rotate-12 pointer-events-none z-0"></div>
          </>
        )}
      </div>

      <Footer onNavigate={navigate} onOpenContact={() => setShowContactModal(true)} />
      {showContactModal && <ContactModal onClose={() => setShowContactModal(false)} />}
    </div>
  )
}

export default App
