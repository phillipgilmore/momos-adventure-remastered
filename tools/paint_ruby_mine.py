"""Paints Ruby Mine from maps/ruby_block.png and build_ruby_mine.py."""
import os
import random

import numpy as np
from PIL import Image

import build_ruby_mine as world
from paint_levels import C, SS, Tile, blur, comp, crumple, noise, paste, paste_base, ramp, rgbf


def zebra_idol(tall=150, seed=0):
    """One kyber shard, cut into a proto-zebra. Every mark is clipped to that crystal."""
    from PIL import Image, ImageChops, ImageDraw
    w = 86
    tile = Tile(w, tall)
    scale = tall / 150.0
    cx = w / 2.0

    def Y(v):
        return v * scale

    # Left half, crown to base. The right half is this list mirrored, so both sides meet.
    left = [
        (cx, Y(1)),
        (cx - 8, Y(12)), (cx - 20, Y(3)), (cx - 24, Y(16)),
        (cx - 22, Y(32)), (cx - 7, Y(56)), (cx - 12, Y(70)),
        (12, Y(84)), (16, Y(128)), (20, Y(140)),
        (cx, Y(140)),
    ]
    right = [(w - x, yy) for x, yy in reversed(left[1:-1])]
    sil = left + right
    glows = ("#E7FBFF", "#F4F0FF", "#E4FFF6")
    deeps = ("#5A46E0", "#6A38C8", "#3E62D8")
    tile.poly(sil, C(glows[seed % 3]))
    tile.poly(left, C(deeps[seed % 3]))
    # The zebra is light caught in the cut: full-width bands, clipped to the shard.
    yy = 78
    band = 0
    while yy < 132:
        h = 6 if band % 2 == 0 else 3
        col = C("#1A1038", 235) if band % 2 == 0 else C("#F7FEFF", 220)
        tile.poly([(8, Y(yy)), (w - 8, Y(yy)), (w - 8, Y(yy + h)), (8, Y(yy + h))], col)
        yy += 11
        band += 1
    # Center facet stays on the midline. A second crease marks the bright face.
    tile.poly([(cx - 1.05, Y(6)), (cx + 1.05, Y(6)), (cx + 0.7, Y(136)), (cx - 0.7, Y(136))], C("#FFFFFF", 235))
    for sign in (-1, 1):
        ey = Y(29)
        tile.poly([
            (cx + sign * 5.5, ey), (cx + sign * 14, ey + Y(0.4)),
            (cx + sign * 13.4, ey + Y(4.2)), (cx + sign * 5.5, ey + Y(3.6)),
        ], C("#0C0614"))
        tile.poly([
            (cx + sign * 7.2, ey + Y(1.3)), (cx + sign * 12.2, ey + Y(1.6)),
            (cx + sign * 11.4, ey + Y(2.9)),
        ], C("#FFFFFF"))
    tile.poly([(cx - 2.2, Y(46)), (cx + 2.2, Y(46)), (cx + 1.2, Y(55)), (cx - 1.2, Y(55))], C("#160E28"))
    tile.line(sil + [sil[0]], C("#F4FEFF", 210), 1.15)
    mask = Image.new("L", tile.im.size, 0)
    ImageDraw.Draw(mask).polygon([(px * SS, py * SS) for px, py in sil], fill=255)
    tile.im.putalpha(ImageChops.multiply(tile.im.getchannel("A"), mask))
    tile.poly([(16, Y(138)), (w - 16, Y(138)), (w - 8, tall - 1), (8, tall - 1)], C("#2C1848"))
    tile.poly([(24, Y(138)), (w - 24, Y(138)), (cx, Y(147))], C("#C4B8F0"))
    return tile.done()

