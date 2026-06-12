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
import uuid
import firebase_admin
from firebase_admin import credentials, storage, firestore
import cv2
import numpy as np
import rembg

# Load .env from parent directory (since main.py is in backend/)
env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=env_path)

if not os.getenv("FAL_KEY"):
    print(f"Warning: FAL_KEY not found in {env_path}")
else:
    print(f"FAL_KEY loaded successfully from {env_path}")

app = FastAPI()

firebase_app = None
db = None
bucket = None

def init_firebase():
    global firebase_app, db, bucket
    try:
        cred = None
        cred_path = Path(__file__).resolve().parent / "firebase-adminsdk.json"
        
        # 1. Try to load from environment variable (best for Railway/Production)
        firebase_creds_json = os.getenv("FIREBASE_CREDENTIALS")
        if firebase_creds_json:
            import json
            cred_dict = json.loads(firebase_creds_json)
            cred = credentials.Certificate(cred_dict)
            print("Loaded Firebase credentials from FIREBASE_CREDENTIALS environment variable.")
        # 2. Fallback to local file (best for local development)
        elif cred_path.exists():
            cred = credentials.Certificate(str(cred_path))
            print("Loaded Firebase credentials from local file.")
            
        if cred:
            storage_bucket = os.getenv("FIREBASE_STORAGE_BUCKET")
            if storage_bucket:
                firebase_app = firebase_admin.initialize_app(cred, {
                    'storageBucket': storage_bucket
                })
                db = firestore.client()
                bucket = storage.bucket()
                print("Firebase initialized successfully.")
            else:
                print("Warning: FIREBASE_STORAGE_BUCKET not set in .env")
        else:
            print("Warning: Neither FIREBASE_CREDENTIALS env var nor firebase-adminsdk.json found. Firebase disabled.")
    except Exception as e:
        print(f"Failed to initialize Firebase: {e}")

init_firebase()

# Allow CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PROMPTS = {
    "tactical": "A high-contrast vector-style illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose with all 4 limbs visible. Do not change the animal's physical appearance. The pet is the central focus, wearing a complete tactical loadout: a detailed tan FAST helmet with goggles, a mounted camera, and a multi-cam tactical vest equipped with a first aid pouch, multi-tool, D-rings, and a bone. Style: Clean vector lines, flat shading, vibrant but natural colors. Background: Solid #00b140. 1:1 square aspect ratio.",
    "kawaii": "A playful, ultra-adorable Kawaii-style illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original markings, spot patterns, fur colors, ear shape, and pose with all 4 limbs visible, but adjust the proportions to be inherently Kawaii: a larger head and slightly smaller body. The pet’s eyes are rendered in a classic large, sparkling, dewy-eyed Kawaii style, and the expression is one of sweet, innocent joy with rounded cheeks and a tiny smile. The pet is wearing a cute accessory, such as a soft pink bowtie with tiny sparkles or a mini flower crown, and is holding a small, stylized treat (like a star-shaped cookie or a crescent moon) with an adorable paw. Style: Soft, rounded, clean vector art with minimal line weights, sugary pastel colors, gentle blush. Background: Solid #00b140. 1:1 square aspect ratio.",
    "toon": "A playful, stylized cartoon illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose with all 4 limbs visible. Do not change the animal's physical appearance. The pet is the central focus, standing in a cheerful pose and wearing a simple, bright blue collar with a small bone-shaped tag, perhaps holding a vibrant red ball in its mouth. Style: Friendly, hand-drawn vector art feel, soft rounded lines, warm gradient shading, vibrant friendly colors. Background: Solid #00b140. 1:1 square aspect ratio.",
    "hypebeast": "A high-contrast vector-style illustration of the EXACT same pet from the input image. CRITICAL: You must strictly preserve the input pet's original facial features, expression, fur colors, markings, spot patterns, ear shape, and pose with all 4 limbs visible. Do not change the animal's physical appearance. The pet is the central focus, styled in Hypebeast streetwear, wearing a glossy, oversized designer puffer jacket in vibrant orange or metallic silver, a chunky gold cuban link chain with a large bone-shaped pendant, high-end hype sneakers on all four paws, and stylized streetwear sunglasses pushed up on its forehead. Style: Clean vector lines, flat cel-shading, bold saturated colors. Background: Solid #00b140. 1:1 square aspect ratio."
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

