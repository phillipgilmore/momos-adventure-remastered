"""Builds the upgraded sprites into art/sprites/.

Mr. Catcher, the tigers, the shark, and the parrots and bats of the Falling
level are redrawn as clean vector cartoons (SVGs kept in art/sprites/src, so
they can be opened and edited in a vector editor). The birds of the Cloud
level are new. Momo has her own builder, tools/build_momo.cjs.

Usage: python tools/make_sprites.py
"""
import math
import os
import random
import subprocess
import tempfile
import time

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "art", "sprites")
SRC = os.path.join(OUT, "src")
EDGE = os.environ.get("CHROMIUM_PATH", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")

# ---------------------------------------------------------------- Mr. Catcher

INK = "#0E2A17"      # outline for the green clothes
SKIN_INK = "#8A4526"
BLACK = "#141414"


def limb(points, color, width, ink=INK):
    """A thick rounded line with an outline: arms and sleeves."""
    d = "M" + " L".join("%g %g" % p for p in points)
    common = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
    return ('<path d="%s" stroke="%s" stroke-width="%g" %s/>' % (d, ink, width + 14, common) +
            '<path d="%s" stroke="%s" stroke-width="%g" %s/>' % (d, color, width, common))


def leg(hip_x, angle, shade):
    return """
  <g transform="rotate(%g %g 384)">
    <rect x="%g" y="362" width="96" height="196" rx="26" fill="url(#pants%s)" stroke="%s" stroke-width="8"/>
    <ellipse cx="%g" cy="566" rx="62" ry="27" fill="url(#shoe)" stroke="%s" stroke-width="8"/>
    <ellipse cx="%g" cy="556" rx="26" ry="8" fill="#FFFFFF" opacity="0.35"/>
  </g>""" % (angle, hip_x, hip_x - 48, shade, INK, hip_x + 16, INK, hip_x + 30)


def catcher_svg(back_leg, front_leg, elbow, hand, net_angle):
    stripes = "".join(
        '<path d="M%g 168 Q%g 292 %g 412" stroke="%s" stroke-width="10" fill="none" stroke-linecap="round"/>'
        % (x, x - 9 + 3 * (i % 2), x + 2, BLACK)
        for i, x in enumerate((137, 167, 197, 227, 257, 287)))
    torso = "M118 192 Q94 292 110 392 Q206 420 306 392 Q322 292 296 192 Q207 160 118 192 Z"
    return """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs>
  <linearGradient id="shirt" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#1D8C3E"/><stop offset="0.4" stop-color="#3CCB63"/><stop offset="1" stop-color="#1E9242"/>
  </linearGradient>
  <linearGradient id="pantsA" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#0C4F25"/><stop offset="0.45" stop-color="#17803B"/><stop offset="1" stop-color="#0E5A2A"/>
  </linearGradient>
  <linearGradient id="pantsB" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#083C1B"/><stop offset="0.45" stop-color="#11652E"/><stop offset="1" stop-color="#0A4520"/>
  </linearGradient>
  <linearGradient id="shoe" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#5BE07A"/><stop offset="1" stop-color="#249C45"/>
  </linearGradient>
  <linearGradient id="hat" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#52DD74"/><stop offset="1" stop-color="#24A248"/>
  </linearGradient>
  <radialGradient id="skin" cx="0.4" cy="0.35" r="0.8">
    <stop offset="0" stop-color="#FFDDB8"/><stop offset="1" stop-color="#F0B488"/>
  </radialGradient>
  <pattern id="mesh" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
    <rect width="44" height="44" fill="#FFFFFF"/>
    <rect x="7" y="7" width="30" height="30" rx="8" fill="#A9D3F8"/>
    <path d="M0 0H44M0 0V44" stroke="#1E1E1E" stroke-width="5"/>
  </pattern>
  <clipPath id="torso"><path d="%(torso)s"/></clipPath>
</defs>

<!-- arm on the far side -->
%(back_arm)s
<circle cx="86" cy="388" r="27" fill="url(#skin)" stroke="%(skin_ink)s" stroke-width="7"/>

%(legs)s

<!-- shirt -->
<path d="%(torso)s" fill="url(#shirt)"/>
<g clip-path="url(#torso)">%(stripes)s
  <ellipse cx="150" cy="262" rx="20" ry="74" fill="#FFFFFF" opacity="0.2"/>
</g>
<path d="%(torso)s" fill="none" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>

<!-- head -->
<circle cx="162" cy="146" r="15" fill="url(#skin)" stroke="%(skin_ink)s" stroke-width="6"/>
<circle cx="216" cy="134" r="64" fill="url(#skin)" stroke="%(skin_ink)s" stroke-width="7"/>
<path d="M170 96 L126 112 L154 122 L122 146 L156 148 L140 174 L176 160 Z" fill="#FFD93A" stroke="#B8860B" stroke-width="6" stroke-linejoin="round"/>
<ellipse cx="282" cy="152" rx="15" ry="12" fill="#F7C49A" stroke="%(skin_ink)s" stroke-width="6"/>
<path d="M228 176 Q254 196 278 174" fill="none" stroke="%(skin_ink)s" stroke-width="7" stroke-linecap="round"/>
<path d="M168 118 L214 124" stroke="%(black)s" stroke-width="8" stroke-linecap="round"/>
<ellipse cx="230" cy="130" rx="27" ry="19" fill="%(black)s"/>
<ellipse cx="277" cy="128" rx="20" ry="17" fill="%(black)s"/>
<path d="M216 124 Q226 114 240 118" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
<path d="M268 122 Q275 115 284 118" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.85"/>

<!-- hat with the mustache badge -->
<path d="M158 98 L158 44 Q158 14 190 14 L262 14 Q294 14 294 44 L294 98 Z" fill="url(#hat)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<ellipse cx="186" cy="46" rx="10" ry="22" fill="#FFFFFF" opacity="0.3"/>
<path d="M226 56 C216 44 200 44 192 54 C186 62 178 58 176 48 C172 70 196 78 212 71 C220 68 224 63 226 59 C228 63 232 68 240 71 C256 78 280 70 276 48 C274 58 266 62 260 54 C252 44 236 44 226 56 Z" fill="%(black)s"/>
<path d="M116 98 Q116 80 140 82 L318 82 Q346 82 344 98 Q342 114 318 114 L140 114 Q116 114 116 98 Z" fill="#2BB250" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="M140 92 L300 92" stroke="#7CEB97" stroke-width="5" stroke-linecap="round" opacity="0.8"/>

<!-- net -->
<g transform="translate(%(hx)g %(hy)g) rotate(%(net)g) scale(0.84)">
  <path d="M84 0 C92 112 142 164 178 164 C214 164 264 112 272 0 Z" fill="url(#mesh)" stroke="%(black)s" stroke-width="8" stroke-linejoin="round"/>
  <ellipse cx="178" cy="0" rx="97" ry="25" fill="#D5E9FB" stroke="%(black)s" stroke-width="15"/>
  <path d="M-34 0 L84 0" stroke="%(black)s" stroke-width="18" stroke-linecap="round"/>
</g>

<!-- arm holding the net -->
%(front_arm)s
<circle cx="%(hx)g" cy="%(hy)g" r="28" fill="url(#skin)" stroke="%(skin_ink)s" stroke-width="7"/>
</svg>
""" % dict(
        torso=torso, stripes=stripes, ink=INK, skin_ink=SKIN_INK, black=BLACK,
        back_arm=limb([(128, 214), (112, 292)], "#1C8A3D", 56) + limb([(108, 318), (90, 372)], "#F2B98C", 34, SKIN_INK),
        legs=leg(152, back_leg, "B") + leg(256, front_leg, "A"),
        front_arm=limb([elbow, (hand[0] - 14, hand[1] - 4)], "#F6C39A", 34, SKIN_INK) +
                  limb([(282, 238), elbow], "#31BD58", 54),
        hx=hand[0], hy=hand[1], net=net_angle)


CATCHER_FRAMES = {
    1: dict(back_leg=5, front_leg=-5, elbow=(300, 322), hand=(368, 372), net_angle=7),
    2: dict(back_leg=19, front_leg=-19, elbow=(318, 300), hand=(380, 300), net_angle=-30),
}


def render_svg(svg_path, size=600, scale=2):
    """Screenshot an SVG with a transparent background using headless Edge. size is a side or (w, h)."""
    width, height = (size, size) if isinstance(size, int) else size
    out = os.path.join(tempfile.mkdtemp(prefix="momo-sprite-"), "shot.png")
    profile = tempfile.mkdtemp(prefix="momo-edge-")
    subprocess.run([
        EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--user-data-dir=" + profile, "--window-size=%d,%d" % (width, height),
        "--force-device-scale-factor=%d" % scale, "--default-background-color=00000000",
        "--screenshot=" + out, "file:///" + svg_path.replace("\\", "/"),
    ], timeout=120, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        if os.path.exists(out) and os.path.getsize(out) > 0:
            break
        time.sleep(0.1)
    return Image.open(out).convert("RGBA")


def shrink(image, size):
    """Downscale without dark fringes around the transparent edge."""
    return image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def save_pair(image, name, frame):
    image.save(os.path.join(OUT, "%sr.%d.png" % (name, frame)))
    image.transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(OUT, "%sl.%d.png" % (name, frame)))


def make_catcher():
    for frame, pose in CATCHER_FRAMES.items():
        svg_path = os.path.join(SRC, "mrcatcher.%d.svg" % frame)
        with open(svg_path, "w", encoding="utf-8") as handle:
            handle.write(catcher_svg(**pose))
        shot = render_svg(svg_path)
        if shot.getextrema()[3][0] != 0:
            raise SystemExit("Edge did not give a transparent background for " + svg_path)
        save_pair(shrink(shot, (200, 200)), "mrcatcher", frame)


# ---------------------------------------------------------------- tigers

FUR_INK = "#40190A"
TIGER_DEFS = """
  <linearGradient id="fur" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#FFAE35"/><stop offset="1" stop-color="#F07C0C"/>
  </linearGradient>
  <linearGradient id="furFar" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#E88A1C"/><stop offset="1" stop-color="#C9640A"/>
  </linearGradient>
  <radialGradient id="face" cx="0.5" cy="0.35" r="0.75">
    <stop offset="0" stop-color="#FFB845"/><stop offset="1" stop-color="#F58410"/>
  </radialGradient>
  <linearGradient id="cream" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE9C8"/>
  </linearGradient>"""


def write_svg(name, body, width, height, defs=""):
    path = os.path.join(SRC, name + ".svg")
    with open(path, "w", encoding="utf-8") as handle:
        handle.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">\n<defs>%s\n</defs>\n%s\n</svg>\n'
                     % (width, height, width, height, defs, body))
    shot = render_svg(path, (width, height))
    if shot.getextrema()[3][0] != 0:
        raise SystemExit("Edge did not give a transparent background for " + path)
    return shrink(shot, (width, height))


