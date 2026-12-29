import sys
import os
from pathlib import Path

# Ensure backend directory is in python system path for flat imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import io
import json
import base64
import requests
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
import uvicorn
import uuid
import firebase_admin
from firebase_admin import credentials, storage, firestore
from pydantic import BaseModel
from pricing import CATALOG_VERSION, DIGITAL_PACK_CENTS, quote_order, describe_item
from google.api_core.exceptions import AlreadyExists
import random
import resend
import stripe

# Import config, generate, and postprocess modules
from config import STYLE_PROMPTS
from generate import generate_sticker
from postprocess import green_to_transparent

# Load .env from parent directory
env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=env_path)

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

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Backend is running and ready!"}

# --- Contact Form -> Telegram ---

class ContactMessage(BaseModel):
    name: str
    email: str
    message: str
    context: str | None = None

class LeadPromoPayload(BaseModel):
    email: str
    styleId: str | None = "custom"
    petType: str | None = "dog"
    sheets: int | None = 2

@app.post("/contact")
async def send_contact(payload: ContactMessage):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        return {"ok": False, "error": "Telegram not configured"}

    context_line = f"📌 *Context:* {payload.context}\n" if payload.context else ""
    text = (
        f"📬 *New PawPeel Message*\n\n"
        f"👤 *Name:* {payload.name}\n"
        f"✉️ *Email:* {payload.email}\n"
        f"{context_line}\n"
        f"💬 *Message:*\n{payload.message}"
    )
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
            timeout=10,
        )
        resp.raise_for_status()
        return {"ok": True, "delivery": "railway-telegram"}
    except Exception as e:
        print(f"Telegram send failed: {e}")
        return {"ok": False, "error": str(e)}


@app.post("/notify/lead")
async def notify_lead(request: Request, payload: LeadPromoPayload):
    ip = request.client.host if request.client else "unknown"
    if not lead_limiter.is_allowed(ip):
        raise HTTPException(status_code=429, detail="Already received your request.")

    email = (payload.email or "").strip()[:200]
    if not email or "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if token and chat_id:
        pet_type = "cat" if payload.petType == "cat" else "dog"
        style_id = (payload.styleId or "custom").strip()[:40]
        sheets = payload.sheets or 2
        text = (
            f"🎯 *New PawPeel Promo Lead*\n\n"
            f"✉️ *Email:* {email}\n"
            f"🐾 *Pet:* {pet_type}\n"
            f"🎨 *Style:* {style_id}\n"
            f"📦 *Pack viewed:* {sheets} sheet(s)\n"
            f"🎟️ *Code unlocked:* `SAVE15`"
        )
        try:
            requests.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
                timeout=10,
            )
        except Exception as e:
            print(f"Telegram lead notification failed: {e}")

    return {"ok": True, "promoCode": "SAVE15"}

# --- Orders and Stripe Payment ---

resend.api_key = os.getenv("RESEND_API_KEY")
stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

class OrderItem(BaseModel):
    size: str
    quantity: int

class ShippingDetails(BaseModel):
    fullName: str
    address: str
    address2: str | None = None
    city: str
    state: str
    zip: str
    email: str

class OrderPayload(BaseModel):
    orderId: str | None = None
    paymentIntentId: str | None = None
    items: list[OrderItem] | None = None
    shipping: ShippingDetails | None = None
    total: float | None = None
    imageUrl: str | None = None
    promoCode: str | None = None
    digitalPack: bool | None = None

# --- InMemory IP-Based Rate Limiter ---
import time
from collections import defaultdict

class InMemoryRateLimiter:
    def __init__(self, limit: int, window: int):
        self.limit = limit
        self.window = window
        self.requests = defaultdict(list)

    def is_allowed(self, ip: str) -> bool:
        now = time.time()
        # Keep only requests within the sliding window
        self.requests[ip] = [t for t in self.requests[ip] if now - t < self.window]
        if len(self.requests[ip]) >= self.limit:
            return False
        self.requests[ip].append(now)
        return True

# Rate limit: max 5 generations per minute per IP
generation_limiter = InMemoryRateLimiter(limit=5, window=60)
lead_limiter = InMemoryRateLimiter(limit=5, window=600)


