"""Assemble Ruby Mine's painted props over the authored collision map."""

from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFont, ImageOps

import build_ruby_mine as world
from paint_levels import C, SS, Tile, comp, crumple, paste, paste_base, ramp, rgbf
from paint_worlds import aa, depth_below_top, glow, grids, scatter_sparkles

ASSETS = Path(world.REMASTER) / "art" / "ruby_mine"


@lru_cache(maxsize=None)
def prop(name, width, height=None, mirror=False):
    with Image.open(ASSETS / f"{name}.png") as source:
        if height is None:
            height = round(source.height * width / source.width)
        tile = source.resize((width, height), Image.Resampling.LANCZOS)
    return ImageOps.mirror(tile) if mirror else tile


def cave_wall(width, height):
    with Image.open(ASSETS / "cave-wall.jpg") as source:
        strip = np.asarray(source.resize((4540, height), Image.Resampling.LANCZOS), dtype=np.float32)
    joined = np.concatenate((strip, strip[:, ::-1], strip[:, :width - 2 * strip.shape[1]]), axis=1)
    joined *= np.linspace(0.69, 0.94, height, dtype=np.float32)[:, None, None]
    return joined


def ironwork(rgb, x0, x1, y):
    """A rear handrail and timber truss; the bright foreground lip is painted from the map."""
    for x in range(x0, x1, 126):
        span = min(126, x1 - x)
        tile = Tile(span, 98)
        for n, wide, color in ((3, 9, "#231924"), (0, 5, "#967866")):
            tile.line([(4, 3 + n), (span - 1, 3 + n)], C(color), wide)
            tile.line([(5, 5), (5, 48)], C(color), wide)
        tile.line([(8, 45), (span - 5, 89), (span - 5, 45)], C("#2b1e26"), 10)
        tile.line([(8, 45), (span - 5, 89)], C("#986b48"), 4)
        tile.circle(5, 14, 2, C("#dbaf76"))
        paste(rgb, tile.done(), x, y - 43)