def stripe(x, top, bottom, bend, width):
    """A tapered tiger stripe from (x, top) to a point at (x + bend, bottom)."""
    mid = (top + bottom) / 2
    return '<path d="M%g %g Q%g %g %g %g Q%g %g %g %g Z" fill="#17110D"/>' % (
        x, top, x + bend * 1.3, mid, x + bend, bottom, x + bend * 1.3 + width, mid, x + width, top)


def tiger_head(cx, cy, scale=1.0, turn=0.0, asleep=False):
    """The tiger's face, looking at us. Drawn around (0, 0) and then moved into place."""
    ruff = "-90 10 -108 40 -86 38 -98 68 -70 58 -72 86 -40 66"
    if asleep:
        eyes = ('<path d="M-58 -12 Q-40 6 -22 -12" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>'
                '<path d="M22 -12 Q40 6 58 -12" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>' % (FUR_INK, FUR_INK))
        mouth = ('<path d="M0 40 L0 52 M0 52 Q-14 64 -28 54 M0 52 Q14 64 28 54" fill="none" stroke="%s" stroke-width="6" '
                 'stroke-linecap="round"/>' % FUR_INK)
    else:
        eyes = "".join(
            '<ellipse cx="%d" cy="-10" rx="18" ry="20" fill="#FFE85A" stroke="%s" stroke-width="5"/>'
            '<ellipse cx="%d" cy="-8" rx="8" ry="14" fill="#17110D"/><circle cx="%d" cy="-15" r="4.5" fill="#FFFFFF"/>'
            '<path d="M%d -40 L%d -27" stroke="#17110D" stroke-width="11" stroke-linecap="round"/>'
            % (side * 40, FUR_INK, side * 38, side * 38 - 3, side * 66, side * 22) for side in (-1, 1))
        mouth = ('<path d="M-30 52 Q0 84 30 52 Q0 62 -30 52 Z" fill="#8E1F2E" stroke="%s" stroke-width="5" stroke-linejoin="round"/>'
                 '<path d="M-22 55 l6 13 l7 -11 Z M22 55 l-6 13 l-7 -11 Z" fill="#FFFFFF" stroke="%s" stroke-width="2.5" '
                 'stroke-linejoin="round"/>'
                 '<path d="M0 40 L0 52 M0 52 Q-16 60 -32 50 M0 52 Q16 60 32 50" fill="none" stroke="%s" stroke-width="6" '
                 'stroke-linecap="round"/>' % (FUR_INK, FUR_INK, FUR_INK))
    return """
<g transform="translate(%g %g) rotate(%g) scale(%g)">
  <circle cx="-60" cy="-82" r="30" fill="url(#fur)" stroke="%s" stroke-width="8"/>
  <circle cx="60" cy="-84" r="30" fill="url(#fur)" stroke="%s" stroke-width="8"/>
  <circle cx="-60" cy="-80" r="15" fill="#FFE3D0"/><circle cx="60" cy="-82" r="15" fill="#FFE3D0"/>
  <polygon points="%s" fill="url(#cream)" stroke="%s" stroke-width="7" stroke-linejoin="round"/>
  <polygon points="%s" fill="url(#cream)" stroke="%s" stroke-width="7" stroke-linejoin="round" transform="scale(-1 1)"/>
  <ellipse cx="0" cy="0" rx="100" ry="92" fill="url(#face)" stroke="%s" stroke-width="8"/>
  <ellipse cx="0" cy="46" rx="58" ry="40" fill="url(#cream)"/>
  <ellipse cx="-40" cy="-10" rx="27" ry="27" fill="#FFF6E6" opacity="0.9"/><ellipse cx="40" cy="-10" rx="27" ry="27" fill="#FFF6E6" opacity="0.9"/>
  <path d="M0 -90 L-9 -50 L9 -50 Z M-30 -84 L-32 -54 L-19 -52 Z M30 -84 L32 -54 L19 -52 Z" fill="#17110D"/>
  <path d="M-96 -12 L-64 -4 L-94 6 Z M-90 22 L-62 22 L-84 38 Z M96 -12 L64 -4 L94 6 Z M90 22 L62 22 L84 38 Z" fill="#17110D"/>
  %s
  <path d="M-18 22 L18 22 L0 42 Z" fill="#F2788C" stroke="%s" stroke-width="5" stroke-linejoin="round"/>
  %s
  <circle cx="-34" cy="44" r="2.6" fill="%s"/><circle cx="-44" cy="52" r="2.6" fill="%s"/>
  <circle cx="34" cy="44" r="2.6" fill="%s"/><circle cx="44" cy="52" r="2.6" fill="%s"/>
</g>""" % (cx, cy, turn, scale, FUR_INK, FUR_INK, ruff, FUR_INK, ruff, FUR_INK, FUR_INK, eyes, FUR_INK, mouth,
           FUR_INK, FUR_INK, FUR_INK, FUR_INK)


