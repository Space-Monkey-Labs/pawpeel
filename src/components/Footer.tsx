import React from 'react';
import type { PageRoute } from './Header';
import { MARKETING_PAGE_LIST } from '../utils/seoPages';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onNavigatePath?: (path: string) => void;
  onOpenContact: () => void;
  extraBottomSpace?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onNavigatePath,
  onOpenContact,
  extraBottomSpace = false,
}) => {
  const handlePathClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigatePath) {
      e.preventDefault();
      onNavigatePath(path);
    }
  };

  return (
    <footer
      className={`bg-white border-t-2 border-[#1F1815] mt-auto ${
        extraBottomSpace ? 'pb-20 lg:pb-0' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-7 sm:gap-8 pb-8 sm:pb-10 border-b border-stone-200">
          <div className="col-span-2 md:col-span-4 space-y-2.5 sm:space-y-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#1F1815]"
            >
              <img
                src="/images/logo-icon.png"
                alt=""
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain"
              />
              <span>PawPeel</span>
            </a>
            <p className="text-sm text-[#4A403A] max-w-sm leading-relaxed">
              Custom waterproof vinyl sticker sheets illustrated from your pet’s favorite photo.
              Printed, die-cut, and mailed from the PawPeel Studio in the U.S.
            </p>
            <p className="text-xs font-semibold text-[#6A5D55]">
              14-day happiness guarantee · Free U.S. shipping on every order
            </p>
          </div>

          <div className="col-span-1 md:col-span-2 space-y-2">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Shop</h3>
            <ul className="space-y-1 text-sm text-[#4A403A] font-medium">
              <li>
                <a
                  href="/create"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('studio');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Sticker Studio
                </a>
              </li>
              <li>
                <a
                  href="/how-it-works"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('howItWorks');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  How it works
                </a>
              </li>
              <li>
                <a
                  href="/gallery"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('gallery');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Real pet gallery
                </a>
              </li>
            </ul>
          </div>

          <div className="col-span-1 md:col-span-2 space-y-2">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Collections</h3>
            <ul className="space-y-1 text-sm text-[#4A403A] font-medium">
              {MARKETING_PAGE_LIST.map((page) => (
                <li key={page.slug}>
                  <a
                    href={page.canonicalPath}
                    onClick={(e) => handlePathClick(e, page.canonicalPath)}
                    className="hover:text-[#EF6D55] transition-colors py-0.5 min-h-[32px] inline-flex items-center leading-snug"
                  >
                    {page.navLabel}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-1 md:col-span-2 space-y-2">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Help &amp; Policies</h3>
            <ul className="space-y-1 text-sm text-[#4A403A] font-medium">
              <li>
                <a
                  href="/support"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('support');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Support &amp; FAQ
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenContact}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Contact us
                </button>
              </li>
              <li>
                <a
                  href="/refund-shipping"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('refund-shipping');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Refund &amp; Shipping
                </a>
              </li>
              <li>
                <a
                  href="/privacy-terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('privacy-terms');
                  }}
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Privacy &amp; Terms
                </a>
              </li>
            </ul>
          </div>

          <div className="col-span-1 md:col-span-2 space-y-2">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Community</h3>
            <ul className="space-y-1 text-sm text-[#4A403A] font-medium">
              <li>
                <a
                  href="https://www.instagram.com/pawpeelstickers/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://www.tiktok.com/@pawpeel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  TikTok
                </a>
              </li>
              <li>
                <a
                  href="mailto:official@updates.pawpeel.com"
                  className="hover:text-[#EF6D55] transition-colors py-1 min-h-[36px] inline-flex items-center"
                >
                  Email support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 sm:pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6A5D55] font-medium text-center sm:text-left">
          <p>© {new Date().getFullYear()} PawPeel Studio · Space Monkey Labs. Keep Pawsing.</p>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="text-[#6A5D55] hover:text-[#1F1815] underline underline-offset-2 transition-colors py-1 min-h-[36px]"
          >
            Fulfillment portal
          </button>
        </div>
      </div>
    </footer>
  );
};
