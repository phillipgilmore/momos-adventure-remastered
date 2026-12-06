"""Assemble Ruby Mine's painted props over the authored collision map."""

from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFont, ImageOps

import build_ruby_mine as world
from paint_levels import C, SS, Tile, comp, crumple, ramp, rgbf
from paint_worlds import aa, depth_below_top, grids

ASSETS = Path(world.REMASTER) / "art" / "ruby_mine"


@lru_cache(maxsize=None)
def prop(name, width, height=None, mirror=False):
    with Image.open(ASSETS / f"{name}.png") as source:
        if height is None:
            height = round(source.height * width / source.width)
        tile = source.resize((width, height), Image.Resampling.LANCZOS)
    return ImageOps.mirror(tile) if mirror else tile


def paste(layer, tile, x, y):
    layer.alpha_composite(tile, (round(x), round(y)))


def paste_base(layer, tile, center, bottom):
    paste(layer, tile, center - tile.width / 2, bottom - tile.height)


def timber(layer, x0, x1, floor):
    """Wood gantries behind the playable lip, braced in alternating bays."""
    for x in range(x0, x1, 122):
        span = min(122, x1 - x)
        tile = Tile(span, 104)
        braces = [[(6, 47), (span - 6, 99)], [(span - 6, 47), (6, 99)]]
        for points in ([[(5, 7), (span - 2, 7)], [(7, 5), (7, 99)],
                        [(7, 51), (span - 2, 51)]] + braces):
            tile.line(points, C("#31232f"), 12)
            tile.line(points, C("#a66e49"), 7)
        tile.line([(6, 4), (span - 2, 4)], C("#d6a374"), 2)
        for cx, cy in [(7, 8), (7, 53), (span - 7, 54)]:
            tile.circle(cx, cy, 3, C("#66505b"))
            tile.circle(cx - 1, cy - 1, 1, C("#e9bc83"))
        paste(layer, tile.done(), x, floor - 48)


def lift_headframe(layer, lift):
    x, width = lift["x"], lift["w"]
    high, low = lift["high"], lift["low"]
    tile = Tile(width + 38, low - high + 95)
    for col in (11, width + 27):
        stiles = [(col, 4), (col, tile.h - 2)]
        for size, ink in [(16, "#302032"), (11, "#916345"), (2, "#c89262")]:
            tile.line(stiles, C(ink), size)
        for y in range(43, tile.h, 44):
            tile.line([(col - 7, y), (col + 7, y)], C("#53434b"), 6)
            tile.circle(col, y, 2, C("#be996d"))
    paste(layer, tile.done(), x - 19, high - 75)
    paste_base(layer, prop("headframe", width + 42, 59), x + width / 2, high - 80)


def track_bed(layer, start, stop):
    tile = Tile(stop - start, 27)
    for x in range(4, tile.w, 24):
        tile.poly([(x, 8), (x + 14, 8), (x + 21, 22), (x + 4, 22)], C("#956447"))
        tile.line([(x + 2, 11), (x + 15, 11)], C("#c48d60"), 2)
    for y in (6, 19):
        tile.line([(1, y + 2), (tile.w - 1, y + 2)], C("#332632"), 6)
        tile.line([(1, y), (tile.w - 1, y)], C("#bd9690"), 3)
    paste(layer, tile.done(), start, world.FLOOR - 17)


def rubble_chute(layer, x):
    tile = Tile(134, 146)
    for points in ([(13, 1), (13, 105)], [(121, 1), (121, 104)], [(13, 48), (121, 48)],
                   [(16, 18), (114, 96)], [(119, 18), (16, 96)]):
        tile.line(points, C("#322230"), 13)
        tile.line(points, C("#a26e50"), 7)
    tile.poly([(12, 66), (122, 66), (87, 117), (48, 117)], C("#33293e"))
    tile.poly([(18, 70), (116, 70), (83, 112), (53, 112)], C("#777382"))
    tile.line([(49, 114), (85, 114)], C("#d09665"), 5)
    tile.d.rectangle((57 * SS, 120 * SS, 76 * SS, 134 * SS), fill=C("#302231"))
    paste(layer, tile.done(), x - 67, 108)


