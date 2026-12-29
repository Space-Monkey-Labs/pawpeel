import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SIZES, BUNDLES, quoteSheets, getPromoDiscountRate } from './src/utils/catalog.ts';

function quoteServer(items, promo = '', digitalPack = false) {
  const py = `import json,sys;sys.path.insert(0,'backend');from pricing import quote_order;print(json.dumps(quote_order(${JSON.stringify(items)}, ${JSON.stringify(promo)}, digital_pack=${digitalPack ? 'True' : 'False'})))`;
  return JSON.parse(execFileSync('python', ['-c', py], { encoding: 'utf8' }));
}

for (const size of SIZES) {
  for (const bundle of BUNDLES) {
    for (const mixSizes of bundle.supportsMixSizes ? [false, true] : [false]) {
      for (const digitalPack of [false, true]) {
        for (const promo of ['', 'SAVE15']) {
          const q = quoteSheets(size.id, bundle.sheets, promo, digitalPack, mixSizes);
          const server = quoteServer(q.items, promo, digitalPack);
          assert.equal(q.totalCents, server.totalCents);
          assert.equal(q.stickerCount, server.stickerCount);
          assert.equal(q.shippingCents, server.shippingCents);
          assert.equal(q.digitalPackCents, server.digitalPackCents);
          assert.equal(q.discountCents, server.discountCents);
        }
      }
    }
  }
}

assert.equal(getPromoDiscountRate('PAWTEST'), 0);
assert.equal(getPromoDiscountRate('FAKE30'), 0);
assert.equal(getPromoDiscountRate('SAVE15'), 0.15);
console.log('All sheets-v2 frontend/backend variants (single, mixed, digitalPack, promos) match.');
