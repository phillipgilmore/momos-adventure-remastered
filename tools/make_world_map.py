"""Builds the printable world map: swag/momo_world_map.pdf (US Letter, landscape).

An old-adventure-game style map of every level and how they connect, drawn as a
cutaway: sky on top, land in the middle, caves and sea underneath. The pictures
are the game's own level art and sprites. Nothing in momos_adventure is changed.

Usage: python tools/make_world_map.py [--preview FILE.png]
"""
import math
import os
import random
import subprocess
import sys
import tempfile
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ORIGINAL = os.path.join(os.path.dirname(ROOT), "momos_adventure")
OUT = os.path.join(ROOT, "swag", "momo_world_map.pdf")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

# The page is measured in hundredths of an inch.
PAGE_W, PAGE_H = 1100, 850
INK, RED, BLUE, GREEN = "#3a2413", "#a3291b", "#1d4f9e", "#2c7a36"
SERIF = "'Palatino Linotype', 'Book Antiqua', Georgia, serif"
HAND = "'Ink Free', 'Segoe Print', 'Comic Sans MS', cursive"
rng = random.Random(11)

# ---------------------------------------------------------------- the places

# key: centre x, centre y, level art, where to crop it (left, top, width, height),
# badge, name, notes, and whether the words go above or below the picture.
PLACES = {
    "meadow": (118, 424, "art/level1.png", (26, 0, 1028, 675), "1", "Level 1",
               ["Where it all begins.", "Mr. Catcher is waiting."], "below"),
    "volcano": (274, 424, "art/level2.png", (2186, 0, 1028, 675), "2", "Volcano",
                ["Leap the lava.", "Catchers everywhere!"], "below"),
    "ice": (430, 424, "color_map4_675_8800.png", (1943, 0, 1028, 675), "3", "Ice World",
            ["Brrr! A blue door hides", "right below the start."], "below"),
    "moon": (445, 148, "color_map_5_moon_675_5123_w_base.png", (4095, 0, 1028, 675), "4", "Moon Base",
             ["Low gravity. Jump slow, float far."], "above"),
    "ruby": (600, 246, "ruby_cave_color_map_675_4426.png", (3398, 0, 1028, 675), "5", "Ruby Cave",
             ["Hop from ruby to ruby."], "below"),
    "sun": (755, 140, "sun_color_map_675_9817.png", (2197, 0, 1028, 675), "6", "Sun",
            ["Hot hooves! Duck the sun rays."], "above"),
    "cloud": (910, 172, "cloud_color_map_675_9817.png", (2197, 0, 1028, 675), "7", "Cloud",
              ["Hold UP to fly."], "above"),
    "falling": (1005, 290, "color_map_falling_1080_3080_v2.png", (0, 0, 1080, 2362), "8", "Falling",
                ["A long way down.", "Mind the bats."], "left"),
    "jungle": (828, 424, "jungle_level_colormap2.png", (1912, 220, 1249, 820), "9", "Night Jungle",
               ["Tigers prowl.", "Let the big one sleep."], "below"),
    "home": (982, 428, "momo_home_level_colormap.png", (3825, 220, 1249, 820), "10", "Momo's Home",
             ["Zebraville! Journey's end,", "just in time for Leaf Day."], "below"),
    "lavaCave": (400, 640, "lava_cave_w_dropin_color_map_675_6400.png", (4029, 0, 1028, 675), "A", "Lava Cave",
                 ["The secret way begins."], "below"),
    "lavaRun": (560, 715, "lava_run_color_map_r2_675_5500.png", (4472, 0, 1028, 675), "B", "Lava Run",
                ["RUN! The lava ball", "is right behind you."], "below"),
    "underwaterCave": (745, 715, "underwater_color_7555_675.png", (1631, 0, 1028, 675), "C", "Underwater Cave",
                       ["Hold UP to swim.", "Stingrays lurk."], "below"),
    "sea": (650, 592, "sea_color_map_675_9750.png", (0, 0, 1028, 675), "D", "Under the Sea",
            ["Sharks above, crabs below."], "below"),
    "beach": (640, 424, "sand_lvl_color_map_675_3779.png", (687, 0, 1028, 675), "E", "Beach",
              ["The green door washes you back to sea.", "Find the blue door to reach the Sun."], "above"),
}
SIZES = {"falling": (64, 140)}
MAIN_ROUTE = "meadow volcano ice moon ruby sun cloud falling jungle home".split()

