// The Level 1 foal. Run with Node and Inkscape. Pass --svg for an editable
// sheet on stdout. Coordinates use the engine's 224 px cells and y=192 floor.
const {join}=require("node:path");
const {execFileSync}=require("node:child_process");
const ink="#29162e", white="#fffdfc";
const paint=id=>"url(#"+id+")";
const coat=paint("coat"), stripe=paint("stripe"), hoof=paint("hoof");
const defs=[];
function gradient(id,colors,attributes='x2="0" y2="1"') {
  const stops=colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>');
  defs.push('<linearGradient id="'+id+'" '+attributes+'>'+stops.join("")+'</linearGradient>');
}
gradient("coat",["#fff6dc","#fffefd","#fffaff","#f6edf9","#d5bcd7"]);
gradient("stripe",["#574369","#332046","#241432"]);
gradient("pink",["#ffcaaf","#ffafbc","#f27c9b"]);
gradient("earPink",["#f05589","#ff9aaa","#ffcac0"]);
gradient("eye",["#1d0e1a","#702e14","#de710f","#ffd957"]);
gradient("cheek",["#ff7391","#ffafb5"],'x2="1" y2=".4"');
gradient("hoof",["#73436b","#422442","#24142c"],'x2=".95" y2=".26"');
gradient("tuft",["#54365f","#301939","#1c1226"],'x2=".84" y2=".5"');
gradient("shade",["#dbbfd3","#eee3f5","#b09bb8"]);
const path=(d,fill,stroke="none",w=3.1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const line=(d,color=ink,w=2)=>path(d,"none",color,w);
const oval=(x,y,a,b,fill)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+fill+'"/>';
const group=(transform,body)=>'<g transform="'+transform+'">'+body+'</g>';
const at=(x,y,body)=>group('translate('+x+' '+y+')',body);
const tilt=(angle,body)=>group("rotate("+angle+")",body);
const size=(x,y,body)=>group("scale("+x+" "+y+")",body);
const define=(id,body)=>defs.push('<g id="'+id+'">'+body+'</g>');
const use=id=>'<use xlink:href="#'+id+'"/>';

// Keep the amber band, pupil and pin light legible in an eye six pixels wide.
function eye(far,look,expression) {
  const shut=expression==="joy" || expression==="blink";
  const pos=far ? 1 : 3.4;
  const lashes=shut ? "M-13 5 Q-2 -10 11 4" : "M-13 4 C-14 -16 8 -18 11 0";
  const wink=expression==="blink";
  const pupil=oval(0,0,8,11.4,paint("eye"))+oval(0,-2.3,6,8,"#261120")+
    oval(-2.2,-6.4,3.3,3.5,"#fff")+oval(3.2,6.7,1.3,1.3,"#fff7bc");
  const globe=path("M-12 5 C-15 -17 9 -18 11 0 Q12 8 9 11 Q-10 15 -12 5Z",white,ink,1.5)
    +at(pos,look,pupil);
  const lashLine=wink ? "M-12 0 Q0 12 10 1" : lashes;
  const edge=far ? "M7 -8 Q14 -8 15 -14 Q16 -6 10 -4Z" :
    "M-10 -7 Q-15 -5 -18 -10 Q-17 -4 -12 -2 L-17 -3 Q-15 1 -11 2Z";
  const brow=expression==="surprise" ? "M-12 -16 Q-7 -26 3 -18 Q-6 -21 -12 -16" :
    "M-12 -16 Q-8 -24 1 -17 Q-6 -19 -12 -16";
  return size(far ? .75 : 1,1,(shut ? "" : globe)+line(lashLine,ink,3.8)+
    (shut ? "" : path(edge,ink))+(far ? "" : path(brow,stripe)));
}

function muzzle(expression) {
  const rim="#551d3b";
  let mouth=line("M-11 1 Q-4 14 10 3",rim,2.4)+line("M-13 2 L-10 0",rim,1.6);
  if (expression==="run" || expression==="joy") {
    mouth=path("M-12 0 Q-3 5 10 0 C8 17 -9 18 -12 0Z","#651a31",rim,2.2)
      +path("M-8 7 Q-2 5 4 9 Q-3 15 -8 7","#ff7687")+line("M-13 1 L-11 -1",rim,2);
  }
  if (expression==="surprise") mouth=oval(1,7,4.5,5.5,"#5a1e33")+oval(1,10,2.6,1.6,"#ff8992");
  if (expression==="peek") mouth="";
  return tilt(-7,path("M-23 0 C-22 -11 -6 -20 9 -17 C23 -15 26 -5 22 5 C17 19 -7 23 -19 12 Q-24 7 -23 0Z",paint("pink"),ink,2.8)
    +line("M-18 -7 Q-8 -16 8 -15","#ffe0ce",1.6)
    +path("M-7 -7 C-10 -13 -1 -12 -3 -5Z M9 -7 C8 -13 15 -13 12 -6Z","#ad3658")
    +mouth);
}
function face(expression) {
  const look=expression==="surprise" ? 1.8 : expression==="run" ? -1 : 0;
  const outline="M-42 2 C-42 -19 -26 -37 -2 -37 Q24 -37 35 -15 C48 10 32 34 12 38 C-14 43 -41 27 -42 2Z";
  const markings=path("M-41 -6 Q-31 -10 -20 -2 Q-31 -3 -40 5Z M-38 12 Q-29 4 -19 7 Q-29 11 -32 21Z M-24 -30 Q-16 -36 -10 -35 L-3 -21 Q-14 -30 -24 -30Z M-6 -36 L4 -36 Q10 -28 9 -17 Q4 -27 -6 -36Z M9 -35 Q19 -33 20 -28 L20 -21Z",stripe);
  const pink=oval(-21,14,9,5.6,paint("cheek"))+oval(-25,12,2.1,1.2,"#ffd6d8");
  return path(outline,coat,ink,3.4)
    +path("M-40 4 Q-32 22 -15 25 Q9 33 28 24 C13 45 -32 40 -40 4","#d5bacc")
    +line("M-39 -4 Q-36 -20 -21 -29","#fff2b1",2.9)
    +markings+pink+at(-4,1,eye(false,look,expression))+at(27,-2,eye(true,look,expression))+
    at(20,21,muzzle(expression));
}
define("ear",path("M-9 3 C-17 -4 -15 -26 -6 -37 Q8 -31 11 -14 Q13 -3 6 4Z",coat,ink,3.1)+
  path("M-7 0 Q-14 -11 -6 -30 Q6 -21 6 -3Z",paint("earPink"))+
  path("M-9 -10 Q-7 -20 -6 -21 Q2 -14 2 -1Z","#ea6291"));
define("mane",path("M-25 -28 Q-31 -36 -41 -38 Q-30 -43 -23 -39 Q-25 -45 -31 -51 Q-18 -51 -10 -41 L-10 -50 Q-1 -45 0 -36 C-10 -38 -18 -34 -25 -28Z",paint("tuft"),ink,2.6)
  +path("M-28 -49 Q-20 -47 -15 -37 L-19 -36 Q-23 -45 -28 -49Z M-38 -38 Q-31 -40 -25 -33 L-27 -32Z","#795381"));
for (const expression of ["idle","blink","run","joy","surprise","peek"]) define(expression,face(expression));
function head(expression,ears) {
  return size(1.1,1.1,at(17,-23,tilt(29+ears*1.1+(expression==="joy" ? 21 : 0),size(.9,.87,use("ear"))))
    +at(-32,-18,tilt(-33-ears,use("ear")))+use(expression)+tilt(-ears*.135,use("mane")));
}

// Each hoof has its own contact, lift and reach. Build a tapered silhouette
// from the shoulder, knee and ankle so the limb bends without visible seams.
function leg(x,y,dx,dy,bend,far=false) {
  const len=Math.hypot(dx,dy);
  const angle=-Math.atan2(dx,dy)*180/Math.PI;
  const ankle=len-10;
  const k=ankle*.53;
  const d="M-13 0 Q-14 -11 -2 -13 Q12 -14 14 -2 Q"+(12+bend)+" "+k+" 10 "+ankle+
    " L-10 "+ankle+" Q"+(bend-10)+" "+k+" -13 0Z";
  const band=(h,offset)=>at(offset,h,path("M-10 0 Q-1 -3 10 0 L10 6 Q0 3 -11 6Z",stripe));
  const boot=at(0,ankle-3,path("M-10 0 Q-1 -4 10 0 Q15 9 11 11 Q4 14 -9 12 Q-13 10 -10 0Z",hoof,ink,2.9)
    +path("M-8 1 L-4 0 L-4 10 L-8 10Z","#784d72"));
  const fill=far ? paint("shade") : coat;
  const joint=far ? "" : path("M-10 -8 Q-8 -18 5 -17 L12 -12 L9 -3 Q5 -11 -10 -8Z","#fcf7ff");
  return at(x,y,tilt(angle,path(d,fill,ink,3)+joint+
    band(k*.68,bend*.41)+(ankle>24 ? band(k*1.36,bend*.4) : "")+boot));
}

const backStripes=path("M-41 -25 Q-37 -30 -27 -31 Q-32 -24 -34 -8Z M-22 -33 L-9 -34 Q-16 -23 -14 -5Z M-3 -34 L9 -34 L6 -4 Q-1 -22 -3 -34Z",stripe);
define("body",path("M-53 -2 C-53 -30 -33 -38 -3 -35 C21 -33 24 -43 31 -62 L59 -47 C53 -28 65 -17 60 4 Q55 30 24 32 C-4 39 -49 36 -53 -2Z",coat,ink,3.5)
  +path("M-50 -7 Q-45 -33 -10 -33 L7 -33 Q-35 -29 -50 -7Z","#ffdb96")
  +path("M0 28 Q33 29 54 3 Q51 31 3 32Z","#c0a6c6")
  +backStripes+path("M14 -36 L24 -42 Q20 -26 24 0 Q14 -16 14 -36Z M28 -46 L31 -57 L40 -22 Q33 -26 28 -46Z",stripe));
define("tail",path("M-16 5 C-24 1 -38 4 -42 22 Q-23 24 -16 10Z",paint("tuft"),ink,2.8)
  +path("M-20 5 Q-32 4 -40 19 Q-32 11 -20 8Z","#86537a")+
  path("M4 -2 Q-5 -9 -19 5 L-16 10 Q-8 0 4 5Z",coat,ink,2.5));

// Root is the centre of the barrel. Leg keys are [reach, drop, bend] measured
// from their own joints, in far hind, far fore, near hind, near fore order.
function pose(y,neck,legs,tail,expression,lean=0) {
  const [hx,hy,pitch,ears]=neck;
  const limb=(index,x,h)=>leg(x,h,...legs[index],index<2);
  return at(102,y,tilt(lean,at(-50,-6,tilt(tail,use("tail")))
    +limb(0,-10,15)+limb(1,46,15)+use("body")
    +limb(2,-30,14)+limb(3,31,15)+at(hx,hy,tilt(pitch,head(expression,ears)))));
}

function stand(rise,eyes="idle") {
  const h=53+rise;
  return pose(126-rise,[50,-45-rise,1-rise,1-rise*1.8],
    [[10,h-5,-4],[9,h-5,1],[-4,h-1,-5],[-3,h-1,2]],-18+rise*5,eyes);
}
const run=[
  //          Head           Far legs                    Near legs            Tail
  [113,[49,-44,-4,14], [[-26,33,-4],[33,40,-4],[-49,23,-4],[53,16,-4]], 32],
  [120,[51,-40, 0,16], [[-22,31,-8],[8,51,3],[-37,37,-5],[34,50,-2]],  16],
  [128,[52,-40, 5, 8], [[12,28,-6],[-17,40,7],[-5,32,-10],[6,49,3]],  8],
  [121,[50,-43, 2, 9], [[19,36,-9],[10,27,10],[15,52,-5],[-16,39,8]],  2],
  [123,[49,-43,-2,17], [[-10,51,-3],[28,23,6],[7,55,-4],[3,29,13]],    21],
  [116,[49,-46,-5,15], [[-41,31,-6],[44,28,1],[-25,53,-2],[28,36,6]], 34]
].map(([y,neck,legs,tail])=>pose(y,neck,legs,tail,"run"));
const up=[0,1,2,1].map(k=>pose(121-k,[50,-43,-9,15+k*4],
  [[-12,34-3*k,-4],[40,14+2*k,9],[-28+k*3,47-k*3,-5],[29,23-k*3,11]],
  31-5*k,"joy",-15+k*2));
const down=[0,1,2,1].map(k=>pose(117+k,[49,-40,5+k,3+k*4],
  [[-14,35,-6],[16,47+k*3,6],[-25,45-k*2,-5],[20-k*5,42+k*3,6]],
  42+3*k,"surprise",9));

function hide(stripesOnly) {
  // Only the three visible back stripes stay solid as she fades.
  const body=at(90,152,size(.91,.9,stripesOnly ? backStripes : use("body")));
  if (stripesOnly) return body;
  const curled=path("M56 176 Q56 150 84 154 Q97 157 98 173 L76 185Z",coat,ink,3);
  const legs=leg(73,174,25,6,0)+leg(116,167,31,13,2);
  return at(45,148,tilt(-31,use("tail")))+body+curled+at(157,143,tilt(7,head("peek",33)))+legs;
}
const rows=[
  [stand(0),stand(1.6),stand(3),stand(1,"blink")],
  run,up,down,[hide(false),hide(true)]
];
const frames=rows.map((row,i)=>row.map((frame,j)=>at(224*j,224*i,frame)).join("")).join("\n");
const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1344" height="1120" viewBox="0 0 1344 1120">\n'+
  '<defs>'+defs.join("\n")+'</defs>\n<g stroke-linejoin="round" stroke-linecap="round">'+frames+'</g></svg>\n';
if (process.argv.includes("--svg")) process.stdout.write(svg);
else {
  const file=join(__dirname,"../art/sprites/momo_meadow.png");
  execFileSync("inkscape",["--pipe","--export-type=png","--export-filename="+file],{input:svg});
}
