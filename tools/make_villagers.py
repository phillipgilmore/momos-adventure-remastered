"""Draws the zebras of Zebraville for Momo's Home: the villagers stampeding to the Leaf Day meeting.

They are put together from Momo's own parts (tools/make_momo.py), so they are plainly her kind, and then
each is made somebody: little ones with big heads, long-legged grown-ups, cream-coated elders, and whatever
they have put on for the holiday. Each villager gets six pictures of a run, facing each way:

    art/sprites/villagers/<name>_r.1.png ... <name>_r.6.png     and <name>_l.1.png ... for facing left

Like Momo, a villager is drawn bigger than its collision box, so hats, ears, tails, and balloons poke out
of it. With the box 136 units wide, as Momo's is, every picture has 44 units of room on each side of the
box, 60 above it, and 12 below. The game (js/game.js, "villagers") counts on those numbers.

Two more are made here. Momo's mum, who leads the village, stands on the balcony of the hall at the end of the
street: her pictures go to art/sprites/mum/mum.1.png ... mum.60.png. The first 48 are her waiting on the balcony
for Leaf Day; the last 12 are the reunion, when she spots Momo coming home. And the big zebra balloon of the
parade goes to art/sprites/src/home_float.png, for the level's painting (tools/paint_worlds.py).

    python tools/make_villagers.py              builds everything
    python tools/make_villagers.py uncle mum    builds the named ones
"""
import math
import os
import re
import sys

import numpy as np
from PIL import Image

from make_momo import DEFS, GROUND, HIP, INK, STRIPE, SW, body, dress, head, leg, mouth, outlined, tail, walker_poses, wedge
from make_sprites import OUT, SRC, write_svg

FOLDER = os.path.join(OUT, "villagers")
BOX = 136            # the width of the collision box, in units of the drawing
SIDE, TOP, BOTTOM = 44, 60, 12   # room around the box in every picture
MIDDLE = 96          # the box stands on the ground line (GROUND) with this at its middle
RES = 1.5            # pixels in the picture for each pixel the villager takes up in the level
EDGE = 2             # clear pixels kept around every picture
MOMO_SCALE = 120 / 136   # how big a unit of Momo is in this level. Villagers' outlines are made as heavy as hers.
LEAVES = ("#62D45A", "#35B24E", "#A8F070", "#1F9A46")
GREY = "#D9D5E6"     # an elder's hair

MORE_DEFS = """
  <filter id="cream" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values="1 0 0 0 0  0 0.955 0 0 0  0 0 0.84 0 0  0 0 0 1 0"/>
  </filter>
  <filter id="gold" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values="1 0 0 0 0  0 0.9 0 0 0  0 0 0.6 0 0  0 0 0 1 0"/>
  </filter>
  <linearGradient id="punk" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#FF5FC8"/><stop offset="1" stop-color="#8A4CF0"/>
  </linearGradient>
  <linearGradient id="balloonCoat" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.55" stop-color="#FFFFFF"/><stop offset="1" stop-color="#CFD6F2"/>
  </linearGradient>"""


# ---------------------------------------------------------------- drawing helpers

def ink(width):
    return 'stroke="%s" stroke-width="%g" stroke-linejoin="round" stroke-linecap="round"' % (INK, width)


def pen(weight):
    """Momo's outlined shapes, with the line as heavy as this villager's."""
    return lambda shape, fill, width=SW: outlined(shape, fill, width * weight)


def reweigh(svg, by):
    """Makes every outline in a drawing of Momo's parts `by` times as heavy."""
    def swap(match):
        width = float(match.group(1))
        if width == 11:          # the tail is a white line inside an ink one
            width = 6.6 + 4.4 * by
        elif width <= 5:         # anything wider is a shape, not an outline
            width *= by
        return 'stroke="%s" stroke-width="%g"' % (INK, width)
    return re.sub(r'stroke="%s" stroke-width="([\d.]+)"' % INK, swap, svg)


def leaf(o, x, y, turn, length, fill):
    """A leaf growing from (x, y). It points up, turned clockwise by `turn` degrees."""
    half = length * 0.42
    return ('<g transform="translate(%g %g) rotate(%g)">' % (x, y, turn) +
            o("M0 0 Q%g %g 0 %g Q%g %g 0 0 Z" % (half, -length * 0.5, -length, -half, -length * 0.5), fill, 2.6) +
            '<path d="M0 -2 V%g" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1.6" stroke-linecap="round"/></g>'
            % (-length * 0.78))


def star(x, y, r, fill):
    points = " ".join("%g,%g" % (x + math.sin(k * math.pi / 5) * r * (1 if k % 2 == 0 else 0.45),
                                 y - math.cos(k * math.pi / 5) * r * (1 if k % 2 == 0 else 0.45)) for k in range(10))
    return '<polygon points="%s" fill="%s"/>' % (points, fill)


def flower(x, y, weight, petal="#FF8FC0", r=5.0):
    petals = "".join('<circle cx="%g" cy="%g" r="%g" fill="%s" %s/>' % (
        x + r * 1.15 * math.sin(k * math.tau / 5), y - r * 1.15 * math.cos(k * math.tau / 5), r, petal, ink(2 * weight))
        for k in range(5))
    return petals + '<circle cx="%g" cy="%g" r="%g" fill="#FFE14A"/>' % (x, y, r * 0.8)


# ---------------------------------------------------------------- what they wear
# Hats and faces are drawn around the middle of the head, which is 80 wide and reaches from 37 above its middle
# to 30 below. Everything else is drawn where Momo's body is: see BODY in make_momo.py.

def cone_hat(o, weight, fill, band, height=48, half=17, lean=9):
    """A party hat with gold stars and a pompom."""
    stars = "".join(star(fx * half, -fy * height, r, "#FFE14A")
                    for fx, fy, r in ((-0.42, 0.2, 4.4), (0.4, 0.31, 3.8), (-0.08, 0.5, 3.6), (0.12, 0.73, 2.6)))
    return ('<g transform="translate(3 -31) rotate(%g)">' % lean +
            o("M%g 0 L0 %g L%g 0 Q0 7 %g 0 Z" % (-half, -height, half, -half), fill) + stars +
            o("M%g -3 Q0 4 %g -3 L%g 4 Q0 11 %g 4 Z" % (-half - 1, half + 1, half + 2, -half - 2), band, 3.4) +
            '<circle cx="0" cy="%g" r="7" fill="%s" %s/></g>' % (-height, band, ink(3.4 * weight)))


