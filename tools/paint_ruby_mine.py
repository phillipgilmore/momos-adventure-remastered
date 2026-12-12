"""Assemble Ruby Mine's painted props over the authored collision map."""

from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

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
        tile.line([(6, 4), (span - 2, 4)], C("#edb77c"), 3)
        tile.line([(9, 49), (span - 8, 49)], C("#d29c68"), 2)
        for plate_x in (14, span - 15):
            tile.poly([(plate_x - 7, 51), (plate_x + 8, 51), (plate_x + 8, 67), (plate_x - 7, 63)], C("#57434a"))
            tile.circle(plate_x, 57, 2, C("#efc383"))
        for cx, cy in [(7, 8), (7, 53), (span - 7, 54)]:
            tile.circle(cx, cy, 3, C("#66505b"))
            tile.circle(cx - 1, cy - 1, 1, C("#e9bc83"))
        paste(layer, tile.done(), x, floor - 48)


def hoist_beam(width, height):
    """A broad cast housing with timber ends and two brass sheaves."""
    tile = Tile(width, height)
    h = height
    tile.poly([(4, h - 24), (width - 12, h - 24), (width - 3, h - 17),
               (width - 5, h - 3), (8, h - 3)], C("#392b3f"))
    tile.poly([(7, h - 23), (width - 13, h - 23), (width - 6, h - 17),
               (9, h - 17)], C("#e2ad73"))
    tile.line([(10, h - 13), (width - 9, h - 13)], C("#945f49"), 8)
    for x in (12, width - 14):
        tile.line([(x, h - 33), (x, h - 6)], C("#604e4d"), 11)
        tile.circle(x, h - 13, 2.5, C("#eac28b"))
    for x in (width * 0.31, width * 0.69):
        y = h - 28
        tile.circle(x, y, 19, C("#372d3a"))
        tile.circle(x, y, 15, C("#a76b4b"))
        tile.circle(x - 1, y - 1, 11, C("#efbb79"))
        tile.circle(x, y, 8, C("#6e5252"))
        tile.line([(x, y - 10), (x, y + 10)], C("#d4a471"), 3)
        tile.line([(x - 9, y), (x + 9, y)], C("#d4a471"), 3)
        tile.circle(x, y, 3.5, C("#473445"))
    return tile.done()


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
    paste_base(layer, hoist_beam(width + 42, 59), x + width / 2, high - 80)


def track_bed(layer, start, stop):
    tile = Tile(stop - start, 29)
    for x in range(3, tile.w, 25):
        tile.poly([(x, 7), (x + 14, 7), (x + 21, 24), (x + 4, 24)], C("#48303b"))
        tile.poly([(x + 1, 7), (x + 14, 7), (x + 20, 21), (x + 4, 21)], C("#a56a48"))
        tile.line([(x + 3, 12), (x + 14, 12)], C("#deb179"), 2)
        tile.circle(x + 8, 17, 1.5, C("#563d46"))
    for y in (6, 19):
        tile.line([(1, y + 2), (tile.w - 1, y + 2)], C("#352633"), 7)
        tile.line([(1, y), (tile.w - 1, y)], C("#836f72"), 4)
        tile.line([(1, y - 1), (tile.w - 1, y - 1)], C("#e0bb8b"), 1.5)
    paste(layer, tile.done(), start, world.FLOOR - 17)


def rubble_chute(layer, x):
    tile = Tile(162, 249)
    for side in (25, 134):
        tile.line([(side, 0), (side, 158)], C("#403346"), 8)
        tile.line([(side - 1, 0), (side - 1, 158)], C("#796451"), 3)
    tile.poly([(5, 124), (147, 124), (157, 139), (16, 139)], C("#d2aa71"))
    tile.poly([(16, 139), (157, 139), (140, 178), (106, 218), (106, 244),
               (57, 244), (57, 219), (30, 186)], C("#423040"))
    tile.poly([(22, 144), (150, 144), (133, 178), (99, 213), (60, 213), (34, 182)], C("#788366"))
    tile.poly([(33, 153), (104, 153), (91, 194), (64, 207), (45, 183)], C("#a4a47a"))
    tile.poly([(57, 215), (107, 215), (107, 240), (57, 240)], C("#60454a"))
    tile.line([(60, 237), (104, 237)], C("#332939"), 8)
    tile.line([(18, 149), (147, 149)], C("#58383c"), 19)
    for mark in range(22, 140, 17):
        tile.line([(mark, 155), (mark + 7, 143)], C("#e8b257"), 5)
    for bolt in (26, 137):
        tile.circle(bolt, 166, 3, C("#e6bd86"))
    # Falling-rock symbol, stencilled onto the face of the hopper.
    tile.poly([(67, 193), (83, 168), (99, 193)], C("#35313a"))
    tile.poly([(71, 191), (83, 173), (95, 191)], C("#eac275"))
    tile.poly([(80, 180), (86, 180), (88, 184), (83, 188), (79, 184)], C("#4a3944"))
    paste(layer, tile.done(), x - 81, -2)


