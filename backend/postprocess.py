"""Chroma-key the solid green background to transparency (sticker cut-out)."""
import io

import numpy as np
from PIL import Image

from config import (
    CHROMA_HUE_CENTER, CHROMA_HUE_TOLERANCE, CHROMA_MIN_SATURATION,
    CHROMA_MIN_VALUE, OUTPUT_SIZE,
)

try:
    import cv2
    _HAS_CV2 = True
except ImportError:
    _HAS_CV2 = False


def _mask_cv2(rgb: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    lower = np.array([CHROMA_HUE_CENTER - CHROMA_HUE_TOLERANCE,
                      CHROMA_MIN_SATURATION, CHROMA_MIN_VALUE])
    upper = np.array([CHROMA_HUE_CENTER + CHROMA_HUE_TOLERANCE, 255, 255])
    mask = cv2.inRange(hsv, lower, upper)
    kernel = np.ones((3, 3), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    mask = cv2.GaussianBlur(mask, (3, 3), 0)
    return mask


def _mask_pil(rgb: np.ndarray) -> np.ndarray:
    hsv = np.array(Image.fromarray(rgb).convert("HSV"))
    h = hsv[..., 0].astype(int) * 180 // 256
    s, v = hsv[..., 1], hsv[..., 2]
    mask = (
        (np.abs(h - CHROMA_HUE_CENTER) <= CHROMA_HUE_TOLERANCE)
        & (s >= CHROMA_MIN_SATURATION)
        & (v >= CHROMA_MIN_VALUE)
    )
    return (mask * 255).astype(np.uint8)


def green_to_transparent(png_bytes: bytes) -> bytes:
    img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    if max(img.size) != OUTPUT_SIZE:
        img = img.resize((OUTPUT_SIZE, OUTPUT_SIZE), Image.LANCZOS)
    rgb = np.array(img)
    mask = _mask_cv2(rgb) if _HAS_CV2 else _mask_pil(rgb)
    rgba = np.dstack([rgb, 255 - mask])
    out = Image.fromarray(rgba, "RGBA")
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()
