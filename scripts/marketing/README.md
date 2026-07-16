# PawPeel Batch Image Generator

Bulk-generates all the static ad images from the prompt playbook using Google's Gemini API
(this is what powers "Nano Banana" — it's Google's own API, separate from any Higgsfield
subscription, and billed per-image, typically fractions of a cent to a few cents each).

## Setup (one-time)

1. **Get a free API key:** go to https://aistudio.google.com/apikey, sign in with a Google
   account, and create a key. Google gives new accounts free quota to start.

2. **Install Python dependencies:**
   ```
   pip install google-genai pillow --break-system-packages
   ```

3. **Set your key** (replace with your actual key):
   ```
   export GEMINI_API_KEY="your-key-here"
   ```
   On Windows (PowerShell): `$env:GEMINI_API_KEY="your-key-here"`

## Usage

**See everything available:**
```
python generate.py --list
```

**Generate a full batch for one pet (all 4 styles, every format):**
```
python generate.py --pet-name "Milo" --breed "Golden Retriever" --coloring "golden fur and floppy ears"
```
This produces ~20 images in `outputs/milo/`.

**Generate just a few specific formats** (faster, cheaper, good for testing prompts first):
```
python generate.py --pet-name "Milo" --breed "Golden Retriever" --only after_sticker,lifestyle_laptop
```

**Use a real photo of the actual pet** so the sticker keeps true likeness instead of generating
a generic dog:
```
python generate.py --pet-name "Milo" --breed "Golden Retriever" --reference milo_photo.jpg
```
(Drop the photo in this folder first, or give a full path.)

**Limit to specific styles only:**
```
python generate.py --pet-name "Milo" --breed "Golden Retriever" --styles kawaii,tactical
```

## Output

Images land in `outputs/<pet_name>/`, one PNG per prompt (e.g. `after_sticker_kawaii.png`,
`lifestyle_laptop_tactical.png`). Filenames match the prompt IDs from `prompts.json` so you
can tell at a glance which ad format each image is for.

## Notes

- The script deliberately waits a couple seconds between calls (`--delay`, default 2s) to stay
  polite to the API — bump it down if you're not hitting rate limits, or up if you are.
- If Google renames the model (it's currently `gemini-2.5-flash-image`), update the
  `MODEL_NAME` constant at the top of `generate.py`.
- To add new ad formats later, just add entries to `prompts.json` — no code changes needed.
- Text overlays (headlines, quotes, prices) are intentionally left off every generated image —
  add those in Canva/Photoshop/CapCut afterward, since AI models still render small text badly.
- Run this on your own machine, not in a sandbox — it needs outbound internet access to reach
  Google's API.
