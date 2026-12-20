"""A foldout trail map. The miniature paintings are clipped from one transparent plate."""
from math import sin,cos,pi,hypot
from random import Random
from reportlab.lib.colors import HexColor
from .press import BOARDS, HERE, measure

INK='#40251D'
SEPIA='#8C502C'
ROAD='#AD3224'
SECRET='#165474'
PAPER='#FFECC2'
# plate cell, center, illustration diameter, marginalia
PLACES={
    'meadow':(0,126,349,114,'A leaf on the wind'),
    'volcano':(1,270,364,125,'A tail for a slide'),
    'ice':(2,433,338,128,'Mind the sleepers'),
    'moon':(3,429,111,110,'A long, slow leap'),
    'ruby':(4,607,143,123,'Older than the mine'),
    'sun':(5,793,107,112,'Ride the warm wind'),
    'cloud':(6,956,146,116,'A chorus of wings'),
    'falling':(7,1115,113,111,'Petals rise here'),
    'lavaCave':(8,319,594,124,'Follow the glow'),
    'lavaRun':(9,495,635,125,'Something stirs'),
    'underwaterCave':(10,672,612,123,'Three notes below'),
    'sea':(11,846,629,128,'Two sets of flippers'),
    'beach':(12,611,365,130,'A castle of sand'),
    'jungle':(13,916,352,134,'The trees remember'),
    'home':(14,1105,358,138,'Just in time for Mom')
}
# Each trail is a cubic. Leave enough room for the label below the miniature.
ROUTES={
  ('meadow','volcano'):[(165,354),(199,310),(190,374),(222,363)],
  ('volcano','ice'):[(317,356),(358,385),(338,324),(395,350)],
  ('ice','moon'):[(417,304),(302,222),(352,133),(398,123)],
  ('moon','ruby'):[(469,102),(538,80),(512,150),(561,145)],
  ('ruby','sun'):[(656,140),(703,162),(693,83),(750,109)],
  ('sun','cloud'):[(838,111),(909,65),(870,150),(915,139)],
  ('cloud','falling'):[(1003,140),(1056,167),(1029,77),(1073,107)],
  ('falling','jungle'):[(1075,127),(1024,145),(1064,242),(953,336)],
  ('jungle','home'):[(966,348),(1017,301),(1015,383),(1051,353)],
  ('ruby','beach'):[(658,172),(744,267),(613,249),(611,328)],
  ('beach','sea'):[(657,371),(749,375),(704,539),(831,588)],
  ('ice','lavaCave'):[(388,362),(319,424),(396,488),(302,551)],
  ('lavaCave','lavaRun'):[(369,591),(423,562),(410,647),(447,631)],
  ('lavaRun','underwaterCave'):[(535,630),(587,572),(605,653),(630,613)],
  ('underwaterCave','sea'):[(713,608),(776,562),(754,654),(798,622)],
  ('sea','jungle'):[(892,606),(1003,548),(1099,432),(960,386)]
}
HIDDEN={('ice','lavaCave'),('ruby','sun')}


