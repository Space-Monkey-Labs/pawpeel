import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type PageRoute =
  | 'home'
  | 'studio'
  | 'checkout'
  | 'howItWorks'
  | 'gallery'
  | 'support'
  | 'refund-shipping'
  | 'privacy-terms'
  | 'admin';

interface HeaderProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  onStartStudio: () => void;
  promoBanner: string | null;
  onDismissPromo: () => void;
}

const NAV_ITEMS: { label: string; page: PageRoute }[] = [
  { label: 'How it works', page: 'howItWorks' },
  { label: 'Gallery', page: 'gallery' },
  { label: 'Support', page: 'support' },
  { label: 'Shipping', page: 'refund-shipping' },
];

export const Header: React.FC<HeaderProps> = ({
  currentPage,
  onNavigate,
  onStartStudio,
  promoBanner,
  onDismissPromo,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: PageRoute) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  // On Studio & Checkout, let the header scroll naturally on mobile so the sticky bottom thumb bar
  // stays well under the 15% mobile sticky surface budget and leaves >90% of the screen for creation/checkout.
  const isFunnelPage = currentPage === 'studio' || currentPage === 'checkout';

  return (
    <div className={`${isFunnelPage ? 'lg:sticky lg:top-0' : 'sticky top-0'} z-40 w-full`}>
      {promoBanner && (
        <div className="bg-[#FFC83D] text-[#1F1815] border-b-2 border-[#1F1815] text-[11px] sm:text-xs font-bold px-4 min-h-[32px] py-1 flex items-center justify-center relative">
          <p className="truncate pr-7">{promoBanner}</p>
          <button
            type="button"
            onClick={onDismissPromo}
            aria-label="Dismiss promotion banner"
            className="absolute right-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#1F1815]/70 hover:text-[#1F1815] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FFFBF0]/95 backdrop-blur-md border-b-2 border-[#1F1815]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Single-line PawPeel Brand Lockup */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="inline-flex items-center gap-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1F1815] hover:text-[#EF6D55] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <img
              src="/images/logo-icon.png"
              alt=""
              referrerPolicy="no-referrer"
              className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
            />
            <span>PawPeel</span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const active = currentPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNav(item.page)}
                  className={`text-sm font-bold transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    active
                      ? 'text-[#EF6D55] border-[#EF6D55]'
                      : 'text-[#1F1815]/80 border-transparent hover:text-[#1F1815] hover:border-[#1F1815]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isFunnelPage ? (
              <span className="md:hidden text-xs font-bold text-[#4A403A] whitespace-nowrap">
                {currentPage === 'studio' ? 'Step 1 of 2 · Studio' : 'Step 2 of 2 · Checkout'}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onStartStudio();
              }}
              className={`${
                isFunnelPage ? 'hidden md:inline-flex' : 'inline-flex'
              } items-center justify-center btn-paw-primary px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 min-h-[40px]`}
            >
              Make Stickers
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 text-[#1F1815] rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-[#1F1815]/5 active:bg-[#1F1815]/10 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 top-[56px] z-30 bg-[#1F1815]/25 backdrop-blur-[1px] md:hidden"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Mobile navigation"
              className="relative z-40 md:hidden border-t-2 border-[#1F1815] bg-[#FFFBF0] px-4 py-3 space-y-1.5 shadow-lg animate-fade-up"
            >
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNav(item.page)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-colors min-h-[48px] flex items-center ${
                    currentPage === item.page
                      ? 'bg-[#FFC83D] text-[#1F1815] border-2 border-[#1F1815] shadow-[2px_2px_0_0_#1F1815]'
                      : 'text-[#1F1815]/85 hover:bg-white hover:text-[#1F1815]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              {isFunnelPage && (
                <button
                  type="button"
                  onClick={() => handleNav('home')}
                  className="w-full text-left px-4 py-3 rounded-xl text-sm font-bold text-[#4A403A] hover:bg-white min-h-[48px] flex items-center"
                >
                  Back to Home
                </button>
              )}
            </nav>
          </>
        )}
      </header>
    </div>
  );
};