def ore_surface(width, height):
    # Stamp an opaque texture into the terrain mask. Mirrored repetitions keep the veins continuous.
    with Image.open(ASSETS / "ore-face.jpg") as source:
        material = np.asarray(source.resize((1140, 118), Image.Resampling.LANCZOS), dtype=np.float32)
    band = np.concatenate((material, material[:, ::-1]), axis=1)
    ys = (np.arange(height) - world.FLOOR + 8) % band.shape[0]
    xs = np.arange(width) % band.shape[1]
    return band[ys[:, None], xs[None, :]]


def geode_growth(width, height, roof=False, mirror=False):
    """Cluster of broad crystal faces in purple and cyan, rooted at the base."""
    tile = Tile(width, height)
    def face(points, color):
        tile.poly([(x * width / 100, y * height / 100) for x, y in points], C(color))

    face([(1, 99), (8, 82), (22, 75), (38, 81), (52, 71), (72, 75), (91, 81), (99, 99)], "#362947")
    for x, base, top, half, lit, mid, shade in [
        (18, 93, 50, 11, "#d7abec", "#a66cc7", "#664d90"),
        (34, 90, 26, 13, "#b3dce8", "#77b2cf", "#496e9e"),
        (55, 95, 9, 17, "#e7bef3", "#a875ce", "#654c91"),
        (73, 94, 34, 13, "#dda8e1", "#a663b8", "#674579"),
        (87, 97, 60, 8, "#b6e6e9", "#75b5cc", "#456f93")
    ]:
        face([(x - half, base), (x - half + 2, top + 12), (x, top), (x + half - 2, top + 9),
              (x + half, base)], "#392a50")
        face([(x - half + 2, base - 2), (x - half + 4, top + 13), (x, top + 2),
              (x + half - 4, top + 11), (x + half - 2, base - 2)], mid)
        face([(x - half + 4, top + 13), (x, top + 2), (x + half - 4, top + 11), (x - 2, top + 22)], lit)
        face([(x + half - 4, top + 11), (x + half - 2, base - 2), (x - 4, base - 3), (x - 2, top + 22)], shade)
    face([(4, 98), (21, 89), (29, 97), (44, 89), (61, 96), (73, 89), (95, 97)], "#5e4677")
    result = tile.done()
    if roof:
        result = ImageOps.flip(result)
    return ImageOps.mirror(result) if mirror else result


