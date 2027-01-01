import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STICKER_STYLES,
  buildOrderItems,
  getPromoDiscountRate,
  quoteSheets,
} from './catalog';

test('catalog defines all 7 sticker styles with distinct preview PNGs and pastel tints', () => {
  assert.equal(STICKER_STYLES.length, 7);
  const ids = new Set(STICKER_STYLES.map((s) => s.id));
  assert.equal(ids.size, 7);
  for (const style of STICKER_STYLES) {
    assert.ok(style.previewImage.endsWith('.png'));
    assert.ok(style.accentTint.startsWith('#'));
  }
});

test('quoteSheets calculates bundle totals, promo discounts, digital pack, and free shipping', () => {
  const starter = quoteSheets('medium', 1);
  assert.equal(starter.totalCents, 1699);
  assert.equal(starter.shippingCents, 0);
  assert.equal(starter.stickerCount, 9);

  const mixed = quoteSheets('medium', 2, 'SAVE15', true, true);
  assert.equal(mixed.isMixedSizes, true);
  assert.equal(mixed.stickerCount, 29);
  assert.equal(mixed.discountCents, 375);
  assert.equal(mixed.digitalPackCents, 399);
  assert.equal(mixed.totalCents, 2499 - 375 + 399);
});

test('buildOrderItems splits 4-sheet mixed orders cleanly and validates promo codes', () => {
  const split = buildOrderItems('large', 4, true);
  assert.equal(split.isMixedSizes, true);
  assert.deepEqual(split.items, [
    { size: 'large', quantity: 2 },
    { size: 'small', quantity: 2 },
  ]);
  assert.equal(split.stickerCount, 48);
  assert.equal(getPromoDiscountRate('save15'), 0.15);
  assert.equal(getPromoDiscountRate('INVALID'), 0);
});

test('packSummary spells out sheets and inches (no quote-mark sizes)', () => {
  assert.equal(quoteSheets('small', 1).packSummary, '1 sheet · 20 × 2-inch stickers');
  assert.equal(
    quoteSheets('medium', 2, '', false, true).packSummary,
    '1 sheet of 3-inch (9 stickers) + 1 sheet of 2-inch (20 stickers) · 29 stickers'
  );
  assert.equal(
    quoteSheets('medium', 4, '', false, true).packSummary,
    '2 sheets of 3-inch (18 stickers) + 2 sheets of 2-inch (40 stickers) · 58 stickers'
  );
  assert.ok(!quoteSheets('large', 4).packSummary.includes('"'));
});

test('quoteSheets applies fixed-total promo overrides across bundles and digital pack with $0.50 floor', () => {
  const override = {
    code: 'LIVE50-TEST',
    kind: 'fixed_total' as const,
    fixedTotalCents: 50,
  };
  const twoSheetWithDigital = quoteSheets('medium', 2, 'LIVE50-TEST', true, true, override);
  assert.equal(twoSheetWithDigital.subtotalCents, 2499);
  assert.equal(twoSheetWithDigital.digitalPackCents, 399);
  assert.equal(twoSheetWithDigital.totalCents, 50);
  assert.equal(twoSheetWithDigital.discountCents, 2499 + 399 - 50);

  // Enforces Stripe 50-cent USD minimum even if a lower value is passed
  const belowMin = quoteSheets('small', 1, 'LIVE50-TEST', false, false, {
    code: 'LIVE50-TEST',
    kind: 'fixed_total',
    fixedTotalCents: 2,
  });
  assert.equal(belowMin.totalCents, 50);
  assert.equal(belowMin.discountCents, 1699 - 50);

  // Does not apply if promoCode does not match override code
  const mismatched = quoteSheets('small', 1, 'OTHER', false, false, override);
  assert.equal(mismatched.totalCents, 1699);
  assert.equal(mismatched.discountCents, 0);
});

