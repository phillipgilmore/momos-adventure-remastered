"""Paints the beach: shade shore, a towering sand castle, and big tide flats.

Cel-shaded warm adventure look — chunky facets, two–three shades per material,
clean edges. Collision lives in build_beach.py; umbrella spans match levels.js.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw

import build_beach as world
from paint_levels import C, Tile, comp, crumple, noise, paste, ramp, rgbf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "beach.png")

# Must match levels.js umbrellas (x, canopyY unused here, w, stripe, cream).
UMBRELLAS = (
    (520, 430, 150, "#FF5A6E", "#FFE08A"),
    (880, 430, 150, "#5B8CFF", "#E8F0FF"),
    (1180, 430, 140, "#FF8A3A", "#FFF4C8"),
    (1960, 390, 140, "#2F9B8A", "#F4FFF8"),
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
    tile.circle(pole, 16, 4.5, C("#FFF6D8"))
    tile.circle(pole, 15, 2, C("#FFFFFF"))
    return tile.done()


def towel(stripe, cream):
    tile = Tile(70, 18)
    tile.d.rounded_rectangle([1 * 3, 2 * 3, 69 * 3, 16 * 3], radius=3 * 3, fill=C(cream))
    for i in range(5):
        tile.d.rectangle([(6 + i * 12) * 3, 4 * 3, (14 + i * 12) * 3, 14 * 3], fill=C(stripe if i % 2 else cream))
    return tile.done()


def palm(lean=1, tall=200):
    tile = Tile(150, tall)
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
    for ang, length, col in (
        (-2.85, 52, "#145A2C"), (-2.35, 58, "#1E7A38"), (-1.85, 54, "#2F9A48"),
        (-1.3, 50, "#1E7A38"), (-0.75, 56, "#3EAA52"), (-0.2, 52, "#2F9A48"),
        (0.35, 54, "#1E7A38"), (0.9, 48, "#145A2C"), (1.4, 44, "#2F9A48"),
    ):
        x1 = crown_x + math.cos(ang) * length
        y1 = crown_y + math.sin(ang) * length * 0.58
        tile.line([(crown_x, crown_y), (x1, y1)], C(col), 3.6)
        for t in (0.35, 0.55, 0.75):
            px = crown_x + (x1 - crown_x) * t
            py = crown_y + (y1 - crown_y) * t
            side = 1 if int(t * 10) % 2 else -1
            tile.poly([(px, py), (px + side * 9, py - 6), (px + side * 2, py + 5)], C("#7ED36A"))
    tile.circle(crown_x, crown_y + 4, 3, C("#F0C878"))
    return tile.done()


def tuft(kind=0):
    tile = Tile(40, 32)
    colors = (("#1E7A38", "#8ED67A"), ("#2F9A48", "#B6E88A"), ("#145A2C", "#7ED36A"))[kind % 3]
    for i, x in enumerate((5, 12, 20, 28, 34)):
        tip = 2 + (i + kind) % 4 * 2
        tile.line([(20, 30), (x, tip)], C(colors[0]), 2.2)
        tile.poly([(x, tip), (x + 4, tip + 6), (x - 2, tip + 5)], C(colors[1]))
    return tile.done()


def rock(w, h, col):
    tile = Tile(w, h)
    tile.d.ellipse([1 * 3, 2 * 3, (w - 1) * 3, (h - 1) * 3], fill=C(col))
    tile.d.ellipse([3 * 3, 3 * 3, (w * 0.55) * 3, (h * 0.55) * 3], fill=C("#FFF0D8"))
    return tile.done()


def flag(color):
    tile = Tile(36, 48)
    tile.line([(4, 2), (4, 46)], C("#7A4630"), 3)
    tile.poly([(6, 4), (32, 12), (6, 20)], C(color))
    tile.poly([(6, 4), (18, 10), (6, 14)], C("#FFFFFF"))
    return tile.done()


def sand_block(w, h, top="#F2D2A0", mid="#E0B07A", dark="#C48A58"):
    """Chunky faceted sand brick for the castle."""
    tile = Tile(w, h)
    tile.d.rectangle([0, 0, w * 3, h * 3], fill=C(mid))
    tile.d.rectangle([0, 0, w * 3, 5 * 3], fill=C(top))
    tile.d.rectangle([0, (h - 6) * 3, w * 3, h * 3], fill=C(dark))
    tile.d.rectangle([0, 0, 4 * 3, h * 3], fill=C(top))
    tile.d.rectangle([(w - 5) * 3, 0, w * 3, h * 3], fill=C(dark))
    # Rivet / shell detail
    tile.circle(w * 0.3, h * 0.45, 2.2, C("#FFF0D0"))
    tile.circle(w * 0.7, h * 0.55, 1.8, C("#D7A06A"))
    return tile.done()


def merlon(w=28, h=34):
    tile = Tile(w, h)
    tile.d.rectangle([0, 10 * 3, w * 3, h * 3], fill=C("#E8C490"))
    tile.d.rectangle([2 * 3, 0, (w - 2) * 3, 14 * 3], fill=C("#F4D8A8"))
    tile.d.rectangle([0, 10 * 3, 3 * 3, h * 3], fill=C("#FFF0D0"))
    return tile.done()


def bucket():
    tile = Tile(28, 36)
    tile.d.polygon([8 * 3, 8 * 3, 20 * 3, 8 * 3, 24 * 3, 30 * 3, 4 * 3, 30 * 3], fill=C("#D4A05A"))
    tile.d.polygon([10 * 3, 10 * 3, 16 * 3, 10 * 3, 18 * 3, 26 * 3, 8 * 3, 26 * 3], fill=C("#F0D090"))
    tile.line([(8, 8), (20, 8)], C("#7A4630"), 3)
    tile.circle(14, 6, 2.4, C("#7A4630"))
    return tile.done()


def arch_window(w=22, h=32):
    tile = Tile(w, h)
    tile.d.rounded_rectangle([1 * 3, 6 * 3, (w - 1) * 3, (h - 1) * 3], radius=8 * 3, fill=C("#5A3040"))
    tile.d.ellipse([2 * 3, 1 * 3, (w - 2) * 3, 18 * 3], fill=C("#5A3040"))
    tile.d.ellipse([5 * 3, 6 * 3, 12 * 3, 16 * 3], fill=C("#8EC4F0"))
    return tile.done()


def paint_castle(rgb, X, Y, H, W):
    """Keep, towers, courtyard — chunky sand facets, not stacked boxes."""
    grain = noise(H, W, 14, 9)
    for x0, y0, x1, y1 in world.CASTLE:
        body = (X >= x0) & (X < x1) & (Y >= y0) & (Y < min(y1, H))
        t = np.clip((Y - y0) / max(y1 - y0, 1), 0, 1) * np.ones((1, W), np.float32)
        pack = ramp(t, [(0, "#F8E0B4"), (0.22, "#E8C490"), (0.55, "#D0A070"), (1, "#A87248")])
        pack *= (0.9 + 0.16 * grain)[..., None]
        band = (np.sin((X - x0) / 22.0) > 0).astype(np.float32)
        pack = pack * (0.93 + 0.09 * band)[..., None]
        comp(rgb, pack, body.astype(np.float32))
        lip = (X >= x0) & (X < x1) & (Y >= y0) & (Y < y0 + 6)
        comp(rgb, rgbf("#FFF4D8"), lip.astype(np.float32) * 0.72)
        shade = (X >= x0) & (X < x0 + 10) & (Y >= y0) & (Y < min(y1, H))
        comp(rgb, rgbf("#FFF6DC"), shade.astype(np.float32) * 0.25)
        if x1 - x0 > 120:
            grass = (X >= x0 + 8) & (X < x1 - 8) & (Y >= y0 - 6) & (Y < y0)
            comp(rgb, rgbf("#3EAA52"), grass.astype(np.float32) * 0.8)

    # Round keep mass over the high walk
    keep = ((X - 2580) / 150.0) ** 2 + ((Y - 310) / 210.0) ** 2 < 1
    keep &= (Y > 170) & (Y < 470)
    keep_t = np.clip((Y - 170) / 300.0, 0, 1) * np.ones((1, W), np.float32)
    keep_col = ramp(keep_t, [(0, "#F6D8A8"), (0.4, "#E0B078"), (1, "#B07A48")])
    keep_col *= (0.92 + 0.12 * grain)[..., None]
    comp(rgb, keep_col, keep.astype(np.float32) * 0.92)

    # Moat
    moat = (X >= 1580) & (X < 1780) & (Y >= 520) & (Y < 560)
    comp(rgb, rgbf("#2A88B0"), moat.astype(np.float32) * 0.7)
    comp(rgb, rgbf("#D8FFF8"), (moat & (noise(H, W, 11, 3) > 0.68)).astype(np.float32) * 0.5)
    # Gate posts
    for gx in (1548, 1788):
        post = (X >= gx) & (X < gx + 16) & (Y >= 430) & (Y < 512)
        comp(rgb, rgbf("#C48A50"), post.astype(np.float32))

    for mx in range(2320, 2920, 34):
        paste(rgb, merlon(), mx, 216)
    for mx in range(2488, 2668, 36):
        paste(rgb, merlon(32, 42), mx, 140)
    paste(rgb, flag("#FF5A6E"), 2508, 98)
    paste(rgb, flag("#5B8CFF"), 2640, 92)
    paste(rgb, flag("#FFB14A"), 2810, 128)
    paste(rgb, flag("#FFF4C8"), 2360, 198)

    for wx, wy in ((2520, 220), (2588, 220), (2656, 220), (2200, 340), (2260, 340), (2800, 230)):
        paste(rgb, arch_window(), wx, wy)

    paste(rgb, bucket(), 2500, 160)
    paste(rgb, bucket(), 2610, 160)
    paste(rgb, bucket(), 2808, 178)

    for px, py in ((1980, 444), (2220, 364), (2560, 224), (3000, 338), (3320, 418)):
        paste(rgb, sand_block(40, 30), px, py)

    # Courtyard palms — shade after the shore umbrellas.
    paste(rgb, palm(-1, 210), 1800, 260)
    paste(rgb, palm(1, 190), 2520, 60)
    paste(rgb, palm(-1, 180), 3120, 180)
    paste(rgb, palm(1, 160), 3320, 280)


def paint():
    H, W = world.H, world.W
    floor = world.FLOOR
    Y = np.arange(H, dtype=np.float32)[:, None]
    X = np.arange(W, dtype=np.float32)[None, :]

    sky_t = np.clip(Y / 560.0, 0, 1) * np.ones((1, W), np.float32)
    rgb = ramp(sky_t, [(0, "#4A90E0"), (0.35, "#7EB8F0"), (0.7, "#C0DCF8"), (1, "#E8F2FA")])
    warm = np.clip(1 - np.sqrt((X - 380) ** 2 + (Y - 80) ** 2) / 850.0, 0, 1)
    comp(rgb, rgbf("#FFE2A8"), warm * 0.32)

    sun_x, sun_y = 360.0, 72.0
    dist = np.sqrt((X - sun_x) ** 2 + (Y - sun_y) ** 2)
    comp(rgb, rgbf("#FFF8D0"), np.clip(1 - dist / 85, 0, 1) ** 1.5 * 0.92)
    comp(rgb, rgbf("#FFE089"), np.clip(1 - dist / 210, 0, 1) ** 2 * 0.4)
    ang = np.arctan2(Y - sun_y, X - sun_x)
    rays = (np.cos(ang * 7) > 0.55) & (dist > 48) & (dist < 400) & (Y < floor - 100)
    comp(rgb, rgbf("#FFE7A8"), rays.astype(np.float32) * np.clip(1 - dist / 400, 0, 1) * 0.2)

    # Cool purple headlands (volcano language)
    for amp, base, color, alpha, cutoff in (
        (24, 350, "#5A4A8A", 0.5, 3400),
        (18, 368, "#7A6AA8", 0.6, 3600),
        (12, 384, "#9A8AB8", 0.7, 3800),
        (8, 398, "#C8B8A8", 0.8, 4000),
    ):
        ridge = base + amp * np.sin(X / 300.0 + amp * 0.08) + amp * 0.4 * np.sin(X / 95.0)
        hill = (Y > ridge) & (Y < base + 40) & (X < cutoff)
        comp(rgb, rgbf(color), hill.astype(np.float32) * alpha)

    # Distant sea behind the shade shore only
    dune = 410 + 5 * np.sin(X / 180.0)
    shore = 508 + 2.5 * np.sin(X / 95.0)
    sea = (Y >= dune) & (Y < shore) & (X < world.PHASE_CASTLE + 40)
    sea_t = np.clip((Y - dune) / 95.0, 0, 1)
    water = ramp(sea_t, [(0, "#A8E8F8"), (0.25, "#4AB8D8"), (0.55, "#2A82B0"), (1, "#123E60")])
    water *= (0.92 + 0.1 * noise(H, W, 9, 16))[..., None]
    comp(rgb, water, sea.astype(np.float32) * 0.96)
    for k, phase in enumerate((0.0, 1.7, 3.2)):
        crest = dune + 12 + k * 16 + 2.4 * np.sin(X / 26.0 + phase)
        foam = (np.abs(Y - crest) < 1.6) & sea
        comp(rgb, rgbf("#F7FFFC"), foam.astype(np.float32) * (0.85 - k * 0.18))

    for cx, cy, rx, ry, a in ((700, 95, 180, 24, 0.42), (1500, 120, 240, 28, 0.38),
                              (2600, 85, 200, 22, 0.35), (4000, 110, 260, 30, 0.4)):
        blob = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
        comp(rgb, rgbf("#FFFFFF"), np.clip(1 - blob, 0, 1) ** 1.4 * a)

    # Sand floor
    sand_t = np.clip((Y - (floor - 14)) / 110.0, 0, 1) * np.ones((1, W), np.float32)
    sand = ramp(sand_t, [(0, "#FFE8BC"), (0.25, "#F2C888"), (0.6, "#E0A868"), (1, "#C88848")])
    sand *= (0.9 + 0.16 * crumple(H, W, 17, 24))[..., None]
    on_sand = Y >= floor - 10
    comp(rgb, sand, on_sand.astype(np.float32))
    grass = (Y >= floor - 14) & (Y < floor - 2) & (X < world.PHASE_TIDE)
    for x0, x1, _b in world.POOLS:
        grass &= ~((X >= x0) & (X < x1))
    grass &= ~((X >= 1580) & (X < 1780))
    comp(rgb, rgbf("#3EAA52"), grass.astype(np.float32) * 0.82)
    comp(rgb, rgbf("#8ED67A"), ((Y >= floor - 14) & (Y < floor - 10) & grass).astype(np.float32) * 0.45)

    paint_castle(rgb, X, Y, H, W)

    # Tide basins
    stone = noise(H, W, 15, 6)
    for i, (x0, x1, basin) in enumerate(world.POOLS):
        cut = (X >= x0) & (X < x1) & (Y >= floor) & (Y < basin)
        wall_t = np.clip((Y - floor) / max(basin - floor, 1), 0, 1) * np.ones((1, W), np.float32)
        wall = ramp(wall_t, [(0, "#E8C4A0"), (0.35, "#C48A62"), (0.7, "#8A5A48"), (1, "#6A4038")])
        wall *= (0.78 + 0.35 * stone)[..., None]
        comp(rgb, wall, cut.astype(np.float32))
        mid = (x0 + x1) / 2.0
        half = (x1 - x0) / 2.0 - 16
        bowl = ((X - mid) / half) ** 2 + ((Y - (basin - 10)) / 32.0) ** 2 < 1
        comp(rgb, rgbf("#176888"), bowl.astype(np.float32) * 0.88)
        glint = ((X - (mid - 20)) / 22.0) ** 2 + ((Y - (basin - 20)) / 10.0) ** 2 < 1
        comp(rgb, rgbf("#D8FFF4"), (bowl & glint).astype(np.float32) * 0.55)
        for rx, ry, rw, rh, col in (
            (x0 - 18, floor - 18, 36, 24, "#E0B89A"),
            (x1 - 20, floor - 16, 32, 22, "#C48A74"),
            (x0 + 40, floor - 12, 28, 18, "#D7A088"),
            (x1 - 60, floor - 14, 30, 20, "#A86858"),
        ):
            paste(rgb, rock(rw, rh, col), rx, ry)

    # Cliff + open sea (reuse prior look, new edge coords)
    edge = world.CLIFF_EDGE
    cliff_top = world.CLIFF_TOP
    water_surf = world.WATER_SURF
    grain = noise(H, W, 14, 7)

    open_sky = (X >= edge - 20) & (Y < water_surf)
    sky_end = ramp(np.clip(Y / 520.0, 0, 1) * np.ones((1, W), np.float32),
                   [(0, "#5A9EE8"), (0.4, "#8EC4F0"), (0.75, "#C8E0F4"), (1, "#E0ECF4")])
    comp(rgb, sky_end, open_sky.astype(np.float32))

    for x0, top, x1 in world.CLIFF_STEPS:
        body = (X >= x0) & (X < min(x1, edge)) & (Y >= top) & (Y < H)
        body_t = np.clip((Y - top) / 180.0, 0, 1) * np.ones((1, W), np.float32)
        pack = ramp(body_t, [(0, "#F0D2A8"), (0.3, "#E0B888"), (0.65, "#C49468"), (1, "#A87850")])
        pack *= (0.88 + 0.18 * grain)[..., None]
        comp(rgb, pack, body.astype(np.float32))
        lip = (X >= x0) & (X < min(x1, edge)) & (Y >= top) & (Y < top + 5)
        comp(rgb, rgbf("#FFF0D0"), lip.astype(np.float32) * 0.65)

    face = (X >= edge - 22) & (X < edge + 4) & (Y >= cliff_top - 4) & (Y < water_surf + 50)
    face_t = np.clip((Y - cliff_top) / max(water_surf - cliff_top, 1), 0, 1) * np.ones((1, W), np.float32)
    face_col = ramp(face_t, [(0, "#E8C8A0"), (0.35, "#C49A70"), (0.7, "#8A6048"), (1, "#4A3840")])
    face_col *= (0.82 + 0.26 * grain)[..., None]
    comp(rgb, face_col, face.astype(np.float32))

    surf = water_surf + 3.2 * np.sin(X / 24.0)
    ocean = (X >= edge - 2) & (Y >= surf) & (Y < H)
    ocean_t = np.clip((Y - surf) / 130.0, 0, 1) * np.ones((1, W), np.float32)
    near = ramp(ocean_t, [(0, "#B0F0FC"), (0.2, "#4AB8D4"), (0.5, "#1C7AAA"), (1, "#0E3A58")])
    comp(rgb, near, ocean.astype(np.float32) * 0.98)
    foam_lip = (np.abs(Y - surf) < 2.6) & (X >= edge - 4)
    comp(rgb, rgbf("#F4FFFC"), foam_lip.astype(np.float32) * 0.95)

    # Props — shade shore
    for px, lean in ((160, 1), (640, -1), (980, 1)):
        paste(rgb, palm(lean, 200), px, floor - 200)
    for i, gx in enumerate(range(40, 1280, 100)):
        paste(rgb, tuft(i), gx, floor - 2)

    for x, _cy, w, stripe, cream in UMBRELLAS:
        shade = (X >= x + 8) & (X < x + w - 8) & (Y >= floor - 4) & (Y < floor + 22)
        comp(rgb, rgbf("#C89868"), shade.astype(np.float32) * 0.35)
        paste(rgb, towel(stripe, cream), x + 16, floor + 4)
        paste(rgb, umbrella(w, stripe, cream), x, floor - 250)

    # Footprints at the landing
    step = Tile(16, 10)
    step.circle(4, 6, 2.1, C("#E0B888"))
    step.circle(12, 4, 2.1, C("#E0B888"))
    prints = step.done()
    for i, sx in enumerate(range(200, 480, 34)):
        paste(rgb, prints, sx, floor + 8 + (i % 2) * 3)

    # Tide flat tufts
    for i, gx in enumerate(range(3500, 4660, 90)):
        if any(x0 - 20 < gx < x1 + 20 for x0, x1, _b in world.POOLS):
            continue
        paste(rgb, tuft(i), gx, floor - 2)

    paste(rgb, rock(34, 22, "#C4A090"), 4700, 520)
    paste(rgb, rock(28, 18, "#A08070"), 4900, 460)

    # Safe swim board
    swim = Tile(120, 58)
    swim.line([(60, 56), (60, 40)], C("#7A4630"), 4)
    swim.d.rounded_rectangle([2 * 3, 2 * 3, 118 * 3, 40 * 3], radius=5 * 3, fill=C("#1E7A5A"))
    swim.d.rounded_rectangle([5 * 3, 5 * 3, 115 * 3, 37 * 3], radius=4 * 3, fill=C("#E8FFF4"))
    paste(rgb, swim.done(), edge - 120, cliff_top - 70)

    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    out.save(ART)
    print("wrote", ART, out.size)


if __name__ == "__main__":
    paint()