def big_bow(o):
    loop = "M0 0 C-8 -17 -30 -20 -33 -6 C-35 8 -12 10 0 0 Z"
    fold = '<path d="M-7 -1 C-14 -8 -22 -8 -27 -4" fill="none" stroke="#D93A82" stroke-width="2.6" stroke-linecap="round"/>'
    dots = '<circle cx="-19" cy="-11" r="2.2" fill="#FFFFFF"/><circle cx="-25" cy="1" r="2.2" fill="#FFFFFF"/>'
    half = o(loop, "#FF5FA2") + fold + dots
    return ('<g transform="translate(-3 -36) rotate(-6)">%s<g transform="scale(-1 1)">%s</g>%s</g>' % (
        half, half, o("M-7 -1 C-7 -11 7 -11 7 -1 C7 9 -7 9 -7 -1 Z", "#FF8FC0")))


def lashes(weight):
    return '<path d="M-19 -15 l-6 -3 M-17 -19 l-4 -5 M23 -15 l6 -3 M21 -19 l4 -5" fill="none" %s/>' % ink(2.6 * weight)


def blower(o, out):
    """A party blower in the mouth. `out` runs from 0, curled up, to 1, blown out straight."""
    length, curl = 14 + 34 * out, 10 - 5 * out
    return ('<g transform="translate(12 25) rotate(-8)">'
            '<path d="M0 0 H%g" fill="none" stroke="%s" stroke-width="12" stroke-linecap="round"/>'
            '<path d="M0 0 H%g" fill="none" stroke="#FF6FB5" stroke-width="7.6" stroke-linecap="round"/>'
            '<path d="M3 0 H%g" fill="none" stroke="#FFE14A" stroke-width="7.6" stroke-dasharray="5 7"/>'
            % (length, INK, length, length) +
            '<circle cx="%g" cy="%g" r="%g" fill="#FF6FB5" stroke="%s" stroke-width="2.2"/>' % (
                length + curl * 0.5, -curl * 0.55, curl, INK) +
            '<circle cx="%g" cy="%g" r="%g" fill="none" stroke="#FFE14A" stroke-width="2.4"/>' % (
                length + curl * 0.5, -curl * 0.55, curl * 0.45) +
            o("M-4 -5 h8 v10 h-8 Z", "#4FD8FF", 2.6) + '</g>')


def beanie(o, uid, spin, weight):
    """A propeller cap. `spin` is how far round the propeller is, in degrees."""
    dome = "M-28 -23 C-29 -55 29 -55 28 -23 Z"
    gores = "".join('<rect x="%g" y="-60" width="15" height="40" fill="%s"/>' % (-29 + k * 14.5, color)
                    for k, color in enumerate(("#F2495E", "#FFD23C", "#3FA9F5", "#4CCB5E")))
    turn = math.radians(spin)
    blades = "".join('<ellipse cx="0" cy="-60" rx="%g" ry="4.4" fill="%s" %s/>' % (4 + 17 * abs(side(turn)), color, ink(2.6 * weight))
                     for side, color in ((math.cos, "#FF5A6E"), (math.sin, "#4FD8FF")))
    return ('<clipPath id="cap%s"><path d="%s"/></clipPath><g clip-path="url(#cap%s)">%s</g>' % (uid, dome, uid, gores) +
            o(dome, "none") + o("M-30 -26 Q0 -34 30 -26 L30 -20 Q0 -28 -30 -20 Z", "#FFFFFF", 3.4) +
            '<path d="M0 -47 V-58" fill="none" %s/>' % ink(3 * weight) + blades +
            '<circle cx="0" cy="-60" r="3.2" fill="#FFE14A" %s/>' % ink(2 * weight))


def ball_cap(o):
    return (o("M18 -28 Q46 -34 58 -20 Q40 -15 20 -18 Z", "#C92F4A") +
            o("M-29 -22 C-30 -54 30 -54 29 -22 Z", "#F2495E") +
            '<path d="M-13 -23.5 C-13 -42 13 -42 13 -23.5 Z" fill="#FFFFFF"/>' + leaf(o, 0, -25, 0, 13, LEAVES[1]) +
            '<circle cx="0" cy="-46.5" r="3.4" fill="#C92F4A"/>')


def leaf_crown(o):
    out = '<path d="M-36 -14 C-34 -44 34 -44 36 -14" fill="none" stroke="#1F8A3E" stroke-width="5" stroke-linecap="round"/>'
    for k in range(7):
        a = -72 + k * 24
        out += leaf(o, 37 * math.sin(math.radians(a)), -2 - 31 * math.cos(math.radians(a)), a, 19 if k % 2 == 0 else 15,
                    LEAVES[k % 4])
    return out


def garland(o):
    """Leaves strung round the neck."""
    out = '<path d="M98 103 Q121 130 147 107" fill="none" stroke="#1F8A3E" stroke-width="4" stroke-linecap="round"/>'
    for k, (x, y, turn) in enumerate(((104, 111, 205), (113, 118, 190), (123, 121, 180), (133, 119, 168), (141, 112, 152))):
        out += leaf(o, x, y, turn, 17, LEAVES[(k + 1) % 4])
    return out


def glasses():
    lens = '<circle cx="%g" cy="-9" r="11.5" fill="#FFFFFF" fill-opacity="0.35" stroke="#C98A1A" stroke-width="2.8"/>'
    return (lens % -11 + lens % 15 +
            '<path d="M0.5 -10 Q2 -13 3.5 -10 M-22.5 -10 L-38 -14 M26.5 -10 L38 -14" fill="none" stroke="#C98A1A" '
            'stroke-width="2.8" stroke-linecap="round"/>')


def top_hat(o):
    return ('<g transform="translate(0 -5) rotate(-6)">' + o("M-21 -31 L-23 -62 Q0 -68 23 -62 L21 -31 Z", "#2E7D4F") +
            '<path d="M-21.6 -41 Q0 -36 21.6 -41 L21 -32 Q0 -27 -21 -32 Z" fill="#FFD23C"/>' +
            o("M-34 -31 Q0 -41 34 -31 Q0 -22 -34 -31 Z", "#2E7D4F") + leaf(o, 13, -37, 38, 15, LEAVES[2]) + '</g>')


