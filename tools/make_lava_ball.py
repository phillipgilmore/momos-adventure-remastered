"""Hot-rock magma boulders for the Lava Run — same cobbled glow as the lava-cave ground.

Also paints soft magma globs for the downhill hazard rain.

    python tools/make_lava_ball.py
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "art", "sprites")
SIZE = 600
CX = CY = SIZE // 2


def hexrgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    pos = [p for p, _ in stops]
    cols = [hexrgb(c) for _, c in stops]
    out = np.empty(t.shape + (3,), np.float32)
    for ch in range(3):
        out[..., ch] = np.interp(t, pos, [c[ch] for c in cols])
    return out


def noise(h, w, seed, cell=40, octaves=3):
    rng = np.random.default_rng(seed)
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        c = max(2, int(cell / (2 ** o)))
        grid = rng.random((h // c + 3, w // c + 3), dtype=np.float32)
        big = Image.fromarray(grid).resize((grid.shape[1] * c, grid.shape[0] * c), Image.BICUBIC)
        total += np.asarray(big)[c:c + h, c:c + w] * amp
        norm += amp
        amp *= 0.55
    return total / norm


def blur(a, radius):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255


def facets(h, w, seed, cell=40):
    """Voronoi plates — same approach as paint_worlds.facets for lava-cave cobbles."""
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


def hot_rock(seed, radius, rotation=0, throw_globs=True):
    """Cobbled glowing rock ball — lava-cave ground language, round boulder silhouette."""
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    dx, dy = x - CX, y - CY
    if rotation:
        ang = math.radians(rotation)
        ca, sa = math.cos(ang), math.sin(ang)
        rx, ry = dx * ca - dy * sa, dx * sa + dy * ca
        dx, dy = rx, ry
    dist = np.sqrt(dx * dx + dy * dy)
    mask = np.clip((radius + 2 - dist) / 2.5, 0, 1)

    shade, edge = facets(SIZE, SIZE, seed, 38)
    # paint_cobbles: blur distance-to-crack into rounded stone domes
    dome = blur(np.clip(edge / 14, 0, 1), 2.6)
    gy, gx = np.gradient(dome)
    bevel = np.clip(-(gx + gy) * 7, -1, 1)
    heat = np.clip(1.1 - dist / (radius + 1e-3), 0, 1)

    color = ramp(np.clip(shade, 0, 1), [(0, "#F4503A"), (0.45, "#D4222C"), (1, "#9E102C")])
    color *= (0.78 + 0.16 * shade + 0.16 * dome + 0.24 * bevel)[..., None]
    crack = np.clip((0.23 - dome) * 12, 0, 1)
    color = color.copy()
    # Dark seams between stones
    color *= (1 - 0.7 * crack * (1 - heat * 0.5))[..., None]
    # Glowing cracks / underlight — lava-cave heat
    color += (np.array([255, 138, 31], np.float32) - color) * (np.clip((0.5 - dome) * 3, 0, 1) * 0.55 * heat)[..., None]
    color += (np.array([255, 228, 92], np.float32) - color) * (crack * heat * 0.65)[..., None]
    lit = np.clip(0.78 + 0.32 * (-dx / radius * 0.45 - dy / radius * 0.7), 0.5, 1.2)
    color *= lit[..., None]

    rgba = np.zeros((SIZE, SIZE, 4), np.float32)
    rgba[..., :3] = color
    rgba[..., 3] = mask * 255
    ring = np.clip(mask - np.clip((radius - 6 - dist) / 2.2, 0, 1), 0, 1)
    rgba[..., :3] = rgba[..., :3] * (1 - ring[..., None]) + np.array([48, 12, 14], np.float32) * ring[..., None]
    rgba[..., 3] = np.maximum(rgba[..., 3], ring * 255)

    bloom = np.clip((radius + 40 - dist) / 44, 0, 1) ** 1.5
    canvas = np.zeros((SIZE, SIZE, 4), np.float32)
    canvas[..., 0], canvas[..., 1], canvas[..., 2] = 255, 80, 16
    canvas[..., 3] = bloom * 100 * (1 - mask * 0.9)

    im = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8), "RGBA")
    im = Image.alpha_composite(im, Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA"))

    if throw_globs:
        globs = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        d = ImageDraw.Draw(globs)
        rng = random.Random(seed + 3)
        for _ in range(4):
            t = rng.random()
            px = CX + rng.uniform(-0.35, 0.15) * radius - t * 30
            py = CY + rng.uniform(0.15, 0.55) * radius + t * 25
            r = rng.uniform(9, 18)
            d.ellipse([px - r, py - r * 0.8, px + r, py + r * 1.2], fill=(180, 36, 10, 220))
            d.ellipse([px - r * 0.7, py - r * 0.5, px + r * 0.65, py + r * 0.8], fill=(255, 120, 28, 235))
            d.ellipse([px - r * 0.35, py - r * 0.2, px + r * 0.28, py + r * 0.35], fill=(255, 230, 110, 230))
        im = Image.alpha_composite(im, globs)
    return im


def magma_glob(seed, size_mul=1.0):
    """A single molten glob hazard — soft lava droplet, not a spark fleck."""
    rng = random.Random(seed)
    im = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Heat halo
    for r, a in ((120 * size_mul, 40), (90 * size_mul, 55)):
        d.ellipse([CX - r, CY - r, CX + r, CY + r], fill=(255, 80, 10, a))
    im = im.filter(ImageFilter.GaussianBlur(14))
    d = ImageDraw.Draw(im)
    rx = 70 * size_mul
    ry = 82 * size_mul
    # Stretch slightly — a flung glob
    d.ellipse([CX - rx - 4, CY - ry - 2, CX + rx + 4, CY + ry + 6], fill=(90, 18, 8, 255))
    d.ellipse([CX - rx, CY - ry, CX + rx, CY + ry], fill=(220, 55, 14, 255))
    d.ellipse([CX - rx * 0.72, CY - ry * 0.7, CX + rx * 0.6, CY + ry * 0.55], fill=(255, 130, 28, 255))
    d.ellipse([CX - rx * 0.4, CY - ry * 0.45, CX + rx * 0.28, CY + ry * 0.15], fill=(255, 230, 120, 240))
    # Tiny satellite drip
    if rng.random() > 0.35:
        sx = CX + rng.uniform(-30, 40) * size_mul
        sy = CY + rng.uniform(40, 70) * size_mul
        rr = 12 * size_mul
        d.ellipse([sx - rr, sy - rr, sx + rr, sy + rr * 1.3], fill=(255, 110, 25, 220))
        d.ellipse([sx - rr * 0.45, sy - rr * 0.3, sx + rr * 0.35, sy + rr * 0.5], fill=(255, 220, 100, 210))
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    hot_rock(11, 215, 0, True).save(os.path.join(OUT, "lava_ball.1.png"), optimize=True)
    hot_rock(29, 215, 28, True).save(os.path.join(OUT, "lava_ball.2.png"), optimize=True)
    hot_rock(41, 200, 8, False).save(os.path.join(OUT, "magma_chunk.1.png"), optimize=True)
    hot_rock(57, 200, 40, False).save(os.path.join(OUT, "magma_chunk.2.png"), optimize=True)
    # Magma globs replace the old flare fireballs.
    magma_glob(71, 1.0).save(os.path.join(OUT, "fireball.1.png"), optimize=True)
    magma_glob(83, 1.05).save(os.path.join(OUT, "fireball.2.png"), optimize=True)
    magma_glob(91, 0.9).save(os.path.join(OUT, "magma_glob.1.png"), optimize=True)
    magma_glob(99, 1.1).save(os.path.join(OUT, "magma_glob.2.png"), optimize=True)
    for name in ("lava_ball", "magma_chunk", "fireball", "magma_glob"):
        print("wrote", os.path.join(OUT, name + ".1.png"))


if __name__ == "__main__":
    main()
