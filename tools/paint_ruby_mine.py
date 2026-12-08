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
    paste_base(layer, prop("rubble-chute", 164, 139), x, 247)


def ore_surface(width, height):
    # Stamp an opaque texture into the terrain mask. Mirrored repetitions keep the veins continuous.
    with Image.open(ASSETS / "ore-face.jpg") as source:
        material = np.asarray(source.resize((1140, 118), Image.Resampling.LANCZOS), dtype=np.float32)
    band = np.concatenate((material, material[:, ::-1]), axis=1)
    ys = (np.arange(height) - world.FLOOR + 8) % band.shape[0]
    xs = np.arange(width) % band.shape[1]
    return band[ys[:, None], xs[None, :]]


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
    mine = solid & (X < world.CATWALK[0])
    ore = ore_surface(width, height)
    stone[mine] = ore[mine]
    comp(stone, rgbf("#c1b3d9"), aa(mine & (depth < 4)) * 0.72)
    # Carry the same facets and veins into the sacred chamber in violet and cobalt.
    stone_zone = solid & (X >= world.CATWALK[0])
    red, green, blue = ore[stone_zone].T
    stone[stone_zone] = np.stack(
        (red * 0.72 + 14, green * 0.54 + blue * 0.19 + 3, blue * 0.77 + red * 0.30 + 15), axis=1
    )
    comp(stone, rgbf("#bc87eb"), aa(stone_zone & (depth < 4)) * 0.67)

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

    surface = Image.fromarray(np.clip(stone, 0, 255).astype(np.uint8)).convert("RGBA")
    surface.putalpha(Image.fromarray(solid.astype(np.uint8) * 255))
    layer.alpha_composite(surface)

    for start, stop in ((2365, 2922), (2964, 3538), (3563, 3710),
                        (4210, 4350), (4465, 4590), (5390, 5560)):
        track_bed(layer, start, stop)
    for left, right in world.PITS[2:]:
        # A narrow shuttle guide under the lip leaves the opening visibly un-decked.
        guide = Tile(right - left + 16, 57)
        for x in range(8, guide.w - 15, 36):
            guide.line([(x, 11), (min(x + 36, guide.w - 8), 44)], C("#422a3d"), 5)
        for y in (11, 44):
            guide.line([(2, y), (guide.w - 2, y)], C("#37263b"), 6)
            guide.line([(2, y - 1), (guide.w - 2, y - 1)], C("#785366"), 2)
        paste(layer, guide.done(), left - 8, world.FLOOR + 7)
        for x, flip in ((left - 11, False), (right + 11, True)):
            plate = Tile(22, 21)
            plate.poly([(2, 2), (20, 2), (20, 19), (11, 14), (2, 19)], C("#442e3e"))
            for y in (5, 11):
                plate.line([(5, y + 2), (16, y)], C("#f7a855"), 3)
            marker = plate.done()
            if flip:
                marker = marker.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            paste(layer, marker, x - 11, world.FLOOR - 15)
    for left, right in world.PITS:
        chute = {3710: 3755, 4590: 5300}.get(left, (left + right) / 2)
        rubble_chute(layer, chute)

    # Timber feed gantries identify the transfer and sorting bays from a distance.
    for x, y, width in [(4280, 340, 145), (4890, 356, 124), (5420, 355, 130)]:
        paste_base(layer, prop("headframe", width, 52), x, y)
        for post in (x - width // 2 + 11, x + width // 2 - 11):
            frame = Tile(9, y - 40)
            frame.line([(4, 0), (4, frame.h - 1)], C("#423244"), 7)
            frame.line([(3, 0), (3, frame.h - 1)], C("#9b644d"), 2)
            paste(layer, frame.done(), post - 4, 0)

    # Crystal growth continues from the roof, through the sacred floor, and into both portal alcoves.
    for x, bottom, width in [(6410, 600, 180), (6760, 600, 255), (7120, 600, 180),
                              (7490, 600, 245), (8030, 600, 256), (8290, 600, 200),
                              (9550, 600, 230), (10990, 558, 190), (11580, 558, 275), (11845, 600, 245)]:
        paste_base(layer, prop("geode-floor", width, 88 if x < 8500 else 80, x % 3 == 0), x, bottom + 7)
    for x, width, height in [(6400, 245, 142), (6820, 238, 135), (7200, 340, 148),
                             (7680, 282, 146), (8130, 270, 144), (8690, 240, 148),
                             (10020, 315, 162), (11290, 242, 132), (11740, 272, 185), (11905, 290, 226)]:
        paste(layer, prop("geode-roof", width, height, x % 3 == 0), x - width / 2, -13)
    # Effigies are carved out of the geode itself, rooted into the crystal growth around them.
    for x, name, width, height, mirror in [
        (6665, "ancestor-bust", 127, 171, True),
        (7075, "ancestor-seated", 128, 182, False),
        (7445, "ancestor-bust", 153, 193, False),
        (7745, "ancestor-seated", 128, 180, True),
        (8050, "ancestor-bust", 171, 211, True),
    ]:
        paste_base(layer, prop(name, width, height, mirror), x, world.FLOOR + 7)

    paste_base(layer, prop("earth-portal", 302, 216), 11360, 558)
    paste_base(layer, prop("sun-portal", 256, 171), 11040, 176)
    for x, y, words in [
        (160, 330, [("GRABWELL MINING", 13), ("RESTRICTED DIG", 11)]),
        (938, 340, [("WATCH THE CHUTE", 12), ("Jump between dumps", 10)]),
        (2465, 457, [("HAULAGE YARD", 13), ("Jump onto the carts", 10)]),
        (3590, 441, [("SHUTTLE CROSSING", 12), ("Jump onto the ore cart", 10)]),
        (4280, 441, [("TRANSFER BAY", 12), ("Jump off at the stop", 10)]),
        (4490, 441, [("SORTING SHUTTLE", 12), ("Jump aboard", 10)]),
        (4745, 425, [("LOW SORTER BAR", 12), ("Jump over the bar", 10)]),
        (5445, 441, [("END OF TRACK", 12), ("Jump off at the stop", 10)]),
        (5840, 308, [("ORE LIFT", 13)]),
        (6170, 490, [("GALLERY LIFT", 13), ("Drop in to ride up", 10)]),
        (6600, 168, [("RELIC GALLERY", 13)]),
        (9340, 291, [("EARTH ↓   SUN ↑", 13)]),
        (10260, 180, [("PULSING LASERS", 12), ("Cross when the beam is out", 10)]),
    ]:
        plaque(layer, x, y, words)
    return np.asarray(layer)