def boater(o):
    return ('<g transform="rotate(-5)">' + o("M-19 -31 L-19 -46 Q0 -50 19 -46 L19 -31 Z", "#FFE9A8") +
            '<path d="M-19 -39 Q0 -35 19 -39 L19 -32 Q0 -28 -19 -32 Z" fill="#F2495E"/>' +
            o("M-33 -31 Q0 -40 33 -31 Q0 -22 -33 -31 Z", "#FFE9A8") + '</g>')


def balloon(o, weight, beat, fill="#FFD23C"):
    """A balloon tied on behind, bobbing as its owner runs."""
    bx, by = 25 + 3 * math.sin(beat), 34 + 2.5 * math.cos(beat)
    return ('<path d="M41 113 Q%g 78 %g %g" fill="none" stroke="#6A6A88" stroke-width="2.2" stroke-linecap="round"/>' % (
                38 + 2 * math.sin(beat), bx + 1, by + 30) +
            o("M%g %g l-4.5 7 h9 Z" % (bx, by + 24), fill, 3) +
            '<ellipse cx="%g" cy="%g" rx="21" ry="25" fill="%s" %s/>' % (bx, by, fill, ink(SW * weight)) +
            '<path d="M0 9 Q8 0 0 -10 Q-8 0 0 9 Z" fill="#FFFFFF" fill-opacity="0.75" transform="translate(%g %g) rotate(20)"/>'
            % (bx + 3, by + 4) +
            '<path d="M%g %g q2 -10 10 -13" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity="0.85"/>'
            % (bx - 13, by - 5))


def foal(uid, weight, bob):
    """A little one riding on the back, holding on and loving it."""
    mine = weight / 0.5 * 0.9
    little = ('<ellipse cx="0" cy="-8" rx="33" ry="23" fill="#FFFFFF" %s/>' % ink(SW) +
              wedge(-17, -29, -8, -2, 8) + wedge(-3, -31, -5, 0, 8) + wedge(11, -29, -8, 2, 8) +
              '<rect x="6" y="-4" width="13" height="24" rx="6.5" fill="#FFFFFF" %s/>' % ink(SW) +
              '<rect x="6" y="12" width="13" height="9" rx="4.5" fill="%s" %s/>' % (STRIPE, ink(SW)) +
              head(uid + "f", 24, -36, 4 + bob, 8, "happy", "open", None))
    hat = '<g transform="translate(24 -36) rotate(%g)">%s</g>' % (4 + bob, cone_hat(pen(mine), mine, "#8A5CF0", "#FFE14A", 40, 15))
    return '<g transform="translate(52 %g) scale(0.5)">%s%s</g>' % (97 - bob * 0.6, reweigh(little, mine), hat)


# Each of these gives the villager's extras for picture `i` of the run: `behind` everything, on the body at the
# `back` and at the `front`, `under` the head (behind it) and `over` it.

def wear_bow(o, uid, i, pose, weight):
    return dict(over=big_bow(o) + lashes(weight))


def wear_blower(o, uid, i, pose, weight):
    return dict(over=cone_hat(o, weight, "#3F8FEA", "#FFE14A", 44, 16) + blower(o, (0, 0.5, 1, 1, 0.5, 0)[i]))


def wear_beanie(o, uid, i, pose, weight):
    return dict(over=beanie(o, uid, 20 + i * 60, weight))


def wear_cap(o, uid, i, pose, weight):
    return dict(over=ball_cap(o))


def wear_leaf(o, uid, i, pose, weight):
    return dict(over=leaf_crown(o), front=garland(o))


def wear_granny(o, uid, i, pose, weight):
    bun = ('<circle cx="-3" cy="-47" r="14" fill="%s" %s/>' % (GREY, ink(SW * weight)) +
           '<path d="M-9 -50 q6 -6 12 0 q-4 6 -8 2" fill="none" stroke="#B4AEC8" stroke-width="2.4" stroke-linecap="round"/>')
    fringe = o("M-30 -25 Q-27 -41 -15 -35 Q-9 -46 2 -37 Q11 -46 19 -35 Q29 -40 31 -25 Q16 -31 0 -31 Q-16 -31 -30 -25 Z", GREY)
    shawl = (o("M50 103 Q84 86 122 106 L118 125 Q84 107 54 123 Z", "#B58CF0") +
             '<path d="M57 117 Q84 101 116 119" fill="none" stroke="#FFE14A" stroke-width="3.4" stroke-dasharray="0.1 8" '
             'stroke-linecap="round"/>')
    return dict(under=bun, over=fringe + glasses(), front=shawl)


def wear_shades(o, uid, i, pose, weight):
    scarf = (o("M98 104 Q118 119 143 107 L125 134 Z", "#35B24E") +
             '<circle cx="118" cy="117" r="2.2" fill="#FFFFFF"/><circle cx="127" cy="121" r="2.2" fill="#FFFFFF"/>'
             '<circle cx="123" cy="113" r="2.2" fill="#FFFFFF"/>')
    return dict(over=reweigh(dress("shades", pose)[1], weight), front=scarf)


def wear_uncle(o, uid, i, pose, weight):
    brows = (o("M-21 -21 Q-11 -30 -2 -22 Q-11 -25 -21 -21 Z", GREY, 2.6) + o("M6 -22 Q16 -30 26 -21 Q16 -25 6 -22 Z", GREY, 2.6))
    monocle = ('<circle cx="15" cy="-9" r="12.5" fill="#FFFFFF" fill-opacity="0.3" stroke="#E8B21E" stroke-width="3.2"/>'
               '<path d="M9 -15 l5 6" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/>'
               '<path d="M27 -5 Q41 6 34 27" fill="none" stroke="#E8B21E" stroke-width="2.4" stroke-dasharray="2.5 2.5"/>')
    whiskers = (o("M-5 33 Q3 53 11 33 Q3 37 -5 33 Z", GREY, 3.4) +
                o("M3 17 C-5 10 -20 12 -27 25 C-17 20 -8 26 3 21 C14 26 23 20 33 25 C26 12 11 10 3 17 Z", GREY, 3.4))
    return dict(over=top_hat(o) + brows + monocle + whiskers)


