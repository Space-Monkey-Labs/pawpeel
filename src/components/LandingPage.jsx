import React from 'react';
import { Heart, Star, Sparkles, MessageCircle, Mail, Share2, PlusCircle, Check, Droplets, Sun, Moon } from 'lucide-react';

const STYLE_CARDS = [
  {
    id: 'kawaii',
    name: 'Kawaii',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBvLuEp-0kYjnZc0t55y2K0doMpmLLtiIexvNIe3-N-j8ufeB4TY4_9GogDP6BNcIdWVvU2_KBu2dPF1W43fIzBVesc9ex3ox6c8RX-vuuyBMA_9TNBe32t6glYvIZXpVLJUh_tAGTp_m6zLBTcTcFML_MIjHmiG_hS5_B7su4awzSnqLMnal77LyjowUzUZjA04ZLvH4e-8U9oTzZNK8LpHi_OPg6atcXawubyTziL5jemYQxVti1a8dZfx_XfydcsamDDOMm27tU',
    icon: <Sparkles className="w-4 h-4" />,
    colorClass: 'text-pink-100',
    bgClass: 'bg-pink-100',
    iconBgClass: 'bg-kawaii',
    textClass: 'text-kawaii',
    rotateClass: ''
  },
  {
    id: 'cartoon',
    name: 'Cartoon',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCYodKbopKzlYYz2Lczhol8MKkx32Yz1UgfaZ4Ic0IdE9Hz1mVJksM78cV-UyeVzVVGu51SljLsw2TbCNwQHYUIGEWYn783jeJ6pf07z7CHjJYwP-jNE4LlWvo3jpZjZzWZWFMKZa7kUJYXaKRDm-OzNQwsBr9fqFUGvTsjcTuoXOoziVmK5P7wVoTsyQwz4eKf5h5Sbx6SXS54XxU8KEnCGaPPknRfotc1UfvVfc-iVBST3mpII1j9oLrwWpXXmRFZ20cT79--XXY',
    icon: <span className="material-symbols-rounded text-base">⚡</span>,
    colorClass: 'text-amber-100',
    bgClass: 'bg-amber-100',
    iconBgClass: 'bg-secondary text-black',
    textClass: 'text-orange-600',
    rotateClass: 'rotate-2'
  },
  {
    id: 'minimal',
    name: 'Minimal',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAFzlYNp0JXx4j3B4A1vEcCtIXMT6YpaBqTNd2cBXIkF-A9BYN9I2FPEdFWrwqZIF84VcRqKPxV3BIWVk7g2UWNe7IVsP7VTmEiPjnRprSzpylKKWkreIueRxstj9Rik6e2ddpqQQKN6o4Clvy6PVkwOucQH3Jp0XfpXMQLg8LceAw0VfmfOrMHINtjsU7gUA0I8BB7JwQyWEHrL72634mHBZTofozSSpeQRPCLhRoybEef7H3b_CDdAyNj33JGj84F5DllZmI1bgM',
    icon: <span className="material-symbols-rounded text-base">✿</span>,
    colorClass: 'text-blue-100',
    bgClass: 'bg-blue-100',
    iconBgClass: 'bg-brandBlue text-white',
    textClass: 'text-brandBlue',
    rotateClass: '-rotate-2'
  },
  {
    id: 'lineart',
    name: 'Line Art',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDLEGJbm3zZZvEMOws7ZXcIkDroft8IbsLAaIjKCWRTpP3PfcuZFxNI3Zp-9crLjMRxZyvzSOPLSeQaMcPB2PX50oxHdZY0UhrhC7NPShQspusGVWTVEB6A7uIiD5KIQDPbN-wrsmTwaF0aAIKViz9yj9mKusdB9EI4Zdl7OKmcMTkQOmfxpx69NdtsHBn46HEdAZuEw40OYCAkbt5Mw0VG0FmlLhJMxSpDEyU6vEoOpCkIgFR-TeXb3fUp029VCvRn4TVTUzmKsqc',
    icon: <span className="material-symbols-rounded text-base">✎</span>,
    colorClass: 'text-slate-100',
    bgClass: 'bg-slate-200',
    iconBgClass: 'bg-black text-white',
    textClass: 'text-slate-800 dark:text-slate-300',
    rotateClass: ''
  }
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
              <Check className="w-4 h-4" /> Vinyl
            </span>
            <span className="flex items-center gap-1 bg-white dark:bg-slate-800 px-4 py-2 border-4 border-black rounded-full">
              <Droplets className="w-4 h-4" /> Waterproof
            </span>
          </div>
        </section>

        {/* Styles Grid */}
        <section className="mb-16">
          <div className="flex items-center justify-center gap-4 mb-12">
            <span className="w-10 h-2 bg-black rounded-full"></span>
            <h2 className="font-display text-3xl font-black uppercase italic text-slate-900 dark:text-white">Pick A Style</h2>
            <span className="w-10 h-2 bg-black rounded-full"></span>
          </div>
          <div className="grid grid-cols-2 gap-6">
            {STYLE_CARDS.map((style) => (
              <div key={style.id} className={`pop-card bg-white p-3 rounded-sticker bg-dots ${style.colorClass} ${style.rotateClass}`}>
                <div className={`aspect-square rounded-sticker border-4 border-black ${style.bgClass} mb-4 overflow-hidden relative`}>
                  <img
                    alt={`${style.name} Style`}
                    className="w-full h-full object-cover"
                    src={style.img}
                    loading="lazy"
                  />
                  <div className={`absolute top-2 right-2 ${style.iconBgClass} p-2 rounded-full border-4 border-black`}>
                    {style.icon}
                  </div>
                </div>
                <div className="text-center pb-1">
                  <h3 className={`font-display font-black text-xl ${style.textClass} uppercase tracking-tight`}>{style.name}</h3>
                </div>
              </div>
            ))}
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

        {/* Testimonial */}
        <section className="mb-16">
          <div className="relative bg-white dark:bg-slate-800 p-8 rounded-sticker border-4 border-black shadow-hard">
            <div className="absolute -top-6 left-6 bg-secondary text-slate-900 border-4 border-black px-5 py-2 rounded-full font-black text-sm rotate-[-4deg] shadow-hard">
              HAPPY CUSTOMER!
            </div>
            <p className="text-xl font-black text-slate-800 dark:text-slate-100 mb-8 leading-tight italic">
              "I ordered the Kawaii stickers of my cat, Milo. The quality is unreal! They look so good on my bottle."
            </p>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 border-4 border-black rounded-full overflow-hidden rotate-6 shadow-hard">
                <img
                  alt="Sarah"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAuekq74old1YffFVlc8TIiBHWmMoyehiibUfFv8pYT0DA1Syz4QFz_aW1bsPy8X-hh1k9D2EsbXu5M2XiZ0u8_scye2K0PxCxrmmvsCV9ZjG6n29bAmPWwbFgfsV5Ldfz4nMqiCBwGdW1IO36Jyg_Xw2KzVNCm6ox5fVsvrYCYlnBt6Pc2HLU-HylAuocabS7UggXmASJAaSogSmryxKVq-3YSe0XMW8Tj4HeVpO45apLokdkK24GvxoFtosGH8jmDJGGwsZtS8d4"
                  loading="lazy"
                />
              </div>
              <div>
                <p className="font-display font-black text-xl text-slate-900 dark:text-slate-100">Sarah & Milo</p>
                <div className="flex text-secondary">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="w-6 h-6 fill-current drop-shadow-[1px_1px_0_#000]" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="text-center py-12 border-t-4 border-black bg-white dark:bg-slate-900 -mx-6 px-6 relative">
          <div className="flex justify-center gap-6 mb-10">
            <a className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100" href="#">
              <Share2 className="w-8 h-8" />
            </a>
            <a className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100" href="#">
              <MessageCircle className="w-8 h-8" />
            </a>
            <a className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100" href="#">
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
    </div>
  );
};

export default LandingPage;
