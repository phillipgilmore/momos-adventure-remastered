"""Ice World, rebuilt as a slip-and-slide level.

The shape of the level is set out below, and everything else is made from it:

    maps/ice_block.png                  the collision map
    art/sprites/rocket.png              the rocket at the end, with its hatch open and shut
    art/sprites/mrcatcher_asleep.1.png  Mr. Catcher sitting down for a nap

The level's painting (art/ice.png) comes from tools/paint_worlds.py, which reads the map and the shapes here.
The numbers under `ice` in js/levels.js go with the ones here.

Besides the usual black (solid), red (pit) and blue (secret way out), this map has a fifth colour: pale blue
is bare ice. It is solid, and anything standing on it slides. Black ground here is snow, which has grip.

From left to right:
    the start      a cornice, three snow-sculpture runs and two practice stops
    the glacier    two ways through. Over the top: a ramp, then long lanes of ice past Mr. Catchers asleep on
                   their perches, who wake at the sound of hooves. Underneath: a tunnel hung with icicles that
                   drop in turn
    the ski jump   a long slope to a lip and a wide gap. Under the lip is a ledge, and behind it a warm grotto
                   with a hole in its floor: the secret way down to the Lava Cave
    the loop       a banked loop and a springboard across the gorge
    the waterfall  a frozen fall to climb, notch by notch
    the hideout    a secret ice cave: the rocket to the Moon waits inside

    python tools/build_ice_world.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REMASTER = os.path.dirname(HERE)
MAP = os.path.join(REMASTER, "maps", "ice_block.png")

W, H = 15900, 675
WATER = 646
ICE_DEEP = 20

EMPTY, SNOW, ICE, PIT, BLUE = (255, 255, 255), (0, 0, 0), (0, 220, 255), (255, 0, 0), (0, 0, 255)

# ---------------------------------------------------------------- the shape of the level

LAND = [
    [(244, 236), (462, 220), (795, 220), (1300, 374), (1610, 319), (2040, 463), (2240, 423)],
    [(2960, 484), (3610, 484), (3820, 411), (4160, 510), (4430, 397), (4750, 529), (4930, 488)],
    [(5540, 525), (6140, 525), (6320, 490), (6660, 575), (6800, 525)],
    [(7300, 470), (7500, 470), (7500, 600), (10240, 600), (10240, 485), (10440, 485), (10440, 370), (10640, 370),
     (10640, 250), (10760, 250), (11260, 470), (11340, 455)],
    [(11340, 590), (11470, 590)],
    [(11900, 520), (12140, 543), (12400, 543), (12640, 440)],
    [(13500, 530), (14150, 530)],
    # The last 1620 columns are a compact atlas of the launch bay.
    # IceWorld places them 2100px above the world, beyond the falls.
    [(14400, 500), (15760, 500)],
]
WALLS = [(0, 0, 24, H), (W - 24, 0, W, H)]

GLACIER_ROOF = 420
TUNNEL = (8180, 9840, GLACIER_ROOF, 600)
GLACIER = [
    [(8180, 120), (8300, 120), (8540, 230), (8940, 240)],
    [(9020, 285), (9420, 295)],
    [(9500, 340), (9840, 350)],
]
STEPS = [(7590, 350, 7790, 386), (7880, 235, 8080, 271)]
PERCHES = [(8830, 130, 8910, 160), (9310, 185, 9390, 215), (9720, 240, 9800, 270)]

GROTTO = (11030, 520, 11340, 590)
HOLE = (11050, 11110)
HOLE_EXIT = 612

# The switchbacks up the waterfall are one-way shelves in js/ice-run.js.
RIDGE = (14280, 220, 14440, 250)
HIDE_ROOF = (14580, 80, 15760, 150)
HIDE_WALL = (14560, 0, 14580, 160)

BARE_ICE = [
    (795, 160, 2241, 500), (3610, 350, 4931, 560), (6140, 420, 6801, 605),
    (8300, 100, 8940, 260), (9020, 270, 9420, 310), (9500, 325, 9840, 365),
    (8330, 590, 8450, 610), (8660, 590, 8780, 610), (9100, 590, 9220, 610), (9550, 590, 9790, 610),
    (10760, 230, 11340, 490),
    (11900, 405, 12641, 602),
    (14400, 480, 15200, 540),
]
# ---------------------------------------------------------------- the collision map

def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    for top in LAND:
        draw.polygon(top + [(top[-1][0], H), (top[0][0], H)], fill=SNOW)
    for top in GLACIER:
        draw.polygon(top + [(top[-1][0], GLACIER_ROOF), (top[0][0], GLACIER_ROOF)], fill=SNOW)
    # Undercut the starting cornice, leaving open water on the left.
    draw.polygon([(244,236),(273,302),(266,351),(303,440),(284,522),(324,H),(0,H),(0,236)],fill=EMPTY)
    for x0, y0, x1, y1 in WALLS + STEPS + [RIDGE, HIDE_ROOF, HIDE_WALL]:
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=SNOW)
    x0, y0, x1, y1 = GROTTO
    draw.rectangle([x0, y0, x1, y1 - 1], fill=EMPTY)
    draw.rectangle([HOLE[0], y1, HOLE[1] - 1, H - 1], fill=EMPTY)
    cells = np.asarray(image).copy()

    solid = (cells == SNOW).all(axis=2)
    above = np.roll(solid, 1, axis=0)
    above[0] = False
    surface = solid & ~above
    for x0, y0, x1, y1 in BARE_ICE:
        for x in range(x0, x1):
            for y in np.flatnonzero(surface[y0:y1, x]) + y0:
                run = solid[y:y + ICE_DEEP, x]
                deep = ICE_DEEP if run.all() else int(np.argmin(run))
                cells[y:y + deep, x] = ICE
    for x0, y0, x1, y1 in PERCHES:
        cells[y0:y1, x0:x1] = SNOW

    empty = (cells == EMPTY).all(axis=2)
    empty[:WATER] = False
    cells[empty] = PIT
    cells[HOLE_EXIT:, HOLE[0]:HOLE[1]] = BLUE
    return cells


def build_map():
    os.makedirs(os.path.dirname(MAP), exist_ok=True)
    Image.fromarray(build_cells()).save(MAP)
    print("wrote", MAP)


# ---------------------------------------------------------------- the rocket

INK = "#33334A"
ROCKET_SIZE = (180, 380)
HULL = ("M180 18 C236 70 284 190 284 340 C284 480 272 610 258 690 L102 690 "
        "C88 610 76 480 76 340 C76 190 124 70 180 18 Z")
HATCH = "M135 690 L135 602 Q135 560 180 560 Q225 560 225 602 L225 690 Z"
ROCKET_DEFS = """
  <linearGradient id="hull" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#BFCBE2"/><stop offset="0.34" stop-color="#FFFFFF"/><stop offset="1" stop-color="#A9B6D2"/>
  </linearGradient>
  <linearGradient id="red" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#B8212C"/><stop offset="0.38" stop-color="#FF6A58"/><stop offset="1" stop-color="#A51B26"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#4B5068"/><stop offset="0.4" stop-color="#8A91AB"/><stop offset="1" stop-color="#3E4259"/>
  </linearGradient>
  <radialGradient id="glass" cx="0.38" cy="0.32" r="0.8">
    <stop offset="0" stop-color="#F2FBFF"/><stop offset="1" stop-color="#7DC3F2"/>
  </radialGradient>
  <radialGradient id="inside" cx="0.5" cy="0.6" r="0.7">
    <stop offset="0" stop-color="#FFF3B8"/><stop offset="1" stop-color="#F2A93A"/>
  </radialGradient>
  <clipPath id="hullClip"><path d="%s"/></clipPath>""" % HULL


def zebra_stripe(y, side):
    edge, tip = (60, 222) if side < 0 else (300, 138)
    return '<path d="M%d %d Q180 %d %d %d Q180 %d %d %d Z" fill="#23233A"/>' % (
        edge, y - 18, y - 8, tip, y + 3, y + 10, edge, y + 18)


def rocket_svg(hatch_open):
    stripes = "".join(zebra_stripe(y, -1) for y in (196, 400, 500)) + \
        "".join(zebra_stripe(y, 1) for y in (232, 450, 548))
    fin = "M94 512 C44 556 18 656 14 754 L72 754 C76 702 94 664 114 644 Z"
    if hatch_open:
        hatch = """
