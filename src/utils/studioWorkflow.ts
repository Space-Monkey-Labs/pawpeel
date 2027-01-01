export type StudioStage =
  | 'needs_photo'
  | 'needs_style'
  | 'ready_to_generate'
  | 'generating'
  | 'ready_to_checkout';

export type StudioPrimaryActionKind =
  | 'upload'
  | 'select_style'
  | 'generate'
  | 'generating'
  | 'checkout';

export interface StudioStageInput {
  hasPhoto: boolean;
  isSampleMode: boolean;
  selectedStyleId: string | null;
  hasGeneratedForSelectedStyle: boolean;
  isGenerating: boolean;
}

export interface StudioPrimaryAction {
  kind: StudioPrimaryActionKind;
  desktopLabel: string;
  mobileLabel: string;
  disabled: boolean;
  isPrimaryEmphasis: boolean;
}

export interface GenerateButtonState {
  label: string;
  helperText: string;
  disabled: boolean;
  mode: 'needs_photo' | 'needs_style' | 'generate' | 'generating' | 'regenerate';
}

/**
 * Computes the current creation step in Sticker Studio.
 * Generation is ALWAYS explicit — uploading a photo or clicking a style
 * transitions to `needs_style` or `ready_to_generate` and never auto-triggers generation.
 */
export function getStudioStage(input: StudioStageInput): StudioStage {
  if (input.isGenerating) {
    return 'generating';
  }

  if (input.isSampleMode && input.selectedStyleId && input.hasGeneratedForSelectedStyle) {
    return 'ready_to_checkout';
  }

  if (!input.hasPhoto) {
    return 'needs_photo';
  }

  if (!input.selectedStyleId) {
    return 'needs_style';
  }

  if (!input.hasGeneratedForSelectedStyle) {
    return 'ready_to_generate';
  }

  return 'ready_to_checkout';
}

/**
 * Computes the explicit Generate / Regenerate CTA inside Step 2 (Choose a style).
 */
export function getGenerateButtonState(params: {
  hasPhoto: boolean;
  selectedStyleName: string | null;
  hasCustomGenerated: boolean;
  isGenerating: boolean;
}): GenerateButtonState {
  const { hasPhoto, selectedStyleName, hasCustomGenerated, isGenerating } = params;

  if (isGenerating) {
    return {
      label: selectedStyleName
        ? `Generating ${selectedStyleName}...`
        : 'Generating sticker...',
      helperText: 'Creating your custom waterproof sticker preview.',
      disabled: true,
      mode: 'generating',
    };
  }

  if (!selectedStyleName) {
    return {
      label: 'Select a style above to generate',
      helperText: hasPhoto
        ? 'Pick your favorite style first — nothing generates until you click.'
        : 'Upload your pet photo in Step 1, then choose any of the 7 styles.',
      disabled: true,
      mode: 'needs_style',
    };
  }

  if (!hasPhoto) {
    return {
      label: `Upload photo to generate ${selectedStyleName}`,
      helperText: 'Upload your pet photo in Step 1 first — free preview before you pay.',
      disabled: false,
      mode: 'needs_photo',
    };
  }

  if (hasCustomGenerated) {
    return {
      label: `Regenerate ${selectedStyleName}`,
      helperText: 'Happy with this look? Pick your pack below or try another style.',
      disabled: false,
      mode: 'regenerate',
    };
  }

  return {
    label: `Generate ${selectedStyleName} Sticker`,
    helperText: 'Free preview · Only generates when you click.',
    disabled: false,
    mode: 'generate',
  };
}

/**
 * Computes the bottom Checkout CTA (Step 3) and Mobile Sticky Bar action
 * so there is always one clear next step without competing primary CTAs.
 */
export function getPrimaryStudioAction(params: {
  stage: StudioStage;
  selectedStyleName: string | null;
  totalFormatted: string;
}): StudioPrimaryAction {
  const { stage, selectedStyleName, totalFormatted } = params;

  switch (stage) {
    case 'generating':
      return {
        kind: 'generating',
        desktopLabel: selectedStyleName
          ? `Generating ${selectedStyleName} preview...`
          : 'Generating preview...',
        mobileLabel: 'Creating...',
        disabled: true,
        isPrimaryEmphasis: false,
      };
    case 'needs_photo':
      return {
        kind: 'upload',
        desktopLabel: 'Upload Pet Photo in Step 1',
        mobileLabel: 'Upload Photo',
        disabled: false,
        isPrimaryEmphasis: false,
      };
    case 'needs_style':
      return {
        kind: 'select_style',
        desktopLabel: 'Pick a Style in Step 2',
        mobileLabel: 'Pick Style',
        disabled: false,
        isPrimaryEmphasis: false,
      };
    case 'ready_to_generate':
      return {
        kind: 'generate',
        desktopLabel: selectedStyleName
          ? `Generate ${selectedStyleName} Preview to Checkout`
          : 'Generate Preview to Checkout',
        mobileLabel: selectedStyleName ? `Generate ${selectedStyleName}` : 'Generate',
        disabled: false,
        isPrimaryEmphasis: false,
      };
    case 'ready_to_checkout':
      return {
        kind: 'checkout',
        desktopLabel: `Approve Artwork & Checkout · $${totalFormatted}`,
        mobileLabel: 'Checkout',
        disabled: false,
        isPrimaryEmphasis: true,
      };
  }
}

/**
 * Resolves the step completion flags for the studio progress indicator.
 */
export function getStudioProgressFlags(params: {
  hasPhoto: boolean;
  isSampleMode: boolean;
  selectedStyleId: string | null;
  hasGeneratedForSelectedStyle: boolean;
}) {
  const step1Done = params.hasPhoto || params.isSampleMode;
  const step2Done = Boolean(params.selectedStyleId) && params.hasGeneratedForSelectedStyle;
  return {
    step1Done,
    step2Done,
    activeStep: !step1Done ? 1 : !step2Done ? 2 : 3,
  } as const;
}