# from, to, bend, colour. The main road is red; the secret way is blue.
TRAILS = [
    ((186, 424), (206, 424), 0, RED), ((342, 424), (362, 424), 0, RED),
    ((436, 378), (445, 194), -10, RED), ((513, 160), (556, 200), -8, RED),
    ((668, 236), (702, 186), 8, RED), ((823, 150), (842, 160), 0, RED),
    ((958, 219), (969, 250), -6, RED), ((992, 364), (882, 378), -9, RED),
    ((896, 426), (914, 428), 0, RED),
    ((382, 470), (392, 594), 8, BLUE), ((468, 655), (492, 690), 0, BLUE),
    ((628, 715), (677, 715), 0, BLUE), ((762, 669), (720, 612), 10, BLUE),
    ((628, 546), (628, 470), 0, BLUE), ((700, 378), (742, 186), -12, BLUE),
    ((664, 470), (664, 546), -10, GREEN),
]

# The top of the ground from left to right, dipping into the sea under the beach.
GROUND = [(10, 512), (120, 516), (215, 510), (305, 515), (400, 511), (500, 514), (552, 514), (572, 530),
          (584, 570), (590, 640), (612, 670), (700, 676), (738, 655), (750, 570), (760, 530), (778, 514),
          (860, 513), (950, 519), (1090, 517)]
WATER_TOP = 524
SEA = [p for p in GROUND if 572 <= p[0] <= 760]

BESTIARY = [("art/sprites/mrcatcherr.1.png", "Mr. Catcher", 1.0), ("graphics/tiger_r.1.png", "Tiger", 1.06),
            ("graphics/shark_l.1.png", "Shark", 2.0), ("graphics/crab_r.1.png", "Crab", 1.12),
            ("graphics/stingray_r.1.png", "Stingray", 3.1), ("graphics/lava_ball.1.png", "Lava Ball", 1.0),
            ("graphics/sunray_l.1.png", "Sun Ray", 3.3), ("graphics/bat_r.1.png", "Bat", 1.0)]


def source(path):
    """Remastered files live in this folder; everything else is the original game's."""
    own = path.startswith("art/")
    return os.path.join(ROOT if own else ORIGINAL, path.replace("/", os.sep))


def box(key):
    x, y = PLACES[key][0], PLACES[key][1]
    w, h = SIZES.get(key, (128, 84))
    return x - w / 2, y - h / 2, w, h


# ---------------------------------------------------------------- parchment

