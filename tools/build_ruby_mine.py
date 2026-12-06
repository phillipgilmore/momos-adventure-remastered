"""Ruby Mine: Zebra Corp's lunar dig, then the secret it was really digging for.

The shape of the level is set out below, and everything else is made from it:

    maps/ruby_block.png     the collision map (floor, scaffolds, walls, exits)

Floating rubies and the mining elevators are not painted into the map: they are listed here and
copied into js/levels.js. The game makes a ruby solid until someone stands on it too long, then it
falls; an elevator's floor is solid and moves between the mine floor and the upper walk.

From left to right:
    the drop        she arrives from the Moon shaft onto a short ledge above the mine floor
    the works       Corp's ruby tunnel: Catchers, carts, gem hops, an ore lift
    the seal        a Restricted wall; a service elevator is the only way on
    the gallery     a catwalk above the ancient relics — look down, don't walk through
    the archive     the excavated floor under that walk: crystalline proto-zebra carvings
    the fork        Corp's dig breaks into the old site. Ruby stairs, cut before the mine:
                    down to the Earth gate, up to the Sun gate Corp tried to secure

    python tools/build_ruby_mine.py
    python tools/build_ruby_mine.py --list
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REMASTER = os.path.dirname(HERE)
MAP = os.path.join(REMASTER, "maps", "ruby_block.png")

W, H = 9200, 675
EMPTY, SOLID, PIT, EXIT, BLUE = (255, 255, 255), (0, 0, 0), (255, 0, 0), (0, 255, 0), (0, 0, 255)

FLOOR = 600
DECK_TOP, DECK_BOT = 270, 300
START = (0, 0, 24, H)
LEDGE = (24, 420, 220, 454)
LAVA = 640

# ---------------------------------------------------------------- stage geometry

# Working mine (stage 1): floor open; short scaffold by the first lift only.
PITS = [
    (1880, 1960),           # early ore chute
]
PILLARS = [
    (2480, DECK_TOP, 2520, 470),
]
DECKS = [
    (2360, DECK_TOP, 2660, DECK_BOT),   # landing by first lift
    (5200, DECK_TOP, 5580, DECK_BOT),   # landing by second lift → chamber approach
]
# Restricted header. Floor level is open so she can walk into the shaft.
# The header hangs low enough that a jump cannot clear it onto the gallery.
SEAL = (2840, 0, 2990, 470)
SHAFT = (2990, DECK_TOP, 3090, FLOOR)  # clear through the deck so the lift can reach it
SHAFT_CAP = (2990, 0, 3090, 220)
SHAFT_WALL = (3090, 300, 3160, FLOOR)  # lift opens onto the catwalk, with the gallery floor sealed from this side
PIT_LIP = (3360, 420, 3440, FLOOR)
# Gallery catwalk above the relics. Meets the down-lift just before x=5040.
CATWALK = (3090, DECK_TOP, 5010, DECK_BOT)
# Ceiling teeth over the gallery (well above the walk).
ARCHIVE_TEETH = [
    (3300, 70, 3480, 140),
    (3900, 60, 4080, 130),
    (4500, 80, 4680, 145),
]
# Relic plinths on the excavated floor, under the catwalk. Two staggered rows.
TOTEMS = []
for i, x in enumerate(range(3280, 4900, 240)):
    TOTEMS.append((x, 548, x + 46, FLOOR))
    TOTEMS.append((x + 110, 528, x + 156, FLOOR))
# The dig breaks into the old site. A terrace, then two ruby stairs.
# Down is the Earth gate. Up is the Sun gate, which Corp tried to lock down.
# Each tread overlaps the next and shares an edge, so the stair reads as carved ruby.
FORK_STEPS = [
    (5480, 300, 5940, 356),
    (5840, 356, 6260, 412),
]
FORK = (6160, 412, 6440, 470)
EARTH_STEPS = [
    (6340, 470, 6720, 528),
    (6620, 528, 7000, 586),
    (6900, 558, 8400, 600),
]
SUN_STEPS = [
    (6680, 340, 7000, 412),
    (6920, 280, 7240, 340),
    (7160, 220, 7480, 280),
    (7400, 176, 7860, 220),
]
RUBY_STAIRS = FORK_STEPS + [FORK] + EARTH_STEPS + SUN_STEPS
# Earth gate is a real exit on the low stair. Sun gate is the high, guarded one.
EARTH_DOOR = (7920, 400, 8200, FLOOR)
SUN_DOOR = (7640, 30, 7840, 176)
# Kept so older paint calls have a box. Not a solid wall.
EARTH_GATE = EARTH_DOOR
DAIS = SUN_STEPS[-1]
ORE_LIFTS = [
    {"x": 2680, "w": 110, "low": 560, "high": 270, "period": 400, "hold": 65},
    {"x": 5040, "w": 110, "low": 560, "high": 270, "period": 460, "hold": 75},
]
# Service elevator, flush with the mine floor. It waits there until she steps on.
SERVICE_LIFT = {"x": 2996, "w": 88, "low": 600, "high": 270, "period": 460, "hold": 90, "summon": True}
LIFTS = ORE_LIFTS + [SERVICE_LIFT]
RAILS = []
for L in ORE_LIFTS:
    RAILS.append((L["x"] - 16, DECK_TOP, L["x"] - 4, 470))
    RAILS.append((L["x"] + L["w"] + 4, DECK_TOP, L["x"] + L["w"] + 16, 470))


def _ruby(x, y, w=78, h=34):
    return [x, y, x + w, y + h]


# Stage 1 gems (normal hold). Stage 2 gems use a shorter hold in levels.js.
RUBIES = [
    # stage 1: off the ledge and across the works
    _ruby(280, 360), _ruby(420, 300), _ruby(580, 240), _ruby(760, 300), _ruby(940, 220),
    _ruby(1120, 280), _ruby(1300, 200), _ruby(1480, 260),
    _ruby(1700, 210), _ruby(1920, 170), _ruby(2140, 230), _ruby(2320, 280),
    # stage 2: hops along the gallery
    _ruby(3340, 200), _ruby(3680, 160), _ruby(4020, 210), _ruby(4360, 170),
    _ruby(4680, 200), _ruby(4900, 180),
    # the jump from the terrace onto the sun stair
    _ruby(6500, 322),
]
HOLD = 38
HOLD_TIGHT = 26
GONE = 200
SIGNS = {
    "mine": 160,
    "careful": 900,
    "lift": 2540,
    "seal": 2680,
    "archive": 3860,
    "relic": 4520,
    "chamber": 6120,
    "earth": 7600,
    "sun": 7000,
}

# Floor workers, archive hunters, chamber elite.
GUARDS = [
    [600, 540], [1400, 540], [2100, 540],
    [4300, 230], [4800, 230],
]
# Warden paces the sun shelf. Sentry waits on the earth stair.
WARDENS = [[7420, 136, 7400, 7520]]
SENTRIES = [[7460, 518]]

# Earth gate (green) on the low stair. Sun gate (blue) on the high shelf.
# The old full-height mouth is a wall now, so the stairs are the only ways out.
EARTH_EXIT = EARTH_DOOR
END_WALL = (8600, 0, W, H)
CHECKPOINTS = [
    [2500, 2420, 230],
    [3600, 3480, 230],
    [6240, 6180, 372],
    [7700, 7600, 518],
    [7520, 7420, 136],
]


def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, FLOOR, W - 1, H - 1], fill=SOLID)
    for x0, x1 in PITS:
        draw.rectangle([x0, FLOOR, x1 - 1, H - 1], fill=EMPTY)
        draw.rectangle([x0, LAVA, x1 - 1, H - 1], fill=PIT)
    boxes = [START, LEDGE, SEAL, SHAFT_CAP, SHAFT_WALL, PIT_LIP, CATWALK]
    boxes += PILLARS + DECKS + RAILS + TOTEMS + ARCHIVE_TEETH + RUBY_STAIRS
    for box in boxes:
        x0, y0, x1, y1 = box
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SOLID)
    # Shaft under the catwalk lip — the service cab travels here.
    draw.rectangle([SHAFT[0], SHAFT[1], SHAFT[2] - 1, SHAFT[3] - 1], fill=EMPTY)
    draw.rectangle([END_WALL[0], END_WALL[1], END_WALL[2] - 1, END_WALL[3] - 1], fill=SOLID)
    draw.rectangle([SUN_DOOR[0], SUN_DOOR[1], SUN_DOOR[2] - 1, SUN_DOOR[3] - 1], fill=BLUE)
    draw.rectangle([EARTH_EXIT[0], EARTH_EXIT[1], EARTH_EXIT[2] - 1, EARTH_EXIT[3] - 1], fill=EXIT)
    return np.asarray(image).copy()


def build_map():
    os.makedirs(os.path.dirname(MAP), exist_ok=True)
    Image.fromarray(build_cells()).save(MAP)
    print("wrote", MAP)


def listing():
    rubies = []
    for i, r in enumerate(RUBIES):
        hold = HOLD_TIGHT if i >= 12 else HOLD
        rubies.append({"box": r, "hold": hold})
    return {
        "size": [W, H],
        "rubies": rubies,
        "rubyGone": GONE,
        "lifts": LIFTS,
        "guards": GUARDS,
        "checkpoints": CHECKPOINTS,
        "signs": SIGNS,
        "sunDoor": list(SUN_DOOR),
        "earthGate": list(EARTH_GATE),
        "ledge": list(LEDGE),
        "decks": DECKS,
        "pits": PITS,
    }


if __name__ == "__main__":
    if "--list" in sys.argv:
        print(json.dumps(listing(), indent=1))
    else:
        build_map()