def seal_shaft(rgb, X, Y):
    """Striped jambs around the service-elevator shaft. The shaft itself stays open."""
    from paint_worlds import aa, glow
    x0, y0, x1, y1 = world.SHAFT
    cx = (x0 + x1) / 2
    glow(rgb, X, Y, cx, (y0 + y1) / 2, 120, (180, 70, 110), 0.55)
    glow(rgb, X, Y, cx, world.DECK_TOP, 70, (255, 210, 120), 0.45)
    jamb = 14
    # Stripes mark the shaft above the walk-in only. The floor of the bay stays clear.
    left = (X >= x0 - jamb) & (X < x0) & (Y >= world.SHAFT_CAP[3]) & (Y < world.SEAL[3])
    right = (X >= x1) & (X < x1 + jamb) & (Y >= world.SHAFT_CAP[3]) & (Y < world.SEAL[3])
    stripe = (((Y.astype(np.int32) // 16) % 2) == 0) & (left | right)
    comp(rgb, rgbf("#5A2438"), aa(left | right) * 0.35)
    comp(rgb, rgbf("#FFE45C"), aa(stripe) * 0.9)
    # Floor chevrons pointing into the open bay.
    for ax in range(x0 - 70, x0 - 8, 22):
        chev = Tile(12, 10)
        chev.poly([(2, 1), (10, 5), (2, 9), (4, 5)], C("#FFE45C"))
        paste(rgb, chev.done(), ax, world.FLOOR - 22, 0.9)


def sealed_earth_gate(rgb, X, Y, box):
    """Open Earth portal: meadow light in a crystal ring on the old stair."""
    from paint_worlds import aa, glow
    x0, y0, x1, y1 = world.EARTH_DOOR
    for jx0, jx1 in ((x0 - 28, x0 - 4), (x1 + 4, x1 + 28)):
        jamb = (X >= jx0) & (X < jx1) & (Y >= y0 - 16) & (Y < y1 - 8)
        comp(rgb, rgbf("#E7FFF4"), aa(jamb) * 0.9)
        vein = jamb & (((Y + jx0) % 18) < 5)
        comp(rgb, rgbf("#7C6AD8"), aa(vein) * 0.55)
    lintel = (X >= x0 - 28) & (X < x1 + 28) & (Y >= y0 - 28) & (Y < y0 - 4)
    comp(rgb, rgbf("#D8FFE8"), aa(lintel) * 0.85)
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    glow(rgb, X, Y, cx, cy, 170, (70, 190, 110), 0.75)
    glow(rgb, X, Y, cx, cy, 70, (230, 255, 220), 0.55)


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

    # Light from the two old gates.
    ex0, ey0, ex1, ey1 = world.EARTH_DOOR
    glow(rgb, X, Y, (ex0 + ex1) / 2, (ey0 + ey1) / 2, 220, (30, 110, 60), 0.55)
    sx0, sy0, sx1, sy1 = world.SUN_DOOR
    cx, cy = (sx0 + sx1) / 2, (sy0 + sy1) / 2
    glow(rgb, X, Y, cx, cy, 280, (140, 70, 10), 0.9)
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
    # The old stairs are ruby, not Corp plate.
    for x0, y0, x1, y1 in world.RUBY_STAIRS:
        step = structure & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(rgb, rgbf("#E23A58"), aa(step) * 0.72)
        lip = step & (Y < y0 + 5)
        comp(rgb, rgbf("#FFD0DC"), aa(lip) * 0.85)

    # Earth gate carved face is no longer a locked wall. The door itself is the exit.
    sealed_earth_gate(rgb, X, Y, (world.EARTH_DOOR[0] - 30, world.EARTH_DOOR[1] - 20,
                                  world.EARTH_DOOR[0] + 16, world.EARTH_DOOR[3]))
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

    # Crystalline relics under the gallery only. The gates are ahead, not more statues in the stairs.
    idol_spots = []
    for i, (x0, y0, x1, y1) in enumerate(world.TOTEMS):
        tall = 156 if i % 2 else 136
        idol_spots.append((x0 - 16, y0 - tall + 6, tall, 30 + i))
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
    board(world.SIGNS["archive"], world.CATWALK[1], [("GALLERY", 14), ("Ancient relics", 12)], face="#201040", words="#E8D0FF")
    board(world.SIGNS["relic"], world.CATWALK[1], [("Look down", 13), ("Older than Corp", 11)], face="#201040", words="#FFE45C")
    board(world.SIGNS["chamber"], world.FORK[1], [("Two old gates", 13), ("Down, or up", 12)], face="#3A1028")
    board(world.SIGNS["earth"], world.EARTH_STEPS[2][1], [("EARTH GATE", 13), ("To the beach", 12)], face="#143020", words="#A8F090", wide=160)
    board(world.SIGNS["sun"], world.SUN_STEPS[1][1], [("SUN GATE", 14), ("Corp barred this", 11)], face="#2A1020", wide=170)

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
    comp(rgb, rgbf("#B6F0C0"), leave_a * 0.55)
    return np.clip(rgb, 0, 255)