def plaque(rgb, x, y, lines, face="#364535", words="#ffe6b6", width=152):
    tile = Tile(width, 44)
    tile.d.rounded_rectangle((0, 0, (width - 1) * SS, 43 * SS), radius=5 * SS, fill=C("#241d24"))
    tile.d.rounded_rectangle((3 * SS, 3 * SS, (width - 4) * SS, 40 * SS), radius=4 * SS, fill=C(face))
    tile.line([(6, 5), (width - 7, 5)], C("#946449"), 1.5)
    for cx in (8, width - 9):
        for cy in (9, 34):
            tile.circle(cx, cy, 1.75, C("#dda66b"))
    for index, (text, size) in enumerate(lines):
        try:
            font = ImageFont.truetype("DejaVuSans-Bold.ttf", size * SS)
        except OSError:
            font = ImageFont.load_default(size=size * SS)
        line_y = 22 if len(lines) == 1 else 15 + index * 15
        tile.d.text((width * SS / 2, line_y * SS), text, font=font, fill=C(words), anchor="mm")
    paste(rgb, tile.done(), x - width / 2, y - 6)


def grapple_badge(rgb, x, y):
    tile = Tile(36, 25)
    tile.d.rounded_rectangle((0, 0, 35 * SS, 24 * SS), radius=4 * SS, fill=C("#c86a42"))
    tile.poly([(15, 4), (21, 4), (21, 7), (28, 7), (34, 14), (22, 21), (26, 10),
               (10, 10), (14, 21), (2, 14), (8, 7), (15, 7)], C("#2d3b32"))
    paste(rgb, tile.done(), x - 18, y - 12)


