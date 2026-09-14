import assert from 'node:assert/strict';
import { SIZES, BUNDLES, quoteSheets } from './src/utils/catalog.js';
import { getPromoDiscountRate } from './src/utils/tracking.js';
import { execFileSync } from 'node:child_process';
for (const size of SIZES) for (const bundle of BUNDLES) {
 const q = quoteSheets(size.id, bundle.sheets);
 const server = JSON.parse(execFileSync('python',['-c',`import json,sys;sys.path.insert(0,'backend');from pricing import quote_order;print(json.dumps(quote_order([{'size':'${size.id}','quantity':${bundle.sheets}}])))`],{encoding:'utf8'}));
 assert.equal(Math.round(q.total * 100), server.totalCents);
 assert.equal(q.stickerCount, server.stickerCount);
 assert.equal(Math.round(q.shipping * 100), server.shippingCents);
}
assert.equal(getPromoDiscountRate('PAWTEST'), 0);
assert.equal(getPromoDiscountRate('FAKE30'), 0);
assert.equal(getPromoDiscountRate('SAVE15'), .15);
assert.throws(() => quoteSheets('medium', 2));
console.log('All 9 frontend/backend variants match; invalid bundles and public test codes rejected.');
