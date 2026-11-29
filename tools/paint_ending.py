"""Leaf Day's ending pictures: the speech, Mum's wish, and Momo coming home.

Built from the remastered Mum, villagers, float, and Momo so the vignette matches the Home level.
Writes art/ending/1_speech.png ... 6_end.png.

    python tools/paint_ending.py
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art", "ending")
SPRITES = os.path.join(ROOT, "art", "sprites")
W, H = 1280, 720
INK = (51, 51, 74, 255)


def load(path):
    return Image.open(path).convert("RGBA")


def villager(name, facing="r", frame=1):
    return load(os.path.join(SPRITES, "villagers", "%s_%s.%d.png" % (name, facing, frame)))


def mum(frame):
    return load(os.path.join(SPRITES, "mum", "mum.%d.png" % frame))


def momo_frame(row, col=0):
    sheet = load(os.path.join(SPRITES, "momo_plain.png"))
    return sheet.crop((col * 224, row * 224, (col + 1) * 224, (row + 1) * 224))


def momo_stand():
    return momo_frame(0, 0)


def scale(im, by):
    return im.resize((max(1, round(im.width * by)), max(1, round(im.height * by))), Image.LANCZOS)


def paste(base, im, xy, opacity=1.0):
    if opacity >= 0.999:
        base.alpha_composite(im, (int(xy[0]), int(xy[1])))
        return
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    layer.alpha_composite(im, (int(xy[0]), int(xy[1])))
    base.alpha_composite(Image.blend(Image.new("RGBA", base.size, (0, 0, 0, 0)), layer, opacity), (0, 0))


def sky(warm=False):
    im = Image.new("RGBA", (W, H))
    px = im.load()
    for y in range(H):
        t = y / (H - 1)
        if warm:
            r = int(90 + 110 * t)
            g = int(170 + 55 * t)
            b = int(230 - 40 * t)
        else:
            r = int(55 + 90 * t)
            g = int(150 + 70 * t)
            b = int(230 - 20 * t)
        for x in range(W):
            px[x, y] = (r, g, b, 255)
    draw = ImageDraw.Draw(im)
    rng = random.Random(7)
    for _ in range(7):
        cx, cy = rng.randint(40, W - 40), rng.randint(40, 280)
        rw, rh = rng.randint(90, 200), rng.randint(36, 70)
        cloud = Image.new("RGBA", (rw * 2 + 40, rh * 2 + 40), (0, 0, 0, 0))
        c = ImageDraw.Draw(cloud)
        for dx, dy, rr in ((0, 0, rh), (-rw * 0.45, 8, rh * 0.75), (rw * 0.4, 10, rh * 0.7), (0, -rh * 0.35, rh * 0.55)):
            c.ellipse([20 + rw + dx - rr, 20 + rh + dy - rr, 20 + rw + dx + rr, 20 + rh + dy + rr], fill=(255, 255, 255, 150))
        paste(im, cloud, (cx - rw - 20, cy - rh - 20))
    return im


def hills(im, y0=430):
    draw = ImageDraw.Draw(im)
    for y, color in ((y0, (165, 230, 190, 255)), (y0 + 55, (110, 205, 140, 255)), (y0 + 110, (80, 185, 115, 255))):
        pts = [(0, H), (0, y)]
        for x in range(0, W + 40, 40):
            pts.append((x, y + 18 * math.sin(x * 0.01 + y * 0.02)))
        pts += [(W, y), (W, H)]
        draw.polygon(pts, fill=color)


def grass(im, y0=560):
    draw = ImageDraw.Draw(im)
    draw.rectangle([0, y0, W, H], fill=(70, 170, 90, 255))
    rng = random.Random(11)
    for _ in range(220):
        x = rng.randint(0, W)
        y = rng.randint(y0, H - 4)
        h = rng.randint(10, 28)
        color = rng.choice([(90, 200, 100), (55, 160, 80), (200, 230, 90), (40, 140, 70)])
        draw.line([(x, y), (x + rng.randint(-4, 4), y - h)], fill=color + (255,), width=2)


def confetti(im, count=90):
    draw = ImageDraw.Draw(im)
    rng = random.Random(19)
    colors = [(255, 120, 160), (255, 200, 70), (120, 200, 255), (160, 230, 90), (255, 150, 80), (200, 140, 255)]
    for _ in range(count):
        x, y = rng.randint(20, W - 20), rng.randint(20, H - 80)
        w, h = rng.randint(4, 9), rng.randint(3, 7)
        color = rng.choice(colors) + (220,)
        if rng.random() < 0.35:
            draw.ellipse([x, y, x + w, y + h], fill=color)
        else:
            draw.rectangle([x, y, x + w, y + h], fill=color)


def bunting(im, y=28):
    draw = ImageDraw.Draw(im)
    colors = [(255, 120, 90), (120, 170, 255), (255, 210, 70), (120, 210, 130), (210, 130, 255), (255, 150, 190)]
    draw.line([(20, y + 8), (W - 20, y + 8)], fill=INK, width=3)
    for i, x in enumerate(range(40, W - 40, 48)):
        c = colors[i % len(colors)]
        draw.polygon([(x, y + 8), (x + 20, y + 8), (x + 10, y + 34)], fill=c + (255,))
        draw.polygon([(x, y + 8), (x + 20, y + 8), (x + 10, y + 34)], outline=INK)


def balcony(im, x0, y0, width=420, tall=True):
    """The green hall balcony, in the remaster's leaf greens."""
    draw = ImageDraw.Draw(im)
    ink, dark, main, light = (27, 94, 52), (63, 160, 82), (92, 200, 94), (164, 236, 132)
    # Floor.
    draw.rounded_rectangle([x0, y0, x0 + width, y0 + 36], radius=8, fill=ink)
    draw.rounded_rectangle([x0 + 4, y0 + 4, x0 + width - 2, y0 + 28], radius=6, fill=main)
    draw.rounded_rectangle([x0 + 6, y0 + 6, x0 + width - 2, y0 + 14], radius=4, fill=light)
    # Rail posts.
    for x in range(x0 + 28, x0 + width - 10, 34):
        draw.rounded_rectangle([x, y0 - 54, x + 8, y0 + 4], radius=3, fill=ink)
        draw.rounded_rectangle([x + 2, y0 - 52, x + 6, y0 + 2], radius=2, fill=light)
    draw.rounded_rectangle([x0 + 10, y0 - 62, x0 + width - 6, y0 - 44], radius=7, fill=ink)
    draw.rounded_rectangle([x0 + 14, y0 - 58, x0 + width - 8, y0 - 48], radius=5, fill=main)
    # Tower behind.
    if tall:
        tx = x0 + width - 150
        draw.rectangle([tx, 0, W, y0 + 8], fill=ink)
        draw.rectangle([tx + 6, 0, W, y0 + 4], fill=main)
        draw.rectangle([tx + 6, 0, tx + 22, y0 + 4], fill=light)
        for row, y in enumerate(range(40, y0 - 20, 48)):
            draw.line([(tx + 24, y), (W - 20, y)], fill=dark + (255,), width=2)
        # Window.
        wx, wy = tx + 70, 120
        draw.rounded_rectangle([wx - 30, wy, wx + 30, wy + 70], radius=6, fill=ink)
        draw.ellipse([wx - 30, wy - 30, wx + 30, wy + 30], fill=ink)
        draw.rounded_rectangle([wx - 24, wy, wx + 24, wy + 64], radius=4, fill=(241, 255, 184, 255))
        draw.ellipse([wx - 24, wy - 24, wx + 24, wy + 24], fill=(241, 255, 184, 255))
        draw.line([(wx, wy - 24), (wx, wy + 64)], fill=light + (255,), width=3)
        draw.line([(wx - 24, wy + 8), (wx + 24, wy + 8)], fill=light + (255,), width=3)
    # Banner.
    bx0, bx1, by = x0 + 50, x0 + width - 40, y0 + 42
    draw.polygon([(bx0, by), (bx1, by), (bx1, by + 54), ((bx0 + bx1) / 2, by + 44), (bx0, by + 54)], fill=ink)
    draw.polygon([(bx0 + 4, by + 4), (bx1 - 4, by + 4), (bx1 - 4, by + 48), ((bx0 + bx1) / 2, by + 38), (bx0 + 4, by + 48)],
                 fill=(255, 241, 184, 255))
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 28)
    except OSError:
        font = ImageFont.load_default()
    draw.text(((bx0 + bx1) / 2, by + 24), "LEAF DAY", font=font, fill=(31, 122, 58, 255), anchor="mm")


