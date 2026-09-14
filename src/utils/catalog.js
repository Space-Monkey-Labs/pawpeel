export const CATALOG_VERSION = 'sheets-v1'
export const SIZES = [
  { id: 'small', name: '2-inch', size: '2"', inches: 2, stickersPerSheet: 20, price: 14.99 },
  { id: 'medium', name: '3-inch', size: '3"', inches: 3, stickersPerSheet: 9, price: 14.99 },
  { id: 'large', name: '4-inch', size: '4"', inches: 4, stickersPerSheet: 4, price: 14.99 },
]
export const BUNDLES = [
  { sheets: 1, name: 'Starter', cents: 1499 },
  { sheets: 3, name: 'Signature', cents: 2999 },
  { sheets: 5, name: 'Collector', cents: 4499 },
]
export function quoteSheets(sizeId, sheets) {
  const size = SIZES.find(s => s.id === sizeId)
  const bundle = BUNDLES.find(b => b.sheets === sheets)
  if (!size || !bundle) throw new Error('Choose a valid sticker size and 1, 3, or 5 sheets.')
  const shippingCents = sheets >= 3 ? 0 : 299
  return { size, bundle, stickerCount: sheets * size.stickersPerSheet,
    subtotal: bundle.cents / 100, shipping: shippingCents / 100,
    total: (bundle.cents + shippingCents) / 100 }
}