def tiger_leg(px, angle, far):
    """One leg hanging from (px, 250), swung by `angle` degrees, with its paw kept on the ground."""
    drop = 224 * (1 - math.cos(math.radians(angle)))
    fill = "furFar" if far else "fur"
    bars = "".join('<path d="M%g %d q34 16 64 0" fill="none" stroke="#17110D" stroke-width="10" stroke-linecap="round"/>'
                   % (px - 32, y) for y in (318, 362, 406))
    return """
<g transform="translate(0 %g) rotate(%g %g 250)">
  <rect x="%g" y="222" width="76" height="256" rx="34" fill="url(#%s)" stroke="%s" stroke-width="8"/>
  %s
  <ellipse cx="%g" cy="474" rx="52" ry="25" fill="url(#cream)" stroke="%s" stroke-width="8"/>
  <path d="M%g 470 v16 M%g 470 v16" stroke="%s" stroke-width="5" stroke-linecap="round"/>
</g>""" % (drop, angle, px, px - 38, fill, FUR_INK, bars, px + 14, FUR_INK, px + 14, px + 36, FUR_INK)


def tiger_svg(swing):
    torso = "M62 205 C56 120 170 92 300 100 C400 104 470 120 492 200 C500 280 430 318 300 322 C170 326 70 300 62 205 Z"
    tail = "M84 196 C34 176 14 112 34 62 C46 30 84 26 92 54"
    rng = random.Random(7)
    stripes = ""
    for i, x in enumerate(range(96, 420, 34)):
        if i % 3 == 2:
            stripes += stripe(x, 330, 232 + rng.uniform(-14, 14), rng.uniform(-10, 10), 17)
        else:
            stripes += stripe(x, 90, 208 + rng.uniform(-26, 30), rng.uniform(-16, 12), rng.uniform(17, 24))
    body = """
<path d="%(tail)s" fill="none" stroke="%(ink)s" stroke-width="38" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="#F58A14" stroke-width="24" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="#17110D" stroke-width="24" stroke-dasharray="11 24" stroke-dashoffset="-8"/>
%(far)s
<clipPath id="torso"><path d="%(torso)s"/></clipPath>
<path d="%(torso)s" fill="url(#fur)"/>
<g clip-path="url(#torso)">
  <ellipse cx="280" cy="338" rx="200" ry="48" fill="url(#cream)"/>
  %(stripes)s
  <ellipse cx="250" cy="128" rx="150" ry="16" fill="#FFFFFF" opacity="0.22"/>
</g>
<path d="%(torso)s" fill="none" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
%(near)s
%(head)s""" % dict(
        tail=tail, ink=FUR_INK, torso=torso, stripes=stripes,
        far=tiger_leg(182, -swing, True) + tiger_leg(432, swing, True),
        near=tiger_leg(140, swing, False) + tiger_leg(390, -swing, False),
        head=tiger_head(478, 150))
    return body


