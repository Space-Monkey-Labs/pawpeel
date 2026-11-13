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
from fastapi.responses import JSONResponse, Response, StreamingResponse
import uvicorn
import uuid
import firebase_admin
from firebase_admin import credentials, storage, firestore
from pydantic import BaseModel
from pricing import CATALOG_VERSION, quote_order, describe_item
from google.api_core.exceptions import AlreadyExists
import random
import resend
import stripe

# Import config, generate, and postprocess modules
from config import STYLE_PROMPTS
from generate import generate_sticker
from postprocess import green_to_transparent
from security import (
    RateLimitBackendError,
    allow_action,
    allowed_origins,
    budget_webhook_authorized,
    client_ip,
    generation_test_bypass_enabled,
    is_legacy_storage_url,
    is_private_artwork_path,
    secrets_equal,
)

# Load .env from parent directory
env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=env_path)

app = FastAPI()

firebase_app = None
db = None
bucket = None
_firebase_credential_info = None
_signing_credentials = None
MAX_ARTWORK_BYTES = 15 * 1024 * 1024

def init_firebase():
    """Load Firebase only from FIREBASE_CREDENTIALS (service-account JSON). Never from a key file."""
    global firebase_app, db, bucket, _firebase_credential_info, _signing_credentials
    _firebase_credential_info = None
    _signing_credentials = None
    raw = os.getenv("FIREBASE_CREDENTIALS")
    if not raw or not raw.strip():
        print("Warning: FIREBASE_CREDENTIALS is not set. Firebase is disabled.")
        return
    try:
        cred_dict = json.loads(raw)
    except json.JSONDecodeError:
        print("Warning: FIREBASE_CREDENTIALS is not valid JSON. Firebase is disabled.")
        return
    if not isinstance(cred_dict, dict) or not cred_dict.get("private_key") or not cred_dict.get("client_email"):
        print("Warning: FIREBASE_CREDENTIALS must be a service account JSON object. Firebase is disabled.")
        return
    storage_bucket = os.getenv("FIREBASE_STORAGE_BUCKET")
    if not storage_bucket:
        print("Warning: FIREBASE_STORAGE_BUCKET is not set. Firebase is disabled.")
        return
    try:
        cred = credentials.Certificate(cred_dict)
        firebase_app = firebase_admin.initialize_app(cred, {"storageBucket": storage_bucket})
        db = firestore.client()
        bucket = storage.bucket()
        _firebase_credential_info = cred_dict
        print("Firebase initialized successfully.")
    except Exception as exc:
        _firebase_credential_info = None
        print(f"Failed to initialize Firebase ({type(exc).__name__}).")

init_firebase()

def _signing_creds():
    global _signing_credentials
    if _signing_credentials is None and isinstance(_firebase_credential_info, dict):
        from google.oauth2 import service_account
        _signing_credentials = service_account.Credentials.from_service_account_info(_firebase_credential_info)
    return _signing_credentials

def upload_private_sticker(data: bytes, content_type: str = "image/png") -> str | None:
    """Store a sticker privately and return its object path. Does not make the object public."""
    if bucket is None or not data:
        return None
    name = f"stickers/{uuid.uuid4()}.png"
    try:
        blob = bucket.blob(name)
        blob.cache_control = "private, max-age=3600"
        blob.upload_from_string(data, content_type=content_type or "image/png", timeout=15)
        print(f"Sticker stored privately as {name}")
        return name
    except Exception as exc:
        print(f"Firebase Storage upload failed ({type(exc).__name__}).")
        return None

