"""Paints Ruby Mine from maps/ruby_block.png and build_ruby_mine.py."""
import os
import random

import numpy as np
from PIL import Image

import build_ruby_mine as world
from paint_levels import C, SS, Tile, blur, comp, crumple, noise, paste, paste_base, ramp, rgbf


def zebra_idol(tall=150, seed=0):
    """Carved alien monolith: worn stone, deep stripe inlay, and a watching mask."""
    rng = random.Random(seed)
    w = 78
    tile = Tile(w, tall)
    # Weathered stone shaft with a flared base.
    tile.poly([(10, tall - 4), (w - 10, tall - 4), (w - 16, tall - 28), (16, tall - 28)], C("#6A4A38"))
    tile.d.rounded_rectangle([12 * SS, 6 * SS, (w - 12) * SS, (tall - 26) * SS], radius=10 * SS, fill=C("#C4A888"))
    tile.d.rounded_rectangle([18 * SS, 14 * SS, (w - 18) * SS, (tall - 34) * SS], radius=8 * SS, fill=C("#EDE2D0"))
    # Inlaid zebra bands that taper — older than Corp's tidy stripes.
    for i, y0 in enumerate(range(28, tall - 50, 14)):
        inset = 22 + (i % 3) * 2
        if i % 2 == 0:
            tile.d.rectangle([inset * SS, y0 * SS, (w - inset) * SS, (y0 + 8) * SS], fill=C("#1A1028"))
        else:
            tile.d.rectangle([inset * SS, y0 * SS, (w - inset) * SS, (y0 + 3) * SS], fill=C("#8A7060", 120))
    # Mask face near the crown.
    tile.d.ellipse([22 * SS, 18 * SS, (w - 22) * SS, 58 * SS], fill=C("#F7F0E4"))
    tile.d.ellipse([22 * SS, 18 * SS, (w - 22) * SS, 58 * SS], outline=C("#2A1840"), width=2 * SS)
    for ex in (32, w - 32):
        tile.circle(ex, 34, 7, C("#1A1028"))
        tile.circle(ex, 33, 3.2, C("#FFE45C"))
        tile.circle(ex - 1, 31, 1.2, C("#FFFFFF"))
    # Brow / crest horns.
    tile.poly([(28, 16), (34, 4), (38, 16)], C("#2A1840"))
    tile.poly([(w - 28, 16), (w - 34, 4), (w - 38, 16)], C("#2A1840"))
    tile.poly([(w / 2 - 4, 48), (w / 2 + 4, 48), (w / 2, 56)], C("#2A1840"))
    # Tiny rune chips down the sides.
    for _ in range(5):
        rx = rng.randint(16, 22)
        ry = rng.randint(64, tall - 48)
        tile.line([(rx, ry), (rx + 6, ry - 2)], C("#5A3A28", 160), 1.2)
        tile.line([(w - rx, ry + 4), (w - rx - 6, ry + 1)], C("#5A3A28", 160), 1.2)
    return tile.done()


