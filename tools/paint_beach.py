"""Paints the beach: layered shore, rocky tide pools, and a cove into the sea.

Collision stays in build_beach.py. Umbrella canopies sit on the same spans the
game uses for shade. Warning signs are icons only — no letters.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw

import build_beach as world
from paint_levels import C, Tile, comp, crumple, noise, paste, ramp, rgbf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "beach.png")
UMBRELLAS = (
    (1040, 430, 150, "#FF5A6E", "#FFE08A"),
    (2140, 430, 150, "#FF8A3A", "#FFF4C8"),
    (2940, 430, 160, "#2F9B8A", "#F4FFF8"),
    (3680, 430, 140, "#E23B6A", "#FFD0DC"),
)


def umbrella(w, stripe, cream):
    h = 250
    tile = Tile(w, h)
    pole = w / 2
    tile.line([(pole, 72), (pole, h - 2)], C("#7A4630"), 5)
    tile.circle(pole, h - 4, 3.2, C("#5A3020"))
    tile.d.pieslice([2 * 3, 2 * 3, (w - 2) * 3, 66 * 3], 180, 360, fill=C(cream))
    ribs = 8
    span = 180 / ribs
    for i in range(ribs):
        if i % 2 == 0:
            continue
        a0 = 180 + i * span
        tile.d.pieslice([3 * 3, 4 * 3, (w - 3) * 3, 64 * 3], a0, a0 + span, fill=C(stripe))
    tile.d.arc([2 * 3, 2 * 3, (w - 2) * 3, 66 * 3], 180, 360, fill=C("#FFF8E8"), width=2 * 3)
    for i in range(8):
        fx = 10 + i * ((w - 24) / 7)
        tile.poly([(fx, 34), (fx + 3, 46), (fx + 7, 34)], C(stripe if i % 2 else cream))
    tile.circle(pole, 16, 4.5, C("#FFF6D8"))
    tile.circle(pole, 15, 2, C("#FFFFFF"))
    return tile.done()


def palm(lean=1, tall=200):
    """Thick patterned trunk and a full crown — closer to the volcano palms."""
    tile = Tile(150, tall)
    # Trunk with diamond patterning like the volcano trees.
    for i in range(18):
        y0 = tall - 2 - i * (tall - 58) / 18
        y1 = tall - 2 - (i + 1) * (tall - 58) / 18
        x0 = 68 + lean * i * 1.05
        x1 = 68 + lean * (i + 1) * 1.05
        w = 11 - i * 0.15
        tile.line([(x0, y0), (x1, y1)], C("#8A4A28" if i % 2 else "#A85A30"), w)
        if i % 2 == 0:
            tile.poly([(x0 - 4, y0), (x0, y0 - 5), (x0 + 4, y0), (x0, y0 + 4)], C("#C47A3A"))
    crown_x, crown_y = 68 + lean * 16, 48
    # Broad fronds layered dark → light.
    for ang, length, col in (
        (-2.85, 52, "#145A2C"), (-2.35, 58, "#1E7A38"), (-1.85, 54, "#2F9A48"),
        (-1.3, 50, "#1E7A38"), (-0.75, 56, "#3EAA52"), (-0.2, 52, "#2F9A48"),
        (0.35, 54, "#1E7A38"), (0.9, 48, "#145A2C"), (1.4, 44, "#2F9A48"),
        (1.95, 40, "#1E7A38"), (-3.3, 38, "#3EAA52"),
    ):
        x1 = crown_x + math.cos(ang) * length
        y1 = crown_y + math.sin(ang) * length * 0.58
        tile.line([(crown_x, crown_y), (x1, y1)], C(col), 3.6)
        for t in (0.35, 0.55, 0.75, 0.92):
            px = crown_x + (x1 - crown_x) * t
            py = crown_y + (y1 - crown_y) * t
            side = 1 if int(t * 10) % 2 else -1
            tile.poly([(px, py), (px + side * 9, py - 6), (px + side * 2, py + 5)], C("#7ED36A"))
            tile.poly([(px, py), (px - side * 7, py - 4), (px - side * 1, py + 4)], C("#B6E88A"))
    tile.circle(crown_x - 6, crown_y + 8, 4.2, C("#E8A24A"))
    tile.circle(crown_x + 5, crown_y + 10, 3.4, C("#C47A3A"))
    tile.circle(crown_x, crown_y + 4, 3, C("#F0C878"))
    return tile.done()


def tuft(kind=0):
    tile = Tile(40, 32)
    colors = (("#1E7A38", "#8ED67A"), ("#2F9A48", "#B6E88A"), ("#145A2C", "#7ED36A"))[kind % 3]
    for i, x in enumerate((5, 12, 20, 28, 34)):
        tip = 2 + (i + kind) % 4 * 2
        tile.line([(20, 30), (x, tip)], C(colors[0]), 2.2)
        tile.poly([(x, tip), (x + 4, tip + 6), (x - 2, tip + 5)], C(colors[1]))
    if kind % 3 == 0:
        tile.circle(14, 20, 2.4, C("#F0C878"))
        tile.circle(26, 22, 2, C("#E8A24A"))
    return tile.done()


def bush():
    tile = Tile(56, 40)
    tile.circle(20, 26, 14, C("#145A2C"))
    tile.circle(34, 24, 13, C("#1E7A38"))
    tile.circle(28, 16, 11, C("#2F9A48"))
    tile.circle(16, 18, 4, C("#8ED67A"))
    tile.circle(36, 14, 3.2, C("#F0C878"))
    tile.circle(24, 12, 2.5, C("#FFF1A8"))
    return tile.done()


def far_palm(scale=1.0):
    """Silhouette palm for distant hills."""
    h = int(70 * scale)
    tile = Tile(int(40 * scale), h)
    tile.line([(20 * scale, h - 2), (22 * scale, 22 * scale)], C("#4A3A6A"), 3.2 * scale)
    cx, cy = 22 * scale, 18 * scale
    for ang in (-2.4, -1.6, -0.8, 0.1, 0.9, 1.6):
        tile.line([(cx, cy), (cx + math.cos(ang) * 16 * scale, cy + math.sin(ang) * 9 * scale)],
                  C("#5A4A7A"), 1.8 * scale)
    return tile.done()


def shell(kind):
    tile = Tile(20, 14)
    if kind == 0:
        tile.d.arc([1 * 3, 1 * 3, 18 * 3, 16 * 3], 200, 20, fill=C("#FFF6EA"), width=2 * 3)
        tile.line([(5, 9), (10, 7), (15, 9)], C("#F0C8B0"), 1)
    elif kind == 1:
        tile.poly([(10, 1), (18, 7), (10, 13), (2, 7)], C("#FF8A7A"))
        tile.poly([(10, 3), (14, 7), (10, 11), (6, 7)], C("#FFE0A8"))
    else:
        tile.circle(7, 8, 4.5, C("#F4E4C8"))
        tile.circle(13, 7, 3.5, C("#E8C8A8"))
    return tile.done()


def driftwood():
    tile = Tile(64, 18)
    tile.line([(2, 12), (22, 7), (40, 11), (60, 5)], C("#8A5A38"), 3.8)
    tile.line([(22, 7), (26, 2)], C("#A87448"), 2.2)
    tile.circle(10, 12, 2.2, C("#C49A6A"))
    tile.circle(48, 8, 1.8, C("#E8C4A0"))
    return tile.done()


def castle():
    tile = Tile(84, 64)
    tile.poly([(6, 62), (78, 62), (70, 34), (14, 34)], C("#F3D7A4"))
    tile.poly([(22, 34), (62, 34), (56, 18), (28, 18)], C("#FFE6B8"))
    for x in (22, 38, 54):
        tile.poly(
            [(x, 18), (x + 10, 18), (x + 10, 10), (x + 7, 10), (x + 7, 4), (x + 3, 4), (x + 3, 10), (x, 10)],
            C("#FFF1D0"),
        )
    tile.line([(42, 4), (42, 0)], C("#C45A4A"), 1.6)
    tile.poly([(42, 1), (52, 3), (42, 5)], C("#E23B6A"))
    tile.circle(42, 46, 4, C("#E8B888"))
    tile.circle(28, 50, 2.4, C("#F0C8A0"))
    tile.poly([(4, 62), (80, 62), (74, 54), (10, 54)], C("#E8C090"))
    return tile.done()


def towel(stripe, cream):
    tile = Tile(84, 28)
    tile.poly([(2, 4), (80, 2), (82, 24), (4, 26)], C(cream))
    for i, x in enumerate(range(8, 76, 10)):
        if i % 2:
            tile.poly([(x, 4), (x + 8, 3), (x + 9, 23), (x + 1, 24)], C(stripe))
    tile.line([(4, 6), (78, 4)], C("#FFF8E8"), 1.3)
    return tile.done()


def rock(w, h, color):
    tile = Tile(w, h)
    tile.poly([(2, h - 2), (w * 0.3, 2), (w - 2, h * 0.4), (w * 0.7, h - 1)], C(color))
    tile.poly([(w * 0.3, 2), (w * 0.58, 1), (w - 2, h * 0.4), (w * 0.48, h * 0.32)], C("#FFE0C4"))
    return tile.done()


def sign_post(face):
    """Wooden post with an icon plate. `face` is an RGBA tile."""
    w = max(face.size[0] + 12, 56)
    h = face.size[1] + 28
    tile = Tile(w, h)
    tile.line([(w / 2, h - 2), (w / 2, 18)], C("#7A4630"), 4)
    tile.d.rounded_rectangle([2 * 3, 2 * 3, (w - 2) * 3, (face.size[1] + 10) * 3],
                             radius=4 * 3, fill=C("#F4E4C0"))
    tile.d.rounded_rectangle([4 * 3, 4 * 3, (w - 4) * 3, (face.size[1] + 8) * 3],
                             radius=3 * 3, fill=C("#FFF8E8"))
    board = tile.done()
    board.paste(face, ((w - face.size[0]) // 2, 6), face)
    return board


def icon_urchin():
    """Cute urchin with a hand and a slash — don't touch."""
    im = Image.new("RGBA", (52, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = 18, 24
    ink = (70, 36, 110, 255)
    for i in range(10):
        ang = i * (2 * math.pi / 10) - math.pi / 2
        d.line([(cx, cy), (cx + math.cos(ang) * 14, cy + math.sin(ang) * 14)], fill=ink, width=2)
        d.ellipse([cx + math.cos(ang) * 14 - 2, cy + math.sin(ang) * 14 - 2,
                   cx + math.cos(ang) * 14 + 2, cy + math.sin(ang) * 14 + 2], fill=(255, 210, 255, 255))
    d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=(168, 110, 210, 255), outline=ink, width=2)
    d.ellipse([cx - 5, cy - 3, cx - 1, cy + 1], fill=(255, 255, 255, 255))
    d.ellipse([cx + 1, cy - 3, cx + 5, cy + 1], fill=(255, 255, 255, 255))
    d.ellipse([cx - 4, cy - 2, cx - 2, cy], fill=(40, 28, 60, 255))
    d.ellipse([cx + 2, cy - 2, cx + 4, cy], fill=(40, 28, 60, 255))
    # Hand reaching
    d.ellipse([34, 18, 48, 32], fill=(255, 214, 180, 255), outline=(140, 80, 40, 255), width=2)
    d.line([(36, 20), (32, 12)], fill=(140, 80, 40, 255), width=2)
    d.ellipse([2, 2, 50, 42], outline=(220, 48, 48, 255), width=3)
    d.line([(8, 36), (44, 8)], fill=(220, 48, 48, 255), width=3)
    return im


def icon_noswim():
    im = Image.new("RGBA", (52, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Water
    d.ellipse([4, 24, 48, 40], fill=(80, 170, 210, 255), outline=(30, 90, 130, 255), width=2)
    d.arc([8, 20, 44, 36], 200, 340, fill=(230, 255, 250, 255), width=2)
    # Swimmer
    d.ellipse([22, 10, 32, 20], fill=(255, 214, 180, 255), outline=(120, 70, 40, 255), width=2)
    d.line([(27, 20), (27, 30)], fill=(40, 90, 160, 255), width=3)
    d.line([(27, 24), (18, 28)], fill=(40, 90, 160, 255), width=2)
    d.line([(27, 24), (36, 28)], fill=(40, 90, 160, 255), width=2)
    d.ellipse([2, 2, 50, 42], outline=(220, 48, 48, 255), width=3)
    d.line([(8, 36), (44, 8)], fill=(220, 48, 48, 255), width=3)
    return im


def icon_nogull():
    im = Image.new("RGBA", (56, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Gull
    d.ellipse([8, 14, 30, 30], fill=(250, 252, 255, 255), outline=(45, 70, 95, 255), width=2)
    d.ellipse([24, 8, 40, 22], fill=(250, 252, 255, 255), outline=(45, 70, 95, 255), width=2)
    d.polygon([(38, 12), (50, 14), (38, 18)], fill=(255, 170, 70, 255))
    d.ellipse([30, 11, 36, 17], fill=(30, 36, 48, 255))
    # Bread
    d.ellipse([16, 30, 34, 40], fill=(230, 180, 100, 255), outline=(140, 90, 40, 255), width=2)
    d.ellipse([2, 2, 54, 42], outline=(220, 48, 48, 255), width=3)
    d.line([(8, 36), (48, 8)], fill=(220, 48, 48, 255), width=3)
    return im


def icon_safe_swim():
    """Swimmer in open water with a green OK mark — safe to swim here."""
    im = Image.new("RGBA", (56, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([4, 22, 52, 40], fill=(70, 180, 220, 255), outline=(20, 100, 140, 255), width=2)
    d.arc([10, 18, 46, 34], 200, 340, fill=(235, 255, 250, 255), width=2)
    d.ellipse([22, 6, 34, 18], fill=(255, 214, 180, 255), outline=(120, 70, 40, 255), width=2)
    d.line([(28, 18), (28, 28)], fill=(40, 120, 180, 255), width=3)
    d.line([(28, 22), (18, 26)], fill=(40, 120, 180, 255), width=2)
    d.line([(28, 22), (38, 26)], fill=(40, 120, 180, 255), width=2)
    # Green OK ring + check
    d.ellipse([2, 2, 54, 42], outline=(40, 170, 90, 255), width=3)
    d.line([(38, 28), (44, 34), (54, 18)], fill=(40, 170, 90, 255), width=3)
    return im


def paint():
    H, W = world.H, world.W
    floor = world.FLOOR
    Y = np.arange(H, dtype=np.float32)[:, None]
    X = np.arange(W, dtype=np.float32)[None, :]
    # Clear blue sky like the volcano — warm only near the sun, not a tan wash.
    sky_t = np.clip(Y / 560.0, 0, 1) * np.ones((1, W), np.float32)
    rgb = ramp(sky_t, [(0, "#5A9EE8"), (0.35, "#8EC4F4"), (0.7, "#C8E0F8"), (1, "#E8F0F8")])
    warm = np.clip(1 - np.sqrt((X - 420) ** 2 + (Y - 90) ** 2) / 900.0, 0, 1)
    comp(rgb, rgbf("#FFE2A8"), warm * 0.35)
    # Keep the sky crisp — heavy crumple made the whole level look soft.

    # Painted sun + soft god rays in the world art (game draws the living beams too).
    sun_x, sun_y = 380.0, 78.0
    dist = np.sqrt((X - sun_x) ** 2 + (Y - sun_y) ** 2)
    comp(rgb, rgbf("#FFF8D0"), np.clip(1 - dist / 90, 0, 1) ** 1.5 * 0.9)
    comp(rgb, rgbf("#FFE089"), np.clip(1 - dist / 220, 0, 1) ** 2 * 0.45)
    ang = np.arctan2(Y - sun_y, X - sun_x)
    rays = (np.cos(ang * 7) > 0.55) & (dist > 50) & (dist < 420) & (Y < floor - 80)
    comp(rgb, rgbf("#FFE7A8"), rays.astype(np.float32) * np.clip(1 - dist / 420, 0, 1) * 0.22)

    # Layered headlands in cool purple — volcano-style silhouette hills.
    for amp, base, color, alpha, cutoff in (
        (22, 360, "#6A5A9A", 0.55, 4000),
        (16, 378, "#8A7AB0", 0.65, 3980),
        (12, 392, "#A898C0", 0.75, 3950),
        (8, 404, "#C8B8A0", 0.85, 3920),
    ):
        ridge = base + amp * np.sin(X / 280.0 + amp * 0.1) + (amp * 0.45) * np.sin(X / 90.0 + 1.1)
        # Fill down from the ridge so each hill is a mass, not a ribbon.
        if base < 380:
            hill = (Y > ridge) & (Y < 400) & (X < cutoff)
        elif base < 395:
            hill = (Y > ridge) & (Y < 415) & (X < cutoff)
        else:
            hill = (Y > ridge) & (Y < 428) & (X < cutoff)
        comp(rgb, rgbf(color), hill.astype(np.float32) * alpha)
        crest = (Y > ridge) & (Y < ridge + 5) & (X < cutoff)
        comp(rgb, rgbf("#E8D8F0"), crest.astype(np.float32) * 0.25)

    # Distant sea between hills and the beach — tall enough to read as ocean.
    dune = 408 + 5 * np.sin(X / 170.0) + 3 * np.sin(X / 55.0)
    shore = 512 + 2.5 * np.sin(X / 90.0)
    sea = (Y >= dune) & (Y < shore) & (X < 3720)
    sea_t = np.clip((Y - dune) / 100.0, 0, 1)
    water = ramp(sea_t, [(0, "#A8E8F8"), (0.2, "#4AB8D8"), (0.5, "#2A82B0"), (0.75, "#1A5E88"), (1, "#123E60")])
    water *= (0.9 + 0.12 * noise(H, W, 9, 16))[..., None]
    sea_fade = np.clip((3720 - X) / 260.0, 0, 1) * np.ones((H, 1), np.float32)
    comp(rgb, water, sea.astype(np.float32) * 0.97 * sea_fade)
    glitter = noise(H, W, 13, 12) > 0.78
    comp(rgb, rgbf("#F4FFF8"), (sea & glitter).astype(np.float32) * 0.6 * sea_fade)
    for k, phase in enumerate((0.0, 1.6, 3.1)):
        crest = dune + 10 + k * 18 + 2.6 * np.sin(X / 28.0 + phase)
        foam = (np.abs(Y - crest) < 1.7) & sea
        comp(rgb, rgbf("#F7FFFC"), foam.astype(np.float32) * (0.88 - k * 0.18) * sea_fade)

    # Soft painted cloud puffs (game draws the moving banks on top).
    for cx, cy, rx, ry, a in ((900, 100, 200, 26, 0.4), (1600, 140, 280, 32, 0.45),
                              (2500, 90, 220, 24, 0.35), (3200, 130, 260, 30, 0.4)):
        blob = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
        comp(rgb, rgbf("#FFFFFF"), np.clip(1 - blob, 0, 1) ** 1.4 * a)

    # Sand with a grass lip on top — volcano platform feel.
    sand_t = np.clip((Y - (floor - 14)) / 100.0, 0, 1) * np.ones((1, W), np.float32)
    sand = ramp(sand_t, [(0, "#FFE8BC"), (0.25, "#F2C888"), (0.6, "#E0A868"), (1, "#C88848")])
    sand *= (0.88 + 0.2 * crumple(H, W, 17, 24))[..., None]
    speck = noise(H, W, 29, 6)
    sand = sand * (0.94 + 0.12 * speck)[..., None]
    on_sand = Y >= floor - 10
    comp(rgb, sand, on_sand.astype(np.float32))
    # Green edge along the walkable surface.
    grass = (Y >= floor - 14) & (Y < floor - 2) & (X < 3840)
    grass &= ~((X >= 1580) & (X < 1840)) & ~((X >= 2430) & (X < 2710)) & ~((X >= 3270) & (X < 3550))
    grass_col = rgbf("#3EAA52") * (0.7 + 0.3 * noise(H, W, 19, 8))[..., None]
    comp(rgb, grass_col, grass.astype(np.float32) * 0.85)
    grass_hi = (Y >= floor - 14) & (Y < floor - 10) & grass
    comp(rgb, rgbf("#8ED67A"), grass_hi.astype(np.float32) * 0.5)
    damp = (Y >= floor - 8) & (Y < floor + 18)
    comp(rgb, rgbf("#D7A06A"), damp.astype(np.float32) * 0.28)
    grain = noise(H, W, 21, 8)
    ripple = (np.sin(Y / 4.2 + np.sin(X / 24.0) + grain * 2.2) > 0.58) & (Y > floor + 6)
    comp(rgb, rgbf("#F8E2BC"), ripple.astype(np.float32) * 0.26)
    pebbles = (noise(H, W, 33, 5) > 0.87) & (Y > floor + 4) & (Y < floor + 80)
    comp(rgb, rgbf("#E8C4A0"), pebbles.astype(np.float32) * 0.75)
    comp(rgb, rgbf("#C49878"), (pebbles & (grain > 0.55)).astype(np.float32) * 0.85)

    # Tide basins — rocky bowls, wider to match collision.
    stone = noise(H, W, 15, 6)
    for i, (x0, x1, basin) in enumerate(world.POOLS):
        cut = (X >= x0) & (X < x1) & (Y >= floor) & (Y < basin)
        wall_t = np.clip((Y - floor) / max(basin - floor, 1), 0, 1) * np.ones((1, W), np.float32)
        wall = ramp(wall_t, [(0, "#E8C4A0"), (0.35, "#C48A62"), (0.7, "#8A5A48"), (1, "#6A4038")])
        wall *= (0.75 + 0.4 * stone)[..., None]
        comp(rgb, wall, cut.astype(np.float32))
        chunks = cut & (stone > 0.7) & (Y < basin - 18)
        comp(rgb, rgbf("#5A3028"), chunks.astype(np.float32) * 0.7)
        mid = (x0 + x1) / 2.0
        half = (x1 - x0) / 2.0 - 12
        bowl = ((X - mid) / half) ** 2 + ((Y - (basin - 8)) / 28.0) ** 2 < 1
        comp(rgb, rgbf("#176888"), bowl.astype(np.float32) * 0.85)
        glint = ((X - (mid - 12)) / 18.0) ** 2 + ((Y - (basin - 16)) / 8.0) ** 2 < 1
        comp(rgb, rgbf("#D8FFF4"), (bowl & glint).astype(np.float32) * 0.5)
        # Wet lip
        halo = (X >= x0 - 18) & (X < x1 + 18) & (Y >= floor - 12) & (Y < floor + 12)
        halo &= ~((X >= x0 + 4) & (X < x1 - 4) & (Y >= floor))
        comp(rgb, rgbf("#C9845C"), halo.astype(np.float32) * 0.6)
        # Rock ring
        for rx, ry, rw, rh, col in (
            (x0 - 16, floor - 16, 32, 22, "#E0B89A"),
            (x1 - 14, floor - 14, 28, 20, "#C48A74"),
            (x0 + 20, floor - 10, 22, 16, "#D7A088"),
            (x1 - 40, floor - 12, 24, 18, "#A86858"),
            (x0 + 8, basin - 22, 20, 14, "#E8C4A8"),
            (x1 - 28, basin - 18, 18, 12, "#B87868"),
            ((x0 + x1) // 2 - 10, basin - 16, 16, 12, "#D7A088"),
        ):
            paste(rgb, rock(rw, rh, col), rx, ry)

    # Cliff leap into the ocean. She climbs the steps, then jumps off the edge.
    edge = world.CLIFF_EDGE
    cliff_top = world.CLIFF_TOP
    water_surf = world.WATER_SURF
    grain = noise(H, W, 14, 7)

    # Open sky over the water all the way to the right edge of the painting.
    open_sky = (X >= edge - 20) & (Y < water_surf)
    sky_end = ramp(np.clip(Y / 520.0, 0, 1) * np.ones((1, W), np.float32),
                   [(0, "#5A9EE8"), (0.4, "#8EC4F0"), (0.75, "#C8E0F4"), (1, "#E0ECF4")])
    comp(rgb, sky_end, open_sky.astype(np.float32))
    # Soft horizon haze over the open sea.
    haze = open_sky & (Y > water_surf - 80) & (Y < water_surf)
    comp(rgb, rgbf("#D8E8F8"), haze.astype(np.float32) * 0.25)

    # Cliff body and steps: packed sand / soft rock (not brick stripes).
    for x0, top, x1 in world.CLIFF_STEPS:
        body = (X >= x0) & (X < min(x1, edge)) & (Y >= top) & (Y < H)
        body_t = np.clip((Y - top) / 180.0, 0, 1) * np.ones((1, W), np.float32)
        pack = ramp(body_t, [(0, "#F0D2A8"), (0.3, "#E0B888"), (0.65, "#C49468"), (1, "#A87850")])
        pack *= (0.88 + 0.18 * grain)[..., None]
        comp(rgb, pack, body.astype(np.float32))
        lip = (X >= x0) & (X < min(x1, edge)) & (Y >= top) & (Y < top + 5)
        comp(rgb, rgbf("#FFF0D0"), lip.astype(np.float32) * 0.65)
        grass_lip = (X >= x0) & (X < min(x1, edge)) & (Y >= top - 5) & (Y < top)
        comp(rgb, rgbf("#3EAA52"), grass_lip.astype(np.float32) * 0.85)

    # Tall cliff face — weathered sandstone with a wet base.
    face = (X >= edge - 22) & (X < edge + 4) & (Y >= cliff_top - 4) & (Y < water_surf + 50)
    face_t = np.clip((Y - cliff_top) / max(water_surf - cliff_top, 1), 0, 1) * np.ones((1, W), np.float32)
    face_col = ramp(face_t, [(0, "#E8C8A0"), (0.35, "#C49A70"), (0.7, "#8A6048"), (1, "#4A3840")])
    face_col *= (0.8 + 0.28 * grain)[..., None]
    # Soft horizontal weathering, not hard brick lines.
    face_col *= (0.92 + 0.12 * np.sin(Y / 11.0))[..., None]
    comp(rgb, face_col, face.astype(np.float32))
    wet_face = face & (Y > water_surf - 48)
    comp(rgb, rgbf("#3A5868"), wet_face.astype(np.float32) * 0.4)
    # Edge highlight on the leap lip.
    leap_lip = (X >= edge - 28) & (X < edge) & (Y >= cliff_top - 3) & (Y < cliff_top + 4)
    comp(rgb, rgbf("#FFF4D8"), leap_lip.astype(np.float32) * 0.75)

    # Open ocean from the cliff to the right edge of the world art.
    surf = water_surf + 3.2 * np.sin(X / 24.0)
    ocean = (X >= edge - 2) & (Y >= surf) & (Y < H)
    ocean_t = np.clip((Y - surf) / 130.0, 0, 1) * np.ones((1, W), np.float32)
    ocean_x = np.clip((X - edge) / 160.0, 0, 1) * np.ones((H, 1), np.float32)
    near = ramp(ocean_t, [(0, "#B0F0FC"), (0.2, "#4AB8D4"), (0.5, "#1C7AAA"), (1, "#0E3A58")])
    deep = ramp(ocean_t, [(0, "#7ED4E8"), (0.35, "#165A88"), (0.7, "#0C2E48"), (1, "#06141E")])
    blend = near * (1 - ocean_x * 0.75)[..., None] + deep * (ocean_x * 0.75)[..., None]
    blend *= (0.94 + 0.08 * noise(H, W, 11, 14))[..., None]
    comp(rgb, blend, ocean.astype(np.float32) * 0.98)
    foam_lip = (np.abs(Y - surf) < 2.6) & (X >= edge - 4)
    comp(rgb, rgbf("#F4FFFC"), foam_lip.astype(np.float32) * 0.95)
    for k, phase in enumerate((0.2, 1.7, 3.3)):
        crest = surf + 9 + k * 15 + 2.4 * np.sin(X / 18.0 + phase)
        band = (np.abs(Y - crest) < 1.6) & ocean
        comp(rgb, rgbf("#E8FFF8"), band.astype(np.float32) * (0.6 - k * 0.12))
    sparkle = ocean & (noise(H, W, 17, 10) > 0.8) & (Y < surf + 40)
    comp(rgb, rgbf("#FFFFFF"), sparkle.astype(np.float32) * 0.5)

    # Waves lapping up the cliff face.
    for i, base in enumerate((water_surf - 8, water_surf + 6, water_surf + 22, water_surf + 38)):
        for bump in range(6):
            cx = edge + 6 + bump * 16 + (i % 2) * 7
            cy = base + 5 * math.sin(bump * 0.9 + i)
            rx = 12 + i * 2.5
            ry = 6 + i * 1.5
            splash = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 < 1
            splash &= X >= edge - 4
            comp(rgb, rgbf("#F7FFFC"), splash.astype(np.float32) * (0.75 - i * 0.1))
            comp(rgb, rgbf("#8EE0F0"), splash.astype(np.float32) * 0.22)

    # Far silhouette palms on the hills, then full palms on the sand.
    for px, sc in ((520, 0.7), (1100, 0.55), (1900, 0.65), (2700, 0.5), (3400, 0.6)):
        paste(rgb, far_palm(sc), px, 340)
    for px, lean in ((140, 1), (760, -1), (1460, 1), (2260, -1), (3060, 1), (3560, -1)):
        paste(rgb, palm(lean, 210), px, floor - 210)
    for px, lean in ((400, -1), (1860, 1), (2660, -1)):
        paste(rgb, palm(lean, 160), px, floor - 220)

    paste(rgb, castle(), 360, floor - 64)
    for wx in (620, 1920, 2820, 3700):
        paste(rgb, driftwood(), wx, floor + 6)
    for i, sx in enumerate((240, 700, 1160, 1400, 1860, 2340, 2760, 3160, 3660)):
        paste(rgb, shell(i % 3), sx, floor + 16 + (i % 4) * 8)

    for i, gx in enumerate(range(60, 3840, 110)):
        if any(x0 - 30 < gx < x1 + 30 for x0, x1, _b in world.POOLS):
            continue
        paste(rgb, tuft(i), gx, floor - 2)
        if i % 5 == 0:
            paste(rgb, bush(), gx + 20, floor - 18)

    for x, canopy, w, stripe, cream in UMBRELLAS:
        shade = (X >= x + 8) & (X < x + w - 8) & (Y >= floor - 4) & (Y < floor + 22)
        comp(rgb, rgbf("#C89868"), shade.astype(np.float32) * 0.35)
        paste(rgb, towel(stripe, cream), x + 16, floor + 4)
        paste(rgb, umbrella(w, stripe, cream), x, floor - 250)

    # Rocks along the cliff steps and at the leap edge.
    paste(rgb, rock(34, 22, "#C4A090"), 3860, 520)
    paste(rgb, rock(28, 18, "#A08070"), 4050, 460)
    paste(rgb, rock(36, 24, "#D7B090"), edge - 48, cliff_top - 18)
    paste(rgb, rock(26, 18, "#8A6050"), edge - 16, water_surf - 28)

    # Tufts on the cliff top.
    for gx in (4180, 4220, 4250):
        paste(rgb, tuft(gx // 90), gx, cliff_top - 18)

    # Footprints where she digs out.
    step = Tile(16, 10)
    step.circle(4, 6, 2.1, C("#E0B888"))
    step.circle(12, 4, 2.1, C("#E0B888"))
    prints = step.done()
    for i, sx in enumerate(range(250, 620, 36)):
        paste(rgb, prints, sx, floor + 8 + (i % 2) * 3)

    # Icon warning signs along the beach.
    paste(rgb, sign_post(icon_nogull()), 820, floor - 72)
    paste(rgb, sign_post(icon_urchin()), 1490, floor - 72)
    paste(rgb, sign_post(icon_noswim()), 1860, floor - 72)
    # Safe-to-swim board on the cliff top before the leap.
    swim = Tile(120, 58)
    swim.line([(60, 56), (60, 40)], C("#7A4630"), 4)
    swim.d.rounded_rectangle([2 * 3, 2 * 3, 118 * 3, 40 * 3], radius=5 * 3, fill=C("#1E7A5A"))
    swim.d.rounded_rectangle([5 * 3, 5 * 3, 115 * 3, 37 * 3], radius=4 * 3, fill=C("#E8FFF4"))
    board = swim.done()
    face = icon_safe_swim()
    board.paste(face, (6, 4), face)
    paste(rgb, board, 4160, cliff_top - 70)

    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    from PIL import ImageFont
    pen = ImageDraw.Draw(out)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/georgia.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
    pen.text((4222, cliff_top - 58), "SAFE TO", fill=(20, 90, 55), font=font)
    pen.text((4222, cliff_top - 44), "SWIM", fill=(20, 90, 55), font=font)
    # Sharp save — no whole-image blur filter.
    out.save(ART)
    print("wrote", ART)


if __name__ == "__main__":
    paint()
