import test from 'node:test';
import assert from 'node:assert/strict';
import { createCheckoutEventId, resolveAutoPromoCode } from './tracking.ts';

test('createCheckoutEventId returns unique sanitizeable ic_ IDs', () => {
  const a = createCheckoutEventId();
  const b = createCheckoutEventId();
  assert.match(a, /^ic_[A-Za-z0-9_-]{8,80}$/);
  assert.notEqual(a, b);
});

test('resolveAutoPromoCode auto-applies SAVE15 for Facebook, Instagram, and Meta ad UTMs', () => {
  for (const utmSource of ['facebook', 'fb', 'instagram', 'ig', 'meta', 'FB_ADS', 'Meta_Ads']) {
    assert.equal(resolveAutoPromoCode({ utmSource }), 'SAVE15');
  }
  assert.equal(resolveAutoPromoCode({ utmSource: 'google' }), null);
  assert.equal(resolveAutoPromoCode({ rawRef: 'creator123' }), 'SAVE15');
});

test('resolveAutoPromoCode respects explicit promo codes and NONE opt-out', () => {
  assert.equal(resolveAutoPromoCode({ rawPromo: 'PAW15', utmSource: 'facebook' }), 'PAW15');
  assert.equal(resolveAutoPromoCode({ rawPromo: '15%', utmSource: 'google' }), 'SAVE15');
  assert.equal(resolveAutoPromoCode({ rawPromo: 'NONE', utmSource: 'facebook' }), null);
  assert.equal(resolveAutoPromoCode({ rawPromo: '0', utmSource: 'meta' }), null);
});
