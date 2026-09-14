import React, { useState } from 'react'
import { Share2, MessageCircle, Mail, Check } from 'lucide-react'

const Footer = ({ onNavigate, onOpenContact }) => {
  const [toast, setToast] = useState(null)

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  const handleShare = async () => {
    const shareData = {
      title: 'PawPeel – Turn your pets into stickers!',
      text: 'Check out PawPeel! Upload a photo of your pet and get custom vinyl stickers. 🐾',
      url: window.location.href,
    }
    if (navigator.share) {
      try {
        await navigator.share(shareData)
      } catch (err) {
        if (err.name !== 'AbortError') showToast('Could not share.')
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href)
        showToast('Link copied to clipboard! 🔗')
      } catch {
        showToast('Copy this link: ' + window.location.href)
      }
    }
  }

  return (
    <footer className="text-center py-12 pb-24 lg:pb-12 border-t-4 border-black bg-white dark:bg-slate-900 px-6 relative mt-8 z-10">
      <div className="flex justify-center gap-6 mb-8">
        <button
          onClick={handleShare}
          className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100 cursor-pointer"
          title="Share PawPeel"
        >
          <Share2 className="w-8 h-8" />
        </button>
        <button
          onClick={onOpenContact}
          className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100 cursor-pointer"
          title="Contact Support"
        >
          <MessageCircle className="w-8 h-8" />
        </button>
        <a
          href="mailto:official@updates.pawpeel.com?subject=PawPeel%20Support"
          className="w-14 h-14 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl flex items-center justify-center hover:bg-secondary shadow-hard transition-all active:translate-y-1 active:shadow-none text-slate-900 dark:text-slate-100 cursor-pointer"
          title="Email Us"
        >
          <Mail className="w-8 h-8" />
        </a>
      </div>

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 mb-6 text-sm font-black uppercase text-slate-500 dark:text-slate-400">
        <a href="https://www.tiktok.com/@pawpeel" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">TikTok</a>
        <span>•</span>
        <a href="https://www.facebook.com/profile.php?id=61591732273791" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">Facebook</a>
        <span>•</span>
        <a href="https://www.instagram.com/pawpeelstickers/" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">Instagram</a>
      </div>

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 mb-6 text-sm font-black uppercase text-slate-500 dark:text-slate-400">
        <button
          onClick={() => onNavigate?.('privacy-terms')}
          className="hover:text-primary transition-colors cursor-pointer bg-transparent border-none p-0 font-display font-black text-sm uppercase tracking-wide"
        >
          Privacy & Terms
        </button>
        <span>•</span>
        <button
          onClick={() => onNavigate?.('refund-shipping')}
          className="hover:text-primary transition-colors cursor-pointer bg-transparent border-none p-0 font-display font-black text-sm uppercase tracking-wide"
        >
          Refund & Shipping
        </button>
        <span>•</span>
        <button
          onClick={() => onNavigate?.('support')}
          className="hover:text-primary transition-colors cursor-pointer bg-transparent border-none p-0 font-display font-black text-sm uppercase tracking-wide"
        >
          Support FAQ
        </button>
      </div>

      <p className="text-sm font-black uppercase tracking-widest mb-2 text-slate-900 dark:text-slate-100">
        Made with 🐾 in the PawPeel Studio
      </p>
      <p className="text-xs text-slate-500 font-bold">
        © 2026 PawPeel. Keep Pawsing.
      </p>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-[100] bg-black text-white text-sm font-black px-5 py-3 rounded-full border-2 border-white shadow-hard flex items-center gap-2 whitespace-nowrap animate-fade-in">
          <Check className="w-4 h-4 text-secondary" />
          {toast}
        </div>
      )}
    </footer>
  )
}

export default Footer
