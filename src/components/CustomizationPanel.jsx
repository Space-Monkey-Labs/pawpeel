import React from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { SIZES, BUNDLES, quoteSheets } from '../utils/catalog'

export default function CustomizationPanel({ onNext, onBack, uploadedImage, selectedStyle, customization, setCustomization }) {
  const sizeId = customization.size || 'medium'
  const sheets = customization.quantity || 1
  const quote = quoteSheets(sizeId, sheets)
  const choose = (changes) => setCustomization(prev => ({ ...prev, ...changes }))
  return <div className="space-y-8">
    <div className="text-center">
      <h2 className="text-4xl font-display font-black uppercase">Build your sticker sheets</h2>
      <p className="mt-3 text-lg">One pet. One style. Your favorite face on every sticker.</p>
    </div>
    <div className="grid lg:grid-cols-2 gap-8">
      <div className="space-y-4">
        <div className="aspect-square bg-white border-4 border-black rounded-custom shadow-hard p-8 flex items-center justify-center">
          {uploadedImage && <img src={uploadedImage} alt="Your approved sticker artwork" className="max-h-full max-w-full object-contain" />}
        </div>
        <p className="font-bold text-center">{selectedStyle?.name || 'Custom'} style · Same artwork repeated on every sheet</p>
        <p className="text-sm text-center">Artwork preview. Sticker shapes vary; size is measured along the longest edge.</p>
      </div>
      <div className="space-y-6">
        <section>
          <h3 className="text-xl font-display font-black mb-3">1. Choose sticker size</h3>
          <div className="grid grid-cols-3 gap-3">{SIZES.map(size => <button key={size.id} aria-pressed={sizeId === size.id} onClick={() => choose({ size: size.id })}
            className={`p-3 border-4 rounded-xl text-center ${sizeId === size.id ? 'border-black bg-secondary text-black shadow-hard' : 'border-slate-300'}`}>
            <strong className="block text-2xl">{size.size}</strong><span className="block text-sm">{size.stickersPerSheet} stickers<br />per sheet</span>
          </button>)}</div>
        </section>
        <section>
          <h3 className="text-xl font-display font-black mb-3">2. Choose your sheets</h3>
          <div className="space-y-3">{BUNDLES.map(bundle => <button key={bundle.sheets} aria-pressed={sheets === bundle.sheets} onClick={() => choose({ quantity: bundle.sheets })}
            className={`w-full p-4 rounded-xl border-4 text-left flex justify-between gap-3 ${sheets === bundle.sheets ? 'border-black bg-secondary text-black shadow-hard' : 'border-slate-300'}`}>
            <span><strong className="block">{bundle.name} — {bundle.sheets} sheet{bundle.sheets > 1 ? 's' : ''} {sheets === bundle.sheets && <Check className="inline w-4" />}</strong>
              <span className="text-sm">{bundle.sheets * quote.size.stickersPerSheet} stickers · {bundle.sheets >= 3 ? 'Free U.S. shipping' : '$2.99 U.S. shipping'}</span></span>
            <span className="text-right"><strong className="block">${(bundle.cents / 100).toFixed(2)}</strong><span className="text-xs">${(bundle.cents / 100 / bundle.sheets).toFixed(2)}/sheet</span></span>
          </button>)}</div>
        </section>
        <div className="border-4 border-black rounded-xl p-5 space-y-2">
          <p className="font-bold">{sheets} sheet{sheets > 1 ? 's' : ''} · {quote.stickerCount} × {quote.size.size} stickers</p>
          <div className="flex justify-between"><span>Sheets</span><span>${quote.subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>U.S. standard letter shipping</span><span>{quote.shipping ? '$2.99' : 'FREE'}</span></div>
          <div className="flex justify-between text-xl font-black border-t-2 pt-2"><span>Total before any promo</span><span>${quote.total.toFixed(2)}</span></div>
          <p className="text-sm">Letter tracking updates sent to your email.</p>
        </div>
      </div>
    </div>
    <div className="flex justify-between gap-4"><button onClick={onBack} className="btn-secondary flex items-center gap-2"><ArrowLeft />Back</button>
      <button onClick={onNext} className="btn-primary flex items-center gap-2">Approve artwork & checkout<ArrowRight /></button></div>
  </div>
}
