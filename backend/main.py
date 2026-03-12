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
from PIL import Image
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
    "tactical": "A high-contrast vector-style illustration of the pet from the attached image, shown in a full-body view that exactly matches the pose and orientation of the original photo, designed as a die-cut sticker. The pet is the central focus, wearing a complete tactical loadout: a detailed tan FAST helmet with goggles, a mounted camera, and a multi-cam tactical vest equipped with a first aid pouch, multi-tool, D-rings, and a bone. Style: Clean lines, vibrant but natural colors, and a slight white border around the character to emphasize the sticker aesthetic. Likeness: Maintain the exact breed features, fur patterns, and earnest expression from the source. Background: Solid white to ensure the pet pops. 1:1 square aspect ratio.",
    "kawaii": "A full-body, pastel-colored vector illustration of the pet from the attached image, meticulously maintaining its original pose and orientation, designed as a die-cut sticker. Aesthetic: Maximum Kawaii, emphasizing an overall soft, round, and plush feel. The pet has large, expressive, glossy 'anime' eyes with subtle catchlights, simplified features, rosy blush marks on the cheeks, and a gentle, sweet smile. Style: Exceptionally clean, bold vector lines and a minimalist color palette (prioritizing baby pinks, lavenders, and soft creams). A soft, rounded white sticker border must encircle the entire character. Likeness: Crucially preserve the essential markings and ear shape of the pet from the source image, adapting them into the super-deformed Kawaii style. Background: A solid pure white. 1:1 square aspect ratio.",
    "toon": "A full-body, energetic vector illustration of the pet from the attached image, precisely maintaining its original pose and orientation, designed as a die-cut sticker. Aesthetic: High-energy Western cartoon style, emphasizing confident character design and bold expressions. The pet has large, expressive, lively eyes, a cheerful and confident grin, and slight dynamic 'action lines' around its stance. The fur texture is simplified into clean, flowing shapes. Style: Clean, confident black linework of varying weights (thicker for the silhouette, thinner for details). The color palette is saturated and vibrant, utilizing cel-shading for clear dimension and shadows. A distinct white sticker border must encircle the entire character. Likeness: Crucially preserve the essential markings and specific breed features from the source image, adapting them into a friendly, exaggerated cartoon form. Background: A solid white to make the character pop. 1:1 square aspect ratio.",
    "hypebeast": "A full-body, stylish vector illustration of the pet from the attached image, precisely maintaining its original pose and orientation, designed as a die-cut sticker. Aesthetic: Urban 'Hypebeast' style, emphasizing modern streetwear trends and a cool, confident attitude. The pet is wearing an oversized, padded puffer jacket in a vibrant color, complemented by a heavy, gold link chain collar with a stylized 'D' pendant. A 'hype' brand beanie is set coolly on its head. The expression is slightly aloof or tough, matching a standard streetwise portrait. Style: Clean, bold black linework of varying weights. The color palette is high-energy, contrasting primary colors (like red or yellow) with black and gold. Flat, clean cel-shading provides dimension. A distinct, clean white sticker border must encircle the entire character. Likeness: Crucially preserve the essential markings and specific breed features from the source image, adapting them into a friendly, exaggerated, urban cartoon form. Background: Solid white color. 1:1 square aspect ratio."
}

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Backend is running and ready for generation!"}

@app.post("/process-image")
async def process_image(
    file: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("dog"),
):
    image_data = await file.read()
    input_image = Image.open(io.BytesIO(image_data))

    # Convert to base64 data URI
    buffered = io.BytesIO()
    if input_image.mode == "RGBA":
        bg = Image.new("RGB", input_image.size, (255, 255, 255))
        bg.paste(input_image, mask=input_image.split()[3])
        input_image = bg
    else:
        input_image = input_image.convert("RGB")

    input_image.save(buffered, format="JPEG")
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    data_uri = f"data:image/jpeg;base64,{img_str}"

    final_prompt = PROMPTS.get(style, PROMPTS["tactical"])

    print(f"Generating for style: {style}")
    print(f"Sending prompt to fal-ai/nano-banana-2:\n{final_prompt}")

    try:
        handler = fal_client.submit(
            "fal-ai/nano-banana-2",
            arguments={
                "image_url": data_uri,
                "prompt": final_prompt,
                "output_format": "jpeg",
                "aspect_ratio": "1:1",
                "strength": 0.65,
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

        input_image = Image.open(io.BytesIO(image_data))

        buffered = io.BytesIO()
        if input_image.mode == "RGBA":
            bg = Image.new("RGB", input_image.size, (255, 255, 255))
            bg.paste(input_image, mask=input_image.split()[3])
            input_image = bg
        else:
            input_image = input_image.convert("RGB")
            
        input_image.save(buffered, format="JPEG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        data_uri = f"data:image/jpeg;base64,{img_str}"

        final_prompt = PROMPTS.get(style, PROMPTS["tactical"])
        
        print(f"Generating for style: {style}")
        print(f"Sending prompt to fal-ai/nano-banana-2:\n{final_prompt}")

        yield send_event("generating", "Generating 'Tactical' style...", 60)

        try:
            handler = fal_client.submit(
                "fal-ai/nano-banana-2",
                arguments={
                    "image_url": data_uri,
                    "prompt": final_prompt,
                    "output_format": "jpeg",
                    "aspect_ratio": "1:1",
                    "strength": 0.65,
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
    uvicorn.run(app, host="0.0.0.0", port=8000)
