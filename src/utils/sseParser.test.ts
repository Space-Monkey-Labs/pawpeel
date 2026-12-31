import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGenerationHttpError,
  mergeGenerationProgress,
  parseSseChunk,
  tickSmoothProgress,
} from './sseParser';

test('parseSseChunk handles split frames, CRLF, complete events, and error events', () => {
  const chunk1 =
    'data: {"step":"uploading","message":"Uploading photo...","progress":20}\r\n\r\ndata: {"step":"gen';
  const r1 = parseSseChunk('', chunk1);
  assert.equal(r1.events.length, 1);
  assert.equal(r1.events[0].step, 'uploading');
  assert.equal(r1.events[0].progress, 20);
  assert.equal(r1.remainder, 'data: {"step":"gen');

  const chunk2 =
    'erating","message":"Generating Tactical sticker...","progress":60}\n\ndata: {"step":"complete","message":"Done!","progress":100,"image":"data:image/png;base64,abc","image_url":"https://storage.googleapis.com/pawpeel/test.png"}';
  const r2 = parseSseChunk(r1.remainder, chunk2, true);
  assert.equal(r2.events.length, 2);
  assert.equal(r2.events[0].step, 'generating');
  assert.equal(r2.events[1].step, 'complete');
  assert.equal(r2.events[1].image, 'data:image/png;base64,abc');
  assert.equal(r2.events[1].image_url, 'https://storage.googleapis.com/pawpeel/test.png');
  assert.equal(r2.remainder, '');
});

test('formatGenerationHttpError formats 502/503/504, 429, and server detail messages cleanly', () => {
  const err502 = formatGenerationHttpError(502, 'Application failed to respond');
  assert.match(err502, /HTTP 502/);
  assert.match(err502, /sticker generator/i);

  const err429 = formatGenerationHttpError(429, 'Too many image generation requests.');
  assert.equal(err429, 'Too many image generation requests.');

  const err422 = formatGenerationHttpError(422, 'Gemini returned no image.');
  assert.equal(err422, 'Gemini returned no image.');
});

test('mergeGenerationProgress stays monotonic and tickSmoothProgress caps cleanly at 82%', () => {
  let state = { step: 'starting', message: 'Preparing your pet photo...', progress: 12 };
  for (let i = 0; i < 30; i += 1) {
    state = tickSmoothProgress(state);
  }
  assert.equal(state.progress, 82);
  assert.match(state.message, /vinyl border/i);

  // Incoming lower server event (e.g. 48%) should update step/message without sliding the bar backwards
  const merged = mergeGenerationProgress(state, {
    step: 'generating',
    message: 'Generating Tactical sticker...',
    progress: 48,
  });
  assert.equal(merged.progress, 82);
  assert.equal(merged.step, 'generating');
  assert.equal(merged.message, 'Generating Tactical sticker...');

  // Final server complete event advances to 100%
  const done = mergeGenerationProgress(merged, {
    step: 'complete',
    message: 'Done!',
    progress: 100,
  });
  assert.equal(done.progress, 100);
});