def paint():
    cells = np.asarray(Image.open(world.MAP).convert("RGB"))
    solid = np.all(cells < 40, axis=2)
    X, Y, height, width = grids(solid)
    layer = Image.new("RGBA", (width, height))
    for deck in (*world.DECKS, world.CATWALK):
        timber(layer, deck[0], deck[2], deck[1])
    for lift in world.LIFTS:
        lift_headframe(layer, lift)

    # Paint every solid pixel from the collision map. Keep a high-contrast upper edge.
    rocky = np.clip(0.38 + crumple(height, width, 35, 30) * 0.35, 0, 1)
    stone = ramp(rocky, [(0, "#282b44"), (0.46, "#656780"), (1, "#b8bcce")])
    depth = depth_below_top(solid)
    comp(stone, rgbf("#bbc0d4"), aa(solid & (depth < 5)) * 0.84)
    comp(stone, rgbf("#23223b"), aa(solid & (depth >= 9)) * 0.24)
    stone_alpha = solid.copy()
    # Playable stone carries the brighter mineral colors. The separate distant wall is muted in game.
    archive = X >= world.CATWALK[0]
    stone_zone = solid & archive
    crystalline = np.clip(0.43 + crumple(height, width, 37, 42) * 0.5, 0, 1)
    crystal_color = ramp(crystalline, [(0, "#261b4e"), (0.49, "#67438e"), (1, "#d77bc6")])
    comp(stone, crystal_color, aa(stone_zone) * 0.84)
    comp(stone, rgbf("#e3b0f9"), aa(stone_zone & (depth < 4)) * 0.83)

    for x0, y0, x1, y1 in (*world.DECKS, world.CATWALK, world.SHAFT_WALL, world.SEAL, world.SHAFT_CAP, *world.RAILS):
        face = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(stone, rgbf("#84593f"), aa(face) * 0.86)
        joints = face & ((((X - x0) % 62) < 2) | (((Y - y0) % 35) < 2))
        comp(stone, rgbf("#222126"), aa(joints) * 0.83)
        lip = face & (Y < y0 + 4)
        comp(stone, rgbf("#dca770"), aa(lip) * 0.92)

    # Bolted reinforcement and painted warning chevrons on the closed lower access.
    x0, y0, x1, y1 = world.SHAFT_WALL
    wall = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
    diagonal = ((X + Y) % 26 < 12) & wall & (Y > 480) & (Y < 525)
    comp(stone, rgbf("#c86a42"), aa(diagonal) * 0.93)
    for x0, y0, x1, y1 in world.RUBY_STAIRS:
        tread = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(stone, rgbf("#795471"), aa(tread) * 0.55)
        comp(stone, rgbf("#d9b3ca"), aa(tread & (Y < y0 + 4)) * 0.88)

    for x0, x1 in world.PITS:
        hot = (X >= x0) & (X < x1) & (Y >= world.LAVA)
        comp(stone, rgbf("#d15e42"), aa(hot) * 0.85)
        stone_alpha |= hot

    surface = Image.fromarray(np.clip(stone, 0, 255).astype(np.uint8)).convert("RGBA")
    surface.putalpha(Image.fromarray(stone_alpha.astype(np.uint8) * 255))
    layer.alpha_composite(surface)

    for y in range(322, 600, 48):
        tile = Tile(10, 10)
        tile.circle(5, 5, 4, C("#2c2528"))
        tile.circle(4, 4, 2, C("#a79879"))
        for x in (x0 + 6, x1 - 16):
            paste(layer, tile.done(), x, y)

    for start, stop in ((2365, 2922), (2964, 3651)):
        track_bed(layer, start, stop)
    for left, right in world.PITS:
        rubble_chute(layer, (left + right) / 2)
    for x0, y0, x1, bottom in world.PARKED_CARTS:
        paste(layer, prop("ore-cart", x1 - x0, bottom - y0), x0, y0)
        grapple_badge(layer, (x0 + x1) / 2, y0 + 32)
    # Veins show through the cut faces beneath the real floor.
    for x in (385, 920, 1510, 2220, 2730, 3260, 4050, 4610):
        paste_base(layer, prop("vein", 150, 49, x % 3 == 0), x, world.FLOOR + 56)

    # Crystal growth continues from the roof, through the sacred floor, and into both portal alcoves.
    for x, bottom, width in [(4910, 600, 180), (5260, 600, 255), (5620, 600, 180),
                              (5990, 600, 245), (6530, 600, 256), (6790, 600, 200),
                              (8050, 600, 230), (9490, 558, 190), (10080, 558, 275), (10345, 600, 245)]:
        paste_base(layer, prop("geode-floor", width, 125 if x < 7000 else 111, x % 3 == 0), x, bottom + 8)
    for x, width, height in [(4900, 245, 142), (5320, 238, 135), (5700, 340, 148),
                             (6180, 282, 146), (6630, 270, 144), (7190, 240, 148),
                             (8520, 315, 162), (9790, 242, 132), (10240, 272, 185), (10405, 290, 226)]:
        paste(layer, prop("geode-roof", width, height, x % 3 == 0), x - width / 2, -13)
    # Effigies are carved out of the geode itself, rooted into the crystal growth around them.
    for x, name, width, height, mirror in [
        (5165, "ancestor-bust", 127, 171, True),
        (5575, "ancestor-seated", 128, 182, False),
        (5945, "ritual-obelisk", 157, 205, False),
        (6245, "ancestor-seated", 128, 180, True),
        (6550, "ancestor-bust", 171, 211, True),
    ]:
        paste_base(layer, prop(name, width, height, mirror), x, world.FLOOR + 4)
        paste_base(layer, prop("geode-floor", 110, 55, not mirror), x + 36, world.FLOOR + 4)

    paste_base(layer, prop("earth-portal", 302, 216), 9860, 558)
    paste_base(layer, prop("sun-portal", 256, 171), 9540, 176)
    for x, y, words in [
        (160, 330, [("GRABWELL MINING", 13), ("RESTRICTED DIG", 11)]),
        (938, 340, [("WATCH THE CHUTE", 12), ("Jump between dumps", 10)]),
        (2465, 457, [("HAULAGE YARD", 13), ("Jump onto the carts", 10)]),
        (4340, 308, [("ORE LIFT", 13)]),
        (4670, 490, [("GALLERY LIFT", 13), ("Step on to ride up", 10)]),
        (5100, 168, [("RELIC GALLERY", 13)]),
        (7840, 291, [("EARTH ↓   SUN ↑", 13)]),
    ]:
        plaque(layer, x, y, words)
    return np.asarray(layer)
