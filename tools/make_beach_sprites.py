"""Cute beach sprites: seagulls, urchins, and a light touch-up of the family crab.

    python tools/make_beach_sprites.py
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art", "sprites")
FAMILY_CRAB = os.path.join(os.path.dirname(ROOT), "momos_adventure", "graphics")


def save(im, name):
    path = os.path.join(OUT, name)
    im.save(path)
    print("wrote", path)


def soft(draw, xy, fill, outline=None, width=2):
    draw.ellipse(xy, fill=fill, outline=outline, width=width)


def seagull(frame, facing=1):
    """Round, soft gull with big eyes — wing up or wing down."""
    w, h = 120, 80
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink = (45, 70, 95, 255)
    white = (250, 252, 255, 255)
    shade = (210, 222, 236, 255)
    belly = (255, 248, 236, 255)
    beak = (255, 170, 70, 255)
    beak_ink = (180, 90, 30, 255)
    cx, cy = 58, 42
    # Body
    soft(d, [cx - 28, cy - 10, cx + 34, cy + 26], white, ink, 3)
    soft(d, [cx - 18, cy + 2, cx + 26, cy + 24], belly, None)
    # Head
    soft(d, [cx + 10, cy - 28, cx + 48, cy + 8], white, ink, 3)
    # Cheek blush
    soft(d, [cx + 28, cy - 6, cx + 40, cy + 4], (255, 180, 190, 180), None)
    # Eye
    soft(d, [cx + 28, cy - 18, cx + 42, cy - 4], (255, 255, 255, 255), ink, 2)
    soft(d, [cx + 32, cy - 14, cx + 40, cy - 6], (30, 36, 48, 255), None)
    soft(d, [cx + 34, cy - 13, cx + 37, cy - 10], (255, 255, 255, 255), None)
    # Beak
    d.polygon([(cx + 44, cy - 10), (cx + 68, cy - 4), (cx + 44, cy + 2)], fill=beak, outline=beak_ink)
    d.line([(cx + 44, cy - 4), (cx + 62, cy - 2)], fill=beak_ink, width=1)
    # Wing
    if frame == 1:
        d.polygon([(cx - 6, cy - 2), (cx - 40, cy - 30), (cx + 8, cy - 18), (cx + 18, cy + 2)],
                  fill=shade, outline=ink)
        soft(d, [cx - 8, cy - 4, cx + 20, cy + 14], white, None)
    else:
        d.polygon([(cx - 4, cy + 2), (cx - 38, cy + 22), (cx + 10, cy + 16), (cx + 20, cy + 4)],
                  fill=shade, outline=ink)
    # Tail
    d.polygon([(cx - 28, cy + 4), (cx - 48, cy - 8), (cx - 44, cy + 10), (cx - 30, cy + 14)],
              fill=shade, outline=ink)
    # Rim shine
    soft(d, [cx - 10, cy - 8, cx + 8, cy + 2], (255, 255, 255, 120), None)
    if facing < 0:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return im


def urchin(frame):
    """Round purple urchin with soft spines and a cute face."""
    w, h = 96, 96
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink = (70, 36, 110, 255)
    body = (168, 110, 210, 255)
    light = (220, 180, 245, 255)
    tip = (255, 210, 255, 255)
    cx, cy = 48, 52
    r = 22 if frame == 1 else 23
    # Spines
    n = 14
    for i in range(n):
        ang = -math.pi / 2 + i * (2 * math.pi / n) + (0.08 if frame == 2 and i % 2 else 0)
        length = 26 + (4 if i % 3 == 0 else 0) + (2 if frame == 2 else 0)
        x1 = cx + math.cos(ang) * (r - 2)
        y1 = cy + math.sin(ang) * (r - 2)
        x2 = cx + math.cos(ang) * length
        y2 = cy + math.sin(ang) * length
        d.line([(x1, y1), (x2, y2)], fill=ink, width=4)
        soft(d, [x2 - 3, y2 - 3, x2 + 3, y2 + 3], tip, ink, 1)
    soft(d, [cx - r, cy - r, cx + r, cy + r], body, ink, 3)
    soft(d, [cx - r + 4, cy - r + 2, cx + 4, cy + 2], light, None)
    # Face
    soft(d, [cx - 12, cy - 6, cx - 2, cy + 4], (255, 255, 255, 255), ink, 2)
    soft(d, [cx + 2, cy - 6, cx + 12, cy + 4], (255, 255, 255, 255), ink, 2)
    soft(d, [cx - 9, cy - 3, cx - 4, cy + 2], (40, 28, 60, 255), None)
    soft(d, [cx + 5, cy - 3, cx + 10, cy + 2], (40, 28, 60, 255), None)
    soft(d, [cx - 8, cy - 2, cx - 6, cy], (255, 255, 255, 255), None)
    soft(d, [cx + 6, cy - 2, cx + 8, cy], (255, 255, 255, 255), None)
    soft(d, [cx - 6, cy + 8, cx + 6, cy + 14], (255, 170, 200, 160), None)
    d.arc([cx - 8, cy + 4, cx + 8, cy + 16], 20, 160, fill=ink, width=2)
    return im


def touch_crab(src_path, frame):
    """Keep the family crab's charm; knock out the black matte and add a soft blush."""
    src = Image.open(src_path).convert("RGBA")
    src = src.resize((360, 300), Image.LANCZOS)
    px = src.load()
    w, h = src.size
    for y in range(h):
        for x in range(w):
            r, g, b, _a = px[x, y]
            # Family crabs sit on a pure black matte.
            if r < 18 and g < 18 and b < 18:
                px[x, y] = (0, 0, 0, 0)
            elif r < 40 and g < 30 and b < 30 and r > g + 4:
                # Keep dark red outline pixels; just ensure they're opaque.
                px[x, y] = (r, g, b, 255)
            else:
                px[x, y] = (r, g, b, 255)
    # Soft edge: erode a 1px fringe of near-black leftovers.
    out = src.filter(ImageFilter.SMOOTH)
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r < 22 and g < 22 and b < 22:
                px[x, y] = (0, 0, 0, 0)
    over = Image.new("RGBA", out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    # Soft cheek blush only — keep the family crab's face clean.
    soft(d, [148, 148, 168, 166], (255, 150, 175, 70), None)
    soft(d, [198, 148, 218, 166], (255, 150, 175, 70), None)
    return Image.alpha_composite(out, over)


def main():
    os.makedirs(OUT, exist_ok=True)
    for facing, side in ((1, "r"), (-1, "l")):
        for frame in (1, 2):
            save(seagull(frame, facing), "seagull_%s.%d.png" % (side, frame))
    for frame in (1, 2):
        save(urchin(frame), "urchin.%d.png" % frame)
    for frame in (1, 2):
        src = os.path.join(FAMILY_CRAB, "crab_r.%d.png" % frame)
        save(touch_crab(src, frame), "crab_r.%d.png" % frame)


if __name__ == "__main__":
    main()