def wear_mohawk(o, uid, i, pose, weight):
    spikes = o("M-16 -28 L-25 -57 L-11 -45 L-10 -71 L0 -49 L9 -73 L11 -45 L24 -60 L16 -28 Z", "url(#punk)")
    ring = '<circle cx="-37" cy="-37" r="4.4" fill="none" stroke="#FFD23C" stroke-width="2.8"/>'
    return dict(under=spikes, over=ring)


def wear_bowtie(o, uid, i, pose, weight):
    wing = "M0 0 L-15 -10 Q-18 0 -15 10 Z"
    tie = ('<g transform="translate(127 125)">' + o(wing, "#F2495E") + '<g transform="scale(-1 1)">' + o(wing, "#F2495E") + '</g>' +
           '<circle cx="-10" cy="-2" r="1.8" fill="#FFFFFF"/><circle cx="10" cy="2" r="1.8" fill="#FFFFFF"/>' +
           '<circle cx="0" cy="0" r="5" fill="#C92F4A" %s/></g>' % ink(3 * weight))
    return dict(front=tie, over=boater(o))


def wear_balloon(o, uid, i, pose, weight):
    return dict(behind=balloon(o, weight, math.radians(i * 60)), over=flower(-31, -28, weight))


def wear_partyhat(o, uid, i, pose, weight):
    return dict(over=cone_hat(o, weight, "#F2495E", "#FFE14A", 56, 19))


def wear_piggyback(o, uid, i, pose, weight):
    daisies = "".join(flower(36 * math.sin(math.radians(a)), -5 - 31 * math.cos(math.radians(a)), weight, petal, 4.4)
                      for a, petal in ((-52, "#FF8FC0"), (-26, "#FFFFFF"), (0, "#FFB14A"), (26, "#FFFFFF"), (52, "#FF8FC0")))
    return dict(front=foal(uid, weight, 2.5 * math.cos(math.radians(i * 120))), over=daisies)


# size: the collision box in the level.  legs: how much longer than Momo's.  head: how big beside Momo's.
# stride: 1 is a gallop, less is a trot.  coat: a tint for the whole zebra.  paint: colours for the body's stripes.
VILLAGERS = {
    # The little ones.
    "bow": dict(size=(90, 100), head=1.1, tuft=None, wear=wear_bow),
    "blower": dict(size=(90, 100), head=1.08, tuft=None, mouth="o", wear=wear_blower),
    "beanie": dict(size=(90, 100), head=1.1, tuft=None, eyes="happy", wear=wear_beanie),
    "mohawk": dict(size=(100, 100), tuft=None, wear=wear_mohawk,
                   paint=("#FF5FA2", "#FFB627", "#3FC8F0", "#8A5CF0", "#4CCB5E", "#FF5FA2", "#FFB627")),
    "bowtie": dict(size=(110, 110), head=0.98, tuft=None, wear=wear_bowtie),
    "balloon": dict(size=(110, 110), head=1.02, eyes="happy", wear=wear_balloon),
    # The grown-ups.
    "cap": dict(size=(130, 140), legs=8, head=0.96, tuft=None, wear=wear_cap),
    "leaf": dict(size=(130, 160), legs=22, head=0.9, tuft=None, stride=0.8, eyes="happy", wear=wear_leaf),
    "shades": dict(size=(130, 160), legs=24, head=0.9, mouth="smile", wear=wear_shades),
    "partyhat": dict(size=(170, 170), head=0.95, tuft=None, stride=0.8, eyes="happy", wear=wear_partyhat),
    "piggyback": dict(size=(170, 170), head=0.95, tuft=None, stride=0.8, wear=wear_piggyback),
    # The elders.
    "granny": dict(size=(130, 160), legs=16, head=0.92, tuft=None, stride=0.75, coat="cream", eyes="happy", mouth="smile",
                   wear=wear_granny),
    "uncle": dict(size=(180, 180), head=0.92, tuft=None, stride=0.5, coat="cream", mouth="smile", wear=wear_uncle),
}


# ---------------------------------------------------------------- a zebra

def zebra(uid, spec, i, pose, weight):
    """One villager on Momo's drawing square, facing right."""
    lift, size = spec.get("legs", 0), spec.get("head", 1.0)
    wear = dict(behind="", back="", front="", under="", over="")
    if "wear" in spec:
        wear.update(spec["wear"](pen(weight), uid, i, pose, weight))
    legs, tuck = pose["legs"], pose.get("tuck", (1, 1, 1, 1))
    hx, hy, turn = pose.get("head", (0, 0, 0))
    tint = ' filter="url(#%s)"' % spec["coat"] if spec.get("coat") else ""
    stripes = iter(spec.get("paint", ()))
    trunk = re.sub(STRIPE, lambda match: next(stripes, STRIPE), body(uid))

    def own(parts):
        return '<g%s>%s</g>' % (tint, reweigh(parts, weight))

    up = '<g transform="translate(0 %g)">' % -lift
    place = "translate(%g %g) scale(%g)" % (126 + hx + 6 * (1 - size), 82 + hy + 30 * (1 - size), size)
    return "".join((
        '<g transform="translate(0 %g) rotate(%g 86 128)">' % (pose.get("y", 0), pose.get("tilt", 0)),
        up, wear["behind"], '</g>',
        own(up + tail(pose["tail"]) + '</g>' + leg(62, legs[2], True, tuck[2], hip=HIP - lift) +
            leg(113, legs[3], True, tuck[3], hip=HIP - lift)),
        up, wear["back"], '</g>',
        own(up + trunk + '</g>' + leg(51, legs[0], False, tuck[0], hip=HIP - lift) + leg(102, legs[1], False, tuck[1], hip=HIP - lift)),
        up, wear["front"],
        '<g transform="%s rotate(%g)">%s</g>' % (place, turn, wear["under"]),
        own('<g transform="%s">%s</g>' % (place, head(uid, 0, 0, turn, pose.get("ears", 0), pose.get("eyes", "open"),
                                                    pose.get("mouth", "smile"), spec.get("tuft", pose.get("tuft", 0))))),
        '<g transform="%s rotate(%g)">%s</g>' % (place, turn, wear["over"]),
        '</g></g>'))


