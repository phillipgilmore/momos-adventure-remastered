"""The studio pin-up sheets. Each page also works on its own."""
from .press import BOARDS, GREEN, RED, PAPER, INK, measure

def header(p,id,title,section,number,mood):
    p.start(id,title)
    p.box(0,0,p.w,p.h,PAPER)
    p.sprig(39,32,.92)
    p.cap('Momo’s Adventure',56,36)
    p.cap(section,750,36,GREEN,'right')
    p.line(32,47,760,47)
    p.text(title,30,88,31 if id=='bond' else 38,'F',limit=412)
    p.text(mood,760,83,15.5,'B',GREEN,'right',limit=344)
    p.line(32,558,760,558)
    p.cap('Visual development',32,579,RED,size=9)
    p.cap(number,760,579,GREEN,'right',9)


def lineup(p,cast,x,y,width,height):
    step=width/len(cast)
    for i,(asset,caption) in enumerate(cast.items()):
        u=x+i*step
        p.ref(asset,u+5,y,step-10,height)
        p.text(caption,u+step/2,y+height+17,11.2,'B',INK,'center',limit=step-2)


def palette(p,b,x,y,w):
    colors=b['palette'].split()
    step=w/len(colors)
    for i,col in enumerate(colors):
        p.box(x+step*i,y,step-1,15,'#'+col)
        p.text('#'+col,x+step*(i+.5),y+29,9.5,'B',INK,'center',.35)


def board(p,key):
    b=BOARDS[key]
    n=list(BOARDS).index(key)+1
    header(p,key,b['title'],b['chapter'],f'World study   /   {n:02} of {len(BOARDS)}',b['line'])
    p.hero(key,32,104,728)
    p.cap('In the game',32,372)
    p.line(128,368,400,368)
    lineup(p,b['cast'],29,389,375,88)
    p.line(416,366,416,494)
    for y,label,text in [(372,'Light & shape',b['paint']),(444,'In motion',b['play'])]:
        p.cap(label,433,y,RED)
        p.para(text,433,y+16,327,12.1,14.2)
    palette(p,b,32,513,729)
    follow='  /  '.join(BOARDS[t]['title'] for t in b['to'])
    p.text('Onward to '+follow if follow else 'Home for Leaf Day',396,579,11,'B',INK,'center')


def cover(p):
    p.start('wall','The way home')
    p.box(0,0,p.w,p.h,PAPER)
    p.sprig(47,49,1.45)
    p.text('Momo’s Adventure',72,62,38,'F')
    p.cap('The way home   /   Color script',1187,53,GREEN,'right',12)
    p.line(36,79,1188,79)
    # A row is a story grouping. Only the player map encodes connections.
    for i,(key,b) in enumerate(BOARDS.items()):
        x=36+i%3*388
        y=93+i//3*135
        p.hero(key,x,y,376)
        p.box(x+4,y+4,22,17,INK)
        p.text(f'{i+1:02}',x+15,y+16.3,11,'B',PAPER,'center')
        text=b['title']
        w=11+measure(text,'B',12)
        p.box(x+26,y+4,w,17,PAPER)
        p.text(text,x+31,y+16.3,12,'B')
    p.line(36,765,1188,765)


def character(p):
    header(p,'momo','Momo in motion','Character model','Studio guide   /   01','A little courage looks different every time.')
    p.cap('Follow her eyes',32,122)
    lineup(p,{'tear':'Lost','brave':'Decided','dash':'In pursuit','pillow':'Eyes squeezed shut'},32,138,728,108)
    for i,(title,s) in enumerate([
        ('The face leads','Move the ears first. Lower one when she doubts herself. A high chin and a forward ear give her the courage to try.'),
        ('The pillow rule','Close both eyes. Drop the belly, stretch all four legs out and let her bounce once. The little secret is that she thinks it works.'),
        ('A shape to remember','Keep the pink muzzle, dark tuft and plum stripes visible under every costume. Let the gear tell us what this place asks of her.')]):
        x=32+i*248
        p.text(title,x,307,17,'F',GREEN)
        p.para(s,x,329,220,12,15,5)
    p.line(32,405,760,405)
    p.cap('Wardrobe',32,428)
    lineup(p,{'plain':'Meadow','winter':'Ice','space':'Moon','miner':'Mine & lava',
              'shades':'Beach & Sun','scuba':'Both seas','wings':'Cloud'},31,439,730,84)