def remove_background_and_add_border(image_bytes: bytes, border_thickness: int = 25) -> bytes:
    """Removes background and adds a white sticker border. Returns a 300 DPI PNG as bytes."""
    # 1. Remove background using U2Net model
    bg_removed_bytes = rembg.remove(image_bytes)
    
    # 2. Convert to RGBA numpy array
    img = Image.open(io.BytesIO(bg_removed_bytes)).convert("RGBA")
    img_arr = np.array(img)
    
    # 3. Extract alpha channel
    alpha = img_arr[:, :, 3]
    
    # 4. Dilate alpha to create the border mask using a circular kernel
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (border_thickness, border_thickness))
    dilated_alpha = cv2.dilate(alpha, kernel, iterations=1)
    
    # 5. Create a white border layer
    border_layer = np.zeros_like(img_arr)
    border_layer[:, :, 0] = 255
    border_layer[:, :, 1] = 255
    border_layer[:, :, 2] = 255
    border_layer[:, :, 3] = dilated_alpha
    
    # Smooth the border alpha for anti-aliasing
    border_layer[:, :, 3] = cv2.GaussianBlur(border_layer[:, :, 3], (3, 3), 0)
    
    # 6. Composite the original transparent image over the white border
    border_img = Image.fromarray(border_layer, "RGBA")
    final_img = Image.alpha_composite(border_img, img)
    
    # 7. Save as a 300 DPI print-ready PNG
    out_io = io.BytesIO()
    final_img.save(out_io, format="PNG", dpi=(300, 300))
    return out_io.getvalue()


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

import random
import resend
import stripe

resend.api_key = os.getenv("RESEND_API_KEY")
stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

class OrderItem(BaseModel):
    size: str
    quantity: int

class ShippingDetails(BaseModel):
    fullName: str
    address: str
    city: str
    zip: str
    email: str

class OrderPayload(BaseModel):
    items: list[OrderItem]
    shipping: ShippingDetails
    total: float
    imageUrl: str | None = None

