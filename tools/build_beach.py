"""The dry sand, moat, battlements and reef share one silhouette with paint_beach."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
W, H = 7060, 675
EDGE, WATER = 6420, 514
KEEP_START, KEEP_END, CLIFF = 1916, 4180, 5990
# The first run is a single beach rising gently to the moving bridge.
PROFILE = [
    (0, 560), (1620, 646),
    (KEEP_START, 516), (2220, 428), (2510, 350), (2790, 278),
    (3180, 318), (3330, 278), (3700, 346), (3950, 424),
    (KEEP_END, 504), (4330, 560),
    (4570, 648), (5030, 560), (5300, 648), (5860, 560),
    (CLIFF, 544), (6030, 528), (6070, 512), (6110, 496),
    (6150, 480), (6190, 464), (6230, 448), (6270, 432),
    (6310, 416), (6350, 400), (EDGE, H)
]


def shore_top(x):
    t = min(1, max(0, (x - 1200) / 240))
    return PROFILE[0][1] - round(44 * t * t * (3 - 2*t))


def runs():
    for (x, y), (end, _) in zip(PROFILE, PROFILE[1:]):
        yield x, end, y


def build_cells():
    im = Image.new('RGB', (W, H), 'white')
    pen = ImageDraw.Draw(im)
    for x, end, y in runs():
        if x == 0:
            for col in range(end):
                pen.line((col, shore_top(col), col, H - 1), 'black')
        else:
            pen.rectangle((x, y, end - 1, H - 1), 'black')
    pen.rectangle((EDGE, WATER, W - 1, H - 1), '#00ff00')
    return im


if __name__ == '__main__':
    build_cells().save(ROOT / 'maps' / 'beach_block.png')
