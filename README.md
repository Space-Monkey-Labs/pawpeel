# PawPeel

PawPeel ([pawpeel.com](https://pawpeel.com)) turns a pet photo into a custom die-cut sticker sheet. A customer uploads a photo, picks a style, reviews the generated sticker, chooses a sheet size, pays with Stripe, and gets an order confirmation. Fulfillment happens in the admin dashboard at `#admin`.

## Customer flow

1. Upload a pet photo.
2. Choose a style: Kawaii, Cartoon, Tactical, Hypebeast, Royalty, Astronaut, or Cozy Camper.
3. The API generates a sticker with Gemini and stores it privately.
4. Choose one sheet size (2", 3", or 4") and a bundle of 1, 3, or 5 sheets. Shipping is US letter mail.
5. Pay with Stripe. The order is saved in Firestore and the customer gets a confirmation email.
6. An admin prints the sticker, marks the order shipped (that sends the shipping email), and can attach a Letter-Track link.

## Stack

- **Frontend:** React 18, Vite, Tailwind. Production build is written to `docs/` and published to the `gh-pages` branch.
- **Backend:** FastAPI in `backend/`, containerized with the root `Dockerfile`, deployed on Railway (`https://pawpeel-production.up.railway.app`).
- **Generation:** Gemini image model (`GEMINI_MODEL`, default `gemini-2.5-flash-image`).
- **Payments:** Stripe PaymentIntents. The webhook is `POST /webhooks/stripe`.
- **Data:** Firebase Admin for Firestore orders and Cloud Storage artwork. Objects are private; the admin API signs a preview URL and downloads the file with the service account.
- **Email and alerts:** Resend for customer mail, Telegram for order and contact alerts.

## Local setup

Frontend (dev server is http://localhost:3000):

```bash
npm install
npm run dev
```

Backend (http://localhost:8000):

```bash
python -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
# export the variables below, then:
python backend/main.py
```

The dev frontend calls `http://localhost:8000` unless `VITE_API_URL` is set. Copy the service-account JSON into the `FIREBASE_CREDENTIALS` environment variable. Do not commit a key file.

## Environment variables

Names only. Set the secret values in Railway (backend) or the build environment (frontend). Never commit them.

**Backend**

| Name | Role |
| --- | --- |
| `PORT` | Listen port. Railway sets this. Local default is 8000. |
| `GEMINI_API_KEY` | Gemini image generation. |
| `GEMINI_MODEL` | Optional model override. |
| `FIREBASE_CREDENTIALS` | Service-account JSON string. Required for orders, private artwork, and the shared rate limit. |
| `FIREBASE_STORAGE_BUCKET` | Storage bucket name. |
| `ADMIN_SECRET` | Admin passcode. Required. Admin routes reject every request when it is unset. |
| `ALLOWED_ORIGINS` | Optional comma-separated browser origins. Replaces the built-in list (pawpeel.com, www.pawpeel.com, and localhost ports 3000, 5173, and 4173). `*` is ignored. |
| `GCP_BUDGET_WEBHOOK_SECRET` | Shared secret for `POST /webhooks/gcp-budget`. Required. |
| `STRIPE_SECRET_KEY` | Secret key for PaymentIntents. |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret. |
| `STRIPE_PUBLISHABLE_KEY` | Publishable key returned by `GET /stripe-key`. `STRIPE_PUBLIC_KEY` and `VITE_STRIPE_PUBLIC_KEY` are fallbacks. |
| `RESEND_API_KEY` | Order and shipping email. |
| `TELEGRAM_BOT_TOKEN` | Order, contact, and budget alerts. |
| `TELEGRAM_CHAT_ID` | Telegram destination. |
| `ALLOW_GENERATION_TEST_BYPASS` | Optional. Set to `true` only with `ENVIRONMENT` of `development`, `dev`, `test`, or `local` to allow the `test_bypass` style. Leave both unset in production. |
| `ENVIRONMENT` | Used only to gate the generation test bypass. |

**Frontend**

| Name | Role |
| --- | --- |
| `VITE_API_URL` | API origin. Defaults to localhost in dev and the Railway URL in production builds. |
| `VITE_STRIPE_PUBLIC_KEY` | Optional publishable key baked into the frontend. Checkout can also load the key from `GET /stripe-key`. |

Signed artwork URLs do not need their own variable. Signing uses the private key inside `FIREBASE_CREDENTIALS`.

## Deploy

Frontend, from a clean `main` checkout after review:

```bash
npm install
npm run build    # writes the site to docs/
npm run deploy   # publishes docs/ to the gh-pages branch
```

Backend: Railway builds the root `Dockerfile` (`python backend` copied to `/app`, `python main.py`). Set the backend variables in Railway before deploying a revision that removes the old credential file. Stripe's webhook is server-to-server and is not affected by the browser CORS list. Point the GCP budget Pub/Sub push subscription at:

```text
https://pawpeel-production.up.railway.app/webhooks/gcp-budget?token=<GCP_BUDGET_WEBHOOK_SECRET>
```

`X-Budget-Webhook-Token: <secret>` is also accepted.

## Admin

Open `https://pawpeel.com/#admin` and enter `ADMIN_SECRET`. The dashboard lists orders, previews artwork through a signed URL, downloads the print file, updates status (shipped sends email), archives or deletes an order, and saves a Letter-Track URL.

## Checks

GitHub Actions (`.github/workflows/ci.yml`) installs and builds the frontend, runs `test-catalog.mjs`, installs the backend, imports the app, and runs the backend unit tests that do not need live credentials.

## Marketing files

Photoshop `.psd` masters in `scripts/marketing/outputs/PSD/` and the ad PNGs in `scripts/marketing/outputs/Pawpeel Ads/` are gitignored. They are still in history at `0fa5b5726838ea8f3230e9415eb48b0b98477768`:

```bash
git checkout 0fa5b5726838ea8f3230e9415eb48b0b98477768 -- scripts/marketing/outputs/PSD "scripts/marketing/outputs/Pawpeel Ads"
```

`scripts/marketing/generate.py` writes new images under `scripts/marketing/outputs/<pet>/` and does not need those committed files.
