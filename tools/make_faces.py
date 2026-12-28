"""Draws Momo's end-of-level faces into art/faces/.

They show what the family's faces show (graphics/momo_face_*.png in the original game, which are
never changed): the grin, the cry, toasty Momo in her smoke, chilly Momo in her block of ice. And
the faces the remaster added: shocked, dizzy, soggy, stung, netted. All of them are drawn with the
head Momo has in the levels (art/sprites/momo_*.png), looking straight at us, so the face on the
card is plainly the zebra who just ran the level.

Each face is an SVG, kept in art/faces/src so it can be opened in a vector editor, and a PNG made
from it, 600 pixels square.

    python tools/make_faces.py            draws every face
    python tools/make_faces.py dizzy      draws the named faces
    python tools/make_faces.py --layers   refreshes the foregrounds for the growing crown
"""
import math
import os
import sys

from make_sprites import render_svg, shrink

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "art", "faces")
SRC = os.path.join(OUT, "src")
SIZE = 600
# Everything is drawn in the units of Momo's sprite, around the middle of her head, which is 80 wide
# and reaches from 37 above its middle to 30 below. A face shows this much: left, top, width, height.
VIEW = (-68, -76, 136, 136)

INK = "#29162E"      # Match the linework in build_momo.cjs.
STRIPE = "#362246"
SW = 3.2             # how heavy her outline is. In the levels it is 4.2, but there she is drawn much smaller:
                     # this keeps the line on the card about as heavy as the lines in the level behind it.

SKULL = "M-40 -4 C-40 -27 -22 -37 0 -37 C22 -37 40 -27 40 -4 C40 15 27 30 0 30 C-27 30 -40 15 -40 -4 Z"
EAR = "M-9 3 C-16 -6 -12 -25 -4 -34 Q11 -28 12 -10 Q11 0 7 4 Z"
EAR_INSIDE = "M-6 0 Q-12 -13 -4 -27 Q6 -20 6 -2Z"
TUFT = "M-13 -30 Q-16 -40 -26 -42 Q-13 -45 -8 -40 Q-10 -48 -16 -53 Q-4 -53 3 -42 L4 -51 Q14 -45 14 -31Z"
ON_END = "M-13 -30 L-23 -53 L-10 -43 L-7 -63 L0 -45 L7 -63 L10 -43 L23 -53 L13 -30 Z"   # her mane, standing on end
STRIPES = ("M-4 -40 Q-4 -30 0 -20 Q4 -30 4 -40 Z M-17 -38 Q-13.1 -30.5 -10.5 -23 Q-6.1 -30.5 -10 -38 Z "
           "M10 -38 Q6.1 -30.5 10.5 -23 Q13.1 -30.5 17 -38 Z "
           "M-42 -8 L-25 -3 L-42 3 Z M-40 9 L-26 10 L-37 18 Z M42 -8 L25 -3 L42 3 Z M40 9 L26 10 L37 18 Z")
SMILE = "M-10 20 Q2 29 13 18"
FROWN = "M-8 26 Q1 19.5 10 26"

# Her colours: as she is, covered in soot, and seen through ice.
PLAIN = dict(coat="url(#coat)", shade="#D5BCD7", stripe=STRIPE, ink=INK, ear="#FF869E", eye="#261120",
             shine="#FFFFFF", snout=("#FFCBBA", "#F27C9B"), nostril="#AD3658", lips="#551D3B")
SOOTY = dict(coat="#A4A4B6", shade="#83839A", stripe="#3C3C50", ink=INK, ear="#7C4C68", eye="#1B1B28",
             shine="#A8A8BA", snout=("#8E2636", "#5A1220"), nostril="#2A0A12", lips="#FFFFFF")
FROZEN = dict(coat="#F4F9FF", shade="#D3E3F6", stripe="#8E97BA", ink="#66709A", ear="#B9C8EE", eye="#5B6078",
              shine="#FFFFFF", snout=("#CDEFFF", "#8FD3F7"), nostril="#6FA5DC", lips="#5F86D0")


# ---------------------------------------------------------------- drawing helpers

