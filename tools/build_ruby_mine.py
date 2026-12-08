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

W, H = 12500, 855
EMPTY, SOLID, PIT, EXIT, BLUE = (255, 255, 255), (0, 0, 0), (255, 0, 0), (0, 255, 0), (0, 0, 255)

FLOOR = 600
DECK_TOP, DECK_BOT = 270, 300
SERVICE_BOTTOM = 775
START = (0, 0, 24, H)
LEDGE = (24, 420, 220, 454)
LAVA = 640

# ---------------------------------------------------------------- stage geometry

# Working mine (stage 1): floor open; short scaffold by the first lift only.
PITS = [
    (1060, 1168), (1880, 1996), (3710, 4210), (4590, 5390),
]
DECKS = [
    (5660, DECK_TOP, 5960, DECK_BOT),   # landing by first lift
    (8500, DECK_TOP, 8880, DECK_BOT),   # landing by second lift → chamber approach
]
# Restricted header. Floor level is open so she can walk into the shaft.
# The header hangs low enough that a jump cannot clear it onto the gallery.
SEAL = (6140, 0, 6290, 470)
SHAFT = (6290, DECK_TOP, 6390, SERVICE_BOTTOM)  # clear through the deck so the lift can reach it
SHAFT_CAP = (6290, 0, 6390, 220)
SHAFT_WALL = (6390, 300, 6460, SERVICE_BOTTOM)  # lift opens onto the catwalk, with the gallery floor sealed from this side
# Gallery catwalk above the relics. Meets the down-lift just before x=8340.
CATWALK = (6390, DECK_TOP, 8310, DECK_BOT)
# The dig breaks into the old site. A terrace, then two ruby stairs.
# Down is the Earth gate. Up is the Sun gate, which Corp tried to lock down.
# Each tread overlaps the next and shares an edge, so the stair reads as carved ruby.
FORK_STEPS = [
    (8780, 300, 9240, 356),
    (9140, 356, 9560, 412),
]
FORK = (9460, 412, 9740, 470)
EARTH_STEPS = [
    (9640, 470, 10020, 528),
    (9920, 528, 10300, 586),
    (10200, 558, 11700, 600),
]
SUN_STEPS = [
    (9980, 340, 10300, 412),
    (10220, 280, 10540, 340),
    (10460, 220, 10780, 280),
    (10700, 176, 11160, 220),
]
RUBY_STAIRS = FORK_STEPS + [FORK] + EARTH_STEPS + SUN_STEPS
# Earth gate is a real exit on the low stair. Sun gate is the high, guarded one.
EARTH_DOOR = (11220, 400, 11500, 558)
SUN_DOOR = (10940, 30, 11140, 176)
# Kept so older paint calls have a box. Not a solid wall.
EARTH_GATE = EARTH_DOOR
DAIS = SUN_STEPS[-1]
ORE_LIFTS = [
    {"x": 5980, "w": 110, "low": 560, "high": 270, "period": 400, "hold": 65},
    {"x": 8340, "w": 110, "low": 560, "high": 270, "period": 460, "hold": 75},
]
# Service elevator, flush with the mine floor. It waits there until she steps on.
SERVICE_LIFT = {"x": 6296, "w": 88, "low": SERVICE_BOTTOM, "high": 270, "period": 460, "hold": 90, "summon": True}
LIFTS = ORE_LIFTS + [SERVICE_LIFT]
RAILS = []
for L in ORE_LIFTS:
    RAILS.append((L["x"] - 16, DECK_TOP, L["x"] - 4, 470))
    RAILS.append((L["x"] + L["w"] + 4, DECK_TOP, L["x"] + L["w"] + 16, 470))


def _ruby(x, y, w=78, h=34):
    return [x, y, x + w, y + h]


# The works have falling rubies. Only the sun-stair stepping stone remains past the gallery.
RUBIES = [
    # stage 1: off the ledge and across the works
    _ruby(280, 360), _ruby(420, 300), _ruby(580, 240), _ruby(760, 300), _ruby(940, 220),
    _ruby(1120, 280), _ruby(1300, 200), _ruby(1480, 260),
    _ruby(1700, 210), _ruby(1920, 170), _ruby(2140, 230), _ruby(2320, 280),
    # the jump from the terrace onto the sun stair
    _ruby(9800, 322),
]
HOLD = 38
GONE = 200
SIGNS = {
    "mine": 160,
    "careful": 900,
    "lift": 5840,
    "seal": 5980,
    "archive": 7160,
    "relic": 7820,
    "chamber": 9420,
    "earth": 10900,
    "sun": 10300,
}

# Floor workers, archive hunters, chamber elite.
GUARDS = [
    [600, 540], [1400, 540], [2100, 540],
    [7600, 230], [8100, 230],
]
# Warden paces the sun shelf. Sentry waits on the earth stair.
WARDENS = [[10720, 136, 10700, 10820]]
SENTRIES = [[10760, 518]]

# Earth gate (green) on the low stair. Sun gate (blue) on the high shelf.
# The old full-height mouth is a wall now, so the stairs are the only ways out.
EARTH_EXIT = EARTH_DOOR
END_WALL = (11900, 0, W, H)
CHECKPOINTS = [
    [2348, 2305, 559], [3610, 3520, 560], [4230, 4212, 560], [4450, 4420, 560], [5440, 5415, 560],
    [5800, 5720, 230],
    [6900, 6780, 230],
    [9540, 9480, 316],
    [11000, 10900, 518, [390, 558]],
    [10820, 10720, 136, [0, 220]],
]


def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, FLOOR, W - 1, H - 1], fill=SOLID)
    for x0, x1 in PITS:
        draw.rectangle([x0, FLOOR, x1 - 1, H - 1], fill=EMPTY)
        draw.rectangle([x0, LAVA, x1 - 1, H - 1], fill=PIT)
    boxes = [START, LEDGE, SEAL, SHAFT_CAP, SHAFT_WALL, CATWALK]
    boxes += DECKS + RAILS + RUBY_STAIRS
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
        hold = 18 if i == len(RUBIES) - 1 else HOLD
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