def miniature(p,cell,x,y,size):
    c=p.pdf
    c.saveState()
    rect=c.beginPath()
    rect.rect(x-size/2,p.h-y-size/2,size,size)
    c.clipPath(rect,stroke=0)
    d=size*4
    c.drawImage(str(HERE/'art/landmarks.png'),x-size*(.5+cell%4),
                p.h-y+size*(.5+cell//4)-d,d,d,mask='auto')
    c.restoreState()


def path(p,coords,ink,w):
    c=p.pdf
    a=c.beginPath()
    a.moveTo(coords[0][0],p.h-coords[0][1])
    for x,y in coords[1:]: a.lineTo(x,p.h-y)
    c.setLineWidth(w)
    c.setStrokeColor(HexColor(ink))
    c.drawPath(a,stroke=1,fill=0)


def star(p,x,y,r,color):
    p.poly([(x+r*(.27 if i%2 else 1)*cos(pi*i/4),y+r*(.27 if i%2 else 1)*sin(pi*i/4))
            for i in range(8)],color)


def terrain(p):
    rng=Random(178)
    c=p.pdf
    c.saveState()
    clip=c.beginPath()
    clip.rect(32,32,1160,728)
    c.clipPath(clip,stroke=0)
    c.linearGradient(0,40,0,p.h-30,[HexColor(s) for s in
        ['#F6DEB0','#FFEBBD','#FFF3CB','#FAE9B8','#C4DBCE']],positions=[0,.35,.57,.73,1])
    # The tidal shelf and the broken edge of the lava bed.
    def coast(x):
        return 543+15*sin(x*.014)+7*sin(x*.032)+4*sin(x*.076)-67*sin(max(0,min(1,(x-482)/277))*pi)
    for j,col in enumerate(['#B9CBAA','#FEF5C2','#91C3BB','#B6D8C9','#D9E2C0']):
        edge=[(530+j*4+25*t+11*sin(t*6.28),780-(780-coast(556)-j*5)*t) for t in (i/80 for i in range(81))]
        edge.extend((x,coast(x)+j*5) for x in range(556,1221,3))
        p.poly(edge+[(1220,780)],col)
        path(p,edge,'#81A69C',.6)
    # Fine hatch lines hug the cliffs instead of forming a regular grid.
    for x in range(20,566,3):
        h=rng.randint(3,25)
        y=500+13*sin(x*.036)+9*cos(x*.014)
        p.line(x,y,x-h*.44,y+h,'#BD9868',.55)
    for j in range(4):
        path(p,[(x,496+13*sin(x*.036)+9*cos(x*.014)+j*2) for x in range(20,566,2)],'#B9986B',.68)
    for i in range(260):
        x=rng.randrange(540,1200)
        y=rng.randrange(505,775)
        if y<coast(x)+21:continue
        path(p,[(x+j,y+1.4*cos(j*.5)) for j in range(0,rng.randint(9,23),2)],'#88B0A4',.58)
    # A sliver of mountain country between shore and canopy.
    for i in range(58):
        x=rng.choice([rng.uniform(27,353),rng.uniform(704,899),rng.uniform(992,1220)])
        y=314+22*sin(x/53)+rng.uniform(-21,15)
        h=rng.uniform(11,35)
        path(p,[(x-h,y),(x-4,y-h*.65),(x,y-h),(x+6,y-h*.59),(x+h,y+7)],'#B79F72',.68)
        for j in range(1,int(h*.64),3):
            p.line(x+j,y-h+j*1.5,x+.28*j,y-h+j*1.66+3,'#B79F72',.55)
    for x,y,n in [(55,356,6),(164,260,5),(511,440,10),(773,382,14),(851,291,9),
                  (1102,471,7),(421,519,5),(422,548,6),(538,257,5)]:
        for i in range(n):
            xx=x+rng.uniform(-28,28)
            yy=y+i*2.7
            r=rng.uniform(3,7)
            p.poly([(xx-r,yy),(xx-r*.3,yy-r),(xx-r*.62,yy-r),(xx,yy-r*2.3),
                    (xx+r,yy)],'#CAD09C','#8C9063',.5)
            p.line(xx,yy-6,xx,yy+3,'#8C9063',.6)
    for i in range(176):
        x=rng.randrange(345,1206)
        y=rng.randrange(26,261)
        if i%6: p.dot(x,y,rng.uniform(.25,1.1),'#CBAC72')
        else: star(p,x,y,rng.uniform(3,7),'#BA9654')
    for x,y in [(352,69),(542,176),(520,69),(706,82),(922,63),(851,225),(1166,234),(89,233),(41,265)]:
        for j in range(3):
            u=x-20*j
            path(p,[(u+k,y+5*j+1.6*sin(k*.11)) for k in range(0,67-9*j,2)],'#B49F73',.77)
    for i in range(3900):
        x=rng.uniform(26,1200)
        y=rng.uniform(20,776)
        p.line(x,y,x+rng.uniform(.25,2),y-.24,rng.choice(['#F6DAA6','#E4CB9F','#FFFBDE']),.4)
    c.restoreState()


def trail(p,curve,hidden=False):
    def sample(t):
        return tuple(sum(f*v for f,v in zip([(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3],coords))
                     for coords in zip(*curve))
    pts=[sample(j/90) for j in range(91)]
    col=SECRET if hidden else ROAD
    path(p,pts,'#FFF3D1',6)
    if hidden:
        p.pdf.setDash([2.2,5.4])
    path(p,pts,col,3.1)
    p.pdf.setDash()
    # Thin ivory outline around each arrow so even a folded, uncoloured
    # copy keeps a direction at every fork.
    x,y=sample(.5)
    a,b=sample(.51)
    dx,dy=a-x,b-y
    length=hypot(dx,dy)
    dx,dy=dx/length,dy/length
    p.poly([(x+u*dx-v*dy,y+v*dx+u*dy) for u,v in [(10,0),(-8,-7),(-5,0),(-8,7)]],
           col,'#FFF2CE',1.05)


def frame(p):
    for d,w,col in [(26,2.4,INK),(30,1,SEPIA),(34,1.1,INK)]:
        p.box(d,d,p.w-d*2,p.h-d*2,None,col,w)
    for x in range(50,1190,16):
        for y in [30,762]:
            p.poly([(x-5,y),(x,y+2),(x+5,y),(x,y-2)],SEPIA)
    for y in range(45,757,16):
        for x in [30,1194]:
            p.poly([(x,y-5),(x+2,y),(x,y+5),(x-2,y)],SEPIA)
    for x in [30,1194]:
        for y in [30,762]:
            p.dot(x,y,12,PAPER,INK,1.6)
            star(p,x,y,11,ROAD)
            p.dot(x,y,2.8,INK)


def compass(p,x,y):
    for r in [72,69,58,54,34]:
        p.dot(x,y,r,PAPER if r==72 else None,SEPIA,1)
    for i in range(72):
        a=i*pi/36
        u,v=cos(a),sin(a)
        r=58 if i%3==0 else 64
        p.line(x+u*r,y+v*r,x+69*u,y+69*v,INK,.77)
    for i in range(16):
        a=i*pi/8
        u,v=cos(a),sin(a)
        radius=[79,38,56,38][i%4]
        t=(x+radius*u,y+radius*v)
        for sign in [-1,1]:
            inner=(x+17*u-sign*8*v,y+17*v+sign*8*u)
            p.poly([(x,y),t,inner],(ROAD if i%4==0 else GREEN) if sign==1 else PAPER,INK,1)
    p.dot(x,y,12,PAPER,INK)
    p.sprig(x,y,1,INK)
    for ch,dx,dy in [('N',0,-86),('E',91,6),('S',0,99),('W',-92,6)]:
        p.text(ch,x+dx,y+dy,18,'F',INK,'center')


GREEN='#18554D'

def title(p):
    x=187
    p.cap('The way home',x,67,SEPIA,'center',13.5,3.9)
    p.text('Momo’s',x,119,55,'F',INK,'center')
    p.text('Adventure',x,164,46,'F',INK,'center')
    p.line(70,184,164,184,SEPIA)
    p.sprig(x,184,1.36)
    p.line(210,184,304,184,SEPIA)
    p.text('A trail map for Leaf Day',x,212,18,'F',GREEN,'center')
    p.ref('dash',150,226,97,73)
    p.cap('Start',124,265,ROAD,'center',11,1.7)
    star(p,126,278,6,ROAD)


def chart(p):
    p.start('map','The way home')
    terrain(p)
    frame(p)
    for link,curve in ROUTES.items(): trail(p,curve,link in HIDDEN)
    for key,(index,x,y,d,note) in PLACES.items():
        miniature(p,index,x,y,d)
        base=y+d*.5+12
        name=BOARDS[key]['title']
        w=measure(name,'F',18.4)+23
        # Hand folded parchment place names.
        for a in (-1,1):
            u=x+a*w/2
            p.poly([(u-9*a,base-13),(u+10*a,base-13),(u+5*a,base-3),(u+10*a,base+6),
                    (u-a*10,base+6)],'#E6B86D',SEPIA,.75)
        p.box(x-w*.5,base-19,w,25,'#FFECCA',SEPIA,.9)
        p.text(name,x,base,18.4,'F',INK,'center')
        p.text(note,x,base+22,14.1,'B',INK,'center')
    title(p)
    compass(p,1084,630)
    p.cap('Field key',139,549,INK,'center',13,2.2)
    p.line(63,562,216,562,SEPIA)
    for i,s in enumerate(['Trail','Secret trail']):
        y=590+27*i
        trail(p,[(61,y),(82,y-7),(93,y+7),(116,y)],i==1)
        p.text(s,130,y+5,15.3,'B',INK)
    miniature(p,15,107,682,77)
    p.text('Grabwell',157,677,16,'F',ROAD)
    p.text('Look out!',157,696,14,'B',INK)
    p.cap('Keep this map out of their hands',145,738,SEPIA,'center',9.4,1)
    p.finish()
