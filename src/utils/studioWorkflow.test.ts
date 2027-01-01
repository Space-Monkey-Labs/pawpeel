import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getGenerateButtonState,
  getPrimaryStudioAction,
  getStudioProgressFlags,
  getStudioStage,
} from './studioWorkflow';

test('fresh studio state starts at needs_photo with no style pre-selected', () => {
  const stage = getStudioStage({
    hasPhoto: false,
    isSampleMode: false,
    selectedStyleId: null,
    hasGeneratedForSelectedStyle: false,
    isGenerating: false,
  });
  assert.equal(stage, 'needs_photo');

  const progress = getStudioProgressFlags({
    hasPhoto: false,
    isSampleMode: false,
    selectedStyleId: null,
    hasGeneratedForSelectedStyle: false,
  });
  assert.deepEqual(progress, { step1Done: false, step2Done: false, activeStep: 1 });
});

test('uploading a photo with no style moves to needs_style instead of generating', () => {
  const stage = getStudioStage({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: null,
    hasGeneratedForSelectedStyle: false,
    isGenerating: false,
  });
  assert.equal(stage, 'needs_style');

  const genBtn = getGenerateButtonState({
    hasPhoto: true,
    selectedStyleName: null,
    hasCustomGenerated: false,
    isGenerating: false,
  });
  assert.equal(genBtn.mode, 'needs_style');
  assert.equal(genBtn.disabled, true);

  const primary = getPrimaryStudioAction({
    stage,
    selectedStyleName: null,
    totalFormatted: '24.99',
  });
  assert.equal(primary.kind, 'select_style');
  assert.equal(primary.isPrimaryEmphasis, false);
});

test('selecting a style after upload transitions to ready_to_generate with explicit Generate button', () => {
  const stage = getStudioStage({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: 'hypebeast',
    hasGeneratedForSelectedStyle: false,
    isGenerating: false,
  });
  assert.equal(stage, 'ready_to_generate');

  const genBtn = getGenerateButtonState({
    hasPhoto: true,
    selectedStyleName: 'Hypebeast',
    hasCustomGenerated: false,
    isGenerating: false,
  });
  assert.equal(genBtn.mode, 'generate');
  assert.equal(genBtn.disabled, false);
  assert.equal(genBtn.label, 'Generate Hypebeast Sticker');

  const primary = getPrimaryStudioAction({
    stage,
    selectedStyleName: 'Hypebeast',
    totalFormatted: '24.99',
  });
  assert.equal(primary.kind, 'generate');
  assert.equal(primary.mobileLabel, 'Generate Hypebeast');
  assert.equal(primary.isPrimaryEmphasis, false);
});

test('pre-selecting a style before upload still requires photo before generating', () => {
  const stage = getStudioStage({
    hasPhoto: false,
    isSampleMode: false,
    selectedStyleId: 'tactical',
    hasGeneratedForSelectedStyle: false,
    isGenerating: false,
  });
  assert.equal(stage, 'needs_photo');

  const genBtn = getGenerateButtonState({
    hasPhoto: false,
    selectedStyleName: 'Tactical',
    hasCustomGenerated: false,
    isGenerating: false,
  });
  assert.equal(genBtn.mode, 'needs_photo');
  assert.equal(genBtn.disabled, false);
});

test('generating state disables actions cleanly', () => {
  const stage = getStudioStage({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: 'kawaii',
    hasGeneratedForSelectedStyle: false,
    isGenerating: true,
  });
  assert.equal(stage, 'generating');

  const genBtn = getGenerateButtonState({
    hasPhoto: true,
    selectedStyleName: 'Kawaii',
    hasCustomGenerated: false,
    isGenerating: true,
  });
  assert.equal(genBtn.mode, 'generating');
  assert.equal(genBtn.disabled, true);

  const primary = getPrimaryStudioAction({
    stage,
    selectedStyleName: 'Kawaii',
    totalFormatted: '24.99',
  });
  assert.equal(primary.kind, 'generating');
  assert.equal(primary.disabled, true);
});

test('after explicit generation completes, studio unlocks checkout and Step 2 becomes regenerate', () => {
  const stage = getStudioStage({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: 'retro',
    hasGeneratedForSelectedStyle: true,
    isGenerating: false,
  });
  assert.equal(stage, 'ready_to_checkout');

  const genBtn = getGenerateButtonState({
    hasPhoto: true,
    selectedStyleName: 'Retro',
    hasCustomGenerated: true,
    isGenerating: false,
  });
  assert.equal(genBtn.mode, 'regenerate');
  assert.equal(genBtn.label, 'Regenerate Retro');

  const primary = getPrimaryStudioAction({
    stage,
    selectedStyleName: 'Retro',
    totalFormatted: '24.99',
  });
  assert.equal(primary.kind, 'checkout');
  assert.equal(primary.isPrimaryEmphasis, true);
  assert.equal(primary.desktopLabel, 'Approve Artwork & Checkout · $24.99');

  const progress = getStudioProgressFlags({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: 'retro',
    hasGeneratedForSelectedStyle: true,
  });
  assert.deepEqual(progress, { step1Done: true, step2Done: true, activeStep: 3 });
});

test('switching to an ungenerated style after generating another returns to ready_to_generate', () => {
  const stage = getStudioStage({
    hasPhoto: true,
    isSampleMode: false,
    selectedStyleId: 'tactical',
    hasGeneratedForSelectedStyle: false,
    isGenerating: false,
  });
  assert.equal(stage, 'ready_to_generate');
});

test('sample mode with generated sample unlocks checkout without uploaded photo', () => {
  const stage = getStudioStage({
    hasPhoto: false,
    isSampleMode: true,
    selectedStyleId: 'tactical',
    hasGeneratedForSelectedStyle: true,
    isGenerating: false,
  });
  assert.equal(stage, 'ready_to_checkout');
});
