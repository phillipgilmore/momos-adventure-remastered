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
    the gallery     a catwalk above the relic army — look down, don't walk through
    the archive     the excavated floor under that walk: zebra-stripe relics in rows
    the chamber     the wow: a sealed Earth gate and an open Sun portal, heavily guarded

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
SHAFT = (2990, 300, 3090, FLOOR)     # punched empty below the catwalk lip
SHAFT_CAP = (2990, 0, 3090, 220)
PIT_LIP = (3090, 360, 3220, FLOOR)   # keeps the army floor from joining the shaft
# Gallery catwalk above the relics. Meets the down-lift just before x=5040.
CATWALK = (3010, DECK_TOP, 5010, DECK_BOT)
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
# Chamber: sealed Earth monument (not an exit) and raised dais for the Sun portal.
EARTH_GATE = (6100, 340, 6320, FLOOR)   # monument height — open cave air above, not a full wall
DAIS = (7200, 460, 8600, 500)
DAIS_STEPS = [
    (7000, 520, 7200, 560),
    (7100, 490, 7200, 520),
]
ORE_LIFTS = [
    {"x": 2680, "w": 110, "low": 560, "high": 270, "period": 400, "hold": 65},
    {"x": 5040, "w": 110, "low": 560, "high": 270, "period": 460, "hold": 75},
]
# Service elevator, flush with the mine floor so she can walk on.
SERVICE_LIFT = {"x": 2996, "w": 88, "low": 600, "high": 270, "period": 460, "hold": 90}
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
    # stage 2: hops along the gallery, above the army
    _ruby(3340, 200), _ruby(3680, 160), _ruby(4020, 210), _ruby(4360, 170),
    _ruby(4680, 200), _ruby(4900, 180),
    # stage 3: chamber approach gems onto the dais
    _ruby(5700, 320), _ruby(5920, 280), _ruby(6600, 340), _ruby(6820, 300),
    _ruby(6940, 360),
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
    "chamber": 5600,
    "earth": 6200,
    "sun": 7400,
}

# Floor workers, archive hunters, chamber elite.
GUARDS = [
    [600, 540], [1400, 540], [2200, 540],
    [2500, 230],
    [3400, 230], [4100, 230], [4700, 230],
    [5400, 230],
    [6500, 540], [7600, 420], [8000, 420], [8300, 420],
]

# Blue Sun portal on the dais; green mouth beyond as the leave-through.
SUN_DOOR = (7800, 200, 8040, 430)
MOUTH = (8800, 0, W, H)
CHECKPOINTS = [
    [2500, 2420, 230],
    [3600, 3480, 230],
    [5300, 5250, 230],
    [7100, 7050, 555],
]


def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, FLOOR, W - 1, H - 1], fill=SOLID)
    for x0, x1 in PITS:
        draw.rectangle([x0, FLOOR, x1 - 1, H - 1], fill=EMPTY)
        draw.rectangle([x0, LAVA, x1 - 1, H - 1], fill=PIT)
    boxes = [START, LEDGE, SEAL, SHAFT_CAP, PIT_LIP, CATWALK, EARTH_GATE, DAIS]
    boxes += PILLARS + DECKS + RAILS + TOTEMS + DAIS_STEPS + ARCHIVE_TEETH
    for box in boxes:
        x0, y0, x1, y1 = box
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SOLID)
    # Shaft under the catwalk lip — the service cab travels here.
    draw.rectangle([SHAFT[0], SHAFT[1], SHAFT[2] - 1, SHAFT[3] - 1], fill=EMPTY)
    # Far wall and exits.
    draw.rectangle([MOUTH[0], FLOOR, W - 1, H - 1], fill=SOLID)
    draw.rectangle([SUN_DOOR[0], SUN_DOOR[1], SUN_DOOR[2] - 1, SUN_DOOR[3] - 1], fill=BLUE)
    draw.rectangle([MOUTH[0], 200, MOUTH[2] - 1, FLOOR - 1], fill=EXIT)
    draw.rectangle([W - 24, 0, W - 1, H - 1], fill=SOLID)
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
