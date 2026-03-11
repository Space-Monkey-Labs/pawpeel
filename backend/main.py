import os
import json
from dotenv import load_dotenv
import fal_client
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from rembg import remove, new_session
from PIL import Image, ImageFilter
import io
import uvicorn
import base64
import requests
from pathlib import Path

# Load .env from parent directory (since main.py is in backend/)
env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=env_path)

if not os.getenv("FAL_KEY"):
    print(f"Warning: FAL_KEY not found in {env_path}")
else:
    print(f"FAL_KEY loaded successfully from {env_path}")

app = FastAPI()

# Allow CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# rembg: Initialize a reusable session with the isnet-general-use model
# for sharper edge detection, especially on fur and hair.
# ---------------------------------------------------------------------------
print("Loading rembg model (isnet-general-use)...")
rembg_session = new_session("isnet-general-use")
print("rembg model loaded.")

# ---------------------------------------------------------------------------
# Per-style generation configs — Identity-retaining master prompts
# Each prompt prioritises exact coat colors, breed silhouette, ear shape,
# and tail style from the source photo while applying the artistic style.
# ---------------------------------------------------------------------------
STYLE_CONFIGS = {
    "kawaii": {
        "prompt": (
            "A professional, high-quality die-cut sticker design of the {pet_desc} from the provided image. "
            "The style is Ultra-Kawaii Chibi, but must prioritize Identity-Retention. "
            "Identity & Breed Likeness: "
            "Color Palette: Match the exact coat colors, fur gradients, and unique patterns (spots, patches, masks, or blazes) from the source photo. "
            "Physical Traits: Maintain the specific ear shape (floppy, erect, or folded), snout length, and tail style of the subject. "
            "Proportions: Chibi-style oversized head and small body, but with the recognizable silhouette of the original breed. "
            "Kawaii Aesthetic: "
            "Eyes: Large, glossy, liquid-black 'bubbly' eyes with two distinct white circular highlights. "
            "Face: Tiny simplified 'w' mouth, soft pastel pink blush circles on the cheeks. "
            "Line Work: Bold, clean vector-style black outlines. Smooth, flat cel-shading with no realistic fur textures or gradients. "
            "Manufacturing Specifications: "
            "Isolation: Centered on a pure, solid #FFFFFF white background. "
            "Cut-Line: A thick, continuous white offset border (contour) surrounding the entire character. "
            "Resolution: High-contrast, 8k resolution, professional digital illustration, vibrant and cheerful mood. "
            "No background elements, no text, and no shadows."
        ),
        "strength": 0.82,
        "guidance_scale": 8.5,
        "num_inference_steps": 28,
    },
    "toon": {
        "prompt": (
            "A professional, high-quality die-cut sticker design of the {pet_desc} from the provided image. "
            "The style is Bold Cartoon, but must prioritize Identity-Retention. "
            "Identity & Breed Likeness: "
            "Color Palette: Match the exact coat colors, fur gradients, and unique markings from the source photo. "
            "Physical Traits: Maintain the specific ear shape, snout length, body proportions, and tail style of the subject. "
            "Cartoon Aesthetic: "
            "Eyes: Large, expressive cartoon eyes with bold white highlights and thick black outlines. "
            "Expression: Exaggerated happy expression with a wide open smile showing tongue. "
            "Colors: Vibrant, highly saturated colors with bold contrast. "
            "Line Work: Thick, confident black outlines with clean fills. Dynamic pose with slight exaggeration of features. "
            "Manufacturing Specifications: "
            "Isolation: Centered on a pure, solid #FFFFFF white background. "
            "Cut-Line: A thick, continuous white offset border surrounding the entire character. "
            "Resolution: High-contrast, 8k resolution, professional digital illustration. "
            "No background elements, no text, and no shadows."
        ),
        "strength": 0.85,
        "guidance_scale": 8.0,
        "num_inference_steps": 25,
    },
    "minimal": {
        "prompt": (
            "A professional, high-quality die-cut sticker design of the {pet_desc} from the provided image. "
            "The style is Modern Minimalist, but must prioritize Identity-Retention. "
            "Identity & Breed Likeness: "
            "Color Palette: Use a simplified version of the exact coat colors from the source photo, limited to 3-4 flat tones. "
            "Physical Traits: Maintain the recognizable silhouette, ear shape, and overall breed proportions. "
            "Minimalist Aesthetic: "
            "Simple geometric shapes forming the pet's body. Clean, flat color fills with no gradients. "
            "Minimal detail – only the essential features that identify the pet. "
            "Subtle, thin outlines or no outlines with shape-defined edges. "
            "Manufacturing Specifications: "
            "Isolation: Centered on a pure, solid #FFFFFF white background. "
            "Cut-Line: A thick, continuous white offset border surrounding the entire character. "
            "Resolution: High-contrast, 8k resolution, professional digital illustration. "
            "No background elements, no text, and no shadows."
        ),
        "strength": 0.70,
        "guidance_scale": 6.0,
        "num_inference_steps": 22,
    },
    "line-art": {
        "prompt": (
            "A professional, high-quality die-cut sticker design of the {pet_desc} from the provided image. "
            "The style is Elegant Line Art, but must prioritize Identity-Retention. "
            "Identity & Breed Likeness: "
            "Proportions: Maintain the exact breed silhouette, ear shape, snout length, and tail style. "
            "Fur Patterns: Represent coat patterns and markings through varied line density and hatching direction. "
            "Line Art Aesthetic: "
            "Detailed fine linework with varied stroke weights. Hand-drawn illustration feel with artistic pen strokes. "
            "Black ink lines on white, with optional subtle grey shading for depth. "
            "Expressive eyes with detailed lash and brow lines. "
            "Manufacturing Specifications: "
            "Isolation: Centered on a pure, solid #FFFFFF white background. "
            "Cut-Line: A thick, continuous white offset border surrounding the entire character. "
            "Resolution: High-contrast, 8k resolution, professional digital illustration. "
            "No background elements, no text, and no shadows."
        ),
        "strength": 0.88,
        "guidance_scale": 8.5,
        "num_inference_steps": 25,
    },
    "tactical": {
        "prompt": (
            "You are given a photo of a pet {pet_desc}. Generate a cartoon-style image of "
            "the exact same {pet_desc} dressed in tactical military gear (tactical vest, "
            "helmet, and equipment). Preserve the {pet_desc}'s fur colour, pattern, breed "
            "features, and overall likeness faithfully. Style: fun cartoon. "
            "Manufacturing Specifications: "
            "Isolation: Centered on a pure, solid #FFFFFF white background. "
            "Cut-Line: A thick, continuous white offset border surrounding the entire character. "
            "Resolution: High-contrast, 8k resolution, professional digital illustration. "
            "No background elements, no text, and no shadows."
        ),
        "model": "fal-ai/nano-banana/2",
        "strength": 0.85,
        "guidance_scale": 7.5,
        "num_inference_steps": 28,
    },
}