def run_poses(spec):
    """Momo's own run, taken at this villager's stride and with its own face."""
    stride = spec.get("stride", 1.0)
    poses = []
    for pose in walker_poses()[1]:
        poses.append(dict(pose, legs=tuple(angle * stride for angle in pose["legs"]), y=pose["y"] * stride,
                          tilt=pose["tilt"] * stride, tail=8 + (pose["tail"] - 8) * stride, ears=pose["ears"] * stride,
                          eyes=spec.get("eyes", "open"), mouth=spec.get("mouth", "open")))
    return poses


def frame_size(spec):
    """The part of the drawing square a picture shows, and how many pixels wide and tall the picture is."""
    w, h = spec["size"]
    tall = BOX * h / w
    view = (MIDDLE - BOX / 2 - SIDE, GROUND - tall - TOP, BOX + 2 * SIDE, tall + TOP + BOTTOM)
    return view, round(view[2] * w / BOX * RES), round(view[3] * w / BOX * RES)


def make_villager(name):
    spec = VILLAGERS[name]
    view, fw, fh = frame_size(spec)
    weight = MOMO_SCALE / (spec["size"][0] / BOX)
    poses = run_poses(spec)
    cells = "".join('<svg x="%d" y="0" width="%d" height="%d" viewBox="%g %g %g %g">%s</svg>' % (
        (i * fw, fw, fh) + view + (zebra("%s%d" % (name, i), spec, i, pose, weight),)) for i, pose in enumerate(poses))
    sheet = write_svg("villager_" + name, cells, fw * len(poses), fh, DEFS + MORE_DEFS)
    alpha = np.asarray(sheet)[..., 3].reshape(fh, len(poses), fw)
    spill = alpha.sum(axis=(0, 2)) - alpha[EDGE:-EDGE, :, EDGE:-EDGE].sum(axis=(0, 2))
    if spill.any():
        raise SystemExit("%s: the drawing reaches the edge of pictures %s" % (name, [int(i) + 1 for i in np.flatnonzero(spill)]))
    for i in range(len(poses)):
        picture = sheet.crop((i * fw, 0, (i + 1) * fw, fh))
        picture.save(os.path.join(FOLDER, "%s_r.%d.png" % (name, i + 1)), optimize=True)
        picture.transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(FOLDER, "%s_l.%d.png" % (name, i + 1)), optimize=True)


# ---------------------------------------------------------------- Momo's mum
# She leads the village, and Leaf Day is hers to open: she stands on the balcony of the hall, far bigger than
# anyone in the street, with a mane like a flame, a crown of leaves, and a great leaf for a cloak. She keeps
# a brave face for her people, and then her eyes go to the sky and she thinks of Momo, who is missing. The last
# pictures are the reunion: she spots Momo coming home. She is drawn facing right, like everyone, and turned
# round at the end, because in the level she looks back up the street.

MUM_FOLDER = os.path.join(OUT, "mum")
MUM_VIEW = (-56, -116, 400, 432)  # the part of her drawing a picture shows: x, y, width, height. Her hooves are at y = 300.
MUM_SCALE = 1.25                  # pixels in the level for each unit of her drawing. The game counts on the picture's size.
MUM_RES = 1.0                     # pixels in the picture for each pixel in the level
MUM_MIRROR = 340                  # the line she is turned round about
MUM_LINE = 3.4                    # her outline: as heavy in the level as Momo's
MUM_HEAD = (268, 88, 1.12)        # the middle of her head, and how big it is beside Momo's
MUM_LEGS = 26                     # how far her long legs lift the rest of her drawing
MUM_WAIT = 48                     # pictures of her waiting: speak, worry, gather herself
MUM_REUNION = 12                  # pictures of the reunion, after she spots Momo
MUM_PICTURES = MUM_WAIT + MUM_REUNION
DARK, CREAM, AMBER = "#3A3048", "#FFE9B8", "#FFC46B"
MUM_BODY = ("M86 196 C80 158 116 140 158 143 C176 144 186 136 192 120 C200 96 216 80 238 70 L294 116 "
            "C280 136 272 158 270 184 C272 222 244 246 200 244 C160 242 140 232 120 234 C100 236 90 222 86 196 Z")
MUM_ACT = dict(beat=0, turn=3, lift=0, ears=-4, eyes="open", mouth="smile", worry=False, thought=0, tears=None)
MUM_MOUTHS = {
    "flat": '<path d="M-4 23 Q4 24.5 12 22" fill="none" stroke="#B8338F" stroke-width="3" stroke-linecap="round"/>',
    "sad": '<path d="M-4 25.5 Q4 19.5 12 24.5" fill="none" stroke="#B8338F" stroke-width="3" stroke-linecap="round"/>',
}


