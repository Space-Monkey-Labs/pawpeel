import test from 'node:test';
import assert from 'node:assert/strict';
import { createCheckoutEventId } from './tracking.ts';

test('createCheckoutEventId returns unique sanitizeable ic_ IDs', () => {
  const a = createCheckoutEventId();
  const b = createCheckoutEventId();
  assert.match(a, /^ic_[A-Za-z0-9_-]{8,80}$/);
  assert.notEqual(a, b);
});
