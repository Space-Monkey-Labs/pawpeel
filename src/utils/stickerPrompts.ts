export type SupportedPetType = 'dog' | 'cat';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const STYLE_GENERATION_PROMPTS: Record<string, string> = {
  tactical:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: wearing a detailed military camouflage tactical vest with dog-bone pouches, tan combat helmet with flipped-up night vision goggles, clear tactical goggles, and metal dog tags. Bold clean black ink outlines, vibrant cartoon illustration, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, fur markings, ear shape, and expression of the {pet_type} in the photo.',
  kawaii:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: ultra-adorable Kawaii chibi style, soft rounded vector art, sugary pastel accents, cute rosy cheeks, tiny joyful smile, expressive sparkling eyes, holding a small pastel toy. Bold clean black ink outlines, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact fur colors, markings, ears, and likeness of the {pet_type} in the photo.',
  toon:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: classic hand-drawn Saturday-morning cartoon animation style with expressive eyes, cheerful smile, wearing a bright blue collar with a small gold bone tag. Bold clean black ink outlines, crisp cel-shading, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, markings, ear shape, and expression of the {pet_type} in the photo.',
  hypebeast:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: wearing a colorful oversized streetwear puffer jacket, chunky gold chain necklace with a bone pendant, retro tinted sunglasses, and a colorful backwards snapback cap. Vibrant pop-art vector illustration, bold clean black ink outlines, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, markings, ears, and expression of the {pet_type} in the photo.',
  royalty:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: wearing a regal Renaissance royal crimson velvet cape with gold embroidery, ruffled collar, and an ornate jeweled gold crown in a proud noble pose. Detailed storybook illustration, bold clean black ink outlines, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, markings, ears, and expression of the {pet_type} in the photo.',
  astronaut:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: wearing a detailed white-and-orange futuristic astronaut spacesuit with a clear reflective bubble helmet, paw-print chest badge, and miniature jetpack floating playfully in zero gravity. Detailed comic-book illustration, bold clean black ink outlines, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, markings, ears, and expression of the {pet_type} in the photo.',
  camper:
    'Turn the {pet_type} from this photo into a single die-cut vinyl sticker illustration: wearing a cozy patterned knit camp sweater, colorful trail bandana around the neck, and a miniature hiking backpack with a rolled sleeping mat. Charming hand-crafted outdoor illustration, bold clean black ink outlines, thick crisp pure-white die-cut vinyl sticker border around the entire silhouette, isolated floating sticker on a completely transparent background, NO drop shadow, NO cast shadow, NO extra background elements. Faithfully preserve the exact face, fur colors, markings, ears, and expression of the {pet_type} in the photo.',
};

export const STYLE_LABELS: Record<string, string> = {
  tactical: 'Tactical',
  kawaii: 'Kawaii',
  toon: 'Cartoon',
  hypebeast: 'Hypebeast',
  royalty: 'Royalty',
  astronaut: 'Astronaut',
  camper: 'Cozy Camper',
};

export function normalizePetType(raw: unknown): SupportedPetType {
  return raw === 'cat' ? 'cat' : 'dog';
}

export function normalizeMimeType(raw: string | undefined): string {
  const lower = (raw || '').toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE_MIME_TYPES.has(lower)) return lower;
  return 'image/jpeg';
}

export function buildStickerPrompt(styleId: string, petType: SupportedPetType): string | null {
  const template = STYLE_GENERATION_PROMPTS[styleId];
  if (!template) return null;
  return template.replaceAll('{pet_type}', petType);
}
