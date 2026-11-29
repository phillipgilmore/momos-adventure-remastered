"""Paints the remastered level art for Momo's Adventure.

Each level is painted from the original collision map, so every platform,
slope, pit, and exit stays exactly where the game expects it. The look follows
the undersea level: a deep blue gradient with light rays, layered pastel hills,
crumpled-paper ground, and bold plants with bright veins. The plants themselves
belong to each level: the volcano is a land before time, with cycads, ferns and
horsetails, and dinosaurs on its far hills.

    python tools/paint_levels.py              paints every level into art/
    python tools/paint_levels.py level1       paints one level
    python tools/paint_levels.py --preview D  also writes half-size previews to D
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import build_volcano_dino as long_neck

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
REMASTER = os.path.dirname(HERE)
ORIGINAL = os.path.join(os.path.dirname(REMASTER), "momos_adventure")
OUT = os.path.join(REMASTER, "art")
SS = 3  # drawn shapes are painted at 3x and scaled down for smooth edges


# ---------------------------------------------------------------- basics

def hexrgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def C(value, alpha=255):
    return hexrgb(value) + (alpha,)


def rgbf(value):
    return np.array(hexrgb(value), np.float32)


def ramp(t, stops):
    """Color gradient. t is a float array in 0..1, stops is [(position, hex)]."""
    t = np.clip(t, 0, 1)
    positions = [p for p, _ in stops]
    colors = [hexrgb(c) for _, c in stops]
    out = np.empty(t.shape + (3,), np.float32)
    for channel in range(3):
        out[..., channel] = np.interp(t, positions, [c[channel] for c in colors])
    return out


def comp(rgb, color, alpha):
    """Lay color over rgb in place. color is (3,) or HxWx3, alpha is HxW."""
    a = alpha[..., None]
    rgb *= (1 - a)
    rgb += color * a


def noise(h, w, seed, cell=64, octaves=4, gain=0.5):
    """Smooth value noise in 0..1."""
    rng = np.random.default_rng(seed)
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for octave in range(octaves):
        c = max(2, int(cell / (2 ** octave)))
        gh, gw = h // c + 3, w // c + 3
        grid = rng.random((gh, gw), dtype=np.float32)
        big = Image.fromarray(grid).resize((gw * c, gh * c), Image.BICUBIC)
        total += np.asarray(big)[c:c + h, c:c + w] * amp
        norm += amp
        amp *= gain
    return np.clip(total / norm, 0, 1)


def blur(a, radius):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255


def crumple(h, w, seed, cell=36):
    """Crumpled-paper shading in -1..1, lit from the top left."""
    n = 0.6 * noise(h, w, seed, cell, 5, 0.6) + 0.4 * noise(h, w, seed + 7, cell // 2, 4, 0.6)
    gy, gx = np.gradient(n)
    shade = -(gx + gy)
    shade /= np.percentile(np.abs(shade), 99) + 1e-6
    return np.clip(shade, -1, 1)


class Tile:
    """A small transparent canvas for drawing one shape with smooth edges."""

    def __init__(self, w, h):
        self.w, self.h = int(math.ceil(w)), int(math.ceil(h))
        self.im = Image.new("RGBA", (self.w * SS, self.h * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, fill):
        self.d.polygon([(x * SS, y * SS) for x, y in pts], fill=fill)

    def circle(self, x, y, r, fill):
        self.d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=fill)

    def line(self, pts, fill, width):
        self.d.line([(x * SS, y * SS) for x, y in pts], fill=fill,
                    width=max(1, int(round(width * SS))), joint="curve")

    def done(self):
        return self.im.convert("RGBa").resize((self.w, self.h), Image.LANCZOS).convert("RGBA")


def paste(rgb, tile, left, top, alpha=1.0):
    """Composite an RGBA tile onto the float canvas, clipped to its edges."""
    t = np.asarray(tile).astype(np.float32)
    th, tw = t.shape[:2]
    H, W = rgb.shape[:2]
    x0, y0 = int(round(left)), int(round(top))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    sx1, sy1 = min(tw, W - x0), min(th, H - y0)
    if sx0 >= sx1 or sy0 >= sy1:
        return
    part = t[sy0:sy1, sx0:sx1]
    a = part[..., 3:4] / 255 * alpha
    region = rgb[y0 + sy0:y0 + sy1, x0 + sx0:x0 + sx1]
    region *= (1 - a)
    region += part[..., :3] * a


def paste_base(rgb, tile, cx, bottom, alpha=1.0):
    paste(rgb, tile, cx - tile.width / 2, bottom - tile.height, alpha)


# ---------------------------------------------------------------- plants

PAL = {
    "green":  ("#0C6B32", "#1FB04C", "#8CF5A0"),
    "lime":   ("#2E7D12", "#69CC2C", "#D6FA8C"),
    "teal":   ("#0B5F6E", "#1FA9A6", "#9AF2E6"),
    "purple": ("#3F1A82", "#7C3AD0", "#D2A2FF"),
    "gold":   ("#8A5A00", "#F0B41E", "#FFF0A0"),
    "rose":   ("#8A1E4B", "#E8508A", "#FFC0D8"),
    "haze":   ("#6F6AC8", "#8C86DC", "#B9B4F2"),
    "hazeteal": ("#5C9CC0", "#74B6D2", "#A9DCEC"),
}


def leaf_points(x, y, dx, dy, length, width, curl=(0.0, 0.0)):
    """A pointed leaf from (x, y) along (dx, dy), curling toward curl."""
    nx, ny = -dy, dx
    left, right, spine = [], [], []
    steps = 9
    for i in range(steps + 1):
        s = i / steps
        px = x + dx * length * s + curl[0] * length * 0.28 * s * s
        py = y + dy * length * s + curl[1] * length * 0.28 * s * s
        half = width * (math.sin(math.pi * s) ** 0.7) * (1 - 0.35 * s)
        left.append((px + nx * half, py + ny * half))
        right.append((px - nx * half, py - ny * half))
        spine.append((px, py))
    return left + right[::-1], spine


def frond(height, lean, palette, seed):
    """A fern or seaweed frond, like the plants in the undersea level."""
    rng = random.Random(seed)
    outline, fill, light = PAL[palette]
    pad = height * 0.6 + 8
    tile = Tile(pad * 2, height + 12)
    bx, by = pad, height + 10
    tipx, tipy = bx + lean * height * 0.38, by - height
    cx, cy = bx + lean * height * 0.04, by - height * 0.55

    def stem(t):
        x = (1 - t) ** 2 * bx + 2 * (1 - t) * t * cx + t * t * tipx
        y = (1 - t) ** 2 * by + 2 * (1 - t) * t * cy + t * t * tipy
        dx = 2 * (1 - t) * (cx - bx) + 2 * t * (tipx - cx)
        dy = 2 * (1 - t) * (cy - by) + 2 * t * (tipy - cy)
        norm = math.hypot(dx, dy) or 1
        return x, y, dx / norm, dy / norm

    count = max(6, int(height / 6.5))
    leaves = []
    for i in range(count):
        t = 0.08 + 0.88 * i / (count - 1)
        x, y, tx, ty = stem(t)
        profile = math.sin(math.pi * min(1.0, (t * 1.2) ** 0.7))
        length = height * 0.40 * max(0.28, profile) * (0.85 + 0.3 * rng.random())
        for side in (-1, 1):
            angle = math.radians(60 - 24 * t + rng.uniform(-6, 6)) * side
            ca, sa = math.cos(angle), math.sin(angle)
            leaves.append((x, y, tx * ca - ty * sa, tx * sa + ty * ca, length, (tx, ty)))

    tile.line([stem(i / 12)[:2] for i in range(13)], C(outline), 4.2)
    for x, y, dx, dy, length, curl in leaves:
        pts, _ = leaf_points(x, y, dx, dy, length, length * 0.24 + 1.4, curl)
        tile.poly(pts, C(outline))
    for x, y, dx, dy, length, curl in leaves:
        pts, spine = leaf_points(x, y, dx, dy, length * 0.94, length * 0.24 - 0.2, curl)
        tile.poly(pts, C(fill))
        tile.line(spine[1:8], C(light), 1.5)
    tile.line([stem(i / 12)[:2] for i in range(13)], C(light), 1.6)
    return tile.done()


def coral(radius, seed, fringe=("#FF9A1F", "#FFD84A"), body="#F26D8F",
          deep="#C9456E", pale="#FFB3C4"):
    """A spiky flower mound, like the pink and orange coral in the sea level."""
    rng = random.Random(seed)
    size = radius * 2.3
    tile = Tile(size, radius * 1.35 + 6)
    for scale, drop in ((1.0, 0.0), (0.76, 0.08), (0.54, 0.16)):
        r = radius * scale
        cx = size / 2 + rng.uniform(-0.1, 0.1) * radius
        cy = tile.h - 2 + drop * radius
        count = int(9 + 8 * scale)
        petals = []
        for i in range(count):
            angle = math.radians(-82 + 164 * i / (count - 1) + rng.uniform(-5, 5))
            petals.append((math.sin(angle), -math.cos(angle), r * rng.uniform(0.82, 1.08)))
        for dx, dy, length in petals:
            tile.poly(leaf_points(cx, cy, dx, dy, length, length * 0.24)[0], C(fringe[0]))
        for dx, dy, length in petals:
            tile.poly(leaf_points(cx, cy, dx, dy, length * 0.9, length * 0.2)[0], C(fringe[1]))
        for dx, dy, length in petals:
            pts, spine = leaf_points(cx, cy, dx, dy, length * 0.78, length * 0.17)
            tile.poly(pts, C(body))
            tile.line(spine[1:6], C(deep), 1.6)
            tile.line(spine[5:8], C(pale), 1.2)
    return tile.done()


def tuft(height, seed, palette="lime"):
    """A small clump of grass blades."""
    rng = random.Random(seed)
    outline, fill, light = PAL[palette]
    tile = Tile(height * 1.6 + 8, height + 6)
    cx, base = tile.w / 2, tile.h - 1
    blades = []
    for _ in range(rng.randint(4, 7)):
        angle = math.radians(rng.uniform(-38, 38))
        blades.append((cx + rng.uniform(-4, 4), math.sin(angle), -math.cos(angle),
                       height * rng.uniform(0.6, 1.0)))
    for x, dx, dy, length in blades:
        tile.poly(leaf_points(x, base, dx, dy, length, 3.4, (dx * 1.5, 0.3))[0], C(outline))
    for x, dx, dy, length in blades:
        tile.poly(leaf_points(x, base, dx, dy, length * 0.92, 2.2, (dx * 1.5, 0.3))[0],
                  C(rng.choice((fill, light))))
    return tile.done()


# ---------------------------------------------------------------- puffs

def puff_circles(x0, y0, x1, y1, rng, rise=(3, 8), hang=(5, 12)):
    """Circles that fill a box with a bumpy top and a soft underside."""
    bw, bh = x1 - x0, y1 - y0
    r_top = max(13.0, bh * 0.62)
    circles = []
    n = max(3, int(bw / (r_top * 1.05)) + 1)
    for i in range(n):
        f = i / (n - 1)
        r = r_top * rng.uniform(0.86, 1.14) * (0.84 if i in (0, n - 1) else 1.0)
        circles.append((x0 + f * bw + rng.uniform(-3, 3), y0 + r - rng.uniform(*rise), r))
    m = max(2, n - 1)
    for i in range(m):
        f = (i + 0.5) / m
        r = r_top * rng.uniform(0.7, 0.95)
        circles.append((x0 + f * bw + rng.uniform(-4, 4), y1 - r + rng.uniform(*hang), r))
    mid = (y0 + y1) / 2 + 2
    circles.append((x0 - r_top * 0.3, mid, r_top * 0.62))
    circles.append((x1 + r_top * 0.3, mid, r_top * 0.62))
    return circles


def puff_tile(circles, outline, shade, body, glint=None):
    """Draws overlapping circles as one soft shape with shading underneath."""
    pad = 6
    left = min(c[0] - c[2] for c in circles) - pad
    top = min(c[1] - c[2] for c in circles) - pad
    right = max(c[0] + c[2] for c in circles) + pad
    bottom = max(c[1] + c[2] for c in circles) + pad
    tile = Tile(right - left, bottom - top)
    local = [(x - left, y - top, r) for x, y, r in circles]
    for x, y, r in local:
        tile.circle(x, y, r + 1.8, outline)
    for x, y, r in local:
        tile.circle(x, y, r, shade)
    for x, y, r in local:
        tile.circle(x - r * 0.03, y - r * 0.11, r * 0.87, body)
    if glint:
        for x, y, r in local:
            tile.circle(x - r * 0.24, y - r * 0.32, r * 0.42, glint)
    return tile, left, top


def cloud(rgb, box, seed):
    x0, y0, x1, y1 = box[:4]
    rng = random.Random(seed)
    circles = puff_circles(x0, y0, x1, y1, rng)
    tile, left, top = puff_tile(circles, C("#8FA6EE", 150), C("#C3D1FF"), C("#FFFFFF"))
    paste(rgb, tile.done(), left, top)


def canopy(rgb, box, seed):
    """A leafy tree top. The collision line is the surface Momo stands on."""
    x0, y0, x1, y1 = box[:4]
    rng = random.Random(seed)
    thin = (y1 - y0) < 18
    bottom = y0 + 46 if thin else y1 + 14
    circles = puff_circles(x0 - 12, y0, x1 + 12, bottom, rng, rise=(2, 9), hang=(2, 10))
    tile, left, top = puff_tile(circles, C("#125F2C"), C("#1F8A3E"), C("#35B24E"), C("#62D45A"))
    for _ in range(int((x1 - x0 + 24) * (bottom - y0) / 150)):
        x, y, r = rng.choice(circles)
        angle = rng.uniform(0, math.tau)
        px = x - left + math.cos(angle) * r * rng.uniform(0, 0.7)
        py = y - top + math.sin(angle) * r * rng.uniform(0, 0.7)
        tilt = rng.uniform(-2.4, -0.7)
        color = rng.choice(("#A8F070", "#8CE868", "#38C9A0", "#C9F78A"))
        tile.poly(leaf_points(px, py, math.cos(tilt), math.sin(tilt), rng.uniform(7, 12), 2.6)[0],
                  C(color))
    paste(rgb, tile.done(), left, top)


def trunk(rgb, cx, top, bottom, width, pal, seed):
    rng = random.Random(seed)
    h = float(max(8, bottom - top))
    tile = Tile(width + 22, h)
    lean = rng.uniform(-5, 5)

    def mid(y):
        return tile.w / 2 + lean * math.sin(y / h * math.pi)

    def half(y):
        return width / 2 * (0.82 + 0.34 * (y / h) ** 2)

    ys = list(range(0, int(h) + 1, 4)) + [h]
    left = [(mid(y) - half(y), y) for y in ys]
    right = [(mid(y) + half(y), y) for y in reversed(ys)]
    tile.poly([(x - 1.8, y) for x, y in left] + [(x + 1.8, y) for x, y in right], C(pal[0]))
    tile.poly(left + right, C(pal[1]))
    tile.poly([(mid(y) + half(y) * 0.3, y) for y in ys] + right, C(pal[2]))
    tile.poly([(mid(y) - half(y) * 0.78, y) for y in ys] +
              [(mid(y) - half(y) * 0.42, y) for y in reversed(ys)], C(pal[3]))
    y = 8 + rng.uniform(0, 6)
    while y < h - 6:
        a = mid(y) - half(y) * rng.uniform(0.5, 0.82)
        b = mid(y) + half(y) * rng.uniform(0.4, 0.82)
        tile.line([(a, y), ((a + b) / 2, y + 1.6), (b, y)], C(pal[0]), 2.0)
        y += rng.uniform(9, 14)
    paste(rgb, tile.done(), cx - tile.w / 2, top)


# ---------------------------------------------------------------- land plants
#
# The fronds and corals above belong under the sea. A level on dry land has plants of its own, built from
# the pieces here. Each plant gives back its picture and its `foot`: half the width of the part that stands
# on the ground, which plant_on() uses to seat it on a slope.

def arch(base, angle, length, droop, steps=12):
    """Points along a stalk that leaves `base` at `angle` degrees from straight up and bows over as it goes."""
    a = math.radians(angle)
    return [(base[0] + math.sin(a) * length * s, base[1] - math.cos(a) * length * s + droop * length * s * s)
            for s in (i / steps for i in range(steps + 1))]


def feather(tile, spine, reach, colors, gap=5.0, slant=56):
    """A frond like a feather: a stalk with a row of thin leaflets down each side, longest in the middle."""
    outline, fill, light = colors
    steps = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(spine, spine[1:])]
    total = sum(steps)
    leaflets, at, i = [], gap * 1.4, 0
    while at < total and i < len(steps):
        if at > steps[i]:
            at -= steps[i]
            i += 1
            continue
        (ax, ay), (bx, by) = spine[i], spine[i + 1]
        tx, ty = (bx - ax) / steps[i], (by - ay) / steps[i]
        x, y = ax + tx * at, ay + ty * at
        s = (sum(steps[:i]) + at) / total
        length = reach * (0.3 + 0.7 * math.sin(math.pi * min(1.0, s * 1.12) ** 0.8))
        for side in (-1, 1):
            turn = math.radians(slant - 22 * s) * side
            ca, sa = math.cos(turn), math.sin(turn)
            leaflets.append((x, y, tx * ca - ty * sa, tx * sa + ty * ca, length, (tx, ty)))
        at += gap
    (ax, ay), (bx, by) = spine[-2], spine[-1]
    tip = math.hypot(bx - ax, by - ay) or 1
    leaflets.append((bx, by, (bx - ax) / tip, (by - ay) / tip, reach * 0.45, (0, 0)))
    tile.line(spine, C(outline), 3.4)
    for x, y, dx, dy, length, curl in leaflets:
        tile.poly(leaf_points(x, y, dx, dy, length, length * 0.19 + 1.2, curl)[0], C(outline))
    for x, y, dx, dy, length, curl in leaflets:
        tile.poly(leaf_points(x, y, dx, dy, length * 0.93, length * 0.19 - 0.1, curl)[0], C(fill))
    tile.line(spine, C(light), 1.3)


FERN = (("#0C5A2C", "#178C40", "#5FD07A"), ("#0C6B32", "#27B552", "#A8F5A0"))   # fronds at the back, and in front


def crown(tile, cx, top, reach, rng, colors=FERN, spread=80, count=5):
    """A fan of fronds from one point: the head of a cycad, or a fern on its own."""
    for row, look in enumerate(colors):
        n = count - 1 + row
        for k in sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2)):     # the outer fronds first
            angle = spread * (2 * k / (n - 1) - 1) + rng.uniform(-5, 5)
            length = reach * (0.82 + 0.12 * row) * rng.uniform(0.9, 1.06)
            feather(tile, arch((cx, top), angle, length, 0.2 + 0.4 * abs(angle) / spread), reach * 0.2, look)


def cycad(height, seed):
    """A squat scaly trunk under a fan of stiff fronds, with a cone in its heart: a palm from before there were palms."""
    rng = random.Random(seed)
    reach, stem, wide = height * 0.62, height * 0.42, height * 0.11 + 4
    tile = Tile(reach * 2.1 + 12, stem + reach + 12)
    cx, base = tile.w / 2, tile.h - 1.0
    top = base - stem

    def half(y):
        return wide * (0.8 + 0.32 * math.sin(math.pi * (0.15 + 0.8 * (y - top) / stem)))

    ys = [top + stem * i / 10 for i in range(11)]
    left = [(cx - half(y), y) for y in ys]
    right = [(cx + half(y), y) for y in reversed(ys)]
    tile.poly([(x - 1.8, y) for x, y in left] + [(x + 1.8, y) for x, y in right], C("#6E3A14"))
    tile.poly(left + right, C("#D49A4E"))
    tile.poly([(cx + half(y) * 0.25, y) for y in ys] + right, C("#B4762E"))
    tile.poly([(cx - half(y) * 0.8, y) for y in ys] + [(cx - half(y) * 0.45, y) for y in reversed(ys)], C("#F2C888"))
    y = top + 7
    while y < base - 3:      # rows of scales
        w = half(y) * 0.86
        tile.line([(cx - w + w * k / 3, y + (2.6 if k % 2 else 0)) for k in range(7)], C("#6E3A14"), 1.5)
        y += 7
    crown(tile, cx, top + 3, reach, rng)
    cone = leaf_points(cx, top + 5, rng.uniform(-0.12, 0.12), -1, height * 0.3, height * 0.075 + 1.5)
    tile.poly(cone[0], C("#8A3A0A"))
    inner, spine = leaf_points(cx, top + 4, 0, -1, height * 0.26, height * 0.075)
    tile.poly(inner, C("#F08A1E"))
    tile.line(spine[2:7], C("#FFD66A"), 1.6)
    return tile.done(), wide


def fern(reach, seed):
    """A fern with no trunk: big in the foreground, small in the grass."""
    tile = Tile(reach * 2.1 + 12, reach + 12)
    crown(tile, tile.w / 2, tile.h - 2.0, reach, random.Random(seed), count=6)
    return tile.done(), reach * 0.12


def horsetail(height, seed, colors=("#14602A", "#3FA83A", "#A6EC6E")):
    """A clump of jointed stalks with a ring of needles at every joint."""
    rng = random.Random(seed)
    outline, fill, light = colors
    count = rng.randint(3, 5)
    reach = height * 0.2 + 4
    tile = Tile(count * 12 + reach * 2 + 14, height + 12)
    base = tile.h - 1.0
    tall = rng.randrange(count)
    stalks = []
    for i in range(count):
        x = tile.w / 2 + (i - (count - 1) / 2) * rng.uniform(9, 12)
        stalks.append((x, height * (1.0 if i == tall else rng.uniform(0.5, 0.9)), rng.uniform(-0.1, 0.1)))
    for x, h, lean in sorted(stalks, key=lambda s: -s[1]):
        def at(s):
            return x + lean * h * s * s, base - h * s
        spine = [at(i / 8) for i in range(9)]
        needles, bands = [], []
        up = 9.0
        while up < h - 5:
            s = up / h
            jx, jy = at(s)
            bands.append((jx, jy))
            for side in (-1, 1):
                for turn in (28, 50, 72):
                    a = math.radians(turn)
                    length = reach * (1 - 0.72 * s) * (1.0 if turn == 50 else 0.82)
                    needles.append([(jx, jy), (jx + side * math.sin(a) * length, jy - math.cos(a) * length)])
            up += rng.uniform(8, 10.5)
        for needle in needles:
            tile.line(needle, C(outline), 3.2)
        tile.line(spine, C(outline), 5.4)
        for needle in needles:
            tile.line(needle, C(light if rng.random() < 0.3 else fill), 1.5)
        tile.line(spine, C(fill), 3.0)
        for jx, jy in bands:
            tile.line([(jx - 2.4, jy), (jx + 2.4, jy)], C(outline), 1.3)
        tx, ty = at(1.0)
        tile.poly(leaf_points(tx, ty + 2, 0, -1, 10, 4.2)[0], C("#7A4A12"))
        tile.poly(leaf_points(tx, ty + 1.5, 0, -1, 8.5, 2.8)[0], C("#E8B04E"))
    return tile.done(), count * 6.0


def fiddlehead(height, seed, colors=PAL["lime"]):
    """Young fern stalks, each still curled up at the top, over a few small fronds."""
    rng = random.Random(seed)
    outline, fill, light = colors
    tile = Tile(height * 1.5 + 30, height + 14)
    cx, base = tile.w / 2, tile.h - 1.0
    for side in (-1, 1):
        feather(tile, arch((cx + side * 3, base), side * rng.uniform(52, 70), height * rng.uniform(0.5, 0.62), 0.55),
                height * 0.13, (outline, fill, light), gap=4.2)
    count = rng.randint(2, 3)
    stalks = []
    for i in range(count):
        turn = rng.choice((-1, 1))
        stalks.append((cx + (i - (count - 1) / 2) * rng.uniform(11, 15), height * rng.uniform(0.62, 1.0),
                       turn, rng.uniform(0.05, 0.16) * -turn))
    for x, h, turn, lean in sorted(stalks, key=lambda s: -s[1]):
        curl = h * 0.17 + 2.5
        rise = h - curl * 2
        path = [(x + lean * rise * s * s, base - rise * s, 2.0 - 0.4 * s) for s in (i / 30 for i in range(31))]
        sx, sy = path[-1][:2]
        leaves = [(px, py) for px, py, _ in path[9:28:4]]
        steps = int(curl * 5)
        for i in range(1, steps + 1):       # the curl: round and round, winding in to its middle
            a = 2.7 * math.pi * i / steps
            r = curl * (1 - 0.84 * i / steps)
            path.append((sx + turn * curl - turn * math.cos(a) * r, sy - math.sin(a) * r, 1.6 + 0.9 * i / steps))
        for k, (px, py) in enumerate(leaves):
            way = -turn if k % 2 else turn
            tile.poly(leaf_points(px, py, way * 0.85, -0.5, 8.5, 3.4)[0], C(outline))
        for px, py, r in path:
            tile.circle(px, py, r + 1.3, C(outline))
        for k, (px, py) in enumerate(leaves):
            way = -turn if k % 2 else turn
            tile.poly(leaf_points(px, py, way * 0.85, -0.5, 7.4, 2.2)[0], C(light))
        for px, py, r in path:
            tile.circle(px, py, r, C(fill))
        for px, py, r in path[:31:2]:
            tile.circle(px - 0.6, py, r * 0.4, C(light))
    return tile.done(), count * 7.0


def agave(radius, seed, flower=False):
    """A rosette of thick pointed leaves that grows on bare rock. In flower it sends up a tall red-hot poker."""
    rng = random.Random(seed)
    stalk = radius * rng.uniform(2.0, 2.5) if flower else 0
    tile = Tile(radius * 2.2 + 12, max(radius * 1.1, stalk + 22) + 6)
    cx, base = tile.w / 2, tile.h - 1.0
    for outline, fill, light, size, n in (("#0E5A52", "#1F8E80", "#55C8B2", 0.82, 6), ("#0E5A52", "#2FB09A", "#B4F5E2", 1.0, 7)):
        for k in sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2)):
            angle = math.radians(78 * (2 * k / (n - 1) - 1) + rng.uniform(-5, 5))
            length = radius * size * (0.7 + 0.3 * math.cos(angle)) * rng.uniform(0.92, 1.08)
            dx, dy = math.sin(angle), -math.cos(angle)
            curl = (dx * 0.9, 0.55)
            tile.poly(leaf_points(cx + dx * 3, base, dx, dy, length, length * 0.15 + 2.6, curl)[0], C(outline))
            pts, spine = leaf_points(cx + dx * 3, base, dx, dy, length * 0.94, length * 0.15 + 1.1, curl)
            tile.poly(pts, C(fill))
            tile.line(spine[1:8], C(light), 1.4)
    if flower:
        lean = rng.uniform(-0.12, 0.12) * stalk
        stem = [(cx + lean * s * s, base - radius * 0.3 - (stalk - radius * 0.3) * s) for s in (i / 6 for i in range(7))]
        tile.line(stem, C("#0E5A52"), 4.6)
        tile.line(stem, C("#6FCB6A"), 2.2)
        tx, ty = stem[-1]
        petals = []
        for row in range(7):       # the poker: rings of small petals, red at the top and yellow at the bottom
            wide = 2.0 + 5.0 * math.sin(math.pi * (row + 0.8) / 8.2)
            for k in (-1, 0, 1):
                petals.append((tx + k * wide, ty - 12 + row * 4.4, k * 0.45, row))
        for px, py, dx, row in petals:
            tile.poly(leaf_points(px, py, dx, 1, 8.6, 3.6)[0], C("#A3260E"))
        for px, py, dx, row in petals:
            tile.poly(leaf_points(px, py + 0.6, dx, 1, 6.8, 2.2)[0],
                      C(("#F0401E", "#F0401E", "#FF6A1E", "#FF8A1E", "#FFA928", "#FFC83C", "#FFE45C")[row]))
    return tile.done(), radius * 0.3


SCRUB = {   # outline, shade, body, light, flowers
    "sage": ("#2A6A34", "#4E9A46", "#7CC25A", "#B4E480", "#FFF2A0"),
    "gold": ("#96600C", "#D8981E", "#F6C440", "#FFE890", "#FFFFFF"),
    "lilac": ("#5236A0", "#7E5CCC", "#A486E6", "#D4C2FA", "#FFE45C"),
}


def scrub(size, seed, look):
    """A low round bush, like the yellow, green and purple ones the family dotted over the volcano."""
    rng = random.Random(seed)
    outline, shade, body, light, flowers = SCRUB[look]
    n = rng.randint(3, 4)
    circles = []
    for i in range(n):
        f = i / (n - 1) * 2 - 1
        r = size * (0.62 - 0.2 * abs(f)) * rng.uniform(0.9, 1.1)
        circles.append((f * size * 0.72, -r * 0.62 - size * 0.14 * (1 - abs(f)), r))
    tile, left, top = puff_tile(circles, C(outline), C(shade), C(body), C(light))
    for _ in range(int(size * 0.5)):
        x, y, r = rng.choice(circles)
        a, d = rng.uniform(0, math.tau), r * rng.uniform(0, 0.72)
        px, py = x - left + math.cos(a) * d, y - top + math.sin(a) * d
        if rng.random() < 0.45:
            tile.circle(px, py, 2.3, C(outline))
            tile.circle(px, py, 1.5, C(flowers))
        else:
            tilt = rng.uniform(-2.4, -0.7)
            tile.poly(leaf_points(px, py, math.cos(tilt), math.sin(tilt), rng.uniform(5, 8), 1.9)[0], C(light))
    image = tile.done()
    return image.crop((0, 0, image.width, int(round(-top)) + 3)), size * 0.9


def boulder(size, seed):
    """A lump of dark volcanic rock, lit from the top left."""
    rng = random.Random(seed)
    tile = Tile(size * 2.4 + 8, size * 1.5 + 8)
    cx, cy = tile.w / 2, tile.h - size * 0.5
    ring = []
    for i in range(9):
        a = math.tau * i / 9 + rng.uniform(-0.2, 0.2)
        ring.append((math.cos(a) * size * 1.1 * rng.uniform(0.84, 1.08), math.sin(a) * size * 0.72 * rng.uniform(0.84, 1.08)))
    shape = [tuple(p) for p in long_neck.smooth(ring, 2.0, closed=True)]
    tile.line([(cx + x, cy + y) for x, y in shape + shape[:1]], C("#4A1A2C"), 3.4)
    tile.poly([(cx + x, cy + y) for x, y in shape], C("#7E3A4A"))
    tile.poly([(cx + x * 0.74 - size * 0.16, cy + y * 0.66 - size * 0.16) for x, y in shape], C("#A65A5C"))
    tile.poly([(cx + x * 0.36 - size * 0.4, cy + y * 0.26 - size * 0.36) for x, y in shape], C("#D08E7E"))
    crack = [(cx + size * 0.25, cy - size * 0.5), (cx + size * 0.38, cy - size * 0.18), (cx + size * 0.3, cy + size * 0.1)]
    tile.line(crack, C("#4A1A2C"), 1.5)
    image = tile.done()
    return image.crop((0, 0, image.width, int(cy + size * 0.2))), size * 0.9


def plant_on(rgb, plant, x, surf, sink=4, alpha=1.0):
    """Stand a plant on the ground at x. Its foot is cut to the line of the ground, so it sits right on a slope."""
    tile, foot = plant
    H, W = rgb.shape[:2]
    a, b = max(0, int(x - foot)), min(W, int(x + foot) + 1)
    bottom = int(surf[a:b].max()) + sink
    left = int(round(x - tile.width / 2))
    image = np.asarray(tile).copy()
    for col in range(max(0, left), min(W, left + tile.width)):
        cut = int(surf[col]) + sink - (bottom - tile.height)     # the first row of the picture that is under the ground here
        if cut < tile.height:
            image[max(0, cut):, col - left, 3] = 0
    paste(rgb, Image.fromarray(image), left, bottom - tile.height, alpha)


# ---------------------------------------------------------------- far off, on the hills

def hill_tree(height, seed, colors):
    """A tree a long way off, cut from flat paper: a palm, or a pine with its branches in tiers."""
    rng = random.Random(seed)
    dark, fill, light = colors
    tile = Tile(height * 1.3 + 10, height + 8)
    cx, base = tile.w / 2, tile.h - 1.0
    if rng.random() < 0.55:
        lean = rng.uniform(-0.2, 0.2) * height
        stem = [(cx + lean * s * s, base - height * 0.78 * s) for s in (i / 6 for i in range(7))]
        tile.line(stem, C(dark), max(2.0, height * 0.075))
        tx, ty = stem[-1]
        for k in (0, 6, 1, 5, 2, 4, 3):
            angle = math.radians(-99 + 33 * k + rng.uniform(-6, 6))
            dx, dy = math.sin(angle), -math.cos(angle)
            pts, _ = leaf_points(tx, ty, dx, dy, height * 0.5, height * 0.085, (dx * 0.5, 1.5))
            tile.poly(pts, C(dark if k in (0, 6, 2, 4) else fill))
        tile.circle(tx, ty, height * 0.06, C(fill))
    else:
        tile.line([(cx, base), (cx, base - height * 0.5)], C(dark), max(2.0, height * 0.08))
        for i in range(3):
            wide, foot, tall = height * (0.33 - 0.07 * i), base - height * (0.2 + 0.23 * i), height * 0.36
            tile.poly([(cx - wide, foot), (cx, foot - tall), (cx + wide, foot)], C(fill))
            tile.poly([(cx + wide * 0.15, foot), (cx, foot - tall), (cx + wide, foot)], C(dark))
    return tile.done(), 3


def shade(color, by):
    """A colour made darker (by < 1) or lighter (by > 1)."""
    return "#%02X%02X%02X" % tuple(int(min(255, v * by)) for v in hexrgb(color))


def far_long_neck(scale, flip, colors, bend=0):
    """One of the long-necks that graze on the far hills: the shape of the one at the end of the level, small."""
    dark, fill = colors
    x0, y0, x1, y1 = 4783, 250, 5353, 494       # a box round it with its feet under the middle
    tile = Tile((x1 - x0) * scale + 2, (y1 - y0) * scale + 2)

    def place(part):
        return [(((x1 - x) if flip else (x - x0)) * scale + 1, (y - y0) * scale + 1) for x, y in part]

    for spec in long_neck.FAR_LEGS:
        tile.poly(place(long_neck.leg(*spec)), C(dark))
    for part in long_neck.body_parts(bend) + [long_neck.leg(*spec) for spec in long_neck.NEAR_LEGS]:
        tile.poly(place(part), C(fill))
    return tile.done(), 60 * scale


STEGO_BODY = [(4, 72), (14, 62), (30, 56), (52, 44), (78, 30), (108, 22), (140, 26), (166, 40), (186, 54), (204, 62),
              (224, 62), (204, 71), (184, 73), (166, 78), (150, 86), (110, 92), (72, 88), (50, 82), (34, 79), (18, 81), (6, 79)]
STEGO_LEGS = [[(54, 78), (76, 80), (73, 106), (78, 113), (55, 113), (58, 104)],
              [(134, 72), (164, 72), (159, 100), (164, 113), (138, 113), (142, 100)]]
STEGO_PLATES = [(44, 9), (62, 14), (83, 19), (106, 22), (129, 22), (150, 18), (170, 13), (188, 8)]


def far_stego(scale, flip, colors):
    """A plated dinosaur for the far hills."""
    dark, fill = colors
    wide, tall = 230, 116
    tile = Tile(wide * scale + 2, tall * scale + 2)

    def place(part, dx=0):
        return [(((wide - x - dx) if flip else (x + dx)) * scale + 1, y * scale + 1) for x, y in part]

    back = STEGO_BODY[2:10]
    for x, tallness in STEGO_PLATES:
        y = np.interp(x, [p[0] for p in back], [p[1] for p in back])
        tile.poly(place([(x - 8, y + 5), (x - 6, y - tallness * 0.5), (x, y - tallness), (x + 6, y - tallness * 0.5), (x + 8, y + 5)]),
                  C(dark))
    for spike in ([(208, 64), (203, 46), (214, 62)], [(216, 64), (217, 47), (222, 62)]):
        tile.poly(place(spike), C(dark))
    for leg in STEGO_LEGS:
        tile.poly(place(leg, 13), C(dark))
    tile.poly(place([tuple(p) for p in long_neck.smooth(STEGO_BODY, 2.0, closed=True)]), C(fill))
    for leg in STEGO_LEGS:
        tile.poly(place(leg), C(fill))
    return tile.done(), 60 * scale


def paint_herds(rgb, ridge, front, layer, index, rng):
    """Dinosaurs on the two farthest ridges, wherever the ground in front leaves room to see them."""
    if index > 1:
        return
    W = len(ridge)
    size = (0.3, 0.42)[index]                      # how big a long-neck is on this ridge
    colors = (shade(layer["colors"][2], 0.9), shade(layer["colors"][0], 0.93))
    last = -10 ** 6
    for x in range(260 + 330 * index, W - 1000, 60):
        if x - last < 760:
            continue
        span = slice(x - 70, x + 130)
        room = (front[span] - ridge[span]).min()   # how much shows above the ground Momo walks on
        if room < 150 * size or ridge[span].max() - ridge[span].min() > 46:
            continue
        last = x
        herd = rng.choice(("pair", "pair", "one", "stego", "stego", "family"))
        flip = rng.random() < 0.5
        if herd == "stego":
            plant_on(rgb, far_stego(size * 1.25, flip, colors), x, ridge, 3)
            continue
        sizes = {"one": (1.0,), "pair": (1.0, 0.55), "family": (1.0, 0.5, 0.85)}[herd]
        at = x - 30
        for k, part in enumerate(sizes):
            scale = size * part * rng.uniform(0.94, 1.06)
            plant_on(rgb, far_long_neck(scale, flip if k < 2 else not flip, colors, rng.choice((-4, 0, 4, 9))),
                     at, ridge, 3)
            at += rng.uniform(170, 210) * scale + 40 * size


# ---------------------------------------------------------------- collision

def asset_file(path):
    """Remaster maps/art live next to this repo; everything else is the original game."""
    if path.startswith("maps/") or path.startswith("art/"):
        return os.path.join(REMASTER, path.replace("/", os.sep))
    return os.path.join(ORIGINAL, path)


def read_collision(cfg):
    image = Image.fromarray(cfg["ground"]()) if "ground" in cfg else Image.open(asset_file(cfg["collision"]))
    col = np.asarray(image.convert("RGB")).astype(np.int16)
    r, g, b = col[..., 0], col[..., 1], col[..., 2]
    solid = (r < 40) & (g < 40) & (b < 40)
    pit = (r - g >= 40) & (g < 80) & (b < 80)  # includes the soft dark-red edge where red meets black
    leave = (g > 180) & (r < 80) & (b < 80)
    solid[:cfg.get("ceiling", 0)] = False
    # The hand-drawn maps have hairline gaps under some surfaces. Close them
    # so a ledge is not mistaken for something floating above the ground.
    above, below = np.zeros_like(solid), np.zeros_like(solid)
    for k in range(1, 4):
        above[k:] |= solid[:-k]
        below[:-k] |= solid[k:]
    solid |= above & below
    return solid, pit, leave


def split_ground(solid, pit, cfg):
    """Ground is whatever reaches the bottom row. Everything else floats."""
    base = cfg["base_y"]
    wall = cfg.get("left_wall", 0)
    rooted = solid[base - 8:base + 1].any(axis=0)  # the ground stops a few pixels short of the pit row
    # A pit line drawn across a ledge (and its soft dark-red edge) must not cut the ledge loose.
    filled = solid | pit
    filled[base - 8:base + 1] |= rooted[None, :]
    column = filled[:base + 1][::-1]
    ground = np.zeros_like(solid)
    ground[:base + 1] = np.cumprod(column, axis=0)[::-1].astype(bool) & rooted[None, :]
    if wall:
        ground[:, :wall] = ground[:, wall:wall + 1]
    ground[base + 1:] = ground[base:base + 1]
    floating = solid & ~ground
    if wall:
        floating[:, :wall] = False
    return ground, floating


def components(mask, minimum=60):
    """Bounding boxes (x0, y0, x1, y1, area) of connected blobs."""
    H, W = mask.shape
    parent = {}

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    runs, previous, last_y, next_id = [], [], -2, 0
    for y in np.flatnonzero(mask.any(axis=1)):
        edges = np.diff(np.concatenate(([0], mask[y].astype(np.int8), [0])))
        current = []
        for s, e in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
            parent[next_id] = next_id
            current.append((s, e, next_id))
            runs.append((y, s, e, next_id))
            next_id += 1
        if y == last_y + 1:
            for s, e, rid in current:
                for ps, pe, pid in previous:
                    if ps < e and s < pe:
                        ra, rb = find(rid), find(pid)
                        if ra != rb:
                            parent[rb] = ra
        previous, last_y = current, y
    boxes = {}
    for y, s, e, rid in runs:
        box = boxes.setdefault(find(rid), [W, H, 0, 0, 0])
        box[0], box[1] = min(box[0], s), min(box[1], y)
        box[2], box[3] = max(box[2], e), max(box[3], y + 1)
        box[4] += e - s
    return sorted(tuple(int(v) for v in b) for b in boxes.values() if b[4] >= minimum)


def looks_like_cloud(original, box):
    x0, y0, x1, y1 = box[:4]
    region = original[max(0, y0 - 6):y1 + 6, max(0, x0 - 6):x1 + 6]
    return (region.min(axis=2) > 185).mean() > 0.3


# ---------------------------------------------------------------- layers

def paint_sky(W, H, cfg, X, Y):
    rgb = ramp((Y / (H - 1)) * np.ones((1, W), np.float32), cfg["sky"])
    rng = np.random.default_rng(cfg["seed"] + 50)
    white = np.array((255, 255, 255), np.float32)
    for sx, sy, strength, length in cfg["lights"]:
        dx, dy = X - sx, Y - sy
        dist = np.sqrt(dx * dx + dy * dy)
        angle = np.arctan2(dy, dx)
        rays = np.zeros((H, W), np.float32)
        for _ in range(16):
            theta = rng.uniform(0.15, math.pi - 0.15)
            spread = rng.uniform(0.015, 0.07)
            rays += rng.uniform(0.3, 1.0) * np.exp(-((angle - theta) / spread) ** 2)
        rays = np.clip(rays, 0, 1.2) / 1.2
        fall = np.exp(-dist / length) * np.clip((dist - 20) / 80, 0, 1)
        comp(rgb, white, np.clip(rays * fall * strength, 0, 0.85))
    if cfg.get("sun"):
        sx, sy, r = cfg["sun"]
        dist = np.sqrt((X - sx) ** 2 + (Y - sy) ** 2)
        comp(rgb, np.array((255, 244, 170), np.float32), np.exp(-(dist / (r * 3.0)) ** 2) * 0.8)
        disc = ramp(dist / r, [(0, "#FFFBD0"), (0.6, "#FFE45C"), (1, "#FFC928")])
        comp(rgb, disc, np.clip(r - dist + 0.5, 0, 1))
    return rgb


def jag(W, rng, base, amp, seg=(60, 170)):
    """A ridge line made of straight segments, like cut paper."""
    pts = [-80.0]
    while pts[-1] < W + 80:
        pts.append(pts[-1] + rng.uniform(*seg))
    pts = np.array(pts)
    vals = base - amp * rng.random(len(pts))
    vals -= amp * 0.6 * np.sin(pts / rng.uniform(380, 620) + rng.uniform(0, 6.28))
    return np.interp(np.arange(W), pts, vals).astype(np.float32)


def paint_hills(rgb, W, H, cfg, Y, front):
    rng = np.random.default_rng(cfg["seed"] + 60)
    prng = random.Random(cfg["seed"] + 61)
    for index, layer in enumerate(cfg["hills"]):
        ridge = jag(W, rng, layer["y"], layer["amp"])
        for k, color in enumerate(layer["colors"]):
            line = ridge
            if k:
                line = np.maximum(jag(W, rng, layer["y"] + 38 * k, layer["amp"] * 0.7), ridge + 12 * k)
            comp(rgb, rgbf(color), np.clip(Y - line[None, :] + 0.5, 0, 1) * layer.get("alpha", 1.0))
        if "hill_life" in cfg:
            cfg["hill_life"](rgb, ridge, front, layer, index, prng)
        x = prng.uniform(20, 120)
        while x < W - 20:
            palette = prng.choice(layer.get("plants", ("haze", "hazeteal")))
            height = prng.uniform(16, 34) * (0.8 + 0.25 * index)
            if "hill_plant" in cfg:
                # Mostly in the hill's own colour, a little darker, with a blue-green one here and there.
                own = (shade(layer["colors"][2], 0.8), shade(layer["colors"][0], 0.9), layer["colors"][1])
                plant_on(rgb, cfg["hill_plant"](height * 1.5, prng.randrange(10 ** 6), PAL[palette] if palette == "hazeteal" else own),
                         x, ridge, 3, 0.85)
            else:
                tile = frond(height, prng.uniform(-0.5, 0.5), palette, prng.randrange(10 ** 6))
                paste_base(rgb, tile, x, ridge[int(x)] + 6, 0.75)
            x += prng.uniform(90, 260)


def paint_terrain(rgb, ground, cfg, X, Y):
    H, W = ground.shape
    seed = cfg["seed"]
    xs = np.arange(W, dtype=np.float32)
    has_ground = ground.any(axis=0)
    surf = np.where(has_ground, ground.argmax(axis=0), H).astype(np.float32)
    depth = Y - surf[None, :] + 1

    tex = crumple(H, W, seed + 1)
    patch = noise(H, W, seed + 2, cell=110, octaves=2)
    poster = blur(np.digitize(patch, [0.42, 0.55, 0.68]) / 3.0, 1.3) * 2 - 1
    # Shade by depth below a smoothed surface so cliffs do not leave vertical seams.
    kernel = np.ones(61, np.float32) / 61
    smooth = np.minimum(surf, cfg["base_y"])
    for _ in range(2):
        smooth = np.convolve(np.pad(smooth, 30, mode="edge"), kernel, mode="valid")
    t = np.clip((Y - smooth[None, :] + 1) / cfg.get("soil_depth", 260), 0, 1)
    rockw = cfg["rock_weight"](X, Y, W, H)
    base = ramp(t, cfg["soil"]) * (1 - rockw[..., None]) + ramp(t, cfg["rock"]) * rockw[..., None]
    base *= (1 + 0.07 * poster + 0.13 * tex)[..., None]

    soft = blur(ground.astype(np.float32), 5)
    base *= (1 - 0.22 * np.clip((0.9 - soft) / 0.4, 0, 1))[..., None]

    grassw = cfg["grass_cols"](xs)
    gsurf = np.maximum(surf, cfg["grass_floor"](xs))
    bare = (1 - grassw * (gsurf <= surf + 0.5))[None, :]
    n1 = noise(1, W, seed + 3, cell=30, octaves=3)[0]
    crust = 7 + 6 * n1
    crust_a = np.clip(crust[None, :] - depth + 0.5, 0, 1) * rockw * bare
    comp(base, rgbf(cfg.get("crust", "#A3350F")), crust_a * 0.92)
    glint = np.clip(2.5 - depth, 0, 1) * rockw * bare
    comp(base, rgbf(cfg.get("crust_light", "#E0683C")), glint * 0.7)

    gdepth = Y - gsurf[None, :] + 1
    n2 = noise(1, W, seed + 4, cell=42, octaves=3)[0]
    # Where the grass ends it tapers to nothing instead of fading out.
    band = (17 + 9 * np.abs(np.sin(xs / 15.0 + 6 * n2)) + 7 * n2) * grassw
    grass_a = np.clip(band[None, :] - gdepth + 0.5, 0, 1) * np.clip(gdepth + 1, 0, 1)
    lip = np.clip(1 - (gdepth - band[None, :]) / 9, 0, 1) * (gdepth > band[None, :]) * np.clip(grassw * 4, 0, 1)[None, :]
    base *= (1 - 0.3 * lip)[..., None]
    grass = ramp(gdepth / np.maximum(band[None, :], 1),
                 [(0, "#C8F76E"), (0.2, "#7BE052"), (0.65, "#3FC04A"), (1, "#229446")])
    streak = noise(1, W, seed + 5, cell=4, octaves=2)[0]
    grass *= (0.93 + 0.14 * streak)[None, :, None]
    comp(base, grass, grass_a)

    edge = np.clip((blur(ground.astype(np.float32), 0.8) - 0.5) * 2.4 + 0.5, 0, 1)
    comp(rgb, base, edge)
    return surf


LAND_PLANTS = {
    "cycad": lambda rng: cycad(rng.uniform(58, 96), rng.randrange(10 ** 6)),
    "fern": lambda rng: fern(rng.uniform(24, 40), rng.randrange(10 ** 6)),
    "fiddlehead": lambda rng: fiddlehead(rng.uniform(28, 52), rng.randrange(10 ** 6)),
    "horsetail": lambda rng: horsetail(rng.uniform(32, 66), rng.randrange(10 ** 6)),
    "agave": lambda rng: agave(rng.uniform(18, 30), rng.randrange(10 ** 6)),
    "poker": lambda rng: agave(rng.uniform(18, 27), rng.randrange(10 ** 6), True),
    "sage": lambda rng: scrub(rng.uniform(13, 24), rng.randrange(10 ** 6), "sage"),
    "gold": lambda rng: scrub(rng.uniform(12, 21), rng.randrange(10 ** 6), "gold"),
    "lilac": lambda rng: scrub(rng.uniform(12, 21), rng.randrange(10 ** 6), "lilac"),
    "boulder": lambda rng: boulder(rng.uniform(9, 22), rng.randrange(10 ** 6)),
}


def paint_plants(rgb, surf, cfg, W, H):
    rng = random.Random(cfg["seed"] + 90)
    x = 14.0
    while True:
        x += rng.uniform(*cfg.get("plant_gap", (24, 64)))
        xi = int(x)
        if xi >= W - 12:
            break
        if any(a <= xi <= b for a, b in cfg.get("no_plants", ())):
            continue
        near = surf[max(0, xi - 14):xi + 15]
        if near.max() >= H or near.max() - near.min() > 26:
            continue
        weights = cfg["plant_mix"](xi)
        kind = rng.choices(list(weights), list(weights.values()))[0]
        base = surf[xi] + 5
        if kind in LAND_PLANTS:
            plant_on(rgb, LAND_PLANTS[kind](rng), xi, surf)
        elif kind == "tuft":
            paste_base(rgb, tuft(rng.uniform(11, 21), rng.randrange(10 ** 6)), xi, base)
        elif kind == "coral":
            paste_base(rgb, coral(rng.uniform(15, 26), rng.randrange(10 ** 6)), xi, base + 2)
        elif kind == "bloom":
            tile = coral(rng.uniform(13, 22), rng.randrange(10 ** 6), ("#A04BF0", "#D2A2FF"),
                         "#FFE14A", "#F0A01E", "#FFF6B8")
            paste_base(rgb, tile, xi, base + 2)
        else:
            # Plants grow in little clumps of different heights, not in a row.
            height = rng.choice((1, 1, 1.6)) * rng.uniform(30, 62)
            paste_base(rgb, frond(height, rng.uniform(-0.7, 0.7), kind, rng.randrange(10 ** 6)), xi, base)
            if rng.random() < 0.45:
                side = xi + rng.choice((-1, 1)) * rng.uniform(12, 20)
                if 0 < side < W and surf[int(side)] < H:
                    partner = rng.choice(list(PAL)[:4])
                    paste_base(rgb, frond(height * rng.uniform(0.45, 0.7), rng.uniform(-0.9, 0.9), partner,
                                          rng.randrange(10 ** 6)), side, surf[int(side)] + 5)
    for fx, radius in cfg.get("foreground", ()):
        paste_base(rgb, cfg["foreground_plant"](radius, fx)[0] if "foreground_plant" in cfg else coral(radius, fx), fx, H + 6)


def paint_lava(rgb, mask, cfg, X, Y):
    """Glowing, swirling lava wherever mask is set, with warm light around it."""
    H, W = mask.shape
    flow = noise(H, W, cfg["seed"] + 20, cell=40, octaves=3)
    bands = 0.5 + 0.5 * np.sin(flow * 24 + Y * 0.045)
    lava = ramp(bands, [(0, "#E7360A"), (0.45, "#FF7A0F"), (0.8, "#FFC21F"), (1, "#FFF2A6")])
    above = np.roll(mask, 1, axis=0)
    above[0] = False
    skin = blur((mask & ~above).astype(np.float32), 2.2) * 3
    comp(lava, rgbf("#FFF6B0"), np.clip(skin, 0, 0.9))
    soft = blur(mask.astype(np.float32), 0.8)
    glow = blur(mask.astype(np.float32), 26)
    rgb += np.array((120, 46, 0), np.float32) * (np.clip(glow * 1.6, 0, 1) * (1 - soft))[..., None]
    comp(rgb, lava, np.clip((soft - 0.5) * 2.4 + 0.5, 0, 1))


# ---------------------------------------------------------------- levels

def level1_extras(rgb, ctx):
    """Snow on the mountain and the rainbow paint curtain at the exit."""
    X, Y, ground, surf = ctx["X"], ctx["Y"], ctx["ground"], ctx["surf"]
    H, W = ground.shape
    xs = np.arange(W)
    peak_x = 350 + int(np.argmin(surf[350:610]))
    peak_y = surf[peak_x]
    wave = 9 * np.sin(xs / 9.0) + 6 * np.sin(xs / 4.3 + 1.0)
    line = peak_y + 50 + wave - 0.10 * np.abs(xs - peak_x)
    in_mountain = (xs > 345) & (xs < 612)
    cap = ground & (Y < line[None, :]) & in_mountain[None, :]
    depth = Y - surf[None, :] + 1
    snow = ramp(depth / 60, [(0, "#FFFFFF"), (0.6, "#EEF3FF"), (1, "#C9D6FF")])
    comp(rgb, snow, np.clip((blur(cap.astype(np.float32), 0.9) - 0.5) * 2.4 + 0.5, 0, 1))

    rng = random.Random(5)
    for fx, palette, height in ((366, "green", 46), (408, "teal", 34), (452, "lime", 40),
                                (505, "purple", 36), (548, "green", 44), (590, "teal", 38)):
        paste_base(rgb, frond(height, rng.uniform(-0.6, 0.6), palette, fx), fx, 558)
        paste_base(rgb, tuft(16, fx + 1), fx + 22, 557)
    colors = ("#FF3DBE", "#FFD21F", "#FF7A1F", "#7BE83A", "#35C9F5", "#A04BF0", "#FF4B4B")
    x0 = 978
    tile = Tile(W - x0, 500)
    drops = []
    for _ in range(900):
        px, py = rng.uniform(0, W - x0), rng.uniform(0, 498)
        f = px / (W - x0)
        if rng.random() > f ** 1.6:
            continue
        drops.append((px, py, rng.uniform(2.5, 5) + 12 * f * rng.random(), rng.choice(colors)))
    drops.sort(key=lambda d: d[2])
    for px, py, r, color in drops:
        tile.circle(px, py, r, C(color))
        if r > 7:
            tile.circle(px - r * 0.3, py - r * 0.32, r * 0.28, C("#FFFFFF", 200))
    paste(rgb, tile.done(), x0, 0)


def level2_extras(rgb, ctx):
    """Lava in the pits and the crater, and the shadow of the long-neck at the end of the level."""
    X, Y, ground, surf, pit = ctx["X"], ctx["Y"], ctx["ground"], ctx["surf"], ctx["pit"]
    H, W = ground.shape
    lava = np.zeros_like(ground)
    gaps = surf >= H
    gaps[:20] = False
    edges = np.diff(np.concatenate(([0], gaps.astype(np.int8), [0])))
    for a, b in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
        rows = np.flatnonzero(pit[300:, a:b].any(axis=1))
        top = 300 + int(rows[0]) if len(rows) else 649
        lava[top:, max(0, a - 3):b + 3] = True
    lava &= ~ground

    crater = pit & (Y < 400)
    lava |= crater
    cols = np.flatnonzero(crater.any(axis=0))
    if len(cols):
        rng = random.Random(8)
        left, right = int(cols[0]), int(cols[-1])
        for start, step in ((left - 2, -1), (right + 2, 1), (left - 26, -1), (right + 30, 1)):
            reach = rng.randint(70, 150)
            for i in range(reach):
                x = start + step * i
                if not 0 <= x < W or surf[x] >= H:
                    break
                thick = 7 * (1 - i / reach) + 2 + 2 * math.sin(i / 6.0)
                lava[int(surf[x]) + 1:int(surf[x] + 1 + thick), x] = True
    paint_lava(rgb, lava, ctx["cfg"], X, Y)

    if len(cols):
        cx, top = (left + right) / 2, int(np.flatnonzero(crater.any(axis=1))[0])
        tile = Tile(180, 120)
        for _ in range(26):
            angle = math.radians(rng.uniform(-48, 48))
            dist = rng.uniform(8, 100)
            r = rng.uniform(2.5, 9) * (1 - dist / 150)
            px, py = 90 + math.sin(angle) * dist, 118 - math.cos(angle) * dist
            tile.circle(px, py, r + 1.5, C("#E7360A"))
            tile.circle(px, py, r, C("#FF8A14"))
            tile.circle(px - r * 0.2, py - r * 0.2, r * 0.5, C("#FFE45C"))
        paste(rgb, tile.done(), cx - 90, top - 116)

    # The game draws the long-neck itself (see build_volcano_dino.py). Only the soft shadow on the grass
    # under it is painted here, so that it stands on the ground.
    shade = np.exp(-((X - 5068) / 105.0) ** 4 - ((Y - long_neck.GROUND - 6) / 6.0) ** 2)
    comp(rgb, rgbf("#1E5A34"), shade * 0.4)


def flat(value):
    return lambda xs: np.full(xs.shape, value, np.float32)


def ranges(spans, feather=40):
    """1 inside the given x spans, fading to 0 over `feather` pixels."""
    def weight(xs):
        out = np.zeros(xs.shape, np.float32)
        for a, b in spans:
            out = np.maximum(out, np.clip(np.minimum(xs - a, b - xs) / feather + 0.5, 0, 1))
        return out
    return weight


def l1_rock(X, Y, W, H):
    inside = (X > 342) & (X < 614)
    return (np.clip((553 - Y) / 10, 0, 1) * inside).astype(np.float32)


def l1_grass_floor(xs):
    return np.where((xs > 342) & (xs < 614), 551, 0).astype(np.float32)


def l1_plants(x):
    return {"tuft": 6, "green": 3, "teal": 2, "purple": 1.5, "coral": 2, "lime": 2}


L2_GRASS = ((0, 1130), (3640, 4390), (4700, 5400))


def l2_plants(x):
    """The volcano is a land before time: cycads, ferns and horsetails in the grass, and on the bare rock
    whatever can stand the heat, with the family's yellow, green and purple bushes."""
    if any(a < x < b for a, b in L2_GRASS):
        return {"tuft": 5, "cycad": 2.4, "fiddlehead": 2.4, "horsetail": 2, "fern": 1.6, "sage": 1}
    return {"agave": 2.4, "poker": 1.8, "gold": 2, "lilac": 1.6, "sage": 1.2, "boulder": 2.2}