def leaf_bed(seed, top, bottom, width=600, front=False):
    """A bed of jungle leaves in the same greens as the level's tree tops."""
    rng = random.Random(seed)
    out = []
    x = -20
    bumps = []
    while x < width + 20:
        r = rng.uniform(34, 56)
        bumps.append((x, top + r * 0.9 + rng.uniform(-8, 10), r))
        x += r * rng.uniform(0.9, 1.3)
    for cx, cy, r in bumps:
        out.append('<circle cx="%g" cy="%g" r="%g" fill="#125F2C"/>' % (cx, cy, r + 5))
    out.append('<rect x="-10" y="%g" width="%d" height="%g" fill="#1F8A3E"/>' % (top + 40, width + 20, bottom - top))
    for cx, cy, r in bumps:
        out.append('<circle cx="%g" cy="%g" r="%g" fill="#1F8A3E"/>' % (cx, cy, r))
    for cx, cy, r in bumps:
        out.append('<circle cx="%g" cy="%g" r="%g" fill="#35B24E"/>' % (cx - r * 0.04, cy - r * 0.12, r * 0.86))
    for _ in range(46 if front else 70):
        lx, ly = rng.uniform(0, width), rng.uniform(top + 14, bottom - 6)
        out.append('<ellipse cx="%g" cy="%g" rx="%g" ry="%g" transform="rotate(%g %g %g)" fill="%s" stroke="#125F2C" stroke-width="2.5"/>'
                   % (lx, ly, rng.uniform(13, 22), rng.uniform(6, 9), rng.uniform(-70, 20), lx, ly,
                      rng.choice(("#62D45A", "#A8F070", "#8CE868", "#38C9A0", "#C9F78A"))))
    return "".join(out)