def line(width, color=INK):
    return 'stroke="%s" stroke-width="%g" stroke-linejoin="round" stroke-linecap="round"' % (color, width)


def shape(d, fill, width=SW, ink=INK):
    """A filled shape with an outline."""
    return '<path d="%s" fill="%s" %s/>' % (d, fill, line(width, ink))


def stroke(d, color, width):
    return '<path d="%s" fill="none" %s/>' % (d, line(width, color))


def rope(d, width, color="#DDBD8E"):
    """A line with an outline of its own."""
    return stroke(d, INK, width + 1.8) + stroke(d, color, width)


def closed(points):
    return "M" + " L".join("%.1f %.1f" % p for p in points) + " Z"


def through(points):
    return "M" + " L".join("%.1f %.1f" % p for p in points)


def placed(points, x, y, turn):
    """The points turned by `turn` degrees about (0, 0) and then moved to (x, y)."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return [(x + px * c - py * s, y + px * s + py * c) for px, py in points]


def burst(x, y, r, points=4, inner=0.31, turn=0):
    """A star with `points` points. `inner` is how far in the dips between them come."""
    return placed([(math.sin(i * math.pi / points) * r * (inner if i % 2 else 1),
                    -math.cos(i * math.pi / points) * r * (inner if i % 2 else 1)) for i in range(points * 2)], x, y, turn)


def spiral(x, y, r, turns, side=1):
    """A curl winding out from (x, y) to a distance of `r`."""
    steps = int(turns * 24)
    return [(x + side * math.cos(i / 24 * math.tau) * r * i / steps, y + math.sin(i / 24 * math.tau) * r * i / steps)
            for i in range(steps + 1)]


def sparkle(x, y, r, fill="#FFE23A"):
    return shape(closed(burst(x, y, r)), fill, 1.3)


def tear(x, y, size=1.0, turn=0):
    """A tear, as Momo's mum cries them."""
    return ('<g transform="translate(%g %g) rotate(%g) scale(%g)"><path d="M0 -7 C5 0 6 4 0 7 C-6 4 -5 0 0 -7 Z" fill="#8FDBFF" '
            'stroke="#2E7BC4" stroke-width="1.6"/><circle cx="-1.4" cy="2" r="1.3" fill="#FFFFFF"/></g>' % (x, y, turn, size))


# ---------------------------------------------------------------- Momo's head

def ears(look, tilt=30):
    """Both ears. `tilt` is how far they lean out, in degrees: 30 is as she wears them, more is a droop."""
    one = shape(EAR, look["coat"], ink=look["ink"]) + '<path d="%s" fill="%s"/>' % (EAR_INSIDE, look["ear"])
    return ('<g transform="translate(-25 -22) rotate(%g)">%s</g><g transform="translate(25 -22) rotate(%g) scale(-1 1)">%s</g>'
            % (-tilt, one, tilt, one))


def tuft(look, d=TUFT):
    accent = "M-12 -50 Q-3 -47 0 -35 L-4 -35 Q-6 -44 -12 -50Z" if d == TUFT else "M-3 -32 L-5 -51 L0 -32Z"
    return shape(d, look["stripe"], ink=look["ink"]) + '<path d="%s" fill="#855A89"/>' % accent


def skull(look):
    return ('<path d="%s" fill="%s"/><g clip-path="url(#skull)"><path d="%s" fill="%s"/>'
            '<ellipse cx="0" cy="34" rx="36" ry="12" fill="%s"/></g>' % (SKULL, look["coat"], STRIPES, look["stripe"], look["shade"]) +
            shape(SKULL, "none", ink=look["ink"]))