def artwork_blob(image_ref: str | None):
    """Resolve a stored path or one of our bucket URLs to a private blob. None if it is not ours."""
    if bucket is None or not isinstance(image_ref, str) or not image_ref:
        return None
    from urllib.parse import unquote, urlparse
    name = None
    if is_private_artwork_path(image_ref):
        name = image_ref
    elif image_ref.startswith("https://"):
        parsed = urlparse(image_ref)
        host = (parsed.hostname or "").lower()
        if host == "storage.googleapis.com":
            path = unquote(parsed.path).lstrip("/")
            prefix = f"{bucket.name}/"
            if path.startswith(prefix):
                name = path[len(prefix):]
        elif host == "firebasestorage.googleapis.com":
            path = unquote(parsed.path)
            marker = f"/b/{bucket.name}/o/"
            if marker in path:
                name = path.split(marker, 1)[1]
    if not name or ".." in name.split("/") or not name.startswith("stickers/"):
        return None
    return bucket.blob(name)

def artwork_view_url(image_ref: str | None) -> str | None:
    """Browser-usable URL: a short-lived signed URL for our objects, otherwise a legacy https URL."""
    if not isinstance(image_ref, str) or not image_ref:
        return None
    blob = artwork_blob(image_ref)
    creds = _signing_creds()
    if blob is not None and creds is not None:
        try:
            from datetime import timedelta
            return blob.generate_signed_url(
                version="v4",
                expiration=timedelta(hours=12),
                method="GET",
                credentials=creds,
            )
        except Exception as exc:
            print(f"Could not create a signed artwork URL ({type(exc).__name__}).")
    if image_ref.startswith("https://") and len(image_ref) <= 2000:
        return image_ref
    return None

def enforce_generation_limit(request: Request) -> None:
    ip = client_ip(request)
    try:
        allowed = allow_action(db, "generate", ip, limit=5, window_seconds=60)
    except RateLimitBackendError as exc:
        print(f"Generation rate limit unavailable ({exc}).")
        raise HTTPException(503, "Image generation is temporarily unavailable. Please try again shortly.")
    if not allowed:
        raise HTTPException(429, "Too many image generation requests. Please wait a minute before trying again.")

@app.middleware("http")
async def contact_body_limit(request: Request, call_next):
    if request.method == "POST" and request.url.path.rstrip("/") == "/contact":
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > 16384:
            return JSONResponse(status_code=413, content={"ok": False, "error": "Message is too large"})
    return await call_next(request)

# Browser origins only. Stripe and GCP webhooks are server-to-server and do not use CORS.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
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