@app.post("/order")
async def place_order(payload: OrderPayload):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    
    order_id = f"ORD-{random.randint(10000, 99999)}"
    
    if token and chat_id:
        items_str = "\n".join([f"- {item.quantity}x {item.size} sticker" for item in payload.items])
        text = (
            f"🛍️ *New PawPeel Order!* ({order_id})\n\n"
            f"👤 *Customer:* {payload.shipping.fullName}\n"
            f"✉️ *Email:* {payload.shipping.email}\n"
            f"📍 *Shipping:* {payload.shipping.address}, {payload.shipping.city} {payload.shipping.zip}\n\n"
            f"📦 *Items:*\n{items_str}\n\n"
            f"💰 *Total:* ${payload.total:.2f}"
        )
        try:
            resp = requests.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
                timeout=10,
            )
            resp.raise_for_status()
        except Exception as e:
            print(f"Telegram send failed: {e}")

    # -- Email via Resend --
    if resend.api_key and resend.api_key != "YOUR_RESEND_API_KEY_HERE":
        items_html = "".join([
            f"<li><strong>{item.quantity}x</strong> {item.size} sticker</li>"
            for item in payload.items
        ])
        
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <div style="background-color: #000; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="color: white; margin: 0; text-transform: uppercase;">PawPeel</h1>
            </div>
            <div style="padding: 20px; border: 4px solid #000; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
                <h2 style="text-transform: uppercase;">Order Confirmed! 🎉</h2>
                <p>Hi <b>{payload.shipping.fullName.split(' ')[0]}</b>,</p>
                <p>We're getting your custom stickers ready! Here are your order details:</p>
                
                <div style="background-color: #f8fafc; padding: 15px; border-radius: 8px; border: 2px solid #e2e8f0; margin: 20px 0;">
                    <p style="margin-top: 0; font-weight: bold; font-size: 16px; text-transform: uppercase;">Order {order_id}</p>
                    <ul style="margin-bottom: 0;">
                        {items_html}
                    </ul>
                </div>
                
                <p><strong>Total Paid:</strong> ${payload.total:.2f}</p>
                
                <hr style="border: none; border-top: 2px dashed #cbd5e1; margin: 20px 0;" />
                
                <h3 style="text-transform: uppercase;">Shipping to:</h3>
                <p style="margin-bottom: 0;">
                    {payload.shipping.fullName}<br>
                    {payload.shipping.address}<br>
                    {payload.shipping.city}, {payload.shipping.zip}
                </p>
            </div>
            <div style="text-align: center; margin-top: 20px; color: #64748b; font-size: 12px; font-weight: bold;">
                <p>© 2026 PawPeel. All rights reserved.</p>
            </div>
        </div>
        """
        
        try:
            resend.Emails.send({
                "from": "PawPeel <onboarding@resend.dev>",
                "to": payload.shipping.email,
                "subject": f"Your PawPeel Order Confirmed! ({order_id})",
                "html": html_content
            })
            print("Resend email dispatched successfully.")
        except Exception as e:
            print(f"Resend email failed: {e}")
            
    # -- Save to Firestore --
    if db:
        try:
            doc_ref = db.collection("orders").document(order_id)
            doc_ref.set({
                "orderId": order_id,
                "shipping": payload.shipping.model_dump(),
                "items": [item.model_dump() for item in payload.items],
                "total": payload.total,
                "imageUrl": payload.imageUrl,
                "status": "pending",
                "createdAt": firestore.SERVER_TIMESTAMP
            })
            print(f"Order {order_id} saved to Firestore.")
        except Exception as e:
            print(f"Firestore save failed: {e}")

    return {
        "success": True,
        "orderId": order_id,
        "message": "Order processed successfully!"
    }

@app.post("/create-payment-intent")
async def create_payment_intent(payload: dict):
    try:
        total = payload.get("total", 0)
        # Convert total to cents
        amount = int(total * 100)
        
        if not stripe.api_key or stripe.api_key == "sk_test_...":
            # For local testing if key is not yet provided, return a dummy secret
            # so the frontend doesn't crash, but it won't actually work with Stripe elements
            return {"clientSecret": "pi_123_secret_456"}

        intent = stripe.PaymentIntent.create(
            amount=amount,
            currency="usd",
            automatic_payment_methods={"enabled": True},
        )
        return {"clientSecret": intent.client_secret}
    except Exception as e:
        print(f"Failed to create payment intent: {e}")
        return {"error": str(e)}, 400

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

    if style == "test_bypass":
        print("Bypassing Fal.ai generation for testing.")
        return Response(content=image_data, media_type="image/jpeg")

    print(f"Generating for style: {style}")
    print(f"Sending prompt to fal-ai/flux/dev/image-to-image:\n{final_prompt}")

    try:
        handler = fal_client.submit(
            "fal-ai/flux/dev/image-to-image",
            arguments={
                "image_url": data_uri,
                "prompt": final_prompt,
                "strength": 0.85,
                "output_format": "jpeg",
                "num_images": 1,
            },
        )
        result = handler.get()
        if not result or "images" not in result:
            print(f"Fal.ai returned unexpected result: {result}")
            return Response(content=image_data, media_type="image/jpeg")

        generated_url = result["images"][0]["url"]
        response = requests.get(generated_url)
        print("Successfully generated image. Processing background and border...")
        
        final_png_bytes = remove_background_and_add_border(response.content)
        return Response(content=final_png_bytes, media_type="image/png")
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
        
        if style == "test_bypass":
            import asyncio
            yield send_event("generating", "Bypassing generation for testing...", 50)
            await asyncio.sleep(1) # simulate brief network delay
            yield send_event("complete", "Done!", 100, image=data_uri)
            return
            
        print(f"Generating for style: {style}")
        print(f"Sending prompt to fal-ai/flux/dev/image-to-image:\n{final_prompt}")

        yield send_event("generating", "Generating 'Tactical' style...", 60)

        try:
            handler = fal_client.submit(
                "fal-ai/flux/dev/image-to-image",
                arguments={
                    "image_url": data_uri,
                    "prompt": final_prompt,
                    "strength": 0.85,
                    "output_format": "jpeg",
                    "num_images": 1,
                },
            )
            result = handler.get()
            if not result or "images" not in result:
                yield send_event("error", "Error generating image", 100)
                return

            generated_url = result["images"][0]["url"]
            yield send_event("downloading", "Downloading styled image...", 75)

            # fetch to create base64 again to send to frontend
            response = requests.get(generated_url)
            
            yield send_event("processing", "Removing background and generating sticker border...", 85)
            final_png_bytes = remove_background_and_add_border(response.content)
            
            img_b64 = base64.b64encode(final_png_bytes).decode("utf-8")

            # Save to Firebase Storage
            firebase_url = None
            if bucket:
                try:
                    blob = bucket.blob(f"stickers/{uuid.uuid4()}.png")
                    blob.upload_from_string(final_png_bytes, content_type="image/png")
                    blob.make_public()
                    firebase_url = blob.public_url
                    print(f"Image uploaded to Firebase Storage: {firebase_url}")
                except Exception as e:
                    print(f"Firebase Storage upload failed: {e}")

            # Always returning png format in base64 string
            payload = {
                "step": "complete", 
                "message": "Done!", 
                "progress": 100, 
                "image": f"data:image/png;base64,{img_b64}"
            }
            if firebase_url:
                payload["image_url"] = firebase_url
                
            yield f"data: {json.dumps(payload)}\n\n"

        except Exception as e:
            print(f"Fal.ai generation failed: {e}")
            yield send_event("error", f"Generation failed: {str(e)}", 100)

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
