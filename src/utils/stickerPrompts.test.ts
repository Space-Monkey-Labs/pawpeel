import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STYLE_GENERATION_PROMPTS,
  buildStickerPrompt,
  normalizeMimeType,
  normalizePetType,
} from './stickerPrompts';
import { STICKER_STYLES } from './catalog';

test('every catalog sticker style has a matching generation prompt', () => {
  for (const style of STICKER_STYLES) {
    assert.ok(STYLE_GENERATION_PROMPTS[style.id], `Missing prompt for ${style.id}`);
    const dogPrompt = buildStickerPrompt(style.id, 'dog');
    const catPrompt = buildStickerPrompt(style.id, 'cat');
    assert.ok(dogPrompt?.includes('dog'));
    assert.ok(catPrompt?.includes('cat'));
    assert.ok(dogPrompt?.includes('transparent background'));
  }
  assert.equal(buildStickerPrompt('nonexistent', 'dog'), null);
});

test('normalizes pet types and image mime types safely', () => {
  assert.equal(normalizePetType('cat'), 'cat');
  assert.equal(normalizePetType('dog'), 'dog');
  assert.equal(normalizePetType('hamster'), 'dog');
  assert.equal(normalizeMimeType('image/jpg'), 'image/jpeg');
  assert.equal(normalizeMimeType('image/png'), 'image/png');
  assert.equal(normalizeMimeType('image/webp'), 'image/webp');
  assert.equal(normalizeMimeType('application/octet-stream'), 'image/jpeg');
});