def parchment(path):
    """Aged paper with a rough edge, a pale sky wash, brown earth, and a green-blue sea."""
    scale = 2
    w, h = PAGE_W * scale, PAGE_H * scale
    noise = np.random.default_rng(7)

    def cloud(size):
        small = (noise.random((h // size + 2, w // size + 2)) * 255).astype(np.uint8)
        return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255

    def region(points):
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).polygon([(x * scale, y * scale) for x, y in points], fill=255)
        soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(7)), dtype=np.float32) / 255
        return soft * (0.7 + 0.6 * cloud(70))

    def wash(color, tint, amount):
        amount = np.clip(amount, 0, 1)[..., None]
        return color * (1 - amount) + color * (np.array(tint, dtype=np.float32) / 255) * amount

    tone = 0.5 * cloud(260) + 0.3 * cloud(90) + 0.15 * cloud(24) + 0.05 * cloud(4)
    color = np.array([243, 226, 184], dtype=np.float32) * (1 + (tone[..., None] - 0.5) * 0.3)

    ys = np.arange(h, dtype=np.float32)[:, None] / (514 * scale)
    earth = region(GROUND + [(PAGE_W, PAGE_H), (0, PAGE_H)])
    sea = region([(570, WATER_TOP)] + SEA + [(762, WATER_TOP)])
    sky = np.clip(1 - earth * 1.6, 0, 1) * np.clip(1.05 - ys, 0, 1) ** 0.8 * (0.7 + 0.6 * cloud(120))
    color = wash(color, (184, 216, 236), sky * 0.75)
    color = wash(color, (206, 176, 136), earth * 0.8)
    color = wash(color, (120, 200, 214), sea * 0.95)

    # A few old stains.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for cx, cy, radius in ((330, 1250, 150), (1820, 520, 110), (1180, 1010, 90)):
        ring = np.exp(-((np.hypot(xx - cx, yy - cy) - radius) / 9) ** 2)
        color = wash(color, (196, 160, 110), ring * 0.35 * cloud(30))

    # The edge: wavy, browned, with white paper outside it.
    edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
    rough = edge + (cloud(44) - 0.5) * 36 + (cloud(9) - 0.5) * 8 - 64
    burn = np.clip(1 - rough / 180, 0, 1) ** 2.4
    color = wash(color, (176, 128, 74), burn * 0.9)
    color = wash(color, (120, 84, 46), np.exp(-(rough / 3.5) ** 2) * 0.8)
    inside = np.clip(rough / 2, 0, 1)[..., None]
    color = color * inside + 255 * (1 - inside)
    Image.fromarray(np.clip(color, 0, 255).astype(np.uint8), "RGB").save(path, quality=90)


# ---------------------------------------------------------------- pictures

def make_pictures(folder):
    for key, place in PLACES.items():
        left, top, width, height = place[3]
        w, h = box(key)[2:]
        art = Image.open(source(place[2])).convert("RGB").crop((left, top, left + width, top + height))
        art.resize((int(w * 4), int(h * 4)), Image.LANCZOS).save(os.path.join(folder, key + ".jpg"), quality=90)
    for index, (path, _name, _shape) in enumerate(BESTIARY):
        small(source(path), 240).save(os.path.join(folder, "beast%d.png" % index))
    # Momo standing: the first frame of her sprite sheet, without the spare room around it.
    Image.open(source("art/sprites/momo_plain.png")).convert("RGBA").crop((16, 16, 208, 208)).save(os.path.join(folder, "momo.png"))
    small(source("graphics/momo_face_grin.png"), 240).save(os.path.join(folder, "face.png"))
    drawing = Image.open(source("momo_title_screen.jpg")).convert("RGB")
    dw, dh = drawing.size
    drawing.crop((int(dw * 0.3), int(dh * 0.3), int(dw * 0.8), int(dh * 0.74))).resize((620, 410), Image.LANCZOS) \
        .save(os.path.join(folder, "drawing.jpg"), quality=90)


def small(path, height):
    image = Image.open(path).convert("RGBA")
    width = max(1, round(image.width * height / image.height))
    return image.convert("RGBa").resize((width, height), Image.LANCZOS).convert("RGBA")


# ---------------------------------------------------------------- pen strokes

def wobble(points, amount=0.8):
    """Nudge the middle of a line so it looks drawn by hand."""
    a, b = rng.uniform(0, 6), rng.uniform(0, 6)
    out = [points[0]]
    for i, (x, y) in enumerate(points[1:-1], 1):
        out.append((x + amount * math.sin(i * 0.9 + a), y + amount * math.cos(i * 0.7 + b)))
    return out + [points[-1]]


def smooth(points, steps=8):
    """A curve through the points (Catmull-Rom)."""
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
    return out + [points[-1]]


