#!/usr/bin/env python3
"""
PawPeel batch image generator — uses Google's Gemini API (Nano Banana / gemini-2.5-flash-image)
to generate all the static ad images from prompts.json in one run.

SETUP
-----
1. Get a Gemini API key: https://aistudio.google.com/apikey
   (This is separate from the Higgsfield subscription — it's Google's own API,
   billed per-generation. Nano Banana image gen is inexpensive per image.)

2. Install dependencies:
   pip install google-genai pillow --break-system-packages

3. Set your API key as an environment variable:
   export GEMINI_API_KEY="your-key-here"

4. (Optional) Put a reference photo of the real pet in this folder and pass
   --reference path/to/photo.jpg to use image-to-image restyling for the
   "after_sticker" and "before_after_oneshot" prompts — this keeps the pet's
   actual likeness instead of generating a generic AI dog.

USAGE
-----
Generate everything for one pet, all styles:
   python generate.py --pet-name "Milo" --breed "Golden Retriever" --coloring "golden fur and floppy ears"

Generate just specific prompt IDs:
   python generate.py --pet-name "Milo" --breed "Golden Retriever" --only after_sticker,lifestyle_laptop

Use a reference photo for likeness-accurate restyling:
   python generate.py --pet-name "Milo" --breed "Golden Retriever" --reference milo.jpg

List all available prompt IDs and styles:
   python generate.py --list
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path

SCRIPT_DIR = Path(__file__).parent
PROMPTS_FILE = SCRIPT_DIR / "prompts.json"
OUTPUT_DIR = SCRIPT_DIR / "outputs"
MODEL_NAME = "gemini-2.5-flash-image"  # "Nano Banana" — update if Google renames/versions this


def load_prompts():
    with open(PROMPTS_FILE) as f:
        return json.load(f)


def build_prompt(entry, style_key, styles, pet_name, breed, coloring):
    template = entry["template"]
    if entry.get("uses_style"):
        style_desc = styles[style_key]
        style_name = style_key.replace("_", " ").title()
        return template.format(
            breed=breed, pet_name=pet_name, coloring=coloring,
            style_name=style_name, style_desc=style_desc,
        )
    return template.format(breed=breed, pet_name=pet_name, coloring=coloring)


def generate_image(client, prompt, reference_path=None):
    """Call Gemini image generation, optionally with a reference image for image-to-image."""
    from google.genai import types

    contents = []
    if reference_path:
        with open(reference_path, "rb") as f:
            image_bytes = f.read()
        mime = "image/png" if reference_path.suffix.lower() == ".png" else "image/jpeg"
        contents.append(
            types.Part.from_bytes(data=image_bytes, mime_type=mime)
        )
        contents.append(
            f"Using the pet in this photo, generate the following, keeping the pet's "
            f"actual likeness, coloring, and markings accurate: {prompt}"
        )
    else:
        contents.append(prompt)

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=contents,
    )

    for part in response.candidates[0].content.parts:
        if part.inline_data is not None:
            return part.inline_data.data
    return None


def main():
    parser = argparse.ArgumentParser(description="Batch-generate PawPeel static ad images via Gemini/Nano Banana")
    parser.add_argument("--pet-name", default="Milo", help="Pet's name")
    parser.add_argument("--breed", default="Golden Retriever", help="Pet breed")
    parser.add_argument("--coloring", default="golden fur", help="Short coloring/marking description")
    parser.add_argument("--styles", default="kawaii,cartoon,tactical,cozy_camper",
                         help="Comma-separated style keys to generate (default: all 4)")
    parser.add_argument("--only", default=None,
                         help="Comma-separated prompt IDs to run (default: all prompts in prompts.json)")
    parser.add_argument("--reference", default=None, type=Path,
                         help="Path to a real reference photo of the pet, for image-to-image likeness")
    parser.add_argument("--list", action="store_true", help="List available prompt IDs and style keys, then exit")
    parser.add_argument("--delay", type=float, default=2.0, help="Seconds to wait between API calls (rate limiting)")
    args = parser.parse_args()

    data = load_prompts()
    styles = data["styles"]
    prompts = data["prompts"]

    if args.list:
        print("Available styles:", ", ".join(styles.keys()))
        print("\nAvailable prompt IDs:")
        for p in prompts:
            print(f"  {p['id']:<28} {p['label']}")
        return

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("ERROR: Set GEMINI_API_KEY environment variable first. See the SETUP section at the top of this script.")
        sys.exit(1)

    try:
        from google import genai
    except ImportError:
        print("ERROR: Missing dependency. Run: pip install google-genai pillow --break-system-packages")
        sys.exit(1)

    client = genai.Client(api_key=api_key)

    run_ids = args.only.split(",") if args.only else [p["id"] for p in prompts]
    style_keys = args.styles.split(",")

    OUTPUT_DIR.mkdir(exist_ok=True)
    pet_folder = OUTPUT_DIR / args.pet_name.lower().replace(" ", "_")
    pet_folder.mkdir(exist_ok=True)

    jobs = []
    for entry in prompts:
        if entry["id"] not in run_ids:
            continue
        if entry.get("uses_style"):
            for style_key in style_keys:
                jobs.append((entry, style_key))
        else:
            jobs.append((entry, None))

    print(f"Generating {len(jobs)} image(s) for {args.pet_name} ({args.breed})...")
    if args.reference:
        print(f"Using reference photo: {args.reference}")

    for i, (entry, style_key) in enumerate(jobs, 1):
        prompt = build_prompt(entry, style_key, styles, args.pet_name, args.breed, args.coloring)
        suffix = f"_{style_key}" if style_key else ""
        filename = f"{entry['id']}{suffix}.png"
        out_path = pet_folder / filename

        print(f"[{i}/{len(jobs)}] {entry['label']}{' - ' + style_key if style_key else ''} -> {filename}")

        # Only feed the reference image to prompts that actually depict the pet itself
        use_ref = args.reference if entry["id"] in ("after_sticker", "before_after_oneshot", "before_photo") else None

        try:
            image_bytes = generate_image(client, prompt, reference_path=use_ref)
            if image_bytes:
                with open(out_path, "wb") as f:
                    f.write(image_bytes)
                print(f"    saved -> {out_path}")
            else:
                print(f"    WARNING: no image returned for this prompt, skipping")
        except Exception as e:
            print(f"    ERROR: {e}")

        time.sleep(args.delay)  # basic rate-limit courtesy

    print(f"\nDone. Images saved in: {pet_folder}")


if __name__ == "__main__":
    main()