def eyes(look, kind="open"):
    """`open` as she has them, `wet` when she is about to cry, `saucer` wide with fright, `spiral` going round."""
    out = ""
    for x, side in ((-13, 1), (13, -1)):
        if kind in ("saucer", "spiral"):
            out += '<circle cx="%d" cy="-9" r="10.5" fill="#FFFFFF" %s/>' % (x, line(3, look["ink"]))
            if kind == "saucer":
                out += ('<ellipse cx="%g" cy="-8.4" rx="2.8" ry="3.4" fill="%s"/><circle cx="%g" cy="-9.6" r="1" fill="#FFFFFF"/>'
                        % (x + 0.6, look["eye"], x - 0.2))
            else:
                out += stroke(through(spiral(x, -9, 7.6, 2.3, side)), look["ink"], 1.9)
            continue
        iris = "url(#amber)" if look is PLAIN else look["eye"]
        out += ('<g transform="translate(%d -8) scale(%d 1)">' % (x, side) +
                shape("M-10 1 C-10 -15 9 -15 10 0 Q10 12 1 11 Q-9 11 -10 1Z", "#FFFEFC", 1.8, look["ink"]) +
                '<ellipse cx="1" cy="0" rx="7.6" ry="10" fill="%s"/>' % iris +
                '<ellipse cx="1" cy="-2" rx="5.8" ry="7.4" fill="%s"/>' % look["eye"] +
                stroke("M-10 2 C-11 -12 6 -15 9 -4", look["ink"], 2.9) +
                '<path d="M-8 -6 Q-14 -5 -16 -10 Q-16 -3 -9 -1Z" fill="%s"/></g>' % look["ink"])
        if kind == "wet":
            out += ('<circle cx="%g" cy="-13" r="3.4" fill="%s"/><circle cx="%g" cy="-4.4" r="2.2" fill="%s" opacity="0.9"/>'
                    % (x - 2, look["shine"], x + 2.2, look["shine"]))
        else:
            out += ('<circle cx="%g" cy="-13.2" r="3" fill="%s"/><circle cx="%g" cy="-5" r="1.4" fill="%s" opacity="0.85"/>'
                    % (x - 2.2, look["shine"], x + 2.6, look["shine"]))
    return out


def snout(look):
    return ('<ellipse cx="0" cy="18" rx="25" ry="17.5" fill="url(#snout)" %s/>' % line(SW, look["ink"]) +
            "".join('<ellipse cx="%g" cy="11" rx="2.6" ry="2" fill="%s"/>' % (x, look["nostril"]) for x in (-9.5, 9.5)))


def momo(look=PLAIN, tilt=30, top=None, look_of_eyes="open", mouth=SMILE, behind="", on_head="", crying=False):
    """Her whole head. `behind` goes behind her skull but in front of her ears; `on_head` over her fur, under her eyes."""
    return (ears(look, tilt) + (top or tuft(look)) + behind + skull(look) + on_head + eyes(look, look_of_eyes) +
            snout(look) + stroke(mouth, look["lips"], 3) + (tear(-23, 5, 1, 8) + tear(23, 5, 1, -8) if crying else ""))


def sad_momo(**more):
    """As the family drew her when she loses: ears down, eyes brimming, a tear on each cheek, and a little frown."""
    return momo(tilt=44, look_of_eyes="wet", mouth=more.pop("mouth", FROWN), crying=True, **more)


def save(name, body, look=PLAIN, defs="", off_the_top=False, front=""):
    """Writes the face. Nothing may touch the edge of the picture, unless it is meant to run `off_the_top`."""
    # The title and ordinary portrait still use the complete PNG. Only the
    # pixels covered by a player's particular crown need the foreground again.
    if front:
        with open(os.path.join(OUT, name + "_front.svg"), "w", encoding="utf-8") as handle:
            handle.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%d %d %d %d" width="%d" height="%d">\n'
                         '<defs>%s</defs>\n%s\n</svg>\n' % (VIEW + (SIZE, SIZE, defs, front)))
    if "--layers" in sys.argv:
        return
    defs += ('<linearGradient id="coat" x2="0" y2="1"><stop stop-color="#FFF6DC"/>'
             '<stop offset=".5" stop-color="#FFFEFC"/><stop offset="1" stop-color="#E0C9DE"/></linearGradient>'
             '<linearGradient id="amber" x2="0" y2="1"><stop stop-color="#1D0E1A"/>'
             '<stop offset=".6" stop-color="#A54410"/><stop offset="1" stop-color="#FFD957"/></linearGradient>')
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%d %d %d %d" width="%d" height="%d">\n<defs>\n'
           '<radialGradient id="snout" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="%s"/>'
           '<stop offset="1" stop-color="%s"/></radialGradient>\n<clipPath id="skull"><path d="%s"/></clipPath>\n%s\n</defs>\n%s\n</svg>\n'
           % (VIEW + (SIZE, SIZE) + look["snout"] + (SKULL, defs, body)))
    path = os.path.join(SRC, "momo_face_%s.svg" % name)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(svg)
    shot = render_svg(path, SIZE)
    alpha = shot.getchannel("A")
    if alpha.getextrema()[0] != 0:
        raise SystemExit("Edge did not give a transparent background for " + path)
    edge = 4   # the picture is twice the size here, so this is 2 pixels of the finished face
    sides = [(0, shot.height - edge, shot.width, shot.height), (0, 0, edge, shot.height), (shot.width - edge, 0, shot.width, shot.height)]
    if not off_the_top:
        sides.append((0, 0, shot.width, edge))
    if any(alpha.crop(box).getextrema()[1] for box in sides):
        raise SystemExit("%s spills over the edge of its picture" % name)
    shrink(shot, (SIZE, SIZE)).save(os.path.join(OUT, "momo_face_%s.png" % name), optimize=True)


