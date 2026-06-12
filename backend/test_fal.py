import fal_client
import os
from dotenv import load_dotenv

load_dotenv(dotenv_path="c:\\Users\\rene\\Desktop\\Wealth\\SpaceMonkeyLabs\\GitHub\\pawpeel\\.env")

print("Key loaded:", bool(os.getenv("FAL_KEY")))

data_uri = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="

try:
    handler = fal_client.submit(
        "fal-ai/flux/dev/image-to-image",
        arguments={
            "image_url": data_uri,
            "prompt": "make it look cool",
            "strength": 0.8,
            "output_format": "jpeg",
            "num_images": 1,
        },
    )
    result = handler.get()
    print("Success:", result)
except Exception as e:
    print("Error:", e)