LEVELS = {
    "level1": dict(
        collision="block_map2_1080_675.png", original="color_map2_1080_675.png", seed=11,
        base_y=674,
        sky=[(0, "#1F5FEA"), (0.5, "#4FA0FF"), (1, "#C4EEFF")],
        lights=[(685, 74, 0.6, 640)], sun=(685, 74, 44),
        hills=[
            dict(y=440, amp=70, colors=["#8F92EE", "#A3A5F6", "#8286E2"], alpha=0.95),
            dict(y=490, amp=52, colors=["#B7A4EC", "#C8B8F6", "#A691DF"], alpha=0.97),
            dict(y=536, amp=34, colors=["#7FD9A8", "#9BE6BC", "#63C792"], plants=("teal", "green")),
        ],
        soil=[(0, "#EDD0A0"), (0.4, "#DDB680"), (1, "#C1935F")], soil_depth=150,
        rock=[(0, "#C4502A"), (0.25, "#E58A60"), (1, "#CC6E48")],
        rock_weight=l1_rock, grass_cols=flat(1.0), grass_floor=l1_grass_floor,
        trunk=("#8A3F16", "#E88A3C", "#C96A28", "#F6B066"), trunk_width=40, trunk_spacing=220,
        plant_mix=l1_plants, plant_gap=(20, 96), no_plants=((0, 70), (345, 612), (985, 1080)),
        foreground=((250, 66), (880, 54)),
        extras=level1_extras,
    ),
    "level2": dict(
        original="color_better2_map3_5400_675.png",
        ground=long_neck.ground_map,    # the level's map as it is without the dinosaur, which the game draws
        seed=23, base_y=648, ceiling=28, left_wall=32,
        sky=[(0, "#2260EE"), (0.5, "#57A4FF"), (1, "#FFDDBE")],
        lights=[(3083, 70, 0.6, 760), (760, -160, 0.42, 900), (4950, -160, 0.42, 900)],
        sun=(3083, 70, 46),
        hills=[
            dict(y=400, amp=90, colors=["#8D80D8", "#A093E4", "#7F72CC"], alpha=0.95),
            dict(y=470, amp=70, colors=["#B583CC", "#C797DA", "#A570BE"], alpha=0.97),
            dict(y=540, amp=50, colors=["#DC9090", "#E8A6A2", "#CC7C80"]),
        ],
        soil=[(0, "#EDD0A0"), (1, "#C1935F")],
        rock=[(0, "#C6502A"), (0.1, "#F29A6A"), (0.45, "#DC7250"), (1, "#A2445A")],
        rock_weight=lambda X, Y, W, H: np.ones((H, W), np.float32),
        grass_cols=ranges(L2_GRASS), grass_floor=flat(0.0),
        trunk=("#8A5A22", "#E3B877", "#C2924E", "#F4D9A2"), trunk_width=26, trunk_spacing=62,
        plant_mix=l2_plants, plant_gap=(26, 130), no_plants=((0, 60), (2375, 2480), (4980, 5160)),
        foreground=((330, 60), (1500, 54), (2700, 58), (3900, 62), (4700, 56)),
        foreground_plant=lambda radius, seed: fern(radius * 1.7, seed),
        hill_plant=hill_tree, hill_life=paint_herds,
        extras=level2_extras,
    ),
}


