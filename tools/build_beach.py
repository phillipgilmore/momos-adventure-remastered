"""Beach collision — three phases with real height.

1) Shade shore: open sand and umbrella runs (flat, teach heat).
2) Sand castle: tall climb with terraces, a moat bridge, and a descent.
3) Tide flats: large basins (walk the floor when low; float when high) then a cliff leap.

Basins are depressions, not pits. The green exit sits in the sea past the cliff.
"""
import os

from PIL import Image, ImageDraw

W, H = 5200, 675
FLOOR = 560
EMPTY, SOLID, EXIT = (255, 255, 255), (0, 0, 0), (0, 255, 0)

# Phase gates (world x) — also mirrored in levels.js beachPhases.
PHASE_CASTLE = 1320
PHASE_TIDE = 3480

# Large tide basins: (x0, x1, basin_floor_y). Lip is FLOOR.
POOLS = [
    (3580, 4020, 620),
    (4120, 4580, 628),
]

# Sand-castle terraces and ramps as solid rectangles [x0, y0, x1, y1] (y0 = top surface).
# Built as filled columns from top surface down to H so sides are climbable walls / walkable tops.
CASTLE = [
    # Approach berm
    (1280, 520, 1480, H),
    # Moat walls (gap of air between is the moat ditch — filled later as empty cut)
    (1480, 500, 1580, H),
    (1780, 500, 1920, H),
    # Lower bailey deck
    (1920, 470, 2480, H),
    # Stair steps up the keep (short rises she can walk)
    (2040, 448, 2140, H),
    (2080, 426, 2200, H),
    (2120, 404, 2280, H),
    (2100, 390, 2360, H),
    (2140, 368, 2420, H),
    (2160, 346, 2500, H),
    (2180, 320, 2680, H),
    (2240, 298, 2740, H),
    (2280, 276, 2800, H),
    # High battlement walk
    (2320, 250, 2920, H),
    (2400, 228, 2700, H),
    (2440, 206, 2720, H),
    # Tower tops (nest perches)
    (2480, 180, 2680, H),
    (2760, 200, 2940, H),
    # East descent terraces toward the tide flats
    (2880, 268, 3040, H),
    (2920, 280, 3180, H),
    (3000, 320, 3240, H),
    (3100, 360, 3360, H),
    (3180, 400, 3440, H),
    (3280, 440, 3520, H),
    (3360, 480, 3560, H),
    (3440, 510, 3600, H),
]

# Soft walkable pads on the shade shore (little dunes) — solid tops.
DUNES = [
    (420, 548, 560, H),
    (780, 552, 920, H),
]

# Rising steps onto the leap cliff.
CLIFF_STEPS = [
    (4680, 542, 4800),
    (4740, 524, 4860),
    (4800, 506, 4920),
    (4860, 488, 4980),
    (4920, 470, 5040),
    (4960, 452, 5080),
    (5000, 434, 5120),
    (5040, 416, 5140),
    (5080, 398, 5160),
]
CLIFF_TOP = 398
CLIFF_EDGE = 5160
WATER_SURF = 520
END_WALL = 5180
EXIT_DOOR = (CLIFF_EDGE, WATER_SURF, END_WALL, H)
MAP = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "maps", "beach_block.png")


def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    # Main shore floor through the shade phase and under the castle approach.
    draw.rectangle([0, FLOOR, PHASE_TIDE - 1, H - 1], fill=SOLID)
    # Tide flats floor (pool lips sit on this).
    draw.rectangle([PHASE_TIDE, FLOOR, CLIFF_EDGE - 1, H - 1], fill=SOLID)

    for x0, y0, x1, y1 in DUNES:
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SOLID)

    for x0, y0, x1, y1 in CASTLE:
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SOLID)

    # Moat ditch between the two walls — walkable bottom, not a pit.
    # The crossing is a timed drawbridge in game.js, not a permanent floor.
    draw.rectangle([1580, 500, 1779, 544], fill=EMPTY)
    draw.rectangle([1580, 545, 1779, H - 1], fill=SOLID)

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
    print("wrote", MAP, build_cells().size)


if __name__ == "__main__":
    build_map()
