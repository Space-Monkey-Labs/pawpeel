import cv2
import numpy as np
import io

# Create a test image: 100x100 green background, 50x50 white square in center
img = np.zeros((100, 100, 3), dtype=np.uint8)
img[:] = [0, 255, 0] # Green in BGR
img[25:75, 25:75] = [255, 255, 255] # White

_, buffer = cv2.imencode('.png', img)
image_bytes = buffer.tobytes()

# Test the function
nparr = np.frombuffer(image_bytes, np.uint8)
img_cv = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
hsv = cv2.cvtColor(img_cv, cv2.COLOR_BGR2HSV)
lower_green = np.array([40, 40, 40])
upper_green = np.array([80, 255, 255])
mask = cv2.inRange(hsv, lower_green, upper_green)
mask_inv = cv2.bitwise_not(mask)
b, g, r = cv2.split(img_cv)
img_BGRA = cv2.merge((b, g, r, mask_inv))

_, out_buffer = cv2.imencode('.png', img_BGRA)
out_bytes = out_buffer.tobytes()

# Verify
out_img = cv2.imdecode(np.frombuffer(out_bytes, np.uint8), cv2.IMREAD_UNCHANGED)
print("Output shape:", out_img.shape)
print("Center pixel alpha:", out_img[50, 50, 3]) # Should be 255
print("Corner pixel alpha:", out_img[0, 0, 3]) # Should be 0