def paint(name, preview=None):
    cfg = LEVELS[name]
    solid, pit, leave = read_collision(cfg)
    H, W = solid.shape
    X = np.arange(W, dtype=np.float32)[None, :]
    Y = np.arange(H, dtype=np.float32)[:, None]
    ground, floating = split_ground(solid, pit, cfg)
    original = np.asarray(Image.open(os.path.join(ORIGINAL, cfg["original"])).convert("RGB"))
    clouds, trees = [], []
    for box in components(floating):
        if box[2] - box[0] < 8 or box[3] - box[1] < 4:
            continue  # a stray sliver at the edge of the map, not a platform
        (clouds if looks_like_cloud(original, box) else trees).append(box)
    print(name, (W, H), "clouds", [b[:4] for b in clouds], "trees", [b[:4] for b in trees])

    has_ground = ground.any(axis=0)
    surf0 = np.where(has_ground, ground.argmax(axis=0), H)
    rgb = paint_sky(W, H, cfg, X, Y)
    paint_hills(rgb, W, H, cfg, Y, surf0)

    for i, box in enumerate(trees):
        x0, y0, x1, y1 = box[:4]
        count = max(1, int(round((x1 - x0) / cfg["trunk_spacing"])))
        for k in range(count):
            cx = int(x0 + (x1 - x0) * (k + 0.5) / count)
            if surf0[cx] < H:
                trunk(rgb, cx, y0 + 16, surf0[cx] + 8, cfg["trunk_width"], cfg["trunk"], i * 31 + k)

    surf = paint_terrain(rgb, ground, cfg, X, Y)
    ctx = dict(cfg=cfg, X=X, Y=Y, ground=ground, surf=surf, pit=pit, leave=leave)
    paint_plants(rgb, surf, cfg, W, H)
    cfg["extras"](rgb, ctx)
    for i, box in enumerate(trees):
        canopy(rgb, box, 300 + i)
    for i, box in enumerate(clouds):
        cloud(rgb, box, 500 + i)

    os.makedirs(OUT, exist_ok=True)
    image = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    image.save(os.path.join(OUT, name + ".png"), optimize=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        image.save(os.path.join(preview, name + "_full.png"))
    print("  wrote", os.path.join(OUT, name + ".png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    preview = None
    if "--preview" in args:
        at = args.index("--preview")
        preview = args[at + 1]
        del args[at:at + 2]
    for level_name in args or list(LEVELS):
        paint(level_name, preview)