def through(points):
    """A smooth path through the points, to follow an "M" at the first of them."""
    out = ""
    for k in range(len(points) - 1):
        p0, p1, p2, p3 = points[max(k - 1, 0)], points[k], points[k + 1], points[min(k + 2, len(points) - 1)]
        out += " C%.1f %.1f %.1f %.1f %.1f %.1f" % (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
                                                     p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
    return out


def ribbon(root, angle, length, width, bend, wave, beat, fill, shine):
    """A lock of hair streaming from `root`. It heads off at `angle` degrees, curls by `bend`, and ripples by `wave`:
    `beat` is how far through the ripple it is."""
    dx, dy = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    left, right, spine = [], [], []
    for k in range(21):
        t = k / 20
        off = bend * t * t + wave * t * math.sin(beat - 5.5 * t)
        half = width / 2 * math.sin(math.pi * (0.12 + 0.88 * t)) ** 0.8      # fullest a little way out, like a flame
        x, y = root[0] + dx * length * t - dy * off, root[1] + dy * length * t + dx * off
        left.append((x - dy * half, y + dx * half))
        right.append((x + dy * half, y - dx * half))
        spine.append((x, y))
    edge = "M" + " L".join("%.1f %.1f" % p for p in left + right[::-1]) + " Z"
    streak = "M" + " L".join("%.1f %.1f" % p for p in spine[4:14])
    return (outlined(edge, fill, MUM_LINE) +
            '<path d="%s" fill="none" stroke="%s" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' % (streak, shine))


def locks(beat):
    """Her mane, from the withers up to between her ears, and her tail."""
    mane = (((190, 140), 180, 108, 38, 6, 12), ((198, 126), 184, 138, 42, 10, 14), ((210, 110), 188, 160, 44, 14, 16),
            ((223, 96), 192, 168, 44, 18, 16), ((236, 82), 197, 156, 42, 20, 15), ((248, 68), 203, 130, 38, 20, 13),
            ((256, 58), 211, 96, 30, 18, 10))
    tail_hair = (((96, 190), 136, 96, 28, -14, 10), ((96, 190), 164, 92, 28, -8, 10), ((96, 190), 150, 110, 32, -14, 12))
    out = ""
    for k, lock in enumerate(mane + tail_hair):
        fill = (DARK, CREAM, DARK, AMBER)[k % 4] if k < len(mane) else (DARK, DARK, CREAM)[k - len(mane)]
        out += ribbon(*lock, beat - k * 0.9, fill, "#6C5C86" if fill == DARK else "#FFFFFF")
    return out


def mum_leg(x, far):
    return ('<rect x="%g" y="178" width="24" height="116" rx="11" fill="%s" %s/>' % (x - 12, "#D3D7EA" if far else "#FFFFFF", ink(MUM_LINE)) +
            '<path class="stripe" d="M%g 224 h12 M%g 238 h12 M%g 252 h12 M%g 266 h12" stroke="%s" stroke-width="5" stroke-linecap="round"/>'
            % (x - 6, x - 6, x - 6, x - 6, STRIPE) +
            outlined("M%g 280 h24 v7 a10 10 0 0 1 -10 10 h-4 a10 10 0 0 1 -10 -10 z" % (x - 12), STRIPE, MUM_LINE))


def mum_raised_leg():
    """Her far foreleg, lifted and bent, as a leader stands."""
    fill = "#D3D7EA"
    return ('<g transform="translate(240 196) rotate(-45)"><rect x="-12" y="-8" width="24" height="52" rx="11" fill="%s" %s/></g>'
            % (fill, ink(MUM_LINE)) +
            '<g transform="translate(268 224) rotate(14)"><rect x="-11" y="-10" width="22" height="46" rx="10" fill="%s" %s/>'
            % (fill, ink(MUM_LINE)) +
            '<path class="stripe" d="M-5 8 h10 M-5 20 h10" stroke="%s" stroke-width="5" stroke-linecap="round"/>' % STRIPE +
            outlined("M-11 26 h22 v6 a9 9 0 0 1 -9 9 h-4 a9 9 0 0 1 -9 -9 z", STRIPE, MUM_LINE) + '</g>')


def mum_body(uid):
    def across(x, y, turn, length=34, width=10):
        return '<g transform="translate(%g %g) rotate(%g)">%s</g>' % (x, y, turn, wedge(-width / 2, -5, length, 0, width))
    stripes = "".join(wedge(x, 136, bottom, bend, 13) for x, bottom, bend in (
        (98, 200, -6), (120, 210, -3), (142, 214, 0), (164, 210, 3), (186, 200, 6)))
    stripes += wedge(104, 244, 216, 3, 10) + wedge(128, 242, 218, 2, 10) + wedge(212, 252, 224, -3, 10)
    stripes += across(84, 180, -80, 26) + across(85, 205, -84, 28) + across(270, 190, 100, 30) + across(264, 216, 112, 28)
    stripes += "".join(across(x, y, -47, 36) for x, y in ((195, 117), (206, 104), (218, 91), (230, 79)))
    return ('<clipPath id="mum%s"><path d="%s"/></clipPath><path d="%s" fill="url(#coat)"/><g clip-path="url(#mum%s)">%s</g>'
            % (uid, MUM_BODY, MUM_BODY, uid, stripes) + outlined(MUM_BODY, "none", MUM_LINE))


def leaf_cloak(uid, beat):
    """Her cloak is one great leaf, pinned at her chest and flying out behind her."""
    def sway(phase, size):
        return size * math.sin(beat + phase)
    tip = (22 + sway(0, 5), 184 + sway(1.0, 10))
    upper = [(184, 146), (150, 138), (112, 140), (84, 148 + sway(2.6, 2)), (60, 154 + sway(2.2, 5)), (40, 164 + sway(1.6, 7)), tip]
    lower = [tip, (50, 202 + sway(1.2, 7)), (84, 200 + sway(2.2, 3)), (122, 193), (162, 185), (198, 177), (226, 167)]
    shape = "M%g %g" % upper[0] + through(upper) + through(lower) + " Z"
    rib = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(upper[:6], lower[:0:-1])] + [tip]
    veins = '<path d="M%g %g%s" fill="none" stroke="#9AF078" stroke-width="3.2" stroke-linecap="round"/>' % (rib[0] + (through(rib),))
    for k in range(1, 6):
        (mx, my), (ux, uy), (lx, ly) = rib[k], upper[k], lower[-1 - k]
        veins += ('<path d="M%.1f %.1f L%.1f %.1f M%.1f %.1f L%.1f %.1f" fill="none" stroke="#9AF078" stroke-width="2.2" '
                  'stroke-linecap="round" opacity="0.85"/>' % (mx, my, ux - 15, uy + 7, mx, my, lx - 15, ly - 7))
    collar = "M180 145 Q212 148 256 192"
    return ('<clipPath id="cloak%s"><path d="%s"/></clipPath>' % (uid, shape) + outlined(shape, "#2FA84A", MUM_LINE * 2) +
            '<g clip-path="url(#cloak%s)"><path d="%s" fill="none" stroke="#FFD23C" stroke-width="10" stroke-linejoin="round"/>%s</g>'
            % (uid, shape, veins) +
            '<path d="%s" fill="none" %s/>' % (collar, ink(12.8)) +
            '<path d="%s" fill="none" stroke="#FFD23C" stroke-width="6" stroke-linecap="round"/>' % collar +
            '<circle cx="256" cy="193" r="11" fill="#FFD23C" %s/>' % ink(MUM_LINE) + leaf(pen(0.6), 256, 201, 0, 15, LEAVES[1]))


