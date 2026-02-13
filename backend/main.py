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
# Per-style generation configs — tune strength, guidance, and prompts
# independently for each style.
# ---------------------------------------------------------------------------
STYLE_CONFIGS = {
    "kawaii": {
        "prompt": (
            "kawaii style sticker, cute chibi character, soft pastel color palette, "
            "large sparkling eyes, clean vector art, die-cut sticker, thick outline, "
            "high detail, white background"
        ),
        "strength": 0.85,
        "guidance_scale": 7.5,
    },
    "toon": {
        "prompt": (
            "cartoon style sticker, vibrant saturated colors, bold black outlines, "
            "expressive exaggerated features, clean vector art, die-cut sticker, "
            "high detail, white background"
        ),
        "strength": 0.90,
        "guidance_scale": 7.5,
    },
    "minimal": {
        "prompt": (
            "minimalist sticker, flat design, simple geometric shapes, limited color "
            "palette, clean vector art, die-cut sticker, white background"
        ),
        "strength": 0.65,
        "guidance_scale": 5.0,
    },
    "line-art": {
        "prompt": (
            "line art sticker, black and white, detailed fine linework, hand-drawn "
            "illustration style, clean vector art, die-cut sticker, white background"
        ),
        "strength": 0.90,
        "guidance_scale": 8.0,
    },
}

DEFAULT_STYLE_CONFIG = {
    "prompt": "sticker style, clean vector art, die-cut sticker, white background",
    "strength": 0.85,
    "guidance_scale": 7.5,
}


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


def generate_styled_image(image: Image.Image, style: str) -> Image.Image:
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

    # Look up per-style config
    cfg = STYLE_CONFIGS.get(style, DEFAULT_STYLE_CONFIG)

    try:
        print(f"Generating style '{style}' with Fal.ai (strength={cfg['strength']}, guidance={cfg['guidance_scale']})...")
        handler = fal_client.submit(
            "fal-ai/flux/dev/image-to-image",
            arguments={
                "image_url": data_uri,
                "prompt": cfg["prompt"],
                "strength": cfg["strength"],
                "guidance_scale": cfg["guidance_scale"],
                "num_inference_steps": 20,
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
    style: str = Form("original")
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
        styled_image = generate_styled_image(no_bg_image, style)
        # The styled image comes back with a background from the model,
        # so remove it again to get a clean transparent result.
        print("Removing background from styled result...")
        styled_image = remove_background(styled_image)
    else:
        styled_image = no_bg_image

    # 3. Add white outline
    print("Adding outline...")
    try:
        final_image = add_sticker_outline(styled_image, thickness=16, color="white")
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
    style: str = Form("original")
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
            yield send_event("styling", "Applying style…", 50)
            styled_image = generate_styled_image(no_bg_image, style)

            yield send_event("removing_bg_styled", "Cleaning up styled result…", 70)
            styled_image = remove_background(styled_image)
        else:
            styled_image = no_bg_image

        # 3. Add outline
        yield send_event("outlining", "Adding sticker outline…", 85)
        try:
            final_image = add_sticker_outline(styled_image, thickness=16, color="white")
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