def sleeping_tiger_svg(snores):
    body_path = "M36 404 C4 300 70 196 206 166 C330 140 452 176 488 268 C512 336 486 414 404 424 L84 428 Z"
    tail = "M70 410 C24 436 52 478 150 472 C214 468 250 452 292 458"
    rng = random.Random(11)
    stripes = ""
    for i, x in enumerate(range(70, 420, 36)):
        stripes += stripe(x, 130, 300 + rng.uniform(-36, 30), rng.uniform(-26, 6), rng.uniform(20, 28))
    zs = "".join('<text x="%d" y="%d" font-family="Verdana, Arial, sans-serif" font-size="%d" font-weight="bold" font-style="italic" '
                 'fill="#FFFFFF" stroke="#1B2A6B" stroke-width="5" paint-order="stroke" stroke-linejoin="round">Z</text>'
                 % spot for spot in snores)
    return """
%(back)s
<clipPath id="lying"><path d="%(body)s"/></clipPath>
<path d="%(body)s" fill="url(#fur)"/>
<g clip-path="url(#lying)">
  %(stripes)s
  <ellipse cx="240" cy="190" rx="170" ry="18" fill="#FFFFFF" opacity="0.2"/>
</g>
<path d="%(body)s" fill="none" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="M150 428 C96 380 110 290 190 262 C262 240 318 290 316 350" fill="none" stroke="%(ink)s" stroke-width="8" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="%(ink)s" stroke-width="38" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="#F58A14" stroke-width="24" stroke-linecap="round"/>
<path d="%(tail)s" fill="none" stroke="#17110D" stroke-width="24" stroke-dasharray="11 24"/>
<circle cx="292" cy="458" r="14" fill="#FFFFFF" stroke="%(ink)s" stroke-width="6"/>
<ellipse cx="372" cy="446" rx="58" ry="27" fill="url(#cream)" stroke="%(ink)s" stroke-width="8"/>
<ellipse cx="486" cy="452" rx="56" ry="26" fill="url(#cream)" stroke="%(ink)s" stroke-width="8"/>
<path d="M352 444 v16 M378 444 v18 M470 450 v16 M496 450 v16" stroke="%(ink)s" stroke-width="5" stroke-linecap="round"/>
%(head)s
%(front)s
%(zs)s""" % dict(back=leaf_bed(21, 300, 500), front=leaf_bed(22, 452, 500, front=True), body=body_path, stripes=stripes,
                 ink=FUR_INK, tail=tail, head=tiger_head(438, 336, 1.04, 10, asleep=True), zs=zs)


SNORES = {
    1: [(538, 112, 46)],
    2: [(486, 96, 62), (548, 126, 44)],
    3: [(432, 78, 78), (510, 96, 60), (566, 126, 44)],
}


def make_tigers():
    for frame, swing in ((1, 17), (2, -17)):
        save_pair(write_svg("tiger.%d" % frame, tiger_svg(swing), 600, 500, TIGER_DEFS), "tiger_", frame)
    for frame, snores in SNORES.items():
        image = write_svg("big_tiger.%d" % frame, sleeping_tiger_svg(snores), 600, 500, TIGER_DEFS)
        image.save(os.path.join(OUT, "big_tiger_r.%d.png" % frame))


# ---------------------------------------------------------------- shark

SHARK_INK = "#262B38"
SHARK_DEFS = """
  <linearGradient id="hide" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#7E8794"/><stop offset="0.22" stop-color="#C5CCD6"/><stop offset="0.4" stop-color="#9AA2AE"/>
    <stop offset="1" stop-color="#B9C0CA"/>
  </linearGradient>
  <linearGradient id="fin" x1="0" x2="1" y1="0" y2="1">
    <stop offset="0" stop-color="#A9B1BD"/><stop offset="1" stop-color="#7C8592"/>
  </linearGradient>
  <linearGradient id="flipper" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE6F2"/>
  </linearGradient>
  <radialGradient id="star" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.9"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>"""


