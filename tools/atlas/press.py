"""Shared type, artwork and drawing primitives. Coordinates in points from the top left."""
import json
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

HERE = Path(__file__).resolve().parent
BOARDS = json.loads((HERE / 'boards.json').read_text(encoding='utf-8'))
LETTER = 792, 612
POSTER = 1224, 792
INK, GREEN, RED = '#302138', '#175653', '#A6362E'
PAPER, GOLD, HAIR = '#FFFBF1', '#E4A32E', '#CCBFA8'
for name, file in [('F','Fraunces'),('R','SourceSans3-Regular'),('B','SourceSans3-Bold')]:
    pdfmetrics.registerFont(TTFont(name, str(HERE / 'fonts' / (file + '.ttf'))))


def measure(s, face, size, spacing=0):
    return pdfmetrics.stringWidth(s, face, size) + max(0,len(s)-1)*spacing


class Page:
    def __init__(self, file, size, title, scale=1):
        self.w, self.h = size
        self.scale = scale
        self.pdf = canvas.Canvas(str(file), pagesize=(self.w*scale,self.h*scale),
                                 pageCompression=1, invariant=1)
        self.pdf.setTitle("Momo’s Adventure  /  " + title)
        self.pdf.setAuthor("Momo’s Adventure")
        self.pdf.setViewerPreference("PrintScaling","None")

    def start(self, key, label):
        self.pdf.bookmarkPage(key)
        self.pdf.addOutlineEntry(label,key)
        self.pdf.scale(self.scale,self.scale)
        self.pdf.setLineCap(1)
        self.pdf.setLineJoin(1)

    def finish(self):
        self.pdf.showPage()

    def box(self, x,y,w,h, color=None, edge=None, pen=1):
        c=self.pdf
        if color: c.setFillColor(HexColor(color))
        if edge: c.setStrokeColor(HexColor(edge))
        c.setLineWidth(pen)
        c.rect(x,self.h-y-h,w,h,stroke=bool(edge),fill=bool(color))

    def dot(self,x,y,r,color,edge=None,pen=1):
        c=self.pdf
        if color: c.setFillColor(HexColor(color))
        if edge: c.setStrokeColor(HexColor(edge))
        c.setLineWidth(pen)
        c.circle(x,self.h-y,r,stroke=bool(edge),fill=bool(color))

    def line(self,x,y,u,v,color=HAIR,pen=.7):
        self.pdf.setLineWidth(pen)
        self.pdf.setStrokeColor(HexColor(color))
        self.pdf.line(x,self.h-y,u,self.h-v)

    def poly(self,points,fill,edge=None,pen=.75):
        c=self.pdf
        path=c.beginPath()
        for i,(x,y) in enumerate(points):
            (path.lineTo if i else path.moveTo)(x,self.h-y)
        path.close()
        if fill: c.setFillColor(HexColor(fill))
        if edge: c.setStrokeColor(HexColor(edge))
        c.setLineWidth(pen)
        c.drawPath(path,fill=bool(fill),stroke=bool(edge))

    def text(self,s,x,y,sz,face='R',color=INK,align='left',spacing=0,limit=None):
        w=measure(s,face,sz,spacing)
        if limit and w>limit:
            raise ValueError(f"Text too wide by {w-limit:.1f} pt: {s!r}")
        x-={'left':0,'center':.5,'right':1}[align]*w
        if x<0 or x+w>self.w+.01 or y>self.h or y<0:
            raise ValueError(f"Out of bounds: {s}")
        c=self.pdf
        t=c.beginText(x,self.h-y)
        t.setFont(face,sz)
        t.setFillColor(HexColor(color))
        t.setCharSpace(spacing)
        t.textOut(s)
        t.setCharSpace(0)
        c.drawText(t)

    def cap(self,s,x,y,color=GREEN,align='left',size=10,spacing=1.5):
        self.text(s.upper(),x,y,size,'B',color,align,spacing)

    def para(self,s,x,y,w,sz=12,leading=15,lines=3,face='R',color=INK):
        row=''
        out=[]
        for word in s.split():
            trial=(row+' '+word).strip()
            if measure(trial,face,sz)>w:
                out.append(row)
                row=word
            else:
                row=trial
        out.append(row)
        if len(out)>lines:
            raise ValueError(f"Need {len(out)} lines, have {lines}: {s!r}")
        for i,t in enumerate(out):
            self.text(t,x,y+i*leading,sz,face,color,limit=w)

    def picture(self, path, x,y,w,h):
        self.pdf.drawImage(str(HERE/path),x,self.h-y-h,w,h,mask='auto',preserveAspectRatio=True)

    def ref(self, id, x,y,w,h):
        self.picture('refs/'+id+'.png', x,y,w,h)

    def hero(self, id, x,y,w):
        self.picture('art/'+id+'.jpg', x,y,w,w*415/1254)

    def sprig(self,x,y,scale=1,ink=GREEN):
        # One gold leaf on every team sheet.
        u=scale
        c=self.pdf
        c.saveState()
        c.translate(x,self.h-y)
        c.scale(u,u)
        path=c.beginPath()
        path.moveTo(-7,-4)
        path.curveTo(-6,6,1,6,10,8)
        path.curveTo(7,-4,0,-8,-7,-4)
        c.setFillColor(HexColor(GOLD))
        c.drawPath(path,stroke=0,fill=1)
        c.restoreState()
        self.line(x-10*u,y+7*u,x+5*u,y-3*u,ink,1.1*u)
        self.line(x-2*u,y+2*u,x-2*u,y-1.5*u,ink,.9*u)
        self.line(x,y+u,x+3*u,y+u,ink,.9*u)
