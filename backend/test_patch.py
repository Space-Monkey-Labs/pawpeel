from PIL import Image
if not hasattr(Image, 'Resampling'):
    class Resampling:
        LANCZOS = Image.LANCZOS
        BICUBIC = Image.BICUBIC
        BILINEAR = Image.BILINEAR
        NEAREST = Image.NEAREST
    Image.Resampling = Resampling
import rembg
img = Image.open('C:/Users/rene/Desktop/Wealth/SpaceMonkeyLabs/GitHub/pawpeel/Loras/tctcl_style/dog_09.png')
out = rembg.remove(img)
out.save('test_rembg.png')
print('SUCCESS')
