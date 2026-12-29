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

  return (
    <div className="sticky top-0 z-40 w-full">
      {promoBanner && (
        <div className="bg-[#FFC83D] text-[#1F1815] border-b-2 border-[#1F1815] text-xs font-bold px-4 h-9 flex items-center justify-center relative">
          <p className="truncate pr-6">{promoBanner}</p>
          <button
            type="button"
            onClick={onDismissPromo}
            aria-label="Dismiss promotion banner"
            className="absolute right-3 p-1 text-[#1F1815]/70 hover:text-[#1F1815] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FFFBF0]/95 backdrop-blur-md border-b-2 border-[#1F1815]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line PawPeel Brand Lockup */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#1F1815] hover:text-[#EF6D55] transition-colors whitespace-nowrap shrink-0"
          >
            <img
              src="/images/logo-icon.png"
              alt=""
              referrerPolicy="no-referrer"
              className="w-7 h-7 object-contain"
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

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onStartStudio();
              }}
              className="btn-paw-primary px-4 py-2 text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Make Stickers
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 text-[#1F1815] rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t-2 border-[#1F1815] bg-[#FFFBF0] px-4 py-3 space-y-1"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  currentPage === item.page
                    ? 'bg-[#FFC83D] text-[#1F1815] border-2 border-[#1F1815]'
                    : 'text-[#1F1815]/80 hover:bg-white hover:text-[#1F1815]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>
    </div>
  );
};
