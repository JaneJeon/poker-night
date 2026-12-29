# Makes the table's cloth from two photographs of the real one: cloth.py PHOTO-WITH-THE-FOLD PHOTO-CLOSE-UP
# weave.webp is one small piece, evened out so it can be repeated: only the threads. folds.webp is the whole cloth, small: its folds,
# its few pale threads and dark flecks. Laid over each other they are the cloth at any size of screen.
import sys, numpy as np
from PIL import Image, ImageOps, ImageFilter
grey = lambda p: np.asarray(ImageOps.exif_transpose(Image.open(p)).convert('L')).astype(float)
blur = lambda a, r: np.asarray(Image.fromarray(np.clip(a, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float)
near = grey(sys.argv[2])
# the threads
N, E = 480, 64; x, y = 760, 1560; a = near[y:y + N + E, x:x + N + E]; a = a / blur(a, 7); a = np.clip((a - a.mean()) / a.std(), -2.6, 2.6)
w = np.linspace(0, 1, E)
t = a[:, :N].copy(); t[:, :E] = a[:, :E] * w ** .5 + a[:, N:N + E] * (1 - w) ** .5            # left edge runs on from the right one
u = t[:N].copy(); u[:E] = t[:E] * w[:, None] ** .5 + t[N:N + E] * (1 - w)[:, None] ** .5       # and the top from the bottom
Image.fromarray(np.clip(246 + u * 5.5, 0, 255).astype('uint8')).save('weave.webp', quality=62, method=6)
# the folds, flecks and loose threads
f = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB'); f = f.crop((0, 0, 1900, 2540)).resize((760, 1016), Image.LANCZOS); f = np.asarray(f).astype(float)
g = f.mean(2); wide = blur(g, 90); g = (g - wide) + (wide - wide.mean()) * .35                 # the light of the room, mostly taken out
g = np.where(g > 0, g * .62, g * .5)
soft = blur(g + 128, 3) - 128; g = np.clip(g, soft - 5, soft + 5)                                   # a fleck stays a fleck and doesn't look like a stain
out = np.stack([236.5 + g, 235.5 + g, 231.5 + g * 1.02], 2)
im = Image.fromarray(np.clip(out, 0, 255).astype('uint8')); im.save('folds.webp', quality=62, method=6); im.rotate(90, expand=True).save('folds-wide.webp', quality=62, method=6)
print('spread', g.std().round(1), g.min().round(), g.max().round())