def mum_crown(o):
    """The Leaf Day wreath: two sprays of leaves that meet over her brow, at a leaf of gold."""
    out = '<path d="M-31 -21 Q0 -43 31 -21" fill="none" stroke="#1F8A3E" stroke-width="5" stroke-linecap="round"/>'
    for side in (-1, 1):
        for k, t in enumerate((0.04, 0.13, 0.22, 0.31, 0.4)):
            x = side * 31 * (1 - 2 * t)                      # along the band, from the ear in to the brow
            y = -21 - 44 * t * (1 - t)
            lean = 62 - 60 * t + (26 if k % 2 else -22)      # along the band, and then out or in from it by turns
            out += leaf(o, x, y, -side * lean, 17 if k % 2 else 15, LEAVES[(k + (side > 0)) % 4])
    return out + leaf(o, 0, -28, 0, 25, "#FFD23C") + '<circle cx="0" cy="-30" r="4.6" fill="#F2495E" %s/>' % ink(1.6)


def mum_tears(kind):
    """`sad`: one tear, rolling down. `joy`: a happy tear at the corner of each eye."""
    def tear(x, y, size, turn=0):
        return ('<g transform="translate(%g %g) rotate(%g) scale(%g)"><path d="M0 -7 C5 0 6 4 0 7 C-6 4 -5 0 0 -7 Z" fill="#8FDBFF" '
                'stroke="#2E7BC4" stroke-width="1.6"/><circle cx="-1.4" cy="2" r="1.3" fill="#FFFFFF"/></g>' % (x, y, turn, size))
    if kind == "sad":
        return ('<path d="M9 1.5 Q15 5 21 1.5" fill="none" stroke="#8FDBFF" stroke-width="2.6" stroke-linecap="round"/>' +
                tear(17, 9.5, 0.95))
    if kind == "joy":
        return tear(-21, -1, 0.7, 28) + tear(26, -1, 0.7, -28)
    return ""


def mum_head(uid, act):
    hx, hy, size = MUM_HEAD
    weight = MUM_LINE / (SW * size)
    lids = ""
    if act["worry"] and act["eyes"] == "open":
        # Heavy lids that slope away to the outside: worried eyes.
        for ex, side in ((-11, -1), (15, 1)):
            inner, outer = ex - side * 10, ex + side * 10
            lids += ('<path d="M%g -21 L%g -21 L%g -11.5 L%g -17.5 Z" fill="#FFFFFF"/>' % (inner, outer, outer, inner) +
                     '<path d="M%g -18 L%g -11.5" fill="none" %s/>' % (inner, outer + side, ink(4.4)))
    face = head(uid, 0, 0, act["turn"], act["ears"], act["eyes"], act["mouth"] if act["mouth"] in ("open", "o") else "smile", None,
                over=lids)
    if act["mouth"] in MUM_MOUTHS:
        face = face.replace(mouth("smile"), MUM_MOUTHS[act["mouth"]])
    place = "translate(%g %g) scale(%g)" % (hx - 5 * act["lift"], hy - 7 * act["lift"], size)
    extras = (mum_crown(pen(weight)) + (lashes(weight) if act["eyes"] in ("open", "wide") and not act["worry"] else "") +
              mum_tears(act["tears"]))
    return ('<g filter="url(#gold)"><g transform="%s">%s</g></g>' % (place, reweigh(face, weight)) +
            '<g transform="%s rotate(%g)">%s</g>' % (place, act["turn"], extras))


def thought(uid, stage):
    """What is on her mind: one dot, two dots, and then Momo."""
    out = ""
    for k, (x, y, r) in enumerate(((40, 2, 4.5), (28, -12, 7.5))[:stage]):
        out += '<circle cx="%g" cy="%g" r="%g" fill="#FFFFFF" %s/>' % (x, y, r, ink(MUM_LINE * 0.8))
    if stage < 3:
        return out
    puffs = [(-6, -66, 30)] + [(-6 + 26 * math.cos(k * math.tau / 8), -66 + 26 * math.sin(k * math.tau / 8), 14.5) for k in range(8)]
    out += "".join('<circle cx="%.1f" cy="%.1f" r="%g" fill="#FFFFFF" %s/>' % (x, y, r, ink(MUM_LINE * 1.7)) for x, y, r in puffs)
    out += "".join('<circle cx="%.1f" cy="%.1f" r="%g" fill="#FFFFFF"/>' % (x, y, r) for x, y, r in puffs)
    momo = reweigh(head(uid + "t", 0, 0, -5, 8, "open", "smile", 0), 2.6 / (SW * 0.6))
    return out + '<g transform="translate(-7 -61) scale(0.6)">%s</g>' % momo


def mum(uid, act):
    """One picture of her, as she stands in the level: facing left."""
    beat = act["beat"]
    gold = '<g filter="url(#gold)">%s</g>'
    up = '<g transform="translate(0 %g)">%%s</g>' % -MUM_LEGS
    return ('<g transform="translate(%g 0) scale(-1 1)">' % MUM_MIRROR + up % locks(beat) +
            gold % (mum_leg(138, True) + mum_raised_leg()) + gold % (up % mum_body(uid)) +
            gold % (mum_leg(112, False) + mum_leg(212, False)) + up % (leaf_cloak(uid, beat) + mum_head(uid, act)) + '</g>' +
            thought(uid, act["thought"]))


def mum_acts():
    """What she does, picture by picture.

    Waiting (1..48): she speaks to the crowd, bright and steady for Leaf Day. Then her eyes go to the sky, and
    she thinks of Momo, who is missing. Then she gathers herself, and smiles for them all again.

    Reunion (49..60): she spots Momo coming up the street. The thought of her daughter gives way to the real
    one: a gasp, then joy, tears of relief, and a proud call home.
    """
    acts = []
    for i in range(MUM_WAIT):
        beat = math.tau * (i % 6) / 6
        act = dict(MUM_ACT, beat=beat, turn=3 + 1.5 * math.sin(beat))
        if i in (2, 3, 6, 11, 12, 15, 16, 44, 45):
            act["mouth"] = "open"                         # speaking to her people
        if i == 9:
            act["eyes"] = "blink"
        if i in (20, 21, 38, 39):                         # looking away, and coming back
            act.update(turn=-5, lift=0.5, ears=10, mouth="flat", thought=i - 19 if i < 30 else 40 - i)
        if 22 <= i <= 37:
            act.update(turn=-13 + 1.2 * math.sin(beat), lift=1, ears=24, mouth="sad", worry=True, thought=3,
                       eyes="blink" if i == 30 else "open")
        if i in (40, 41):                                 # a breath, then the brave face again
            act.update(turn=6, ears=4, eyes="blink")
        acts.append(act)
    # The reunion: Momo is here.
    for k in range(MUM_REUNION):
        beat = math.tau * ((MUM_WAIT + k) % 6) / 6
        act = dict(MUM_ACT, beat=beat)
        if k <= 1:                                        # she catches sight of something
            act.update(turn=8, lift=0.6, ears=18, mouth="flat", eyes="wide", thought=2 - k)
        elif k <= 3:                                      # a gasp: it is Momo
            act.update(turn=10, lift=1, ears=28, mouth="o", eyes="wide")
        elif k <= 7:                                      # joy, and tears of relief
            act.update(turn=6 + 1.2 * math.sin(beat), lift=0.4, ears=16, mouth="open", eyes="happy", tears="joy")
        else:                                             # proud, calling her home
            act.update(turn=4 + math.sin(beat), ears=8, mouth="open" if k % 2 == 0 else "smile", eyes="happy",
                       tears="joy" if k < 10 else None)
        acts.append(act)
    return acts


