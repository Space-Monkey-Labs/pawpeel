import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAuthoritativeOrderCents,
  validateOrderItems,
  validateShippingDetails,
} from './orderPricing.ts';

test('calculateAuthoritativeOrderCents matches catalog bundle prices, promo discounts, and digital pack', () => {
  const twoSheetsMixed = calculateAuthoritativeOrderCents({
    items: [
      { size: '3"', quantity: 1 },
      { size: '2"', quantity: 1 },
    ],
    promoCode: 'SAVE15',
    digitalPack: true,
  });

  assert.equal(twoSheetsMixed.totalSheets, 2);
  assert.equal(twoSheetsMixed.subtotalCents, 2499);
  assert.equal(twoSheetsMixed.discountCents, 375);
  assert.equal(twoSheetsMixed.digitalPackCents, 399);
  assert.equal(twoSheetsMixed.totalCents, 2523);
});

test('validateOrderItems rejects invalid sizes, zero quantities, and excessive quantities', () => {
  assert.throws(() => validateOrderItems([]), /between 1 and 10/);
  assert.throws(() => validateOrderItems([{ size: '9"', quantity: 1 }]), /Unsupported sticker size/);
  assert.throws(() => validateOrderItems([{ size: '3"', quantity: 0 }]), /whole number/);
  assert.throws(() => validateOrderItems([{ size: '3"', quantity: 25 }]), /whole number/);

  const valid = validateOrderItems([{ size: '3"', quantity: 2 }]);
  assert.deepEqual(valid, [{ size: '3"', quantity: 2 }]);
});

test('validateShippingDetails enforces required U.S. fields cleanly', () => {
  const ok = validateShippingDetails({
    fullName: 'Jordan Taylor',
    email: 'jordan@example.com',
    address: '123 Oak Street',
    city: 'Austin',
    state: 'tx',
    zip: '78701',
  });
  assert.equal(ok.state, 'TX');
  assert.equal(ok.country, 'US');

  assert.throws(
    () =>
      validateShippingDetails({
        fullName: 'Jordan',
        email: 'not-an-email',
        address: '123 Oak',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
      }),
    /valid email/
  );
  assert.throws(
    () =>
      validateShippingDetails({
        fullName: 'Jordan',
        email: 'jordan@example.com',
        address: '123 Oak',
        city: 'Austin',
        state: 'TEXAS',
        zip: '78701',
      }),
    /2-letter U\.S\. state/
  );
});