# ---------------------------------------------------------------- the family's four

def make_grin():
    """Way to go, Momo!"""
    save("grin", momo())


def make_cry():
    """Caught, bumped, or fallen."""
    save("cry", sad_momo())


def flame(x, y, size, turn=0):
    """A little flame standing on (x, y)."""
    return ('<g transform="translate(%g %g) rotate(%g) scale(%g)">' % (x, y, turn, size) +
            shape("M0 2 C-8 2 -9.5 -6 -4.5 -12 C-4 -8 -1.5 -8 -0.5 -17 C5 -12 9.5 -5 6.5 0 C5.5 2 3 2 0 2 Z", "#FF6A1F", 2.2 / size) +
            '<path d="M0.4 0.6 C-4 0.6 -4.6 -3.4 -1.8 -7 C-0.4 -4.6 1.4 -5 1.8 -8.6 C4.8 -4.6 4.2 0.6 0.4 0.6 Z" fill="#FFD84A"/></g>')


def make_toasty():
    """Momo out of the lava: sooty all over, a few flames still going, and a cloud of her own smoke behind her."""
    puffs = [(0, -8, 47)]
    for k in range(11):
        a = k * math.tau / 11 + 0.3
        puffs.append((43 * math.cos(a), -8 + 43 * math.sin(a), 15 + 2 * (k * 7 % 3)))
    smoke = ("".join('<circle cx="%.1f" cy="%.1f" r="%g" fill="none" %s/>' % (x, y, r, line(5, "#9C9CB0")) for x, y, r in puffs) +
             "".join('<circle cx="%.1f" cy="%.1f" r="%g" fill="#C4C4D2"/>' % puff for puff in puffs) +
             "".join('<circle cx="%.1f" cy="%.1f" r="%g" fill="#DADAE4"/>' % (x - 2, y - 3, r * 0.68) for x, y, r in puffs[1:]))
    smudges = ('<ellipse cx="-24" cy="-22" rx="7" ry="4" fill="#83839A" opacity="0.7" transform="rotate(-24 -24 -22)"/>'
               '<ellipse cx="30" cy="-12" rx="5" ry="3.4" fill="#83839A" opacity="0.7"/>')
    flames = flame(-41.5, -49, 1.0, -14) + flame(0, -52, 1.2) + flame(41.5, -49, 1.0, 14) + flame(-39, 6, 0.8, -26)
    face = momo(SOOTY, on_head=smudges, mouth="M-7 25.4 Q-3.4 22 0.6 25 Q4.6 27.6 9 24")
    save("toasty", smoke + face + flames, SOOTY, front=flames)