def make_mum():
    os.makedirs(MUM_FOLDER, exist_ok=True)
    acts = mum_acts()
    fw, fh = round(MUM_VIEW[2] * MUM_SCALE * MUM_RES), round(MUM_VIEW[3] * MUM_SCALE * MUM_RES)
    for first in range(0, len(acts), 6):
        cells = "".join('<svg x="%d" y="0" width="%d" height="%d" viewBox="%g %g %g %g">%s</svg>' % (
            (k * fw, fw, fh) + MUM_VIEW + (mum("m%d" % (first + k), acts[first + k]),)) for k in range(6))
        sheet = write_svg("home_mum_%d" % (first // 6 + 1), cells, fw * 6, fh, DEFS + MORE_DEFS)
        alpha = np.asarray(sheet)[..., 3].reshape(fh, 6, fw)
        spill = alpha.sum(axis=(0, 2)) - alpha[EDGE:-EDGE, :, EDGE:-EDGE].sum(axis=(0, 2))
        if spill.any():
            raise SystemExit("mum: the drawing reaches the edge of pictures %s" % [first + int(k) + 1 for k in np.flatnonzero(spill)])
        for k in range(6):
            sheet.crop((k * fw, 0, (k + 1) * fw, fh)).save(os.path.join(MUM_FOLDER, "mum.%d.png" % (first + k + 1)), optimize=True)


# ---------------------------------------------------------------- the zebra float

FLOAT_SIZE = (800, 440)
FLOAT_BACK = (80, 528, 149)   # the stretch of its back Momo walks along, and how far down the picture that is


def make_float():
    """The big zebra balloon of the parade. Its back is flat, to walk along, and its head is the way home."""
    shape = "M112 149 H500 C580 149 612 196 608 250 C604 312 560 342 500 342 H124 C62 342 28 302 28 246 C28 192 54 149 112 149 Z"
    line = 'stroke="%s" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"' % INK
    stripes = "".join(wedge(x, 140, bottom, bend, 34) for x, bottom, bend in (
        (96, 262, -12), (168, 280, -8), (240, 288, -3), (312, 288, 3), (384, 280, 8), (456, 262, 12)))
    stripes += "".join(wedge(x, 350, top, bend, 28) for x, top, bend in ((130, 296, 6), (204, 304, 3), (420, 304, -3), (494, 296, -6)))
    legs = ""
    for x, far in ((150, True), (452, True), (96, False), (398, False)):
        legs += ('<rect x="%d" y="300" width="62" height="102" rx="30" fill="%s" %s/>' % (x, "#CFD6F2" if far else "#FFFFFF", line) +
                 '<path d="M%d 372 h62 v0 a30 30 0 0 1 -62 0 Z" fill="%s" %s/>' % (x, STRIPE, line) +
                 '<path class="stripe" d="M%d 336 h34 M%d 354 h34" stroke="%s" stroke-width="10" stroke-linecap="round"/>' % (
                     x + 14, x + 14, STRIPE))
    skirt = ""
    for row, (y, length) in enumerate(((330, 40), (322, 34))):
        for k in range(15 - row):
            x = 62 + row * 18 + k * 36
            skirt += leaf(pen(1.3), x, y, 180 + (k % 3 - 1) * 9, length, LEAVES[(k + row * 2) % 4])
    tail_curve = "M40 214 C8 196 -2 156 22 128"
    shine = ('<path d="M60 214 C62 186 82 170 118 168" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round"/>'
             '<path d="M150 166 H186" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round"/>')
    drawing = """
<path d="%(tail)s" fill="none" stroke="%(ink)s" stroke-width="30" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round"/>
<path d="M22 132 C2 122 -2 92 16 76 C40 86 46 112 34 134 Z" fill="%(stripe)s" %(line)s transform="translate(6 6)"/>
%(legs)s
<clipPath id="floatBody"><path d="%(shape)s"/></clipPath>
<path d="%(shape)s" fill="url(#balloonCoat)"/>
<g clip-path="url(#floatBody)">%(stripes)s</g>
<path d="%(shape)s" fill="none" %(line)s/>
%(skirt)s
<g transform="translate(646 150) scale(2.6)">%(head)s</g>
<g opacity="0.8">%(shine)s<path d="M574 96 C580 78 596 66 618 62" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/></g>
""" % dict(tail=tail_curve, ink=INK, stripe=STRIPE, line=line, legs=legs, shape=shape, stripes=stripes, skirt=skirt, shine=shine,
           head=head("float", 0, 0, 0, 8, "happy", "open", 0))
    write_svg("home_float", drawing, FLOAT_SIZE[0], FLOAT_SIZE[1], DEFS + MORE_DEFS).save(os.path.join(SRC, "home_float.png"))


EXTRAS = {"mum": make_mum, "float": make_float}


if __name__ == "__main__":
    os.makedirs(SRC, exist_ok=True)
    os.makedirs(FOLDER, exist_ok=True)
    for wanted in sys.argv[1:] or list(VILLAGERS) + list(EXTRAS):
        (EXTRAS[wanted] if wanted in EXTRAS else lambda: make_villager(wanted))()
        print("made", wanted)
