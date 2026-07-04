"""Central config. The API key is NEVER stored here — set GEMINI_API_KEY in the env."""
import os

GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash-image")

# "tactical" is the EXACT prompt string validated in manual testing (verbatim,
# including the LINKNESS typo — it demonstrably worked; change only deliberately
# and A/B against a test set, never casually).
STYLE_PROMPTS = {
    "tactical": (
        "In the style of tctcl_style, a {pet_type} sticker, wearing military "
        "camouflage vest, tan combat helmet with night vision goggles, clear "
        "tactical eye protection, dog tags, pouches with dog bones, thick white "
        "die cut sticker border, bold black outlines, detailed cartoon "
        "illustration, solid chroma green background, NO SHADOWS, floating "
        "without cast shadows, KEEP pet LINKNESS and fur patterns, 1024x1024, "
        "1:1 ratio"
    ),
    "kawaii": (
        "In the style of kawaii_style, a {pet_type} sticker, playful, ultra-adorable "
        "Kawaii-style illustration, soft rounded vector art, sugary pastel colors, "
        "tiny smile, thick white die cut sticker border, bold black outlines, "
        "solid chroma green background, NO SHADOWS, floating without cast shadows, "
        "KEEP pet LINKNESS and fur patterns, 1024x1024, 1:1 ratio"
    ),
    "toon": (
        "In the style of toon_style, a {pet_type} sticker, friendly hand-drawn "
        "cartoon illustration, wearing a simple bright blue collar with a small bone-shaped tag, "
        "thick white die cut sticker border, bold black outlines, "
        "solid chroma green background, NO SHADOWS, floating without cast shadows, "
        "KEEP pet LINKNESS and fur patterns, 1024x1024, 1:1 ratio"
    ),
    "hypebeast": (
        "In the style of hype_style, a {pet_type} sticker, wearing an oversized "
        "puffer jacket, chunky gold chain necklace with a bone pendant, retro colorful "
        "sunglasses, backwards snapback hat, thick white die cut sticker border, "
        "bold black outlines, vibrant vector pop-art illustration, solid chroma green "
        "background, NO SHADOWS, floating without cast shadows, KEEP pet LIKENESS and "
        "fur patterns, 1024x1024, 1:1 ratio"
    ),
    "royalty": (
        "In the style of royal_style, a {pet_type} sticker, wearing highly "
        "detailed Renaissance royal clothing, crimson velvet cape with gold trim, "
        "ornate jeweled crown, regal and proud posture, thick white die cut sticker "
        "border, bold black outlines, detailed storybook illustration, solid chroma "
        "green background, NO SHADOWS, floating without cast shadows, KEEP pet LIKENESS "
        "and fur patterns, 1024x1024, 1:1 ratio"
    ),
    "astronaut": (
        "In the style of astro_style, a {pet_type} sticker, wearing a futuristic "
        "astronaut spacesuit, reflective bubble helmet, high-tech chest plate with "
        "a paw print logo, floating in zero gravity posture, thick white die cut "
        "sticker border, bold black outlines, detailed comic book illustration, "
        "solid chroma green background, NO SHADOWS, floating without cast shadows, "
        "KEEP pet LIKENESS and fur patterns, 1024x1024, 1:1 ratio"
    ),
    "camper": (
        "In the style of camp_style, a {pet_type} sticker, wearing a cozy knit "
        "sweater, miniature hiking backpack, colorful bandana around the neck, "
        "holding a small wooden walking stick, thick white die cut sticker border, "
        "bold black outlines, detailed charming cartoon illustration, solid chroma "
        "green background, NO SHADOWS, floating without cast shadows, KEEP pet LIKENESS "
        "and fur patterns, 1024x1024, 1:1 ratio"
    ),
}

DEFAULT_PET_TYPE = "pet"
ASPECT_RATIO = "1:1"      # enforced via API image_config, not just prompt text
OUTPUT_SIZE = 1024

# Chroma-key window (HSV, OpenCV hue scale 0-179). Tolerant enough for the
# muted greens Gemini sometimes returns instead of pure chroma green.
CHROMA_HUE_CENTER = 60
CHROMA_HUE_TOLERANCE = 25
CHROMA_MIN_SATURATION = 60
CHROMA_MIN_VALUE = 60