# --- Reusable Order Fulfillment Helper ---
async def fulfill_order(order_id: str, data: dict, total_amount: float):
    if not db:
        raise HTTPException(503, "Order storage is unavailable. Your payment can be reconciled by support.")
    # Deduplication: check if order exists in Firestore
    if db:
        try:
            doc_ref = db.collection("orders").document(order_id)
            doc = doc_ref.get()
            if doc.exists:
                print(f"Order {order_id} already exists. Skipping duplicate fulfillment.")
                return
            
            # Map webhook flat keys or model dump to standard shipping dictionary
            shipping_info = {
                "fullName": data.get("shipping_fullName", data.get("fullName", "")),
                "email": data.get("shipping_email", data.get("email", "")),
                "address": data.get("shipping_address", data.get("address", "")),
                "address2": data.get("shipping_address2", data.get("address2", "")) or None,
                "city": data.get("shipping_city", data.get("city", "")),
                "state": data.get("shipping_state", data.get("state", "")),
                "zip": data.get("shipping_zip", data.get("zip", "")),
                "country": data.get("shipping_country", "US")
            } if "shipping_fullName" in data else data.get("shipping", {})

            # Parse items from JSON string if coming from Stripe metadata
            items_list = data.get("items", [])
            if isinstance(items_list, str):
                try:
                    items_list = json.loads(items_list)
                except Exception:
                    pass

            has_digital_pack = str(data.get("digitalPack", "")).lower() == "true" or data.get("digitalPack") is True

            doc_ref.create({
                "orderId": order_id,
                "shipping": shipping_info,
                "items": items_list,
                "total": total_amount,
                "catalogVersion": data.get("catalogVersion", "legacy-individual-v1"),
                "styleId": data.get("styleId"),
                "sheetCount": int(data.get("sheetCount", 0)),
                "stickerCount": int(data.get("stickerCount", sum(i.get("quantity", 0) for i in items_list))),
                "digitalPack": has_digital_pack,
                "pricing": {key: int(data.get(key, 0)) for key in ["subtotalCents", "discountCents", "digitalPackCents", "shippingCents", "totalCents"]},
                "paymentStatus": "paid",
                "paymentIntentId": data.get("paymentIntentId"),
                "shippingMethod": data.get("shippingMethod", "legacy"),
                "trackingProvider": "Letter-Track" if data.get("catalogVersion") == CATALOG_VERSION else None,
                "trackingReference": None,
                "trackingNumber": None,
                "trackingUrl": None,
                "artworkApproved": data.get("catalogVersion") == CATALOG_VERSION,

                "imageUrl": data.get("imageUrl"),
                "promoCode": data.get("promoCode"),
                "referralSource": data.get("referralSource"),
                "utmData": data.get("utmData"),
                "status": "pending",
                "createdAt": firestore.SERVER_TIMESTAMP
            })
            print(f"Order {order_id} saved to Firestore via fulfillment.")
        except AlreadyExists:
            return
        except Exception as e:
            print(f"Firestore fulfillment save failed: {e}")
            raise HTTPException(503, "Order storage is temporarily unavailable. Please contact support.")
    
    # Telegram Notification
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if token and chat_id:
        shipping_name = data.get("shipping_fullName", "")
        if not shipping_name and "shipping" in data:
            shipping_name = data["shipping"].get("fullName", "")
        
        shipping_email = data.get("shipping_email", "")
        if not shipping_email and "shipping" in data:
            shipping_email = data["shipping"].get("email", "")
            
        shipping_addr = data.get("shipping_address", "")
        shipping_addr2 = data.get("shipping_address2", "")
        shipping_city = data.get("shipping_city", "")
        shipping_state = data.get("shipping_state", "")
        shipping_zip = data.get("shipping_zip", "")
        
        if not shipping_addr and "shipping" in data:
            shipping_info = data["shipping"]
            shipping_addr = shipping_info.get("address", "")
            shipping_addr2 = shipping_info.get("address2", "")
            shipping_city = shipping_info.get("city", "")
            shipping_state = shipping_info.get("state", "")
            shipping_zip = shipping_info.get("zip", "")
            
        addr_lines = [shipping_addr]
        if shipping_addr2:
            addr_lines.append(shipping_addr2)
        addr_lines.append(f"{shipping_city}, {shipping_state} {shipping_zip}")
        shipping_addr = ", ".join([l for l in addr_lines if l])

        items_list = data.get("items", [])
        if isinstance(items_list, str):
            try:
                items_list = json.loads(items_list)
            except Exception:
                pass
        items_str = "\n".join([f"- {describe_item(item)}" for item in items_list])
        has_digital_pack = str(data.get("digitalPack", "")).lower() == "true" or data.get("digitalPack") is True
        if has_digital_pack:
            items_str += "\n- Digital Sticker PNG Pack (+$3.99)"
        
        promo_code = data.get("promoCode", "")
        ref_source = data.get("referralSource", "")
        
        promo_info = []
        if ref_source:
            promo_info.append(f"🔗 *Influencer Link:* @{ref_source}")
        if promo_code:
            promo_info.append(f"🎟️ *Promo Code:* `{promo_code}`")
            
        promo_str = "\n".join(promo_info) + "\n\n" if promo_info else ""

        text = (
            f"🛍️ *New PawPeel Order!* ({order_id})\n\n"
            f"👤 *Customer:* {shipping_name}\n"
            f"✉️ *Email:* {shipping_email}\n"
            f"📍 *Shipping:* {shipping_addr}\n\n"
            f"📦 *Items:*\n{items_str}\n\n"
            f"{promo_str}"
            f"💰 *Total:* ${total_amount:.2f}"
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

    # Email via Resend (from official@updates.pawpeel.com)
    if resend.api_key and resend.api_key != "YOUR_RESEND_API_KEY_HERE":
        shipping_email = data.get("shipping_email", "")
        if not shipping_email and "shipping" in data:
            shipping_email = data["shipping"].get("email", "")
        
        shipping_name = data.get("shipping_fullName", "")
        if not shipping_name and "shipping" in data:
            shipping_name = data["shipping"].get("fullName", "")
            
        items_list = data.get("items", [])
        if isinstance(items_list, str):
            try:
                items_list = json.loads(items_list)
            except Exception:
                pass
        items_html = "".join([
            f"<li>{describe_item(item)}</li>"
            for item in items_list
        ])
        has_digital_pack = str(data.get("digitalPack", "")).lower() == "true" or data.get("digitalPack") is True
        if has_digital_pack:
            items_html += "<li>Digital Sticker PNG Pack (iMessage &amp; WhatsApp)</li>"
        
        shipping_addr_html = data.get("shipping_address", "")
        shipping_addr2 = data.get("shipping_address2", "")
        shipping_city = data.get("shipping_city", "")
        shipping_state = data.get("shipping_state", "")
        shipping_zip = data.get("shipping_zip", "")

        if not shipping_addr_html and "shipping" in data:
            shipping_info = data["shipping"]
            shipping_addr_html = shipping_info.get("address", "")
            shipping_addr2 = shipping_info.get("address2", "")
            shipping_city = shipping_info.get("city", "")
            shipping_state = shipping_info.get("state", "")
            shipping_zip = shipping_info.get("zip", "")

        addr_parts = [shipping_name, shipping_addr_html]
        if shipping_addr2:
            addr_parts.append(shipping_addr2)
        addr_parts.append(f"{shipping_city}, {shipping_state} {shipping_zip}")
        shipping_addr_html = "<br>".join([p for p in addr_parts if p])

        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
            <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0; box-shadow: 4px 4px 0px 0px #3E2A1B;">
                <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; text-shadow: 2px 2px 0px #3E2A1B;"><span style="color:#3E2A1B;">Paw</span>Peel 🐾</h1>
            </div>
            <div style="padding: 30px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff; box-shadow: 4px 4px 0px 0px #3E2A1B;">
                <h2 style="text-transform: uppercase; font-size: 24px; font-weight: 900; margin-top: 0; color: #121212; border-bottom: 4px solid #000; padding-bottom: 10px;">Order Confirmed! 🎉</h2>
                <p style="font-size: 16px; line-height: 1.5; font-weight: bold; margin-top: 20px;">Hi {shipping_name.split(' ')[0] if shipping_name else 'there'},</p>
                <p style="font-size: 15px; line-height: 1.5; color: #4b5563;">We've received your order and our printing team is already getting your custom pet stickers ready! Here are your order details:</p>
                
                <div style="background-color: #FFFBE6; padding: 20px; border: 3px solid #000; border-radius: 12px; margin: 24px 0;">
                    <p style="margin-top: 0; font-weight: 900; font-size: 16px; text-transform: uppercase; color: #EF6D55; border-bottom: 2px dashed #3E2A1B; padding-bottom: 8px;">Order {order_id}</p>
                    <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6; color: #121212;">
                        {items_html}
                    </ul>
                </div>
                
                <table style="width: 100%; border-collapse: collapse; margin: 20px 0; border-top: 3px solid #000; border-bottom: 3px solid #000;">
                    <tr>
                        <td style="padding: 10px 0; font-weight: 900; font-size: 18px; text-transform: uppercase;">Total Paid:</td>
                        <td style="padding: 10px 0; text-align: right; font-weight: 900; font-size: 20px; color: #EF6D55;">${total_amount:.2f}</td>
                    </tr>
                </table>
                
                <h3 style="text-transform: uppercase; font-size: 16px; font-weight: 900; margin-top: 24px; color: #121212;">Shipping Address:</h3>
                <div style="background-color: #f8fafc; padding: 15px; border: 2px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px; line-height: 1.5; color: #334155; font-weight: bold;">
                    {shipping_addr_html}
                </div>

                <div style="text-align: center; margin-top: 32px;">
                    <a href="https://pawpeel.com" target="_blank" style="display: inline-block; background-color: #FFC107; color: #000000; text-decoration: none; padding: 14px 28px; font-size: 16px; font-weight: 900; text-transform: uppercase; border: 3px solid #000; border-radius: 12px; box-shadow: 3px 3px 0px 0px #000;">
                        Visit Our Site 🐾
                    </a>
                </div>
                
                <p style="margin-top: 30px; font-size: 13px; line-height: 1.5; color: #64748b; font-weight: bold; text-align: center;">
                    Have questions about your design or shipping? Reply directly to this email or contact us at <a href="mailto:official@updates.pawpeel.com" style="color: #EF6D55; text-decoration: underline;">official@updates.pawpeel.com</a>.
                </p>
            </div>
            <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px; font-weight: bold;">
                <div style="margin-bottom: 10px;">
                    <a href="https://www.tiktok.com/@pawpeel" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">TikTok</a> |
                    <a href="https://www.facebook.com/profile.php?id=61591732273791" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Facebook</a> |
                    <a href="https://www.instagram.com/pawpeelstickers/" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Instagram</a>
                </div>
                <p>© 2026 PawPeel. All rights reserved. Keep Pawsing!</p>
            </div>
        </div>
        """
        
        try:
            resend.Emails.send({
                "from": "PawPeel <official@updates.pawpeel.com>",
                "to": shipping_email,
                "subject": f"Your PawPeel Order Confirmed! ({order_id})",
                "html": html_content
            })
            print("Resend email dispatched successfully.")
        except Exception as e:
            print(f"Resend email failed: {e}")


@app.post("/order")
async def place_order(payload: OrderPayload):
    # Only Stripe-verified payment metadata can enter fulfillment.
    if not payload.paymentIntentId:
        raise HTTPException(400, "A confirmed payment is required.")
    try:
        intent = stripe.PaymentIntent.retrieve(payload.paymentIntentId)
    except Exception:
        raise HTTPException(400, "Unable to verify payment. Please contact support.")
    if intent.status != "succeeded" or intent.metadata.get("orderId") != payload.orderId:
        raise HTTPException(409, "Payment has not been confirmed for this order.")
    metadata = dict(intent.metadata)
    metadata["paymentIntentId"] = intent.id
    await fulfill_order(payload.orderId, metadata, intent.amount_received / 100)
    return {"success": True, "orderId": payload.orderId, "message": "Order confirmed."}


@app.get("/catalog")
def get_catalog():
    from pricing import SIZES, BUNDLES
    return {"version": CATALOG_VERSION, "sizes": {k: {"inches": v[0], "stickersPerSheet": v[1]} for k, v in SIZES.items()},
            "bundles": BUNDLES, "digitalPackCents": DIGITAL_PACK_CENTS, "shippingCents": 0, "freeShippingSheets": 1, "country": "US"}


@app.post("/create-payment-intent")
async def create_payment_intent(payload: dict):
    if payload.get("catalogVersion") != CATALOG_VERSION:
        raise HTTPException(409, "Our sheet options have changed. Please refresh the page and choose your sheets.")
    digital_pack = bool(payload.get("digitalPack", False))
    try:
        quote = quote_order(payload.get("items"), payload.get("promoCode"), digital_pack=digital_pack)
    except (ValueError, TypeError, AttributeError) as error:
        raise HTTPException(400, str(error))
    style_id = payload.get("styleId")
    if not isinstance(style_id, str) or style_id not in STYLE_PROMPTS:
        raise HTTPException(400, "Choose one valid sticker style.")
    shipping = payload.get("shipping")
    if not isinstance(shipping, dict) or shipping.get("country") != "US":
        raise HTTPException(400, "Standard letter shipping is available for U.S. addresses only.")
    for key in ["fullName", "email", "address", "city", "state", "zip"]:
        if not isinstance(shipping.get(key), str) or not shipping[key].strip() or len(shipping[key]) > 200:
            raise HTTPException(400, "Complete your U.S. shipping details.")
    image_url = payload.get("imageUrl")
    if not isinstance(image_url, str) or not image_url.startswith("https://") or len(image_url) > 500:
        raise HTTPException(400, "Please generate and approve your sticker artwork before checkout.")
    # Reject a stale browser quote instead of silently charging a different amount.
    try:
        displayed_cents = round(float(payload.get("total", -1)) * 100)
    except (ValueError, TypeError, OverflowError):
        raise HTTPException(400, "Invalid order total.")
    if displayed_cents != quote["totalCents"]:
        raise HTTPException(409, "The order total has changed. Refresh checkout before paying.")
    if not stripe.api_key or stripe.api_key == "sk_test_...":
        raise HTTPException(503, "Payments are temporarily unavailable.")
    order_id = f"ORD-{uuid.uuid4().hex[:12].upper()}"
    metadata = {
        "orderId": order_id, "imageUrl": image_url, "styleId": style_id,
        "catalogVersion": CATALOG_VERSION, "shippingMethod": "us_standard_letter",
        "digitalPack": str(quote["digitalPack"]).lower(),
        "items": json.dumps(quote["items"]),
        "promoCode": (payload.get("promoCode") or "").strip().upper(),
        "referralSource": str(payload.get("referralSource") or "")[:500],
        "utmData": json.dumps(payload.get("utmData") or {})[:500],
        **{key: str(value) for key, value in quote.items() if key.endswith("Cents") or key in ["sheetCount", "stickerCount"]},
        **{f"shipping_{key}": shipping.get(key, "") or "" for key in ["fullName", "email", "address", "address2", "city", "state", "zip", "country"]},
    }
    try:
        intent = stripe.PaymentIntent.create(amount=quote["totalCents"], currency="usd",
            automatic_payment_methods={"enabled": True, "allow_redirects": "never"}, metadata=metadata)
    except Exception:
        raise HTTPException(502, "Unable to initialize payment. Please try again later.")
    return {"clientSecret": intent.client_secret, "paymentIntentId": intent.id,
            "orderId": order_id, "totalCents": quote["totalCents"]}


@app.get("/stripe-key")
def get_stripe_key():
    pub_key = (
        os.getenv("STRIPE_PUBLISHABLE_KEY") or 
        os.getenv("STRIPE_PUBLIC_KEY") or 
        os.getenv("VITE_STRIPE_PUBLIC_KEY") or 
        "pk_test_dummy"
    )
    return {"publishableKey": pub_key}



@app.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    webhook_secret = os.getenv("STRIPE_WEBHOOK_SECRET")

    if not webhook_secret:
        raise HTTPException(503, "Payment webhook is not configured.")
    else:
        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, webhook_secret
            )
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid payload")
        except stripe.error.SignatureVerificationError:
            raise HTTPException(status_code=400, detail="Invalid signature")

    if event.get("type") == "payment_intent.succeeded":
        payment_intent = event["data"]["object"]
        metadata = dict(payment_intent.get("metadata", {}))
        metadata["paymentIntentId"] = payment_intent.get("id")
        order_id = metadata.get("orderId")
        if order_id:
            total_amount = payment_intent.get("amount_received", payment_intent.get("amount", 0)) / 100.0
            await fulfill_order(order_id, metadata, total_amount)
            print(f"Stripe webhook successfully fulfilled order {order_id}")
        else:
            print("Webhook payment_intent.succeeded received but no orderId in metadata.")

    return {"status": "success"}

@app.post("/v2/generate")
async def generate(
    request: Request,
    photo: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("pet"),
    transparent: bool = Form(True),
):
    ip = request.client.host if request.client else "unknown"
    if not generation_limiter.is_allowed(ip):
        raise HTTPException(status_code=429, detail="Too many image generation requests. Please wait a minute before trying again.")

    if style not in STYLE_PROMPTS:
        raise HTTPException(400, f"Unknown style '{style}'. Available: {list(STYLE_PROMPTS)}")
    photo_bytes = await photo.read()
    if not photo_bytes:
        raise HTTPException(400, "Empty upload.")
    try:
        sticker_png = generate_sticker(photo_bytes, style=style, pet_type=pet_type)
    except RuntimeError as e:
        raise HTTPException(422, str(e))  # model returned no image (e.g. safety block)
    except ValueError as e:
        raise HTTPException(400, str(e))

    if transparent:
        sticker_png = green_to_transparent(sticker_png)
    return Response(content=sticker_png, media_type="image/png")

# --- Frontend API Route Mapping ---

@app.post("/process-image")
async def process_image(
    request: Request,
    file: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("dog"),
):
    ip = request.client.host if request.client else "unknown"
    if not generation_limiter.is_allowed(ip):
        raise HTTPException(status_code=429, detail="Too many image generation requests. Please wait a minute before trying again.")

    if style == "test_bypass":
        print("Bypassing generation for testing.")
        image_data = await file.read()
        return Response(content=image_data, media_type=file.content_type)

    if style not in STYLE_PROMPTS:
        raise HTTPException(400, f"Unknown style '{style}'. Available: {list(STYLE_PROMPTS)}")

    photo_bytes = await file.read()
    if not photo_bytes:
        raise HTTPException(400, "Empty upload.")

    try:
        sticker_png = generate_sticker(photo_bytes, style=style, pet_type=pet_type)
        sticker_png = green_to_transparent(sticker_png)
        return Response(content=sticker_png, media_type="image/png")
    except RuntimeError as e:
        raise HTTPException(422, str(e))
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/process-image-stream")
async def process_image_stream(
    request: Request,
    file: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("dog"),
):
    ip = request.client.host if request.client else "unknown"
    if not generation_limiter.is_allowed(ip):
        raise HTTPException(status_code=429, detail="Too many image generation requests. Please wait a minute before trying again.")

    photo_bytes = await file.read()

    async def event_generator():
        def send_event(step: str, message: str, progress: int, image: str | None = None):
            payload = {"step": step, "message": message, "progress": progress}
            if image is not None:
                payload["image"] = image
            return f"data: {json.dumps(payload)}\n\n"

        if style == "test_bypass":
            yield send_event("uploading", "Bypassing generation...", 50)
            base64_img = base64.b64encode(photo_bytes).decode("utf-8")
            data_uri = f"data:{file.content_type or 'image/png'};base64,{base64_img}"
            
            firebase_url = None
            if bucket:
                try:
                    ext = Path(file.filename).suffix or ".png" if file.filename else ".png"
                    blob = bucket.blob(f"stickers/{uuid.uuid4()}{ext}")
                    blob.upload_from_string(photo_bytes, content_type=file.content_type, timeout=5)
                    blob.make_public()
                    firebase_url = blob.public_url
                except Exception as e:
                    print(f"Firebase Storage upload failed: {e}")
                    
            payload = {
                "step": "complete",
                "message": "Done!",
                "progress": 100,
                "image": data_uri
            }
            if firebase_url:
                payload["image_url"] = firebase_url
            yield f"data: {json.dumps(payload)}\n\n"
            return

        if not photo_bytes:
            yield send_event("error", "Please upload a valid pet photo.", 100)
            return

        if style not in STYLE_PROMPTS:
            yield send_event("error", f"Unknown style '{style}'.", 100)
            return

        yield send_event("uploading", "Reading your pet photo...", 20)

        import asyncio

        def _upload_to_firebase(png_bytes: bytes) -> str | None:
            if not bucket:
                return None
            blob = bucket.blob(f"stickers/{uuid.uuid4()}.png")
            blob.upload_from_string(png_bytes, content_type="image/png", timeout=8)
            blob.make_public()
            return blob.public_url

        try:
            yield send_event("generating", f"Illustrating your {style.title()} sticker...", 35)

            gen_task = asyncio.create_task(
                asyncio.to_thread(generate_sticker, photo_bytes, style, pet_type)
            )
            heartbeats = [
                ("analyzing", "Capturing fur patterns & expression...", 48),
                ("generating", f"Drawing {style.title()} details...", 62),
                ("outlining", "Adding bold lines & die-cut sticker border...", 74),
            ]
            hb_idx = 0
            while not gen_task.done():
                done, _ = await asyncio.wait({gen_task}, timeout=2.2)
                if done:
                    break
                if hb_idx < len(heartbeats):
                    step_name, msg, pct = heartbeats[hb_idx]
                    yield send_event(step_name, msg, pct)
                    hb_idx += 1
                else:
                    yield ": keep-alive\n\n"

            sticker_green = await gen_task

            yield send_event("processing", "Removing background for clean die-cut edge...", 86)

            sticker_transparent = await asyncio.to_thread(
                green_to_transparent, sticker_green
            )

            img_b64 = base64.b64encode(sticker_transparent).decode("utf-8")
            data_uri = f"data:image/png;base64,{img_b64}"

            firebase_url = None
            if bucket:
                try:
                    yield send_event("saving", "Preparing print-ready preview...", 94)
                    firebase_url = await asyncio.to_thread(_upload_to_firebase, sticker_transparent)
                    if firebase_url:
                        print(f"Sticker uploaded to Firebase Storage: {firebase_url}")
                except Exception as e:
                    print(f"Firebase Storage upload failed: {e}")

            payload = {
                "step": "complete",
                "message": "Done!",
                "progress": 100,
                "image": data_uri,
            }
            if firebase_url:
                payload["image_url"] = firebase_url

            yield f"data: {json.dumps(payload)}\n\n"

        except Exception as e:
            print(f"Generation failed: {e}")
            yield send_event("error", f"Generation failed: {str(e)}", 100)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

# --- Admin Endpoints ---

from fastapi import Header

ADMIN_SECRET = os.getenv("ADMIN_SECRET", "pawpeel-admin-123")

class VerifyPayload(BaseModel):
    passcode: str | None = None
    secret: str | None = None

class StatusUpdatePayload(BaseModel):
    status: str

class ArtworkDownloadPayload(BaseModel):
    url: str
    orderId: str = "order"

@app.post("/admin/verify")
async def admin_verify(payload: VerifyPayload):
    candidate = payload.passcode if payload.passcode is not None else payload.secret
    if not candidate or candidate != ADMIN_SECRET:
        raise HTTPException(401, "Invalid passcode")
    return {"valid": True}

@app.get("/admin/integrations")
async def get_admin_integrations(x_admin_secret: str | None = Header(None)):
    if not ADMIN_SECRET or x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    has_telegram = bool(os.getenv("TELEGRAM_BOT_TOKEN") and os.getenv("TELEGRAM_CHAT_ID"))
    has_stripe = bool(stripe.api_key and stripe.api_key != "sk_test_...")
    has_resend = bool(resend.api_key and resend.api_key != "YOUR_RESEND_API_KEY_HERE")
    has_gemini = bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))
    return {
        "railwayUrl": os.getenv("RAILWAY_PUBLIC_DOMAIN") or "https://pawpeel-production.up.railway.app",
        "railwayHealthy": True,
        "stripeConfigured": has_stripe,
        "catalogLive": True,
        "telegramMode": "direct" if has_telegram else "unconfigured",
        "resendConfigured": has_resend,
        "geminiConfigured": has_gemini,
    }

@app.post("/admin/test-telegram")
async def admin_test_telegram(x_admin_secret: str | None = Header(None)):
    if not ADMIN_SECRET or x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        raise HTTPException(503, "Telegram bot credentials are not configured on Railway.")
    text = "PawPeel Admin Test Notification\nConnected and ready for orders & inquiries."
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text},
            timeout=10,
        )
        resp.raise_for_status()
        return {"ok": True, "delivery": "Railway Telegram Bot API"}
    except Exception as e:
        raise HTTPException(502, f"Telegram test failed: {str(e)}")

@app.post("/admin/download-artwork")
def download_artwork_post(payload: ArtworkDownloadPayload, x_admin_secret: str | None = Header(None)):
    from urllib.parse import urlparse
    if not ADMIN_SECRET or x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    parsed = urlparse((payload.url or "").strip())
    if parsed.scheme != "https" or parsed.hostname not in ("storage.googleapis.com", "firebasestorage.googleapis.com"):
        raise HTTPException(400, "Invalid artwork URL.")
    try:
        response = requests.get(payload.url, stream=True, timeout=15)
        if response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail="Failed to fetch image from source")
        content_type = response.headers.get("content-type", "image/png")
        safe_order_id = "".join(c for c in payload.orderId if c.isalnum() or c in "-_") or "order"

        def iter_content():
            for chunk in response.iter_content(chunk_size=8192):
                yield chunk

        return StreamingResponse(
            iter_content(),
            media_type=content_type,
            headers={"Content-Disposition": f"attachment; filename=pawpeel-{safe_order_id}.png"},
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error proxying artwork download: {e}")
        raise HTTPException(502, f"Error proxying download: {str(e)}")

@app.get("/admin/orders")
async def get_admin_orders(x_admin_secret: str | None = Header(None)):
    if x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(500, "Firestore database not initialized")
        
    try:
        docs = db.collection("orders").order_by("createdAt", direction=firestore.Query.DESCENDING).stream()
        orders = []
        total_sales = 0.0
        pending_count = 0
        printing_count = 0
        shipped_count = 0
        
        for doc in docs:
            data = doc.to_dict()
            if "createdAt" in data and data["createdAt"]:
                try:
                    data["createdAt"] = data["createdAt"].isoformat()
                except Exception:
                    data["createdAt"] = str(data["createdAt"])
            orders.append(data)
            
            # Aggregate status counts
            status = data.get("status", "pending")
            if status == "pending":
                pending_count += 1
            elif status == "printing":
                printing_count += 1
            elif status == "shipped":
                shipped_count += 1
                
            total_sales += float(data.get("total", 0.0))
            
        return {
            "orders": orders,
            "metrics": {
                "totalSales": total_sales,
                "pending": pending_count,
                "printing": printing_count,
                "shipped": shipped_count
            }
        }
    except Exception as e:
        print(f"Error fetching admin orders: {e}")
        raise HTTPException(500, f"Error fetching orders: {str(e)}")

@app.get("/admin/download-image")
def download_image(url: str, orderId: str, secret: str):
    if secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    
    try:
        response = requests.get(url, stream=True)
        if response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail="Failed to fetch image from source")
        
        content_type = response.headers.get("content-type", "image/png")
        
        def iter_content():
            for chunk in response.iter_content(chunk_size=8192):
                yield chunk
                
        return StreamingResponse(
            iter_content(),
            media_type=content_type,
            headers={
                "Content-Disposition": f"attachment; filename=order-{orderId}-sticker.png"
            }
        )
    except Exception as e:
        print(f"Error proxying download: {e}")
        raise HTTPException(500, f"Error proxying download: {str(e)}")

@app.post("/admin/orders/{order_id}/status")
async def update_order_status(
    order_id: str,
    payload: StatusUpdatePayload,
    x_admin_secret: str | None = Header(None)
):
    if x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(500, "Firestore database not initialized")
        
    try:
        doc_ref = db.collection("orders").document(order_id)
        doc = doc_ref.get()
        if not doc.exists:
            raise HTTPException(404, f"Order {order_id} not found")
            
        order_data = doc.to_dict()
        old_status = order_data.get("status", "pending")
        new_status = payload.status
        
        # Update status in Firestore
        doc_ref.update({"status": new_status})
        print(f"Order {order_id} status updated from '{old_status}' to '{new_status}'")
        
        # If new status is shipped, trigger shipping email workflow
        if new_status == "shipped" and old_status != "shipped":
            customer_email = order_data.get("shipping", {}).get("email")
            customer_name = order_data.get("shipping", {}).get("fullName", "Customer")
            shipping_address = order_data.get("shipping", {}).get("address", "")
            shipping_address2 = order_data.get("shipping", {}).get("address2", "")
            shipping_city = order_data.get("shipping", {}).get("city", "")
            shipping_state = order_data.get("shipping", {}).get("state", "")
            shipping_zip = order_data.get("shipping", {}).get("zip", "")
            items = order_data.get("items", [])
            
            if resend.api_key and resend.api_key != "YOUR_RESEND_API_KEY_HERE" and customer_email:
                items_html = "".join([
                    f"<li>{describe_item(item)}</li>"
                    for item in items
                ])
                
                addr_parts = [customer_name, shipping_address]
                if shipping_address2:
                    addr_parts.append(shipping_address2)
                addr_parts.append(f"{shipping_city}, {shipping_state} {shipping_zip}")
                shipping_addr_html = "<br>".join([p for p in addr_parts if p])
                
                html_content = f"""
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
                    <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0; box-shadow: 4px 4px 0px 0px #3E2A1B;">
                        <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; text-shadow: 2px 2px 0px #3E2A1B;"><span style="color:#3E2A1B;">Paw</span>Peel 🐾</h1>
                    </div>
                    <div style="padding: 30px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff; box-shadow: 4px 4px 0px 0px #3E2A1B;">
                        <h2 style="text-transform: uppercase; font-size: 24px; font-weight: 900; margin-top: 0; color: #EF6D55; border-bottom: 4px solid #3E2A1B; padding-bottom: 10px;">Stickers Shipped! 🚀</h2>
                        <p style="font-size: 16px; line-height: 1.5; font-weight: bold; margin-top: 20px;">Hi {customer_name.split(' ')[0]},</p>
                        <p style="font-size: 15px; line-height: 1.5; color: #4b5563;">Great news! Your custom pet stickers have been printed, precision cut, packed up, and shipped. They are officially on their way to you!</p>
                        
                        <div style="background-color: #FFFBE6; padding: 20px; border: 3px solid #000; border-radius: 12px; margin: 24px 0;">
                            <p style="margin-top: 0; font-weight: 900; font-size: 16px; text-transform: uppercase; color: #EF6D55; border-bottom: 2px dashed #3E2A1B; padding-bottom: 8px;">Order {order_id}</p>
                            <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6; color: #121212;">
                                {items_html}
                            </ul>
                        </div>
                        
                        <h3 style="text-transform: uppercase; font-size: 16px; font-weight: 900; margin-top: 24px; color: #121212;">Shipping Details:</h3>
                        <div style="background-color: #f8fafc; padding: 15px; border: 2px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px; line-height: 1.5; color: #334155; font-weight: bold;">
                            {shipping_addr_html}
                        </div>

                        <p style="margin-top: 20px; font-size: 13px; color: #64748b; font-weight: bold;">
                            Standard U.S. letter shipping is estimated at 5–7 business days after production. Letter-Track updates are sent separately by email when postal tracking events are available.
                        </p>

                        <div style="text-align: center; margin-top: 32px;">
                            <a href="https://pawpeel.com" target="_blank" style="display: inline-block; background-color: #FFC107; color: #000000; text-decoration: none; padding: 14px 28px; font-size: 16px; font-weight: 900; text-transform: uppercase; border: 3px solid #000; border-radius: 12px; box-shadow: 3px 3px 0px 0px #000;">
                                Visit Our Site 🐾
                            </a>
                        </div>
                        
                        <p style="margin-top: 30px; font-size: 13px; line-height: 1.5; color: #64748b; font-weight: bold; text-align: center;">
                            Have questions about your tracking or delivery? Reply directly to this email or contact us at <a href="mailto:official@updates.pawpeel.com" style="color: #EF6D55; text-decoration: underline;">official@updates.pawpeel.com</a>.
                        </p>
                    </div>
                    <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px; font-weight: bold;">
                        <div style="margin-bottom: 10px;">
                            <a href="https://www.tiktok.com/@pawpeel" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">TikTok</a> |
                            <a href="https://www.facebook.com/profile.php?id=61591732273791" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Facebook</a> |
                            <a href="https://www.instagram.com/pawpeelstickers/" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Instagram</a>
                        </div>
                        <p>© 2026 PawPeel. All rights reserved. Keep Pawsing!</p>
                    </div>
                </div>
                """
                try:
                    resend.Emails.send({
                        "from": "PawPeel <official@updates.pawpeel.com>",
                        "to": customer_email,
                        "subject": f"Your PawPeel Order Has Shipped! 🚀 ({order_id})",
                        "html": html_content
                    })
                    print(f"Shipping confirmation email sent to {customer_email} via Resend.")
                except Exception as e:
                    print(f"Failed to send shipping confirmation email: {e}")
                    
        return {"success": True, "message": f"Order status updated to {new_status}"}
    except Exception as e:
        print(f"Error updating order status: {e}")
        raise HTTPException(500, f"Error updating status: {str(e)}")

# --- GCP Billing Notification Webhook ---

class PubSubMessage(BaseModel):
    message: dict
    subscription: str

# Cache for in-memory deduplication when Firestore is disabled
notified_alerts_cache = set()

@app.post("/webhooks/gcp-budget")
async def gcp_budget_webhook(payload: PubSubMessage):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        return {"ok": False, "error": "Telegram not configured"}

    try:
        data_b64 = payload.message.get("data")
        if not data_b64:
            return {"ok": False, "error": "No data in message"}
            
        data_decoded = base64.b64decode(data_b64).decode("utf-8")
        budget_info = json.loads(data_decoded)
        
        # 1. Pub/Sub sends routine cost updates periodically even if no threshold is met.
        # The key "alertThresholdExceeded" is ONLY present when a threshold is actually exceeded.
        if "alertThresholdExceeded" not in budget_info:
            print("GCP budget webhook received routine cost update (no threshold exceeded). Skipping alert.")
            return {"ok": True, "message": "Skipped routine update"}

        display_name = budget_info.get("budgetDisplayName", "Google Cloud Budget")
        cost = float(budget_info.get("costAmount", 0.0))
        budget = float(budget_info.get("budgetAmount", 0.0))
        threshold = float(budget_info["alertThresholdExceeded"])
        interval_start = budget_info.get("costIntervalStart", "")
        
        # 2. Prevent duplicate alerts for the same threshold within the same billing period.
        # GCP sends notifications periodically even after a threshold is crossed, repeating the last crossed threshold.
        cache_key = f"{display_name}_{interval_start}_{threshold}"
        
        if db:
            # Firestore-based deduplication
            doc_id = f"budget_{display_name}_{interval_start}_{threshold}".replace("/", "_").replace(" ", "_").replace(":", "_")
            doc_ref = db.collection("budget_alerts").document(doc_id)
            if doc_ref.get().exists:
                print(f"Already notified via Firestore for threshold {threshold} in period {interval_start}. Skipping alert.")
                return {"ok": True, "message": "Already notified (Firestore)"}
            
            # Record notification in Firestore
            doc_ref.set({
                "budgetDisplayName": display_name,
                "costIntervalStart": interval_start,
                "threshold": threshold,
                "costAmount": cost,
                "budgetAmount": budget,
                "notifiedAt": firestore.SERVER_TIMESTAMP
            })
        else:
            # Fallback in-memory deduplication
            if cache_key in notified_alerts_cache:
                print(f"Already notified via Memory for threshold {threshold} in period {interval_start}. Skipping alert.")
                return {"ok": True, "message": "Already notified (Memory)"}
            notified_alerts_cache.add(cache_key)

        text = (
            f"⚠️ *GCP Billing Alert!*\n\n"
            f"📊 *Budget Name:* {display_name}\n"
            f"📈 *Threshold Hit:* {int(threshold * 100)}%\n"
            f"💰 *Current Spend:* ${cost:.2f}\n"
            f"🎯 *Total Budget:* ${budget:.2f}"
        )
        
        requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
            timeout=10,
        )
        return {"ok": True}
    except Exception as e:
        print(f"Failed to process billing alert: {e}")
        return {"ok": False, "error": str(e)}


# --- Archive and Delete Endpoints ---

class ArchivePayload(BaseModel):
    archived: bool

@app.post("/admin/orders/{order_id}/archive")
async def archive_order(
    order_id: str,
    payload: ArchivePayload,
    x_admin_secret: str | None = Header(None)
):
    if x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(500, "Firestore database not initialized")
        
    try:
        doc_ref = db.collection("orders").document(order_id)
        if not doc_ref.get().exists:
            raise HTTPException(404, f"Order {order_id} not found")
        doc_ref.update({"archived": payload.archived})
        print(f"Order {order_id} archived status set to: {payload.archived}")
        return {"success": True, "message": f"Order {order_id} archive state set to {payload.archived}"}
    except Exception as e:
        print(f"Error archiving order: {e}")
        raise HTTPException(500, f"Error archiving order: {str(e)}")

@app.delete("/admin/orders/{order_id}")
async def delete_order(
    order_id: str,
    x_admin_secret: str | None = Header(None)
):
    if x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(500, "Firestore database not initialized")
        
    try:
        doc_ref = db.collection("orders").document(order_id)
        if not doc_ref.get().exists:
            raise HTTPException(404, f"Order {order_id} not found")
        doc_ref.delete()
        print(f"Order {order_id} deleted successfully from Firestore")
        return {"success": True, "message": f"Order {order_id} deleted successfully"}
    except Exception as e:
        print(f"Error deleting order: {e}")
        raise HTTPException(500, f"Error deleting order: {str(e)}")



class TrackingUpdatePayload(BaseModel):
    trackingReference: str = ""
    trackingNumber: str = ""
    trackingUrl: str = ""

@app.post("/admin/orders/{order_id}/tracking")
async def update_order_tracking(order_id: str, payload: TrackingUpdatePayload, x_admin_secret: str | None = Header(None)):
    from urllib.parse import urlparse
    if not ADMIN_SECRET or x_admin_secret != ADMIN_SECRET:
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(503, "Order storage is unavailable")
    reference = (payload.trackingReference or payload.trackingNumber).strip()
    url = payload.trackingUrl.strip()
    if len(reference) > 200 or len(url) > 1000:
        raise HTTPException(400, "Tracking details are too long")
    if url:
        parsed = urlparse(url)
        host = parsed.hostname or ""
        if parsed.scheme != "https" or parsed.username or parsed.password or not any(host == domain or host.endswith("." + domain) for domain in ["letter-track.com", "lettertrackpro.com"]):
            raise HTTPException(400, "Use an HTTPS Letter-Track tracking link")
    doc = db.collection("orders").document(order_id)
    if not doc.get().exists:
        raise HTTPException(404, "Order not found")
    fields = {"trackingProvider": "Letter-Track", "trackingReference": reference or None,
              "trackingNumber": reference or None,
              "trackingUrl": url or None, "trackingUpdatedAt": firestore.SERVER_TIMESTAMP}
    doc.update(fields)
    return {"success": True}


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