DEFAULT_STYLE_CONFIG = {
    "prompt": (
        "A professional, high-quality die-cut sticker design of the {pet_desc} from the provided image. "
        "Clean vector art style. Identity-Retention: match exact coat colors and breed silhouette. "
        "Centered on a pure solid #FFFFFF white background. Thick white offset border. "
        "8k resolution, professional digital illustration. No background elements, no text, no shadows."
    ),
    "strength": 0.85,
    "guidance_scale": 7.5,
    "num_inference_steps": 20,
}


# ---------------------------------------------------------------------------
# Dynamic prompt builder — injects pet-specific details into the template
# ---------------------------------------------------------------------------
def build_prompt(template: str, pet_type: str = "dog", breed: str = "") -> str:
    """Replace {pet_desc} placeholder with a natural-language pet description."""
    parts = []
    if breed:
        parts.append(breed.strip())
    parts.append(pet_type.strip() if pet_type else "dog")
    pet_desc = " ".join(parts)  # e.g. "Golden Retriever dog"
    return template.replace("{pet_desc}", pet_desc)


def add_sticker_outline(image: Image.Image, thickness: int = 10, color: str = "white") -> Image.Image:
    """Adds a white outline to a transparent image."""
    # Ensure image has alpha channel
    image = image.convert("RGBA")
    
    # Create a mask from the alpha channel
    mask = image.split()[3]
    
    # Create a larger canvas to avoid cutting off the stroke
    margin = thickness * 2
    new_size = (image.width + margin, image.height + margin)
    canvas = Image.new("RGBA", new_size, (0, 0, 0, 0))
    canvas.paste(image, (thickness, thickness), mask=image)
    
    # Extract alpha from canvas
    alpha = canvas.split()[3]
    
    # Dilation using MaxFilter (simulating stroke)
    stroke_mask = alpha.filter(ImageFilter.MaxFilter(thickness * 2 + 1))
    
    # Create the solid color layer for the stroke
    stroke_layer = Image.new("RGBA", new_size, color)
    stroke_layer.putalpha(stroke_mask)
    
    # Paste the original image on top
    final_output = Image.alpha_composite(stroke_layer, canvas)
    
    # Optional: Crop back to content
    bbox = final_output.getbbox()
    if bbox:
        final_output = final_output.crop(bbox)
        
    return final_output


def remove_background(image: Image.Image) -> Image.Image:
    """Removes the background using isnet-general-use with alpha matting
    for crisp edges on fur, hair, and other fine details."""
    return remove(
        image,
        session=rembg_session,
        alpha_matting=True,
        alpha_matting_foreground_threshold=240,
        alpha_matting_background_threshold=10,
    )