def d(points):
    return "M" + " L".join("%.1f %.1f" % p for p in points)


def stroke(points, color=INK, width=1.4, dash=None, opacity=1.0):
    extra = ' stroke-dasharray="%s"' % dash if dash else ""
    return ('<path d="%s" fill="none" stroke="%s" stroke-width="%g" stroke-linecap="round" stroke-linejoin="round"'
            ' opacity="%g"%s/>' % (d(points), color, width, opacity, extra))


def trail(start, end, bend, color, arrow=True):
    """A dashed path with an arrowhead, bowed sideways by `bend`."""
    (ax, ay), (bx, by) = start, end
    length = math.hypot(bx - ax, by - ay)
    cx = (ax + bx) / 2 - (by - ay) / length * bend
    cy = (ay + by) / 2 + (bx - ax) / length * bend
    count = max(6, int(length / 7))
    curve = [((1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by)
             for t in (i / count for i in range(count + 1))]
    px, py = curve[-2]
    ux, uy = (bx - px) / math.hypot(bx - px, by - py), (by - py) / math.hypot(bx - px, by - py)
    base = (bx - ux * 9, by - uy * 9)
    line = wobble([p for p in curve if math.hypot(p[0] - bx, p[1] - by) > 9] + [base], 0.7 if length > 40 else 0)
    out = stroke(line, color, 2.6, "6.5 5")
    if arrow:
        out += '<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="%s"/>' % (
            bx, by, base[0] - uy * 4.6, base[1] + ux * 4.6, base[0] + uy * 4.6, base[1] - ux * 4.6, color)
    return out


def text(x, y, words, size, family=SERIF, anchor="middle", color=INK, style="", halo=True, rotate=None):
    turn = ' transform="rotate(%g %g %g)"' % (rotate, x, y) if rotate else ""
    return '<text x="%g" y="%g" font-family="%s" font-size="%g" text-anchor="%s" fill="%s" style="%s"%s%s>%s</text>' % (
        x, y, family, size, anchor, color, style, ' class="halo"' if halo else "", turn,
        words.replace("&", "&amp;"))


def door(x, y, size=1.0):
    """The little blue door that marks a secret exit."""
    w, h = 9 * size, 13 * size
    return ('<path d="M%.1f %.1f v%.1f a%.1f %.1f 0 0 1 %.1f 0 v%.1f Z" fill="%s" stroke="%s" stroke-width="1"/>'
            '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#f6e7bf"/>' % (
                x - w / 2, y + h / 2, -(h - w / 2), w / 2, w / 2, w, h - w / 2, BLUE, INK,
                x + w * 0.22, y + h * 0.12, 1.1 * size))


def star(x, y, r):
    pts = []
    for i in range(8):
        radius = r if i % 2 == 0 else r * 0.32
        angle = math.pi / 4 * i - math.pi / 2
        pts.append("%.1f %.1f" % (x + radius * math.cos(angle), y + radius * math.sin(angle)))
    return '<path d="M%s Z" fill="%s" opacity="0.75"/>' % (" L".join(pts), INK)


# ---------------------------------------------------------------- the drawing

def landscape():
    """The ground line with grass on top, the sea, pebbles in the earth, and a few things in the sky."""
    out = [stroke(wobble(smooth(GROUND), 0.9), INK, 2.2)]
    line = smooth(GROUND, 12)
    for i in range(4, len(line) - 4, 3):
        x, y = line[i]
        if 548 < x < 782 or not 46 < x < 1054:
            continue
        for lean in (-3, 0, 3):
            out.append(stroke([(x + lean * 0.4, y - 1), (x + lean, y - rng.uniform(5, 8))], "#3f6b2a", 1.1))
    for row, y in enumerate((WATER_TOP, 533, 541, 646, 656)):
        left, right = (574, 758) if row < 3 else (598, 742 - row * 3)
        wave = [(x, y + 1.6 * math.sin(x / 5.5 + row)) for x in range(left, right, 3)]
        out.append(stroke(wave, "#1f6f86", 1.5 if row == 0 else 0.9, opacity=0.9 if row == 0 else 0.55))

    blocked = [box(key) for key in PLACES] + [(46, 548, 280, 260), (840, 548, 215, 260)]
    marks = 0
    while marks < 90:
        x, y = rng.uniform(56, 1044), rng.uniform(535, 798)
        ground = min(p[1] for p in line if abs(p[0] - x) < 12)
        if y < ground + 14 or any(bx - 14 < x < bx + bw + 14 and by - 12 < y < by + bh + 40 for bx, by, bw, bh in blocked):
            continue
        size = rng.uniform(2.5, 5)
        if rng.random() < 0.5:
            out.append(stroke([(x - size, y), (x - size * 0.4, y - size * 0.8), (x + size * 0.5, y - size * 0.7), (x + size, y)],
                              INK, 0.8, opacity=0.45))
        else:
            out.append(stroke([(x, y), (x + size * 1.6, y - size * 0.9)], INK, 0.8, opacity=0.4))
        marks += 1

    for x, y, r in ((372, 118, 5), (528, 112, 4), (540, 178, 3), (585, 92, 5), (640, 130, 3.5), (668, 84, 4),
                    (372, 196, 3), (610, 168, 3), (498, 222, 3.5), (690, 215, 3)):
        out.append(star(x, y, r))
    for x, y, size in ((250, 292, 1.0), (330, 268, 0.7), (150, 318, 0.6), (790, 300, 0.9), (560, 340, 0.8), (470, 310, 0.6)):
        puff = [(x - 26 * size, y), (x - 20 * size, y - 9 * size), (x - 8 * size, y - 8 * size), (x - 2 * size, y - 17 * size),
                (x + 12 * size, y - 14 * size), (x + 16 * size, y - 6 * size), (x + 27 * size, y - 5 * size), (x + 30 * size, y)]
        out.append(stroke(smooth(puff, 6) + [(x - 26 * size, y)], INK, 1.0, opacity=0.5))
    for x, y in ((205, 262), (222, 270), (760, 262), (742, 330), (300, 318)):
        out.append(stroke(smooth([(x - 6, y - 3), (x - 3, y - 5), (x, y), (x + 3, y - 5), (x + 6, y - 3)], 4), INK, 1.0, opacity=0.6))
    return "".join(out)


def place(key):
    x, y, w, h = box(key)
    cx, cy, _art, _crop, badge, name, notes, where = PLACES[key]
    color = RED if key in MAIN_ROUTE else BLUE
    out = ['<rect x="%g" y="%g" width="%g" height="%g" rx="9" fill="%s" opacity="0.35"/>' % (x + 2.5, y + 3.5, w, h, INK),
           '<clipPath id="clip-%s"><rect x="%g" y="%g" width="%g" height="%g" rx="8"/></clipPath>' % (key, x, y, w, h),
           '<image href="%s.jpg" x="%g" y="%g" width="%g" height="%g" preserveAspectRatio="none" clip-path="url(#clip-%s)"/>'
           % (key, x, y, w, h, key),
           '<rect x="%g" y="%g" width="%g" height="%g" rx="8" fill="url(#aged)"/>' % (x, y, w, h),
           '<rect x="%g" y="%g" width="%g" height="%g" rx="8" fill="none" stroke="%s" stroke-width="2.6"/>' % (x, y, w, h, INK),
           '<rect x="%g" y="%g" width="%g" height="%g" rx="11" fill="none" stroke="%s" stroke-width="0.8"/>'
           % (x - 3.2, y - 3.2, w + 6.4, h + 6.4, INK),
           '<circle cx="%g" cy="%g" r="10.5" fill="%s" stroke="#f6e7bf" stroke-width="1.6"/>' % (x + 2, y + 2, color),
           text(x + 2, y + 5.8, badge, 11 if len(badge) < 2 else 9.5, color="#fff8e6", style="font-weight:700", halo=False)]
    title = "font-variant:small-caps;font-weight:700;letter-spacing:0.6px"
    if where == "below":
        out.append(text(cx, y + h + 15.5, name, 14, style=title))
        out += [text(cx, y + h + 27.5 + 11 * i, note, 9.8, style="font-style:italic") for i, note in enumerate(notes)]
    elif where == "above":
        out.append(text(cx, y - 7.5, name, 14, style=title))
        out += [text(cx, y - 21 - 11 * i, note, 9.8, style="font-style:italic") for i, note in enumerate(reversed(notes))]
    else:
        out.append(text(x - 9, cy - 2, name, 14, anchor="end", style=title))
        out += [text(x - 9, cy + 11 + 11 * i, note, 9.8, anchor="end", style="font-style:italic") for i, note in enumerate(notes)]
    return "".join(out)


def cartouche():
    x, y, w, h = 52, 52, 300, 196
    return "".join([
        '<rect x="%g" y="%g" width="%g" height="%g" rx="6" fill="#fbf0cf" opacity="0.6"/>' % (x, y, w, h),
        '<rect x="%g" y="%g" width="%g" height="%g" rx="6" fill="none" stroke="%s" stroke-width="2.4"/>' % (x, y, w, h, INK),
        '<rect x="%g" y="%g" width="%g" height="%g" rx="3" fill="none" stroke="%s" stroke-width="0.8"/>' % (x + 5, y + 5, w - 10, h - 10, INK),
        '<clipPath id="clip-drawing"><ellipse cx="202" cy="103" rx="58" ry="38"/></clipPath>',
        '<image href="drawing.jpg" x="144" y="65" width="116" height="76" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-drawing)"/>',
        '<ellipse cx="202" cy="103" rx="58" ry="38" fill="none" stroke="%s" stroke-width="2.2"/>' % INK,
        '<ellipse cx="202" cy="103" rx="62" ry="42" fill="none" stroke="%s" stroke-width="0.8"/>' % INK,
        text(202, 162, "A Map of the World of", 14, style="font-style:italic", halo=False),
        text(202, 197, "Momo's Adventure", 33, family="'Old English Text MT', 'Blackadder ITC', " + SERIF, halo=False),
        text(202, 216, "showing the Way Home &amp; the Secret Way".replace("&amp;", "&"), 11.5, style="font-style:italic", halo=False),
        text(202, 235, "Made by Vienna, Phillip, and Milan Gilmore", 10.8,
             style="font-variant:small-caps;letter-spacing:0.5px;font-weight:700", halo=False),
    ])


def notes():
    out = [
        # Here be catchers
        '<image href="beast0.png" x="62" y="262" width="42" height="42"/>',
        text(112, 284, "Here be Catchers!", 19, family=HAND, anchor="start", style="font-weight:700"),
        text(113, 300, "(they hop when you least expect it)", 10.5, family=HAND, anchor="start"),
        # the stamp
        '<g transform="rotate(-7 286 342)" opacity="0.82">'
        '<rect x="220" y="325" width="132" height="34" rx="3" fill="none" stroke="%s" stroke-width="2.4"/>'
        '<rect x="223.5" y="328.5" width="125" height="27" rx="2" fill="none" stroke="%s" stroke-width="0.8"/>' % (RED, RED),
        text(286, 343.5, "TOP SECRET", 15, color=RED, style="font-weight:700;letter-spacing:2px", halo=False),
        text(286, 353.5, "for friends of Momo only", 7.6, color=RED, style="font-style:italic", halo=False),
        '</g>',
        # Momo on the first picture
        '<image href="momo.png" x="150" y="346" width="38" height="38" preserveAspectRatio="none"/>',
        text(98, 372, "Start here", 14, family=HAND, color=RED, style="font-weight:700"),
        stroke(smooth([(137, 368), (143, 367), (148, 368)], 4), RED, 1.6),
        # secret doors
        door(371, 487), text(366, 548, "the secret way down", 12, family=HAND, color=BLUE, anchor="end", style="font-weight:700"),
        stroke(smooth([(369, 544), (378, 540), (383, 532)], 4), BLUE, 1.3),
        door(712, 372), text(752, 300, "up to the Sun!", 12, family=HAND, color=BLUE, anchor="start", style="font-weight:700"),
        text(683, 500, "back to sea!", 11.5, family=HAND, color=GREEN, anchor="start", style="font-weight:700"),
        # the end
        '<image href="face.png" x="1022" y="368" width="30" height="30"/>',
    ]
    return "".join(out)


def compass_and_key():
    cx, cy, r = 110, 612, 40
    out = ['<circle cx="%g" cy="%g" r="%g" fill="#fbf0cf" opacity="0.5"/>' % (cx, cy, r * 0.74),
           '<circle cx="%g" cy="%g" r="%g" fill="none" stroke="%s" stroke-width="1.6"/>' % (cx, cy, r * 0.74, INK),
           '<circle cx="%g" cy="%g" r="%g" fill="none" stroke="%s" stroke-width="0.7"/>' % (cx, cy, r * 0.62, INK)]
    for i in range(8):
        angle = math.pi / 4 * i - math.pi / 2
        length = r if i % 2 == 0 else r * 0.56
        side = 0.2 if i % 2 == 0 else 0.26
        tip = (cx + length * math.cos(angle), cy + length * math.sin(angle))
        left = (cx + r * 0.17 * math.cos(angle - math.pi / 2), cy + r * 0.17 * math.sin(angle - math.pi / 2))
        right = (cx - (left[0] - cx), cy - (left[1] - cy))
        fill = RED if i == 2 else (INK if i % 2 == 0 else "#b89460")
        out.append('<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="#fbf0cf" stroke="%s" stroke-width="0.9"/>' % (*tip, *left, cx, cy, INK))
        out.append('<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="%s" stroke="%s" stroke-width="0.9"/>' % (*tip, *right, cx, cy, fill, INK))
        del side
    label = "font-weight:700;letter-spacing:1px"
    out += [text(cx, cy - r - 5, "UP", 10.5, style=label), text(cx, cy + r + 13, "DOWN", 10.5, style=label),
            text(cx + r + 6, cy + 3.6, "ONWARD", 10.5, anchor="start", color=RED, style=label),
            text(cx - r - 6, cy + 3.6, "BACK", 10.5, anchor="end", style=label),
            text(266, 640, "No north here.", 13, family=HAND, style="font-weight:700"),
            text(266, 656, "Only onward!", 13, family=HAND, style="font-weight:700")]
    out.append(text(58, 692, "The Key", 14, anchor="start", style="font-variant:small-caps;font-weight:700;letter-spacing:0.6px"))
    out.append(stroke([(58, 697), (322, 697)], INK, 0.8))
    rows = [(RED, "The way onward, through each green door"), (BLUE, "The secret way"),
            (None, "A hidden blue door"), (GREEN, "A door that sends you back")]
    for i, (color, words) in enumerate(rows):
        y = 713 + i * 19
        out.append(trail((60, y - 3.5), (104, y - 3.5), 0, color) if color else door(82, y - 4, 0.95))
        out.append(text(114, y, words, 10.8, anchor="start"))
    out.append(text(58, 795, "Scale: one zebra = 40 pixels (roughly)", 9.5, anchor="start", style="font-style:italic"))
    return "".join(out)


def bestiary():
    x, y, w, h = 846, 552, 202, 248
    out = ['<rect x="%g" y="%g" width="%g" height="%g" rx="6" fill="#fbf0cf" opacity="0.55"/>' % (x, y, w, h),
           '<rect x="%g" y="%g" width="%g" height="%g" rx="6" fill="none" stroke="%s" stroke-width="1.8"/>' % (x, y, w, h, INK),
           '<rect x="%g" y="%g" width="%g" height="%g" rx="3" fill="none" stroke="%s" stroke-width="0.7"/>' % (x + 4, y + 4, w - 8, h - 8, INK),
           text(x + w / 2, y + 25, "Beware!", 21, family=HAND, color=RED, style="font-weight:700", halo=False)]
    for index, (_path, name, shape) in enumerate(BESTIARY):
        cx = x + 54 + (index % 2) * 96
        top = y + 36 + (index // 2) * 49
        height = 32 if shape < 1.5 else (27 if shape < 2.5 else 20)
        width = height * shape
        out.append('<image href="beast%d.png" x="%g" y="%g" width="%g" height="%g" preserveAspectRatio="none"/>'
                   % (index, cx - width / 2, top + (32 - height) / 2, width, height))
        out.append(text(cx, top + 43, name, 10.2, style="font-variant:small-caps;font-weight:700;letter-spacing:0.4px", halo=False))
    out.append(text(x + w / 2, y + h - 10, "...and never bump a villager.", 9.6, style="font-style:italic", halo=False))
    return "".join(out)


def page():
    parts = ['<image href="parchment.jpg" x="0" y="0" width="%d" height="%d"/>' % (PAGE_W, PAGE_H), landscape()]
    parts += [trail(*item) for item in TRAILS]
    parts += [place(key) for key in PLACES]
    parts += [cartouche(), notes(), compass_and_key(), bestiary()]
    return """<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Momo's Adventure World Map</title>
<style>
  @page { size: 11in 8.5in; margin: 0; }
  html, body { margin: 0; padding: 0; background: white; }
  svg { display: block; width: 11in; height: 8.5in; }
  .halo { paint-order: stroke; stroke: #f4e4bb; stroke-width: 3.2px; stroke-linejoin: round; stroke-opacity: 0.85; }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">
<defs><radialGradient id="aged" cx="0.5" cy="0.5" r="0.75">
  <stop offset="0.55" stop-color="#3a2413" stop-opacity="0"/><stop offset="1" stop-color="#3a2413" stop-opacity="0.38"/>
</radialGradient></defs>
%s
</svg></body></html>""" % (PAGE_W, PAGE_H, "\n".join(parts))


# ---------------------------------------------------------------- printing

def edge(*arguments):
    profile = tempfile.mkdtemp(prefix="momo-edge-")
    subprocess.run([EDGE, "--headless=new", "--disable-gpu", "--user-data-dir=" + profile] + list(arguments),
                   timeout=180, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def wait_for(path):
    for _ in range(150):
        if os.path.exists(path) and os.path.getsize(path) > 0:
            return
        time.sleep(0.1)
    raise SystemExit("Edge did not write " + path)


if __name__ == "__main__":
    build = tempfile.mkdtemp(prefix="momo-map-")
    parchment(os.path.join(build, "parchment.jpg"))
    make_pictures(build)
    html = os.path.join(build, "map.html")
    with open(html, "w", encoding="utf-8") as handle:
        handle.write(page())
    url = "file:///" + html.replace("\\", "/")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if os.path.exists(OUT):
        os.remove(OUT)
    edge("--no-pdf-header-footer", "--print-to-pdf=" + OUT, url)
    wait_for(OUT)
    print("wrote", OUT)
    if "--preview" in sys.argv:
        preview = os.path.abspath(sys.argv[sys.argv.index("--preview") + 1])
        if os.path.exists(preview):
            os.remove(preview)
        edge("--hide-scrollbars", "--window-size=1056,816", "--force-device-scale-factor=2", "--screenshot=" + preview, url)
        wait_for(preview)
        print("wrote", preview)