def shark_svg(mouth_open):
    back = "M594 140 C556 94 450 66 330 66 C210 68 130 112 78 164 C130 232 230 288 350 288 "
    if mouth_open:
        body = back + "C440 288 520 262 566 226 L512 178 Z"
        upper = "".join("M%g %g l-1.8 14 l-11.8 -7.7 Z " % (586 - i * 17, 143.7 + i * 7.9) for i in range(4))
        lower = "".join("M%g %g l13.5 -4.2 l-2.5 13.9 Z " % (520 + i * 12, 186 + i * 10.6) for i in range(4))
        mouth = ('<path d="M594 140 L512 178 L566 226" fill="none" stroke="%s" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>'
                 '<path d="%s%s" fill="#FFFFFF" stroke="%s" stroke-width="3" stroke-linejoin="round"/>'
                 % (SHARK_INK, upper, lower, SHARK_INK))
    else:
        body = back + "C470 288 580 236 594 140 Z"
        zig = "M506 208 " + " ".join("l%g %g" % (10.5, 9 if i % 2 == 0 else -17) for i in range(8))
        mouth = ('<path d="M500 196 Q548 208 590 164 L586 188 Q548 234 506 218 Z" fill="#FFFFFF" stroke="%s" stroke-width="5" stroke-linejoin="round"/>'
                 '<clipPath id="grin"><path d="M500 196 Q548 208 590 164 L586 188 Q548 234 506 218 Z"/></clipPath>'
                 '<path d="%s" fill="none" stroke="%s" stroke-width="4" stroke-linejoin="round" clip-path="url(#grin)"/>'
                 % (SHARK_INK, zig, SHARK_INK))
    rays = "".join('<path d="M190 174 L%g %g L%g %g Z" fill="%s"/>' % (
        190 + 330 * math.cos(math.radians(a)), 174 + 330 * math.sin(math.radians(a)),
        190 + 330 * math.cos(math.radians(a + 15)), 174 + 330 * math.sin(math.radians(a + 15)),
        "#FFF4B0" if (a // 15) % 2 else "#FFFAD6") for a in range(0, 360, 15))
    patch = "40,172 150,58 322,62 392,172 322,292 140,292"
    return """
<clipPath id="body"><path d="%(body)s"/></clipPath>
<clipPath id="patch"><polygon points="%(patch)s"/></clipPath>
<path d="M92 168 L8 36 L50 162 L10 292 L96 180 Z" fill="url(#fin)" stroke="%(ink)s" stroke-width="7" stroke-linejoin="round"/>
<path d="M372 76 Q304 44 262 4 Q264 46 240 80 Z" fill="url(#fin)" stroke="%(ink)s" stroke-width="7" stroke-linejoin="round"/>
<path d="%(body)s" fill="url(#hide)"/>
<g clip-path="url(#body)">
  <g clip-path="url(#patch)">%(rays)s<circle cx="190" cy="174" r="64" fill="url(#star)"/></g>
  <polygon points="%(patch)s" fill="none" stroke="#E9DE9A" stroke-width="4" stroke-linejoin="round"/>
  <path d="M80 276 Q330 330 594 214 L594 300 L80 300 Z" fill="#FFFFFF" opacity="0.3"/>
</g>
<path d="%(body)s" fill="none" stroke="%(ink)s" stroke-width="7" stroke-linejoin="round"/>
<path d="M378 184 Q324 148 282 130 Q268 188 294 242 Q340 214 378 184 Z" fill="url(#flipper)" stroke="%(ink)s" stroke-width="8" stroke-linejoin="round"/>
<path d="M406 170 q-8 20 0 40 M424 168 q-8 20 0 40 M442 166 q-8 20 0 40" fill="none" stroke="%(ink)s" stroke-width="5" stroke-linecap="round"/>
<circle cx="482" cy="124" r="31" fill="#FFFFFF" stroke="%(ink)s" stroke-width="5"/>
<circle cx="486" cy="126" r="24" fill="#15161C"/>
<circle cx="494" cy="116" r="9" fill="#FFFFFF"/><circle cx="477" cy="135" r="4.5" fill="#FFFFFF" opacity="0.85"/>
%(mouth)s""" % dict(body=body, ink=SHARK_INK, rays=rays, mouth=mouth, patch=patch)


def make_shark():
    for frame, mouth_open in ((1, True), (2, False)):
        save_pair(write_svg("shark.%d" % frame, shark_svg(mouth_open), 600, 300, SHARK_DEFS), "shark_", frame)


# ---------------------------------------------------------------- birds

BIRD_INK = "#33334A"
BIRD_CELL = 96
BIRD_COLORS = (("#9AD8FF", "#3F8FEA", "#EAF6FF"), ("#FFB6D6", "#F0649E", "#FFEAF3"), ("#FFEC86", "#F5B11E", "#FFF9D8"))
BIRD_WINGS = (55, 15, -30, 15)   # one wing beat: up, level, down, level


def bird_svg(color, wing):
    """One chubby little bird flying to the right. `color` picks its gradient; a positive `wing` lifts the wing."""
    dark, belly = BIRD_COLORS[color][1], BIRD_COLORS[color][2]
    line = 'stroke="%s" stroke-width="3.4" stroke-linejoin="round"' % BIRD_INK
    return """
<path d="M26 52 L5 42 L12 55 L3 65 L27 62 Z" fill="%(dark)s" %(line)s/>
<path d="M50 31 Q46 19 54 14 Q54 22 60 19 Q58 27 58 32 Z" fill="%(dark)s" %(line)s/>
<ellipse cx="49" cy="52" rx="27" ry="23" fill="url(#bird%(color)d)" %(line)s/>
<ellipse cx="55" cy="63" rx="15" ry="8.5" fill="%(belly)s" opacity="0.9"/>
<path d="M73 45 L90 52 L73 59 Z" fill="#FFA62B" %(line)s/>
<ellipse cx="67" cy="56" rx="4.5" ry="3" fill="#FF7FAE" opacity="0.75"/>
<circle cx="63" cy="45" r="5" fill="#1B1B28"/><circle cx="61.4" cy="43.2" r="1.9" fill="#FFFFFF"/>
<g transform="rotate(%(wing)g 44 52)">
  <path d="M46 52 C36 39 16 38 7 47 C17 62 36 63 46 52 Z" fill="%(dark)s" %(line)s/>
  <path d="M38 51 C30 45 20 45 14 48" fill="none" stroke="%(belly)s" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
</g>""" % dict(dark=dark, belly=belly, line=line, color=color, wing=wing)


def make_birds():
    """One sheet, art/sprites/birds.png: the four pictures of a wing beat across, one row for each colour."""
    defs = "".join(
        '<linearGradient id="bird%d" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="%s"/>'
        '<stop offset="1" stop-color="%s"/></linearGradient>' % (i, light, dark)
        for i, (light, dark, _) in enumerate(BIRD_COLORS))
    cells = "".join(
        '<svg x="%d" y="%d" width="%d" height="%d" viewBox="0 0 96 96">%s</svg>' % (
            col * BIRD_CELL, row * BIRD_CELL, BIRD_CELL, BIRD_CELL, bird_svg(row, wing))
        for row in range(len(BIRD_COLORS)) for col, wing in enumerate(BIRD_WINGS))
    sheet = write_svg("birds", cells, BIRD_CELL * len(BIRD_WINGS), BIRD_CELL * len(BIRD_COLORS), defs)
    sheet.save(os.path.join(OUT, "birds.png"), optimize=True)


# ---------------------------------------------------------------- parrots and bats

# Both look straight at us, as the family drew them: a grumpy green parrot with rainbow
# feathers and a round purple bat with rainbow ears. They are drawn very small in the game
# (40 pixels), so everything is big and bold.
RAINBOW = ("#FF6FB5", "#FFE14A", "#4FD8FF")
PARROT_INK = "#0E4A1E"
BAT_INK = "#24104F"
FLYER_DEFS = """
  <radialGradient id="parrot" cx="0.42" cy="0.32" r="0.8">
    <stop offset="0" stop-color="#7CF268"/><stop offset="0.55" stop-color="#34D14A"/><stop offset="1" stop-color="#149A3A"/>
  </radialGradient>
  <radialGradient id="bat" cx="0.42" cy="0.32" r="0.8">
    <stop offset="0" stop-color="#9A78FF"/><stop offset="0.55" stop-color="#6B3FF0"/><stop offset="1" stop-color="#4420B4"/>
  </radialGradient>
  <linearGradient id="ear" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#FF6FB5"/><stop offset="0.5" stop-color="#FFE14A"/><stop offset="1" stop-color="#4FD8FF"/>
  </linearGradient>"""


def both_sides(shape):
    """The shape as drawn for the left side, and again mirrored for the right."""
    return shape + '<g transform="translate(300 0) scale(-1 1)">%s</g>' % shape


def parrot_svg(wing):
    """`wing` is how far the wings are lifted, in degrees."""
    line = 'stroke="%s" stroke-width="8" stroke-linejoin="round"' % PARROT_INK
    feathers = "".join(
        '<ellipse cx="46" cy="168" rx="36" ry="15" fill="%s" %s transform="rotate(%g 84 168)"/>' % (color, line, wing + turn)
        for color, turn in zip(RAINBOW, (-34, -4, 26)))
    tail = "".join(
        '<ellipse cx="150" cy="258" rx="15" ry="33" fill="%s" %s transform="rotate(%g 150 232)"/>' % (color, line, turn)
        for color, turn in zip(RAINBOW, (30, -30, 0)))
    eye = ('<circle cx="113" cy="148" r="31" fill="#FFFFFF" %s/><circle cx="120" cy="154" r="18" fill="#F0283C"/>'
           '<circle cx="122" cy="156" r="10" fill="#14141C"/><circle cx="116" cy="148" r="4.5" fill="#FFFFFF"/>'
           '<path d="M70 112 L142 132" stroke="%s" stroke-width="15" stroke-linecap="round"/>' % (line, PARROT_INK))
    return """
%(tail)s
<path d="M124 248 l-12 20 M124 248 l2 22 M176 248 l12 20 M176 248 l-2 22" stroke="#FF9A1F" stroke-width="9" stroke-linecap="round"/>
%(wings)s
<path d="M132 84 Q124 52 142 40 Q144 56 152 34 Q160 54 164 40 Q178 54 168 86 Z" fill="#34D14A" %(line)s/>
<ellipse cx="150" cy="166" rx="90" ry="92" fill="url(#parrot)" %(line)s/>
<ellipse cx="150" cy="218" rx="52" ry="32" fill="#C6FF9E" opacity="0.55"/>
%(eyes)s
<path d="M126 176 Q150 160 174 176 Q172 212 150 226 Q128 212 126 176 Z" fill="#FFD23C" stroke="#A8620B" stroke-width="7" stroke-linejoin="round"/>
<path d="M132 190 Q150 200 168 190" fill="none" stroke="#A8620B" stroke-width="5" stroke-linecap="round"/>""" % dict(
        tail=tail, wings=both_sides(feathers), line=line, eyes=both_sides(eye))


def bat_svg(wing):
    """`wing` is how far the wings are lifted, in degrees."""
    line = 'stroke="%s" stroke-width="8" stroke-linejoin="round"' % BAT_INK
    one_wing = ('<g transform="rotate(%g 96 170)"><path d="M100 150 C78 116 44 108 18 126 C32 134 38 146 34 160 C48 154 58 162 '
                '58 176 C70 170 80 178 82 192 C90 186 98 186 106 190 Z" fill="#5A2FD8" %s/>'
                '<path d="M96 160 L36 150 M98 168 L60 172" stroke="%s" stroke-width="5" stroke-linecap="round" opacity="0.6"/></g>'
                % (wing, line, BAT_INK))
    ear = ('<path d="M92 116 L62 22 L150 92 Z" fill="#6B3FF0" %s/><path d="M96 98 L76 50 L124 88 Z" fill="url(#ear)"/>' % line)
    eye = ('<circle cx="114" cy="160" r="31" fill="#FFF04A" %s/><circle cx="121" cy="165" r="18" fill="#FF5FC8"/>'
           '<circle cx="123" cy="167" r="10" fill="#14141C"/><circle cx="117" cy="159" r="4.5" fill="#FFFFFF"/>' % line)
    return """
%(wings)s
%(ears)s
<ellipse cx="128" cy="266" rx="18" ry="11" fill="#4420B4" %(line)s/><ellipse cx="172" cy="266" rx="18" ry="11" fill="#4420B4" %(line)s/>
<path d="M128 88 L136 58 L148 78 L158 52 L168 80 L176 62 L180 92 Z" fill="#6B3FF0" %(line)s/>
<circle cx="150" cy="174" r="92" fill="url(#bat)" %(line)s/>
%(eyes)s
<ellipse cx="150" cy="200" rx="9" ry="6" fill="%(ink)s"/>
<path d="M116 214 Q150 246 184 214" fill="none" stroke="%(ink)s" stroke-width="8" stroke-linecap="round"/>
<path d="M128 224 L137 252 L147 231 Z M153 231 L163 252 L172 224 Z" fill="#FFFFFF" stroke="%(ink)s" stroke-width="5" stroke-linejoin="round"/>""" % dict(
        wings=both_sides(one_wing), ears=both_sides(ear), eyes=both_sides(eye), line=line, ink=BAT_INK)


def make_flyers():
    """Two pictures each, wings up and wings down: art/sprites/parrot.1.png and so on."""
    frames = (("parrot", 1, parrot_svg(22)), ("parrot", 2, parrot_svg(-26)),
              ("bat", 1, bat_svg(20)), ("bat", 2, bat_svg(-16)))
    for name, frame, body in frames:
        image = write_svg("%s.%d" % (name, frame), body, 300, 300, FLYER_DEFS)
        if max(image.getchannel("A").crop(box).getextrema()[1] for box in ((0, 0, 300, 2), (0, 298, 300, 300), (0, 0, 2, 300), (298, 0, 300, 300))):
            raise SystemExit("%s.%d spills over the edge of its picture" % (name, frame))
        shrink(image, (200, 200)).save(os.path.join(OUT, "%s.%d.png" % (name, frame)))


if __name__ == "__main__":
    os.makedirs(SRC, exist_ok=True)
    wanted = __import__("sys").argv[1:]
    makers = dict(catcher=make_catcher, tigers=make_tigers, shark=make_shark, birds=make_birds, flyers=make_flyers)
    for name in wanted or makers:
        makers[name]()
    print("wrote sprites to", OUT)
