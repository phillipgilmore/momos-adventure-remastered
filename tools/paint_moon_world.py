"""Paints Moon Base from maps/moon_block.png and the shapes in build_moon_base.py.

Called from paint_worlds.paint_moon. Keep the family's soft crayon look: lilac dust outside,
lit metal rooms inside, and a few zebra-corp clues that this is a private ruby mine.
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageFont

import build_moon_base as world
from paint_levels import C, SS, Tile, blur, comp, crumple, noise, paste, paste_base, paint_lava, ramp, rgbf

WHITE = np.array((255, 255, 255), np.float32)
MOON_INK = "#2A2466"


def panel(tile, x0, y0, x1, y1, radius, fill):
    tile.d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius=radius * SS, fill=fill)


def oval(tile, cx, cy, rx, ry, fill):
    tile.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=fill)


def board_sign(rgb, x, ground_y, lines, wide=150, tall=70, ink="#2A2466", face="#F4F0FF", words="#2A2466"):
    """A standing sign in the dust: post, board, words."""
    from paint_worlds import sign_words
    tile = Tile(wide, tall + 40)
    tile.line([(wide / 2, tall + 36), (wide / 2, tall - 4)], C(ink), 5)
    panel(tile, 4, 4, wide - 4, tall - 4, 8, C(ink))
    panel(tile, 8, 8, wide - 8, tall - 8, 6, C(face))
    paste(rgb, tile.done(), x - wide / 2, ground_y - tall - 36)
    sign_words(rgb, (x - wide / 2 + 8, ground_y - tall - 28, x + wide / 2 - 8, ground_y - 44), lines, words)


def zebra_badge(size=48):
    """A round zebra-stripe badge for the base walls."""
    tile = Tile(size, size)
    tile.circle(size / 2, size / 2, size / 2 - 1, C(MOON_INK))
    tile.circle(size / 2, size / 2, size / 2 - 4, C("#FFFFFF"))
    for i in range(-2, 3):
        x0 = size / 2 + i * size * 0.18
        tile.poly([(x0 - 4, 6), (x0 + 4, 6), (x0 + 2, size - 6), (x0 - 6, size - 6)], C("#1B1848"))
    tile.d.ellipse([2 * SS, 2 * SS, (size - 2) * SS, (size - 2) * SS], outline=C(MOON_INK), width=2 * SS)
    return tile.done()


def poster(rgb, x0, y0, w, h, title, sub, face="#1B1848", title_c="#FFE45C", sub_c="#8FF6F2"):
    tile = Tile(w, h)
    panel(tile, 0, 0, w, h, 10, C(MOON_INK))
    panel(tile, 4, 4, w - 4, h - 4, 8, C(face))
    try:
        big = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 16 * SS)
        small = ImageFont.truetype(r"C:\Windows\Fonts\verdanab.ttf", 12 * SS)
    except OSError:
        big = small = ImageFont.load_default()
    tile.d.text((w / 2 * SS, h * 0.38 * SS), title, font=big, fill=C(title_c), anchor="mm")
    tile.d.text((w / 2 * SS, h * 0.68 * SS), sub, font=small, fill=C(sub_c), anchor="mm")
    paste(rgb, tile.done(), x0, y0)


def landed_rocket(rgb, x, ground_y):
    """The same rocket she left Ice World in, hatch shut, standing on a small pad."""
    from paint_levels import OUT
    sheet = Image.open(os.path.join(OUT, "sprites", "rocket.png")).convert("RGBA")
    # Right half is hatch shut (left is open). Same scale as on Ice World: 180 x 380.
    shut = sheet.crop((sheet.width // 2, 0, sheet.width, sheet.height)).resize((180, 380), Image.LANCZOS)
    paste(rgb, shut, x - shut.width / 2, ground_y - shut.height + 10)
    pad = Tile(160, 20)
    panel(pad, 0, 4, 160, 18, 4, C("#6B7391"))
    panel(pad, 4, 6, 156, 14, 2, C("#9AA3BD"))
    for i, px in enumerate(range(8, 150, 22)):
        pad.poly([(px, 16), (px + 10, 6), (px + 20, 6), (px + 10, 16)],
                 C("#FFC83A" if i % 2 == 0 else "#2A2466"))
    paste(rgb, pad.done(), x - 80, ground_y - 10)


def mast(rgb, light):
    """A searchlight mast with its lamp."""
    x, y = light["x"], light["y"]
    tile = Tile(28, 460)
    tile.line([(14, 0), (14, 450)], C(MOON_INK), 6)
    tile.line([(14, 0), (14, 450)], C("#9AA3BD"), 2.5)
    tile.circle(14, 12, 11, C(MOON_INK))
    tile.circle(14, 12, 8, C("#FFE45C"))
    tile.circle(12, 10, 2.5, C("#FFFFFF"))
    paste(rgb, tile.done(), x - 14, y - 8)


def paint_room_wall(rgb, solid, indoor, X, Y, left, right, ceiling, seed, base, accent, facets):
    """Metal wall panels inside one room strip."""
    from paint_worlds import aa
    room = indoor & (X >= left) & (X < right) & (Y >= ceiling) & (Y < world.FLOOR)
    if not room.any():
        return
    H, W = solid.shape
    shade, edge = facets(H, W, seed, 56)
    wall = ramp(np.clip((Y - ceiling) / (world.FLOOR - ceiling), 0, 1) * np.ones((1, W), np.float32),
                [(0, base), (0.55, accent), (1, "#2A2466")])
    wall *= (0.88 + 0.18 * shade)[..., None]
    seams = (((X - left) % 48) < 1.6) | (((Y - ceiling) % 36) < 1.4)
    comp(wall, rgbf(MOON_INK), seams * 0.55)
    rim = np.clip(1 - edge / 2.0, 0, 1)
    comp(wall, WHITE, rim * 0.12)
    # soft floor wash
    wash = np.clip(1 - (world.FLOOR - Y) / 90.0, 0, 1) ** 1.4
    comp(wall, rgbf("#FFE9A0"), wash * 0.12)
    comp(rgb, wall, aa(room))


def paint():
    # Helpers live in paint_worlds; import here so loading this file does not loop.
    from paint_worlds import (aa, crater, depth_below_top, facets, glow, grids, moon_rock, paint_earth,
                              paint_ringed_planet, ridges, scatter_sparkles, sign_words, sparkle, starburst)
    im = np.asarray(Image.open(world.MAP).convert("RGB")).astype(np.int16)
    r, g, b = (im[..., i] for i in range(3))
    solid = (r < 40) & (g < 40) & (b < 40)
    pit = (r > 180) & (g < 80) & (b < 80)
    leave = (g > 180) & (r < 80) & (b < 80)
    X, Y, H, W = grids(solid)
    outdoor = X < world.ANNEX[0]
    # Open air above the annex roof — same starry space as the approach, not a black box.
    above_annex = (X >= world.ANNEX[0]) & (X < world.ANNEX[1]) & (Y < world.ANNEX_ROOF[0])
    space = outdoor | above_annex
    indoor = (X >= world.ANNEX[0]) & (Y >= world.ROOF[1]) & (Y < world.FLOOR) & ~solid
    annex_in = (X >= world.ANNEX[0]) & (X < world.ANNEX[1]) & (Y >= world.ANNEX_ROOF[1]) & (Y < world.FLOOR) & ~solid

    # Sky: deep space outside and above the annex; indoor charcoal only behind rooms.
    rgb = ramp(Y / (H - 1) * np.ones((1, W), np.float32),
               [(0, "#06061E"), (0.45, "#120E42"), (0.8, "#261668"), (1, "#32207A")])
    for seed, cell, color, cut, strength in ((161, 300, "#6A2BD0", 0.5, 0.42), (162, 360, "#1C7FD8", 0.54, 0.36),
                                             (163, 240, "#D8408A", 0.58, 0.3)):
        cloud = np.clip((noise(H, W, seed, cell, 4) - cut) * 3.2, 0, 1) * strength
        cloud *= space
        comp(rgb, rgbf(color), cloud)
    inside_sky = (X >= world.ANNEX[0]) & (Y < world.FLOOR) & ~above_annex

    dots = random.Random(164)
    field = Tile(world.ANNEX[1], 520)
    for _ in range(world.ANNEX[1] // 3):
        field.circle(dots.uniform(0, world.ANNEX[1]), dots.uniform(0, 520), dots.uniform(0.5, 1.7),
                     C(dots.choice(("#FFFFFF", "#CFE4FF", "#FFE9C0", "#E4CFFF")), dots.randint(90, 240)))
    paste(rgb, field.done(), 0, 0)
    # Indoor charcoal behind rooms only — leaves the starry open air above the annex.
    comp(rgb, ramp(Y / (H - 1) * np.ones((1, W), np.float32),
                   [(0, "#0A0A1C"), (0.5, "#14122E"), (1, "#1E1840")]), aa(inside_sky) * 0.95)
    scatter_sparkles(rgb, space & (Y > 10) & (Y < 480), world.ANNEX[1] // 40, 165, (3, 8),
                     ("#FFFFFF", "#CFE4FF", "#FFF2B0"), 0.9)
    paint_earth(rgb, X, Y, 760, 300, 78, 166)
    paint_ringed_planet(rgb, X, Y, 1680, 200, 40, 167)
    for i, (sx, sy, color, size) in enumerate(((320, 40, "#FFFFFF", 1.0), (1480, 110, "#C9A2FF", 1.05))):
        starburst(rgb, X, Y, sx, sy, color, 168 + i, size)
    ax = world.ANNEX[0]
    ridges(rgb[:, :ax], Y, ax, 172,
           [(505, 70, "#241A70", 0.9), (540, 50, "#3A2E92", 0.92), (574, 30, "#584CB2", 0.95)],
           seg=(80, 200))

    # Rooms: each has its own wash so the base feels like machinery, not one hallway.
    for name, (base, accent, seed) in {
        "lobby": ("#3A3480", "#5A54A8", 201),
        "lab": ("#2A2466", "#6A4CC8", 202),
        "corridor": ("#1E2248", "#3A4468", 203),
        "ore hall": ("#3A1828", "#6A2840", 204),
        "core": ("#142848", "#2A5888", 205),
        "vault": ("#2A1848", "#584070", 206),
    }.items():
        left, ceiling, right = world.ROOMS[name]
        zone = indoor if name != "lobby" else annex_in
        paint_room_wall(rgb, solid, zone, X, Y, left, right, ceiling, seed, base, accent, facets)

    # Soft glow where lift beams will sit (the game draws the arrows live).
    for f in world.FIELDS:
        x0, y0, x1, y1 = f["box"]
        beam = (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1) & ~solid
        tint = "#A898FF" if f.get("pull", -4) < 0 else "#FFB060"
        comp(rgb, rgbf(tint), aa(beam) * 0.10)

    # Solid structure: moon dust outside, metal of the base everywhere else.
    ground = np.zeros_like(solid)
    for top in world.GROUND:
        x0, x1 = top[0][0], top[-1][0]
        ground |= solid & (X >= x0) & (X < x1) & outdoor
    ground |= solid & (X < 24)
    base_solid = solid & ~ground

    # Outdoor dust.
    depth = depth_below_top(ground)
    dust = ramp(depth / 120, [(0, "#FFFFFF"), (0.07, "#EFEDFC"), (0.5, "#C6C1EC"), (1, "#958FD0")])
    patch = noise(H, W, 174, cell=110, octaves=2)
    poster_n = blur(np.digitize(patch, [0.42, 0.55, 0.68]) / 3.0, 1.3) * 2 - 1
    dust *= (1 + 0.04 * poster_n + 0.07 * crumple(H, W, 175, 30))[..., None]
    comp(dust, rgbf("#7F79C4"), np.clip(1 - np.abs(depth - 8) / 3.5, 0, 1) * 0.16 * ground)
    comp(rgb, dust, aa(ground))

    # Craters.
    has_floor = ground.any(axis=0)
    floor_top = np.where(has_floor, ground.argmax(axis=0), H).astype(np.float32)
    # argmax finds first True only if we convert properly — use where
    floor_top = np.where(has_floor, np.argmax(ground, axis=0), H).astype(np.float32)
    rng = random.Random(176)
    x = 50.0
    while x < world.ANNEX[0] - 40:
        rx = rng.uniform(8, 32)
        xi = int(x)
        if has_floor[xi]:
            cy = floor_top[xi] + rng.uniform(14, 40) + rx * 0.35
            tile = crater(rx, rng.randrange(10 ** 6))
            y0, x0 = int(cy - tile.height / 2), int(x - tile.width / 2)
            if y0 + tile.height < H + 10:
                paste(rgb, tile, x0, y0, 0.9)
        x += rx * 2 + rng.uniform(10, 120)

    # Base metal body.
    shade, edge = facets(H, W, 180, 48)
    metal = ramp(np.clip((blur(base_solid.astype(np.float32), 18) - 0.5) * 2, 0, 1),
                 [(0, "#F4F0FF"), (0.4, "#C8C2EE"), (1, "#8E88C8")])
    metal *= (0.9 + 0.16 * shade)[..., None]
    seams = (((X % 40) < 1.5) | ((Y % 32) < 1.3)) & base_solid
    comp(metal, rgbf(MOON_INK), seams * 0.45)
    rim = np.clip(1 - (blur(base_solid.astype(np.float32), 1.4) - 0.5) * 5, 0, 1) * base_solid
    comp(metal, rgbf(MOON_INK), rim * 0.7)
    # Annex roof walkway strip
    roof_walk = base_solid & (Y >= world.ANNEX_ROOF[0]) & (Y < world.ANNEX_ROOF[1]) & (X >= world.ANNEX[0]) & (X < world.ANNEX[1])
    comp(metal, rgbf("#5A9BD8"), aa(roof_walk) * 0.35)
    main_roof = base_solid & (Y >= world.ROOF[0]) & (Y < world.ROOF[1]) & (X >= world.WALLS["main roof"][0])
    comp(metal, rgbf("#3F66DC"), aa(main_roof) * 0.25)
    comp(rgb, metal, aa(base_solid))

    # Vent hatch: open to the same starry sky as outside, so it reads as a way in, not a black block.
    vx0, vx1 = world.VENT
    vent = ~solid & (X >= vx0) & (X < vx1) & (Y >= world.ANNEX_ROOF[1] - 4) & (Y < world.ANNEX_ROOF[1] + 80)
    sky = ramp(np.clip((Y - world.ANNEX_ROOF[1]) / 80.0, 0, 1) * np.ones((1, W), np.float32),
               [(0, "#120E42"), (0.55, "#1A1458"), (1, "#0A0818")])
    comp(rgb, sky, aa(vent))
    stars = random.Random(249)
    for _ in range(28):
        sx = stars.uniform(vx0 + 6, vx1 - 6)
        sy = stars.uniform(world.ANNEX_ROOF[1] + 4, world.ANNEX_ROOF[1] + 70)
        paste(rgb, sparkle(stars.uniform(1.5, 3.2), stars.choice(("#FFFFFF", "#CFE4FF", "#FFE9C0"))),
              sx - 4, sy - 4, 0.85)
    # Hatch rim on the roof, and a half-open cover flipped up so the hole is clearly a door.
    rim = Tile(vx1 - vx0 + 24, 22)
    rim.d.rounded_rectangle([0, 4 * SS, (vx1 - vx0 + 24) * SS, 18 * SS], radius=4 * SS, fill=C(MOON_INK))
    rim.d.rounded_rectangle([3 * SS, 7 * SS, (vx1 - vx0 + 21) * SS, 15 * SS], radius=3 * SS, fill=C("#5A9BD8"))
    paste(rgb, rim.done(), vx0 - 12, world.ANNEX_ROOF[0] - 6)
    grate = Tile(vx1 - vx0 + 8, 14)
    for gx in range(0, vx1 - vx0 + 8, 10):
        grate.line([(gx, 2), (gx, 12)], C("#8FF6F2"), 2)
    paste(rgb, grate.done(), vx0 - 4, world.ANNEX_ROOF[0] - 2)
    hatch = Tile(54, 70)
    hatch.poly([(8, 66), (48, 66), (46, 8), (10, 14)], C(MOON_INK))
    hatch.poly([(12, 62), (44, 62), (42, 14), (14, 18)], C("#9AA3BD"))
    hatch.line([(14, 30), (40, 26)], C("#8FF6F2"), 2)
    hatch.line([(14, 42), (40, 38)], C("#8FF6F2"), 2)
    paste(rgb, hatch.done(), vx1 - 8, world.ANNEX_ROOF[0] - 64)

    # Lava pits.
    paint_lava(rgb, pit, {"seed": 177}, X, Y)
    for x0, x1 in world.PITS:
        if x1 - x0 > 100:
            dark = pit & (X >= x0) & (X < x1)
            comp(rgb, rgbf("#1A0C34"), aa(dark) * np.clip(1 - (Y - world.LAVA) / 46, 0, 1) * 0.9)
        else:
            cx = (x0 + x1) / 2
            tile = Tile(140, 100)
            for _ in range(22):
                angle = math.radians(rng.uniform(-40, 40))
                dist = rng.uniform(6, 86)
                rr = rng.uniform(2.5, 7) * (1 - dist / 130)
                px, py = 70 + math.sin(angle) * dist, 96 - math.cos(angle) * dist
                tile.circle(px, py, rr + 1.4, C("#E7360A"))
                tile.circle(px, py, rr, C("#FF8A14"))
                tile.circle(px - rr * 0.2, py - rr * 0.2, rr * 0.5, C("#FFE45C"))
            paste(rgb, tile.done(), cx - 70, world.LAVA - 96)

    # Floating rocks.
    for i, (x0, y0, x1, y1) in enumerate(world.ROCKS):
        paste(rgb, moon_rock(x1 - x0 + 2, y1 - y0 + 2, 200 + i), x0 - 1, y0 - 1)

    # Searchlight masts.
    for light in world.LIGHTS:
        mast(rgb, light)

    # Landed rocket and outdoor signs (story: private corp moon mine).
    gy = int(floor_top[world.ROCKET_X]) if has_floor[world.ROCKET_X] else 590
    landed_rocket(rgb, world.ROCKET_X, gy)
    board_sign(rgb, world.SIGNS["private"], int(floor_top[world.SIGNS["private"]]),
               [("PRIVATE", 15), ("ZEBRA CORP", 13)], wide=160, tall=64, face="#FFF8E0", words="#4A1020")
    board_sign(rgb, world.SIGNS["lights"], int(floor_top[world.SIGNS["lights"]]),
               [("SECURITY", 14), ("HIDE in light", 11)], wide=170, tall=64, face="#1B1848",
               words="#FFE45C", ink="#0A0818")
    board_sign(rgb, world.SIGNS["corp"], int(floor_top[world.SIGNS["corp"]]),
               [("AUTHORIZED", 13), ("CATCHERS ONLY", 12)], wide=180, tall=64, face="#1B1848",
               words="#FF8A9A", ink="#0A0818")

    # Interior posters / story beats.
    poster(rgb, 2280, 380, 150, 70, "ZEBRA CORP", "Ruby Division")
    paste(rgb, zebra_badge(44), 2440, 400)
    poster(rgb, 2880, 360, 160, 72, "ANTI-GRAV LAB", "Authorized only", face="#1A1040")
    poster(rgb, 5000, 360, 170, 72, "ORE → MINE", "Keep moving", face="#2A1020", title_c="#FF8A9A")
    poster(rgb, 6300, 360, 160, 72, "GRAVITY CORE", "Wait for flip", face="#102030", title_c="#8FF6F2")
    poster(rgb, 7400, 380, 170, 72, "VAULT / SHAFT", "To the Ruby Cave", face="#201030", title_c="#FFE45C")

    # Conveyor stripe hint under the ore machine.
    bx0, bx1, by, _ = world.BELT
    stripe = Tile(bx1 - bx0, 18)
    for i, x in enumerate(range(0, bx1 - bx0, 28)):
        stripe.poly([(x, 16), (x + 12, 2), (x + 24, 2), (x + 12, 16)],
                    C("#FFC83A" if i % 2 == 0 else "#2A2466"))
    paste(rgb, stripe.done(), bx0, by - 10)

    # Ruby crates in the vault.
    for i, cx in enumerate((7320, 7480, 7920, 8080)):
        crate = Tile(54, 44)
        panel(crate, 0, 0, 54, 44, 4, C(MOON_INK))
        panel(crate, 3, 3, 51, 41, 3, C("#6A2040"))
        panel(crate, 8, 8, 46, 28, 2, C("#F4283F"))
        crate.line([(8, 18), (46, 18)], C("#FF8496"), 2)
        paste(rgb, crate.done(), cx, world.FLOOR - 44)

    # Shaft: glow of the Ruby Cave below.
    sx0, sx1 = world.SHAFT
    shaft = ~solid & (X >= sx0) & (X < sx1) & (Y >= world.FLOOR)
    glow_y = np.clip((Y - world.FLOOR) / (H - world.FLOOR), 0, 1)
    comp(rgb, ramp(glow_y * np.ones((1, W), np.float32),
                   [(0, "#5A1C2C"), (0.4, "#C2464A"), (0.8, "#FF6A8A"), (1, "#FFE0A0")]), aa(shaft))
    glow(rgb, X, Y, (sx0 + sx1) / 2, world.FLOOR + 20, 120, (180, 40, 60), 0.7)

    # Door glow at the shut front gate (story: you do not walk in the front).
    gx = world.ANNEX[0]
    spill = np.exp(-(((X - (gx - 40)) / 120) ** 2 + ((Y - (world.FLOOR - 40)) / 50) ** 2)) * outdoor
    comp(rgb, rgbf("#FF5A6E"), spill * 0.25)
    # red lamps over the gate
    for lx in (world.GUARDS[1][0], world.GUARDS[2][0]):
        glow(rgb, X, Y, lx, 470, 28, (120, 20, 40), 0.8)
        lamp = Tile(16, 14)
        oval(lamp, 8, 7, 7, 5, C(MOON_INK))
        oval(lamp, 8, 6.5, 5, 3.5, C("#FF5A6E"))
        paste(rgb, lamp.done(), lx - 8, 464)

    # Zebra flag by the gate.
    paste_base(rgb, _zebra_flag(), gx - 90, int(floor_top[min(gx - 40, W - 1)]) + 2)

    # Exit marker in the shaft (green is collision-only; paint a ruby glow rim).
    rim_exit = leave
    comp(rgb, rgbf("#FFE27A"), aa(rim_exit) * 0.55)

    return np.clip(rgb, 0, 255)


def _zebra_flag():
    tile = Tile(70, 96)
    tile.line([(8, 96), (8, 4)], C(MOON_INK), 5)
    tile.line([(8, 96), (8, 5)], C("#DEDBF7"), 2.2)
    wave = lambda x: 3.2 * math.sin(x / 9.0)
    top = [(10 + x, 8 + wave(x)) for x in range(0, 53, 4)]
    low = [(10 + x, 40 + wave(x)) for x in range(52, -1, -4)]
    tile.poly(top + low, C("#FFFFFF"))
    for x in range(6, 50, 13):
        tile.poly([(10 + x, 8 + wave(x)), (16 + x, 8 + wave(x + 6)),
                   (12 + x, 40 + wave(x + 2)), (6 + x, 40 + wave(x - 4))], C("#1B1848"))
    tile.line(top + low + top[:1], C(MOON_INK), 2.6)
    tile.circle(8, 4, 3.6, C("#FFD23C"))
    return tile.done()