def generate_styled_image(
    image: Image.Image,
    style: str,
    pet_type: str = "dog",
    breed: str = "",
) -> Image.Image:
    """Generates a styled version of the image using Fal.ai.

    Expects an RGBA image with transparent background. The subject is
    composited onto a white canvas before sending to the model.
    """
    if not os.getenv("FAL_KEY"):
        print("FAL_KEY not set. Skipping generation.")
        return image

    # Composite transparent subject onto white background for the model
    opaque = Image.new("RGB", image.size, (255, 255, 255))
    if image.mode == "RGBA":
        opaque.paste(image, mask=image.split()[3])
    else:
        opaque.paste(image)

    # Convert to base64 data URI
    buffered = io.BytesIO()
    opaque.save(buffered, format="PNG")
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    data_uri = f"data:image/png;base64,{img_str}"

    # Look up per-style config and build final prompt
    cfg = STYLE_CONFIGS.get(style, DEFAULT_STYLE_CONFIG)
    final_prompt = build_prompt(cfg["prompt"], pet_type, breed)
    steps = cfg.get("num_inference_steps", 20)

    try:
        print(f"Generating style '{style}' with Fal.ai (strength={cfg['strength']}, guidance={cfg['guidance_scale']}, steps={steps})...")
        print(f"  Pet info: type={pet_type}, breed={breed}")
        print(f"  Prompt (first 200 chars): {final_prompt[:200]}...")
        model_endpoint = cfg.get("model", "fal-ai/flux/dev/image-to-image")
        handler = fal_client.submit(
            model_endpoint,
            arguments={
                "image_url": data_uri,
                "prompt": final_prompt,
                "strength": cfg["strength"],
                "guidance_scale": cfg["guidance_scale"],
                "num_inference_steps": steps,
                "enable_safety_checker": False,
            },
        )
        result = handler.get()
        
        if not result or "images" not in result:
            print(f"Fal.ai returned unexpected result: {result}")
            return image
        
        # Download the result
        generated_url = result["images"][0]["url"]
        response = requests.get(generated_url)
        return Image.open(io.BytesIO(response.content))
        
    except Exception as e:
        print(f"Fal.ai generation failed: {e}")
        return image


@app.post("/process-image")
async def process_image(
    file: UploadFile = File(...),
    style: str = Form("original"),
    pet_type: str = Form("dog"),
    breed: str = Form(""),
):
    # Read image
    image_data = await file.read()
    input_image = Image.open(io.BytesIO(image_data))

    # 1. Remove Background first — gives the AI model a clean subject
    print("Removing background...")
    no_bg_image = remove_background(input_image)

    # 2. Apply Style Transfer (if not original)
    if style != "original":
        print(f"Applying style: {style}")
        styled_image = generate_styled_image(no_bg_image, style, pet_type, breed)
        # The styled image comes back with a background from the model,
        # so remove it again to get a clean transparent result.
        print("Removing background from styled result...")
        styled_image = remove_background(styled_image)
    else:
        styled_image = no_bg_image

    # 3. Add white outline (thicker for prominent die-cut border)
    print("Adding outline...")
    try:
        final_image = add_sticker_outline(styled_image, thickness=20, color="white")
    except Exception as e:
        print(f"Error adding outline: {e}")
        final_image = styled_image

    # Return as PNG
    img_byte_arr = io.BytesIO()
    final_image.save(img_byte_arr, format='PNG')
    img_byte_arr = img_byte_arr.getvalue()
    
    return Response(content=img_byte_arr, media_type="image/png")


@app.post("/process-image-stream")
async def process_image_stream(
    file: UploadFile = File(...),
    style: str = Form("original"),
    pet_type: str = Form("dog"),
    breed: str = Form(""),
):
    """SSE endpoint that streams progress events during image processing."""

    # Read the upload before entering the generator (UploadFile can't be
    # read inside the generator after the request body has been consumed).
    image_data = await file.read()

    async def event_generator():
        def send_event(step: str, message: str, progress: int, image: str | None = None):
            payload = {"step": step, "message": message, "progress": progress}
            if image is not None:
                payload["image"] = image
            return f"data: {json.dumps(payload)}\n\n"

        input_image = Image.open(io.BytesIO(image_data))

        # 1. Remove Background
        yield send_event("removing_bg", "Removing background…", 20)
        no_bg_image = remove_background(input_image)

        # 2. Style Transfer (if not original)
        if style != "original":
            yield send_event("styling", f"Applying {style} style…", 50)
            styled_image = generate_styled_image(no_bg_image, style, pet_type, breed)

            yield send_event("removing_bg_styled", "Cleaning up styled result…", 70)
            styled_image = remove_background(styled_image)
        else:
            styled_image = no_bg_image

        # 3. Add outline (thicker for prominent die-cut border)
        yield send_event("outlining", "Adding sticker outline…", 85)
        try:
            final_image = add_sticker_outline(styled_image, thickness=20, color="white")
        except Exception as e:
            print(f"Error adding outline: {e}")
            final_image = styled_image

        # 4. Encode final result as base64
        img_byte_arr = io.BytesIO()
        final_image.save(img_byte_arr, format="PNG")
        img_b64 = base64.b64encode(img_byte_arr.getvalue()).decode("utf-8")

        yield send_event("complete", "Done!", 100, image=f"data:image/png;base64,{img_b64}")

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
