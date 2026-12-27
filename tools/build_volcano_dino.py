"""The long-neck dinosaur at the end of the volcano level, which Momo rides out of the level.

It stands on the grass with its head in the top of the last tree. She climbs the tree, steps onto its head,
slides down its neck and along its back, and its tail flings her off the side of the screen.

The dinosaur has one shape, set out below. Both of these come from it, so what Momo stands on is always
what is in the picture:

    maps/volcano_block.png       the valley, lava channels and the long-neck. The game paints the
                                 banks straight from this map. Clouds and crowns are one-way floors.
    art/sprites/long_neck.png    the dinosaur's pictures, side by side: one for each angle its tail swings to

The game draws the dinosaur itself (drawLongNeck in js/game.js), so that it can move. Its eye and the leaves
in its mouth are not in these pictures: the game draws those too, to blink, look about and chew.
The numbers under `dinoRide` in js/levels.js go with the ones here.

    python tools/build_volcano_dino.py
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REMASTER = os.path.dirname(HERE)
ORIGINAL = os.path.join(os.path.dirname(REMASTER), "momos_adventure")
FAMILY_MAP = os.path.join(ORIGINAL, "block_map3_blacker_5400_675_better.png")
MAP = os.path.join(REMASTER, "maps", "volcano_block.png")
PICTURES = os.path.join(REMASTER, "art", "sprites", "long_neck.png")
PICTURE_SVG = os.path.join(REMASTER, "art", "sprites", "src", "long_neck.%d.svg")

EMPTY, SOLID, EXIT = (255, 255, 255, 255), (0, 0, 0, 255), (0, 255, 0, 255)
SKY = 30          # solid this thin along the top edge of the family's map is the ceiling, not a wall
HILL = 4800       # where the family's last hill began. From here on the ground is level now
GROUND = 483      # the top of that level ground
LAST_CLOUD = 4870 # the last cloud hangs over the start of the hill and ends before here. It stays
EXIT_X = 5374     # the way out: a strip down the right-hand edge of the level

# ---------------------------------------------------------------- the dinosaur's shape

# Everything is in the level's own pixels. It faces left, toward Momo as she arrives.
INK_W = 3                                   # how wide its outline is drawn
HEAD = (4803, 264, 4899, 322)               # a box with rounded ends: the flat top is where she steps on
HEAD_ROUND = 29
# Down the middle of it, from inside its head to the tip of its tail: x, y, and how thick it is there
# (half its thickness). Its top edge is the slide: down the neck, level along the back, up the tail.
BACKBONE = [
    (4872, 296, 20), (4904, 312, 20), (4936, 340, 21.5), (4966, 373, 25.5), (5000, 402, 30.5),
    (5042, 419, 33.5), (5088, 421, 33.5), (5126, 411, 30),
    (5164, 399, 25), (5200, 383, 19.5), (5233, 361, 14.5), (5262, 334, 9.5), (5286, 302, 5),
]
# Legs: the middle, the top, the bottom, and half the width of the haunch, of the shin, and of the foot.
NEAR_LEGS = [(5015, 408, 489, 20, 15.5, 20), (5120, 396, 489, 26, 17, 21.5)]
FAR_LEGS = [(5043, 426, 485, 16, 14, 18), (5092, 426, 485, 16, 14, 18)]

TAIL_ROOT = 7      # the point of the backbone that its tail swings from
# How far up its tail is swung in each picture, in degrees. The game sways it gently through the small ones,
# and whips it up through the big ones as it flings Momo. At 0 it is where the collision map has it.
BENDS = [-4, -3, -2, -1, 0, 1, 2, 3, 4, 9, 16, 23, 30]

# Each picture is drawn as a square of the level, with its corner at PLACE, and then cut down to FRAME:
# the left, top, width and height of the part of the level the dinosaur can ever be in.
PLACE = (4750, 60)
SIDE = 600
FRAME = (4765, 190, 570, 320)


def smooth(points, step=3.0, closed=False):
    """Points about `step` apart along a smooth curve through the given ones (a Catmull-Rom spline)."""
    points = list(points)
    ends = [points[-1]] + points + points[:2] if closed else [points[0]] + points + [points[-1]]
    p = np.array(ends, float)
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        count = max(2, int(math.hypot(c[0] - b[0], c[1] - b[1]) / step))
        for k in range(count):
            t = k / count
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-2])
    return np.array(out)


def backbone(bend=0):
    """The backbone as closely spaced points, and at each one which way is 'up' out of its back.

    `bend` swings its tail up by that many degrees at the tip, and by less and less toward its root."""
    line = smooth(BACKBONE)
    if bend:
        px, py = BACKBONE[TAIL_ROOT][:2]
        root = int(np.argmin(np.hypot(line[:, 0] - px, line[:, 1] - py)))
        tail = line[root:, :2] - (px, py)
        along_tail = np.concatenate(([0], np.cumsum(np.hypot(*np.diff(tail, axis=0).T))))
        turn = np.radians(bend) * (along_tail / along_tail[-1]) ** 1.5
        line[root:, 0] = px + tail[:, 0] * np.cos(turn) + tail[:, 1] * np.sin(turn)
        line[root:, 1] = py - tail[:, 0] * np.sin(turn) + tail[:, 1] * np.cos(turn)
    along = np.gradient(line[:, :2], axis=0)
    along /= np.hypot(along[:, 0], along[:, 1])[:, None]
    up = np.stack([along[:, 1], -along[:, 0]], axis=1)
    return line[:, :2], line[:, 2], up


def strip(inner, outer, start=0, taper=0, bend=0):
    """The part of its body between two depths: 1 is the skin of its back, -1 the skin of its belly.

    It can start some way along the backbone, and widen from nothing over its first `taper` points."""
    middle, thick, up = backbone(bend)
    middle, thick, up = middle[start:], thick[start:], up[start:]
    grow = np.clip(np.arange(len(thick)) / taper, 0, 1) if taper else 1
    a = middle + up * (thick * outer)[:, None]
    b = middle + up * (thick * (outer + (inner - outer) * grow))[:, None]
    return [tuple(p) for p in a] + [tuple(p) for p in b[::-1]]


def circle(cx, cy, r, steps=40):
    return [(cx + r * math.cos(math.tau * i / steps), cy + r * math.sin(math.tau * i / steps)) for i in range(steps)]


def arc(cx, cy, rx, ry, a0, a1, steps=10):
    """Points round part of an oval. Angles are in degrees, 0 pointing right and 90 pointing down."""
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / steps)),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]


def head():
    x0, y0, x1, y1 = HEAD
    r = HEAD_ROUND
    return (arc(x0 + r, y0 + r, r, r, 180, 270) + arc(x1 - r, y0 + r, r, r, 270, 360)
            + arc(x1 - r, y1 - r, r, r, 0, 90) + arc(x0 + r, y1 - r, r, r, 90, 180))


def leg(cx, top, bottom, haunch, shin, foot):
    """A leg: a round haunch at the top, narrowing to the shin, and spreading again into a flat foot."""
    knee = top + haunch * 2.25
    side = [(haunch, top + haunch), (haunch * 0.93, top + haunch * 1.55), (shin, knee), (shin, bottom - 17),
            (foot, bottom - 8), (foot - 3, bottom - 1.5), (foot - 9, bottom)]
    right = [(cx + x, y) for x, y in side]
    left = [(cx - x, y) for x, y in reversed(side)]
    over = arc(cx, top + haunch, haunch, haunch, 200, 340, 4)
    return [tuple(p) for p in smooth(right + left + over, 2.0, closed=True)]


def body_parts(bend=0):
    """The outlines that join up into its head, neck, body and tail, the tail ending in a round tip."""
    middle, thick, _ = backbone(bend)
    return [head(), strip(-1, 1, bend=bend), circle(middle[-1][0], middle[-1][1], thick[-1], 24)]


def all_parts():
    return body_parts() + [leg(*spec) for spec in NEAR_LEGS + FAR_LEGS]


def solid_mask(width, height):
    """True wherever the dinosaur is, out to the outside of its drawn outline."""
    image = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(image)
    for part in all_parts():
        draw.polygon([(x, y) for x, y in part], fill=255)
    return np.asarray(image.filter(ImageFilter.MaxFilter(2 * INK_W + 1))) > 0


# ---------------------------------------------------------------- the collision map

def ground_map():
    """The family's map made ready for the dinosaur, without the dinosaur. The level art is painted from this."""
    out = np.asarray(Image.open(FAMILY_MAP).convert("RGBA")).copy()
    r, g, b, a = (out[..., i].astype(int) for i in range(4))
    solid = (r < 40) & (g < 40) & (b < 40) & (a > 200)

    # Open sky. The family's map has a thin ceiling all along the top, and up on the clouds Momo bumped her
    # head on it in the middle of a leap. Without it she can jump off the top of the screen and come back
    # down, as she can in the other outdoor levels. The wall at the left edge of the level is deeper, and stays.
    for x in np.flatnonzero(solid[0]):
        depth = int(np.argmin(solid[:, x]))
        if 0 < depth <= SKY:
            out[:depth, x] = EMPTY

    # The family's level ended in a long hill up to the way out. The dinosaur stands there now, on level
    # ground: the hill goes, and the ground just before it carries on to the edge of the level.
    for x in range(HILL, out.shape[1]):
        top = GROUND
        while top > 0 and solid[top - 1, x]:
            top -= 1
        out[max(0, top - 3):GROUND, x] = EMPTY     # the hill, and the soft edge it was drawn with
    out[:GROUND, LAST_CLOUD:] = EMPTY              # the old way out at the top of the hill, and stray specks
    out[GROUND:, HILL:] = out[GROUND:, HILL - 5:HILL - 4]
    # The tail flings her off the right-hand side of the screen, and that side is the way out.
    out[:GROUND, EXIT_X:] = EXIT
    return out


