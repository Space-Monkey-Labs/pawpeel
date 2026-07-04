import React, { useState } from 'react';
import { Heart, Star, Sparkles, MessageCircle, Mail, Share2, PlusCircle, Check, Droplets, Sun, Moon, Copy, ChevronLeft, ChevronRight } from 'lucide-react';
import ContactModal from './ContactModal';

const STYLE_CARDS = [
  {
    id: 'kawaii',
    name: 'Kawaii',
    img: '/images/styles/kawaii-preview.png',
    icon: <Sparkles className="w-4 h-4" />,
    colorClass: 'text-pink-100',
    bgClass: 'bg-pink-100',
    iconBgClass: 'bg-kawaii',
    textClass: 'text-kawaii',
    rotateClass: 'rotate-1'
  },
  {
    id: 'cartoon',
    name: 'Cartoon',
    img: '/images/styles/cartoon-preview.png',
    icon: <span className="material-symbols-rounded text-base">⚡</span>,
    colorClass: 'text-amber-100',
    bgClass: 'bg-amber-100',
    iconBgClass: 'bg-secondary text-black',
    textClass: 'text-orange-600',
    rotateClass: 'rotate-2'
  },
  {
    id: 'tactical',
    name: 'Tactical',
    img: '/images/styles/tactical-preview.png',
    icon: <span className="material-symbols-rounded text-base">🎯</span>,
    colorClass: 'text-zinc-100',
    bgClass: 'bg-zinc-200',
    iconBgClass: 'bg-zinc-800 text-white',
    textClass: 'text-zinc-800 dark:text-zinc-300',
    rotateClass: ''
  },
  {
    id: 'hypebeast',
    name: 'Hypebeast',
    img: '/images/styles/hypebeast-preview.png',
    icon: <span className="material-symbols-rounded text-base">🔥</span>,
    colorClass: 'text-red-100',
    bgClass: 'bg-red-100',
    iconBgClass: 'bg-red-500 text-white',
    textClass: 'text-red-600',
    rotateClass: '-rotate-2'
  },
  {
    id: 'royalty',
    name: 'Royalty',
    img: '/images/styles/royalty-preview.png',
    icon: <span className="material-symbols-rounded text-base">👑</span>,
    colorClass: 'text-rose-100',
    bgClass: 'bg-rose-100',
    iconBgClass: 'bg-rose-500 text-white',
    textClass: 'text-rose-600',
    rotateClass: 'rotate-1'
  },
  {
    id: 'astronaut',
    name: 'Astronaut',
    img: '/images/styles/astronaut-preview.png',
    icon: <span className="material-symbols-rounded text-base">🚀</span>,
    colorClass: 'text-sky-100',
    bgClass: 'bg-sky-100',
    iconBgClass: 'bg-sky-500 text-white',
    textClass: 'text-sky-600',
    rotateClass: '-rotate-1'
  },
  {
    id: 'camper',
    name: 'Cozy Camper',
    img: '/images/styles/camper-preview.png',
    icon: <span className="material-symbols-rounded text-base">⛺</span>,
    colorClass: 'text-orange-100',
    bgClass: 'bg-orange-100',
    iconBgClass: 'bg-orange-500 text-white',
    textClass: 'text-orange-600',
    rotateClass: 'rotate-2'
  }
];

const REVIEWS = [
  {
    name: 'Sarah & Milo',
    img: '/images/sarah-milo.png',
    stars: 5,
    text: '"I ordered the Kawaii stickers of my cat, Milo. The quality is unreal! They look so good on my bottle."',
    tag: 'HAPPY CUSTOMER!',
    tagColor: 'bg-secondary',
    rotate: '-rotate-1',
  },
  {
    name: 'Jake & Buddy',
    img: '/images/jake-buddy.png',
    stars: 5,
    text: '"Buddy\'s Tactical sticker is straight-up the coolest thing I own. My coworkers keep asking where I got it!"',
    tag: 'OBSESSED! 🔥',
    tagColor: 'bg-primary',
    rotate: 'rotate-1',
  },
  {
    name: 'Emma & Whiskers',
    img: '/images/emma-whiskers.png',
    stars: 5,
    text: '"My orange tabby looks SO cute as a Kawaii sticker. I stuck one on my laptop and one on my phone case!"',
    tag: 'CAT MOM APPROVED',
    tagColor: 'bg-kawaii',
    rotate: '-rotate-2',
  },
  {
    name: 'Marcus & Luna',
    img: '/images/marcus-luna.png',
    stars: 5,
    text: '"Luna\'s Hypebeast sticker is dripping in swag. The detail on the little puffer jacket had me dying! 10/10."',
    tag: 'CERTIFIED DRIP 💧',
    tagColor: 'bg-accent',
    rotate: 'rotate-2',
  },
  {
    name: 'Olivia & Snowball',
    img: '/images/olivia-snowball.png',
    stars: 4,
    text: '"Snowball\'s Cartoon sticker is adorable. The colors are so vibrant and it\'s been on my water bottle for months, still perfect!"',
    tag: 'SO WORTH IT ✨',
    tagColor: 'bg-secondary',
    rotate: '-rotate-1',
  },
  {
    name: 'Alex & Pepper',
    img: '/images/alex-pepper.png',
    stars: 5,
    text: '"Pepper\'s tuxedo markings came out perfectly in the Tactical style. Even my friends want stickers of their pets now!"',
    tag: 'TOTAL GAME CHANGER',
    tagColor: 'bg-primary',
    rotate: 'rotate-1',
  },
];