def glow(im, cx, cy, radius, color=(255, 246, 176, 180)):
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(8, 0, -1):
        a = color[3] * i // 8
        r = radius * (1.15 - i * 0.08)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(color[0], color[1], color[2], a))
    im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(18)))


def crowd(im, spots):
    """spots: list of (name, x, y, scale, facing)."""
    for name, x, y, s, facing in spots:
        v = scale(villager(name, facing), s)
        paste(im, v, (x, y - v.height))


def scene_speech():
    im = sky()
    hills(im, 400)
    grass(im, 540)
    bunting(im)
    glow(im, 980, 280, 220, (255, 250, 200, 120))
    balcony(im, 780, 340, 460)
    # Mum speaking on the balcony.
    m = scale(mum(3), 0.92)
    paste(im, m, (860, 340 - m.height + 28))
    # The float, watching from the left midground.
    try:
        fl = scale(load(os.path.join(SPRITES, "src", "home_float.png")), 0.28)
        paste(im, fl, (30, 300), 0.9)
    except FileNotFoundError:
        pass
    crowd(im, [
        ("uncle", 40, 620, 0.55, "r"),
        ("granny", 150, 625, 0.48, "r"),
        ("partyhat", 250, 630, 0.5, "r"),
        ("piggyback", 360, 635, 0.48, "r"),
        ("shades", 470, 628, 0.46, "r"),
        ("leaf", 560, 632, 0.46, "r"),
        ("bow", 180, 670, 0.4, "r"),
        ("beanie", 300, 675, 0.38, "r"),
        ("mohawk", 420, 672, 0.4, "r"),
        ("bowtie", 520, 670, 0.4, "r"),
        ("balloon", 620, 668, 0.42, "r"),
        ("blower", 100, 678, 0.36, "r"),
        ("cap", 650, 640, 0.44, "r"),
    ])
    confetti(im, 110)
    return im.convert("RGB")