def build_map():
    # Each run starts and ends at a vertical bank. Every other segment in
    # the run is walkable. The old ground_map is still used by paint_levels.
    # The extended grazing grounds and launch channel add 900px before
    # the vents. Keep the long-neck artwork in its original local frame.
    extra = 900
    out = np.full((675, 5400 + extra, 4), 255, dtype=np.uint8)
    runs = [
        [(0, 472), (170, 472), (355, 536), (2050, 536)],
        [(2280, 475), (2560, 475)],
        [(2720, 485), (2970, 485)],
        [(2970, 378), (3060, 378), (3130, 352), (3220, 352)],
        [(3360, 428), (3520, 428)],
        [(3690, 442), (3760, 442), (3860, 508), (4110, 508)],
        [(4260, 455), (4380, 455)],
        [(4520, 374), (4640, 374)],
        [(4770, 486), (4930, 486), (5010, 530), (5350, 530), (5510, GROUND), (6300, GROUND)]
    ]
    for bank in runs:
        for (x0, y0), (x1, y1) in zip(bank, bank[1:]):
            for x in range(x0, x1):
                top = round(y0 + (y1 - y0) * (x - x0) / (x1 - x0))
                out[top:, x] = SOLID
    for left, right, height in [(2050, 2280, 578), (2560, 2720, 548), (3220, 3690, 525), (4110, 4770, 565)]:
        gap = out[height:, left:right]
        gap[gap[:, :, 0] == 255] = (255, 0, 0, 255)
    # Only the tail can send her to Ice World. No walk-through green exit.
    out[:, extra:][solid_mask(out.shape[1] - extra, out.shape[0])] = SOLID
    os.makedirs(os.path.dirname(MAP), exist_ok=True)
    Image.fromarray(out).save(MAP)
    print("wrote", MAP)


