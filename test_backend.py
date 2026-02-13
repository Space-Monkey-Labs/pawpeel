import requests
from PIL import Image
import io

# Create a simple image (Red square)
img = Image.new('RGB', (100, 100), color = 'red')
img_byte_arr = io.BytesIO()
img.save(img_byte_arr, format='PNG')
img_byte_arr.seek(0)

url = 'http://localhost:8000/process-image'
files = {'file': ('test.png', img_byte_arr, 'image/png')}

print(f"Sending request to {url}...")
try:
    response = requests.post(url, files=files)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        print("Success! Image processed.")
        # Check if content type is image
        print(f"Content-Type: {response.headers.get('content-type')}")
    else:
        print(f"Failed: {response.text}")
except Exception as e:
    print(f"Connection failed: {e}")