def scene_tears():
    im = sky()
    hills(im, 480)
    glow(im, 720, 260, 280, (255, 248, 210, 140))
    balcony(im, 420, 430, 720, tall=True)
    m = scale(mum(26), 1.35)
    mx, my = 520, 430 - m.height + 36
    paste(im, m, (mx, my))
    # A tear for the wish — the waiting loop is worried, and this close-up needs the snivel.
    tear = Image.new("RGBA", (36, 48), (0, 0, 0, 0))
    td = ImageDraw.Draw(tear)
    td.polygon([(18, 2), (30, 22), (18, 44), (6, 22)], fill=(143, 219, 255, 255))
    td.ellipse([12, 16, 24, 34], fill=(143, 219, 255, 255))
    td.ellipse([14, 20, 18, 26], fill=(255, 255, 255, 220))
    paste(im, tear, (mx + int(m.width * 0.22), my + int(m.height * 0.28)))
    # Soft vignette so she feels close.
    hole = Image.new("L", (W, H), 0)
    ImageDraw.Draw(hole).ellipse([160, 20, 1200, 720], fill=255)
    hole = hole.filter(ImageFilter.GaussianBlur(48))
    shade = np.clip(70 - np.asarray(hole) * 70 // 255, 0, 70).astype(np.uint8)
    vig = Image.new("RGBA", (W, H), (18, 24, 48, 0))
    vig.putalpha(Image.fromarray(shade))
    im.alpha_composite(vig)
    confetti(im, 40)
    return im.convert("RGB")


def scene_dry():
    im = sky()
    hills(im, 500)
    balcony(im, 380, 450, 780)
    m = scale(mum(49), 1.28)   # the gasp / looking up
    paste(im, m, (500, 450 - m.height + 34))
    # A call from the sky, soft and small — the bubble carries Mum's line.
    draw = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 52)
    except OSError:
        font = ImageFont.load_default()
    draw.line([(480, 130), (600, 220)], fill=(150, 90, 210, 230), width=4)
    draw.text((460, 95), "MOM!", font=font, fill=(150, 90, 210, 255), anchor="mm")
    confetti(im, 30)
    return im.convert("RGB")


def scene_sundrop():
    cx, cy = W // 2, H // 2 - 20
    ys, xs = np.mgrid[0:H, 0:W]
    d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / 420.0
    t = np.clip(1 - d, 0, 1)
    lift = 1 - np.abs(ys / H - 0.45)
    rgb = np.zeros((H, W, 3), np.uint8)
    rgb[..., 0] = np.clip(70 + 185 * t + 40 * lift, 0, 255)
    rgb[..., 1] = np.clip(160 + 90 * t, 0, 255)
    rgb[..., 2] = np.clip(220 - 80 * t, 40, 255)
    im = Image.fromarray(rgb, "RGB").convert("RGBA")
    glow(im, cx, cy, 260, (255, 240, 140, 200))
    glow(im, cx, cy, 120, (255, 255, 220, 220))
    # Momo falling home through the sun: a front-facing silhouette, as in the family's original.
    sil = Image.new("RGBA", (220, 260), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sil)
    ink = (22, 20, 32, 255)
    sd.ellipse([55, 20, 165, 130], fill=ink)                 # head
    sd.ellipse([48, 8, 88, 55], fill=ink)                    # left ear
    sd.ellipse([132, 8, 172, 55], fill=ink)                  # right ear
    sd.ellipse([98, 4, 122, 28], fill=ink)                   # tuft
    sd.ellipse([40, 110, 180, 230], fill=ink)                # body
    sd.ellipse([55, 210, 95, 255], fill=ink)                 # left leg
    sd.ellipse([125, 210, 165, 255], fill=ink)               # right leg
    paste(im, sil, (cx - 110, cy - 100))
    return im.convert("RGB")


