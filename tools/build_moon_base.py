"""Moon Base, rebuilt: a short walk over the Moon, then into the secret base and through it.

The shape of the level is set out below, and everything else is made from it:

    maps/moon_block.png     the collision map

The level's painting (art/moon.png) comes from tools/paint_worlds.py, which reads the map and the
shapes here. The numbers under `moon` in js/levels.js go with the ones here:
`python tools/build_moon_base.py --list` prints them in the form levels.js wants.

From left to right:
    the landing     the rocket from Ice World, moon dust, a lava spout and a crack to hop in low gravity,
                    and the first Mr. Catcher on his beat with a torch
    the perimeter   two searchlights sweeping the dust. Whatever moves in the light is seen
    the gate        two Mr. Catchers on guard at a shut door. The way in is over their heads: up the
                    floating rocks, across the roof, and down a vent
    the lobby       where the vent comes out, with one guard on his beat — first clue this is a private
                    mining operation, not a friendly outpost
    the lab         the first lift beam: a field where things fall up. It is the only way over the wall
    the corridor    two guards under a low roof of ducts. The beams make the roof a path, but not all of it
    the ore hall    a conveyor of rubies running the wrong way, through three laser gates
    the core        the machine that makes the fields. Here gravity turns over every few seconds. Each wall
                    can only be passed one way up, and past each there is a live rail on the roof or the
                    floor she would be carried onto: she has to stop short of it and wait for the turn
    the vault       crates of rubies, two guards, and the ore lift that brings the rubies up from the mine.
                    Along the roof to its lever, and down the shaft to the Ruby Cave

    python tools/build_moon_base.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REMASTER = os.path.dirname(HERE)
MAP = os.path.join(REMASTER, "maps", "moon_block.png")

W, H = 8400, 675
EMPTY, SOLID, PIT, EXIT = (255, 255, 255), (0, 0, 0), (255, 0, 0), (0, 255, 0)

# ---------------------------------------------------------------- outside (kept short: the story is inside)

# The Moon's surface, in the pieces between the pits. Each is the line of its top; solid from there down.
GROUND = [
    [(24, 590), (220, 590), (340, 598), (440, 594)],
    [(500, 594), (600, 586), (700, 590)],
    [(820, 590), (1050, 598), (1400, 588), (1750, 596), (2100, 594), (2220, 600)],
]
PITS = [(440, 500), (700, 820)]       # the lava spout and the crack
LAVA = 598
START_WALL = (0, 0, 24, H)
ROCKET_X = 140

# Rocks that float: left, top, right, bottom. One over the first guard, then two up to the annex roof.
ROCKS = [(1080, 430, 1180, 466), (1660, 450, 1760, 486), (1850, 340, 1950, 376)]

LIGHTS = [
    {"x": 1280, "y": 150, "sweep": [[1120, 592], [1440, 592]], "wide": 75, "period": 400, "offset": 0},
    {"x": 1580, "y": 150, "sweep": [[1440, 592], [1760, 592]], "wide": 75, "period": 400, "offset": 200},
]
SIGNS = {"private": 280, "lights": 900, "corp": 2040}

# ---------------------------------------------------------------- the base

FLOOR = 600
ROOF = (120, 150)                     # main building: roof top, ceiling under it
ANNEX = (2200, 2700)                  # low building out front
ANNEX_ROOF = (300, 330)
VENT = (2490, 2610)                   # hole in the annex roof: too wide to walk across in this gravity
DOOR = 470
SHAFT = (8150, 8270)                  # mine shaft in the vault floor
SHAFT_EXIT = 645
DUCT = 330

WALLS = {
    "annex front": (2200, ANNEX_ROOF[0], 2220, FLOOR),
    "tower": (2700, 0, 2760, DOOR),                     # too tall to reach the main roof from the annex
    "main roof": (2760, ROOF[0], W, ROOF[1]),
    "lab wall": (3300, 300, 3360, FLOOR),               # too tall to jump: over it on the ceiling
    "lab end": (3700, ROOF[1], 3760, DOOR),
    "ducts": (3760, ROOF[1], 4960, DUCT),
    "corridor hanging wall": (4200, DUCT, 4260, DOOR),  # under it on the floor
    "corridor end": (4900, 420, 4960, FLOOR),           # over it on the ceiling
    "ore machine": (5150, ROOF[1], 5850, DOOR),         # conveyor tunnel under it
    "ore hall end": (6100, ROOF[1], 6160, DOOR),
    "core wall 1": (6350, 330, 6410, FLOOR),
    "core wall 2": (6650, ROOF[1], 6710, 420),
    "core wall 3": (6950, 330, 7010, FLOOR),
    "core end": (7200, ROOF[1], 7260, DOOR),
    "end wall": (SHAFT[1], ROOF[1], W, H),
    "far edge": (W - 24, 0, W, H),
}
ROOMS = {       # inside of each room for the painter: left, ceiling, right
    "lobby": (2220, ANNEX_ROOF[1], 2700), "lab": (2760, ROOF[1], 3700), "corridor": (3760, DUCT, 4900),
    "ore hall": (4960, ROOF[1], 6100), "core": (6160, ROOF[1], 7200), "vault": (7260, ROOF[1], SHAFT[1]),
}

BEAM = -4
FIELDS = [
    {"box": [3100, 150, 3260, 600], "pull": BEAM},                      # lab: up ...
    {"box": [3260, 150, 3520, 240], "pull": BEAM},                      # ... and along the ceiling over the wall
    {"box": [3775, 330, 3855, 600], "pull": BEAM},                      # corridor, first half
    {"box": [3855, 330, 4105, 410], "pull": BEAM},
    {"box": [4275, 330, 4355, 600], "pull": BEAM},                      # second half, out over its end wall
    {"box": [4355, 330, 4960, 410], "pull": BEAM},
    {"box": [6190, 150, 7190, 600], "pull": BEAM, "every": [180, 180, 180], "other": 4, "carries": "ore"},
    # Alternating full-height gravity lanes in the vault. The last lane lifts to the lever.
    {"box": [7290, 150, 7410, 600], "pull": BEAM},
    {"box": [7430, 150, 7545, 600], "pull": 4},
    {"box": [7565, 150, 7685, 600], "pull": BEAM},
    {"box": [7705, 150, 7820, 600], "pull": 4},
    {"box": [7840, 150, 7940, 600], "pull": BEAM},
    {"box": [7960, 150, 8030, 600], "pull": 4},
    {"box": [8030, 150, 8150, 600], "pull": BEAM},
    {"box": [SHAFT[0], 150, SHAFT[1], H], "pull": BEAM, "name": "lift", "carries": "rubies"},
]
LEVER = {"box": [8060, 150, 8100, 215], "off": "lift"}

LASERS = [
    [5300, 470, 5300, 600, 220, 120, 0], [5500, 470, 5500, 600, 220, 120, 73], [5700, 470, 5700, 600, 220, 120, 146],
    [6500, 160, 6640, 160, 0, 0, 0], [6770, 590, 6890, 590, 0, 0, 0],   # core live rails: roof, then floor
    [7550, 150, 7550, 280, 200, 110, 0], [7800, 150, 7800, 280, 200, 110, 100],
]
BELT = [5150, 5850, FLOOR, -2]

GUARDS = [
    [980, 540, 980, 1200, 0],
    [2060, 540, 2060, 2060, 0, -1], [2130, 540, 2130, 2130, 0, -1],
    [2260, 550, 2260, 2440, 0],
    [3880, 550, 3880, 4140, 0], [4430, 550, 4430, 4690, 0.5],
    [7500, 550, 7500, 7740, 0], [7800, 550, 7800, 8040, 0.5],
]
CHECKPOINTS = [[2350, 2350, 255], [2800, 2800, 555], [3670, 3580, 555], [5000, 4990, 555], [6000, 6000, 555],
               [7210, 7205, 555]]


# ---------------------------------------------------------------- the collision map

def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    for top in GROUND:
        draw.polygon(top + [(top[-1][0], H), (top[0][0], H)], fill=SOLID)
    for x0, x1 in PITS:
        draw.rectangle([x0, LAVA, x1 - 1, H - 1], fill=PIT)
    for x0, y0, x1, y1 in [START_WALL] + ROCKS + list(WALLS.values()):
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SOLID)
    draw.rectangle([ANNEX[0], ANNEX_ROOF[0], ANNEX[1] - 1, ANNEX_ROOF[1] - 1], fill=SOLID)
    draw.rectangle([VENT[0], ANNEX_ROOF[0], VENT[1] - 1, ANNEX_ROOF[1] - 1], fill=EMPTY)
    draw.rectangle([ANNEX[0], FLOOR, W - 1, H - 1], fill=SOLID)
    draw.rectangle([SHAFT[0], FLOOR, SHAFT[1] - 1, H - 1], fill=EMPTY)
    draw.rectangle([SHAFT[0], SHAFT_EXIT, SHAFT[1] - 1, H - 1], fill=EXIT)
    return np.asarray(image).copy()


def build_map():
    os.makedirs(os.path.dirname(MAP), exist_ok=True)
    Image.fromarray(build_cells()).save(MAP)
    print("wrote", MAP)


def listing():
    """The numbers js/levels.js needs, as it would write them."""
    return {"fields": FIELDS, "lever": LEVER, "lasers": LASERS, "belt": BELT, "guards": GUARDS, "lights": LIGHTS,
            "checkpoints": CHECKPOINTS, "size": [W, H], "core": {"x": 6530, "y": 250, "r": 46, "field": 6},
            "signs": SIGNS, "rooms": {k: list(v) for k, v in ROOMS.items()}, "rocket": ROCKET_X}


if __name__ == "__main__":
    if "--list" in sys.argv:
        print(json.dumps(listing(), indent=1))
    else:
        build_map()
