"""The dry sand, moat, battlements and reef share one silhouette with paint_beach."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
W, H = 6540, 675
EDGE, WATER = 5900, 514
# Each pair starts a horizontal run. The bridge is a moving one-way floor in JS.
PROFILE = [
    (0, 560), (408, 552), (664, 560), (894, 548), (1112, 560),
    (1300, 546), (1370, 530), (1440, 516), (1620, 646),
    (1916, 516), (2220, 428), (2510, 350), (2790, 278),
    (3180, 346), (3430, 424), (3660, 504), (3810, 560),
    (4050, 648), (4510, 560), (4780, 648), (5340, 560),
    (5470, 544), (5510, 528), (5550, 512), (5590, 496),
    (5630, 480), (5670, 464), (5710, 448), (5750, 432),
    (5790, 416), (5830, 400), (EDGE, H)
]


def runs():
    for (x, y), (end, _) in zip(PROFILE, PROFILE[1:]):
        yield x, end, y


def build_cells():
    im = Image.new('RGB', (W, H), 'white')
    pen = ImageDraw.Draw(im)
    for x, end, y in runs():
        pen.rectangle((x, y, end - 1, H - 1), 'black')
    pen.rectangle((EDGE, WATER, W - 1, H - 1), '#00ff00')
    return im


if __name__ == '__main__':
    build_cells().save(ROOT / 'maps' / 'beach_block.png')
