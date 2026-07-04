"""Core generation: photo bytes + style -> styled sticker PNG bytes via Gemini."""
import io
import os

from google import genai
from google.genai import types
from PIL import Image

from config import ASPECT_RATIO, DEFAULT_PET_TYPE, GEMINI_MODEL, STYLE_PROMPTS

_client = None


def client() -> genai.Client:
    """Lazy singleton; reads GEMINI_API_KEY from the environment."""
    global _client
    if _client is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("GEMINI_API_KEY environment variable is not set.")
        _client = genai.Client(api_key=api_key)
    return _client


def build_prompt(style: str, pet_type: str = DEFAULT_PET_TYPE) -> str:
    if style not in STYLE_PROMPTS:
        raise ValueError(f"Unknown style '{style}'. Available: {list(STYLE_PROMPTS)}")
    return STYLE_PROMPTS[style].format(pet_type=pet_type)


def generate_sticker(photo_bytes: bytes, style: str = "tactical",
                     pet_type: str = DEFAULT_PET_TYPE) -> bytes:
    """Returns PNG bytes of the styled sticker (green background, pre-chroma-key)."""
    img = Image.open(io.BytesIO(photo_bytes)).convert("RGB")
    img.thumbnail((1024, 1024), Image.LANCZOS)  # payload sanity, mirrors old pipeline

    response = client().models.generate_content(
        model=GEMINI_MODEL,
        contents=[img, build_prompt(style, pet_type)],
        config=types.GenerateContentConfig(
            response_modalities=["IMAGE"],
            image_config=types.ImageConfig(aspect_ratio=ASPECT_RATIO),
        ),
    )

    for part in response.candidates[0].content.parts:
        if getattr(part, "inline_data", None) and part.inline_data.data:
            return part.inline_data.data

    text = " ".join(
        p.text for p in response.candidates[0].content.parts if getattr(p, "text", None)
    )
    raise RuntimeError(f"Gemini returned no image. Model said: {text or '(nothing)'}")