def plate(p,x,y,scale):
    # Registration and paint match drawGrabwellPlate in js/game.js.
    def mark(points,face,outline=None):
        p.poly([(x+(u-46)*scale,y+(v-31)*scale) for u,v in points],face,outline,scale*2)
    mark([(31,23),(61,23),(59,39),(33,39)],'#51594B','#473644')
    brass='#F7D495'
    p.box(x-2*scale,y-8*scale,4*scale,5*scale,brass)
    p.box(x-7*scale,y-4*scale,14*scale,3*scale,brass)
    claw=[(40,28),(37,30),(35,35),(39,37),(43,34),(40,34),(43,29)]
    mark(claw,brass)
    mark([(92-u,v) for u,v in claw],brass)


def grabwell(p):
    header(p,'grabwell','Grabwell Corp.','Character & prop design','Studio guide   /   02','“See it? Take it!”')
    p.cap('Read the threat in silhouette',32,121)
    rows=[
        ('rookie','Rookie','A long net and a big stride. Let the windup show where he’s about to swing.'),
        ('sleep','Sleeper','A specialist in layers. Wake the ears before the boots when a hoof hits the ice.'),
        ('warden','Warden','Heavy shoulders and a closed visor. Hold a steady watch over the way out.'),
        ('pilot','Rotor scout','Goggles and a net launcher. Mark his aim, then let the jungle spoil the shot.')]
    for i,(key,title,s) in enumerate(rows):
        x=32+i*185
        p.ref(key,x+3,135,156,118)
        p.text(title,x,280,16,'F',RED)
        p.para(s,x,300,164,11.8,14,4)
    p.line(32,365,760,365)
    p.cap('The same hand on every machine',32,389)
    p.para('Stamp the brass claw on cargo, gates and ore carts. Use oxblood on large hulls.',32,410,213,12.5,15,3)
    plate(p,63,474,1.82)
    p.text('Grappler stencil',103,478,11.5,'B')
    lineup(p,{'ship':'Collector','mine':'Ore cart','trawler':'Trawler'},263,386,497,98)
    plate(p,511.5,440,.88)
    plate(p,679,443,1.05)
    palette(p,{'palette':'473644 782135 51594B 985A40 D59760 F7D495'},32,515,729)


def family(p):
    header(p,'bond','Like mother, like daughter','Story & performance','Studio guide   /   03','The first leaf was always for Mom.')
    p.hero('meadow',32,107,358)
    p.hero('home',402,107,358)
    p.para('Momo chases a present. Pip gets to give it to his own mother instead.',32,247,345,13,16,2,'B',GREEN)
    p.para('Mom has spent all day looking for a little face. Leave room in the frame for it to fall out of the sky.',402,247,352,13,16,2,'B',GREEN)
    p.line(32,286,760,286)
    beats=[
        ('mum','Hold steady','Mom lifts her chin for the village. Her gaze drifts past the crowd.'),
        ('oof','Oof!','Stretch Mom into the same flat silhouette Momo uses to hide. Give the joke a beat.'),
        ('pair','Recognition','Let the eyes meet before anyone moves. Keep the villagers still.'),
        ('hug','Home','Close both sets of eyes. Let the cheering and falling leaves begin around them.')]
    for i,(asset,title,s) in enumerate(beats):
        x=32+i*185
        p.ref(asset,x+3,306,161,114)
        p.text(title,x,452,17,'F',GREEN)
        p.para(s,x,475,163,12.2,15.3,5)
