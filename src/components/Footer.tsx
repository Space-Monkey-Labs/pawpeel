import React from 'react';
import type { PageRoute } from './Header';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onOpenContact: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenContact }) => {
  return (
    <footer className="bg-white border-t-2 border-[#1F1815] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-stone-200">
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#1F1815]"
            >
              <img
                src="/images/logo-icon.png"
                alt=""
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain"
              />
              <span>PawPeel</span>
            </button>
            <p className="text-sm text-[#4A403A] max-w-sm leading-relaxed">
              Custom waterproof vinyl sticker sheets illustrated from your pet’s favorite photo.
              Printed, die-cut, and mailed from the PawPeel Studio in the U.S.
            </p>
            <p className="text-xs font-semibold text-[#6A5D55]">
              14-day happiness guarantee · Free U.S. shipping on every order
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Shop</h3>
            <ul className="space-y-2 text-sm text-[#4A403A] font-medium">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Sticker Studio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('howItWorks')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  How it works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('gallery')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Real pet gallery
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Help & Policies</h3>
            <ul className="space-y-2 text-sm text-[#4A403A] font-medium">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('support')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Support & FAQ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenContact}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Contact us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('refund-shipping')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Refund & Shipping
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy-terms')}
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Privacy & Terms
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#1F1815]">Community</h3>
            <ul className="space-y-2 text-sm text-[#4A403A] font-medium">
              <li>
                <a
                  href="https://www.instagram.com/pawpeelstickers/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://www.tiktok.com/@pawpeel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  TikTok
                </a>
              </li>
              <li>
                <a
                  href="mailto:official@updates.pawpeel.com"
                  className="hover:text-[#EF6D55] transition-colors"
                >
                  Email support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6A5D55] font-medium">
          <p>© {new Date().getFullYear()} PawPeel Studio · Space Monkey Labs. Keep Pawsing.</p>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="text-[#6A5D55] hover:text-[#1F1815] underline underline-offset-2 transition-colors"
          >
            Fulfillment portal
          </button>
        </div>
      </div>
    </footer>
  );
};