# ---------------------------------------------------------------- the picture

INK = "#17504A"
SKIN = ("#7FE8C2", "#35B693")        # top of its head down to its feet
FAR_SKIN = ("#2FA487", "#238C74")    # the two legs on its far side
BELLY = ("#FFF6CF", "#F7E3A0")
SPOT = "#2DA98A"
NAIL = "#FFF4D2"


def path(points, more=""):
    d = "M" + " L".join("%.1f,%.1f" % (x, y) for x, y in points) + " Z"
    return '<path d="%s" %s/>' % (d, more)


def spots(bend):
    """Darker patches down its neck, back and tail, on the side nearest the sky."""
    middle, thick, up = backbone(bend)
    out = []
    for k, i in enumerate(range(22, len(middle) - 12, 11)):
        r = thick[i]
        if r < 8:
            break
        depth = (0.52, 0.2, 0.62)[k % 3]
        size = r * (0.30, 0.2, 0.24)[k % 3]
        x, y = middle[i] + up[i] * r * depth
        turn = math.degrees(math.atan2(-up[i][0], up[i][1]))
        out.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" transform="rotate(%.1f %.1f %.1f)"/>'
                   % (x, y, size * 1.25, size * 0.8, turn, x, y))
    return "\n    ".join(out)


def nails(cx, bottom, foot):
    """Three toenails along the front of a foot. It faces left, so the front is the left."""
    return "".join('<path d="M%.1f,%.1f a5,6.5 0 0 1 10,0 Z"/>' % (cx - foot + 2.5 + i * 10.5, bottom - 1.2)
                   for i in range(3))