def make_chilly():
    """Momo out of the freezing water: frozen into a block of ice, blue about the nose."""
    out = [(-38, -68), (38, -68), (64, -8), (37, 52), (-37, 52), (-64, -8)]      # the block, seen corner-on
    inner = [(-26, -50), (26, -50), (44, -9), (25, 34), (-25, 34), (-44, -9)]    # its near face
    tints = (("#FFFFFF", 0.55), ("#BFE8FA", 0.4), ("#8CCDEE", 0.4), ("#7CC0E8", 0.45), ("#A5DAF2", 0.35), ("#FFFFFF", 0.4))
    sides = "".join('<path d="%s" fill="%s" opacity="%g"/>' % (closed([out[i], out[(i + 1) % 6], inner[(i + 1) % 6], inner[i]]), fill, alpha)
                    for i, (fill, alpha) in enumerate(tints))
    edges = "".join(stroke(through([out[i], inner[i]]), "#9ADCF7", 1.6) for i in range(6)) + stroke(closed(inner), "#9ADCF7", 1.6)
    shine = ('<g clip-path="url(#near)"><path d="M-16 -52 L-6 -52 L-38 8 L-48 8 Z" fill="#FFFFFF" opacity="0.5"/>'
             '<path d="M0 -52 L4 -52 L-28 8 L-32 8 Z" fill="#FFFFFF" opacity="0.4"/>'
             '<path d="M30 36 L38 36 L50 12 L46 4 Z" fill="#FFFFFF" opacity="0.3"/></g>')
    glints = (shape(closed(burst(31, -41, 9)), "#FFFFFF", 1.3, "#7CC4EC") + shape(closed(burst(40, -29, 3.6)), "#FFFFFF", 1, "#7CC4EC") +
              shape(closed(burst(-35, 31, 4.4)), "#FFFFFF", 1, "#7CC4EC"))
    face = '<g transform="translate(0 -2) scale(0.86)">%s</g>' % momo(FROZEN, tilt=34, mouth="M-6 26 Q1 21 8 26")
    front = ('<path d="%s" fill="#D8F2FF" opacity="0.3"/>' % closed(out) +
             sides + shine + edges + shape(closed(out), "none", SW, "#4A86C5") + glints)
    body = '<path d="%s" fill="url(#ice)"/>' % closed(out) + face + front
    defs = ('<linearGradient id="ice" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#EEF9FF"/>'
            '<stop offset="1" stop-color="#C2E7FA"/></linearGradient><clipPath id="near"><path d="%s"/></clipPath>' % closed(inner))
    save("chilly", body, FROZEN, defs, front=front)


# ---------------------------------------------------------------- the remaster's five

BOLT = [(0.14, 0), (0.66, 0), (0.42, 0.38), (0.78, 0.38), (0.12, 1), (0.34, 0.54), (0, 0.54)]


def bolt(x, y, size, turn):
    """A lightning bolt `size` tall, with its top left at (x, y)."""
    corners = placed([(px * size, py * size) for px, py in BOLT], x, y, turn)
    return shape(closed(corners), "#FFE23A", 2.6) + stroke(through([corners[0], corners[6], corners[5]]), "#FFF8BE", 1.1)


def spike(x0, y0, x1, y1, width):
    """A hair standing on end: a thin triangle from its root to its tip."""
    length = math.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / length * width / 2, (x1 - x0) / length * width / 2
    return shape(closed([(x0 + nx, y0 + ny), (x1, y1), (x0 - nx, y0 - ny)]), STRIPE, 2.6)


def make_shocked():
    """Momo after a storm cloud: hair on end, eyes like saucers, a wobbly mouth, and lightning all round."""
    hairs = "".join(spike(side * x0, y0, side * x1, y1, 10) for side in (-1, 1)
                    for x0, y0, x1, y1 in ((36, -7, 55, -12), (37, 6, 57, 7), (34, 17, 54, 24)))
    bolts = bolt(-65, -52, 24, -14) + bolt(48, -47, 27, 16) + bolt(43, 34, 19, -8) + bolt(-55, 36, 16, 22)
    sparkles = "".join(sparkle(*spot) for spot in ((-47, -66, 4.2), (30, -67, 3.6), (61, 5, 4), (17, 50, 3.6), (-27, 49, 3.2)))
    face = momo(tilt=16, top=tuft(PLAIN, ON_END), look_of_eyes="saucer", behind=hairs,
                mouth="M-13 22 L-8.5 26.5 L-4 20.5 L0.5 26.5 L5 20.5 L9.5 26.5 L14 22")
    save("shocked", bolts + sparkles + face, front=bolts + sparkles)


