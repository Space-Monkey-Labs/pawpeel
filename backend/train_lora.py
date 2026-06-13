import os
import shutil
import fal_client
from dotenv import load_dotenv
from pathlib import Path
import json

# 1. Load env for FAL_KEY
env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=env_path)

if not os.getenv("FAL_KEY"):
    raise Exception("FAL_KEY not found in .env")

# 2. Zip the dataset
lora_dir = Path(__file__).resolve().parent.parent / 'Loras' / 'tctcl_style'
zip_path = Path(__file__).resolve().parent.parent / 'Loras' / 'tctcl_style.zip'

print(f"Zipping {lora_dir} to {zip_path}...")
shutil.make_archive(str(zip_path.with_suffix('')), 'zip', str(lora_dir))

# 3. Upload to Fal.ai
print("Uploading zip file to Fal.ai...")
url = fal_client.upload_file(str(zip_path))
print(f"Uploaded securely to: {url}")

# 4. Trigger Training
print("Submitting training job to fal-ai/flux-lora-fast-training...")
try:
    handler = fal_client.submit(
        "fal-ai/flux-lora-fast-training",
        arguments={
            "images_data_url": url,
            # optional parameters, keeping it default for optimal flux-lora
        },
    )

    print(f"Training started... Request ID: {handler.request_id}")
    print("Waiting for training to complete (this may take a few minutes)...")
    
    # Wait for results
    result = handler.get()
    
    print("\nTraining Complete!")
    print(json.dumps(result, indent=2))
    
    # Save the result to a json file for safekeeping
    result_path = Path(__file__).resolve().parent.parent / 'Loras' / 'tctcl_style_result.json'
    with open(result_path, "w") as f:
        json.dump(result, f, indent=2)
    print(f"Result saved to {result_path}")

except Exception as e:
    print(f"Error during training: {e}")

finally:
    # Cleanup zip
    if zip_path.exists():
        os.remove(zip_path)
        print("Cleaned up local zip file.")
