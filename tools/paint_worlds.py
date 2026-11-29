"""Paints the remastered art for the later levels of Momo's Adventure.

Like paint_levels.py, every level is painted from its collision map, so each
platform, pit, and exit stays exactly where the game expects it. (Ice World's
map is not the original one: it comes from build_ice_world.py. Moon Base's map comes from
build_moon_base.py. Ruby Mine's map comes from build_ruby_mine.py.) The
look follows the undersea level. The things that make each level the family's
own (the shaped clouds, the sandcastle faces, the door to the Sun, the
Zebraville sign, the moon base and its arrow) are kept and redrawn cleanly.

    python tools/paint_worlds.py              paints every level into art/
    python tools/paint_worlds.py ruby beach   paints the named levels
    python tools/paint_worlds.py --preview D  also writes full-size copies to D
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from paint_levels import (C, ORIGINAL, OUT, SS, Tile, blur, canopy, comp, components, coral, crumple, frond, jag,
                          leaf_points, noise, paste, paste_base, paint_lava, puff_circles, puff_tile, ramp, rgbf,
                          trunk, tuft)

WHITE = np.array((255, 255, 255), np.float32)


# ---------------------------------------------------------------- masks

def read_masks(name):
    """The collision map, split the same way the game reads it."""
    im = np.asarray(Image.open(os.path.join(ORIGINAL, name)).convert("RGBA")).astype(np.int16)
    r, g, b, a = (im[..., i] for i in range(4))
    ok = a >= 250
    solid = ok & (r < 40) & (g < 40) & (b < 40)
    pit = ok & (r > 180) & (g < 80) & (b < 80)
    leave = ok & (g > 180) & (r < 80) & (b < 80)
    blue = ok & (b > 180) & (r < 90) & (g < 60)
    return solid, pit, leave, blue


def original_art(name):
    return np.asarray(Image.open(os.path.join(ORIGINAL, name)).convert("RGB")).astype(np.float32)


def grids(mask):
    H, W = mask.shape
    return (np.arange(W, dtype=np.float32)[None, :], np.arange(H, dtype=np.float32)[:, None], H, W)


def aa(mask, radius=0.8):
    """A mask as a smooth-edged alpha."""
    return np.clip((blur(mask.astype(np.float32), radius) - 0.5) * 2.4 + 0.5, 0, 1)


def grow(mask, r):
    im = Image.fromarray(mask.astype(np.uint8) * 255)
    return np.asarray(im.filter(ImageFilter.MaxFilter(2 * r + 1))) > 127


def shrink(mask, r):
    im = Image.fromarray(mask.astype(np.uint8) * 255)
    return np.asarray(im.filter(ImageFilter.MinFilter(2 * r + 1))) > 127


def depth_below_top(mask):
    """For each pixel in the mask, how far it is below the top of its column run (1 at the top)."""
    H = mask.shape[0]
    Y = np.arange(H, dtype=np.int32)[:, None]
    last_empty = np.maximum.accumulate(np.where(~mask, Y, -1), axis=0)
    return ((Y - last_empty) * mask).astype(np.float32)


def inside(mask, radius):
    """0 at the edge of the mask rising to 1 about `radius` pixels inside."""
    return np.clip((blur(mask.astype(np.float32), radius) - 0.5) * 2, 0, 1) * mask


def rooted(mask):
    """The part of the mask that reaches the bottom row without a gap."""
    return np.cumprod(mask[::-1], axis=0)[::-1].astype(bool)


def smooth_line(values, width):
    kernel = np.ones(width, np.float32) / width
    return np.convolve(np.pad(values.astype(np.float32), width // 2, mode="edge"), kernel, mode="valid")[:len(values)]


# ---------------------------------------------------------------- textures

def facets(h, w, seed, cell=48):
    """Crystal facets: a random shade for each facet and the distance to the nearest facet edge."""
    rng = np.random.default_rng(seed)
    gh, gw = h // cell + 3, w // cell + 3
    px = rng.random((gh, gw), dtype=np.float32)
    py = rng.random((gh, gw), dtype=np.float32)
    val = rng.random((gh, gw), dtype=np.float32)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    cy, cx = (Y // cell).astype(np.int32) + 1, (X // cell).astype(np.int32) + 1
    d1 = np.full((h, w), 1e12, np.float32)
    d2 = d1.copy()
    shade = np.zeros((h, w), np.float32)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            gy, gx = cy + oy, cx + ox
            d = (X - (gx - 1 + px[gy, gx]) * cell) ** 2 + (Y - (gy - 1 + py[gy, gx]) * cell) ** 2
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            shade = np.where(closer, val[gy, gx], shade)
            d1 = np.where(closer, d, d1)
    return shade, np.sqrt(d2) - np.sqrt(d1)


def flow_lines(h, w, seed, cell=90, turns=30.0):
    """Short curling strokes, like the ripples in the undersea level's water."""
    n = noise(h, w, seed, cell, 3)
    lines = np.clip((np.sin(n * turns * math.tau) - 0.55) * 3, 0, 1)
    gaps = np.clip((noise(h, w, seed + 1, 22, 2) - 0.47) * 9, 0, 1)
    return lines * gaps


def rays(rgb, X, Y, sx, sy, strength, length, seed, color=WHITE, span=(0.15, math.pi - 0.15), count=16):
    """Soft beams of light fanning out from (sx, sy). Angles are measured clockwise from the right."""
    rng = np.random.default_rng(seed)
    dx, dy = X - sx, Y - sy
    dist = np.sqrt(dx * dx + dy * dy)
    angle = np.arctan2(dy, dx)
    beams = np.zeros(dist.shape, np.float32)
    for _ in range(count):
        theta = rng.uniform(*span)
        spread = rng.uniform(0.015, 0.07)
        beams += rng.uniform(0.3, 1.0) * np.exp(-((angle - theta) / spread) ** 2)
    beams = np.clip(beams, 0, 1.2) / 1.2
    fall = np.exp(-dist / length) * np.clip((dist - 20) / 80, 0, 1)
    comp(rgb, np.asarray(color, np.float32), np.clip(beams * fall * strength, 0, 0.85))


def glow(rgb, X, Y, cx, cy, radius, color, strength=1.0):
    """Adds a round patch of light."""
    d2 = (X - cx) ** 2 + (Y - cy) ** 2
    rgb += np.asarray(color, np.float32) * (np.exp(-d2 / (radius * radius)) * strength)[..., None]


def ridges(rgb, Y, W, seed, layers, seg=(60, 170), plants=None, from_top=False):
    """Layered cut-paper ridges. Each layer is (y, amp, color, alpha)."""
    rng = np.random.default_rng(seed)
    prng = random.Random(seed + 1)
    for y, amp, color, alpha in layers:
        line = jag(W, rng, y, amp, seg)
        if from_top:
            cover = np.clip(line[None, :] - Y + 0.5, 0, 1)
        else:
            cover = np.clip(Y - line[None, :] + 0.5, 0, 1)
        comp(rgb, rgbf(color), cover * alpha)
        if plants and not from_top:
            x = prng.uniform(20, 160)
            while x < W - 20:
                tile = frond(prng.uniform(18, 40), prng.uniform(-0.5, 0.5), prng.choice(plants), prng.randrange(10 ** 6))
                paste_base(rgb, tile, x, line[int(x)] + 6, 0.7)
                x += prng.uniform(110, 300)


def sparkle(size, color="#FFFFFF", alpha=255):
    """A four-pointed twinkle."""
    tile = Tile(size * 2 + 2, size * 2 + 2)
    c, t = size + 1, size * 0.16
    tile.poly([(c, c - size), (c + t, c - t), (c + size, c), (c + t, c + t),
               (c, c + size), (c - t, c + t), (c - size, c), (c - t, c - t)], C(color, alpha))
    return tile.done()


def scatter_sparkles(rgb, mask, count, seed, sizes=(3, 8), colors=("#FFFFFF",), alpha=1.0):
    """Twinkles at random spots where mask is set."""
    rng = random.Random(int(seed))
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return
    for _ in range(count):
        i = rng.randrange(len(xs))
        size = rng.uniform(*sizes)
        paste(rgb, sparkle(size, rng.choice(colors)), xs[i] - size - 1, ys[i] - size - 1, alpha * rng.uniform(0.5, 1))


