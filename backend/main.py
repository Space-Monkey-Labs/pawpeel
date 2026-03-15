import os
import io
import json
import base64
import requests
from dotenv import load_dotenv
import fal_client
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from PIL import Image, ImageOps
import uvicorn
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

PROMPTS = {
    "tactical": "A high-contrast vector-style illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose with all 4 limbs visible. Do not change the animal's physical appearance. The pet is the central focus, wearing a complete tactical loadout: a detailed tan FAST helmet with goggles, a mounted camera, and a multi-cam tactical vest equipped with a first aid pouch, multi-tool, D-rings, and a bone. Style: Clean vector lines, flat shading, vibrant but natural colors, and a distinct white sticker border outline around the character with no drop shadow. Background: Solid #00b140. 1:1 square aspect ratio.",
    "kawaii": "A pastel-colored vector illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose. Do not change the animal's physical appearance. Aesthetic: Maximum Kawaii, emphasizing an overall soft, round, and plush feel. The pet has large, expressive, glossy 'anime' eyes with subtle catchlights, simplified features, rosy blush marks on the cheeks, and a gentle, sweet smile. Style: Exceptionally clean, bold vector lines and a minimalist color palette (prioritizing baby pinks, lavenders, and soft creams). A distinct white sticker border outline around the character. Background: Solid pure white. 1:1 square aspect ratio.",
    "toon": "An energetic vector illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose. Do not change the animal's physical appearance. Aesthetic: High-energy Western cartoon style, emphasizing confident character design and bold expressions. The pet has large, expressive, lively eyes, a cheerful and confident grin. The fur texture is simplified into clean, flowing shapes. Style: Clean, confident black linework of varying weights (thicker for the silhouette, thinner for details). The color palette is saturated and vibrant, utilizing cel-shading for clear dimension and shadows. A distinct white sticker border outline around the character. Background: Solid pure white. 1:1 square aspect ratio.",
    "hypebeast": "A stylish vector illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose. Do not change the animal's physical appearance. Aesthetic: Urban 'Hypebeast' style, emphasizing modern streetwear trends and a cool, confident attitude. The pet is wearing an oversized, padded puffer jacket in a vibrant color, complemented by a heavy, gold link chain collar with a stylized 'D' pendant. A 'hype' brand beanie is set coolly on its head. The expression is slightly aloof or tough, matching a standard streetwise portrait. Style: Clean, bold black linework of varying weights. The color palette is high-energy, contrasting primary colors (like red or yellow) with black and gold. Flat, clean cel-shading provides dimension. A distinct white sticker border outline around the character. Background: Solid pure white. 1:1 square aspect ratio."
}

def process_and_compress_image(image_data: bytes, max_size=(1024, 1024), quality=80) -> str:
    """Resizes and compresses the image to reduce upload payload size to Fal.ai."""
    input_image = Image.open(io.BytesIO(image_data))
    
    # Auto-orient based on EXIF to prevent rotated images
    input_image = ImageOps.exif_transpose(input_image)

    # 1. Resize image if it exceeds max_size (maintains aspect ratio)
    # This prevents sending massive 4K photos to the API, heavily cutting network time
    resample_filter = Image.Resampling.LANCZOS if hasattr(Image, 'Resampling') else Image.LANCZOS
    input_image.thumbnail(max_size, resample_filter)

    buffered = io.BytesIO()
    if input_image.mode == "RGBA":
        bg = Image.new("RGB", input_image.size, (255, 255, 255))
        bg.paste(input_image, mask=input_image.split()[3])
        input_image = bg
    else:
        input_image = input_image.convert("RGB")

    # 2. Save with moderate compression and optimization
    input_image.save(buffered, format="JPEG", quality=quality, optimize=True)
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{img_str}"

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Backend is running and ready for generation!"}

# --- Contact Form -> Telegram ---
from pydantic import BaseModel

class ContactMessage(BaseModel):
    name: str
    email: str
    message: str

@app.post("/contact")
async def send_contact(payload: ContactMessage):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        return {"ok": False, "error": "Telegram not configured"}

    text = (
        f"📬 *New PawPeel Message*\n\n"
        f"👤 *Name:* {payload.name}\n"
        f"✉️ *Email:* {payload.email}\n\n"
        f"💬 *Message:*\n{payload.message}"
    )
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
            timeout=10,
        )
        resp.raise_for_status()
        return {"ok": True}
    except Exception as e:
        print(f"Telegram send failed: {e}")
        return {"ok": False, "error": str(e)}

@app.post("/process-image")
async def process_image(
    file: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("dog"),
):
    image_data = await file.read()
    # Compress and resize before encoding
    data_uri = process_and_compress_image(image_data)

    final_prompt = PROMPTS.get(style, PROMPTS["tactical"])

    print(f"Generating for style: {style}")
    print(f"Sending prompt to fal-ai/nano-banana-2:\n{final_prompt}")

    try:
        handler = fal_client.submit(
            "fal-ai/nano-banana-2/edit",
            arguments={
                "image_urls": [data_uri],
                "prompt": final_prompt,
                "output_format": "jpeg",
                "aspect_ratio": "1:1",
                "num_images": 1,
            },
        )
        result = handler.get()
        if not result or "images" not in result:
            print(f"Fal.ai returned unexpected result: {result}")
            return Response(content=image_data, media_type="image/jpeg")

        generated_url = result["images"][0]["url"]
        response = requests.get(generated_url)
        print("Successfully generated image.")
        return Response(content=response.content, media_type="image/jpeg")
    except Exception as e:
        print(f"Fal.ai generation failed: {e}")
        return Response(content=image_data, media_type="image/jpeg")

@app.post("/process-image-stream")
async def process_image_stream(
    file: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("dog"),
):
    image_data = await file.read()

    async def event_generator():
        def send_event(step: str, message: str, progress: int, image: str | None = None):
            payload = {"step": step, "message": message, "progress": progress}
            if image is not None:
                payload["image"] = image
            return f"data: {json.dumps(payload)}\n\n"

        yield send_event("uploading", "Uploading image to AI generation...", 20)

        # Compress and resize before encoding
        data_uri = process_and_compress_image(image_data)

        final_prompt = PROMPTS.get(style, PROMPTS["tactical"])
        
        print(f"Generating for style: {style}")
        print(f"Sending prompt to fal-ai/nano-banana-2/edit:\n{final_prompt}")

        yield send_event("generating", "Generating 'Tactical' style...", 60)

        try:
            handler = fal_client.submit(
                "fal-ai/nano-banana-2/edit",
                arguments={
                    "image_urls": [data_uri],
                    "prompt": final_prompt,
                    "output_format": "jpeg",
                    "aspect_ratio": "1:1",
                    "num_images": 1,
                },
            )
            result = handler.get()
            if not result or "images" not in result:
                yield send_event("error", "Error generating image", 100)
                return

            generated_url = result["images"][0]["url"]
            yield send_event("downloading", "Downloading styled image...", 85)

            # fetch to create base64 again to send to frontend
            response = requests.get(generated_url)
            img_b64 = base64.b64encode(response.content).decode("utf-8")

            # Always returning jpeg format in base64 string
            yield send_event("complete", "Done!", 100, image=f"data:image/jpeg;base64,{img_b64}")

        except Exception as e:
            print(f"Fal.ai generation failed: {e}")
            yield send_event("error", f"Generation failed: {str(e)}", 100)

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
