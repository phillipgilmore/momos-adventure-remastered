"""Opens a kelp pool and a root climb at the start of the night jungle.

The rest of the jungle painting and collision stay as they are. A shaft above
the pool lets a fall from the sky reach the water, and the roots on the left
bank are the way up into the canopy.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_COL = os.path.join(ROOT, "..", "momos_adventure", "jungle_level_blockmap_new_realign.png")
COL = os.path.join(ROOT, "maps", "jungle_block.png")
ART = os.path.join(ROOT, "art", "jungle.png")

# Clear air through the canopy, then the pool in the ground.
SHAFT = (900, 100, 1080, 788)
POOL = (840, 788, 1060, 1000)
# Root steps up the left bank to the canopy around y=320.
STEPS = [
    (760, 670, 920, 710),
    (680, 550, 840, 590),
    (600, 430, 760, 470),
    (540, 310, 700, 350),
]


def edit_collision():
    im = Image.open(SRC_COL).convert("RGBA")
    arr = np.array(im)
    x0, y0, x1, y1 = SHAFT
    arr[y0:y1, x0:x1, 3] = 0
    px0, py0, px1, py1 = POOL
    arr[py0:py1, px0:px1, 3] = 0
    # Floor of the pool stays solid.
    arr[py1:im.size[1], px0:px1, 0:3] = 0
    arr[py1:im.size[1], px0:px1, 3] = 255
    for sx0, sy0, sx1, sy1 in STEPS:
        arr[sy0:sy1, sx0:sx1, 0:3] = 0
        arr[sy0:sy1, sx0:sx1, 3] = 255
    os.makedirs(os.path.dirname(COL), exist_ok=True)
    Image.fromarray(arr, "RGBA").save(COL)
    print("wrote", COL)


def edit_art():
    im = Image.open(ART).convert("RGBA")
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = SHAFT
    # Night air in the opened shaft, so the fall does not pass through painted leaves.
    draw.rectangle([x0, y0, x1, y1], fill=(16, 70, 96, 230))
    px0, py0, px1, py1 = POOL
    draw.rectangle([px0, py0, px1, im.size[1]], fill=(8, 48, 62, 240))
    draw.rectangle([px0, py0, px1, py0 + 18], fill=(120, 210, 190, 160))
    # Kelp, from the water up into the shaft.
    for i, kx in enumerate(range(px0 + 16, px1 - 10, 28)):
        top = 620 + (i % 4) * 28
        col = (36, 140, 90, 210) if i % 2 == 0 else (18, 110, 78, 200)
        draw.polygon([(kx, py1 + 20), (kx + 10, top), (kx + 22, py1 + 20)], fill=col)
        draw.ellipse([kx - 4, top - 8, kx + 18, top + 16], fill=(150, 220, 140, 180))
    for sx0, sy0, sx1, sy1 in STEPS:
        draw.rectangle([sx0, sy0, sx1, sy1], fill=(92, 58, 32, 235))
        draw.rectangle([sx0, sy0, sx1, sy0 + 6], fill=(168, 120, 64, 255))
    out = Image.alpha_composite(im, overlay).convert("RGB")
    out.save(ART)
    print("wrote", ART)


if __name__ == "__main__":
    edit_collision()
    edit_art()
