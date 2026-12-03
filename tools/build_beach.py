"""Beach collision. Sand, three tidal basins, and a cliff leap into the sea.

The basins are walkable when the tide is out (the game handles urchins and the
high tide). They are depressions, not pits, so a low tide is a place to walk.

At the end she climbs a short cliff and leaps into open water (the green exit).
"""
import os

from PIL import Image, ImageDraw

W, H = 4400, 675
FLOOR = 560
EMPTY, SOLID, EXIT = (255, 255, 255), (0, 0, 0), (0, 255, 0)
POOLS = [(1580, 1840, 642), (2430, 2710, 648), (3270, 3550, 636)]
# Rising steps onto the leap cliff (~18px each so she can walk up).
# (x0, surface_y, x1)
CLIFF_STEPS = [
    (3820, 542, 3940),
    (3880, 524, 4020),
    (3940, 506, 4080),
    (4000, 488, 4140),
    (4060, 470, 4180),
    (4100, 452, 4220),
    (4140, 434, 4240),
    (4180, 416, 4260),
    (4220, 398, 4280),
]
CLIFF_TOP = 398
CLIFF_EDGE = 4280
WATER_SURF = 520
END_WALL = 4380
EXIT_DOOR = (CLIFF_EDGE, WATER_SURF, END_WALL, H)
MAP = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "maps", "beach_block.png")


def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, FLOOR, W - 1, H - 1], fill=SOLID)
    for x0, x1, basin in POOLS:
        draw.rectangle([x0, FLOOR, x1 - 1, basin - 1], fill=EMPTY)
    for x0, top, x1 in CLIFF_STEPS:
        draw.rectangle([x0, top, x1 - 1, H - 1], fill=SOLID)
    # Ocean column past the cliff: empty sky, green water exit.
    draw.rectangle([CLIFF_EDGE, 0, END_WALL - 1, H - 1], fill=EMPTY)
    draw.rectangle([CLIFF_EDGE, WATER_SURF, END_WALL - 1, H - 1], fill=EXIT)
    draw.rectangle([END_WALL, 0, W - 1, H - 1], fill=SOLID)
    return image


def build_map():
    os.makedirs(os.path.dirname(MAP), exist_ok=True)
    build_cells().save(MAP)
    print("wrote", MAP)


if __name__ == "__main__":
    build_map()