def seal_shaft(rgb, X, Y):
    """Striped jambs around the service-elevator shaft. The shaft itself stays open."""
    from paint_worlds import aa, glow
    x0, y0, x1, y1 = world.SHAFT
    cx = (x0 + x1) / 2
    glow(rgb, X, Y, cx, (y0 + y1) / 2, 120, (180, 70, 110), 0.55)
    glow(rgb, X, Y, cx, world.DECK_TOP, 70, (255, 210, 120), 0.45)
    jamb = 14
    # Stripes only on the header. The walk-in below world.SEAL[3] stays open.
    left = (X >= x0 - jamb) & (X < x0) & (Y >= world.SHAFT_CAP[3]) & (Y < world.SEAL[3])
    right = (X >= x1) & (X < x1 + jamb) & (Y >= 250) & (Y < y1)
    stripe = (((Y.astype(np.int32) // 16) % 2) == 0) & (left | right)
    comp(rgb, rgbf("#5A2438"), aa(left | right) * 0.35)
    comp(rgb, rgbf("#FFE45C"), aa(stripe) * 0.9)
    # Floor chevrons pointing into the open bay.
    for ax in range(x0 - 70, x0 - 8, 22):
        chev = Tile(12, 10)
        chev.poly([(2, 1), (10, 5), (2, 9), (4, 5)], C("#FFE45C"))
        paste(rgb, chev.done(), ax, world.FLOOR - 22, 0.9)


def sealed_earth_gate(rgb, X, Y, box):
    """Dormant Earth portal: meadow glow locked behind a carved zebra seal-ring."""
    from paint_worlds import aa, glow
    x0, y0, x1, y1 = box
    gate = (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
    shade = np.clip((Y - y0) / max(y1 - y0, 1), 0, 1)
    stone = ramp(shade * np.ones((1, X.shape[1]), np.float32),
                 [(0, "#5A4868"), (0.45, "#3A2A50"), (1, "#241830")])
    comp(rgb, stone, aa(gate))
    cx, cy = (x0 + x1) / 2, y0 + 120
    glow(rgb, X, Y, cx, cy, 120, (40, 140, 70), 0.8)
    glow(rgb, X, Y, cx, cy, 54, (180, 220, 120), 0.65)
    face = Tile(x1 - x0, y1 - y0)
    w, h = x1 - x0, y1 - y0
    # Outer carved ring with stripe wedges.
    face.circle(w / 2, 120, 78, C("#E8DFC8"))
    face.circle(w / 2, 120, 68, C("#1A1438"))
    for i in range(12):
        a0 = i * 30
        col = C("#E8DFC8") if i % 2 == 0 else C("#2A1840")
        face.d.pieslice([(w / 2 - 78) * SS, (120 - 78) * SS, (w / 2 + 78) * SS, (120 + 78) * SS],
                        a0, a0 + 30, fill=col)
    face.circle(w / 2, 120, 52, C("#143028"))
    face.circle(w / 2, 120, 40, C("#2A6A38"))
    face.circle(w / 2, 120, 22, C("#A8F090"))
    face.circle(w / 2, 120, 10, C("#E8FFE0"))
    # Lock bars across the iris.
    face.line([(w / 2 - 70, 120), (w / 2 + 70, 120)], C("#1A1438"), 7)
    face.line([(w / 2, 50), (w / 2, 190)], C("#1A1438"), 7)
    # Pedestal stripes below the ring.
    for band_y in (220, 270, 320):
        face.d.rectangle([24 * SS, band_y * SS, (w - 24) * SS, (band_y + 14) * SS], fill=C("#E8DFC8", 200))
        face.d.rectangle([24 * SS, (band_y + 14) * SS, (w - 24) * SS, (band_y + 22) * SS], fill=C("#1A1438", 180))
    paste(rgb, face.done(), x0, y0, 0.94)


def paint():
    from paint_worlds import (aa, depth_below_top, facets, gem, glow, grids, ridges, scatter_sparkles,
                              shards, sign_words, sun_door)

    im = np.asarray(Image.open(world.MAP).convert("RGB")).astype(np.int16)
    r, g, b = (im[..., i] for i in range(3))
    solid = (r < 40) & (g < 40) & (b < 40)
    pit = (r > 180) & (g < 80) & (b < 80)
    leave = (g > 180) & (r < 80) & (b < 80)
    blue = (b > 180) & (r < 90) & (g < 60)
    X, Y, H, W = grids(solid)

    floor = solid & (Y >= world.FLOOR)
    deck = solid & (Y >= world.DECK_TOP) & (Y < world.DECK_BOT)
    structure = solid & ~floor

    # Cave wall: Corp wine → archive violet → chamber gold toward the Sun gate.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#1E0B33"), (0.45, "#4A1240"), (0.8, "#7A1B3C"), (1, "#8E2238")])
    rgb *= (1 + 0.09 * crumple(H, W, 31, 60))[..., None]
    back, edge = facets(H, W, 32, 120)
    rgb *= (0.94 + 0.12 * back)[..., None]
    archive = np.clip((X - 3000) / 2200, 0, 1) * np.clip((5600 - X) / 800, 0, 1)
    comp(rgb, rgbf("#2A1858"), archive * 0.35 * np.ones((H, 1), np.float32))
    chamber = np.clip((X - 5600) / 2800, 0, 1)
    comp(rgb, rgbf("#A03828"), chamber * 0.28 * np.ones((H, 1), np.float32))
    ridges(rgb, Y, W, 33, [(430, 110, "#6A2058", 0.45), (470, 80, "#8A2A5C", 0.5), (505, 46, "#A8385E", 0.6)],
           seg=(26, 90))
    ridges(rgb, Y, W, 34, [(70, 70, "#2A0E3A", 0.75), (34, 44, "#14061F", 0.9)], seg=(24, 80), from_top=True)

    # Ore chutes.
    for x0, x1 in world.PITS:
        chute = pit & (X >= x0) & (X < x1)
        depth = np.clip((Y - world.FLOOR) / (H - world.FLOOR), 0, 1)
        comp(rgb, ramp(depth * np.ones((1, W), np.float32),
                       [(0, "#2A0A18"), (0.4, "#5A1020"), (1, "#1A0810")]), aa(chute))

    # Light: Earth gate (green, sealed), Sun door, cave mouth.
    ex0, ey0, ex1, ey1 = world.EARTH_GATE
    glow(rgb, X, Y, (ex0 + ex1) / 2, (ey0 + ey1) / 2 - 40, 220, (30, 110, 60), 0.55)
    sx0, sy0, sx1, sy1 = world.SUN_DOOR
    cx, cy = (sx0 + sx1) / 2, (sy0 + sy1) / 2
    glow(rgb, X, Y, cx, cy, 340, (140, 70, 10), 0.9)
    mouth = np.clip((X - (W - 500)) / 500, 0, 1) ** 2
    comp(rgb, rgbf("#FFD98A"), mouth * 0.7 * np.ones((H, 1), np.float32))
    scatter_sparkles(rgb, ~solid & (Y < 500) & (Y > 40), 220, 36, (2, 6), ("#FFB0C8", "#FFFFFF", "#FF7090"), 0.7)
    # Ancient gold dust in the chamber.
    scatter_sparkles(rgb, ~solid & (X > 5600) & (Y < 480), 80, 41, (3, 7), ("#FFE45C", "#FFFFFF", "#FFB060"), 0.85)

    # Ruby floor.
    depth = np.clip((Y - world.FLOOR) / 80.0, 0, 1) * np.ones((1, W), np.float32)
    ground = ramp(depth, [(0, "#FF6274"), (0.15, "#F52C46"), (0.55, "#C81232"), (1, "#8A0A2C")])
    shade, edge = facets(H, W, 37, 64)
    ground *= (0.86 + 0.28 * shade)[..., None]
    comp(ground, rgbf("#FFB4C4"), np.clip(1 - edge / 2.0, 0, 1) * 0.45)
    top = depth_below_top(floor)
    comp(ground, rgbf("#FFE4EA"), np.clip(4 - top, 0, 1) * 0.85 * floor)
    # Archive floor shifts cooler/stone.
    arch_floor = floor & (X >= 3060) & (X < 5600)
    comp(ground, rgbf("#6A4A88"), aa(arch_floor) * 0.35)
    # Chamber dais floor warmer.
    dais = solid & (Y >= world.DAIS[1]) & (Y < world.DAIS[3]) & (X >= world.DAIS[0]) & (X < world.DAIS[2])
    comp(ground, rgbf("#FFB060"), aa(dais) * 0.4)
    comp(rgb, ground, aa(floor))
    # Paint dais / steps as metal-gold after structure pass — included in structure via solid.

    # Metal scaffolds / deck / rails / seal / totems.
    shade, edge = facets(H, W, 40, 40)
    metal = ramp(0.3 + 0.5 * shade, [(0, "#3A3058"), (0.5, "#8A82B8"), (1, "#D0CAF0")])
    seams = (((X % 36) < 1.4) | ((Y % 28) < 1.2)) & structure
    comp(metal, rgbf("#1A1438"), seams * 0.55)
    rim = np.clip(1 - (blur(structure.astype(np.float32), 1.3) - 0.5) * 5, 0, 1) * structure
    comp(metal, rgbf("#2A2466"), rim * 0.7)
    comp(metal, rgbf("#FF8496"), aa(deck) * 0.2)
    # Gallery walk: warm grate over the army, with a lip rail along the near edge.
    cx0, cy0, cx1, cy1 = world.CATWALK
    walk = deck & (X >= cx0) & (X < cx1)
    comp(metal, rgbf("#E0B060"), aa(walk) * 0.45)
    rail = walk & (Y >= cy0) & (Y < cy0 + 6)
    comp(metal, rgbf("#FFE45C"), aa(rail) * 0.7)
    # Archive plinths: warm carved stone.
    for x0, y0, x1, y1 in world.TOTEMS:
        totem = structure & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(metal, rgbf("#C8B090"), aa(totem) * 0.7)
    # Roof teeth: darker violet overhangs.
    for x0, y0, x1, y1 in world.ARCHIVE_TEETH:
        tooth = structure & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(metal, rgbf("#3A2060"), aa(tooth) * 0.45)
    # Seal wall: warning red.
    seal = structure & (X >= world.SEAL[0]) & (X < world.SEAL[2])
    comp(metal, rgbf("#8A2030"), aa(seal) * 0.4)
    comp(rgb, metal, aa(structure))

    # Earth gate carved face (overwrites metal for that box).
    sealed_earth_gate(rgb, X, Y, world.EARTH_GATE)
    seal_shaft(rgb, X, Y)

    # Arrival ledge glow (moon shaft).
    lx0, ly0, lx1, ly1 = world.LEDGE
    glow(rgb, X, Y, (lx0 + lx1) / 2, ly0, 90, (180, 40, 80), 0.5)

    # Decorative shards / hanging crystals.
    rng = random.Random(39)
    x = 80.0
    while x < W - 200:
        xi = int(x)
        if floor[:, xi].any() and not any(abs(xi - (box[0] + box[2]) / 2) < 60 for box in world.RUBIES):
            paste_base(rgb, shards(rng.uniform(14, 30), rng.randrange(10 ** 6)), xi, world.FLOOR + 2)
        x += rng.uniform(140, 320)
    x = 60.0
    while x < 5600:
        paste(rgb, shards(rng.uniform(28, 56), rng.randrange(10 ** 6), hang=True), x, -2, 0.85)
        x += rng.uniform(180, 400)

    for i, box in enumerate(world.RUBIES):
        x0, y0, x1, y1 = box
        glow(rgb, X, Y, (x0 + x1) / 2, (y0 + y1) / 2, 36, (160, 20, 60), 0.35)

    # Relic army under the gallery, plus the two flanking the Earth gate.
    idol_spots = []
    for i, (x0, y0, x1, y1) in enumerate(world.TOTEMS):
        tall = 150 if i % 2 else 132
        idol_spots.append((x0 - 8, y0 - tall + 8, tall, 30 + i))
    idol_spots += [(6010, 250, 170, 21), (6350, 250, 170, 22)]
    for tx, ty, tall, seed in idol_spots:
        paste(rgb, zebra_idol(tall, seed), tx, ty, 0.96)

    def board(x, y, lines, face="#1B1848", words="#FFE45C", wide=168, tall=56):
        tile = Tile(wide, tall + 28)
        tile.line([(wide / 2, tall + 24), (wide / 2, tall - 2)], C("#2A2466"), 5)
        tile.d.rounded_rectangle([4 * SS, 4 * SS, (wide - 4) * SS, (tall - 4) * SS], radius=8 * SS, fill=C("#2A2466"))
        tile.d.rounded_rectangle([8 * SS, 8 * SS, (wide - 8) * SS, (tall - 8) * SS], radius=6 * SS, fill=C(face))
        paste(rgb, tile.done(), x - wide / 2, y - tall - 24)
        sign_words(rgb, (x - wide / 2 + 8, y - tall - 16, x + wide / 2 - 8, y - 36), lines, words)

    board(world.SIGNS["mine"], world.FLOOR, [("ZEBRA CORP", 13), ("RUBY MINE", 14)])
    board(world.SIGNS["careful"], world.FLOOR, [("Don't linger", 12), ("on the gems", 12)], words="#FF8496")
    board(world.SIGNS["lift"], world.FLOOR, [("ORE LIFT", 14), ("Ride up >>>", 12)])
    board(world.SIGNS["seal"], world.FLOOR, [("SERVICE LIFT", 13), ("Step on, ride up", 11)], face="#4A1020", words="#FF8A9A")
    board(world.SIGNS["archive"], world.CATWALK[1], [("GALLERY", 14), ("Army below", 12)], face="#201040", words="#E8D0FF")
    board(world.SIGNS["relic"], world.CATWALK[1], [("Look down", 13), ("Don't drop in", 12)], face="#201040", words="#FFE45C")
    board(world.SIGNS["chamber"], world.FLOOR, [("Two Gates", 15), ("one still open", 12)], face="#2A1020")
    board(world.SIGNS["earth"], world.FLOOR - 20, [("EARTH GATE", 13), ("Sealed", 14)], face="#143020", words="#A8F090", wide=150)
    board(world.SIGNS["sun"], world.DAIS[1], [("SUN PORTAL", 13), ("The way through", 11)], face="#2A1020")

    # Zebra Corp badge (stage 1 only).
    badge = Tile(70, 70)
    badge.circle(35, 35, 32, C("#2A2466"))
    badge.circle(35, 35, 28, C("#FFFFFF"))
    for i in range(-2, 3):
        x0 = 35 + i * 12
        badge.poly([(x0 - 4, 8), (x0 + 4, 8), (x0 + 2, 62), (x0 - 6, 62)], C("#1B1848"))
    paste(rgb, badge.done(), 2490, 340)

    for i, cart_x in enumerate((780, 1680, 2400)):
        cart = Tile(70, 40)
        cart.d.rounded_rectangle([4 * SS, 10 * SS, 66 * SS, 34 * SS], radius=4 * SS, fill=C("#2A2466"))
        cart.d.rounded_rectangle([8 * SS, 14 * SS, 62 * SS, 28 * SS], radius=3 * SS, fill=C("#6A2840"))
        cart.circle(18, 34, 6, C("#1A1438"))
        cart.circle(52, 34, 6, C("#1A1438"))
        paste(rgb, cart.done(), cart_x, world.FLOOR - 38)
        paste(rgb, gem(22, 18, 500 + i), cart_x + 20, world.FLOOR - 48)

    # Carved stone ring around the open Sun portal (the real exit off the dais).
    sun_cx, sun_cy = (sx0 + sx1) / 2, (sy0 + sy1) / 2
    ring = Tile(int(sx1 - sx0) + 80, int(sy1 - sy0) + 80)
    rw, rh = ring.w, ring.h
    ring.circle(rw / 2, rh / 2, min(rw, rh) * 0.48, C("#5A2A18"))
    ring.circle(rw / 2, rh / 2, min(rw, rh) * 0.40, C("#1A0C08"))
    for i in range(16):
        a0 = i * 22.5
        col = C("#FFE45C") if i % 2 == 0 else C("#8A3A18")
        ring.d.pieslice([(rw / 2 - min(rw, rh) * 0.48) * SS, (rh / 2 - min(rw, rh) * 0.48) * SS,
                         (rw / 2 + min(rw, rh) * 0.48) * SS, (rh / 2 + min(rw, rh) * 0.48) * SS],
                        a0, a0 + 22.5, fill=col)
    ring.circle(rw / 2, rh / 2, min(rw, rh) * 0.34, C("#1A0C08"))
    paste(rgb, ring.done(), sun_cx - rw / 2, sun_cy - rh / 2, 0.9)
    sun_door(rgb, X, Y, sun_cx, sun_cy, (sx1 - sx0) * 0.42, 42)
    leave_a = aa(leave)
    comp(rgb, rgbf("#FFE27A"), leave_a * 0.35)
    return np.clip(rgb, 0, 255)