def make_dizzy():
    """Momo after the swirly goo: eyes going round and round, tongue out, stars and curls spinning past."""
    stars = "".join(shape(closed(burst(x, y, r, 5, 0.46, turn)), fill, 2)
                    for x, y, r, fill, turn in ((-54, -61, 6.5, "#FF7EB6", -12), (-19, -68, 4.8, "#FFE45C", 10),
                                                (20, -68, 5.8, "#8FF0A4", -8), (54, -60, 5.2, "#7ECBFF", 14),
                                                (60, -27, 6, "#C9A2FF", -10), (-60, -28, 4.8, "#FFB14A", 12)))
    curls = "".join(rope(through(spiral(x, y, r, 2.2, side)), 2, "#B98CFF") for x, y, r, side in ((-57, 7, 7, 1), (58, 9, 6.5, -1)))
    tongue = (shape("M-1.5 24.5 V29.5 A5.3 5.3 0 0 0 9.1 29.5 V24.5 Z", "#F25C8A", 2, PLAIN["lips"]) +
              stroke("M3.8 26.5 V31", PLAIN["lips"], 1.3))
    face = momo(look_of_eyes="spiral", mouth="M-13 23 Q-8 26.4 -3 24.4 Q3 22.4 8 24.6 Q11 26 14 23")
    save("dizzy", stars + curls + '<g transform="rotate(-6)">%s%s</g>' % (face, tongue), front=stars + curls)


def make_soggy():
    """Momo after a dunk in the sea: drops flying, a starfish in her mane, and still up to her chin in it."""
    drops = ""
    for x, y, size, turn in ((-50, 12, 11, 100), (-53, -21, 12.5, 128), (-20, -60, 10, 172), (20, -61, 10.5, -172),
                             (53, -21, 12.5, -128), (50, 12, 11, -100)):
        r = size * 0.36
        arc = [(math.sin(math.radians(a)) * r, size - r - math.cos(math.radians(a)) * r) for a in range(60, 301, 12)]
        shine = placed([(-size * 0.1, size * 0.62)], x, y, turn)[0]
        drops += (shape(closed(placed([(0, 0)] + arc, x, y, turn)), "#7CC4FF", 2.4) +
                  '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#FFFFFF"/>' % (shine[0], shine[1], size * 0.1))
    starfish = shape(closed(burst(1, -41, 12, 5, 0.5, 14)), "#FF8A3C", 2.6)
    for i in range(5):
        for reach in (0.0, 0.42, 0.7):
            spot = placed([(0, -12 * reach)], 1, -41, 14 + i * 72)[0]
            starfish += '<circle cx="%.1f" cy="%.1f" r="1" fill="#FFD2A8"/>' % spot
    # The sea, lapping at her chin.
    crest = [(x, 30 + 2.2 * math.sin(x / 4.6)) for x in range(-50, 51, 2)]
    sea = closed(crest + [(53, 44), (46, 52), (-46, 52), (-53, 44)])
    water = ('<path d="%s" fill="url(#sea)"/>' % sea +
             '<g clip-path="url(#water)">' + stroke(through([(x, y + 2.6) for x, y in crest]), "#8FD4FF", 5.2) +
             stroke(through([(x, y + 1.6) for x, y in crest]), "#FFFFFF", 1.5) +
             "".join(stroke("M%d %g l4 -1.6 l4 1.6 l4 -1.6" % (x, y), "#BFE6FF", 1.2) for x, y in ((-36, 45), (-6, 43), (22, 46))) +
             "</g>" + shape(sea, "none", 3.4))
    defs = ('<linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4FA0FF"/>'
            '<stop offset="1" stop-color="#2466E0"/></linearGradient><clipPath id="water"><path d="%s"/></clipPath>' % sea)
    save("soggy", drops + sad_momo(on_head=starfish, mouth="M-8 23.4 Q1 17 10 23.4") + water,
         defs=defs, front=drops + starfish + water)