@app.post("/contact")
async def send_contact(payload: ContactMessage, request: Request):
    import re
    name = payload.name.strip()
    email = payload.email.strip()
    message = payload.message.strip()
    if (
        not name or len(name) > 100 or any(char in name for char in "\r\n")
        or len(email) > 200 or re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) is None
        or not message or len(message) > 2000
    ):
        raise HTTPException(400, "Please check the name, email, and message.")
    try:
        allowed = allow_action(db, "contact", client_ip(request), limit=5, window_seconds=600)
    except RateLimitBackendError as exc:
        print(f"Contact rate limit unavailable ({exc}).")
        raise HTTPException(503, "Contact form is temporarily unavailable.")
    if not allowed:
        raise HTTPException(429, "Too many messages. Please wait a few minutes and try again.")

    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        return {"ok": False, "error": "Telegram not configured"}

    text = (
        f"📬 *New PawPeel Message*\n\n"
        f"👤 *Name:* {name}\n"
        f"✉️ *Email:* {email}\n\n"
        f"💬 *Message:*\n{message}"
    )
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
            timeout=10,
        )
        resp.raise_for_status()
        return {"ok": True}
    except Exception as exc:
        print(f"Telegram send failed ({type(exc).__name__}).")
        return {"ok": False, "error": "Could not send the message."}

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
    items: list[OrderItem]
    shipping: ShippingDetails
    total: float
    imageUrl: str | None = None
    promoCode: str | None = None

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

            doc_ref.create({
                "orderId": order_id,
                "shipping": shipping_info,
                "items": items_list,
                "total": total_amount,
                "catalogVersion": data.get("catalogVersion", "legacy-individual-v1"),
                "styleId": data.get("styleId"),
                "sheetCount": int(data.get("sheetCount", 0)),
                "stickerCount": int(data.get("stickerCount", sum(i.get("quantity", 0) for i in items_list))),
                "pricing": {key: int(data.get(key, 0)) for key in ["subtotalCents", "discountCents", "shippingCents", "totalCents"]},
                "paymentStatus": "paid",
                "paymentIntentId": data.get("paymentIntentId"),
                "shippingMethod": data.get("shippingMethod", "legacy"),
                "trackingProvider": "Letter-Track" if data.get("catalogVersion") == CATALOG_VERSION else None,
                "trackingReference": None,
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
            "bundles": BUNDLES, "shippingCents": 299, "freeShippingSheets": 3, "country": "US"}


@app.post("/create-payment-intent")
async def create_payment_intent(payload: dict):
    if payload.get("catalogVersion") != CATALOG_VERSION:
        raise HTTPException(409, "Our sheet options have changed. Please refresh the page and choose your sheets.")
    try:
        quote = quote_order(payload.get("items"), payload.get("promoCode"))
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
    from security import artwork_reference_ok
    if not artwork_reference_ok(image_url):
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

def _complete_event(data_uri: str, image_ref: str | None) -> str:
    payload = {"step": "complete", "message": "Done!", "progress": 100, "image": data_uri}
    if image_ref:
        payload["image_url"] = image_ref
    return f"data: {json.dumps(payload)}\n\n"

@app.post("/v2/generate")
async def generate(
    request: Request,
    photo: UploadFile = File(...),
    style: str = Form("tactical"),
    pet_type: str = Form("pet"),
    transparent: bool = Form(True),
):
    enforce_generation_limit(request)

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
    enforce_generation_limit(request)

    if style == "test_bypass" and generation_test_bypass_enabled():
        print("Generation test bypass is enabled for this environment.")
        image_data = await file.read()
        return Response(content=image_data, media_type=file.content_type or "application/octet-stream")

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
    enforce_generation_limit(request)

    photo_bytes = await file.read()
    bypass = style == "test_bypass" and generation_test_bypass_enabled()

    async def event_generator():
        def send_event(step: str, message: str, progress: int, image: str | None = None):
            payload = {"step": step, "message": message, "progress": progress}
            if image is not None:
                payload["image"] = image
            return f"data: {json.dumps(payload)}\n\n"

        if bypass:
            yield send_event("uploading", "Bypassing generation...", 50)
            base64_img = base64.b64encode(photo_bytes).decode("utf-8")
            data_uri = f"data:{file.content_type or 'image/png'};base64,{base64_img}"
            image_ref = upload_private_sticker(photo_bytes, file.content_type or "image/png")
            yield _complete_event(data_uri, image_ref)
            return

        if style not in STYLE_PROMPTS:
            yield send_event("error", f"Unknown style '{style}'.", 100)
            return

        yield send_event("uploading", "Uploading photo...", 20)

        import asyncio

        try:
            yield send_event("generating", f"Generating '{style.title()}' sticker...", 60)
            
            # Run the synchronous generate_sticker in a thread pool
            sticker_green = await asyncio.to_thread(
                generate_sticker, photo_bytes, style, pet_type
            )
            
            yield send_event("processing", "Removing green background...", 85)
            
            # Run post-processing
            sticker_transparent = await asyncio.to_thread(
                green_to_transparent, sticker_green
            )

            # Convert to base64 for immediate frontend rendering
            img_b64 = base64.b64encode(sticker_transparent).decode("utf-8")
            data_uri = f"data:image/png;base64,{img_b64}"
            image_ref = upload_private_sticker(sticker_transparent, "image/png")
            yield _complete_event(data_uri, image_ref)

        except Exception as e:
            print(f"Generation failed ({type(e).__name__}).")
            yield send_event("error", f"Generation failed: {str(e)}", 100)

    return StreamingResponse(event_generator(), media_type="text/event-stream")

# --- Admin Endpoints ---

from fastapi import Header

ADMIN_SECRET = (os.getenv("ADMIN_SECRET") or "").strip()
if not ADMIN_SECRET:
    print("ADMIN_SECRET is not set. Admin endpoints will reject every request.")
if not os.getenv("GCP_BUDGET_WEBHOOK_SECRET"):
    print("GCP_BUDGET_WEBHOOK_SECRET is not set. The budget webhook will reject every request.")

def require_admin(provided: str | None) -> None:
    if not secrets_equal(provided, ADMIN_SECRET):
        raise HTTPException(401, "Unauthorized")

class VerifyPayload(BaseModel):
    passcode: str

class StatusUpdatePayload(BaseModel):
    status: str

@app.post("/admin/verify")
async def admin_verify(payload: VerifyPayload):
    require_admin(payload.passcode)
    return {"valid": True}

@app.get("/admin/orders")
async def get_admin_orders(x_admin_secret: str | None = Header(None)):
    require_admin(x_admin_secret)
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
            stored_image = data.get("imageUrl")
            data["imagePath"] = stored_image
            try:
                view_url = artwork_view_url(stored_image)
            except Exception as exc:
                print(f"Artwork preview URL skipped ({type(exc).__name__}).")
                view_url = stored_image if isinstance(stored_image, str) and stored_image.startswith("https://") else None
            if view_url:
                data["imageUrl"] = view_url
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
    require_admin(secret)
    import re
    safe_id = re.sub(r"[^A-Za-z0-9_-]", "", orderId)[:40] or "sticker"
    disposition = f'attachment; filename="order-{safe_id}-sticker.png"'
    blob = artwork_blob(url)
    if blob is not None:
        try:
            data = blob.download_as_bytes(timeout=30)
        except Exception as exc:
            print(f"Artwork download from storage failed ({type(exc).__name__}).")
            data = None
        if data:
            if len(data) > MAX_ARTWORK_BYTES:
                raise HTTPException(413, "Artwork is too large")
            return Response(content=data, media_type="image/png", headers={"Content-Disposition": disposition})
    # Older orders stored a public Cloud Storage URL. Do not fetch arbitrary hosts.
    if not is_legacy_storage_url(url):
        raise HTTPException(400, "Artwork is not available for download")
    try:
        response = requests.get(url, stream=True, timeout=20, allow_redirects=False)
    except Exception as exc:
        print(f"Legacy artwork fetch failed ({type(exc).__name__}).")
        raise HTTPException(502, "Failed to fetch artwork")
    if response.status_code != 200:
        raise HTTPException(502, "Failed to fetch image from source")
    content_type = response.headers.get("content-type", "image/png").split(";")[0]
    if not content_type.startswith("image/"):
        content_type = "image/png"

    def iter_content():
        total = 0
        for chunk in response.iter_content(chunk_size=8192):
            total += len(chunk)
            if total > MAX_ARTWORK_BYTES:
                break
            yield chunk

    return StreamingResponse(
        iter_content(),
        media_type=content_type,
        headers={"Content-Disposition": disposition},
    )

@app.post("/admin/orders/{order_id}/status")
async def update_order_status(
    order_id: str,
    payload: StatusUpdatePayload,
    x_admin_secret: str | None = Header(None)
):
    require_admin(x_admin_secret)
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
async def gcp_budget_webhook(payload: PubSubMessage, request: Request):
    if not budget_webhook_authorized(request):
        raise HTTPException(401, "Unauthorized")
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
    require_admin(x_admin_secret)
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
    require_admin(x_admin_secret)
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
    trackingUrl: str = ""

@app.post("/admin/orders/{order_id}/tracking")
async def update_order_tracking(order_id: str, payload: TrackingUpdatePayload, x_admin_secret: str | None = Header(None)):
    from urllib.parse import urlparse
    from security import secrets_equal
    if not secrets_equal(x_admin_secret, ADMIN_SECRET):
        raise HTTPException(401, "Unauthorized")
    if not db:
        raise HTTPException(503, "Order storage is unavailable")
    reference, url = payload.trackingReference.strip(), payload.trackingUrl.strip()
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
              "trackingUrl": url or None, "trackingUpdatedAt": firestore.SERVER_TIMESTAMP}
    doc.update(fields)
    return {"success": True}


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