def picture_svg(bend):
    x0, y0, x1, y1 = HEAD
    body = "\n    ".join(path(part) for part in body_parts(bend))
    near = [leg(*spec) for spec in NEAR_LEGS]
    far = [leg(*spec) for spec in FAR_LEGS]
    start = 14      # the belly colour starts under its chin, not inside its head
    return """<svg xmlns="http://www.w3.org/2000/svg" width="{side}" height="{side}" viewBox="{px} {py} {side} {side}">
  <defs>
    <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1="0" y1="{y0}" x2="0" y2="{ground}">
      <stop offset="0" stop-color="{skin0}"/><stop offset="1" stop-color="{skin1}"/>
    </linearGradient>
    <linearGradient id="far" gradientUnits="userSpaceOnUse" x1="0" y1="430" x2="0" y2="{ground}">
      <stop offset="0" stop-color="{far0}"/><stop offset="1" stop-color="{far1}"/>
    </linearGradient>
    <linearGradient id="belly" gradientUnits="userSpaceOnUse" x1="0" y1="{y0}" x2="0" y2="{ground}">
      <stop offset="0" stop-color="{belly0}"/><stop offset="1" stop-color="{belly1}"/>
    </linearGradient>
    <clipPath id="inside">
    {body}
    </clipPath>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
  <!-- the two legs on its far side -->
  <g fill="url(#far)" stroke="{ink}" stroke-width="{ink_w}">
    {far}
  </g>
  <!-- head, neck, body and tail: first all of them in ink, a little bigger, then all of them in colour on top -->
  <g fill="{ink}" stroke="{ink}" stroke-width="{ink_2w}">
    {body}
  </g>
  <g fill="url(#skin)">
    {body}
  </g>
  <g clip-path="url(#inside)">
    {belly}
    <g fill="{spot}" opacity="0.55">
    {spots}
    </g>
  </g>
  <!-- the two legs on the near side, with their haunches drawn over its body -->
  <g fill="url(#skin)" stroke="{ink}" stroke-width="{ink_w}">
    {near}
  </g>
  <g fill="{nail}" stroke="{ink}" stroke-width="1.6">
    {nails}
  </g>
  <!-- its face, all but its eye -->
  <path d="M{mx0},{my0} Q{mx1},{my1} {mx2},{my2}" fill="none" stroke="{ink}" stroke-width="2.6"/>
  <path d="M{mx2},{my2} q4,-1.5 5,-6" fill="none" stroke="{ink}" stroke-width="2.6"/>
  <ellipse cx="{nx}" cy="{ny}" rx="2.2" ry="3.2" fill="{ink}"/>
  <ellipse cx="{bx}" cy="{by}" rx="9.5" ry="5.5" fill="#FF8DB8" opacity="0.6"/>
  <path d="M{brx0},{bry0} q9,-6 19,-2" fill="none" stroke="{ink}" stroke-width="2.2"/>
  </g>
</svg>
""".format(
        side=SIDE, px=PLACE[0], py=PLACE[1], y0=y0, ground=GROUND + 6, ink=INK, ink_w=INK_W, ink_2w=INK_W * 2,
        skin0=SKIN[0], skin1=SKIN[1], far0=FAR_SKIN[0], far1=FAR_SKIN[1], belly0=BELLY[0], belly1=BELLY[1],
        spot=SPOT, nail=NAIL,
        body=body, far="\n    ".join(path(p) for p in far), near="\n    ".join(path(p) for p in near),
        belly=path(strip(-0.42, -1.2, start, 26, bend), 'fill="url(#belly)"'), spots=spots(bend),
        nails="".join(nails(spec[0], spec[2], spec[5]) for spec in NEAR_LEGS),
        mx0=x0 + 3, my0=y1 - 22, mx1=x0 + 30, my1=y1 - 6, mx2=x0 + 58, my2=y1 - 18,
        nx=x0 + 11, ny=y0 + 20, bx=x0 + 68, by=y1 - 19, brx0=x0 + 40, bry0=y0 + 8)


def build_pictures():
    from make_sprites import render_svg, shrink
    os.makedirs(os.path.dirname(PICTURE_SVG), exist_ok=True)
    left, top = FRAME[0] - PLACE[0], FRAME[1] - PLACE[1]
    sheet = Image.new("RGBA", (FRAME[2] * len(BENDS), FRAME[3]), (0, 0, 0, 0))
    for i, bend in enumerate(BENDS):
        svg_path = PICTURE_SVG % (i + 1)
        with open(svg_path, "w", encoding="utf-8") as handle:
            handle.write(picture_svg(bend))
        shot = shrink(render_svg(svg_path, SIDE), (SIDE, SIDE))
        if shot.getpixel((0, 0))[3] != 0:
            raise SystemExit("Edge did not give a transparent background for " + svg_path)
        frame = shot.crop((left, top, left + FRAME[2], top + FRAME[3]))
        if np.asarray(frame)[..., 3].sum() != np.asarray(shot)[..., 3].sum():
            raise SystemExit("With its tail at %d degrees the dinosaur does not fit in FRAME" % bend)
        sheet.paste(frame, (i * FRAME[2], 0))
    sheet.save(PICTURES)
    print("wrote", PICTURES, "-", len(BENDS), "pictures of", FRAME[2], "x", FRAME[3])


if __name__ == "__main__":
    build_map()
    build_pictures()