def save(rgb, name, preview):
    os.makedirs(OUT, exist_ok=True)
    image = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    image.save(os.path.join(OUT, name + ".png"), optimize=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        image.save(os.path.join(preview, name + "_full.png"))
    print("  wrote", os.path.join(OUT, name + ".png"), image.size)


# ---------------------------------------------------------------- ruby cave

RUBY_FACES = ("#FF8496", "#FF4F66", "#F4283F", "#C5122F", "#9E0B2B", "#860826", "#B80F2E", "#EE3A52")


def gem(w, h, seed, faces=RUBY_FACES, table=("#F5243F", "#FF6C7E"), outline="#5A0620", rim="#FFC9D4"):
    """A cut gem with a flat top, seen face on. Returns a tile w x h."""
    rng = random.Random(seed)
    tile = Tile(w, h)
    c = min(w, h) * rng.uniform(0.24, 0.30)
    inset = min(w, h) * rng.uniform(0.22, 0.27)
    o = 1.6

    def ring(m, chamfer):
        return [(m + chamfer, m), (w - m - chamfer, m), (w - m, m + chamfer), (w - m, h - m - chamfer),
                (w - m - chamfer, h - m), (m + chamfer, h - m), (m, h - m - chamfer), (m, m + chamfer)]

    tile.poly(ring(0, c), C(outline))
    outer, inner = ring(o, c - 0.5), ring(inset, c * 0.5)
    # Facets go clockwise from the top edge; the light comes from the top left.
    order = (0, 7, 6, 5, 4, 3, 2, 1)
    for i in range(8):
        j = (i + 1) % 8
        tile.poly([outer[i], outer[j], inner[j], inner[i]], C(faces[order.index(i)]))
    tile.poly(inner, C(table[0]))
    x0, y0 = inner[0][0], inner[0][1]
    x1, y1 = inner[4][0], inner[4][1]
    band = min(x1 - x0, y1 - y0) * 0.42
    tile.poly([(x0, y0 + band * 1.1), (x0 + band * 1.1, y0), (x0 + band * 1.7, y0), (x0 - c * 0.5, y0 + band * 1.7 + c * 0.5)],
              C(table[1]))
    for i in range(8):
        tile.line([outer[i], inner[i]], C(outline, 110), 0.8)
    tile.line(inner + [inner[0]], C(outline, 90), 0.8)
    tile.line([outer[6], outer[7], outer[0], outer[1]], C(rim), 1.6)
    tile.circle(x0 + 2.5, y0 + 2.5, 2.2, C("#FFFFFF"))
    return tile.done()


def shards(height, seed, colors=(("#FF9DB0", "#F0405C", "#A30F33"), ("#FFC4D6", "#FF6C9C", "#C02868")),
           outline="#5A0620", hang=False):
    """A little cluster of crystal spikes."""
    rng = random.Random(seed)
    width = height * 1.5 + 10
    tile = Tile(width, height + 6)
    base = tile.h - 1
    spikes = []
    for i in range(rng.randint(3, 5)):
        angle = math.radians(rng.uniform(-42, 42))
        spikes.append((abs(angle), angle, height * rng.uniform(0.5, 1.0) * (1 - abs(angle) * 0.35),
                       rng.uniform(4.5, 8) * height / 30 + 2, rng.choice(colors)))
    for _, angle, length, half, (light, mid, dark) in sorted(spikes, reverse=True):
        dx, dy = math.sin(angle), -math.cos(angle)
        nx, ny = -dy, dx
        bx = width / 2 + math.sin(angle) * 5
        tip = (bx + dx * length, base + dy * length)
        sh = (bx + dx * length * 0.72, base + dy * length * 0.72)
        left = [(bx - nx * half, base - ny * half), (sh[0] - nx * half, sh[1] - ny * half), tip]
        right = [(bx + nx * half, base + ny * half), (sh[0] + nx * half, sh[1] + ny * half), tip]
        tile.line(left + right[::-1] + [left[0]], C(outline), 3.2)
        tile.poly(left + [sh, (bx, base)], C(light))
        tile.poly(right + [sh, (bx, base)], C(dark))
        tile.poly([(bx - nx * half * 0.25, base), (sh[0] - nx * half * 0.25, sh[1]), tip, (sh[0] + nx * half * 0.45, sh[1]),
                   (bx + nx * half * 0.45, base)], C(mid))
        tile.line([(bx - nx * half * 0.62, base - 3), (sh[0] - nx * half * 0.62, sh[1] + 2)], C("#FFFFFF", 200), 1.1)
    image = tile.done()
    return image.transpose(Image.FLIP_TOP_BOTTOM) if hang else image


def sun_door(rgb, X, Y, cx, cy, radius, seed):
    """The blazing doorway to the Sun: a bright core, a warm halo, rays, and drifting sparks."""
    rng = random.Random(seed)
    d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
    comp(rgb, rgbf("#FF9A2E"), np.exp(-(d / (radius * 2.3)) ** 2) * 0.55)
    rays(rgb, X, Y, cx, cy, 0.75, radius * 3.2, seed, rgbf("#FFE27A"), span=(-math.pi, math.pi), count=26)
    body = ramp(d / radius, [(0, "#FFFFFF"), (0.3, "#FFF7B0"), (0.62, "#FFD23C"), (0.85, "#FF9A1F"), (1, "#FF5A1F")])
    comp(rgb, body, np.clip((radius - d) / (radius * 0.28), 0, 1))
    tile = Tile(radius * 4, radius * 4)
    c = radius * 2
    for _ in range(22):
        angle, dist = rng.uniform(0, math.tau), radius * rng.uniform(0.35, 1.7)
        r = radius * rng.uniform(0.05, 0.2) * (1.5 - dist / (radius * 1.8))
        px, py = c + math.cos(angle) * dist, c + math.sin(angle) * dist
        tile.circle(px, py, r * 1.5, C("#FF8A1F", 90))
        tile.circle(px, py, r, C("#FFC83C", 230))
        tile.circle(px - r * 0.2, py - r * 0.2, r * 0.55, C("#FFF6B8"))
    paste(rgb, tile.done(), cx - c, cy - c)


def paint_ruby():
    """Ruby Mine, from the map and the shapes in build_ruby_mine.py."""
    import paint_ruby_mine
    return paint_ruby_mine.paint()


# ---------------------------------------------------------------- shared painters

def paint_puffs(rgb, boxes, seed, outline=C("#8FA6EE", 150), shade=C("#C3D1FF"), body=C("#FFFFFF")):
    """Draws each box as a puffy cloud whose top is the surface Momo stands on."""
    for i, box in enumerate(boxes):
        circles = puff_circles(box[0], box[1], box[2], box[3], random.Random(seed + i))
        tile, left, top = puff_tile(circles, outline, shade, body)
        paste(rgb, tile.done(), left, top)


def paint_cloud_shape(rgb, mask, body="#FFFFFF", shade="#B9C6FF", outline="#8FA6EE", depth=14):
    """Paints any mask as a cloud: crisp edge, soft shading underneath."""
    inner = blur(mask.astype(np.float32), depth * 0.6)
    below = np.roll(inner, -depth, axis=0)
    below[-depth:] = 0
    under = np.clip(1.15 - below * 1.5, 0, 1)
    color = rgbf(body) * (1 - under[..., None]) + rgbf(shade) * under[..., None]
    alpha = aa(mask, 1.0)
    rim = np.clip(1 - (blur(mask.astype(np.float32), 1.6) - 0.5) * 4, 0, 1)
    comp(color, rgbf(outline), rim * 0.55)
    comp(rgb, color, alpha)


def paint_water(rgb, mask, X, Y, seed, stops, top, bottom, ripple="#BFEFFF", strength=0.35):
    H, W = mask.shape
    body = ramp(np.clip((Y - top) / max(1.0, bottom - top), 0, 1) * np.ones((1, W), np.float32), stops)
    comp(body, rgbf(ripple), flow_lines(H, W, seed, 90, 9) * strength)
    comp(rgb, body, aa(mask))


def keep_ink(rgb, original, box, color="#1B1B3A", limit=70, grow_by=0.7):
    """Copies a hand-drawn line doodle from the original art, as it was drawn."""
    x0, y0, x1, y1 = box
    part = original[y0:y1, x0:x1]
    ink = (part.max(axis=2) < limit).astype(np.float32)
    alpha = np.clip(blur(ink, grow_by) * 2.2, 0, 1)
    region = rgb[y0:y1, x0:x1]
    comp(region, rgbf(color), alpha)


# ---------------------------------------------------------------- beach

def paint_sand(rgb, mask, seed, stops, depth=230, texture=0.12):
    H, W = mask.shape
    top = depth_below_top(mask)
    body = ramp(top / depth, stops)
    patch = noise(H, W, seed + 2, cell=110, octaves=2)
    poster = blur(np.digitize(patch, [0.42, 0.55, 0.68]) / 3.0, 1.3) * 2 - 1
    body *= (1 + 0.05 * poster + texture * crumple(H, W, seed, 30))[..., None]
    body *= (1 - 0.16 * (1 - inside(mask, 5)) * (top > 4))[..., None]
    comp(body, rgbf("#FFFBE0"), np.clip(3.5 - top, 0, 1) * 0.8 * mask)
    comp(rgb, body, aa(mask))


def starfish(size, seed, color=("#D9541E", "#FF8A3C", "#FFC08A")):
    rng = random.Random(seed)
    tile = Tile(size * 2 + 6, size * 2 + 6)
    c = size + 3
    turn = rng.uniform(0, math.tau)
    for k, (scale, shade) in enumerate(((1.0, color[0]), (0.86, color[1]))):
        pts = []
        for i in range(10):
            r = size * scale * (1.0 if i % 2 == 0 else 0.42)
            a = turn + i * math.tau / 10
            pts.append((c + math.cos(a) * r, c + math.sin(a) * r))
        tile.poly(pts, C(shade))
    for i in range(5):
        a = turn + i * math.tau / 5
        for f in (0.3, 0.52, 0.72):
            tile.circle(c + math.cos(a) * size * f, c + math.sin(a) * size * f, size * 0.06 + 0.5, C(color[2]))
    return tile.done()


def shell(size, seed, color=("#C9698E", "#FFB6CE", "#FFE3EC")):
    tile = Tile(size * 2 + 6, size * 1.5 + 6)
    cx, base = size + 3, size * 1.5 + 3
    fan = [(cx + math.sin(math.radians(a)) * size, base - math.cos(math.radians(a)) * size * 1.25) for a in range(-70, 71, 14)]
    tile.poly([(cx - size * 0.25, base)] + fan + [(cx + size * 0.25, base)], C(color[0]))
    inner = [(cx + (x - cx) * 0.86, base + (y - base) * 0.9) for x, y in fan]
    tile.poly([(cx - size * 0.18, base - 1)] + inner + [(cx + size * 0.18, base - 1)], C(color[1]))
    for x, y in inner[1:-1]:
        tile.line([(cx, base - 2), (x, y)], C(color[0], 190), 1.0)
    tile.line(inner[:5], C(color[2]), 1.2)
    return tile.done()


def flag(color, dots, seed):
    """A little pennant on a pole, like the ones on the sandcastles."""
    tile = Tile(46, 62)
    tile.line([(6, 60), (6, 3)], C("#3A2A20"), 2.4)
    pts = [(7, 5), (22, 3), (40, 9), (24, 17), (7, 24)]
    tile.poly(pts, C(color))
    rng = random.Random(seed)
    for _ in range(9):
        x, y = rng.uniform(10, 30), rng.uniform(7, 19)
        tile.circle(x, y, 1.5, C(dots))
    tile.circle(6, 3, 2.6, C("#FFD23C"))
    return tile.done()


def paint_beach():
    solid, pit, leave, blue = read_masks("sand_lvl_block_map_r2_675_3779.png")
    original = original_art("sand_lvl_color_map_675_3779.png")
    X, Y, H, W = grids(solid)
    horizon, floor_y, waterline = 392, 474, 496

    # Sorting out the solid shapes: the sand floor, the two sandcastles, and the clouds.
    gap_cols = ~solid[waterline + 16]
    water = gap_cols[None, :] & (Y >= waterline)
    floor = (Y >= floor_y) & ~water & (solid | (Y >= waterline))
    upper = solid & (Y < floor_y) & (X >= 110)
    mounds = np.zeros_like(solid)
    clouds, trail = [], np.zeros_like(solid)
    for box in components(upper, 100):
        x0, y0, x1, y1 = box[:4]
        part = upper[y0:y1, x0:x1]
        if y1 >= floor_y - 2:
            mounds[y0:y1, x0:x1] |= part
        elif box[4] > 9000 and (x1 - x0) < 200:
            trail[y0:y1, x0:x1] |= part        # the smoky stair up to the door to the Sun
        else:
            clouds.append(box)

    # Sky, the door to the Sun, and the sea out to the horizon.
    rgb = ramp(np.clip(Y / horizon, 0, 1) * np.ones((1, W), np.float32), [(0, "#1F62EA"), (0.55, "#58ABFF"), (1, "#CDF1FF")])
    by, bx = np.nonzero(blue)
    door = (float(bx.mean()), float(by.mean()) - 6, 62.0)
    rays(rgb, X, Y, door[0], door[1], 0.5, 900, 51, span=(0.1, math.pi - 0.1), count=20)
    rays(rgb, X, Y, 700, -140, 0.35, 800, 52)
    ridges(rgb, Y, W, 53, [(horizon - 6, 46, "#9A9CF0", 0.9), (horizon + 4, 26, "#B9B0F4", 0.95)], seg=(90, 260),
           plants=("haze", "hazeteal"))
    sea = (Y >= horizon) * np.ones((1, W), bool)
    far = ramp(np.clip((Y - horizon) / (H - horizon), 0, 1) * np.ones((1, W), np.float32),
               [(0, "#2C6CE6"), (0.25, "#3E97F0"), (0.6, "#52C6F2"), (1, "#8AE6F2")])
    wave = noise(H, W, 54, 46, 3)
    glint = np.clip((np.sin(np.maximum(Y - horizon, 0) ** 0.62 * 5.2 + wave * 9) - 0.82) * 6, 0, 1)
    comp(far, WHITE, glint * 0.55 * np.clip((noise(H, W, 55, 60, 2) - 0.4) * 5, 0, 1))
    comp(rgb, far, sea.astype(np.float32))
    comp(rgb, WHITE, np.clip(1 - np.abs(Y - horizon) / 2.0, 0, 1) * 0.5 * np.ones((1, W), np.float32))

    # Water in the gaps: deep and dark where it is a pit, bright where it is a way out.
    gap = water
    edges = np.diff(np.concatenate(([0], gap_cols.astype(np.int8), [0])))
    pools = []
    for a, b in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
        mask = np.zeros_like(solid)
        mask[:, a:b] = gap[:, a:b]
        way_out = leave[:, a:b].any() and not pit[:, a:b].any()
        stops = ([(0, "#5FE6F0"), (0.3, "#2CBDEA"), (1, "#1C84D8")] if way_out
                 else [(0, "#3F8FF0"), (0.3, "#1F5FD8"), (1, "#14389C")])
        paint_water(rgb, mask, X, Y, 56 + int(a), stops, waterline, H, strength=0.5 if way_out else 0.3)
        pools.append((a, b, way_out))

    # Sand.
    sand_stops = [(0, "#FFF3B8"), (0.05, "#FBE28E"), (0.45, "#F0CB74"), (1, "#D8A65E")]
    paint_sand(rgb, floor, 57, sand_stops)
    foam = grow(floor, 5) & water & (Y <= waterline + 16)
    comp(rgb, WHITE, blur(foam.astype(np.float32), 1.5) * 0.9)
    for a, b, way_out in pools:
        xs = np.arange(a, b)
        line = waterline + 2.2 * np.sin(xs / 9.0) + 1.2 * np.sin(xs / 3.7)
        band = np.clip(1 - np.abs(Y[:, 0][:, None] - line[None, :]) / 2.4, 0, 1)
        region = rgb[:, a:b]
        comp(region, WHITE, band * 0.95)
        if way_out:
            scatter_sparkles(rgb, (gap & (X >= a + 12) & (X < b - 12) & (Y > waterline + 14) & (Y < H - 20)), 9, a, (4, 9))

    # The sandcastles: rounded mounds over the solid shapes, with the faces from the original drawing.
    round_mounds = (blur(mounds.astype(np.float32), 9) > 0.32) & (Y < floor_y + 6)
    castle = round_mounds | (floor & grow(round_mounds, 3) & (Y < floor_y + 6))
    shadow = blur(np.roll(round_mounds, 10, axis=1).astype(np.float32), 8) * floor * (Y < floor_y + 40)
    rgb *= (1 - 0.18 * shadow)[..., None]
    paint_sand(rgb, castle, 58, [(0, "#FFF0B0"), (0.08, "#FFE08A"), (0.6, "#F4C56C"), (1, "#E2AE5E")], depth=150, texture=0.09)
    lit = np.clip((blur(round_mounds.astype(np.float32), 12) - np.roll(blur(round_mounds.astype(np.float32), 12), 14, axis=1)), -1, 1)
    rgb += (lit * 26 * round_mounds)[..., None]
    for i, box in enumerate(components(mounds, 500)):
        x0, y0, x1, y1 = box[:4]
        mid = (x0 + x1) // 2
        top = int(np.flatnonzero(round_mounds[:, mid])[0])
        # Moat pools curling round each side.
        for side in (-1, 1):
            tile = Tile(150, 110)
            start = (75 + side * 34, 4)
            ctrl = (75 + side * 36, 62)
            end = (75 - side * 42, 92)
            pts_a, pts_b = [], []
            for k in range(21):
                t = k / 20
                px = (1 - t) ** 2 * start[0] + 2 * (1 - t) * t * ctrl[0] + t * t * end[0]
                py = (1 - t) ** 2 * start[1] + 2 * (1 - t) * t * ctrl[1] + t * t * end[1]
                tx = 2 * (1 - t) * (ctrl[0] - start[0]) + 2 * t * (end[0] - ctrl[0])
                ty = 2 * (1 - t) * (ctrl[1] - start[1]) + 2 * t * (end[1] - ctrl[1])
                n = math.hypot(tx, ty) or 1
                half = 2 + 14 * math.sin(math.pi * t) ** 0.8
                pts_a.append((px - ty / n * half, py + tx / n * half))
                pts_b.append((px + ty / n * half, py - tx / n * half))
            shape = pts_a + pts_b[::-1]
            tile.poly(shape, C("#D0A050"))
            inner = [(x * 0.94 + 75 * 0.06, y * 0.94 + 55 * 0.06 + 2.5) for x, y in shape]
            tile.poly(inner, C("#3FA4EE"))
            tile.line(pts_b, C("#BFEFFF"), 1.8)
            edge = x0 if side < 0 else x1
            paste(rgb, tile.done(), edge - 75, floor_y + 5)
        paste_base(rgb, flag(("#27348F", "#3FB4E8")[i % 2], ("#BFD4FF", "#FFFFFF")[i % 2], 60 + i), mid + 17, top + 6)
        # Eyes and mouth, exactly where the original has them.
        face = original[y0 - 20:floor_y + 40, x0 - 40:x1 + 40].max(axis=2) < 45
        for fx0, fy0, fx1, fy1, area in components(face, 250):
            if area < 0.6 * (fx1 - fx0) * (fy1 - fy0):
                continue
            tile = Tile(fx1 - fx0 + 4, fy1 - fy0 + 4)
            w, h = fx1 - fx0, fy1 - fy0
            tile.d.rounded_rectangle([2 * 3, 2 * 3, (w + 2) * 3, (h + 2) * 3], radius=12, fill=C("#B98A3E"))
            tile.d.rounded_rectangle([3 * 3, 4 * 3, (w + 2) * 3, (h + 2) * 3], radius=10, fill=C("#231A14"))
            paste(rgb, tile.done(), x0 - 40 + fx0 - 2, y0 - 20 + fy0 - 2)

    # Beach bits on the sand. They are small and only for show.
    rng = random.Random(61)
    top_of = np.where(floor.any(axis=0), floor.argmax(axis=0), H)
    x = 70.0
    while x < W - 60:
        xi = int(x)
        clear = top_of[xi] < H and not castle[:, max(0, xi - 40):xi + 40].any() and \
            np.ptp(top_of[max(0, xi - 26):xi + 26]) < 8
        if clear:
            if rng.random() < 0.4:
                paste(rgb, starfish(rng.uniform(9, 13), rng.randrange(10 ** 6)), xi - 14, top_of[xi] + rng.uniform(18, 110))
            else:
                paste(rgb, shell(rng.uniform(8, 12), rng.randrange(10 ** 6)), xi - 12, top_of[xi] + rng.uniform(16, 120))
        x += rng.uniform(70, 190)

    # The family's splash doodles above the pits, copied line for line.
    for box in components(pit, 500):
        keep_ink(rgb, original, (box[0] - 30, floor_y - 110, box[2] + 10, floor_y + 4))

    # Clouds, the cloudy stair, and the door to the Sun.
    paint_puffs(rgb, clouds, 500)
    ny, nx = np.nonzero(solid & (X >= 48) & (X < 110) & (Y < 400))   # the little cloud on the left wall
    paint_puffs(rgb, [(6, int(ny.min()), int(nx.max()) + 2, int(ny.max()))], 520)
    paint_cloud_shape(rgb, blur(grow(trail, 7).astype(np.float32), 7) > 0.45)
    sun_door(rgb, X, Y, door[0], door[1], door[2], 62)
    return rgb


# ---------------------------------------------------------------- underwater cave

def paint_rock(rgb, mask, seed, stops, light, texture=0.14):
    """Rock with a pale lit rim on top, shadow underneath, and a crumpled-paper surface."""
    H, W = mask.shape
    m = mask.astype(np.float32)
    color = ramp(np.clip((blur(m, 16) - 0.5) * 2, 0, 1), stops)
    patch = noise(H, W, seed + 2, cell=100, octaves=2)
    poster = blur(np.digitize(patch, [0.42, 0.55, 0.68]) / 3.0, 1.3) * 2 - 1
    color *= (1 + 0.07 * poster + texture * crumple(H, W, seed, 34))[..., None]
    soft = blur(m, 3.5)
    above = np.roll(soft, 7, axis=0)
    above[:7] = 1
    below = np.roll(soft, -7, axis=0)
    below[-7:] = 1
    comp(color, rgbf(light), np.clip(1 - above * 1.3, 0, 1) * 0.75 * mask)
    color *= (1 - 0.35 * np.clip(1 - below * 1.3, 0, 1) * mask)[..., None]
    comp(rgb, color, aa(mask))


def hanging(tile):
    return tile.transpose(Image.FLIP_TOP_BOTTOM)


def paint_underwater_cave():
    solid, pit, leave, blue = read_masks("underwater_block_7555_675.png")
    X, Y, H, W = grids(solid)
    open_water = ~solid & ~pit

    # Water: deep cave blue with the curling ripples of the original, brightening toward the way out.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32), [(0, "#3272EC"), (0.5, "#2452D6"), (1, "#1A2E9E")])
    ridges(rgb, Y, W, 71, [(470, 120, "#3B4CC8", 0.55), (540, 80, "#4E58D2", 0.6), (590, 50, "#6668DC", 0.6)], seg=(40, 150),
           plants=("haze", "hazeteal"))
    ridges(rgb, Y, W, 72, [(120, 70, "#2038B4", 0.6), (80, 40, "#182A98", 0.7)], seg=(30, 110), from_top=True)
    way_out = np.clip((X - (W - 560)) / 420, 0, 1) ** 1.5
    comp(rgb, rgbf("#5FD2F4"), way_out * 0.8 * np.ones((H, 1), np.float32))
    comp(rgb, rgbf("#8FD8FF"), flow_lines(H, W, 73, 90, 14) * 0.4)
    for i, sx in enumerate(range(500, W - 700, 1150)):
        rays(rgb, X, Y, sx, -120, 0.3, 620, 74 + i, rgbf("#BFE4FF"), count=8)
    rays(rgb, X, Y, W + 80, -60, 0.6, 700, 79, span=(math.pi * 0.55, math.pi * 0.95), count=12)

    # Hot vents. Their grey smoke and the bubbles in the water move, so the game draws them: js/scenery.js.
    paint_lava(rgb, pit, {"seed": 75}, X, Y)

    # Rock.
    paint_rock(rgb, solid, 76, [(0, "#8E7CE0"), (0.4, "#6450B8"), (1, "#3A2A84")], "#C9BEFF")

    # Plants: fronds and coral on the tops, pink fronds hanging underneath, as in the undersea level.
    rng = random.Random(77)
    tops = solid & ~np.roll(solid, 1, axis=0)
    tops[:60] = False
    unders = solid & ~np.roll(solid, -1, axis=0)
    unders[-60:] = False
    near_vent = grow(pit, 12).any(axis=0)
    x = 40.0
    while x < W - 240:
        xi = int(x)
        x += rng.uniform(30, 120)
        if near_vent[max(0, xi - 70):xi + 70].any():
            continue
        ys = np.flatnonzero(tops[:, xi])
        for y in ys:
            room = 0
            while room < 220 and y - room - 1 >= 0 and open_water[y - room - 1, xi]:
                room += 1
            if room >= 70 and rng.random() < 0.75:
                kind = rng.choice(("green", "green", "teal", "lime", "purple", "coral", "coral"))
                if kind == "coral":
                    paste_base(rgb, coral(rng.uniform(18, 34), rng.randrange(10 ** 6)), xi, y + 5)
                else:
                    tall = min(room * 0.8, rng.choice((1, 1, 1.7)) * rng.uniform(50, 100))
                    paste_base(rgb, frond(tall, rng.uniform(-0.7, 0.7), kind, rng.randrange(10 ** 6)), xi, y + 6)
        ys = np.flatnonzero(unders[:, xi])
        for y in ys:
            if open_water[y + 1:y + 60, xi].all() and rng.random() < 0.45:
                tile = hanging(frond(rng.uniform(34, 70), rng.uniform(-0.6, 0.6), rng.choice(("rose", "rose", "purple")),
                                     rng.randrange(10 ** 6)))
                paste(rgb, tile, xi - tile.width / 2, y - 5)
    return rgb


# ---------------------------------------------------------------- ice world

def run_tops(mask):
    """For every pixel in the mask, the row where its column run starts."""
    Y = np.arange(mask.shape[0], dtype=np.int32)[:, None]
    return np.maximum.accumulate(np.where(~mask, Y, -1), axis=0) + 1


def open_above(mask, room):
    """True for pixels whose column run has at least `room` empty pixels straight above it."""
    air = depth_below_top(~mask)
    row = np.clip(run_tops(mask) - 1, 0, None)
    return (np.take_along_axis(air, row, axis=0) >= room) & mask


def paint_snow_caps(rgb, mask, seed, thick=(9, 9), white="#FFFFFF", shade="#C4D8FA", shadow=0.2, only=None):
    """Snow lying on top of everything in the mask, or on just the part of it in `only`."""
    H, W = mask.shape
    top = depth_below_top(mask)
    n = noise(1, W, seed, cell=34, octaves=3)[0]
    band = thick[0] + thick[1] * n + 2.5 * np.sin(np.arange(W) / 7.0 + 9 * n)
    sky = open_above(mask, 22)
    if only is not None:
        sky &= only
    cap = sky & (top <= band[None, :])
    under = sky & (top > band[None, :]) & (top <= band[None, :] + 7)
    rgb *= (1 - shadow * blur(under.astype(np.float32), 1.2))[..., None]
    color = ramp(top / np.maximum(band[None, :], 1), [(0, white), (0.55, white), (1, shade)])
    lift = grow(cap, 2) & ~mask & np.roll(cap, -2, axis=0)   # the snow sits a little proud of the ice
    comp(rgb, color, aa(cap | lift, 1.0))


def icicle_row(rgb, mask, seed, chance=0.5, length=(12, 40)):
    rng = random.Random(seed)
    H, W = mask.shape
    under = mask & ~np.roll(mask, -1, axis=0)
    under[-80:] = False
    x = 8
    while x < W - 8:
        for y in np.flatnonzero(under[:, x]):
            if y + 60 < H and not mask[y + 1:y + 56, x].any() and rng.random() < chance:
                n, w = rng.uniform(*length), rng.uniform(5, 9)
                tile = Tile(w * 2 + 4, n + 4)
                c = w + 2
                tile.poly([(c - w, 0), (c + w, 0), (c + rng.uniform(-1.5, 1.5), n + 2)], C("#9DBCF0"))
                tile.poly([(c - w + 1.2, 0), (c + w * 0.2, 0), (c, n)], C("#EEF8FF"))
                tile.line([(c - w * 0.45, 2), (c - w * 0.1, n * 0.55)], C("#FFFFFF"), 1.1)
                paste(rgb, tile.done(), x - c, y - 1)
        x += rng.randint(9, 30)


def sign_words(rgb, board, lines, color="#4A2408"):
    """Words on a signboard. `lines` is [(text, size)], spread down the board."""
    x0, y0, x1, y1 = board
    tile = Tile(x1 - x0, y1 - y0)
    for i, (text, size) in enumerate(lines):
        try:
            font = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", size * SS)
        except OSError:
            font = ImageFont.load_default()
        tile.d.text(((x1 - x0) / 2 * SS, (y1 - y0) * (i + 0.5) / len(lines) * SS + 2 * SS), text, font=font,
                    fill=C(color), anchor="mm")
    paste(rgb, tile.done(), x0 + 4, y0 + 2)


def launch_pad(rgb, pad, ground, rocket_x):
    """The steel deck the rocket stands on, and the tower beside it."""
    ink, steel, light, dark = C("#33334A"), C("#9AA3BD"), C("#D5DBEA"), C("#6B7391")
    x0, x1 = pad
    deck = Tile(x1 - x0, 30)
    panel(deck, 0, 2, x1 - x0, 28, 5, ink)
    panel(deck, 3, 5, x1 - x0 - 3, 25, 3, steel)
    panel(deck, 5, 6, x1 - x0 - 5, 11, 2, light)
    for x in range(8, x1 - x0 - 20, 28):        # yellow and black along its edge
        deck.poly([(x, 25), (x + 12, 14), (x + 24, 14), (x + 12, 25)], C("#FFC83A"))
    paste(rgb, deck.done(), x0, ground - 12)

    # The tower: two legs with cross braces, and an arm reaching over to the rocket's hatch.
    tx, top = rocket_x + 112, 150
    tower = Tile(170, ground - top)
    left, right, h = 92, 138, ground - top - 10
    for width, color in ((9, ink), (4, steel)):
        for y in range(18, h, 46):
            tower.line([(left, y), (right, min(h, y + 46))], color, width * 0.7)
            tower.line([(right, y), (left, min(h, y + 46))], color, width * 0.7)
            tower.line([(left, y), (right, y)], color, width * 0.7)
        tower.line([(left, 10), (left, h)], color, width)
        tower.line([(right, 10), (right, h)], color, width)
        tower.line([(left, 150), (30, 150)], color, width)           # the arm
        tower.line([(left, 190), (56, 150)], color, width * 0.7)
    tower.circle((left + right) / 2, 8, 7, ink)
    tower.circle((left + right) / 2, 8, 4.5, C("#FF5A4E"))         # a red lamp on top
    paste(rgb, tower.done(), tx - 92, top)


def paint_ice():
    """Ice World, from the map and the shapes in build_ice_world.py."""
    import build_ice_world as world
    im = np.asarray(Image.open(world.MAP).convert("RGB")).astype(np.int16)
    r, g, b = (im[..., i] for i in range(3))
    ice = (b > 180) & (g > 180) & (r < 80)                      # bare ice: solid and slippery
    solid = ((r < 40) & (g < 40) & (b < 40)) | ice
    X, Y, H, W = grids(solid)
    waterline = 640
    hx0, hx1 = world.HOLE
    gx0, gy0, gx1, gy1 = world.GROTTO
    tx0, tx1, troof, tfloor = world.TUNNEL
    hole = ~solid & (X >= hx0) & (X < hx1) & (Y >= gy1)
    water = ~solid & (Y >= waterline) & ~hole
    dusk = np.clip((X - 5600) / 4200, 0, 1)                      # the day wears on as she goes: 0 noon, 1 nightfall
    dusk = dusk * dusk * (3 - 2 * dusk)

    # Sky: deep winter blue down to a pale horizon. By the far end it is evening, and the Moon is up.
    down = Y / (H - 1) * np.ones((1, W), np.float32)
    rgb = ramp(down, [(0, "#2A6AE6"), (0.45, "#74B8FF"), (0.85, "#D9F3FF"), (1, "#EEFBFF")])
    comp(rgb, ramp(down, [(0, "#101A5C"), (0.4, "#2B3F9E"), (0.75, "#6D7FD8"), (1, "#C9D2FA")]), dusk * np.ones((H, 1), np.float32))
    for i, sx in enumerate((900, 3300, 5700)):
        rays(rgb, X, Y, sx, -150, 0.34, 800, 91 + i)
    stars = random.Random(90)
    for _ in range(360):
        x, y = stars.uniform(5900, W), stars.uniform(0, 380)
        size = stars.uniform(1.5, 4.5)
        paste(rgb, sparkle(size, stars.choice(("#FFFFFF", "#FFF6C0", "#CFE4FF"))), x - size - 1, y - size - 1,
              float(dusk[0, int(x)]) * stars.uniform(0.4, 1))
    mx, my = 11240, 110                                          # the Moon, over the secret hideout
    part = slice(mx - 700, mx + 500)
    full_moon(rgb[:, part], X[:, part], Y, mx, my, 96)
    rng_np = np.random.default_rng(95)
    late = dusk[..., None]                                       # the peaks darken with the sky
    for y, amp, color, snow, alpha, night, night_snow in (
            (430, 190, "#8E9CEE", "#DCE6FF", 0.9, "#2F3F9C", "#6F84DC"), (500, 130, "#A9B8F6", "#EEF4FF", 0.95, "#3C4FB2", "#8498E8"),
            (560, 80, "#C6D6FB", "#FFFFFF", 1.0, "#4C62C6", "#9DB0F2")):
        line = jag(W, rng_np, y, amp, (70, 210))
        comp(rgb, rgbf(color) * (1 - late) + rgbf(night) * late, np.clip(Y - line[None, :] + 0.5, 0, 1) * alpha)
        capline = line + 16 + 10 * np.sin(np.arange(W) / 23.0) + 0.25 * (line - line.min())
        cap = np.clip(Y - line[None, :] + 0.5, 0, 1) * np.clip(capline[None, :] - Y + 0.5, 0, 1)
        comp(rgb, rgbf(snow) * (1 - late) + rgbf(night_snow) * late, cap * alpha)
    flakes = random.Random(96)
    tile_rows = Tile(W, 620)
    for _ in range(W // 9):
        tile_rows.circle(flakes.uniform(0, W), flakes.uniform(0, 620), flakes.uniform(0.9, 2.6),
                         C("#FFFFFF", flakes.randint(120, 230)))
    paste(rgb, tile_rows.done(), 0, 0)

    # Inside the glacier: the back wall of the tunnel, dim and blue, with daylight falling in at each crevasse.
    shade, edge = facets(H, W, 98, 74)
    tunnel = ~solid & (X >= tx0) & (X < tx1) & (Y >= troof) & (Y < tfloor)
    wall = ramp(np.clip((Y - troof) / (tfloor - troof), 0, 1) * np.ones((1, W), np.float32),
                [(0, "#2B46A0"), (0.6, "#3F62C4"), (1, "#5B82DC")])
    wall *= (0.86 + 0.2 * shade)[..., None]
    comp(wall, rgbf("#8FB0F4"), np.clip(1 - edge / 1.6, 0, 1) * 0.5)
    comp(rgb, wall, aa(tunnel))
    tops = [piece[-1][0] for piece in world.GLACIER[:-1]]
    for i, x0 in enumerate(tops):
        x1 = world.GLACIER[i + 1][0][0]
        spread = (Y - troof) * 0.22                             # each shaft of light widens as it falls
        beam = np.clip((X - x0 + spread) / 14, 0, 1) * np.clip((x1 + spread - X) / 14, 0, 1)
        comp(rgb, rgbf("#DCEBFF"), beam * tunnel * (0.5 - 0.25 * (Y - troof) / (tfloor - troof)))
    # The grotto under the ski jump: warm, and lit from the hole in its floor.
    grotto = ~solid & (X >= gx0) & (X < gx1) & (Y >= gy0) & (Y < gy1)
    comp(rgb, rgbf("#4A2F6E") * (0.85 + 0.25 * shade)[..., None], aa(grotto))
    hx = (hx0 + hx1) / 2
    lit = np.exp(-(((X - hx) / 150.0) ** 2 + ((Y - gy1) / 70.0) ** 2))
    comp(rgb, rgbf("#FF9A3C"), lit * 0.75 * grotto)

    # Icy water in the gaps.
    paint_water(rgb, water, X, Y, 97, [(0, "#58B4F4"), (0.4, "#2F7FE0"), (1, "#1C4CB8")], waterline, H, strength=0.4)
    surf = waterline + 1.6 * np.sin(np.arange(W) / 8.0)
    comp(rgb, WHITE, np.clip(1 - np.abs(Y - surf[None, :]) / 2.2, 0, 1) * 0.9 * water.any(axis=0)[None, :] * water)
    # The hole in the grotto floor: the glow of the Lava Cave, far below.
    comp(rgb, ramp(np.clip((Y - gy1) / (H - gy1), 0, 1) * np.ones((1, W), np.float32),
                   [(0, "#5A1C1C"), (0.35, "#C2461A"), (0.8, "#FF9A2E"), (1, "#FFD25A")]), aa(hole))

    # Ice: pale blue blocks with crystal facets, lit from above.
    m = solid.astype(np.float32)
    body = ramp(np.clip((blur(m, 22) - 0.5) * 2, 0, 1), [(0, "#E6F1FF"), (0.35, "#C3D6FA"), (1, "#9DB4EE")])
    body *= (0.90 + 0.17 * shade)[..., None]
    comp(body, WHITE, np.clip(1 - edge / 1.8, 0, 1) * 0.55)
    fine, edge2 = facets(H, W, 99, 30)
    body *= (0.97 + 0.06 * fine)[..., None]
    soft = blur(m, 3.5)
    below = np.roll(soft, -8, axis=0)
    below[-8:] = 1
    side = np.roll(soft, 8, axis=1)
    body *= (1 - 0.30 * np.clip(1 - below * 1.3, 0, 1))[..., None]
    comp(body, WHITE, np.clip(1 - side * 1.3, 0, 1) * 0.5)
    comp(rgb, body, aa(solid))
    rim = np.clip(1 - (blur(m, 1.4) - 0.5) * 5, 0, 1) * solid
    comp(rgb, rgbf("#7F9BE0"), rim * 0.5)
    comp(rgb, rgbf("#FF9A3C"), lit * 0.35 * solid * (Y >= gy0 - 30))      # the grotto's glow on the ice around it

    # Bare ice is swept clean and polished: a glassy band with streaks of light in it. Snow lies everywhere else.
    top_row = np.clip(run_tops(solid), 0, H - 1)
    slippery = np.take_along_axis(ice, top_row, axis=0) & solid
    depth = depth_below_top(solid)
    glass = slippery & open_above(solid, 22)
    band = np.clip(1 - depth / 24.0, 0, 1) * glass
    comp(rgb, ramp(depth / 24.0, [(0, "#F6FDFF"), (0.25, "#A6E6FF"), (1, "#7CC8F4")]), band ** 0.7 * 0.92)
    streaks = np.clip((noise(H, W, 103, 14, 2) - 0.5) * 6, 0, 1) * np.clip((np.sin((X + Y * 2.2) / 9.0) - 0.2) * 2, 0, 1)
    comp(rgb, WHITE, streaks * band * 0.8)
    comp(rgb, WHITE, np.clip(1 - np.abs(depth - 2) / 1.6, 0, 1) * glass * 0.95)
    comp(rgb, rgbf("#4E9FE0"), np.clip(1 - np.abs(depth - 25) / 1.5, 0, 1) * glass * 0.45)

    # Icicles hang where nothing falls: not from the tunnel roof, where the game hangs its own.
    quiet = solid.copy()
    quiet[troof - 4:tfloor, tx0:tx1] = True
    quiet[gy0 - 4:, gx0:gx1 + 8] = True
    for x0, y0, x1, y1 in world.PERCHES:
        quiet[y1 - 4:y1 + 120, x0:x1] = True
    icicle_row(rgb, quiet, 100)
    paint_snow_caps(rgb, solid, 101, only=~slippery)
    # Evening on the ground too: the ice and the water take on the blue of the sky.
    ground_mask = blur((grow(solid, 3) | water).astype(np.float32), 1.5) * dusk
    rgb *= 1 - ground_mask[..., None] * (1 - np.array((0.66, 0.74, 0.98), np.float32))
    scatter_sparkles(rgb, shrink(solid, 14), W // 60, 102, (4, 9), ("#FFFFFF",), 0.95)

    # Signposts.
    ground = lambda x: int(np.argmax(solid[:, x]))
    x = 250
    wooden_sign(rgb, (x - 78, ground(x) - 104, x + 78, ground(x) - 44), (x - 9, x + 9), ground(x) + 4)
    sign_words(rgb, (x - 78, ground(x) - 104, x + 78, ground(x) - 44), [("Slippery!", 19), ("DOWN to brake", 13)])
    x = world.SIGNS["hush"]
    wooden_sign(rgb, (x - 52, ground(x) - 92, x + 52, ground(x) - 44), (x - 8, x + 8), ground(x) + 4)
    sign_words(rgb, (x - 52, ground(x) - 92, x + 52, ground(x) - 44), [("Shhh!", 21)])
    x = world.SIGNS["ski"]
    wooden_sign(rgb, (x - 60, ground(x) - 100, x + 60, ground(x) - 44), (x - 8, x + 8), ground(x) + 4)
    sign_words(rgb, (x - 60, ground(x) - 100, x + 60, ground(x) - 44), [("Ski jump", 18), (">>>", 15)])
    x = world.SIGNS["moon"]
    wooden_sign(rgb, (x - 84, ground(x) - 108, x + 84, ground(x) - 48), (x - 9, x + 9), ground(x) + 4)
    sign_words(rgb, (x - 84, ground(x) - 108, x + 84, ground(x) - 48), [("To the Moon?", 17), (">>>", 16)])
    x = world.SIGNS["climb"]
    wooden_sign(rgb, (x - 70, ground(x) - 100, x + 70, ground(x) - 44), (x - 8, x + 8), ground(x) + 4)
    sign_words(rgb, (x - 70, ground(x) - 100, x + 70, ground(x) - 44), [("Frozen fall", 15), ("climb up", 14)])

    # Frozen waterfall: a tall sheet of ice with streaks beside the footholds.
    fx0, fx1 = 9440, 10280
    fall = solid & (X >= fx0) & (X < fx1) & (Y >= 180) & (Y < 560)
    if fall.any():
        sheet = ramp(np.clip((Y - 180) / 380.0, 0, 1) * np.ones((1, W), np.float32),
                     [(0, "#E8F6FF"), (0.4, "#A8D8F8"), (1, "#6A9FE0")])
        streaks = np.clip((np.sin((X * 0.35) + Y * 0.08) - 0.2) * 2, 0, 1)
        comp(sheet, WHITE, streaks * 0.45)
        comp(rgb, sheet, aa(fall) * 0.55)
        mist = np.exp(-(((X - (fx0 + fx1) / 2) / 120.0) ** 2 + ((Y - 560) / 40.0) ** 2))
        comp(rgb, rgbf("#D0ECFF"), mist * 0.35 * (~solid))

    # Secret hideout: dim blue cave around the rocket.
    hx0, hx1 = 10580, 11760
    cave = ~solid & (X >= hx0) & (X < hx1) & (Y >= 150) & (Y < 500)
    shade_c, edge_c = facets(H, W, 110, 50)
    wall = ramp(np.clip((Y - 150) / 350.0, 0, 1) * np.ones((1, W), np.float32),
                [(0, "#1A2A6A"), (0.55, "#2A48A0"), (1, "#3A68C0")])
    wall *= (0.88 + 0.18 * shade_c)[..., None]
    comp(rgb, wall, aa(cave) * 0.9)
    glow(rgb, X, Y, world.ROCKET_X, 320, 180, (80, 120, 180), 0.45)

    # Floor under the cave roof (argmax alone would hit HIDE_ROOF).
    floor_y = int(np.argmax(solid[200:, world.ROCKET_X])) + 200
    launch_pad(rgb, world.PAD, floor_y, world.ROCKET_X)
    return rgb


# ---------------------------------------------------------------- cloud

def holes(mask):
    """The parts of ~mask that are closed in on every side."""
    outside = np.zeros_like(mask)
    outside[0], outside[-1], outside[:, 0], outside[:, -1] = ~mask[0], ~mask[-1], ~mask[:, 0], ~mask[:, -1]
    while True:
        wider = grow(outside, 1) & ~mask
        if (wider == outside).all():
            return ~mask & ~outside
        outside = wider


def raindrop(size, seed):
    tile = Tile(size * 1.4 + 4, size * 2 + 4)
    c, base = tile.w / 2, tile.h - 2 - size * 0.62
    r = size * 0.62
    pts = [(c, 2)] + [(c + math.sin(math.radians(a)) * r, base - math.cos(math.radians(a)) * r) for a in range(55, 306, 10)]
    tile.poly(pts, C("#2C5FD8"))
    tile.poly([(c + (x - c) * 0.78, base + (y - base) * 0.82) for x, y in pts], C("#4F8FF4"))
    tile.circle(c - r * 0.3, base - r * 0.15, r * 0.24, C("#D8ECFF"))
    return tile.done()


def storm_shape(mask, seed):
    """A storm cloud's outline: the mask with round puffs bulging out all along its edge."""
    rng = random.Random(seed)
    gy, gx = np.gradient(blur(mask.astype(np.float32), 8))
    ys, xs = np.nonzero(mask & ~shrink(mask, 1))
    order = list(range(len(xs)))
    rng.shuffle(order)
    canvas = Image.fromarray(mask.astype(np.uint8) * 255)
    draw = ImageDraw.Draw(canvas)
    taken = []
    for i in order:
        x, y = int(xs[i]), int(ys[i])
        if y < 4 or any((x - tx) ** 2 + (y - ty) ** 2 < 36 ** 2 for tx, ty in taken):
            continue
        taken.append((x, y))
        r = rng.uniform(24, 40)
        slope = math.hypot(gx[y, x], gy[y, x]) or 1.0
        cx, cy = x + gx[y, x] / slope * r * 0.6, y + gy[y, x] / slope * r * 0.6   # the puff sits mostly inside
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    return np.asarray(canvas) > 127



# Big platform clouds + smaller sky vignettes: soft silhouettes of the journey home.
CLOUD_CREATURES = (
    "zebra", "volcano", "ice", "moon", "gem", "sun", "catcher", "tiger",
    "parrot", "boulder", "shark", "boat", "leaf", "hut", "whale", "crab", "bat", "stingray",
)
# Little memory-clouds floating in the sky between platforms.
JOURNEY_VIGNETTES = (
    "flower", "volcano", "ice", "moon", "gem", "sun", "tiger", "boulder",
    "shark", "boat", "leaf", "hut", "zebra", "catcher", "parrot", "whale",
)


def _puff(draw, cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)


def creature_cloud_mask(kind, box, H, W, seed=0, tight=False):
    """A soft silhouette of `kind`, fitted into `box` (x0,y0,x1,y1). Returns a full-image bool mask.

    `tight` skips the extra fluff puffs so small journey vignettes keep a readable outline.
    """
    x0, y0, x1, y1 = [int(v) for v in box[:4]]
    bw, bh = max(8, x1 - x0), max(8, y1 - y0)
    # A little room around the original cloud so ears, fins, and tails can poke out.
    pad = int(max(bw, bh) * (0.06 if tight else 0.12))
    ox, oy = max(0, x0 - pad), max(0, y0 - pad)
    tw, th = min(W, x1 + pad) - ox, min(H, y1 + pad) - oy
    canvas = Image.new("L", (tw, th), 0)
    d = ImageDraw.Draw(canvas)
    rng = random.Random(seed + hash(kind) % 9973)

    # Map unit coords in the original box into the padded canvas.
    def P(fx, fy):
        return (fx * bw + (x0 - ox), fy * bh + (y0 - oy))

    def puff(fx, fy, rx, ry=None):
        cx, cy = P(fx, fy)
        # rx/ry are fractions of the box.
        _puff(d, cx, cy, rx * bw, (ry if ry is not None else rx) * bh)

    def body_puffs(points, r=0.16):
        for fx, fy, *rest in points:
            puff(fx, fy, rest[0] if rest else r, rest[1] if len(rest) > 1 else None)

    if kind == "zebra":
        body_puffs([(0.32, 0.58, 0.26, 0.26), (0.52, 0.55, 0.26, 0.26), (0.68, 0.48, 0.2, 0.22)])
        puff(0.84, 0.32, 0.18, 0.2)    # head
        puff(0.78, 0.12, 0.09, 0.12); puff(0.92, 0.12, 0.09, 0.12)  # ears
        for fx in (0.22, 0.38, 0.54, 0.68):
            puff(fx, 0.9, 0.08, 0.18)  # legs
        puff(0.08, 0.5, 0.12, 0.1)     # tail tuft
        for i in range(6):
            puff(0.58 + i * 0.035, 0.2 - i * 0.025, 0.06, 0.09)  # mane
    elif kind == "catcher":
        body_puffs([(0.45, 0.55, 0.3, 0.3), (0.55, 0.4, 0.2, 0.2)])
        puff(0.58, 0.22, 0.14, 0.14)   # head
        puff(0.58, 0.08, 0.12, 0.08)   # hat brim
        puff(0.58, 0.0, 0.08, 0.1)     # hat top
        # net: a ring of puffs on a stick
        for a in range(0, 360, 30):
            ang = math.radians(a)
            puff(0.82 + 0.12 * math.cos(ang), 0.35 + 0.16 * math.sin(ang), 0.05, 0.06)
        puff(0.7, 0.38, 0.06, 0.05)
    elif kind == "tiger":
        body_puffs([(0.4, 0.55, 0.3, 0.28), (0.6, 0.5, 0.24, 0.24)])
        puff(0.78, 0.32, 0.18, 0.2)    # head
        puff(0.72, 0.14, 0.07, 0.1); puff(0.86, 0.14, 0.07, 0.1)
        for fx in (0.28, 0.42, 0.55, 0.68):
            puff(fx, 0.86, 0.07, 0.12)
        # curled tail
        for i, (fx, fy) in enumerate(((0.12, 0.55), (0.08, 0.4), (0.14, 0.28), (0.22, 0.22))):
            puff(fx, fy, 0.07, 0.07)
    elif kind == "parrot":
        body_puffs([(0.42, 0.55, 0.2, 0.28), (0.52, 0.38, 0.16, 0.16)])
        puff(0.66, 0.28, 0.14, 0.14)   # head
        puff(0.84, 0.32, 0.12, 0.08)   # beak
        puff(0.58, 0.08, 0.08, 0.14); puff(0.68, 0.02, 0.07, 0.12); puff(0.76, 0.08, 0.07, 0.12)  # crest
        puff(0.22, 0.45, 0.22, 0.16)   # wing
        puff(0.14, 0.7, 0.12, 0.12); puff(0.1, 0.82, 0.1, 0.1)  # tail
        puff(0.48, 0.9, 0.07, 0.12); puff(0.58, 0.9, 0.07, 0.12)
    elif kind == "shark":
        body_puffs([(0.42, 0.55, 0.36, 0.2), (0.68, 0.52, 0.24, 0.16)])
        puff(0.9, 0.5, 0.14, 0.11)     # nose
        puff(0.48, 0.2, 0.12, 0.26)    # tall dorsal fin
        puff(0.1, 0.35, 0.12, 0.12); puff(0.04, 0.5, 0.12, 0.12); puff(0.1, 0.68, 0.12, 0.12)  # tail
        puff(0.55, 0.8, 0.1, 0.1)      # side fin
    elif kind == "crab":
        puff(0.5, 0.58, 0.3, 0.22)
        puff(0.18, 0.38, 0.16, 0.14); puff(0.06, 0.28, 0.12, 0.12)  # left claw
        puff(0.82, 0.38, 0.16, 0.14); puff(0.94, 0.28, 0.12, 0.12)  # right claw
        puff(0.38, 0.28, 0.06, 0.16); puff(0.62, 0.28, 0.06, 0.16)  # eye stalks
        puff(0.38, 0.12, 0.09, 0.09); puff(0.62, 0.12, 0.09, 0.09)
        for fx in (0.28, 0.42, 0.58, 0.72):
            puff(fx, 0.88, 0.07, 0.12)
    elif kind == "bat":
        puff(0.5, 0.58, 0.14, 0.16)
        puff(0.5, 0.4, 0.12, 0.12)
        puff(0.4, 0.2, 0.08, 0.12); puff(0.6, 0.2, 0.08, 0.12)
        # wide wings
        for fx, fy, rx, ry in (
            (0.22, 0.48, 0.2, 0.14), (0.08, 0.42, 0.16, 0.12), (0.18, 0.62, 0.14, 0.12),
            (0.78, 0.48, 0.2, 0.14), (0.92, 0.42, 0.16, 0.12), (0.82, 0.62, 0.14, 0.12),
            (0.3, 0.4, 0.14, 0.1), (0.7, 0.4, 0.14, 0.1),
        ):
            puff(fx, fy, rx, ry)
    elif kind == "stingray":
        puff(0.5, 0.45, 0.4, 0.28)
        puff(0.5, 0.35, 0.28, 0.18)
        puff(0.5, 0.55, 0.22, 0.16)
        for i, fy in enumerate((0.65, 0.75, 0.85, 0.95)):
            puff(0.5 + (0.04 if i % 2 else -0.04), fy, 0.08, 0.08)
        puff(0.35, 0.3, 0.06, 0.06); puff(0.65, 0.3, 0.06, 0.06)
    elif kind == "whale":
        body_puffs([(0.45, 0.55, 0.35, 0.28), (0.7, 0.5, 0.22, 0.2)])
        puff(0.88, 0.45, 0.12, 0.12)
        puff(0.78, 0.22, 0.06, 0.14)   # spout base
        puff(0.78, 0.1, 0.08, 0.08); puff(0.72, 0.04, 0.06, 0.06); puff(0.84, 0.04, 0.06, 0.06)
        puff(0.12, 0.4, 0.12, 0.12); puff(0.06, 0.28, 0.1, 0.08); puff(0.06, 0.52, 0.1, 0.08)
        puff(0.55, 0.82, 0.1, 0.08)
    elif kind == "sheep":
        for fx, fy in ((0.3, 0.55), (0.45, 0.45), (0.6, 0.5), (0.5, 0.65), (0.35, 0.7), (0.65, 0.65), (0.55, 0.35)):
            puff(fx, fy, 0.16, 0.16)
        puff(0.78, 0.4, 0.12, 0.12)
        puff(0.74, 0.26, 0.05, 0.08); puff(0.84, 0.26, 0.05, 0.08)
        for fx in (0.35, 0.5, 0.62):
            puff(fx, 0.88, 0.06, 0.1)
    elif kind == "volcano":
        # Soft cone + crater plume — meadow→volcano memory.
        for fx, fy, rx, ry in (
            (0.5, 0.78, 0.42, 0.2), (0.5, 0.58, 0.3, 0.22), (0.5, 0.4, 0.18, 0.18),
            (0.5, 0.26, 0.1, 0.1), (0.42, 0.14, 0.1, 0.12), (0.55, 0.1, 0.1, 0.12),
            (0.5, 0.0, 0.12, 0.1), (0.62, 0.06, 0.08, 0.08),
        ):
            puff(fx, fy, rx, ry)
    elif kind == "ice":
        # Jagged berg / crystal peaks — Ice World.
        for fx, fy, rx, ry in (
            (0.5, 0.7, 0.36, 0.2), (0.28, 0.45, 0.12, 0.28), (0.5, 0.35, 0.14, 0.36),
            (0.72, 0.42, 0.12, 0.3), (0.4, 0.18, 0.08, 0.14), (0.6, 0.14, 0.08, 0.16),
            (0.5, 0.05, 0.07, 0.1),
        ):
            puff(fx, fy, rx, ry)
    elif kind == "moon":
        # Crescent of puffs.
        for a in range(-50, 130, 22):
            ang = math.radians(a)
            puff(0.55 + 0.28 * math.cos(ang), 0.5 + 0.32 * math.sin(ang), 0.12, 0.12)
        puff(0.62, 0.48, 0.16, 0.18)
    elif kind == "gem":
        # Soft diamond — Ruby Cave.
        for fx, fy, rx, ry in (
            (0.5, 0.2, 0.12, 0.12), (0.32, 0.45, 0.12, 0.12), (0.68, 0.45, 0.12, 0.12),
            (0.5, 0.55, 0.18, 0.16), (0.5, 0.78, 0.12, 0.12), (0.5, 0.4, 0.14, 0.14),
        ):
            puff(fx, fy, rx, ry)
    elif kind == "sun":
        puff(0.5, 0.5, 0.22, 0.22)
        for a in range(0, 360, 45):
            ang = math.radians(a)
            puff(0.5 + 0.38 * math.cos(ang), 0.5 + 0.38 * math.sin(ang), 0.09, 0.09)
    elif kind == "leaf":
        # Leaf Day / home.
        puff(0.55, 0.45, 0.28, 0.2)
        puff(0.4, 0.35, 0.16, 0.14); puff(0.7, 0.55, 0.14, 0.14)
        puff(0.28, 0.7, 0.1, 0.16)  # stem
        puff(0.55, 0.25, 0.1, 0.1); puff(0.62, 0.35, 0.08, 0.08)
    elif kind == "hut":
        # Little Zebraville house.
        puff(0.5, 0.65, 0.28, 0.22)
        puff(0.5, 0.4, 0.32, 0.16)   # roof slope
        puff(0.5, 0.28, 0.18, 0.12)
        puff(0.5, 0.18, 0.08, 0.08)  # chimney puff
    elif kind == "boulder":
        puff(0.5, 0.55, 0.32, 0.28)
        puff(0.35, 0.45, 0.16, 0.16); puff(0.65, 0.48, 0.14, 0.14)
        puff(0.5, 0.35, 0.12, 0.1)
    elif kind == "boat":
        puff(0.5, 0.7, 0.36, 0.14)   # hull
        puff(0.5, 0.4, 0.08, 0.28)   # mast
        puff(0.62, 0.4, 0.18, 0.16); puff(0.7, 0.48, 0.12, 0.12)  # sail
    elif kind == "flower":
        puff(0.5, 0.5, 0.12, 0.12)
        for a in range(0, 360, 60):
            ang = math.radians(a)
            puff(0.5 + 0.22 * math.cos(ang), 0.48 + 0.22 * math.sin(ang), 0.11, 0.11)
        puff(0.5, 0.82, 0.06, 0.16)  # stem
    else:  # fish
        body_puffs([(0.5, 0.55, 0.3, 0.22), (0.7, 0.5, 0.18, 0.16)])
        puff(0.88, 0.48, 0.1, 0.1)
        puff(0.15, 0.4, 0.1, 0.1); puff(0.1, 0.55, 0.1, 0.1); puff(0.15, 0.7, 0.1, 0.1)
        puff(0.55, 0.3, 0.08, 0.1)

    # A little fluff so big platform clouds still feel soft (skipped for tight vignettes).
    if not tight:
        for _ in range(4):
            puff(rng.uniform(0.2, 0.8), rng.uniform(0.35, 0.75), rng.uniform(0.05, 0.09), rng.uniform(0.05, 0.09))

    full = Image.new("L", (W, H), 0)
    full.paste(canvas, (ox, oy))
    return np.asarray(full) > 127


def creature_faces(rgb, kind, box, seed=0):
    """A couple of soft eyes (and maybe a smile) so the cloud-creature is readable."""
    x0, y0, x1, y1 = [int(v) for v in box[:4]]
    bw, bh = max(8, x1 - x0), max(8, y1 - y0)
    tile = Tile(bw + 20, bh + 20)
    # Eyes sit near the head of each silhouette.
    heads = {
        "zebra": (0.82, 0.28), "catcher": (0.58, 0.22), "tiger": (0.78, 0.32), "parrot": (0.68, 0.28),
        "shark": (0.78, 0.48), "crab": (0.5, 0.2), "bat": (0.5, 0.38), "stingray": (0.5, 0.35),
        "whale": (0.82, 0.45), "sheep": (0.78, 0.4), "fish": (0.8, 0.48), "dragon": (0.82, 0.4),
    }
    hx, hy = heads.get(kind, (0.7, 0.35))
    cx, cy = 10 + hx * bw, 10 + hy * bh
    r = max(5.5, min(bw, bh) * 0.048)
    for dx in ((-1.6 * r, 0) if kind != "crab" else (-2.8 * r, 0), (1.6 * r, 0) if kind != "crab" else (2.8 * r, 0)):
        ex, ey = cx + dx[0], cy + dx[1] - (2.8 * r if kind == "crab" else 0)
        tile.circle(ex, ey, r * 1.5, C("#7A6AA8"))
        tile.circle(ex, ey, r, C("#3A2A5A"))
        tile.circle(ex - r * 0.3, ey - r * 0.3, r * 0.35, C("#FFFFFF"))
    if kind in ("zebra", "sheep", "whale", "parrot"):
        tile.line([(cx - r * 1.4, cy + r * 2.2), (cx, cy + r * 2.8), (cx + r * 1.4, cy + r * 2.2)], C("#7A6AA8"), max(2.0, r * 0.45))
    paste(rgb, tile.done(), x0 - 10, y0 - 10)



def paint_journey_vignettes(rgb, solid, storm_zone, platform_clouds, X, Y, H, W):
    """Smaller sky clouds shaped like journey landmarks — memories floating between platforms."""
    vignette = np.zeros_like(solid)
    rng = random.Random(133)
    taken = []
    x = 400
    i = 0
    while x < W - 160:
        kind = JOURNEY_VIGNETTES[i % len(JOURNEY_VIGNETTES)]
        bw = rng.randint(110, 175)
        bh = rng.randint(85, 140)
        placed = False
        for _try in range(12):
            # Upper and mid sky — above the usual walk line, in open air.
            y = rng.randint(24, 240)
            if y + bh >= H - 40:
                continue
            patch = solid[y:y + bh, x:x + bw]
            storm = storm_zone[y:y + bh, x:x + bw]
            plats = platform_clouds[y:y + bh, x:x + bw]
            if patch.size == 0 or patch.mean() > 0.18 or storm.mean() > 0.2 or plats.mean() > 0.28:
                continue
            if any(abs(x - tx) < 95 and abs(y - ty) < 60 for tx, ty in taken):
                continue
            box = (x, y, x + bw, y + bh)
            mask = creature_cloud_mask(kind, box, H, W, seed=900 + i, tight=True)
            open_sky = ~solid & ~storm_zone
            # Prefer open air; allow a little overlap so silhouettes aren't clipped to mush.
            bit = mask & open_sky & ~shrink(platform_clouds, 4)
            if bit.sum() < 120:
                continue
            vignette |= bit
            taken.append((x, y))
            placed = True
            break
        # Often a second smaller memory nearby — denser storytelling in the sky.
        if placed and rng.random() < 0.55:
            kind2 = JOURNEY_VIGNETTES[(i + 5) % len(JOURNEY_VIGNETTES)]
            bw2, bh2 = rng.randint(70, 110), rng.randint(55, 90)
            y2 = rng.randint(18, 160)
            x2 = x + rng.randint(30, 100)
            if x2 + bw2 < W and y2 + bh2 < H:
                box2 = (x2, y2, x2 + bw2, y2 + bh2)
                mask2 = creature_cloud_mask(kind2, box2, H, W, seed=1400 + i, tight=True)
                open_sky = ~solid & ~storm_zone & ~vignette
                vignette |= mask2 & open_sky
        x += rng.randint(115, 175)
        i += 1
    vignette = blur(vignette.astype(np.float32), 1.1) > 0.32
    # Softer than big platforms, but crisp enough to read as journey memories.
    paint_cloud_shape(rgb, vignette, "#FFFFFF", "#E8D0F6", "#9A78C8", depth=13)
    return vignette


def paint_cloud():
    solid, pit, leave, blue = read_masks("cloud_block_map_675_9817.png")
    original = original_art("cloud_color_map_675_9817.png")
    X, Y, H, W = grids(solid)

    # The family's sunset: night blue at the top through purple and red to gold, now a smooth blend.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#15108A"), (0.2, "#2A1496"), (0.42, "#7A148C"), (0.62, "#C2145E"), (0.76, "#EA2A2A"),
                (0.88, "#FF8A14"), (1, "#FFE24A")])
    for i, sx in enumerate(range(700, W, 1700)):
        rays(rgb, X, Y, sx, H + 260, 0.3, 700, 111 + i, rgbf("#FFE9A0"), span=(-math.pi + 0.5, -0.5), count=10)
    ridges(rgb, Y, W, 117, [(628, 46, "#FF6A3A", 0.45), (650, 30, "#FFB04A", 0.5), (668, 16, "#FFE9A0", 0.55)], seg=(50, 160))

    # Where the clouds are in the original drawing: anything white or grey against the coloured sky.
    low = original.min(axis=2)
    drawn = blur((low > 128).astype(np.float32), 2.5) > 0.5
    storm = pit & (Y < 400)
    storm_zone = blur(storm.astype(np.float32), 45) > 0.02
    rain_zone = X >= 9060
    start_zone = X < 420
    raw = drawn & ~storm_zone & ~rain_zone
    for x0, y0, x1, y1, area in components(raw, 1):
        if low[y0:y1, x0:x1][raw[y0:y1, x0:x1]].max() < 225:
            raw[y0:y1, x0:x1] = False            # the grey fringe of a storm cloud, not a white cloud
    blobs = sorted(components(raw, 200), key=lambda b: b[0])
    shapes = blur((solid & start_zone).astype(np.float32), 4) > 0.5
    for i, box in enumerate(blobs):
        kind = CLOUD_CREATURES[i % len(CLOUD_CREATURES)]
        # Fit the creature into a slightly taller box so ears, fins, and wings can read.
        x0, y0, x1, y1, area = box
        tall = (x0, max(0, y0 - int((y1 - y0) * 0.15)), x1, min(H, y1 + int((y1 - y0) * 0.08)), area)
        mask = creature_cloud_mask(kind, tall, H, W, seed=200 + i)
        # Mostly the familiar cloud, with a soft hint of a journey shape in its outline.
        local = (X >= box[0] - 30) & (X <= box[2] + 30) & (Y >= box[1] - 30) & (Y <= box[3] + 30)
        core = raw & local
        hint = mask & local
        shapes |= blur((core | (hint & ~shrink(core, 10))).astype(np.float32), 3.5) > 0.42

    scatter_sparkles(rgb, ~grow(shapes | storm_zone, 12) & (Y < 250) & (Y > 6) & (X > 8) & (X < W - 8), W // 26, 118, (2, 7),
                     ("#FFFFFF", "#FFE9A0", "#D8C8FF"), 0.9)

    paint_cloud_shape(rgb, shapes, "#FFFFFF", "#F4BEDC", "#A078D8", depth=20)
    # Journey vignettes in the open sky — meadow, volcano, ice, moon, ruby, sun, sea, home…
    paint_journey_vignettes(rgb, solid, storm_zone, shapes, X, Y, H, W)

    # The red stripe inside one of the family's clouds, kept as drawn where it still lands on a body.
    for x0, y0, x1, y1, area in components(shapes, 4000):
        box = (slice(max(0, y0 - 4), y1 + 4), slice(max(0, x0 - 4), x1 + 4))
        inner = holes(shapes[box])
        part = original[box]
        red = inner & (part[..., 0] > 180) & (part[..., 1] < 90) & (part[..., 2] < 90)
        if red.sum() > 300:
            red = blur(grow(red, 2).astype(np.float32), 1.5) > 0.5
            region = rgb[box]
            comp(region, rgbf("#B00E2A"), aa(grow(red, 2)))
            comp(region, rgbf("#F2243C"), aa(red))
            comp(region, rgbf("#FF7A88"), aa(shrink(red, 3) & np.roll(shrink(red, 3), 5, axis=1)) * 0.6)

    # Storm clouds are the pits: dark and billowing, with a faint beastly outline. Lightning is in the game.
    heavy = storm_shape(blur(grow(storm, 5).astype(np.float32), 5) > 0.5, 119)
    for i, box in enumerate(sorted(components(heavy, 500), key=lambda b: b[0])):
        hint = creature_cloud_mask("tiger" if i % 2 == 0 else "whale", box, H, W, seed=400 + i)
        heavy |= blur((hint & (X >= box[0]) & (X <= box[2]) & (Y >= box[1]) & (Y <= box[3])).astype(np.float32), 4) > 0.55
    heavy = storm_shape(heavy, 121)
    glow_ring = blur(heavy.astype(np.float32), 22)
    rgb += np.array((70, 70, 20), np.float32) * (np.clip(glow_ring * 1.6, 0, 1) * (1 - aa(heavy)))[..., None]
    paint_cloud_shape(rgb, heavy, "#6E6E9C", "#33335E", "#1B1B40", depth=30)
    rng = random.Random(120)
    ys, xs = np.nonzero(shrink(heavy, 52))
    lumps = Image.new("L", (W, H), 0)
    draw = ImageDraw.Draw(lumps)
    for _ in range(len(xs) // 9000):
        i = rng.randrange(len(xs))
        rx, ry = rng.uniform(46, 74), rng.uniform(26, 38)
        draw.ellipse([xs[i] - rx, ys[i] - ry, xs[i] + rx, ys[i] + ry], fill=255)
    lumps = blur(np.asarray(lumps, np.float32) / 255, 5)
    under = np.roll(lumps, 12, axis=0)
    comp(rgb, rgbf("#3C3C68"), np.clip(under - lumps, 0, 1) * 0.8)
    comp(rgb, rgbf("#8585B2"), np.clip(lumps - np.roll(lumps, 9, axis=0), 0, 1) * 0.8)
    # The way out: a soft rain-whale hint, and its blue rain.
    rain_cloud = np.zeros_like(solid)
    drops = []
    for x0, y0, x1, y1, area in components(leave, 30):
        if area > 5000:
            rain_cloud[y0:y1, x0:x1] |= leave[y0:y1, x0:x1]
        else:
            drops.append(((x0 + x1) / 2, (y0 + y1) / 2, max(7.0, min(16.0, (area ** 0.5) * 0.55))))
    rain_cloud = shrink(grow(rain_cloud | (drawn & rain_zone & (Y < 300) & ~storm_zone), 14), 10)
    rain_cloud = blur((rain_cloud | holes(rain_cloud)).astype(np.float32), 11) > 0.5
    ys, xs = np.nonzero(rain_cloud)
    if len(xs):
        rain_box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        hint = creature_cloud_mask("whale", rain_box, H, W, seed=600)
        rain_cloud = blur((rain_cloud | (hint & ~shrink(rain_cloud, 12))).astype(np.float32), 4) > 0.4
    for i, (cx, cy, size) in enumerate(drops):
        tile = raindrop(size, i)
        paste(rgb, tile, cx - tile.width / 2, cy - tile.height / 2)
    paint_cloud_shape(rgb, rain_cloud, "#FFFFFF", "#C9D4FF", "#8FA6EE", depth=34)
    return rgb


# ---------------------------------------------------------------- night jungle

LEAF_GREENS = ("#A8F070", "#8CE868", "#38C9A0", "#C9F78A")


def vine(length, seed):
    rng = random.Random(seed)
    tile = Tile(60, length + 4)
    sway, phase = rng.uniform(4, 9), rng.uniform(0, 6)
    pts = [(30 + sway * math.sin(y / 38.0 + phase), y) for y in range(0, int(length) + 1, 6)]
    tile.line(pts, C("#125F2C"), 4.4)
    tile.line(pts, C("#35B24E"), 2.0)
    for i, (x, y) in enumerate(pts[2::4]):
        side = 1 if i % 2 else -1
        pts_leaf, spine = leaf_points(x, y, side * 0.85, 0.5, rng.uniform(13, 19), 5.5, (0, 0.6))
        tile.poly(pts_leaf, C("#125F2C"))
        inner, _ = leaf_points(x + side, y + 0.6, side * 0.85, 0.5, 13, 3.8, (0, 0.6))
        tile.poly(inner, C(rng.choice(LEAF_GREENS)))
    return tile.done()


def paint_bush(rgb, mask, seed):
    """A leafy mound over any solid shape, in the same greens as the tree tops."""
    rng = random.Random(seed)
    H, W = mask.shape
    shape = blur(grow(mask, 5).astype(np.float32), 4) > 0.5
    depth = depth_below_top(shape)
    color = ramp(depth / 110, [(0, "#62D45A"), (0.2, "#35B24E"), (1, "#1F8A3E")])
    color *= (0.94 + 0.12 * noise(H, W, seed, 40, 3))[..., None]
    rim = np.clip(1 - (blur(shape.astype(np.float32), 1.6) - 0.5) * 4, 0, 1)
    comp(color, rgbf("#125F2C"), rim * 0.9)
    comp(rgb, color, aa(shape, 1.0))
    top = np.where(shape.any(axis=0), shape.argmax(axis=0), -1)
    cols = np.flatnonzero(top >= 0)
    circles = []
    x = int(cols[0]) + 10
    while x < cols[-1] - 10:
        r = rng.uniform(20, 32)
        circles.append((x, top[x] + r * 0.72, r))
        x += int(r * rng.uniform(1.0, 1.5))
    for cx, cy, r in circles:
        tile = Tile(r * 2 + 6, r * 2 + 6)
        tile.circle(r + 3, r + 3, r + 1.8, C("#125F2C"))
        tile.circle(r + 3, r + 3, r, C("#1F8A3E"))
        tile.circle(r + 3 - r * 0.03, r + 3 - r * 0.11, r * 0.87, C("#35B24E"))
        tile.circle(r + 3 - r * 0.24, r + 3 - r * 0.32, r * 0.42, C("#62D45A"))
        image = np.asarray(tile.done()).copy()
        x0, y0 = int(round(cx - r - 3)), int(round(cy - r - 3))
        sub_shape = shape[max(0, y0):y0 + image.shape[0], max(0, x0):x0 + image.shape[1]]
        keep = np.zeros(image.shape[:2], bool)
        keep[max(0, -y0):max(0, -y0) + sub_shape.shape[0], max(0, -x0):max(0, -x0) + sub_shape.shape[1]] = sub_shape
        rows = np.arange(image.shape[0])[:, None] + y0
        image[..., 3] = np.where(keep | (rows < cy - r * 0.3), image[..., 3], 0)
        paste(rgb, Image.fromarray(image), x0, y0)
    ys, xs = np.nonzero(shrink(shape, 8))
    for _ in range(int(shape.sum() / 700)):
        i = rng.randrange(len(xs))
        tilt = rng.uniform(-2.4, -0.7)
        size = rng.uniform(8, 14)
        leaf = Tile(size * 2 + 6, size * 2 + 6)
        pts, _ = leaf_points(size + 3, size + 3, math.cos(tilt), math.sin(tilt), size, 3.0)
        leaf.poly(pts, C(rng.choice(LEAF_GREENS)))
        paste(rgb, leaf.done(), xs[i] - size - 3, ys[i] - size - 3)


def firefly(r):
    tile = Tile(r * 8, r * 8)
    c = r * 4
    for k in range(6, 0, -1):
        tile.circle(c, c, r * (1 + k * 0.5), C("#E8FF7A", 16))
    tile.circle(c, c, r, C("#F4FFB0"))
    return tile.done()


def full_moon(rgb, X, Y, mx, my, radius):
    """The moon over the jungle, with its halo and three craters."""
    d = np.sqrt((X - mx) ** 2 + (Y - my) ** 2)
    comp(rgb, rgbf("#BFE0FF"), np.exp(-(d / (radius * 3.5)) ** 2) * 0.5)
    comp(rgb, ramp(d / radius, [(0, "#FFFEEA"), (0.7, "#FFF6C4"), (1, "#F4E49A")]), np.clip(radius - d + 0.5, 0, 1))
    for dx, dy, r in ((-22, -18, 13), (22, 20, 9), (10, -30, 6)):
        size = r * radius / 60
        crater = np.sqrt((X - mx - dx * radius / 60) ** 2 + (Y - my - dy * radius / 60) ** 2)
        comp(rgb, rgbf("#EAD88C"), np.clip(size - crater + 0.5, 0, 1) * 0.55)


def paint_jungle():
    solid, pit, leave, blue = read_masks("jungle_level_blockmap_new_realign.png")
    X, Y, H, W = grids(solid)
    # The floor line, carried straight on underneath the leafy hill that stands on it.
    base = rooted(solid[:900])
    raw = np.where(base.any(axis=0), base.argmax(axis=0), 0)
    flat = raw > np.median(raw) - 40
    floor_top = np.interp(np.arange(W), np.flatnonzero(flat), raw[flat]).astype(np.float32)
    ground = Y >= floor_top[None, :]

    # Everything else that is solid is a tree top to run along, apart from the tall leafy hill.
    rest = solid & ~ground & (Y > 60) & (X > 52) & (X < 8700)
    platforms, hill = [], np.zeros_like(solid)
    for box in components(rest, 200):
        x0, y0, x1, y1 = box[:4]
        if y1 - y0 < 150 and y1 < floor_top[x0] - 60:
            platforms.append(box)
        else:
            hill[y0:y1, x0:x1] |= rest[y0:y1, x0:x1]

    # Night sky through the trees: deep blue above, a teal glow low down, moon, stars, far jungle.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32), [(0, "#0A1248"), (0.35, "#12306E"), (0.62, "#16566E"), (0.8, "#1B6E5E"), (1, "#1B6E5E")])
    scatter_sparkles(rgb, (Y > 40) & (Y < 520) & (X > 10) & (X < W - 10) & np.ones((1, W), bool), W // 22, 131, (2, 6),
                     ("#FFFFFF", "#CFE4FF", "#FFF2B0"), 0.85)
    full_moon(rgb, X, Y, 840.0, 150.0, 60.0)
    for i, sx in enumerate(range(840, W - 900, 1500)):
        rays(rgb, X, Y, sx, -160 if i else 150, 0.3, 780, 132 + i, rgbf("#CFE8FF"), count=9)
    ridges(rgb, Y, W, 139, [(560, 170, "#123E72", 0.9), (650, 120, "#135A70", 0.92), (735, 70, "#177262", 0.95)],
           seg=(50, 170), plants=("hazeteal", "teal", "green"))

    # Zebraville's warm light at the end of the path.
    gx, gy = W - 520.0, 520.0
    glow_d = np.sqrt(((X - gx) / 760) ** 2 + ((Y - gy) / 560) ** 2)
    comp(rgb, rgbf("#D8C85A"), np.clip(1 - glow_d, 0, 1) ** 1.4 * 0.75)
    rays(rgb, X, Y, W + 60, 140, 0.55, 900, 140, rgbf("#FFF2B0"), span=(math.pi * 0.6, math.pi * 0.95), count=14)

    rng = random.Random(141)
    for _ in range(W // 55):
        r = rng.uniform(1.6, 3.2)
        paste(rgb, firefly(r), rng.uniform(60, W - 400) - r * 4, rng.uniform(140, 790) - r * 4, rng.uniform(0.5, 1))

    # Trunks under the wide tree tops; the small leaf clumps hang on vines.
    pal = ("#8A3F16", "#E88A3C", "#C96A28", "#F6B066")
    for i, (x0, y0, x1, y1, _) in enumerate(platforms):
        w = x1 - x0
        if w >= 180:
            count = 2 if w > 400 else 1
            for k in range(count):
                cx = int(x0 + w * (k + 0.5) / count)
                trunk(rgb, cx, y0 + 20, floor_top[cx] + 10, min(150, max(64, w * 0.4 / count + 30)), pal, 150 + i * 3 + k)
        else:
            tile = vine(y0 + 12, 170 + i)
            paste(rgb, tile, (x0 + x1) / 2 - 30, 0)
    trunk(rgb, 14, -10, floor_top[14] + 10, 70, pal, 149)

    # Ground: warm soil with a grassy top.
    soil = ramp((Y - floor_top[None, :]) / 240, [(0, "#E07C34"), (0.25, "#C4602A"), (1, "#84401F")])
    patch = noise(H, W, 142, cell=110, octaves=2)
    poster = blur(np.digitize(patch, [0.42, 0.55, 0.68]) / 3.0, 1.3) * 2 - 1
    soil *= (1 + 0.07 * poster + 0.13 * crumple(H, W, 143))[..., None]
    gdepth = Y - floor_top[None, :] + 1
    n2 = noise(1, W, 144, cell=42, octaves=3)[0]
    band = 18 + 9 * np.abs(np.sin(np.arange(W) / 15.0 + 6 * n2)) + 7 * n2
    grass = ramp(gdepth / band[None, :], [(0, "#C8F76E"), (0.2, "#7BE052"), (0.65, "#3FC04A"), (1, "#229446")])
    lip = np.clip(1 - (gdepth - band[None, :]) / 9, 0, 1) * (gdepth > band[None, :])
    soil *= (1 - 0.3 * lip)[..., None]
    comp(soil, grass, np.clip(band[None, :] - gdepth + 0.5, 0, 1))
    comp(rgb, soil, np.clip(gdepth, 0, 1))
    for _ in range(W // 30):
        lx, ly = rng.uniform(0, W), rng.uniform(40, 250)
        size = rng.uniform(9, 17)
        tilt = rng.uniform(0, math.tau)
        leaf = Tile(size * 2 + 6, size * 2 + 6)
        pts, spine = leaf_points(size + 3, size + 3, math.cos(tilt), math.sin(tilt), size, size * 0.34)
        leaf.poly(pts, C(rng.choice(("#A84E22", "#9A4A20", "#4FA83E", "#6CC04A"))))
        leaf.line(spine[1:8], C("#E8A05A", 150), 0.9)
        paste(rgb, leaf.done(), lx - size - 3, floor_top[int(lx)] + ly - size - 3, 0.8)

    x = 90.0
    while x < W - 230:
        xi = int(x)
        kind = rng.choice(("tuft", "tuft", "green", "teal", "lime", "purple", "bloom", "coral"))
        base = floor_top[xi] + 5
        if kind == "tuft":
            paste_base(rgb, tuft(rng.uniform(14, 24), rng.randrange(10 ** 6)), xi, base)
        elif kind == "coral":
            paste_base(rgb, coral(rng.uniform(15, 24), rng.randrange(10 ** 6)), xi, base + 2)
        elif kind == "bloom":
            paste_base(rgb, coral(rng.uniform(14, 22), rng.randrange(10 ** 6), ("#A04BF0", "#D2A2FF"), "#FFE14A", "#F0A01E",
                                  "#FFF6B8"), xi, base + 2)
        else:
            paste_base(rgb, frond(rng.choice((1, 1, 1.5)) * rng.uniform(34, 64), rng.uniform(-0.7, 0.7), kind,
                                  rng.randrange(10 ** 6)), xi, base)
        x += rng.uniform(40, 150)

    # The leafy hill and the tree tops Momo runs along.
    if hill.any():
        paint_bush(rgb, hill, 145)
    for i, box in enumerate(platforms):
        canopy(rgb, box, 300 + i)

    # Leaves along the top of the screen, with vines hanging down.
    x = -30
    while x < W:
        w = rng.randint(190, 320)
        canopy(rgb, (x, -44, x + w, rng.randint(6, 34)), 600 + x)
        x += w - 26
    for i in range(W // 420):
        vx = rng.uniform(60, W - 60)
        if not any(b[0] - 40 < vx < b[2] + 40 for b in platforms):
            paste(rgb, vine(rng.uniform(70, 190), 700 + i), vx - 30, 18)

    # The gate to Zebraville: the striped post and the family's greeting.
    gx0, gy0 = 8726, 495
    gy1 = int(floor_top[gx0 + 40]) + 6
    post = Tile(W - gx0 + 4, gy1 - gy0)
    pw, ph = W - gx0, gy1 - gy0
    post.poly([(0, 0), (pw, 0), (pw, ph), (0, ph)], C("#5A2E12"))
    post.poly([(3, 3), (pw, 3), (pw, ph), (3, ph)], C("#D08A3A"))
    grain = random.Random(146)
    for k in range(0, ph, 7):
        post.line([(4, k + grain.uniform(-2, 2)), (pw * 0.5, k + grain.uniform(-3, 3)), (pw, k + grain.uniform(-2, 2))],
                  C(grain.choice(("#B86A22", "#E2A450", "#A85E1E")), 170), grain.uniform(1, 2.6))
    post.poly([(3, 3), (pw, 3), (pw, 17), (3, 17)], C("#16130F"))
    post.poly([(3, 17), (pw, 17), (pw, 44), (3, 44)], C("#FFFFFF"))
    post.poly([(3, 44), (pw, 44), (pw, 58), (3, 58)], C("#16130F"))
    post.poly([(3, 58), (pw, 58), (pw, 63), (3, 63)], C("#5A2E12", 120))
    paste(rgb, post.done(), gx0, gy0)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\verdana.ttf", 43)
    except OSError:
        font = ImageFont.load_default()
    text = Image.new("RGBA", (560, 80), (0, 0, 0, 0))
    ImageDraw.Draw(text).text((8, 8), "Welcome to Zebraville!", font=font, fill=(255, 255, 255, 255),
                              stroke_width=3, stroke_fill=(40, 60, 20, 200))
    paste(rgb, text, 8352, 438)
    return rgb


# ---------------------------------------------------------------- sun

def flame(height, width, lean, colors, seed):
    """One licking flame: an outer tongue with brighter tongues inside it. `colors` runs from the outside in."""
    rng = random.Random(seed)
    tile = Tile(width * 2.4, height + 6)
    cx, base = width * 1.2, height + 6
    curl = rng.uniform(0.7, 1.3)
    for k, color in enumerate(colors):
        scale = 1 - 0.3 * k
        left, right = [], []
        for i in range(25):
            t = i / 24
            mid = cx + lean * width * 0.9 * math.sin(t * math.pi * curl) * t
            half = width / 2 * scale * math.sqrt(1 - t) * (1 + 0.5 * math.sin(t * math.pi))
            y = base - t * height * scale
            left.append((mid - half, y))
            right.append((mid + half, y))
        tile.poly(left + right[::-1], color)
    return tile.done()


def flame_row(rgb, W, base, seed, heights, colors, step, alpha):
    """A row of flames standing along the horizon."""
    rng = random.Random(seed)
    x = rng.uniform(0, step)
    while x < W:
        height = rng.uniform(*heights)
        tile = flame(height, height * rng.uniform(0.3, 0.42), rng.uniform(-1, 1), colors, rng.randrange(10 ** 6))
        paste_base(rgb, tile, x, base, alpha)
        x += rng.uniform(0.5, 1.5) * step


def flare_loop(rx, ry, seed):
    """A loop of fire arching up off the Sun, as solar flares do."""
    rng = random.Random(seed)
    tile = Tile(rx * 2 + 60, ry + 40)
    cx, base = rx + 30, ry + 40
    lean = rng.uniform(-0.25, 0.25)
    pts = [(cx + math.cos(math.radians(a)) * rx + lean * math.sin(math.radians(a)) * ry,
            base - math.sin(math.radians(a)) * ry) for a in range(0, 181, 4)]
    for color, alpha, width in (("#FF8A3C", 80, 40), ("#FFB84A", 130, 26), ("#FFE98A", 200, 14), ("#FFFDE0", 235, 6)):
        tile.line(pts, C(color, alpha), width)
    return tile.done().filter(ImageFilter.GaussianBlur(1.6))


def paint_sun():
    solid, pit, leave, blue = read_masks("sun_block_map_675_9817.png")
    X, Y, H, W = grids(solid)
    # The surface is the solid that reaches the bottom, with the wall at the start and the step up to the heart.
    # The rest are the Sun's own rays, sticking out of its heart at the far end.
    ground = (rooted(solid) & (Y >= 452)) | (solid & (X < 52))
    beams = solid & ~ground
    floor_top = np.where(ground[300:].any(axis=0), ground[300:].argmax(axis=0) + 300, H).astype(np.float32)
    horizon = float(np.median(floor_top))

    # The Sun's sky, as the family painted it: bright yellow above, warming to pink at the horizon.
    rgb = ramp(np.clip(Y / horizon, 0, 1) * np.ones((1, W), np.float32),
               [(0, "#FFF46E"), (0.4, "#FFDC4A"), (0.72, "#FFAC5A"), (1, "#FF8E8E")])
    comp(rgb, rgbf("#FFFDE0"), np.clip((noise(H, W, 181, 240, 3) - 0.5) * 3.2, 0, 1) * 0.45)
    rng = random.Random(182)
    lights = Tile(W, 470)
    for _ in range(W // 110):
        r = rng.uniform(14, 64)
        lights.circle(rng.uniform(0, W), rng.uniform(0, 470), r, C(rng.choice(("#FFFFFF", "#FFFBD0", "#FFE27A")), rng.randint(22, 46)))
    paste(rgb, lights.done(), 0, 0)

    # Far-off flames and flares along the horizon.
    x = 520.0
    while x < W - 900:
        tile = flare_loop(rng.uniform(90, 200), rng.uniform(150, 290), rng.randrange(10 ** 6))
        paste_base(rgb, tile, x, horizon + 24, 0.75)
        x += rng.uniform(1100, 2100)
    flame_row(rgb, W, horizon + 8, 183, (120, 230), (C("#FFF3A8"), C("#FFFBD8")), 150, 0.55)
    flame_row(rgb, W, horizon + 8, 185, (70, 140), (C("#FFB84A"), C("#FFD86A"), C("#FFF3A8")), 84, 0.7)
    flame_row(rgb, W, horizon + 8, 187, (30, 66), (C("#FF8A4A"), C("#FFB24A"), C("#FFE27A")), 44, 0.8)
    comp(rgb, rgbf("#FFF6B0"), np.exp(-np.clip(horizon - Y, 0, None) / 26) * 0.6 * np.ones((1, W), np.float32))
    embers = Tile(W, 520)
    for _ in range(W // 18):
        ex, ey, r = rng.uniform(0, W), 520 - 500 * rng.random() ** 1.8, rng.uniform(1.2, 3.4)
        embers.circle(ex, ey, r * 1.9, C("#FF8A1F", 70))
        embers.circle(ex, ey, r, C(rng.choice(("#FFF6B8", "#FFFFFF", "#FFD23C")), 230))
    paste(rgb, embers.done(), 0, 0)

    # The way out: a planar tear toward Earth, edged in white-hot sunfire.
    ys, xs = np.nonzero(leave)
    left = float(xs.min())
    cy = float(ys[xs == xs.min()].mean())
    radius = 430.0                                # the heart is a huge disc; only its near side is in the level
    cx = left + radius
    d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
    comp(rgb, rgbf("#FFFDE0"), np.exp(-(np.clip(d - radius, 0, None) / 200) ** 2) * 0.75)
    rays(rgb, X, Y, cx, cy, 0.7, 900, 189, rgbf("#FFFFFF"), span=(math.pi * 0.56, math.pi * 0.98), count=14)
    rays(rgb, X, Y, cx, cy, 0.7, 900, 190, rgbf("#FFFFFF"), span=(-math.pi * 0.98, -math.pi * 0.56), count=14)
    lick = noise(H, W, 191, 30, 3)
    fringe = np.clip((blur(leave.astype(np.float32), 16) - 0.3 + 0.5 * (lick - 0.5)) * 9, 0, 1)
    comp(rgb, ramp(blur(leave.astype(np.float32), 16) * 2, [(0, "#FF8A1F"), (0.6, "#FFC21F"), (1, "#FFF2A6")]), fringe)
    heart = ramp(d / radius, [(0, "#FFFFFF"), (0.6, "#FFFEEA"), (0.82, "#FFF6A6"), (0.94, "#FFDC4A"), (1, "#FFB82C")])
    bands = 0.5 + 0.5 * np.sin(noise(H, W, 192, 52, 3) * 26 + d * 0.05)
    comp(heart, rgbf("#FFE27A"), (1 - bands) * 0.3 * np.clip((d / radius - 0.45) * 2, 0, 1))
    # Meadow / sky of Earth glimpsed through a jagged rift in the sun's heart.
    tear_x = left + 90
    tear = leave & (X < tear_x + 220) & (X > tear_x - 40)
    jagged = np.abs((X - tear_x) - 18 * np.sin(Y / 28.0) - 10 * np.sin(Y / 11.0)) < (22 + 16 * np.sin(Y / 19.0))
    rift = tear & jagged
    earth = ramp(np.clip((Y - (cy - 180)) / 360.0, 0, 1) * np.ones((1, W), np.float32),
                 [(0, "#7EC8FF"), (0.35, "#B8E8FF"), (0.55, "#8FCF6A"), (0.75, "#5AAA3A"), (1, "#E8D878")])
    comp(heart, earth, aa(rift) * 0.92)
    # Hot white lip around the tear.
    lip = grow(rift, 6) & ~rift & leave
    comp(heart, rgbf("#FFFFFF"), aa(lip) * 0.85)
    comp(heart, rgbf("#7EC8FF"), aa(grow(rift, 18) & ~grow(rift, 6) & leave) * 0.35)
    comp(rgb, heart, aa(leave, 1.2))
    scatter_sparkles(rgb, grow(leave, 46) & ~shrink(leave, 30) & (Y < horizon - 10), 40, 193, (5, 13), ("#FFFFFF", "#FFFBD0"), 1.0)
    scatter_sparkles(rgb, rift, 18, 196, (4, 9), ("#FFFFFF", "#B8E8FF", "#C8F090"), 1.0)

    # The surface: boiling gold and orange, bubbling with light.
    depth = depth_below_top(ground)
    depth = np.where(ground & (X < 48), (48 - X) + np.clip(Y - horizon, 0, None), depth)
    body = ramp(depth / 150, [(0, "#FFFBD0"), (0.04, "#FFE45C"), (0.3, "#FFAA24"), (0.75, "#F7691C"), (1, "#E8481C")])
    bands = 0.5 + 0.5 * np.sin(noise(H, W, 194, 90, 3) * 20 + Y * 0.04)
    comp(body, rgbf("#FFF2A6"), bands ** 2 * 0.26)
    comp(body, rgbf("#E7360A"), (1 - bands) ** 2 * 0.1)
    comp(rgb, body, aa(ground))
    top = int(floor_top.max()) + 4
    bubbles = Tile(W, H - top)
    for _ in range(W // 16):
        r = rng.choice((1, 1, 1, 2.4)) * rng.uniform(5, 22)
        bx, by = rng.uniform(52, W), rng.uniform(r + 2, H - top + r * 0.5)
        bubbles.circle(bx, by, r, C("#FFF6B0", 46))
        bubbles.circle(bx, by, r * 0.68, C("#FFFBD0", 70))
        bubbles.circle(bx - r * 0.1, by - r * 0.12, r * 0.36, C("#FFFFFF", 150))
    paste(rgb, bubbles.done(), 0, top)

    # Fireballs high in the sky.
    for i, (x0, y0, x1, y1, area) in enumerate(components(pit, 5)):
        bx, by, r = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 0.5
        halo = np.exp(-(((X[:, x0 - 90:x1 + 90] - bx) ** 2 + (Y[:y1 + 90] - by) ** 2) / (r * 2.1) ** 2))
        comp(rgb[:y1 + 90, x0 - 90:x1 + 90], rgbf("#FF7A1F"), halo * 0.6)
        tile = fireball(r, 500 + i)
        paste(rgb, tile, bx - tile.width / 2, by - tile.height / 2)

    # The solid sunbeams: thick bars of gold you can stand on.
    m = beams.astype(np.float32)
    gold = ramp(np.clip((blur(m, 16) - 0.5) * 2, 0, 1), [(0, "#FFFBD0"), (0.45, "#FFE14A"), (1, "#FFC01F")])
    soft = blur(m, 3.5)
    below = np.roll(soft, -8, axis=0)
    below[-8:] = 1
    above = np.roll(soft, 8, axis=0)
    above[:8] = 1
    comp(gold, rgbf("#FF9A1F"), np.clip(1 - below * 1.3, 0, 1) * 0.7)
    comp(gold, WHITE, np.clip(1 - above * 1.3, 0, 1) * 0.7)
    comp(gold, rgbf("#C4520F"), np.clip(1 - (blur(m, 1.6) - 0.5) * 4.5, 0, 1) * 0.95)
    comp(rgb, gold, aa(grow(beams, 1), 1.0))
    scatter_sparkles(rgb, shrink(beams, 12), 12, 195, (5, 10))
    return rgb


# ---------------------------------------------------------------- moon base

MOON_INK = "#2A2466"


def oval(tile, cx, cy, rx, ry, fill):
    tile.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=fill)


def panel(tile, x0, y0, x1, y1, radius, fill):
    tile.d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius=radius * SS, fill=fill)


def moon_rock(w, h, seed):
    """A chunky floating moon rock that fills its box, with a few craters."""
    rng = random.Random(seed)
    tile = Tile(w, h)
    r = min(w, h) * 0.3
    panel(tile, 0, 0, w, h, r, C(MOON_INK))
    panel(tile, 2, 2, w - 2, h - 2, r - 2, C("#A29CDA"))
    panel(tile, 2, 2, w - 5, h - 6, r - 2, C("#DEDBF7"))
    tile.line([(r, 4.6), (w - r - 5, 4.6)], C("#FFFFFF"), 2)
    spots = []
    for _ in range(40):
        cr = rng.uniform(3.5, min(w, h) * 0.17)
        cx, cy = rng.uniform(cr + 6, w - cr - 8), rng.uniform(cr + 8, h - cr - 8)
        if all(math.hypot(cx - ox, cy - oy) > cr + orr + 3 for ox, oy, orr in spots):
            spots.append((cx, cy, cr))
        if len(spots) == 3:
            break
    for cx, cy, cr in spots:
        tile.circle(cx + 0.8, cy + 1.1, cr + 0.9, C("#FFFFFF"))
        tile.circle(cx, cy, cr, C("#8983C8"))
        tile.circle(cx + cr * 0.14, cy + cr * 0.2, cr * 0.76, C("#B9B4E6"))
    return tile.done()


def crater(rx, seed):
    """A crater in the moon dust: shadow under the near rim, light on the far lip."""
    ry = rx * random.Random(seed).uniform(0.3, 0.42)
    tile = Tile(rx * 2 + 8, ry * 2 + 10)
    cx, cy = rx + 4, ry + 4
    oval(tile, cx, cy + 1.8, rx + 1.4, ry + 1.2, C("#FFFFFF", 230))
    oval(tile, cx, cy, rx, ry, C("#8680C6"))
    oval(tile, cx + rx * 0.05, cy + ry * 0.3, rx * 0.88, ry * 0.7, C("#B2ACE2"))
    return tile.done()


def fireball(r, seed):
    """A little blazing ball with flames licking round its edge."""
    rng = random.Random(seed)
    tile = Tile(r * 4, r * 4)
    c = r * 2
    for k in range(6, 0, -1):
        tile.circle(c, c, r * (1 + k * 0.15), C("#FF7A0F", 22))
    for _ in range(11):
        angle, dist = rng.uniform(0, math.tau), r * rng.uniform(0.72, 1.0)
        tile.circle(c + math.cos(angle) * dist, c + math.sin(angle) * dist, r * rng.uniform(0.2, 0.38), C("#F2461A"))
    tile.circle(c, c, r * 0.96, C("#E7360A"))
    tile.circle(c, c, r * 0.84, C("#FF7A0F"))
    tile.circle(c - r * 0.1, c - r * 0.1, r * 0.6, C("#FFC21F"))
    tile.circle(c - r * 0.2, c - r * 0.2, r * 0.3, C("#FFF2A6"))
    for _ in range(4):
        angle, dist = rng.uniform(0, math.tau), r * rng.uniform(0.3, 0.7)
        tile.circle(c + math.cos(angle) * dist, c + math.sin(angle) * dist, r * 0.09, C("#FFF6B8"))
    return tile.done()


def starburst(rgb, X, Y, cx, cy, color, seed, size=1.0):
    """One of the big bright stars, with its halo and beams."""
    glow(rgb, X, Y, cx, cy, 80 * size, rgbf(color) * 0.3)
    rays(rgb, X, Y, cx, cy, 0.55, 150 * size, seed, rgbf(color), span=(-math.pi, math.pi), count=16)
    paste(rgb, sparkle(18 * size), cx - 18 * size - 1, cy - 18 * size - 1)


def sun_disc(rgb, X, Y, cx, cy, radius, seed):
    """The Sun itself, close enough to toast a zebra: a boiling disc with flames round its edge."""
    d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
    comp(rgb, rgbf("#FF8A2E"), np.exp(-(d / (radius * 1.8)) ** 2) * 0.55)
    rays(rgb, X, Y, cx, cy, 0.42, radius * 2.4, seed, rgbf("#FFE27A"), span=(math.pi * 0.52, math.pi * 0.96), count=18)
    x0 = max(0, int(cx - radius * 1.5))             # the disc and its flames only need the corner
    region, d = rgb[:, x0:], d[:, x0:]
    h, w = d.shape
    lick = noise(h, w, seed + 1, 30, 3)
    flames = ramp((d - radius) / 52, [(0, "#FFC21F"), (0.45, "#FF7A0F"), (1, "#E7360A")])
    comp(region, flames, np.clip((radius + 6 + 74 * (lick - 0.25) - d) / 5, 0, 1))
    body = ramp(d / radius, [(0, "#FFFBE0"), (0.35, "#FFEC8A"), (0.7, "#FFC634"), (0.92, "#FF961F"), (1, "#FF741F")])
    bands = 0.5 + 0.5 * np.sin(noise(h, w, seed + 2, 52, 3) * 26 + d * 0.05)
    comp(body, rgbf("#FFF8C4"), bands * 0.3)
    comp(body, rgbf("#FF7A0F"), (1 - bands) * 0.22 * np.clip(d / radius, 0, 1))
    comp(region, body, np.clip((radius - d) / 3, 0, 1))
    rng = random.Random(seed + 3)
    left, top = cx - radius, cy - radius
    tile = Tile(radius * 2, radius * 2)
    for _ in range(170):
        angle, dist = rng.uniform(0, math.tau), radius * rng.uniform(0.2, 0.93)
        r = rng.uniform(2, 7)
        px, py = radius + math.cos(angle) * dist, radius + math.sin(angle) * dist
        tile.circle(px, py, r, C("#FFF6B8", 120))
        tile.circle(px - r * 0.15, py - r * 0.15, r * 0.5, C("#FFFFFF", 200))
    paste(rgb, tile.done(), left, top)


def planet_part(rgb, X, Y, cx, cy, reach):
    """The patch of the picture around a planet, with its own distance map."""
    x0, x1 = max(0, int(cx - reach)), min(rgb.shape[1], int(cx + reach))
    y0, y1 = max(0, int(cy - reach)), min(rgb.shape[0], int(cy + reach))
    XX, YY = X[:, x0:x1], Y[y0:y1]
    return rgb[y0:y1, x0:x1], XX, YY, np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)


def paint_earth(rgb, X, Y, cx, cy, r, seed):
    """Home, far away: blue seas, green land, white swirls of cloud."""
    region, XX, YY, d = planet_part(rgb, X, Y, cx, cy, r * 2.4)
    h, w = d.shape
    region += np.array((30, 80, 150), np.float32) * (np.exp(-(d / (r * 1.45)) ** 2) * 0.6)[..., None]
    body = ramp(d / r, [(0, "#49B2F4"), (0.7, "#2C74E8"), (1, "#1E48B4")])
    comp(body, rgbf("#58D27A"), np.clip((noise(h, w, seed, 54, 4) - 0.53) * 12, 0, 1) * 0.95)
    swirl = noise(h, w, seed + 1, 34, 4) + 0.12 * np.sin((YY - cy) / r * 7 + noise(h, w, seed + 2, 60, 2) * 5)
    comp(body, WHITE, np.clip((swirl - 0.58) * 7, 0, 1) * 0.85)
    light = np.clip(0.72 + 0.5 * ((XX - cx) * 0.8 - (YY - cy) * 0.6) / r, 0.3, 1.12)   # the Sun is far off to the right
    body *= light[..., None]
    comp(body, rgbf("#BFE8FF"), np.clip((d / r - 0.86) * 5, 0, 1) * 0.5)
    comp(region, body, np.clip(r - d + 0.5, 0, 1))


def paint_ringed_planet(rgb, X, Y, cx, cy, r, seed):
    region, XX, YY, d = planet_part(rgb, X, Y, cx, cy, r * 2.6)
    tilt = math.radians(-16)

    def ring(start, end):
        tile = Tile(r * 5.2, r * 5.2)
        c = r * 2.6
        for inner, outer, color in ((1.38, 1.62, "#FFD9A0"), (1.68, 1.84, "#F4A6C8"), (1.9, 2.3, "#C9A2F4")):
            pts = []
            for scale, sweep in ((outer, range(start, end + 1, 6)), (inner, range(end, start - 1, -6))):
                for a in sweep:
                    px, py = math.cos(math.radians(a)) * r * scale, math.sin(math.radians(a)) * r * scale * 0.26
                    pts.append((c + px * math.cos(tilt) - py * math.sin(tilt), c + px * math.sin(tilt) + py * math.cos(tilt)))
            tile.poly(pts, C(color, 215))
        paste(rgb, tile.done(), cx - c, cy - c)

    ring(180, 360)                                    # the far half of the rings, behind the planet
    bands = (YY - cy) / r + 0.12 * (XX - cx) / r + 0.1 * noise(d.shape[0], d.shape[1], seed, 40, 3)
    body = ramp(bands * 0.5 + 0.5, [(0, "#FFE2A8"), (0.3, "#FFB68A"), (0.45, "#F48A9A"), (0.6, "#FFC79A"), (0.8, "#E87AA8"),
                                    (1, "#B45AB8")])
    light = np.clip(0.75 + 0.5 * ((XX - cx) * 0.8 - (YY - cy) * 0.6) / r, 0.35, 1.1)
    body *= light[..., None]
    comp(region, body, np.clip(r - d + 0.5, 0, 1))
    ring(0, 180)


def moon_base(rgb, X, Y, roof, leave):
    """The moon base at the end: a solar roof to stand clear of, the lit doorway, and the family's sign and arrow."""
    ys, xs = np.nonzero(leave)
    left, top, right, bottom = int(xs.min()) - 8, int(ys.min()) - 1, int(xs.max()) + 1, int(ys.max()) + 12
    w, h = right - left, bottom - top

    # The wall, with a round airlock door that glows from inside.
    wall = Tile(w, h)
    panel(wall, 0, -20, w + 30, h + 20, 0, C(MOON_INK))
    panel(wall, 3, -20, w + 30, h + 20, 0, C("#E9E6FB"))
    for x in range(3, w, 52):
        wall.line([(x, 0), (x, h)], C("#BBB5E6"), 1.6)
    wall.line([(3, 74), (w, 74)], C("#BBB5E6"), 1.6)
    panel(wall, 3, h - 34, w + 30, h + 20, 0, C("#C5C0EC"))
    door_x, door_r, door_top = 90, 70, 84          # the door is at the near end of the wall, where Momo walks in
    for grow_by, color in ((15, MOON_INK), (12, "#27B9D4"), (3, MOON_INK)):
        wall.circle(door_x, door_top + door_r, door_r + grow_by, C(color))
        panel(wall, door_x - door_r - grow_by, door_top + door_r, door_x + door_r + grow_by, h + 20, 0, C(color))
    wall.line([(door_x - door_r - 8, h), (door_x - door_r - 8, door_top + door_r), (door_x - door_r * 0.75, door_top + door_r * 0.28)],
              C("#8FF0F0"), 2.4)
    wall.circle(door_x, door_top + door_r, door_r, C("#FFE27A"))
    panel(wall, door_x - door_r, door_top + door_r, door_x + door_r, h + 20, 0, C("#FFE27A"))
    for i, x in enumerate(range(14, w - 6, 18)):
        wall.circle(x, 74, 4.6, C(MOON_INK))
        wall.circle(x, 74, 3.2, C(("#FF5A6E", "#FFD23C", "#5FE6A0", "#5FB4FF")[i % 4]))
        wall.circle(x - 0.9, 73, 1.1, C("#FFFFFF"))

    # The family's words, on a lit sign above the door.
    panel(wall, 9, 7, w - 5, 65, 9, C(MOON_INK))
    panel(wall, 12, 10, w - 8, 62, 7, C("#1B1848"))
    try:
        big = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 24 * SS)
        small = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 18 * SS)
    except OSError:
        big = small = ImageFont.load_default()
    middle = (9 + w - 5) / 2 * SS
    wall.d.text((middle, 24 * SS), "Moon base", font=big, fill=C("#8FF6F2"), anchor="mm")
    wall.d.text((middle, 48 * SS), "enter here", font=small, fill=C("#FFE45C"), anchor="mm")
    paste(rgb, wall.done(), left, top)

    # Warm light inside the doorway.
    cx, cy = left + door_x, top + door_top + door_r
    opening = ((np.sqrt((X - cx) ** 2 + (Y - cy) ** 2) < door_r - 1) | ((np.abs(X - cx) < door_r - 1) & (Y >= cy))) & (Y < bottom)
    d = np.sqrt(((X - cx) / door_r) ** 2 + ((Y - (bottom - 30)) / (door_r * 1.7)) ** 2)
    inside_light = ramp(d, [(0, "#FFFFFF"), (0.35, "#FFF7C4"), (0.75, "#FFDF7A"), (1, "#FFC45A")])
    comp(rgb, inside_light, aa(opening))

    # The roof: a tilted solar panel on a metal canopy with a row of lamps.
    m = roof.astype(np.float32)
    canopy_y = int(np.flatnonzero(roof[:, -2])[0])
    metal = ramp((Y - canopy_y) / 20 * np.ones((1, roof.shape[1]), np.float32), [(0, "#F7F5FF"), (0.45, "#CDC9F0"), (1, "#9D97D6")])
    u = X + (Y - canopy_y) * 1.07
    grid = ((u % 22) < 1.6) | ((Y % 18) < 1.6)
    cells = ramp((canopy_y - Y) / 80 + 0.25 * np.sin(u / 22.0), [(0, "#2B3FB4"), (0.5, "#3F66DC"), (1, "#5F9BF4")])
    comp(cells, rgbf("#A9D4FF"), grid * 0.8)
    frame = inside(roof, 4) < 0.55
    body = np.where(((Y < canopy_y) & ~frame)[..., None], cells, metal)
    rim = np.clip(1 - (blur(m, 1.5) - 0.5) * 5, 0, 1) * roof
    comp(body, rgbf(MOON_INK), rim * 0.95)
    comp(rgb, body, aa(roof))
    lamps = Tile(roof.shape[1] - left + 140, 24)
    for i, x in enumerate(range(10, lamps.w, 26)):
        lamps.circle(x, 12, 5.2, C(MOON_INK))
        lamps.circle(x, 12, 3.8, C("#FFE45C" if i % 2 else "#8FF6F2"))
        lamps.circle(x - 1, 11, 1.2, C("#FFFFFF"))
    paste(rgb, lamps.done(), left - 132, canopy_y + 20 - 22)

    # The arrow, hanging from the canopy and pointing at the way in.
    ax, ay = left - 62, canopy_y + 20
    glow(rgb, X, Y, ax, ay + 62, 70, (70, 52, 0), 0.7)
    arrow = Tile(124, 124)
    for x in (44, 80):
        arrow.line([(x, 0), (x, 16)], C("#B9B4E6"), 2.2)
    shape = [(42, 14), (82, 14), (82, 62), (114, 62), (62, 116), (10, 62), (42, 62)]
    arrow.poly(shape, C("#FFD23C"))
    arrow.poly([(62, 116), (114, 62), (96, 62), (62, 98), (28, 62), (10, 62)], C("#FF9A1F"))
    arrow.line([(49, 21), (49, 58)], C("#FFF6B8"), 5)
    arrow.line(shape + shape[:2], C(MOON_INK), 4.4)
    paste(rgb, arrow.done(), ax - 62, ay)


def zebra_flag():
    """A little striped flag planted in the moon dust."""
    tile = Tile(70, 96)
    tile.line([(8, 96), (8, 4)], C(MOON_INK), 5)
    tile.line([(8, 96), (8, 5)], C("#DEDBF7"), 2.2)
    wave = lambda x: 3.2 * math.sin(x / 9.0)
    top = [(10 + x, 8 + wave(x)) for x in range(0, 53, 4)]
    low = [(10 + x, 40 + wave(x)) for x in range(52, -1, -4)]
    tile.poly(top + low, C("#FFFFFF"))
    for x in range(6, 50, 13):
        tile.poly([(10 + x, 8 + wave(x)), (16 + x, 8 + wave(x + 6)), (12 + x, 40 + wave(x + 2)), (6 + x, 40 + wave(x - 4))], C("#1B1848"))
    tile.line(top + low + top[:1], C(MOON_INK), 2.6)
    tile.circle(8, 4, 3.6, C("#FFD23C"))
    return tile.done()


def paint_moon():
    """Moon Base, from the map and the shapes in build_moon_base.py."""
    import paint_moon_world
    return paint_moon_world.paint()


# ---------------------------------------------------------------- lava cave

def paint_cobbles(rgb, mask, seed, heat, underlight):
    """The family's red cobbled rock: rounded stones packed together, with dark cracks between them.

    Where `heat` is high the cracks glow instead. `underlight` is how strongly the lava lights the rock from below.
    """
    H, W = mask.shape
    m = mask.astype(np.float32)
    shade, edge = facets(H, W, seed, 40)
    # Blurring the distance to the nearest crack rounds the corners of the stones, so they read as cobbles.
    dome = blur(np.clip(edge / 14, 0, 1), 2.6)         # 0 in the cracks, rising to 1 on top of each stone
    gy, gx = np.gradient(dome)
    bevel = np.clip(-(gx + gy) * 7, -1, 1)             # each stone is lit from the top left
    color = ramp(np.clip((blur(m, 18) - 0.5) * 2, 0, 1), [(0, "#F4503A"), (0.45, "#D4222C"), (1, "#9E102C")])
    color *= (0.78 + 0.16 * shade + 0.16 * dome + 0.24 * bevel)[..., None]
    crack = np.clip((0.23 - dome) * 12, 0, 1)
    crack *= 1 - 0.65 * np.clip((blur(crack, 5) - 0.5) * 4, 0, 1)   # a wide gap is a sunken stone, not a hole
    comp(color, rgbf("#4A0718"), crack * (1 - heat))
    comp(color, rgbf("#FF8A1F"), np.clip((0.5 - dome) * 3, 0, 1) * 0.55 * heat)
    comp(color, rgbf("#FFE45C"), crack * heat)
    soft = blur(m, 3.5)
    above = np.roll(blur(m, 2), 5, axis=0)
    above[:5] = 1
    below = np.roll(soft, -7, axis=0)
    below[-7:] = 1
    under = np.clip(1 - below * 1.3, 0, 1)
    comp(color, rgbf("#FFC09A"), np.clip(1 - above * 1.3, 0, 1) * 0.75)
    comp(color, rgbf("#FF9A2E"), under * 0.6 * underlight)
    color *= (1 - 0.4 * under * (1 - underlight))[..., None]
    comp(color, rgbf("#3A0614"), np.clip(1 - (blur(m, 1.6) - 0.5) * 4.5, 0, 1) * 0.9)
    comp(rgb, color, aa(grow(mask, 1), 1.0))


def lava_drops(count, seed):
    """Blobs of lava spat up from a pool."""
    rng = random.Random(seed)
    tile = Tile(120, 90)
    for _ in range(count):
        angle, dist = math.radians(rng.uniform(-40, 40)), rng.uniform(14, 80)
        r = rng.uniform(2.5, 7) * (1 - dist / 130)
        px, py = 60 + math.sin(angle) * dist, 88 - math.cos(angle) * dist
        tile.circle(px, py, r + 1.5, C("#E7360A"))
        tile.circle(px, py, r, C("#FF8A14"))
        tile.circle(px - r * 0.2, py - r * 0.2, r * 0.5, C("#FFE45C"))
    return tile.done()


def paint_lava_cave():
    solid, pit, leave, blue = read_masks("lava_cave_w_dropin_block_map_675_6400.png")
    X, Y, H, W = grids(solid)
    lava_line = float(np.flatnonzero(pit.any(axis=1))[-1] - 42)   # the level of the lava pools
    # Momo drops in through a hole in the roof. The map has only a thin lid over it.
    hole = solid & (Y < 16) & (X >= 182) & (X < 318)
    rock = solid & ~hole

    # The cave, as the family painted it: dark above, glowing hotter and hotter down to the lava.
    rgb = ramp(Y / lava_line * np.ones((1, W), np.float32),
               [(0, "#16061C"), (0.3, "#2E0A22"), (0.52, "#6E1026"), (0.68, "#C0281E"), (0.8, "#F2601A"), (0.9, "#FFA826"),
                (0.97, "#FFDC4A"), (1, "#FFF6B0")])
    rgb *= (1 + 0.08 * crumple(H, W, 201, 60))[..., None]
    back, edge = facets(H, W, 202, 120)
    comp(rgb, rgbf("#0E030E"), np.clip(1 - edge / 2.2, 0, 1) * 0.3 * np.clip(1 - Y / 380, 0, 1))
    ridges(rgb, Y, W, 203, [(110, 90, "#1E0718", 0.8), (50, 56, "#0E030E", 0.95)], seg=(24, 80), from_top=True)
    ridges(rgb, Y, W, 204, [(470, 130, "#8E1C22", 0.5), (530, 100, "#6A1220", 0.6), (585, 60, "#4A0C1E", 0.7)], seg=(22, 80))
    haze = np.exp(-np.clip(lava_line - Y, 0, None) / 46) * np.ones((1, W), np.float32)
    comp(rgb, rgbf("#FFE98A"), haze * 0.8)
    comp(rgb, rgbf("#FF9A2E"), np.clip((noise(H, W, 205, 200, 3) - 0.5) * 3, 0, 1) * 0.3 * np.clip((Y - 250) / 250, 0, 1))

    # Light from the hole in the roof, and from the way out at the top right.
    rays(rgb, X, Y, 250, -70, 0.42, 380, 206, rgbf("#DCEBFF"), span=(math.pi * 0.42, math.pi * 0.58), count=7)
    glow(rgb, X, Y, 250, 0, 80, (150, 170, 200), 0.9)
    ys, xs = np.nonzero(leave)
    door_y = float(ys.mean())
    mouth = np.clip((X - (W - 460)) / 460, 0, 1) ** 2 * np.clip((ys.max() + 70 - Y) / 110, 0, 1)
    comp(rgb, rgbf("#FFB84A"), mouth * 0.9)
    comp(rgb, rgbf("#FFF0B0"), mouth ** 3 * 0.8)

    # Embers drifting up, and twinkles in the dark.
    rng = random.Random(209)
    embers = Tile(W, H)
    for _ in range(W // 14):
        ex, ey, r = rng.uniform(0, W), lava_line - (lava_line - 60) * rng.random() ** 2.2, rng.uniform(1.2, 3.2)
        embers.circle(ex, ey, r * 2, C("#FF7A1F", 80))
        embers.circle(ex, ey, r, C(rng.choice(("#FFF6B8", "#FFD23C", "#FFB84A")), 235))
    paste(rgb, embers.done(), 0, 0)
    scatter_sparkles(rgb, ~solid & (Y < 300) & (Y > 40), 110, 210, (2, 6), ("#FFD9A0", "#FFFFFF", "#FF9A7A"), 0.7)

    # Lava pools, with flames standing on them.
    paint_lava(rgb, pit, {"seed": 211}, X, Y)
    pools = components(pit, 500)
    for x0, y0, x1, y1, _ in pools:
        wide = x1 - x0
        for heights, colors, step, alpha in (((90, 160), (C("#E8381A"), C("#FF7A1F"), C("#FFB83C")), 78, 0.8),
                                             ((40, 90), (C("#FF5A1F"), C("#FF9A1F"), C("#FFD84A"), C("#FFF6B0")), 46, 0.95)):
            x = x0 + rng.uniform(16, 40) if wide > 160 else (x0 + x1) / 2 + rng.uniform(-10, 10)
            while x < x1 - 14:
                height = rng.uniform(*heights)
                tile = flame(height, height * rng.uniform(0.3, 0.42), rng.uniform(-1, 1), colors, rng.randrange(10 ** 6))
                paste_base(rgb, tile, x, y0 + 8, alpha)
                x += rng.uniform(0.6, 1.5) * step

    # Rock. Down by the lava its cracks glow.
    heat = np.clip((Y - (lava_line - 130)) / 100, 0, 1) * np.ones((1, W), np.float32)
    heat = np.maximum(heat, np.clip(blur(pit.astype(np.float32), 50) * 3, 0, 1))
    heat *= 0.5 + 0.5 * np.clip((noise(H, W, 212, 150, 2) - 0.25) * 2.5, 0, 1)
    paint_cobbles(rgb, rock, 213, heat, np.clip((Y - 230) / 260, 0, 1) * np.ones((1, W), np.float32))

    for i, (x0, y0, x1, y1, _) in enumerate(pools):
        for k in range(max(1, (x1 - x0) // 220)):
            paste_base(rgb, lava_drops(rng.randint(5, 9), 214 + i * 10 + k), rng.uniform(x0 + 30, x1 - 30), y0 + 4)
    return rgb


# ---------------------------------------------------------------- falling

GOO = [(0, "#6A2BE0"), (0.18, "#B35CFF"), (0.34, "#FF5FB0"), (0.46, "#FFD84A"), (0.56, "#A8F05A"), (0.7, "#2FD0E8"),
       (0.86, "#4F6BFF"), (1, "#6A2BE0")]
GOO_INK = "#3A1466"
# Clouds on the way down, as (x0, y0, x1, y1, outline, shade, body): white by day, dusky lower, dark at night.
FALLING_CLOUDS = [
    (600, 215, 985, 385, "#8FA6EE", "#C3D1FF", "#FFFFFF"),
    (40, 540, 360, 690, "#8FA6EE", "#C3D1FF", "#FFFFFF"),
    (760, 790, 1075, 960, "#7C8EE6", "#B4C2FA", "#F2F5FF"),
    (-10, 1050, 365, 1215, "#5C6CD0", "#96A6EC", "#D6DEFF"),
    (430, 1500, 700, 1610, "#3E4CB0", "#6272CC", "#99A8EA"),
    (865, 1945, 1085, 2090, "#222C80", "#34429C", "#4A5AB4"),
    (110, 2540, 410, 2660, "#1E2876", "#2C3A90", "#3F4EA8"),
]


def goo(h, w, seed, scale=1.0):
    """The family's swirly rainbow goo: bands of colour stirred into curls."""
    pad = int(170 * scale) + 1
    base = noise(h + 2 * pad, w + 2 * pad, seed, max(4, int(150 * scale)), 2)
    reach = 320 * scale
    ys = np.arange(h)[:, None] + pad + ((noise(h, w, seed + 1, max(4, int(44 * scale)), 2) - 0.5) * reach).astype(np.int32)
    xs = np.arange(w)[None, :] + pad + ((noise(h, w, seed + 2, max(4, int(44 * scale)), 2) - 0.5) * reach).astype(np.int32)
    stirred = blur(base[np.clip(ys, 0, h + 2 * pad - 1), np.clip(xs, 0, w + 2 * pad - 1)], 1.2)
    return ramp((stirred * 3.2) % 1.0, GOO)


def goo_bubble(r):
    tile = Tile(r * 2 + 6, r * 2 + 6)
    c = r + 3
    tile.circle(c, c, r + 1.6, C(GOO_INK, 220))
    tile.circle(c, c, r, C("#FFD9F4", 130))
    tile.circle(c - r * 0.3, c - r * 0.34, r * 0.3, C("#FFFFFF", 235))
    return tile.done()


def sky_cloud(rgb, x0, y0, x1, y1, outline, shade, body, seed):
    """A heaped-up cloud: a wide puff with a smaller one on top."""
    rng = random.Random(seed)
    w, h = x1 - x0, y1 - y0
    lean = rng.uniform(0.1, 0.3) * w
    circles = puff_circles(x0, y0 + h * 0.42, x1, y1, rng) + puff_circles(x0 + lean, y0, x1 - (0.42 * w - lean), y0 + h * 0.62, rng)
    tile, left, top = puff_tile(circles, C(outline, 150), C(shade), C(body))
    paste(rgb, tile.done(), left, top)


def paint_island(rgb, mask, Y, seed):
    """A floating island: orange earth like the jungle floor, under a thick mop of grass."""
    H, W = mask.shape
    depth = depth_below_top(mask)
    shape = mask & ((blur(mask.astype(np.float32), 9) > 0.5) | (depth < 12))
    earth = ramp(depth / 70, [(0, "#E88A3C"), (0.5, "#C96A28"), (1, "#9A4A1E")])
    earth *= (1 + 0.12 * crumple(H, W, seed, 26))[..., None]
    earth *= (1 - 0.3 * (1 - inside(shape, 6)))[..., None]
    comp(rgb, earth, aa(shape))
    # Grass: it hangs a little over each end, with a scalloped lower edge.
    cols = np.flatnonzero(mask.any(axis=0))
    xs = np.arange(max(0, cols[0] - 5), min(W, cols[-1] + 6))
    top = np.interp(xs, cols, mask[:, cols].argmax(axis=0)).astype(np.float32)
    ends = np.clip(np.minimum(xs - xs[0], xs[-1] - xs) / 7.0, 0, 1) ** 0.5
    band = (15 + 5 * np.abs(np.sin(xs / 11.0 + seed))) * ends
    gdepth = Y[:, 0][:, None] - (top - 3)[None, :]
    grass = ramp(gdepth / np.maximum(band[None, :], 1), [(0, "#C8F76E"), (0.2, "#7BE052"), (0.65, "#3FC04A"), (1, "#229446")])
    region = rgb[:, xs[0]:xs[-1] + 1]
    comp(region, rgbf("#125F2C"), np.clip(band[None, :] + 2 - gdepth, 0, 1) * np.clip(gdepth + 2, 0, 1) * 0.55)
    comp(region, grass, np.clip(band[None, :] - gdepth + 0.5, 0, 1) * np.clip(gdepth + 1, 0, 1))
    rng = random.Random(seed)
    for x in range(int(xs[0]) + 12, int(xs[-1]) - 8, 22):
        at = x + rng.randint(-6, 6)
        paste_base(rgb, tuft(rng.uniform(10, 17), rng.randrange(10 ** 6)), at, top[at - xs[0]] + 3)


def wooden_sign(rgb, board, post_x, ground):
    """A signboard on a post that stands on the ground. board is (x0, y0, x1, y1); post_x is (x0, x1)."""
    x0, y0, x1, y1 = board
    ink, wood, light, grain = C("#7A4418"), C("#F2B45A"), C("#FFD592"), C("#D9923C")
    tile = Tile(x1 - x0 + 8, ground - y0 + 8)
    px0, px1 = post_x[0] - x0 + 4, post_x[1] - x0 + 4
    panel(tile, px0 - 2.5, y1 - y0, px1 + 2.5, ground - y0 + 8, 3, ink)
    panel(tile, px0, y1 - y0, px1, ground - y0 + 8, 2, C("#D9923C"))
    tile.line([(px0 + 5, y1 - y0 + 8), (px0 + 5, ground - y0 + 4)], C("#F2B45A"), 3.5)
    panel(tile, 1.5, 1.5, x1 - x0 + 6.5, y1 - y0 + 6.5, 7, ink)
    panel(tile, 4, 4, x1 - x0 + 4, y1 - y0 + 4, 5, wood)
    panel(tile, 6, 6, x1 - x0 + 2, 6 + (y1 - y0) * 0.3, 4, light)
    for k in (1, 2):
        y = 4 + (y1 - y0) * k / 3
        tile.line([(6, y), (x1 - x0 + 2, y)], grain, 1.6)
    for nx in (11, x1 - x0 - 3):
        tile.circle(nx, 11, 2.2, ink)
    paste(rgb, tile.done(), x0 - 4, y0 - 4)


def paint_falling():
    solid, pit, leave, blue = read_masks("block_map_falling_1080_3080_v2.png")
    original = original_art("color_map_falling_1080_3080_v2.png")
    X, Y, H, W = grids(solid)

    # The long way down: morning sky at the top, falling through dusk into the Night Jungle's dark blue.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#D6F6FF"), (0.1, "#8FD4FF"), (0.24, "#3E8BF0"), (0.4, "#2450C8"), (0.56, "#1A2A8E"), (0.75, "#0E1760"),
                (1, "#0A1248")])
    rays(rgb, X, Y, 150, -180, 0.5, 800, 221, span=(0.2, math.pi * 0.6), count=14)
    stars = (X > 30) & (X < W - 30) & np.ones((H, 1), bool)
    scatter_sparkles(rgb, stars & (Y > 1050) & (Y < H - 140), 110, 222, (2, 5), ("#FFFFFF", "#CFE4FF", "#FFF2B0"), 0.8)
    scatter_sparkles(rgb, stars & (Y > 1650) & (Y < H - 140), 190, 223, (2, 7), ("#FFFFFF", "#CFE4FF", "#FFF2B0"), 0.9)
    full_moon(rgb, X, Y, 250.0, 2130.0, 62.0)
    rays(rgb, X, Y, 250, 2130, 0.28, 620, 224, rgbf("#CFE8FF"), span=(0, math.tau), count=12)
    for i, (x0, y0, x1, y1, outline, shade, body) in enumerate(FALLING_CLOUDS):
        sky_cloud(rgb, x0, y0, x1, y1, outline, shade, body, 225 + i)

    # The floating islands and their signs. The family's doodles on the signs are copied line for line.
    islands = solid & (X >= 45) & (Y > 20) & (Y < 700) & (X < 1045)
    for i, (x0, y0, x1, y1, _) in enumerate(components(islands, 200)):
        part = np.zeros_like(solid)
        part[y0:y1, x0:x1] = islands[y0:y1, x0:x1]
        if x1 >= 1045:
            part[y0:y1, x1 - 1:] = part[y0:y1, x1 - 2:x1 - 1]     # the starting ledge runs off the side of the picture
        paint_island(rgb, part, Y, 233 + i)
    for board, post_x, ground in (((122, 136, 221, 189), (160, 180), 282), ((776, 387, 913, 447), (829, 857), 535)):
        wooden_sign(rgb, board, post_x, ground)
        keep_ink(rgb, original, board, "#2A1608", limit=150)
    bx, by, br = 141, 162, 13         # the blob of goo on the warning sign
    blob = np.clip(br - np.sqrt((X - bx) ** 2 + (Y - by) ** 2) + 0.5, 0, 1)[by - 20:by + 20, bx - 20:bx + 20]
    region = rgb[by - 20:by + 20, bx - 20:bx + 20]
    comp(region, rgbf(GOO_INK), np.clip(blob * 3, 0, 1))
    comp(region, goo(40, 40, 237, 0.22), np.clip(blob * 3 - 2, 0, 1) * np.clip(blob * 0.25 + 0.75, 0, 1))

    # The bottom. The gaps are the way on: the tree tops of the Night Jungle, glowing up from below.
    for i, (x0, y0, x1, y1, _) in enumerate(components(leave, 200)):
        mid = (x0 + x1) / 2
        lift = np.clip((Y - (H - 420)) / 420, 0, 1) ** 1.6
        comp(rgb, rgbf("#1FA08A"), np.exp(-((X - mid) / ((x1 - x0) * 0.5)) ** 2) * lift * 0.75)
        rng = random.Random(240 + i)
        for _ in range(9):
            r = rng.uniform(1.8, 3.2)
            paste(rgb, firefly(r), rng.uniform(x0 + 20, x1 - 20) - r * 4, rng.uniform(H - 330, H - 70) - r * 4, rng.uniform(0.6, 1))
        canopy(rgb, (x0 + 26, H - 62, x1 - 26, H + 6), 243 + i)

    # Between them, the swirly goo that the sign warns about.
    pools = np.zeros_like(solid)
    for i, (x0, y0, x1, y1, _) in enumerate(components(pit, 200)):
        a, b = (0 if x0 < 40 else x0 - 2), (W if x1 > W - 40 else x1 + 2)
        xs = np.arange(a, b)
        line = y0 - 13 + 4 * np.sin(xs / 17.0 + i * 2) + 2.5 * np.sin(xs / 7.0)
        pools[:, a:b] |= Y >= line[None, :]
    pools &= (blur(pools.astype(np.float32), 7) > 0.5) | (Y > H - 80)
    soft = aa(pools)
    rgb += np.array((96, 34, 120), np.float32) * (np.clip(blur(pools.astype(np.float32), 30) * 1.7, 0, 1) * (1 - soft))[..., None]
    top = H - 140
    swirl = goo(H - top, W, 246)
    below = pools[top:]
    skin = blur((below & ~np.roll(below, 1, axis=0)).astype(np.float32), 2.4) * 3
    comp(swirl, WHITE, np.clip(skin, 0, 0.8))
    comp(swirl, rgbf(GOO_INK), np.clip(1 - (blur(below.astype(np.float32), 2.0) - 0.5) * 4, 0, 1) * 0.9)
    region = rgb[top:]
    comp(region, swirl, soft[top:])
    rng = random.Random(247)
    ys, xs = np.nonzero(shrink(pools, 14))
    for _ in range(26):
        k = rng.randrange(len(xs))
        r = rng.uniform(4, 10)
        paste(rgb, goo_bubble(r), xs[k] - r - 3, ys[k] - r - 3)
    ys, xs = np.nonzero(pools & ~np.roll(pools, 1, axis=0) & (X > 20) & (X < W - 20))
    for _ in range(9):
        k = rng.randrange(len(xs))
        r = rng.uniform(3, 7)
        paste(rgb, goo_bubble(r), xs[k] - r - 3, ys[k] - rng.uniform(16, 60) - r - 3, 0.85)
    return rgb


# ---------------------------------------------------------------- home

# Zebraville on the morning of Leaf Day. The roofs, the balloons, and the parade's floats (the caterpillar, the
# slice of watermelon, the heap of leaves, the big zebra) are where the family put them, and so are the green
# hall at the end of the street and Momo's mum on its balcony. The mum and the zebra float are drawn by
# tools/make_villagers.py, from the same parts as the villagers.
BALLOON_COLORS = ("#FFD23C", "#F2495E", "#7FD4FF", "#A66BF0", "#FF7FC0", "#FF9A3C", "#3CD6B4", "#3F7BF0", "#FF5FA2")
PENNANTS = ("#FFD23C", "#4FD8FF", "#FF7FC0", "#8CE868", "#FF9A3C", "#B58CF0")
STRING = "#55557A"

# Each house is known by the left end of its roof. wall and upper are the two storeys, roof is (light, main, dark).
PURPLE_ROOF = ("#F0A6FF", "#C45BE0", "#6A2A8A")
RED_ROOF = ("#FF9C9C", "#F2495E", "#8E2238")
PINK_ROOF = ("#FFA6DC", "#E84AA8", "#8A1F66")
HOUSES = {
    67: dict(wall="#FFF4D6", upper="#5B7CFA", roof=PURPLE_ROOF, trim="#FFFFFF", door="#F2495E", attic=250),
    722: dict(wall="#FFA94D", upper="#FFD86B", roof=RED_ROOF, trim="#FFF4D6", door="#3CC47C", awning=("#F2495E", "#FFFFFF"), lean=5),
    1406: dict(wall="#7FC2FF", roof=("#B4F28A", "#4CCB5E", "#1F7A3A"), trim="#FFFFFF", door="#F2495E", round=True, lean=-4),
    2957: dict(wall="#FFE9F4", roof=PINK_ROOF, trim="#E84AA8", door="#A66BF0", lean=6),
    4237: dict(wall="#FFD9EC", upper="#FFF1F8", roof=PINK_ROOF, trim="#C45BE0", door="#3F7BF0", lean=-6),
    5060: dict(wall="#FFF4D6", upper="#5B7CFA", roof=PURPLE_ROOF, trim="#FFFFFF", door="#FF9A3C", attic=270),
    5951: dict(wall="#FFB75E", upper="#FFE27A", roof=RED_ROOF, trim="#FFF4D6", door="#3CD6B4", round=True, lean=4),
    6568: dict(wall="#FFC078", upper="#FFE0A0", roof=("#9CF0E0", "#2FC4B0", "#157A70"), trim="#FFFFFF", door="#F2495E",
               awning=("#2FC4B0", "#FFFFFF"), lean=-5),
}


def tone(color, by):
    """A colour made darker (by under 1) or lighter (by over 1)."""
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    if by <= 1:
        return "#%02X%02X%02X" % (int(r * by), int(g * by), int(b * by))
    return "#%02X%02X%02X" % tuple(int(v + (255 - v) * min(1, by - 1)) for v in (r, g, b))


def rolling_hill(rgb, Y, W, seed, y, amp, color, cell=420):
    """A far hill with a soft rolling top. Returns the line of its top."""
    line = y + amp * (noise(1, W, seed, cell, 2)[0] * 2 - 1)
    comp(rgb, rgbf(color), np.clip(Y - line[None, :] + 0.5, 0, 1))
    return line


def bunting(tile, x0, x1, y, seed, size=16, sag=7, ink="#33334A"):
    """A string of pennants hung from (x0, y) to (x1, y)."""
    rng = random.Random(seed)
    count = max(2, int((x1 - x0) / (size * 2.3)))
    line = [(x0 + (x1 - x0) * k / (count * 4), y + sag * math.sin(math.pi * k / (count * 4))) for k in range(count * 4 + 1)]
    tile.line(line, C(ink), 2.2)
    for k in range(count):
        x = x0 + (x1 - x0) * (k + 0.5) / count
        top = y + sag * math.sin(math.pi * (k + 0.5) / count) + 1
        color = PENNANTS[(k + rng.randrange(2) * 3) % len(PENNANTS)]
        tile.poly([(x - size * 0.56, top - 1), (x + size * 0.56, top - 1), (x, top + size * 1.3 + 2.4)], C(ink))
        tile.poly([(x - size * 0.42, top), (x + size * 0.42, top), (x, top + size * 1.15)], C(color))


def house_window(tile, cx, cy, w, h, ink, trim, arched, box):
    l, r, t, b = cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2
    for grow_by, color in ((6, ink), (3.4, trim)):
        panel(tile, l - grow_by, t - grow_by, r + grow_by, b + grow_by, 7, C(color))
        if arched:
            tile.circle(cx, t, w / 2 + grow_by, C(color))
    panel(tile, l, t, r, b, 4, C("#6FC3FF"))
    if arched:
        tile.circle(cx, t, w / 2, C("#6FC3FF"))
    tile.poly([(l, b), (l, b - h * 0.5), (l + w * 0.62, t if not arched else t - w * 0.2), (r, t), (r, t + h * 0.12), (l + w * 0.3, b)],
              C("#B5E4FF"))
    tile.line([(cx, t - (w / 2 if arched else 0)), (cx, b)], C(trim), 3.4)
    tile.line([(l, cy), (r, cy)], C(trim), 3.4)
    panel(tile, l - 11, b + 2, r + 11, b + 13, 4, C(ink))
    panel(tile, l - 8.6, b + 4.4, r + 8.6, b + 10.6, 3, C(trim))
    if box:
        rng = random.Random(int(cx * 7 + cy))
        panel(tile, l - 8, b - 8, r + 8, b + 12, 4, C(ink))
        panel(tile, l - 5.6, b - 5.6, r + 5.6, b + 9.6, 3, C("#C9803C"))
        for k in range(int(w / 11) + 2):
            x = l - 3 + k * 11 + rng.uniform(-2, 2)
            tile.circle(x, b - 9 + rng.uniform(-2, 2), 6.4, C("#2E9A44"))
        for k in range(int(w / 15) + 1):
            x = l + 2 + k * 15 + rng.uniform(-2, 2)
            y = b - 12 + rng.uniform(-3, 2)
            tile.circle(x, y, 5.4, C(rng.choice(("#FF7FC0", "#FFD23C", "#FFFFFF", "#FF9A3C"))))
            tile.circle(x, y, 2, C("#FFF6B8"))


def village_house(rgb, slab, ground, look, seed):
    """A house whose roof is the slab Momo runs along. slab is (x0, y0, x1, y1); the walls stand on the ground."""
    x0, top, x1, bottom = slab
    attic = look.get("attic", 0)
    ox, oy = x0 - 44, top - attic - 40
    tile = Tile(x1 - x0 + 88, ground - oy + 14)
    left, right = 44 + 24, x1 - x0 + 44 - 24          # the walls, where they meet the roof
    T, B, G = top - oy, bottom - oy, ground - oy + 8  # the roof's top and bottom, and the foot of the walls
    lean = look.get("lean", 0)
    wall, upper, trim = look["wall"], look.get("upper", look["wall"]), look["trim"]
    light, main, dark = look["roof"]
    ink = tone(wall, 0.4)
    rng = random.Random(seed)

    def at(x, y):
        """A spot on the wall: the wall leans, so everything on it leans with it."""
        return (x + lean * (y - B) / (G - B), y)

    def quad(xa, ya, xb, yb, color):
        tile.poly([at(xa, ya), at(xb, ya), at(xb, yb), at(xa, yb)], C(color))

    # The gable standing behind the roof slab.
    if attic:
        mid, peak = (left + right) / 2, T - attic
        tile.poly([(left - 4, T + 6), (mid, peak - 6), (right + 4, T + 6)], C(ink))
        tile.poly([(left + 2, T + 6), (mid, peak + 2), (right - 2, T + 6)], C(upper))
        tile.poly([(mid, peak + 2), (right - 2, T + 6), (mid + (right - mid) * 0.5, T + 6)], C(tone(upper, 0.9)))
        for side in (left - 26, right + 26):
            tile.line([(mid, peak - 12), (side, T + 14)], C(dark), 27)
        for side in (left - 26, right + 26):
            tile.line([(mid, peak - 12), (side, T + 14)], C(main), 20)
            tile.line([(mid + (side - mid) * 0.04, peak - 17), (side + (mid - side) * 0.03, T + 6)], C(light), 4)
        tile.circle(mid, peak - 12, 13.5, C(dark))
        tile.circle(mid, peak - 12, 10, C(main))
        cy = T - attic * 0.4
        for r, color in ((34, ink), (31, trim), (25, "#6FC3FF")):
            tile.circle(mid, cy, r, C(color))
        tile.poly([(mid - 24, cy + 6), (mid - 4, cy - 24), (mid + 12, cy - 22), (mid - 18, cy + 16)], C("#B5E4FF"))
        tile.line([(mid, cy - 26), (mid, cy + 26)], C(trim), 3.4)
        tile.line([(mid - 26, cy), (mid + 26, cy)], C(trim), 3.4)

    # Walls: two storeys when the house is tall enough.
    storeys = 2 if G - B > 330 else 1
    split = B + (G - B) * 0.47
    quad(left - 3.4, B - 8, right + 3.4, G + 3, ink)
    quad(left, B - 8, right, G, wall)
    if storeys == 2:
        quad(left, B - 8, right, split, upper)
    quad(right - 26, B - 8, right, G, tone(wall, 0.9))
    if storeys == 2:
        quad(right - 26, B - 8, right, split, tone(upper, 0.9))
        quad(left - 9, split - 7, right + 9, split + 7, ink)
        quad(left - 6.6, split - 4.6, right + 6.6, split + 4.6, trim)
    quad(left, B - 8, right, B + 14, tone(upper, 0.78))   # the roof's shadow
    quad(left - 8, G - 20, right + 8, G + 3, ink)         # a stone footing
    quad(left - 5.6, G - 17.6, right + 5.6, G, "#C4BEDF")
    quad(left - 5.6, G - 17.6, right + 5.6, G - 12, "#E4E0F4")

    # The door, with windows beside it, and more windows upstairs.
    width = right - left
    door_w, door_h = 74, 128
    door_x = left + width * look.get("door_at", 0.5 if width < 330 else 0.3)
    dl, dr, dt = door_x - door_w / 2, door_x + door_w / 2, G - 20 - door_h
    for grow_by, color in ((6, ink), (3.4, trim)):
        tile.poly([at(dl - grow_by, dt), at(dr + grow_by, dt), at(dr + grow_by, G - 20), at(dl - grow_by, G - 20)], C(color))
        tile.circle(at(door_x, dt)[0], dt, door_w / 2 + grow_by, C(color))
    quad(dl, dt, dr, G - 20, look["door"])
    tile.circle(at(door_x, dt)[0], dt, door_w / 2, C(look["door"]))
    quad(dl + 9, dt + 6, dr - 9, dt + 50, tone(look["door"], 1.25))
    quad(dl + 9, dt + 62, dr - 9, G - 30, tone(look["door"], 0.84))
    tile.circle(at(dr - 13, dt + 58)[0], dt + 58, 5.2, C(ink))
    tile.circle(at(dr - 13, dt + 58)[0], dt + 58, 3.4, C("#FFD23C"))
    spots = []
    ground_y = (split + G - 20) / 2 - 8 if storeys == 2 else (B + 14 + G - 20) / 2 - 22
    x = left + 62
    while x < right - 50:
        if abs(x - door_x) > door_w / 2 + 56:
            spots.append((x, ground_y))
        x += 118
    if storeys == 2:
        count = max(1, int(width / 135))
        spots += [(left + width * (k + 0.5) / count, (B + 14 + split) / 2 + 4) for k in range(count)]
    for k, (wx, wy) in enumerate(spots):
        px, py = at(wx, wy)
        house_window(tile, px, py, 58, 70, ink, trim, look.get("round", False), (k + seed) % 2 == 0)
    if "awning" in look:
        a, b = look["awning"]
        al, ar, ay = dl - 34, dr + 34, dt - door_w / 2 - 12
        tile.poly([at(al - 3, ay - 20), at(ar + 3, ay - 20), at(ar + 15, ay + 23), at(al - 15, ay + 23)], C(ink))
        bands = 7
        for k in range(bands):
            xa, xb = al + (ar - al) * k / bands, al + (ar - al) * (k + 1) / bands
            fa, fb = k / bands * 2 - 1, (k + 1) / bands * 2 - 1
            tile.poly([at(xa, ay - 17), at(xb, ay - 17), at(xb + fb * 12, ay + 20), at(xa + fa * 12, ay + 20)], C(a if k % 2 == 0 else b))
            cx, cy = at((xa + xb) / 2 + (fa + fb) * 6, ay + 20)
            tile.circle(cx, cy, (ar - al) / bands / 2 + 3.4, C(ink))
            tile.circle(cx, cy - 1, (ar - al) / bands / 2 + 1, C(a if k % 2 == 0 else b))

    # Pennants under the eaves, and then the roof itself.
    bunting(tile, left + 4, right - 4, B + 4, seed)
    slab_l, slab_r = 44 - 7, x1 - x0 + 44 + 7
    panel(tile, slab_l - 3.4, T - 3.4, slab_r + 3.4, B + 7, 12, C(dark))
    panel(tile, slab_l, T, slab_r, B + 3.6, 9, C(tone(main, 0.82)))
    panel(tile, slab_l, T, slab_r, B - 7, 9, C(main))
    panel(tile, slab_l + 3, T + 2, slab_r - 3, T + 10, 4, C(light))
    for k in range(int((slab_r - slab_l) / 34)):
        x = slab_l + 22 + k * 34
        tile.line([(x, T + 15), (x, B - 10)], C(tone(main, 0.82)), 2.6)
    paste(rgb, tile.done(), ox, oy)


def party_balloon(rgb, box, color, ground, seed):
    """A round balloon to stand on, tied to the ground by its string."""
    x0, y0, x1, y1 = box[:4]
    r, cx, cy = (x1 - x0) / 2, (x0 + x1) / 2, (y0 + y1) / 2
    hang_string(rgb, cx, y1 + 11, cx + random.Random(seed).uniform(-46, 46), ground, seed)
    pad = 14
    tile = Tile(2 * r + 2 * pad, 2 * r + 2 * pad + 16)
    c, dark = r + pad, tone(color, 0.55)
    tile.poly([(c - 10, c + r + 14), (c + 10, c + r + 14), (c, c + r - 4)], C(dark))
    tile.poly([(c - 6.4, c + r + 11.4), (c + 6.4, c + r + 11.4), (c, c + r - 1)], C(color))
    tile.circle(c, c, r + 3, C(dark))
    tile.circle(c, c, r - 0.6, C(tone(color, 0.84)))
    tile.circle(c - r * 0.05, c - r * 0.07, r * 0.88, C(color))
    tile.circle(c - r * 0.2, c - r * 0.24, r * 0.6, C(tone(color, 1.24)))
    tile.circle(c - r * 0.42, c - r * 0.44, r * 0.15, C("#FFFFFF"))
    tile.circle(c - r * 0.2, c - r * 0.62, r * 0.07, C("#FFFFFF"))
    pts, _ = leaf_points(c + r * 0.3, c + r * 0.52, -0.5, -0.86, r * 0.62, r * 0.2)
    tile.poly(pts, C(tone(color, 1.5)))
    paste(rgb, tile.done(), x0 - pad, y0 - pad)


def hang_string(rgb, x, y, foot, ground, seed):
    """A float's string, wandering down from (x, y) to a peg in the ground at `foot`."""
    length = ground - y
    left = min(x, foot) - 30
    tile = Tile(abs(foot - x) + 60, length + 14)
    pts = []
    for k in range(0, int(length) + 1, 5):
        t = k / length
        pts.append((x - left + (foot - x) * t + 15 * math.sin(t * 8 + seed) * math.sin(t * math.pi) ** 0.7, k))
    tile.line(pts, C(STRING), 2.8)
    px = foot - left
    tile.poly([(px - 7, length + 2), (px + 7, length + 2), (px + 4, length + 12), (px - 4, length + 12)], C(STRING))
    tile.circle(px, length - 2, 4.6, C(STRING))
    paste(rgb, tile.done(), left, y)


def clipped(tile, cover):
    """A drawn tile, keeping only what is inside `cover` (a 0..1 array the same size)."""
    image = np.asarray(tile.done()).astype(np.float32)
    image[..., 3] *= cover
    return Image.fromarray(image.astype(np.uint8), "RGBA")


def caterpillar(rgb, solid, box, ground):
    """The family's smiling caterpillar balloon: four round green segments, climbing to its head."""
    x0, y0, x1, y1 = box[:4]
    ox, oy = x0 - 60, y0 - 90
    region = rgb[oy:y1 + 60, ox:x1 + 60]
    part = np.zeros(region.shape[:2], bool)
    part[y0 - oy:y1 - oy, x0 - ox:x1 - ox] = solid[y0:y1, x0:x1]
    ink, shade_c, main, light = "#125F2C", "#2FA84A", "#5CCB4A", "#9AF078"
    hang_string(rgb, x0 + 62, y1 - 6, x0 + 30, ground, 11)
    hang_string(rgb, x1 - 70, y1 - 30, x1 - 28, ground, 12)
    comp(region, rgbf(ink), aa(grow(part, 3), 1.0))
    comp(region, rgbf(main), aa(part))
    segments = ((440, 553, 46), (493, 545, 46), (546, 533, 46), (604, 509, 49))
    tile = Tile(region.shape[1], region.shape[0])
    for k, (cx, cy, r) in enumerate(segments):
        cx, cy = cx - ox, cy - oy
        tile.circle(cx, cy, r + 3.4, C(ink))
        tile.circle(cx, cy, r, C(shade_c))
        tile.circle(cx - r * 0.04, cy - r * 0.1, r * 0.88, C(main))
        tile.circle(cx - r * 0.2, cy - r * 0.3, r * 0.5, C(light))
        if k < 3:
            tile.circle(cx + 4, cy + r * 0.3, r * 0.2, C("#FFE14A"))
    paste(region, clipped(tile, aa(part)), 0, 0)
    # Its face, its feelers, and its little feet.
    extra = Tile(region.shape[1], region.shape[0])
    hx, hy = 604 - ox, 509 - oy
    for side, tip in ((-17, -30), (16, 22)):
        stalk = [(hx + side, hy - 42), (hx + side + tip * 0.3, hy - 66), (hx + side + tip, hy - 80)]
        extra.line(stalk, C(ink), 6)
        extra.circle(stalk[-1][0], stalk[-1][1], 8.4, C(ink))
        extra.circle(stalk[-1][0], stalk[-1][1], 5.4, C("#FFE14A"))
    for ex in (-15, 17):
        extra.circle(hx + ex, hy - 8, 8.6, C("#1B1B28"))
        extra.circle(hx + ex - 2.4, hy - 11, 3, C("#FFFFFF"))
    extra.line([(hx - 15, hy + 14), (hx - 6, hy + 22), (hx + 5, hy + 24), (hx + 16, hy + 20), (hx + 23, hy + 12)], C(ink), 4.4)
    extra.circle(hx - 29, hy + 9, 6.5, C("#FF9EC4"))
    extra.circle(hx + 34, hy + 6, 6, C("#FF9EC4"))
    for cx, cy, r in segments[:3]:
        for step in (-13, 13):
            fx, fy = cx - ox + step, cy - oy + r - 1
            extra.circle(fx, fy + 4, 8, C(ink))
            extra.circle(fx, fy + 3.4, 4.8, C("#FF9A3C"))
    paste(region, extra.done(), 0, 0)


def watermelon(rgb, box, ground):
    """A slice of watermelon, flat side up: the flat side is the walk."""
    x0, y0, x1, y1 = box[:4]
    rx, ry = (x1 - x0) / 2 + 5, 208.0
    hang_string(rgb, x0 + 120, y0 + 170, x0 + 96, ground, 21)
    hang_string(rgb, x1 - 120, y0 + 170, x1 - 82, ground, 22)
    tile = Tile(x1 - x0 + 40, ry + 40)
    cx, top = (x1 - x0) / 2 + 20, 12.0

    def half(inset, color, lift=0.0):
        a, b = rx - inset, ry - inset
        pts = [(cx + a * math.cos(math.radians(d)), top + lift + b * math.sin(math.radians(d))) for d in range(180, -1, -3)]
        tile.poly(pts, C(color))

    tile.poly([(cx - rx - 4, top - 4), (cx + rx + 4, top - 4), (cx + rx + 4, top + 6), (cx - rx - 4, top + 6)], C("#14602A"))
    half(-4, "#14602A")
    half(0, "#2FAE4A")
    for d in range(12, 180, 24):       # the darker stripes of the rind
        pts = [(cx + (rx - k) * math.cos(math.radians(d + w)), top + (ry - k) * math.sin(math.radians(d + w)))
               for k, w in ((0, -4), (0, 4), (17, 3), (17, -3))]
        tile.poly(pts, C("#1F8A3E"))
    half(17, "#E9FFD0")
    half(26, "#FF5A6E")
    half(34, "#FF6C7E", 0)
    tile.poly([(cx - rx + 26, top), (cx + rx - 26, top), (cx + rx - 30, top + 9), (cx - rx + 30, top + 9)], C("#FFA2AE"))
    rng = random.Random(23)
    for ring, count in ((0.74, 9), (0.5, 6), (0.26, 3)):
        for k in range(count):
            d = 180 * (k + 0.5) / count + rng.uniform(-5, 5)
            sx = cx + (rx - 34) * ring * math.cos(math.radians(d))
            sy = top + 16 + (ry - 60) * ring * math.sin(math.radians(d))
            ux, uy = (cx - sx), (top - 30 - sy)
            norm = math.hypot(ux, uy)
            pts, _ = leaf_points(sx, sy, ux / norm, uy / norm, 21, 6.4)
            tile.poly(pts, C("#3A1626"))
            tile.circle(sx + ux / norm * 6 - 1.6, sy + uy / norm * 6, 1.8, C("#FFFFFF"))
    tile.line([(cx - rx * 0.86, top + ry * 0.36), (cx - rx * 0.7, top + ry * 0.6), (cx - rx * 0.46, top + ry * 0.8)], C("#8CE868"), 5)
    paste(rgb, tile.done(), x0 - 20, y0 - top)


def leaf_heap(rgb, solid, box, ground):
    """The heap of leaves that Leaf Day is named for, bundled up as a float."""
    x0, y0, x1, y1 = box[:4]
    ox, oy = x0 - 50, y0 - 60
    hang_string(rgb, x0 + 90, y1 + 14, x0 + 44, ground, 31)
    hang_string(rgb, x1 - 100, y1 + 14, x1 - 30, ground, 32)
    region = rgb[oy:y1 + 70, ox:x1 + 50]
    part = np.zeros(region.shape[:2], bool)
    part[y0 - oy:y1 - oy, x0 - ox:x1 - ox] = solid[y0:y1, x0:x1]
    # Round it off underneath and at the sides, so it is a heap and not a hedge. The top stays as it is: that is the walk.
    gy, gx = np.mgrid[0:part.shape[0], 0:part.shape[1]]
    below = gy > (y0 - oy) + 44
    cx, half = (x0 + x1) / 2 - ox, (x1 - x0) / 2
    part |= below & ((((gx - cx) / (half + 20)) ** 2 + ((gy - (y1 - oy - 62)) / 96.0) ** 2) < 1)
    rng = random.Random(35)
    for k in range(9):
        bx = cx + (k - 4) * half / 4.4 + rng.uniform(-10, 10)
        by = y1 - oy - 62 + 86 * math.sqrt(max(0, 1 - ((bx - cx) / (half + 20)) ** 2)) - rng.uniform(4, 16)
        part |= below & ((gx - bx) ** 2 + (gy - by) ** 2 < rng.uniform(26, 36) ** 2)
    paint_bush(region, part, 33)
    rng = random.Random(34)
    ys, xs = np.nonzero(shrink(part, 10))
    for _ in range(46):
        i = rng.randrange(len(xs))
        size, tilt = rng.uniform(11, 17), rng.uniform(0, math.tau)
        leaf = Tile(size * 2 + 6, size * 2 + 6)
        pts, spine = leaf_points(size + 3, size + 3, math.cos(tilt), math.sin(tilt), size, size * 0.36)
        leaf.poly(pts, C(rng.choice(("#FFE14A", "#FFB627", "#FF9A3C", "#F2495E", "#FFE14A"))))
        leaf.line(spine[1:8], C("#FFF6B8"), 1.0)
        paste(region, leaf.done(), xs[i] - size - 3, ys[i] - size - 3)


RAIL = (8348, 500, 340, 112)    # where the balcony's railing goes in the level, and its size: js/game.js draws it there


def leaf_hall(rgb, ground):
    """The green hall at the end of the street, and its balcony.

    Momo's mum stands on the balcony. The game draws her (she moves), and then the railing in front of her, so
    the railing is not painted into the level: it is saved as a picture of its own, art/sprites/home_rail.1.png.
    """
    H, W = rgb.shape[:2]
    ox, tx = 8320, 8672 - 8320                      # the tile's left edge in the level, and the tower's in the tile
    ink, dark, main, light = "#1B5E34", "#3FA052", "#5CC85E", "#A4EC84"
    by = 602                                        # the balcony floor
    bx0, bx1 = 8372 - ox, tx + 8
    back = Tile(W - ox, H)
    panel(back, tx - 4, -20, W - ox + 30, H + 20, 0, C(ink))
    panel(back, tx, -20, W - ox + 30, H + 20, 0, C(main))
    panel(back, tx, -20, tx + 24, H + 20, 0, C(light))
    panel(back, W - ox - 46, -20, W - ox + 30, H + 20, 0, C(dark))
    for row, y in enumerate(range(34, int(ground), 52)):
        back.line([(tx + 24, y), (W - ox - 46, y)], C(dark), 2.6)
        for x in range(tx + 60 + (row % 2) * 40, W - ox - 50, 80):
            back.line([(x, y), (x, y + 52)], C(dark), 2.6)
    for wy in (216, 800):
        cx = tx + 122
        for grow_by, color in ((7, ink), (3.4, light)):
            panel(back, cx - 34 - grow_by, wy - 40, cx + 34 + grow_by, wy + 56 + grow_by, 6, C(color))
            back.circle(cx, wy - 40, 34 + grow_by, C(color))
        panel(back, cx - 34, wy - 40, cx + 34, wy + 56, 3, C("#F1FFB8"))
        back.circle(cx, wy - 40, 34, C("#F1FFB8"))
        back.line([(cx, wy - 74), (cx, wy + 56)], C(light), 4)
        back.line([(cx - 34, wy - 6), (cx + 34, wy - 6)], C(light), 4)
    # The doorway she came out of, and a great leaf over it.
    dx = tx + 78
    for grow_by, color in ((7, ink), (3.4, light)):
        panel(back, dx - 52 - grow_by, by - 96, dx + 52 + grow_by, by + 4, 4, C(color))
        back.circle(dx, by - 96, 52 + grow_by, C(color))
    panel(back, dx - 52, by - 96, dx + 52, by + 4, 2, C("#256B3C"))
    back.circle(dx, by - 96, 52, C("#256B3C"))
    pts, spine = leaf_points(dx + 48, by - 196, -0.5, -0.87, 132, 44)
    back.poly([(x + (x - (dx + 16)) * 0.05, y + (y - (by - 250)) * 0.05) for x, y in pts], C(ink))
    back.poly(pts, C("#C8F76E"))
    back.line(spine, C("#5CC85E"), 4)
    # The bracket under the balcony, its floor, and the steps at the foot of the hall.
    back.poly([(bx0 + 40, by + 20), (tx + 2, by + 20), (tx + 2, by + 190)], C(ink))
    back.poly([(bx0 + 62, by + 24), (tx - 2, by + 24), (tx - 2, by + 172)], C(dark))
    for k in range(1, 4):
        back.line([(tx - 2, by + 24 + k * 34), (bx0 + 62 + k * 52, by + 24)], C(ink), 3.4)
    panel(back, bx0 - 9, by - 3.4, bx1, by + 28, 7, C(ink))
    panel(back, bx0 - 5.6, by, bx1, by + 24.6, 5, C(main))
    panel(back, bx0 - 3, by + 2, bx1, by + 9, 3, C(light))
    for k in range(3):
        sx, sy = tx - 124 + k * 40, ground - 26 * (k + 1)
        panel(back, sx - 3.4, sy - 3.4, tx + 4, ground + 12, 5, C(ink))
        panel(back, sx, sy, tx + 4, ground + 12, 3, C(main))
        panel(back, sx + 2, sy + 2, tx, sy + 8, 2, C(light))
    # The banner, hung under the balcony.
    l, r, t, b = bx0 + 34, bx1 - 42, by + 30, by + 96
    for x in (l + 16, r - 16):
        back.line([(x, by + 22), (x, t + 4)], C(ink), 5)
    back.poly([(l - 4, t - 4), (r + 4, t - 4), (r + 4, b + 18), ((l + r) / 2, b + 4), (l - 4, b + 18)], C(ink))
    back.poly([(l, t), (r, t), (r, b + 11), ((l + r) / 2, b - 2), (l, b + 11)], C("#FFF1B8"))
    back.poly([(l, t), (r, t), (r, t + 9), (l, t + 9)], C("#FFD86B"))
    paste(rgb, back.done(), ox, 0)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 34)
    except OSError:
        font = ImageFont.load_default()
    text = Image.new("RGBA", (260, 60), (0, 0, 0, 0))
    ImageDraw.Draw(text).text((130, 30), "LEAF DAY", font=font, fill=C("#1F7A3A"), anchor="mm")
    paste(rgb, text, ox + (l + r) / 2 - 130, t + 9)

    # The railing: a rail on slender posts, so that she can be seen behind it, and a newel with a gold knob.
    rx, ry, rw, rh = RAIL
    rail = Tile(rw, rh)
    left, top, foot = 8372 - rx, 538 - ry, by - ry
    for x in range(int(left) + 40, rw - 16, 34):
        panel(rail, x - 3.4, top + 8, x + 10.4, foot + 3, 5, C(ink))
        panel(rail, x, top + 8, x + 7, foot + 3, 3, C(light))
    panel(rail, left - 7.4, top - 3.4, rw + 8, top + 19, 8, C(ink))
    panel(rail, left - 4, top, rw + 8, top + 15.6, 6, C(main))
    panel(rail, left - 2, top + 2, rw + 8, top + 7, 3, C(light))
    panel(rail, left - 13.4, top - 9, left + 17.4, foot + 5, 7, C(ink))
    panel(rail, left - 10, top - 5.6, left + 14, foot + 5, 5, C(main))
    panel(rail, left - 8, top - 3.6, left - 1, foot + 5, 3, C(light))
    rail.circle(left + 2, top - 13, 12.4, C(ink))
    rail.circle(left + 2, top - 13, 9, C("#FFD23C"))
    rail.circle(left - 1, top - 16, 3.4, C("#FFF6B8"))
    rail.done().save(os.path.join(OUT, "sprites", "home_rail.1.png"))


def paint_home():
    solid, pit, leave, blue = read_masks("momo_home_level_blockmap.png")
    X, Y, H, W = grids(solid)
    try:
        zebra = Image.open(os.path.join(OUT, "sprites", "src", "home_float.png")).convert("RGBA")
    except FileNotFoundError:
        raise SystemExit("Run  python tools/make_villagers.py float  first: it draws the zebra float.")

    # The street: the solid along the bottom, carried on level under the way out.
    low = solid[800:, :7960]
    floor_top = np.full(W, 0, np.float32)
    floor_top[:7960] = low.argmax(axis=0) + 800
    floor_top[7960:] = floor_top[7950]
    floor_top[:70] = floor_top[70]
    floor_top = smooth_line(floor_top, 41)

    # Everything else that is solid, apart from the frame round the picture, is something to stand on.
    rest = solid & (Y > 80) & (X > 70) & (X < 8880) & (Y < floor_top[None, :] - 40)
    slabs = [box for box in components(rest, 200) if box[0] > 100]     # the first roof is part of the frame

    # A bright holiday morning.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#2478EA"), (0.22, "#3FA2F7"), (0.5, "#6CCBFA"), (0.72, "#A4E6EE"), (0.86, "#D3F5DC"), (1, "#EEFAC8")])
    for i, sx in enumerate(range(700, W, 1700)):
        rays(rgb, X, Y, sx, -220, 0.3, 900, 301 + i, count=9)
    glow_d = np.sqrt(((X - 8560) / 900) ** 2 + ((Y - 420) / 700) ** 2)
    comp(rgb, rgbf("#FFF6B0"), np.clip(1 - glow_d, 0, 1) ** 1.5 * 0.7)
    rng = random.Random(310)
    x = -100.0
    while x < W:
        w, h = rng.uniform(260, 520), rng.uniform(90, 150)
        y = rng.uniform(110, 420)
        circles = puff_circles(x, y, x + w, y + h, rng) + puff_circles(x + w * 0.2, y - h * 0.45, x + w * 0.7, y + h * 0.3, rng)
        tile, left, top = puff_tile(circles, C("#E4F5FF"), C("#EEF9FF"), C("#FFFFFF"))
        paste(rgb, tile.done(), left, top, 0.5)
        x += w + rng.uniform(260, 700)

    # Far hills, with the rest of the town dotted over them.
    rolling_hill(rgb, Y, W, 311, 650, 46, "#A5E6D2")
    middle = rolling_hill(rgb, Y, W, 312, 730, 40, "#84DBA6", 360)
    for _ in range(W // 260):
        hx = rng.uniform(80, W - 80)
        hy = middle[int(hx)] + rng.uniform(4, 30)
        w, h = rng.uniform(26, 40), rng.uniform(22, 34)
        cottage = Tile(w + 16, h + 34)
        roof = rng.choice(("#F58CA4", "#F7B56A", "#C68AF0", "#74BFF5"))
        panel(cottage, 8, 26, 8 + w, 30 + h, 2, C("#F6FBEA"))
        cottage.poly([(2, 28), (8 + w / 2, 4), (14 + w, 28)], C(roof))
        panel(cottage, 8 + w / 2 - 4, 26 + h - 14, 8 + w / 2 + 4, 30 + h, 2, C(roof))
        paste(rgb, cottage.done(), hx - w / 2 - 8, hy - h - 30, 0.85)
    near = rolling_hill(rgb, Y, W, 313, 812, 34, "#62CE7C", 300)
    x = 40.0
    while x < W - 40:
        r = rng.uniform(26, 46)
        base = near[int(x)] + 10
        tree = Tile(r * 2.6 + 8, r * 3.4 + 8)
        c = r * 1.3 + 4
        tree.line([(c, r * 3.4), (c, r * 1.6)], C("#3FA868"), max(6, r * 0.22))
        for dx, dy, f in ((-0.42, 0.3, 0.72), (0.42, 0.32, 0.7), (0, 0, 1.0)):
            tree.circle(c + dx * r, r + 4 + dy * r, r * f, C("#4CBF6C"))
        tree.circle(c - r * 0.2, r + 4 - r * 0.22, r * 0.58, C("#6ED684"))
        paste(rgb, tree.done(), x - c, base - r * 3.4)
        x += rng.uniform(90, 420)
    comp(rgb, rgbf("#EEFAC8"), np.clip((Y - 600) / 420, 0, 1) * 0.28)        # morning haze low down

    # Pennants all along the top: as high as anyone can jump.
    top_row = Tile(W, 96)
    for x in range(0, W, 890):
        bunting(top_row, x, x + 890, 12, 320 + x, size=34, sag=10)
    paste(rgb, top_row.done(), 0, 0)

    # The hall and the houses, and a great tree at the start of the street.
    ground = lambda x: float(floor_top[int(min(max(x, 0), W - 1))])
    leaf_hall(rgb, ground(8700))
    houses = [(-40, 536, 348, 574)] + [box[:4] for box in slabs if box[0] in HOUSES]
    for i, slab in enumerate(houses):
        key = 67 if i == 0 else slab[0]
        village_house(rgb, slab, ground((slab[0] + slab[2]) / 2), HOUSES[key], 330 + i)
    trunk(rgb, 26, -10, ground(20) + 12, 84, ("#8A3F16", "#E88A3C", "#C96A28", "#F6B066"), 340)
    canopy(rgb, (0, 24, 236, 120), 341)

    # Street lamps, each flying a leaf, in the gaps between the houses.
    for i, lx in enumerate((560, 1290, 2130, 3410, 4120, 4880, 5800, 6440, 7120)):
        base = ground(lx) + 4
        lamp = Tile(90, 236)
        lamp.line([(30, 236), (30, 34)], C("#33334A"), 9)
        lamp.line([(30, 236), (30, 34)], C("#8C8CAA"), 4.4)
        panel(lamp, 20, 214, 40, 236, 3, C("#33334A"))
        lamp.circle(30, 24, 17, C("#33334A"))
        lamp.circle(30, 24, 13, C("#FFF2A8"))
        lamp.circle(26, 20, 5, C("#FFFFFF"))
        pts, spine = leaf_points(36, 66, 0.96, 0.26 if i % 2 else -0.26, 46, 15)
        lamp.poly([(x + (x - 58) * 0.12, y + (y - 66) * 0.2) for x, y in pts], C("#125F2C"))
        lamp.poly(pts, C(LEAF_GREENS[i % len(LEAF_GREENS)]))
        lamp.line(spine[1:], C("#D8FFB0"), 1.6)
        paste(rgb, lamp.done(), lx - 30, base - 236)

    # The parade: the floats and the balloons, each tied down with string.
    balloon = 0
    for box in slabs:
        x0, y0, x1, y1, area = box
        mid = ground((x0 + x1) / 2)
        if abs((x1 - x0) - (y1 - y0)) < 12 and area > 0.7 * (x1 - x0) * (y1 - y0):
            party_balloon(rgb, box, BALLOON_COLORS[balloon % len(BALLOON_COLORS)], mid + 4, 350 + balloon)
            balloon += 1
        elif x0 == 394:
            caterpillar(rgb, solid, box, mid + 4)
        elif x0 == 2191:
            watermelon(rgb, box, mid + 4)
        elif x0 == 3498:
            leaf_heap(rgb, solid, box, mid + 4)
        elif x0 == 7520:
            hang_string(rgb, x0 + 60, y0 + 196, x0 + 20, mid + 4, 41)
            hang_string(rgb, x1 - 70, y0 + 196, x1 - 30, mid + 4, 42)
            paste(rgb, zebra, x0 - 80, y0 - 149)
        elif x0 not in HOUSES:
            raise SystemExit("paint_home does not know the solid shape at %s" % (box,))

    # The street itself: a sandy road over a bank of leaves, as the family had it.
    low_y = 880                                   # the street is all below this
    depth = Y[low_y:] - floor_top[None, :]
    road = ramp(depth / 34, [(0, "#FFF0C4"), (0.12, "#F9D58C"), (0.7, "#EDB96A"), (1, "#D99A4E")])
    road *= (1 + 0.06 * crumple(H - low_y, W, 360, 22))[..., None]
    bank = ramp((depth - 34) / 120, [(0, "#2F9A48"), (0.3, "#3FAE4E"), (1, "#237C3C")])
    bank *= (0.92 + 0.16 * noise(H - low_y, W, 361, 60, 3))[..., None]
    street = np.where((depth < 34)[..., None], road, bank)
    comp(street, rgbf("#8A5A2A"), np.clip(1 - np.abs(depth - 35) / 2.4, 0, 1) * 0.8)
    comp(rgb[low_y:], street, np.clip(depth + 0.5, 0, 1))
    for _ in range(W // 2):
        lx = rng.uniform(0, W)
        ly = ground(lx) + rng.uniform(44, H - ground(lx) + 6)
        size, tilt = rng.uniform(11, 21), rng.uniform(0, math.tau)
        leaf = Tile(size * 2 + 6, size * 2 + 6)
        pts, spine = leaf_points(size + 3, size + 3, math.cos(tilt), math.sin(tilt), size, size * 0.4)
        color = rng.choice(LEAF_GREENS + LEAF_GREENS + ("#C8F76E", "#FFE14A", "#FFB627"))
        leaf.poly([(x + (x - size - 3) * 0.14, y + (y - size - 3) * 0.14) for x, y in pts], C("#17602E"))
        leaf.poly(pts, C(color))
        leaf.line(spine[1:8], C("#E4FFC0"), 1.0)
        paste(rgb, leaf.done(), lx - size - 3, ly - size - 3)
    for _ in range(W // 14):
        px = rng.uniform(0, W)
        py = ground(px) + rng.uniform(7, 30)
        r = rng.uniform(1.4, 3.6)
        speck = Tile(r * 2 + 4, r * 2 + 4)
        speck.circle(r + 2, r + 2, r, C(rng.choice(("#C98A48", "#FFF6D8", "#E0A860"))))
        paste(rgb, speck.done(), px - r - 2, py - r - 2, 0.8)

    # Confetti and loose leaves on the breeze.
    for _ in range(W // 16):
        cx, cy = rng.uniform(80, 8340), rng.uniform(96, 880)
        size = rng.uniform(3.4, 7)
        bit = Tile(size * 3 + 4, size * 3 + 4)
        tilt = rng.uniform(0, math.tau)
        c = size * 1.5 + 2
        if rng.random() < 0.35:
            pts, _ = leaf_points(c - math.cos(tilt) * size, c - math.sin(tilt) * size, math.cos(tilt), math.sin(tilt), size * 2.2, size * 0.8)
            bit.poly(pts, C(rng.choice(("#8CE868", "#C8F76E", "#FFE14A", "#62D45A"))))
        else:
            ux, uy = math.cos(tilt) * size, math.sin(tilt) * size
            bit.poly([(c - ux - uy * 0.5, c - uy + ux * 0.5), (c + ux - uy * 0.5, c + uy + ux * 0.5),
                      (c + ux + uy * 0.5, c + uy - ux * 0.5), (c - ux + uy * 0.5, c - uy - ux * 0.5)], C(rng.choice(PENNANTS)))
        paste(rgb, bit.done(), cx - c, cy - c, 0.9)
    return rgb


def paint_lava_run_finale(rgb, solid, pit, leave, X, Y, H, W):
    """Last stretch: clear rock ledges over a lava well, then a steaming hot-spring exit.

    Platforms must read as geology you land on — lava and short flames stay *below* the leap.
    """
    start = 4120
    fade = np.clip((X - start) / 170.0, 0, 1)
    end = rgb.copy()
    air = ~solid & ~pit & ~leave
    zone = X >= start

    # Cavern air toward the spring: warm, not a wall of white-hot “flame.”
    sky = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#0A0408"), (0.22, "#2A0A14"), (0.45, "#6A1818"), (0.62, "#B03820"),
                (0.78, "#D86828"), (0.9, "#E8A050"), (1, "#F0C888")])
    sky *= (1 + 0.05 * crumple(H, W, 720, 42))[..., None]
    bloom = blur(pit.astype(np.float32), 40)
    comp(sky, rgbf("#FFB060"), np.clip(bloom * 1.4, 0, 1) * 0.35)
    end = np.where((air & zone)[..., None], sky, end)

    heat = np.clip(blur(pit.astype(np.float32), 38) * 2.2, 0, 1)
    # Ledges over lava stay rocky — don't let under-glow turn landings into “flame floors.”
    over_lava = solid & zone & (blur(pit.astype(np.float32), 10) > 0.12)
    rock_heat = heat * (1.0 - 0.85 * over_lava.astype(np.float32))
    under = np.clip((Y - 400) / 200, 0, 1) * np.ones((1, W), np.float32) * (1.0 - 0.7 * over_lava)
    paint_cobbles(end, solid & zone, 721, rock_heat, under)

    # Walkable rims: light lip on every ledge top so the leap landings read as rock.
    top_edge = solid & ~np.roll(solid, 1, axis=0)
    top_edge[0] = False
    rim = blur(top_edge.astype(np.float32), 1.2) * zone.astype(np.float32)
    comp(end, rgbf("#E8A888"), rim * 0.55)
    comp(end, rgbf("#FFE8D0"), top_edge.astype(np.float32) * zone.astype(np.float32) * 0.65)
    # Cooler face on jump-bridge stones so they don't blend into the lava below.
    comp(end, rgbf("#8A3030"), aa(over_lava) * 0.22)

    paint_lava(end, pit, {"seed": 722}, X, Y)
    rng = random.Random(723)
    for x0, y0, x1, y1, area in components(pit, 80):
        if x1 - x0 < 40:
            continue
        # Solid ledge above = landing. No flames/drops on that well — lava stays underneath.
        overhead = solid[max(0, y0 - 120):max(0, y0 - 4), x0:x1].mean() > 0.08
        if overhead:
            continue
        for heights, colors, step, alpha in (
            ((36, 70), (C("#E8381A"), C("#FF7A1F"), C("#FFB83C")), 56, 0.85),
            ((16, 36), (C("#FF5A1F"), C("#FF9A1F"), C("#FFD84A")), 34, 0.9),
        ):
            x = x0 + rng.uniform(10, 28)
            while x < x1 - 6:
                height = rng.uniform(*heights)
                tile = flame(height, height * rng.uniform(0.28, 0.4), rng.uniform(-1.0, 1.0),
                             colors, rng.randrange(10 ** 6))
                paste_base(end, tile, x, y0 + 4, alpha)
                x += rng.uniform(0.7, 1.4) * step
        paste_base(end, lava_drops(rng.randint(4, 8), 724 + x0), (x0 + x1) / 2, y0 + 4)

    # Cliff lip before the spring: darker face, brighter top so the final drop is obvious.
    spring_x = int(np.flatnonzero(leave.any(0))[0]) if leave.any() else W
    lip = solid & zone & (X >= spring_x - 90) & (X < spring_x + 4)
    lip_face = lip & (Y > 200)
    comp(end, rgbf("#5A1018"), aa(lip_face) * 0.25)
    lip_top = top_edge & (X >= spring_x - 90) & (X <= spring_x + 2)
    comp(end, rgbf("#FFE2C0"), lip_top.astype(np.float32) * 0.8)

    if leave.any():
        ys, xs = np.flatnonzero(leave.any(1)), np.flatnonzero(leave.any(0))
        top, bottom = float(ys[0]), float(ys[-1] + 1)
        left, right = float(xs[0]), float(xs[-1] + 1)
        cx = (left + right) / 2
        paint_water(end, leave, X, Y, 725,
                    [(0, "#C8F8FF"), (0.12, "#7EE8F6"), (0.38, "#42C4E6"), (0.7, "#2A90D0"), (1, "#1A68B0")],
                    top - 10, bottom, ripple="#E8FFFF", strength=0.55)
        caustic = np.clip((np.sin(Y * 0.2 + noise(H, W, 726, 26, 2) * 14) - 0.52) * 4, 0, 1)
        comp(end, rgbf("#FFFFFF"), caustic * 0.28 * leave)
        scatter_sparkles(end, leave & (Y > top + 10) & (Y < bottom - 10), 16, 727, (3, 8),
                         ("#FFFFFF", "#D8FFFF", "#9EE8FF"), 0.85)
        foam = leave & (np.abs(Y - top) < 7)
        comp(end, rgbf("#E8FFFC"), blur(foam.astype(np.float32), 2.0) * 0.7)
        glow(end, X, Y, cx, top + 36, 70, (120, 210, 240), 0.4)
        shaft = air & (X >= left - 12) & (X <= right + 6) & (Y < top + 8)
        rise = np.exp(-np.clip(top - Y, 0, None) / 110.0)
        wisps = np.clip((noise(H, W, 728, 18, 3) - 0.38) * 3.2, 0, 1)
        comp(end, rgbf("#D8D0E4"), shaft.astype(np.float32) * rise * (0.18 + 0.5 * wisps))
        near = np.clip(1 - (top - Y) / 70.0, 0, 1)
        comp(end, rgbf("#C8F6FF"), shaft.astype(np.float32) * near * 0.4)
        # The puffs of steam rise and fade, so the game draws them: js/scenery.js.
        rays(end, X, Y, cx, -30, 0.32, 400, 730, rgbf("#E4F2FF"),
             span=(math.pi * 0.4, math.pi * 0.6), count=6)

    rgb[:] = rgb * (1.0 - fade[..., None]) + end * fade[..., None]


def paint_lava_run():
    """Underground lava tube: dark early cave, heat building toward the end pool."""
    path = os.path.join(os.path.dirname(OUT), "maps", "lava_run.png")
    im = np.asarray(Image.open(path).convert("RGBA")).astype(np.int16)
    r, g, b, a = (im[..., i] for i in range(4))
    ok = a >= 250
    solid = ok & (r < 40) & (g < 40) & (b < 40)
    pit = ok & (r > 180) & (g < 80) & (b < 80)
    leave = ok & (g > 180) & (r < 80) & (b < 80)
    X, Y, H, W = grids(solid)

    # Dark tube air — nearly black up high; only a hint of warmth near the floor.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#050208"), (0.3, "#0C040C"), (0.55, "#1A0810"), (0.75, "#3A1014"),
                (0.88, "#6A2018"), (1, "#A03820")])
    rgb *= (1 + 0.05 * crumple(H, W, 701, 50))[..., None]
    back, edge = facets(H, W, 702, 110)
    comp(rgb, rgbf("#020106"), np.clip(1 - edge / 2.0, 0, 1) * 0.45 * np.clip(1 - Y / 420, 0, 1))

    # Floor line for haze and obstacles.
    floor = np.full(W, H - 1, np.float32)
    for x in range(W):
        ys = np.flatnonzero(solid[:, x])
        if len(ys) == 0:
            continue
        breaks = np.where(np.diff(ys) > 1)[0]
        starts = [ys[0]] + [ys[i + 1] for i in breaks]
        floor[x] = float(starts[-1])
    floor = smooth_line(floor, 21)
    depth = np.clip(Y - floor[None, :], -200, 400)
    # Soft floor haze only — runtime lighting supplies the real glow.
    haze = np.exp(-np.clip(floor[None, :] - Y, 0, None) / 70)
    progress = np.clip(X / 4800.0, 0, 1)
    comp(rgb, rgbf("#FFB060"), haze * (0.12 + 0.5 * progress) * (depth < 0))

    # Rock walls: cooler early cave stone, warmer toward the pool.
    rock = ramp(np.clip((Y - (floor - 90)) / 160, 0, 1) * np.ones((1, W), np.float32),
                [(0, "#18060C"), (0.35, "#3A1014"), (0.7, "#6A1C18"), (1, "#A03020")])
    rock *= (0.88 + 0.12 * noise(H, W, 703, 40, 3))[..., None]
    rock = rock * (0.72 + 0.28 * progress[..., None])
    rim = np.clip(1 - (blur(solid.astype(np.float32), 1.8) - 0.5) * 4, 0, 1)
    comp(rock, rgbf("#0A0206"), rim * 0.9)
    # Sparse crystal flecks — brighter later in the tube.
    fleck = (noise(H, W, 704, 18, 2) > 0.82) & solid & (Y > 40)
    comp(rock, rgbf("#FFB84A"), fleck.astype(np.float32) * (0.25 + 0.55 * progress))
    # Ceiling drips / tube ribs for cave character.
    ribs = (noise(H, W, 709, 70, 2) > 0.72) & solid & (Y < floor[None, :] - 40) & (Y > 20)
    comp(rock, rgbf("#12040A"), ribs.astype(np.float32) * 0.35)
    comp(rgb, rock, aa(solid))

    paint_lava(rgb, pit, {"seed": 705}, X, Y)

    # Sparse embers — denser toward the pool.
    rng = random.Random(706)
    embers = Tile(W, H)
    for _ in range(W // 18):
        ex = rng.uniform(0, W)
        if rng.random() > 0.25 + 0.75 * (ex / max(1, W - 1)):
            continue
        ey = float(floor[int(min(W - 1, ex))]) - abs(rng.gauss(0, 70))
        rad = rng.uniform(1.0, 2.8)
        embers.circle(ex, ey, rad * 2.0, C("#FF6A1A", 55))
        embers.circle(ex, ey, rad, C(rng.choice(("#FFF0A0", "#FFD23C", "#FF9A3C")), 200))
    paste(rgb, embers.done(), 0, 0)

    # Darken the entrance half so the boulder / pool lights can tell the story.
    early = np.clip(1.0 - X / 2600.0, 0, 1)
    rgb *= (1.0 - 0.55 * early[..., None])

    paint_lava_run_finale(rgb, solid, pit, leave, X, Y, H, W)
    # Pool end keeps its heat; lift the finale zone a touch so the reveal reads.
    end_lift = np.clip((X - 4000) / 700.0, 0, 1)
    rgb[:] = np.clip(rgb * (1.0 + 0.08 * end_lift[..., None]), 0, 255)
    return rgb


LEVELS = {
    "ruby": paint_ruby,
    "beach": paint_beach,
    "underwater_cave": paint_underwater_cave,
    "ice": paint_ice,
    "cloud": paint_cloud,
    "jungle": paint_jungle,
    "moon": paint_moon,
    "sun": paint_sun,

    "lava_cave": paint_lava_cave,
    "lava_run": paint_lava_run,
    "falling": paint_falling,
    "home": paint_home,
}


if __name__ == "__main__":
    args = sys.argv[1:]
    preview = None
    if "--preview" in args:
        at = args.index("--preview")
        preview = args[at + 1]
        del args[at:at + 2]
    for level_name in args or list(LEVELS):
        print(level_name)
        save(LEVELS[level_name](), level_name, preview)
