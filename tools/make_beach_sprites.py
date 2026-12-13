"""Cute cel-shaded beach sprites: seagulls, urchins; light crab touch-up.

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
    """Chunky cel-shaded gull — broad facets, warm edge light, big readable eye."""
    w, h = 128, 88
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink = (36, 58, 82, 255)
    white = (252, 252, 255, 255)
    shade = (186, 204, 224, 255)
    deep = (140, 164, 192, 255)
    belly = (255, 244, 228, 255)
    blush = (255, 170, 185, 140)
    beak = (255, 168, 64, 255)
    beak_ink = (170, 80, 24, 255)
    cx, cy = 60, 46

    # Tail facets
    d.polygon([(cx - 30, cy + 2), (cx - 54, cy - 10), (cx - 48, cy + 12), (cx - 28, cy + 16)],
              fill=shade, outline=ink)
    d.polygon([(cx - 34, cy + 4), (cx - 50, cy - 2), (cx - 44, cy + 8)], fill=deep)

    # Body — two shades
    soft(d, [cx - 30, cy - 12, cx + 36, cy + 28], white, ink, 3)
    soft(d, [cx - 22, cy + 2, cx + 28, cy + 26], belly, None)
    soft(d, [cx - 28, cy - 8, cx + 8, cy + 10], (255, 255, 255, 200), None)

    # Wing
    if frame == 1:
        d.polygon([(cx - 4, cy - 4), (cx - 44, cy - 34), (cx + 4, cy - 22), (cx + 20, cy + 2)],
                  fill=shade, outline=ink)
        d.polygon([(cx - 2, cy - 2), (cx - 30, cy - 24), (cx + 6, cy - 14)], fill=white)
        d.line([(cx - 8, cy - 8), (cx - 36, cy - 28)], fill=ink, width=2)
    else:
        d.polygon([(cx - 2, cy + 2), (cx - 42, cy + 26), (cx + 8, cy + 18), (cx + 22, cy + 4)],
                  fill=shade, outline=ink)
        d.polygon([(cx, cy + 4), (cx - 28, cy + 18), (cx + 10, cy + 12)], fill=deep)

    # Head
    soft(d, [cx + 8, cy - 30, cx + 52, cy + 10], white, ink, 3)
    soft(d, [cx + 14, cy - 26, cx + 36, cy - 4], (255, 255, 255, 220), None)
    soft(d, [cx + 28, cy - 4, cx + 42, cy + 6], blush, None)

    # Eye
    soft(d, [cx + 28, cy - 20, cx + 46, cy - 2], (255, 255, 255, 255), ink, 2)
    soft(d, [cx + 33, cy - 15, cx + 43, cy - 5], (28, 34, 48, 255), None)
    soft(d, [cx + 35, cy - 14, cx + 39, cy - 10], (255, 255, 255, 255), None)

    # Beak — faceted
    d.polygon([(cx + 46, cy - 12), (cx + 74, cy - 4), (cx + 46, cy + 4)], fill=beak, outline=beak_ink)
    d.line([(cx + 46, cy - 4), (cx + 66, cy - 2)], fill=beak_ink, width=2)
    soft(d, [cx + 48, cy - 8, cx + 56, cy - 2], (255, 210, 140, 200), None)

    # Feet hint
    d.line([(cx + 4, cy + 26), (cx - 2, cy + 34)], fill=beak, width=3)
    d.line([(cx + 14, cy + 26), (cx + 20, cy + 34)], fill=beak, width=3)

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
    soft(d, [cx - 12, cy - 6, cx - 2, cy + 4], (255, 255, 255, 255), ink, 2)
    soft(d, [cx + 2, cy - 6, cx + 12, cy + 4], (255, 255, 255, 255), ink, 2)
    soft(d, [cx - 9, cy - 3, cx - 4, cy + 2], (40, 28, 60, 255), None)
    soft(d, [cx + 5, cy - 3, cx + 10, cy + 2], (40, 28, 60, 255), None)
    soft(d, [cx - 8, cy - 2, cx - 6, cy], (255, 255, 255, 255), None)
    soft(d, [cx + 6, cy - 2, cx + 8, cy], (255, 255, 255, 255), None)
    soft(d, [cx - 6, cy + 8, cx + 6, cy + 14], (255, 170, 200, 160), None)
    d.arc([cx - 8, cy + 4, cx + 8, cy + 16], 20, 160, fill=ink, width=2)
    return im


def sand_roll(frame):
    """Rolling sand ball for the castle — chunky facets."""
    w, h = 72, 72
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink = (120, 70, 40, 255)
    mid = (224, 176, 112, 255)
    light = (255, 232, 180, 255)
    dark = (180, 120, 70, 255)
    cx, cy = 36, 36
    soft(d, [6, 8, 66, 66], mid, ink, 3)
    soft(d, [12, 12, 44, 40], light, None)
    soft(d, [28, 36, 60, 60], dark, None)
    # Shell chip detail that rotates with frame
    ang = frame * 0.9
    sx = cx + math.cos(ang) * 14
    sy = cy + math.sin(ang) * 14
    soft(d, [sx - 6, sy - 5, sx + 6, sy + 5], (255, 244, 220, 255), ink, 1)
    return im


def touch_crab(src_path, frame):
    src = Image.open(src_path).convert("RGBA")
    src = src.resize((360, 300), Image.LANCZOS)
    px = src.load()
    w, h = src.size
    for y in range(h):
        for x in range(w):
            r, g, b, _a = px[x, y]
            if r < 18 and g < 18 and b < 18:
                px[x, y] = (0, 0, 0, 0)
            else:
                px[x, y] = (r, g, b, 255)
    out = src.filter(ImageFilter.SMOOTH)
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r < 22 and g < 22 and b < 22:
                px[x, y] = (0, 0, 0, 0)
    over = Image.new("RGBA", out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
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
        save(sand_roll(frame), "sand_roll.%d.png" % frame)
    for frame in (1, 2):
        src = os.path.join(FAMILY_CRAB, "crab_r.%d.png" % frame)
        if os.path.isfile(src):
            save(touch_crab(src, frame), "crab_r.%d.png" % frame)


if __name__ == "__main__":
    main()