def make_stung():
    """Momo after brushing an anemone: a sore red bump, a sticking plaster, and ouch-stars all round."""
    ouches = ""
    for x, y, r, turn in ((-55, -60, 10, 8), (53, -62, 11, -10), (56, 17, 8.5, 16), (-56, 29, 8, -14)):
        ouches += shape(closed(burst(x, y, r, 8, 0.56, turn)), "#FF9A1F", 2.2) + '<path d="%s" fill="#FFE14A"/>' % closed(
            burst(x, y, r * 0.54, 8, 0.56, turn))
    # The bump, throbbing.
    bx, by = 21, -27
    bump = "".join(stroke(through(placed([(0, -9.6), (0, -13.4)], bx, by, a)), "#F0283C", 1.9) for a in (-62, -21, 21, 62))
    bump += shape("M%g %g m-6.4 0 a6.4 6.4 0 1 0 12.8 0 a6.4 6.4 0 1 0 -12.8 0" % (bx, by), "#FF6B81", 2.4)
    bump += '<ellipse cx="%g" cy="%g" rx="2" ry="1.6" fill="#FFD0D8"/>' % (bx - 1.9, by - 2.2)
    # Two sticking plasters, crossed.
    plasters = ""
    for turn in (-38, 38):
        plasters += shape(closed(placed([(-9.6, -2.9), (9.6, -2.9), (9.6, 2.9), (-9.6, 2.9)], 12, 21, turn)), "#F7D2A6", 1.8)
        plasters += '<path d="%s" fill="#FFE9CC"/>' % closed(placed([(-3.1, -2.2), (3.1, -2.2), (3.1, 2.2), (-3.1, 2.2)], 12, 21, turn))
    plasters += "".join('<circle cx="%g" cy="%g" r="0.5" fill="#C98A52"/>' % (12 + dx, 21 + dy)
                        for dx, dy in ((-1.3, -1.3), (1.3, -1.3), (-1.3, 1.3), (1.3, 1.3), (0, 0)))
    save("stung", ouches + sad_momo(on_head=bump, mouth="M-13 26.5 Q-5 20 3 26.5") + plasters,
         front=ouches + bump + plasters)


def make_netted():
    """Momo hauled up by the fishing boat, bundled in its net with her ears poking out."""
    top, bottom = -64.0, 50.0

    def half_width(y):
        u = (y - top) / (bottom - top)
        return 54 * math.sin(math.pi * u ** 1.23) ** 0.55

    ys = [top + (bottom - top) * i / 60 for i in range(61)]
    sack = closed([(-half_width(y), y) for y in ys] + [(half_width(y), y) for y in reversed(ys)])
    cords = " ".join("M%d -170 L%d 170 M%d -170 L%d 170" % (at - 170, at + 170, at + 170, at - 170) for at in range(-198, 199, 22))
    net = '<g clip-path="url(#sack)">%s</g>' % (stroke(cords, INK, 2.2) + stroke(cords, "#DDBD8E", 1))
    defs = ('<clipPath id="sack"><path d="%s"/></clipPath>'
            '<clipPath id="outside"><path d="M-68 -76 H68 V60 H-68 Z %s" clip-rule="evenodd"/></clipPath>' % (sack, sack))
    knot = rope("M0 -80 V-61", 3.4) + '<ellipse cx="0" cy="-61" rx="5.4" ry="4.2" fill="#DDBD8E" %s/>' % line(2.2)
    poking_out = '<g clip-path="url(#outside)">%s</g>' % ears(PLAIN, 44)
    save("netted", sad_momo() + net + rope(sack, 2.8) + poking_out + knot, defs=defs, off_the_top=True,
         front=net + rope(sack, 2.8) + knot)


FACES = dict(grin=make_grin, cry=make_cry, toasty=make_toasty, chilly=make_chilly, shocked=make_shocked, dizzy=make_dizzy,
             soggy=make_soggy, stung=make_stung, netted=make_netted)

if __name__ == "__main__":
    os.makedirs(SRC, exist_ok=True)
    for name in [arg for arg in sys.argv[1:] if arg != "--layers"] or FACES:
        FACES[name]()
    print("wrote faces to", OUT)
