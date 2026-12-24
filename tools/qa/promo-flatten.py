"""Flatten promo captures onto white with binary alpha.

Chromium writes rgba(0,0,0,0) for fully transparent pixels; compositing that
with bilinear scaling produces a dark halo on every panel edge. Compositing
each capture over white first keeps antialiased edges clean and lets the
cover script place the picture on the paper backdrop unchanged.
"""
import glob
import sys

from PIL import Image

pattern = sys.argv[1] if len(sys.argv) > 1 else "_qa/promo/*.png"
for file in sorted(glob.glob(pattern)):
    im = Image.open(file).convert("RGBA")
    flat = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat.alpha_composite(im)
    flat.convert("RGB").save(file)
    print("flattened", file)