<path d="%(hatch)s" fill="url(#inside)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="M225 572 L266 590 L266 704 L225 690 Z" fill="#D8DFEE" stroke="%(ink)s" stroke-width="7" stroke-linejoin="round"/>
<path d="M148 692 L142 756 M212 692 L218 756" stroke="%(ink)s" stroke-width="12" stroke-linecap="round"/>
<path d="M148 692 L142 756 M212 692 L218 756" stroke="#C3CBDD" stroke-width="5" stroke-linecap="round"/>
<path d="M146 708 L214 708 M144 728 L216 728 M142 748 L218 748" stroke="%(ink)s" stroke-width="11" stroke-linecap="round"/>
<path d="M146 708 L214 708 M144 728 L216 728 M142 748 L218 748" stroke="#C3CBDD" stroke-width="4" stroke-linecap="round"/>"""
    else:
        hatch = """
<path d="%(hatch)s" fill="#D8DFEE" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="M149 684 L149 604 Q149 574 180 574 Q211 574 211 604 L211 684" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
<circle cx="205" cy="634" r="8" fill="#FFC83A" stroke="%(ink)s" stroke-width="5"/>"""
    return ("""
<path d="M122 684 L238 684 L262 744 L98 744 Z" fill="url(#steel)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="%(fin)s" fill="url(#red)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<g transform="translate(360 0) scale(-1 1)"><path d="%(fin)s" fill="url(#red)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/></g>
<path d="%(hull)s" fill="url(#hull)"/>
<g clip-path="url(#hullClip)">
  %(stripes)s
  <rect x="0" y="0" width="360" height="150" fill="url(#red)"/>
  <path d="M60 150 Q180 172 300 150" fill="none" stroke="%(ink)s" stroke-width="7"/>
  <path d="M60 664 Q180 684 300 664 L300 700 L60 700 Z" fill="url(#red)" stroke="%(ink)s" stroke-width="7"/>
  <path d="M116 80 Q96 190 100 330 Q102 480 116 640" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" opacity="0.45"/>
</g>
<path d="%(hull)s" fill="none" stroke="%(ink)s" stroke-width="9" stroke-linejoin="round"/>
<circle cx="180" cy="300" r="58" fill="#FFC83A" stroke="%(ink)s" stroke-width="8"/>
<circle cx="180" cy="300" r="42" fill="url(#glass)" stroke="%(ink)s" stroke-width="7"/>
<path d="M152 286 Q158 268 176 264" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.9"/>
""" + hatch) % dict(hull=HULL, hatch=HATCH, fin=fin, stripes=stripes, ink=INK)


def build_rocket():
    import make_sprites
    sheet = Image.new("RGBA", (720, 760), (0, 0, 0, 0))
    for i, hatch_open in enumerate((True, False)):
        name = "rocket_open" if hatch_open else "rocket_shut"
        sheet.paste(make_sprites.write_svg(name, rocket_svg(hatch_open), 360, 760, ROCKET_DEFS), (i * 360, 0))
    path = os.path.join(make_sprites.OUT, "rocket.png")
    sheet.save(path)
    print("wrote", path)


def build_sleeper():
    import make_sprites
    svg = make_sprites.catcher_svg(back_leg=-76, front_leg=-84, elbow=(318, 300), hand=(352, 250), net_angle=-104)
    head = svg.index("<!-- shirt -->")
    svg = (svg[:head] + '<g transform="rotate(9 216 200)">' + svg[head:]).replace("<!-- net -->", "</g>\n<!-- net -->")
    start = svg.index("</defs>") + len("</defs>")
    svg = svg[:start] + '\n<g transform="translate(0 168)">' + svg[start:].replace("</svg>", "</g>\n</svg>")
    svg_path = os.path.join(make_sprites.SRC, "mrcatcher_asleep.svg")
    with open(svg_path, "w", encoding="utf-8") as handle:
        handle.write(svg)
    shot = make_sprites.render_svg(svg_path)
    if shot.getextrema()[3][0] != 0:
        raise SystemExit("Edge did not give a transparent background for " + svg_path)
    path = os.path.join(make_sprites.OUT, "mrcatcher_asleep.1.png")
    make_sprites.shrink(shot, (200, 200)).save(path)
    print("wrote", path)


if __name__ == "__main__":
    build_map()
    # Rocket / sleeper sprites are unchanged; only rebuild the map unless asked.
    if os.environ.get("ICE_SPRITES") == "1":
        build_rocket()
        build_sleeper()
