"""Generate the Beach foreground from the same runs that build the collision map.

The sky and the keep are separate scrolling layers. Transparent pixels are air.
"""
import math
import random
from PIL import Image, ImageDraw
from build_beach import W, H, ROOT, KEEP_START, KEEP_END, CLIFF, EDGE, runs, shore_top


def paint():
    surface = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(surface)
    rng = random.Random(7912)
    rand = rng.randint
    pick = rng.choice

    def rect(x, y, right, bottom, color):
        d.rectangle((x, y, right, bottom), color)

    def poly(color, *points):
        d.polygon(points, color)

    def disk(x, y, w, h, color):
        d.ellipse((x-w, y-h, x+w, y+h), color)

    def window(x, y, size):
        # Inset lancets. Rounded sand lintels, cool recess, warm reflected light.
        for dx, dy, r, col in [(0, 3, size+7, '#f8b561'), (0, -2, size+6, '#b45b38'),
                                (0, 0, size+2, '#834037'), (2, 3, size, '#512f45'),
                                (3, 8, size-3, '#71394b')]:
            disk(x+dx, y+dy, r, r, col)
            rect(x+dx-r, y+dy, x+dx+r, y+size*2, col)
        rect(x-size-5, y+size*2, x+size+5, y+size*2+3, '#ffcf80')

    def bastion(left, right, y):
        mid = (left+right)//2
        width = right-left
        # Sunlit barrel face tapering up to a projecting gallery.
        for lo, hi, color in [(0, 1, '#9b4736'), (.03,.91,'#bc5b37'), (.05,.77,'#dc7840'),
                              (.06,.59,'#f29847'), (.11,.38,'#ffb355'), (.14,.23,'#ffc865')]:
            a, b = left+int(width*lo), left+int(width*hi)
            poly(color, (a,y), (b,y), (b+int((b-mid)*.18),H), (a+int((a-mid)*.18),H))
        for row in range(y+75, H, 47):
            for _ in range(width//35):
                x = rand(left+4,right-23)
                size = rand(4,22)
                d.line((x,row,x+size,row),pick(['#db8043','#e48b47','#ffb653']),2)
        rect(left,y+24,right-1,y+42,'#9f5037')
        rect(left,y+23,right-1,y+33,'#cc6635')
        for x in range(left+12, right-6, 26):
            poly('#aa4f32',(x-9,y+40),(x+9,y+40),(x+4,y+55),(x-3,y+55))
            poly('#ea9044',(x-8,y+34),(x+7,y+34),(x+1,y+50),(x-5,y+50))
            d.line((x-8,y+36,x-5,y+48),'#ffd075',2)
        for offset in [-.25,0,.25]:
            window(mid+int(offset*width), y+97, 16 if offset == 0 else 11)
        if y < 420:
            for dy, col in [(0,'#a95035'),(6,'#ffb95c'),(9,'#c76034')]:
                rect(left,y+158+dy,right-1,y+163+dy,col)
            for x in range(left+15,right-5,22):
                disk(x,y+150,5,5,'#b65437')
                disk(x-1,y+148,4,4,'#ffde96')
                disk(x-2,y+146,2,1,'#fff7da')
            window(mid,y+267,56)
            for x in range(mid-41,mid+48,14):
                rect(x,y+266,x+3,H,'#542d40')
                rect(x+1,y+266,x+1,H,'#96503b')
            rect(mid-52,y+296,mid+52,y+303,'#4b2e3b')
            for i in range(13):
                a=math.pi*i/12
                x=mid+round(68*math.cos(a))
                z=y+267-round(68*math.sin(a))
                disk(x,z,6,6,'#aa5437')
                disk(x-1,z-2,5,5,'#ffd183')
            for side in (-1,1):
                for k in range(5):
                    x=mid+side*72
                    z=y+280+k*17
                    disk(x,z,5,5,'#b65231')
                    disk(x-1,z-2,4,4,'#ffcd72')

    def rocks(left, right, top):
        for _ in range((right-left)//23+1):
            x = rand(left,right)
            y = rand(top+55,top+105)
            r = rand(16,52)
            a,b = max(left,x-r),min(right-1,x+r)
            poly('#874346',(a,y-4),(x-4,y-r),(b,y-8),(b,y+r),(a,y+r))
            poly('#b96346',(a,y-4),(x-4,y-r),(b,y-8),(x+2,y+3))
            poly('#dc8350',(a,y-4),(x-4,y-r),(x,y-10))
            poly('#9f5045',(a,y-4),(x+2,y+3),(x-12,y+r),(a,y+r))

    def dunes(end):
        # Unbroken layers of warm, darker sand below the windblown surface.
        for x in range(end):
            y = shore_top(x)
            wave = 6*math.sin(x/61) + 3*math.sin(x/21) + 2*math.sin(x/9)
            for depth, color in [(110,'#b95438'),(100,'#c8673d'),(94,'#da753e'),
                                 (88,'#e88a47'),(81,'#dc763d')]:
                d.line((x,y+55,x,y+depth+round(wave)),color)
        for _ in range(end):
            x = rand(0,end-1)
            y = shore_top(x) + rand(70,125)
            d.line((x,y,min(x+rand(1,5),end-1),y),pick(['#eb9845','#bb5e38','#ffc266']))

    def sand(left,right,top,depth):
        # Warm sand lip, wind-carved scallops and a thin wet edge.
        rim = [(x, shore_top(x) if left == 0 else top) for x in range(left, right)]
        for x, y in rim:
            wave = 0.09*math.sin(x/34)+.04*math.sin(x/10)+.02*math.sin(x/6)
            for scale, col in [(1,'#cf743c'),(.89,'#ee9142'),(.70,'#ffb751'),(.45,'#ffd679'),(.21,'#ffebaa')]:
                d.line((x,y,x,y+int(depth*scale*(1+wave))),col)
            d.line((x,y,x,y+3),'#fff7c8')
        for _ in range(int((right-left)*depth/51)):
            x, surface_y = pick(rim)
            y = surface_y+rand(5,depth)
            d.line((x,y,min(right-1,x+pick([0,1,2,4])),y),
                   pick(["#ed9d51","#ffdf88","#ffe7a9","#ffbf59","#ffcf78"]),pick([1,1,1,2]))

    for l, r, top in runs():
        rect(l,top,r-1,H,'#ad5140')
        if l == 0:
            dunes(r)
        elif KEEP_START <= l < KEEP_END:
            bastion(l,r,top)
        elif CLIFF <= l < EDGE:
            rect(l,top,r-1,H,'#89464c')
            for y in range(top+40,H,60):
                poly('#c6704a',(l,y-41),(r-1,y-47),(r-1,y-3),(l+13,y+12),(l,y+6))
                poly('#9f5047',(l+17,y+9),(r-1,y-27),(r-1,y-3),(l+13,y+12))
                d.line((l,y-37,l+2,y-6),'#e38c51',3)
                poly('#de8751',(l+2,y-35),(r-2,y-42),(l+7,y-18))
                poly('#713e4c',(l+17,y+10),(r-1,y-3),(r-1,y+4))
                for _ in range(9):
                    x=rand(l,r-7)
                    disk(x,rand(y-36,y-7),rand(1,4),1,pick(['#b75a45','#e38c51']))
        else:
            rocks(l,r,top)
    for l,r,y in runs():
        depth = 24 if y>=640 else 32 if KEEP_START<=l<KEEP_END else 38 if l>=CLIFF else 74
        sand(l,r,y,depth)
    # Sparse warm grains break up the broad facets in the sunlit masonry.
    for left, right, top in runs():
        if KEEP_START<=left<KEEP_END:
            for _ in range((right-left)*(H-top)//93):
                x = rand(left, right-3)
                y = rand(top+45, H-1)
                if surface.getpixel((x,y))[0] < 145:
                    continue
                color = pick(['#ffc16a','#ffc16a','#d47741','#e18a47'])
                d.line((x,y,x+rand(0,2),y),color)
    return surface


if __name__ == "__main__":
    paint().save(ROOT / "art" / "beach.png", optimize=True)