def lift_headframe(rgb, lift):
    x, width = lift["x"], lift["w"]
    high, low = lift["high"], lift["low"]
    tile = Tile(width + 34, low - high + 95)
    for col in (10, width + 23):
        tile.line([(col, 5), (col, tile.h - 1)], C("#282029"), 10)
        tile.line([(col, 5), (col, tile.h - 1)], C("#747963"), 5)
        tile.line([(col - 1, 5), (col - 1, tile.h - 1)], C("#a89979"), 1.5)
        for y in range(50, tile.h, 39):
            tile.line([(col - 5, y), (col + 5, y)], C("#483336"), 4)
    paste(rgb, tile.done(), x - 17, high - 75)
    paste_base(rgb, prop("headframe", width + 40, 58), x + width / 2, high - 80)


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
    rgb = cave_wall(width, height)

    # Amber work lights and colored spill from the old gates, behind the playable edges.
    for x in (550, 1250, 2460, 2740, 3040, 5110):
        glow(rgb, X, Y, x, 450 if x < 2000 else 200, 132, (238, 146, 78), 0.23)
    for x, y, color in ((7740, 95, (247, 137, 39)), (8060, 475, (66, 200, 121))):
        glow(rgb, X, Y, x, y, 200, color, 0.42)
    scatter_sparkles(rgb, ~solid & (Y < 530) & (Y > 45), 115, 36, (2, 5),
                     ("#d8b0db", "#ffe6bc", "#f28a91"), 0.5)

    for deck in (*world.DECKS, world.CATWALK):
        ironwork(rgb, deck[0], deck[2], deck[1])
    for lift in world.LIFTS:
        lift_headframe(rgb, lift)

    # Blend the roof teeth into the cavern above so they read as hanging rock.
    for x0, y0, x1, _ in world.ARCHIVE_TEETH:
        taper = (y0 - Y) * 0.46
        shoulder = (Y < y0) & (X >= x0 - taper) & (X < x1 + taper)
        comp(rgb, rgbf("#3c283b"), aa(shoulder) * 0.54)

    # Paint every solid pixel from the collision map. Keep a high-contrast upper edge.
    rocky = np.clip(0.38 + crumple(height, width, 35, 30) * 0.35, 0, 1)
    stone = ramp(rocky, [(0, "#30202e"), (0.46, "#64414a"), (1, "#994e55")])
    comp(stone, rgb, aa(solid) * 0.24)
    depth = depth_below_top(solid)
    comp(stone, rgbf("#ca857b"), aa(solid & (depth < 3)) * 0.87)
    comp(stone, rgbf("#271b29"), aa(solid & (depth >= 9)) * 0.24)
    comp(rgb, stone, aa(solid))

    for x0, y0, x1, y1 in (*world.DECKS, world.CATWALK, world.SHAFT_WALL, world.SEAL, world.SHAFT_CAP, *world.RAILS):
        face = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(rgb, rgbf("#4a5146"), aa(face) * 0.85)
        joints = face & ((((X - x0) % 62) < 2) | (((Y - y0) % 35) < 2))
        comp(rgb, rgbf("#222126"), aa(joints) * 0.83)
        lip = face & (Y < y0 + 4)
        comp(rgb, rgbf("#dca770"), aa(lip) * 0.92)

    # Bolted reinforcement and painted warning chevrons on the closed lower access.
    x0, y0, x1, y1 = world.SHAFT_WALL
    wall = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
    diagonal = ((X + Y) % 26 < 12) & wall & (Y > 480) & (Y < 525)
    comp(rgb, rgbf("#c86a42"), aa(diagonal) * 0.93)
    for y in range(322, 600, 48):
        tile = Tile(10, 10)
        tile.circle(5, 5, 4, C("#2c2528"))
        tile.circle(4, 4, 2, C("#a79879"))
        for x in (x0 + 6, x1 - 16):
            paste(rgb, tile.done(), x, y)

    for x0, y0, x1, y1 in world.RUBY_STAIRS:
        tread = solid & (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        comp(rgb, rgbf("#91444d"), aa(tread) * 0.6)
        comp(rgb, rgbf("#f2b68d"), aa(tread & (Y < y0 + 4)) * 0.92)

    for x0, x1 in world.PITS:
        hot = (X >= x0) & (X < x1) & (Y >= world.LAVA)
        comp(rgb, rgbf("#d15e42"), aa(hot) * 0.85)

    for x, name, size in ((660, "supply-crates", 66), (1040, "ore-cart", 105),
                          (1630, "supply-crates", 61), (2135, "ore-cart", 115), (2770, "supply-crates", 48),
                          (5220, "supply-crates", 68)):
        paste_base(rgb, prop(name, size), x, world.FLOOR)
        if name == "ore-cart":
            grapple_badge(rgb, x, world.FLOOR - 40)

    # Deliberately spaced and differently shaped relics. The plinth on the right is the first discovery.
    for index, name, scale, mirror in ((1, "ancestor-bust", 116, True), (3, "ancestor-seated", 110, False),
                                      (6, "ancestor-bust", 132, False), (9, "ancestor-seated", 114, True),
                                      (12, "ancestor-bust", 146, True)):
        x0, y0, x1, _ = world.TOTEMS[index]
        x = (x0 + x1) / 2
        glow(rgb, X, Y, x, y0 - 100, 118, (154, 89, 154), 0.22)
        paste_base(rgb, prop(name, scale, min(195, y0 - 310), mirror), x, y0 + 3)

    paste_base(rgb, prop("earth-portal", 302, 216), 8060, 558)
    paste_base(rgb, prop("sun-portal", 256, 171), 7740, 176)

    plaque(rgb, 160, 330, [("GRABWELL MINING", 13), ("RUBY WORKS", 11)])
    plaque(rgb, 938, 340, [("UNSTABLE RUBIES", 12), ("Jump before impact", 10)])
    plaque(rgb, 2560, 308, [("ORE LIFT", 13)])
    plaque(rgb, 2870, 490, [("GALLERY LIFT", 13), ("Step on to ride up", 10)])
    plaque(rgb, 3300, 168, [("RELIC GALLERY", 13)], face="#49354c")
    plaque(rgb, 6040, 291, [("EARTH ↓   SUN ↑", 13)], face="#49354c")
    return np.clip(rgb, 0, 255)
