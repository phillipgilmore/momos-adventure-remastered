"""Build the reef and its collision mask. Animals, nets and anemones live in sea.js."""
from math import cos, sin, pi
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
W, H = 9750, 675
# Keep a level bed under the two winches. The middle ridge forces a dive.
FLOOR = [(0,588),(620,612),(1140,561),(1590,602),(2240,590),(2890,542),
         (3440,600),(4300,600),(4730,560),(5200,618),(5640,607),(6120,540),
         (6500,600),(7300,600),(7860,547),(8310,610),(8910,588),(9390,490),(W,429)]
ROOF = [(0,22),(4640,22),(4850,122),(5000,168),(5260,282),(5460,179),
        (5590,212),(5790,71),(5970,22),(W,22)]


def height(profile, x):
    for (l, a), (r, b) in zip(profile, profile[1:]):
        if x < r:
            return round(a + (b-a) * (1-cos(pi*(x-l)/(r-l))) / 2)


def build():
    rng = Random(819)
    art = Image.new("RGBA", (W,H))
    mask = Image.new("RGB", (W,H), "white")
    d, m = ImageDraw.Draw(art), ImageDraw.Draw(mask)
    for x in range(W):
        y, roof = height(FLOOR,x), height(ROOF,x)
        m.line((x,0,x,roof), "black")
        m.line((x,y,x,H), "black")
        # Indigo scalloped basalt gives way to a warm ribbon of sunlit sand.
        d.line((x,y,x,H), "#132652")
        wave = 7*sin(x/36)+3*cos(x/13)+2*sin(x/7)
        for depth, color in [(88,"#263564"),(73,"#254079"),(62,"#25608a"),(54,"#1887a8"),
                             (46,"#33a6b3"),(37,"#83d3c7"),(28,"#e4b477"),(22,"#ffcf85"),
                             (13,"#ffecb2"),(3,"#fffae4")]:
            d.line((x,y,x,y+round(depth*(1+wave/62))),color)
        for i in range(4):
            z = rng.randint(5,72)
            color = rng.choice(["#fff8cc","#f3aa72","#feda8d"] if z<26 else ["#47babe","#2789af","#2c5282"])
            d.line((x,y+z,x+rng.randrange(4),y+z),color)
        if roof > 22:
            for inset, color in [(0,"#41cbd6"),(4,"#268bb2"),(12,"#226290"),(25,"#234574"),(44,"#162957")]:
                d.line((x,0,x,max(0,roof-inset*(1+wave/28))),color)
    # Swim up into the sunlit surface at the jungle roots.
    m.rectangle((9230,23,W-1,115), "#00ff00")
    mask.save(ROOT/"maps"/"sea_block.png", optimize=True)
    art.save(ROOT/"art"/"sea"/"bed.png", optimize=True)


if __name__ == "__main__":
    build()
