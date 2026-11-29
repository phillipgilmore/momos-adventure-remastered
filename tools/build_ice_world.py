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
    the start      a snowy cliff, a first gentle slide, and a first gap to jump while sliding
    the bowl       a half-pipe with Mr. Catcher in the bottom of it, and a jump out over the water
    the glacier    two ways through. Over the top: a ramp, then long lanes of ice past Mr. Catchers asleep on
                   their perches, who wake at the sound of hooves. Underneath: a tunnel hung with icicles that
                   drop in turn
    the ski jump   a long slope to a lip and a wide gap. Under the lip is a ledge, and behind it a warm grotto
                   with a hole in its floor: the secret way down to the Lava Cave
    the hops       a short landing, then more ice islands over the water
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

W, H = 11900, 675
WATER = 646
ICE_DEEP = 20

EMPTY, SNOW, ICE, PIT, BLUE = (255, 255, 255), (0, 0, 0), (0, 220, 255), (255, 0, 0), (0, 0, 255)

# ---------------------------------------------------------------- the shape of the level

LAND = [
    [(24, 220), (330, 220), (830, 340), (1400, 340), (1650, 420)],
    [(1850, 440), (2500, 440), (2800, 590), (2950, 590), (3175, 460)],
    [(3300, 470), (3500, 470), (3500, 600), (6240, 600), (6240, 485), (6440, 485), (6440, 370), (6640, 370),
     (6640, 250), (6760, 250), (7260, 470), (7340, 455)],
    [(7340, 590), (7470, 590)],
    # short landing after the ski jump (the open "far bank" is no longer the end)
    [(7900, 520), (8220, 520)],
    # ice island hop
    [(8480, 485), (8820, 485)],
    # shelf before the frozen waterfall
    [(9100, 530), (9420, 530)],
    # secret hideout floor (rocket inside)
    [(10580, 500), (11760, 500)],
]
WALLS = [(0, 0, 24, H), (W - 24, 0, W, H)]

GLACIER_ROOF = 420
TUNNEL = (4180, 5840, GLACIER_ROOF, 600)
GLACIER = [
    [(4180, 120), (4300, 120), (4540, 230), (4940, 240)],
    [(5020, 285), (5420, 295)],
    [(5500, 340), (5840, 350)],
]
STEPS = [(3590, 350, 3790, 386), (3880, 235, 4080, 271)]
PERCHES = [(4830, 130, 4910, 160), (5310, 185, 5390, 215), (5720, 240, 5800, 270)]

GROTTO = (7030, 520, 7340, 590)
HOLE = (7050, 7110)
HOLE_EXIT = 612

# Frozen waterfall: rising ledges climbing up and right (clear air above each).
FALL = [
    (9440, 480, 9600, 510),
    (9660, 410, 9820, 440),
    (9880, 340, 10040, 370),
    (10100, 270, 10220, 300),
]
# Thin crest after the climb, then steps down into the hideout.
# Gap after the last FALL ledge so Momo's body does not intersect the crest.
RIDGE = (10280, 220, 10440, 250)
# Steps down from the ridge into the hideout (walk-off drops).
HIDE_STEPS = [
    (10360, 310, 10480, 340),
    (10420, 400, 10540, 430),
    (10480, 480, 10620, 510),
]
# Roof of the secret cave (hides the rocket from outside).
HIDE_ROOF = (10580, 80, 11760, 150)
# Ice wall sealing the cave roof from the left so it is not a walkway over the hideout.
HIDE_WALL = (10560, 0, 10580, 160)

BARE_ICE = [
    (330, 200, 1150, 360), (1400, 320, 1650, 440),
    (1850, 420, 2250, 460), (2500, 420, 3175, 610),
    (4300, 100, 4940, 260), (5020, 270, 5420, 310), (5500, 325, 5840, 365),
    (4330, 590, 4450, 610), (4660, 590, 4780, 610), (5100, 590, 5220, 610), (5550, 590, 5790, 610),
    (6760, 230, 7340, 490),
    (7900, 500, 8220, 540),
    (8480, 460, 8820, 510),
    (9100, 510, 9420, 560),
    (9440, 180, 10260, 520),  # waterfall ledge tops
    (10240, 200, 10400, 260),  # ridge
    (10360, 290, 10620, 520),  # hideout steps
    (10580, 480, 11200, 540),  # hideout approach; pad stays snowier near the rocket
]

ICICLES = [[4354, 4390, 4426], [4684, 4720, 4756], [5124, 5160, 5196], [5574, 5610, 5646, 5694, 5730, 5766]]

ROCKET_X = 11240
PAD = (11040, 11640)
SIGNS = {"hush": 4240, "ski": 6700, "moon": 8050, "climb": 9200}  # "moon" on the short bank is a tease


# ---------------------------------------------------------------- the collision map

def build_cells():
    image = Image.new("RGB", (W, H), EMPTY)
    draw = ImageDraw.Draw(image)
    for top in LAND:
        draw.polygon(top + [(top[-1][0], H), (top[0][0], H)], fill=SNOW)
    for top in GLACIER:
        draw.polygon(top + [(top[-1][0], GLACIER_ROOF), (top[0][0], GLACIER_ROOF)], fill=SNOW)
    for x0, y0, x1, y1 in WALLS + STEPS + FALL + HIDE_STEPS + [RIDGE, HIDE_ROOF, HIDE_WALL]:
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