def scene_oof():
    """Momo lands on Mum — Oof! — with the crowd gasping. Keep the right clear of UI."""
    im = sky(warm=True)
    hills(im, 420)
    grass(im, 560)
    bunting(im)
    glow(im, 980, 300, 240, (255, 250, 200, 160))
    balcony(im, 780, 360, 460)
    # Mum stands on the balcony floor (y ≈ 360).
    m = scale(mum(56), 0.92)
    mx = 870
    my = 360 - m.height + 28
    paste(im, m, (mx, my))
    # Momo lands on Mum's back — feet near the withers, facing Mum, drawn last so she is on top.
    mo = scale(momo_stand(), 1.0).transpose(Image.FLIP_LEFT_RIGHT)
    paste(im, mo, (mx + int(m.width * 0.26), 360 - int(mo.height * 0.82)))
    draw = ImageDraw.Draw(im)
    try:
        oof = ImageFont.truetype(r"C:\\Windows\\Fonts\\verdanai.ttf", 40)
        bang = ImageFont.truetype(r"C:\\Windows\\Fonts\\verdanab.ttf", 54)
    except OSError:
        oof = bang = ImageFont.load_default()
    # Impact word to the left of the pair, not over their faces.
    draw.text((700, 160), "Oof!—", font=oof, fill=INK, anchor="mm")
    crowd(im, [
        ("partyhat", 60, 630, 0.5, "r"),
        ("uncle", 160, 625, 0.52, "r"),
        ("mohawk", 280, 635, 0.45, "r"),
        ("granny", 380, 628, 0.48, "r"),
        ("beanie", 480, 670, 0.4, "r"),
        ("shades", 560, 640, 0.46, "r"),
        ("bow", 120, 680, 0.36, "r"),
        ("balloon", 340, 675, 0.4, "r"),
        ("leaf", 450, 672, 0.42, "r"),
        ("piggyback", 640, 645, 0.46, "r"),
    ])
    draw.text((300, 240), "!!!!!", font=bang, fill=INK, anchor="mm")
    confetti(im, 130)
    return im.convert("RGB")




def scene_end():
    im = Image.new("RGBA", (W, H), (18, 16, 28, 255))
    # Soft Leaf Day glow behind the family.
    glow(im, W // 2, 260, 340, (255, 220, 140, 110))
    glow(im, W // 2, 260, 160, (180, 230, 255, 80))
    # Family portraits.
    dad = scale(villager("uncle", "r", 1), 1.15)
    kid = scale(momo_stand(), 1.55)
    mom = scale(mum(56), 0.95)
    # Crop to heads-ish for a clean end card, with a little body.
    def bust(src, top, bottom):
        return src.crop((0, top, src.width, min(src.height, bottom)))
    dad_b = bust(dad, 40, dad.height - 40)
    kid_b = bust(kid, 10, kid.height - 20)
    mom_b = bust(mom, 20, mom.height - 80)
    paste(im, dad_b, (W // 2 - dad_b.width - 40, 90))
    paste(im, kid_b, (W // 2 - kid_b.width // 2 - 10, 150))
    paste(im, mom_b, (W // 2 + 30, 70))
    confetti(im, 60)
    draw = ImageDraw.Draw(im)
    try:
        big = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 72)
        small = ImageFont.truetype(r"C:\Windows\Fonts\verdana.ttf", 28)
    except OSError:
        big = small = ImageFont.load_default()
    draw.text((W // 2, 520), "THE END", font=big, fill=(255, 252, 240, 255), anchor="mm")
    draw.text((W // 2, 590), "Thanks for playing Momo's Adventure", font=small, fill=(210, 190, 255, 255), anchor="mm")
    draw.text((W // 2, 635), "Happy Leaf Day", font=small, fill=(160, 230, 150, 255), anchor="mm")
    return im.convert("RGB")


SCENES = [
    ("1_speech", scene_speech),
    ("2_tears", scene_tears),
    ("3_dry", scene_dry),
    ("4_sundrop", scene_sundrop),
    ("5_oof", scene_oof),
    ("6_end", scene_end),
]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in SCENES:
        path = os.path.join(OUT, name + ".png")
        fn().save(path, optimize=True)
        print("wrote", path)