const STEPS = [
  {
    number: 1,
    title: 'Snap it!',
    desc: 'Clear photos make the best stickers.',
    bgClass: 'bg-accent',
    rotateClass: 'rotate-6',
    textClass: 'text-slate-900'
  },
  {
    number: 2,
    title: 'Style it!',
    desc: 'Pick a palette and watch the magic.',
    bgClass: 'bg-primary',
    rotateClass: '-rotate-6',
    textClass: 'text-white'
  },
  {
    number: 3,
    title: 'Sticker it!',
    desc: 'Get physical stickers by mail.',
    bgClass: 'bg-kawaii',
    rotateClass: 'rotate-12',
    textClass: 'text-white'
  }
];

const LandingPage = ({ onStart, darkMode, toggleDarkMode, onNavigate }) => {
  const [showContact, setShowContact] = useState(false);
  const [toast, setToast] = useState(null);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [styleIdx, setStyleIdx] = useState(0);
  const [isStylePaused, setIsStylePaused] = useState(false);

  const prevReview = () => setReviewIdx((i) => (i - 1 + REVIEWS.length) % REVIEWS.length);
  const nextReview = () => setReviewIdx((i) => (i + 1) % REVIEWS.length);

  React.useEffect(() => {
    if (isStylePaused) return;
    const timer = setInterval(() => {
      setStyleIdx((idx) => (idx + 1) % STYLE_CARDS.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [isStylePaused]);

  const prevStyle = () => {
    setIsStylePaused(true);
    setStyleIdx((idx) => (idx - 1 + STYLE_CARDS.length) % STYLE_CARDS.length);
  };
  const nextStyle = () => {
    setIsStylePaused(true);
    setStyleIdx((idx) => (idx + 1) % STYLE_CARDS.length);
  };
  const selectStyle = (idx) => {
    setIsStylePaused(true);
    setStyleIdx(idx);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleShare = async () => {
    const shareData = {
      title: 'PawPeel – Turn your pets into stickers!',
      text: 'Check out PawPeel! Upload a photo of your pet and get custom vinyl stickers. 🐾',
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err.name !== 'AbortError') showToast('Could not share.');
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast('Link copied to clipboard! 🔗');
      } catch {
        showToast('Copy this link: ' + window.location.href);
      }
    }
  };

  return (
    <div className="text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300 relative overflow-x-hidden min-h-screen">
      <div className="fixed inset-0 bg-grid pointer-events-none z-0"></div>

      <header className="fixed top-0 w-full z-50 bg-white dark:bg-black border-b-4 border-black transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-6 h-18 flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-secondary rounded-xl border-4 border-black flex items-center justify-center -rotate-6">
              <span className="material-symbols-rounded text-2xl text-black font-display font-bold">🐾</span>
            </div>
            <span className="font-display text-2xl font-black tracking-tight text-primary">PawPeel</span>
          </div>
          <div className="flex items-center gap-6">
            <nav className="hidden md:flex items-center space-x-6">
              <button onClick={() => onNavigate?.('howItWorks')} className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors bg-transparent border-none cursor-pointer p-0">How it works</button>
              <button onClick={() => onNavigate?.('gallery')} className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors bg-transparent border-none cursor-pointer p-0">Gallery</button>
              <button onClick={() => onNavigate?.('support')} className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors bg-transparent border-none cursor-pointer p-0">Support</button>
            </nav>
            <button
              className="w-10 h-10 flex items-center justify-center rounded-full border-4 border-black bg-white dark:bg-slate-800 transition-colors"
              onClick={toggleDarkMode}
            >
              {darkMode ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="pt-28 pb-32 px-6 max-w-md mx-auto relative z-10">
        {/* Decorations */}
        <div className="absolute top-40 -left-6 w-14 h-14 bg-yellow-400 border-4 border-black rounded-full flex items-center justify-center rotate-12 shadow-hard">
          <span className="material-symbols-rounded text-black text-3xl">🎉</span>
        </div>
        <div className="absolute top-72 -right-4 w-12 h-12 bg-kawaii border-4 border-black rounded-xl flex items-center justify-center -rotate-12 shadow-hard">
          <span className="material-symbols-rounded text-white text-2xl">❤️</span>
        </div>

        {/* Hero Section */}
        <section className="text-center mb-16 relative">
          <div className="inline-block relative mb-6">
            <div className="absolute -top-12 -right-12 speech-bubble px-4 py-2 rounded-2xl text-xs font-black bg-white text-black rotate-12 shadow-hard">
              WOOF! ✨
              <div className="speech-bubble-tail-white"></div>
            </div>
            <div className="px-5 py-2 rounded-full bg-accent border-4 border-black font-display font-black text-black text-sm uppercase tracking-widest bg-dots text-white/20">
              <span className="text-black relative z-10">NEW: KAWAII PACK!</span>
            </div>
          </div>
          <h1 className="font-display text-5xl leading-[1.05] mb-6 font-black tracking-tight text-slate-900 dark:text-white">
            Turn your pets into <span className="bg-secondary px-2 py-1 border-4 border-black inline-block -rotate-2 shadow-hard text-slate-900">stickers!</span>
          </h1>
          <p className="text-slate-700 dark:text-slate-300 text-lg mb-10 font-bold px-4 leading-snug">
            Upload your fur baby and watch them turn into a custom vinyl masterpiece.
          </p>
          <div className="relative inline-block w-full">
            <div className="absolute -top-4 -right-2 z-10 rotate-12">
              <Star className="w-12 h-12 text-secondary fill-secondary drop-shadow-[2px_2px_0_#000]" />
            </div>
            <button
              onClick={onStart}
              className="w-full bg-primary text-white font-display text-2xl py-6 rounded-sticker border-4 border-black shadow-[8px_8px_0_0_#000] active:translate-y-2 active:shadow-none transition-all flex items-center justify-center gap-3 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-dots opacity-10"></div>
              <PlusCircle className="w-8 h-8 relative z-10" />
              <span className="font-black relative z-10">UPLOAD PHOTO</span>
            </button>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-slate-900 dark:text-slate-100 text-xs font-black uppercase">
            <span className="flex items-center gap-1 bg-white dark:bg-slate-800 px-4 py-2 border-4 border-black rounded-full">
              <Check className="w-4 h-4" /> Glossy Vinyl
            </span>
            <span className="flex items-center gap-1 bg-white dark:bg-slate-800 px-4 py-2 border-4 border-black rounded-full">
              <Droplets className="w-4 h-4" /> Waterproof
            </span>
          </div>
        </section>

        {/* Styles Carousel */}
        <section className="mb-16">
          <div className="flex items-center justify-center gap-4 mb-12">
            <span className="w-10 h-2 bg-black rounded-full"></span>
            <h2 className="font-display text-3xl font-black uppercase italic text-slate-900 dark:text-white">Pick A Style</h2>
            <span className="w-10 h-2 bg-black rounded-full"></span>
          </div>

          <div className="relative">
            {/* Arrow buttons */}
            <button
              onClick={prevStyle}
              className="absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white dark:bg-slate-800 border-4 border-black rounded-full flex items-center justify-center shadow-hard hover:bg-secondary transition-colors active:translate-y-[calc(-50%+2px)] active:shadow-none"
              aria-label="Previous style"
            >
              <ChevronLeft className="w-6 h-6 text-slate-900 dark:text-slate-100" />
            </button>
            <button
              onClick={nextStyle}
              className="absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white dark:bg-slate-800 border-4 border-black rounded-full flex items-center justify-center shadow-hard hover:bg-secondary transition-colors active:translate-y-[calc(-50%+2px)] active:shadow-none"
              aria-label="Next style"
            >
              <ChevronRight className="w-6 h-6 text-slate-900 dark:text-slate-100" />
            </button>

            {/* Carousel Viewport */}
            <div className="pt-2 px-2 max-w-sm mx-auto">
              {STYLE_CARDS.map((style, idx) => {
                const isActive = idx === styleIdx;
                return (
                  <div
                    key={style.id}
                    className={`transition-all duration-500 ease-in-out ${
                      isActive ? 'block opacity-100' : 'hidden opacity-0'
                    }`}
                  >
                    <div className={`pop-card bg-white dark:bg-slate-800 p-6 rounded-sticker bg-dots border-4 border-black shadow-hard ${style.rotateClass}`}>
                      <div className="flex items-center gap-4 mb-4">
                        <div className={`w-12 h-12 rounded-xl border-4 border-black flex items-center justify-center ${style.iconBgClass} shrink-0`}>
                          {style.icon}
                        </div>
                        <h3 className="font-display font-black text-2xl uppercase tracking-tight text-slate-900 dark:text-white">
                          {style.name}
                        </h3>
                      </div>
                      
                      <div className={`aspect-square rounded-sticker border-4 border-black ${style.bgClass} mb-4 overflow-hidden relative`}>
                        <img
                          alt={`${style.name} Style`}
                          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                          src={style.img}
                          loading="lazy"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dot Indicators */}
            <div className="flex items-center justify-center gap-3 mt-8">
              {STYLE_CARDS.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => selectStyle(idx)}
                  className={`transition-all duration-300 rounded-full border-2 border-black ${
                    idx === styleIdx
                      ? 'w-8 h-4 bg-primary shadow-[2px_2px_0_0_#000]'
                      : 'w-4 h-4 bg-white dark:bg-slate-700 hover:bg-secondary'
                  }`}
                  aria-label={`Go to style ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* How To Play */}
        <section className="bg-secondary border-4 border-black rounded-custom p-8 mb-16 relative overflow-hidden shadow-hard">
          <div className="absolute inset-0 bg-dots opacity-20 text-white"></div>
          <div className="absolute -bottom-6 -right-6 opacity-20">
            <span className="material-symbols-rounded text-[140px] text-black">🖨️</span>
          </div>
          <h2 className="font-display text-4xl font-black mb-12 text-center uppercase tracking-tighter italic relative z-10 text-slate-900">How to play</h2>
          <div className="space-y-12 relative z-10">
            {STEPS.map((step) => (
              <div key={step.number} className="flex gap-6 items-center">
                <div className={`flex-shrink-0 w-14 h-14 ${step.bgClass} border-4 border-black rounded-2xl flex items-center justify-center font-display text-3xl font-black shadow-hard ${step.rotateClass} ${step.textClass}`}>
                  {step.number}
                </div>
                <div>
                  <h4 className="font-display font-black text-2xl mb-1 text-black">{step.title}</h4>
                  <p className="text-black/80 font-bold leading-tight">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Reviews Carousel */}
        <section className="mb-16">
          <div className="flex items-center justify-center gap-4 mb-12">
            <span className="w-10 h-2 bg-black rounded-full"></span>
            <h2 className="font-display text-3xl font-black uppercase italic text-slate-900 dark:text-white">What They Say</h2>
            <span className="w-10 h-2 bg-black rounded-full"></span>
          </div>

          {/* Carousel wrapper */}
          <div className="relative">
            {/* Arrow buttons */}
            <button
              onClick={prevReview}
              className="absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white dark:bg-slate-800 border-4 border-black rounded-full flex items-center justify-center shadow-hard hover:bg-secondary transition-colors active:translate-y-[calc(-50%+2px)] active:shadow-none"
              aria-label="Previous review"
            >
              <ChevronLeft className="w-6 h-6 text-slate-900 dark:text-slate-100" />
            </button>
            <button
              onClick={nextReview}
              className="absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white dark:bg-slate-800 border-4 border-black rounded-full flex items-center justify-center shadow-hard hover:bg-secondary transition-colors active:translate-y-[calc(-50%+2px)] active:shadow-none"
              aria-label="Next review"
            >
              <ChevronRight className="w-6 h-6 text-slate-900 dark:text-slate-100" />
            </button>

            {/* Cards */}
            <div className="pt-8 px-2">
              {REVIEWS.map((review, idx) => (
                <div
                  key={idx}
                  className={`transition-all duration-500 ease-in-out ${
                    idx === reviewIdx ? 'block opacity-100' : 'hidden opacity-0'
                  }`}
                >
                  <div className={`relative bg-white dark:bg-slate-800 p-8 rounded-sticker border-4 border-black shadow-hard ${review.rotate}`}>
                    <div className={`absolute -top-6 left-6 ${review.tagColor} text-slate-900 border-4 border-black px-5 py-2 rounded-full font-black text-sm rotate-[-4deg] shadow-hard`}>
                      {review.tag}
                    </div>
                    <p className="text-lg font-black text-slate-800 dark:text-slate-100 mb-6 leading-tight italic pt-4">
                      {review.text}
                    </p>
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 border-4 border-black rounded-full overflow-hidden rotate-6 shadow-hard flex-shrink-0">
                        <img
                          alt={review.name}
                          className="w-full h-full object-cover"
                          src={review.img}
                          loading="lazy"
                        />
                      </div>
                      <div>
                        <p className="font-display font-black text-lg text-slate-900 dark:text-slate-100">{review.name}</p>
                        <div className="flex text-secondary">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star
                              key={i}
                              className={`w-5 h-5 drop-shadow-[1px_1px_0_#000] ${i <= review.stars ? 'fill-current' : 'opacity-30'}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Dot indicators */}
            <div className="flex items-center justify-center gap-3 mt-8">
              {REVIEWS.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setReviewIdx(idx)}
                  className={`transition-all duration-300 rounded-full border-2 border-black ${
                    idx === reviewIdx
                      ? 'w-8 h-4 bg-primary shadow-[2px_2px_0_0_#000]'
                      : 'w-4 h-4 bg-white dark:bg-slate-700 hover:bg-secondary'
                  }`}
                  aria-label={`Go to review ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Toast notification */}
        {toast && (
          <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-[100] bg-black text-white text-sm font-black px-5 py-3 rounded-full border-2 border-white shadow-hard flex items-center gap-2 whitespace-nowrap animate-fade-in">
            <Check className="w-4 h-4 text-secondary" />
            {toast}
          </div>
        )}

        <footer className="text-center py-12 border-t-4 border-black bg-white dark:bg-slate-900 -mx-6 px-6 relative">
          <div className="flex justify-center gap-6 mb-10">
            <button onClick={handleShare} className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100">
              <Share2 className="w-8 h-8" />
            </button>
            <button onClick={() => setShowContact(true)} className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100">
              <MessageCircle className="w-8 h-8" />
            </button>
            <a className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100" href="mailto:official@pawpeel.com?subject=PawPeel%20Support">
              <Mail className="w-8 h-8" />
            </a>
          </div>
          <p className="text-sm font-black uppercase tracking-widest mb-2 text-slate-900 dark:text-slate-100">Made with 🐾 in the PawPeel Studio</p>
          <p className="text-xs text-slate-500 font-bold">© 2024 PawPeel. Keep Pawsing.</p>
        </footer>
      </main>

      {/* Floating CTA for mobile - visible only when scrolling down past header in a real scenario, but kept fixed here for simplicity */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md px-6 py-6 z-50 pointer-events-none lg:hidden">
        <div className="pointer-events-auto relative">
          <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-black text-white px-5 py-2 rounded-full text-xs font-black whitespace-nowrap border-2 border-white shadow-hard after:content-[''] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-black">
            READY TO STICK? 🌈
          </div>
          <button
            onClick={onStart}
            className="w-full h-18 bg-accent text-black border-4 border-black rounded-sticker shadow-[8px_8px_0_0_#000] font-display font-black text-xl flex items-center justify-center gap-3 active:translate-y-1 active:shadow-none transition-all relative overflow-hidden py-4"
          >
            <div className="absolute inset-0 bg-dots opacity-20 text-white"></div>
            <PlusCircle className="w-8 h-8 relative z-10" />
            <span className="relative z-10">CREATE YOUR STICKER</span>
          </button>
        </div>
      </div>

      {/* Background decorations */}
      <div className="fixed top-32 right-10 w-4 h-4 rounded-full bg-secondary border-2 border-black rotate-45 pointer-events-none z-0"></div>
      <div className="fixed top-1/2 left-4 w-5 h-5 rounded-sm bg-primary border-2 border-black rotate-12 pointer-events-none z-0"></div>
      <div className="fixed bottom-1/4 right-6 w-4 h-4 rounded-full bg-accent border-2 border-black -rotate-12 pointer-events-none z-0"></div>
      <div className="fixed top-20 left-1/4 w-3 h-3 rounded-full bg-kawaii border-2 border-black pointer-events-none z-0"></div>

      {showContact && <ContactModal onClose={() => setShowContact(false)} />}
    </div>
  );
};

export default LandingPage;