def carved_ancestor(width, height, seated, mirror, motif):
    """Proto-zebra relief, dark contour first, then broad polished amethyst planes."""
    tile = Tile(width, height)
    def face(points, color):
        tile.poly([(x * width / 100, y * height / 100) for x, y in points], C(color))

    face([(2, 98), (7, 75), (18, 65), (22, 42), (17, 32), (27, 11), (48, 6),
          (62, 2), (80, 14), (89, 40), (92, 77), (98, 98)], "#423257")
    face([(6, 98), (15, 76), (26, 69), (30, 45), (25, 32), (32, 13), (63, 5),
          (78, 17), (86, 42), (88, 77), (95, 98)], "#76569a")
    face([(14, 96), (30, 70), (56, 64), (71, 46), (86, 45), (89, 81), (94, 98)], "#5f467f")
    if seated:
        face([(48, 64), (70, 57), (85, 64), (90, 79), (84, 90), (49, 89), (35, 84)], "#b58acb")
        face([(47, 82), (68, 74), (79, 77), (82, 86), (68, 91), (39, 88)], "#88629f")
    face([(33, 72), (43, 53), (22, 48), (14, 40), (17, 34), (35, 29), (43, 24),
          (39, 9), (51, 16), (57, 6), (65, 24), (74, 29), (72, 44), (67, 65),
          (78, 89), (36, 91), (25, 84)], "#d5afe4")
    face([(55, 28), (64, 26), (74, 29), (72, 44), (63, 60), (65, 72), (76, 89),
          (55, 90), (48, 78), (55, 59)], "#9c71bb")
    face([(16, 41), (29, 38), (40, 36), (53, 35), (41, 43), (26, 47)], "#ae82c7")
    for stripe in [
        [(65, 31), (60, 33), (57, 40), (66, 38), (71, 34)],
        [(67, 43), (57, 47), (49, 51), (58, 52), (68, 48)],
        [(60, 55), (48, 60), (41, 67), (52, 65), (63, 61)],
        [(61, 67), (49, 72), (46, 78), (56, 76), (66, 72)],
        [(67, 77), (56, 81), (53, 87), (68, 84), (72, 82)]
    ]:
        face(stripe, "#6f508e")
    face([(39, 33), (48, 30), (51, 33), (45, 36)], "#5c426e")
    face([(20, 35), (28, 33), (33, 34), (27, 38), (20, 38)], "#edcbf0")
    face([(8, 97), (22, 90), (28, 95), (44, 92), (60, 96), (86, 90), (97, 97)], "#9474ac")
    # Chiselled ear, nostril, chips, and a warm light on the raised brow.
    face([(57, 8), (63, 23), (58, 20), (54, 17)], "#ba8ace")
    face([(42, 13), (49, 20), (45, 25), (42, 22)], "#9063ad")
    face([(18, 38), (23, 37), (27, 39), (23, 41)], "#76558d")
    face([(37, 31), (45, 27), (53, 30), (47, 31)], "#f2d3eb")
    face([(43, 33), (46, 32), (48, 33), (45, 34)], "#ecc4e2")
    face([(64, 22), (73, 26), (77, 30), (72, 31), (67, 27)], "#ddabdf")
    face([(31, 77), (41, 69), (44, 73), (39, 78), (34, 82)], "#e8c0e6")
    face([(17, 82), (23, 76), (23, 84), (19, 90), (14, 91)], "#a281bd")
    face([(83, 64), (90, 71), (87, 81), (81, 79)], "#8867a9")
    face([(20, 97), (25, 89), (33, 87), (29, 94), (35, 98)], "#ab8bc3")
    face([(70, 98), (78, 90), (85, 90), (81, 96), (89, 98)], "#aa87c1")
    stones = {
        "mother": [(30, 89), (36, 86), (41, 89), (36, 93)],
        "elder": [(72, 15), (78, 19), (72, 25), (67, 20)],
        "siblings": [(13, 71), (19, 66), (21, 74), (16, 78)],
        "courage": [(66, 86), (73, 77), (79, 87), (73, 93)],
        "crossroads": [(76, 61), (83, 52), (88, 61), (82, 68)]
    }
    family_hues = {"mother": "#eaadda", "elder": "#efca8d", "siblings": "#a6dfeb",
                   "courage": "#c9bbfb", "crossroads": "#a0ddbf"}
    face(stones[motif], family_hues[motif])
    if motif in ("siblings", "crossroads"):
        face([(x + 5, y + 9) for x, y in stones[motif]], "#d2b1e7")
    result = tile.done()
    return ImageOps.mirror(result) if mirror else result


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
        lower_bevel = face & (((Y - y0) % 35) >= 24)
        comp(stone, rgbf("#60424b"), aa(lower_bevel) * 0.83)
        fasteners = face & (((X - x0 - 7) % 62) < 3) & (((Y - y0 - 8) % 35) < 3)
        comp(stone, rgbf("#e8b876"), aa(fasteners) * 0.9)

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
        paste_base(layer, hoist_beam(width, 52), x, y)
        for post in (x - width // 2 + 11, x + width // 2 - 11):
            frame = Tile(9, y - 40)
            frame.line([(4, 0), (4, frame.h - 1)], C("#423244"), 7)
            frame.line([(3, 0), (3, frame.h - 1)], C("#9b644d"), 2)
            paste(layer, frame.done(), post - 4, 0)

    # Crystal growth continues from the roof, through the sacred floor, and into both portal alcoves.
    for x, bottom, width in [(6410, 600, 180), (6760, 600, 255), (7120, 600, 180),
                              (7490, 600, 245), (8030, 600, 256), (8290, 600, 200),
                              (9550, 600, 230), (10990, 558, 190), (11580, 558, 275), (11845, 600, 245)]:
        paste_base(layer, geode_growth(width, 88 if x < 8500 else 80, mirror=x % 3 == 0), x, bottom + 7)
    for x, width, height in [(6400, 245, 142), (6820, 238, 135), (7200, 340, 148),
                             (7680, 282, 146), (8130, 270, 144), (8690, 240, 148),
                             (10020, 315, 162), (11290, 242, 132), (11740, 272, 185), (11905, 290, 226)]:
        paste(layer, geode_growth(width, height, roof=True, mirror=x % 3 == 0), x - width / 2, -13)
    # Effigies are carved out of the geode itself, rooted into the crystal growth around them.
    for x, seated, width, height, mirror, motif in [
        (6665, False, 127, 171, True, "mother"),
        (7075, True, 128, 182, False, "elder"),
        (7445, False, 153, 193, False, "siblings"),
        (7745, True, 128, 180, True, "courage"),
        (8050, False, 171, 211, True, "crossroads"),
    ]:
        paste_base(layer, carved_ancestor(width, height, seated, mirror, motif), x, world.FLOOR + 7)

    paste_base(layer, prop("earth-portal", 302, 216), 11360, 558)
    paste_base(layer, prop("sun-portal", 256, 171), 11040, 176)
    return np.asarray(layer)
