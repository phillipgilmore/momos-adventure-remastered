// Run node tools/build_momo.cjs [plain winter ...] with Inkscape on PATH.
// Each 224 px cell has its origin at the upper left and hooves at (112,192).
// Rebuild the editable SVGs and transparent PNGs together from these poses.
const {join}=require("node:path");
const {writeFileSync}=require("node:fs");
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
  if (expression==="startle" || expression==="gasp") {
    const r=expression==="gasp"?4.7:6;
    return size(far?.77:1,1,
      path("M-13 0 C-13 -22 13 -21 13 -1 C14 18 -13 18 -13 0Z",white,ink,2.2)
      +line("M-13 1 C-13 -21 11 -22 13 -3",ink,3.2)
      +line(far?"M11 -7 Q16 -9 16 -13":"M-11 -5 Q-17 -6 -18 -12 M-11 -2 L-17 -4",ink,2.5)
      +at(far?4:5,-1,oval(0,0,r,r*1.3,paint("eye"))+oval(0,-1,r*.74,r*.95,ink)+oval(-1,-3,2,2,white))
      +line("M-12 -18 Q-7 -24 1 -22",ink,2.6));
  }
  const shut=expression==="joy" || expression==="blink" || expression==="glide";
  const pos=far ? 1 : 3.4;
  const lashes=shut ? "M-13 5 Q-2 -10 11 4" : "M-13 4 C-14 -16 8 -18 11 0";
  const wink=expression==="blink";
  const pupil=oval(0,0,8,11.4,paint("eye"))+oval(0,-2.3,6,8,"#261120")+
    oval(-2.2,-6.4,3.3,3.5,"#fff")+oval(3.2,6.7,1.3,1.3,"#fff7bc");
  const globe=path("M-12 5 C-15 -17 9 -18 11 0 Q12 8 9 11 Q-10 15 -12 5Z",white,ink,1.5)
    +at(pos,look,pupil);
  const lashLine=wink ? "M-12 0 Q0 12 10 1" : expression==="glide" ? "M-14 4 Q-2 -13 11 3" : lashes;
  const edge=far ? "M7 -8 Q14 -8 15 -14 Q16 -6 10 -4Z" :
    "M-10 -7 Q-15 -5 -18 -10 Q-17 -4 -12 -2 L-17 -3 Q-15 1 -11 2Z";
  const brow=expression==="tender" ? "M-14 -12 Q-4 -12 4 -22 Q2 -10 -14 -12" :
    expression==="worry" ? "M-14 -13 Q-5 -16 2 -24 Q1 -15 -14 -13" :
    expression==="surprise" ? "M-12 -16 Q-7 -26 3 -18 Q-6 -21 -12 -16" :
    "M-12 -16 Q-8 -24 1 -17 Q-6 -19 -12 -16";
  return size(far ? .75 : 1,1,(shut ? "" : globe)+line(lashLine,ink,3.8)+
    (shut ? "" : path(edge,ink))+(far ? "" : path(brow,stripe)));
}

function muzzle(expression,wind) {
  const rim="#551d3b";
  let mouth=line("M-11 1 Q-4 14 10 3",rim,2.4)+line("M-13 2 L-10 0",rim,1.6);
  if (expression==="run" || expression==="joy") {
    mouth=path("M-12 0 Q-3 5 10 0 C8 17 -9 18 -12 0Z","#651a31",rim,2.2)
      +path("M-8 7 Q-2 5 4 9 Q-3 15 -8 7","#ff7687")+line("M-13 1 L-11 -1",rim,2);
  }
  if (expression==="glide") {
    // The near corner of the grin follows the cheek. Keep the nose still.
    const corner=-16-1.4*wind;
    mouth=path(`M${corner} -1 Q-2 5 14 -2 C10 19 -10 21 ${corner} -1Z`,"#53162d",rim,2.5)
      +path("M-10 7 Q-4 4 6 8 Q-2 17 -10 7Z","#ff8092")
      +line(`M${corner-1} 1 l2 -4`,rim,2.2);
  }
  if (expression==="startle" || expression==="gasp") {
    mouth=size(1,expression==="gasp"?1:.65,oval(2,7,7,8.1,"#491536")+oval(2,11,4.7,2.9,"#ff889b"));
  }
  if (expression==="surprise") mouth=oval(1,7,4.5,5.5,"#5a1e33")+oval(1,10,2.6,1.6,"#ff8992");
  if (expression==="worry") mouth=path("M-10 10 Q-2 -4 8 6 Q9 10 4 9 Q-2 7 -10 10Z","#5a1e33",rim,1.8);
  if (expression==="tender") mouth=line("M-9 10 Q-3 1 7 7",rim,3);
  if (expression==="hide") mouth=line("M-7 5 Q-4 9 0 5 Q4 9 7 5",rim,2.7);
  return tilt(-7,path("M-23 0 C-22 -11 -6 -20 9 -17 C23 -15 26 -5 22 5 C17 19 -7 23 -19 12 Q-24 7 -23 0Z",paint("pink"),ink,2.8)
    +line("M-18 -7 Q-8 -16 8 -15","#ffe0ce",1.6)
    +path("M-7 -7 C-10 -13 -1 -12 -3 -5Z M9 -7 C8 -13 15 -13 12 -6Z","#ad3658")
    +mouth);
}
function face(expression,diving=false,wind=0) {
  const look=expression==="surprise" ? 1.8 : expression==="worry" ? -2 : expression==="tender" ? 1 : expression==="run" ? -1 : 0;
  // The wind lifts just the soft patch between her stripe and scarf.
  const gliding=expression==="glide";
  const cheek=gliding ? `C-5 41 -26 ${36-2*wind} -37 ${26-2*wind} Q${-51-6*wind} 17 -42 2Z` : "C-14 43 -41 27 -42 2Z";
  const dimple=gliding ? line(`M${-14-3*wind} ${18-2*wind} q4 -5 10 -3`,"#a57999",2.3) : "";
  const outline="M-42 2 C-42 -19 -26 -37 -2 -37 Q24 -37 35 -15 C48 10 32 34 12 38 "+cheek;
  const side=gliding ? `M${-42-2*wind} 10 Q-31 3 -19 7 Q-32 10 ${-38-2*wind} ${22-2*wind}Z` : "M-38 12 Q-29 4 -19 7 Q-29 11 -32 21Z";
  const markings=path("M-41 -6 Q-31 -10 -20 -2 Q-31 -3 -40 5Z "+side+" M-24 -30 Q-16 -36 -10 -35 L-3 -21 Q-14 -30 -24 -30Z M-6 -36 L4 -36 Q10 -28 9 -17 Q4 -27 -6 -36Z M9 -35 Q19 -33 20 -28 L20 -21Z",stripe);
  const eyes=expression==="hide" ? squeezed :
    at(-4,1,eye(false,look,expression))+at(27,-2,eye(true,look,expression));
  return path(outline,coat,ink,3.4)
    +path("M-40 4 Q-32 22 -15 25 Q9 33 28 24 C13 45 -32 40 -40 4","#d5bacc")
    +line("M-39 -4 Q-36 -20 -21 -29","#fff2b1",2.9)
    +markings+dimple+(diving ? use("goggles") : "")+eyes+(diving ? use("glints") : "")
    +(expression==="hide" ? at(12,21,size(1.1,.92,muzzle(expression))) : at(20,21,muzzle(expression,wind)));
}
define("ear",path("M-9 3 C-17 -4 -15 -26 -6 -37 Q8 -31 11 -14 Q13 -3 6 4Z",coat,ink,3.1)+
  path("M-7 0 Q-14 -11 -6 -30 Q6 -21 6 -3Z",paint("earPink"))+
  path("M-9 -10 Q-7 -20 -6 -21 Q2 -14 2 -1Z","#ea6291"));
define("mane",path("M-25 -28 Q-31 -36 -41 -38 Q-30 -43 -23 -39 Q-25 -45 -31 -51 Q-18 -51 -10 -41 L-10 -50 Q-1 -45 0 -36 C-10 -38 -18 -34 -25 -28Z",paint("tuft"),ink,2.6)
  +path("M-28 -49 Q-20 -47 -15 -37 L-19 -36 Q-23 -45 -28 -49Z M-38 -38 Q-31 -40 -25 -33 L-27 -32Z","#795381"));
// "If I can't see you..." These stay readable even when she turns translucent.
const squeezed=line("M-15 -9 L-3 -2 L-17 2 M29 -10 L19 -4 L31 0",ink,4.8);
for (const expression of ["idle","blink","run","joy","surprise","hide"]) {
  define(expression,face(expression));
  define("dive-"+expression,face(expression,true));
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

// Wardrobe. The moving parts are attached to the same joints as the foal.
// All dimensions in this section are relative to the centre of her head.
const mist=(opacity,body)=>'<g opacity="'+opacity+'">'+body+'</g>';
const jewel=(x,y,r,fill,width=2.8)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+
  '" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+width+'"/>';
const star=(x,y,r)=>at(x,y,size(r,r,path("M0 -1 Q.1 -.1 .8 0 Q.1 .1 0 1 Q-.1 .1 -.8 0 Q-.1 -.1 0 -1Z",white)));
const butter="#ffe997", ice="#ccfaff";
gradient("gold",["#fff082","#ffbc2a","#f4781d"]);
gradient("berry",["#ff7861","#e63955","#9c214c"]);
gradient("snow",["#ffffff","#f4f4ff","#b2beda"]);
gradient("peacock",["#93ffed","#26b8cd","#246899"]);
gradient("night",["#403175","#183363","#008ea4"]);
gradient("feather",["#fff9df","#fffefd","#c7e6ff","#958ac9"]);
gradient("glass",["#cefffd","#73ddff","#5987fe"]);
const gold=paint("gold"), berry=paint("berry"), snow=paint("snow"), teal=paint("peacock");

// Beach and Sun. Gold rims and the horizon reflected in each lens.
define("sunnies",
  line("M-41 -6 L-22 -3 M29 -8 L39 -6",ink,6)+
  line("M-41 -6 L-22 -3 M29 -8 L39 -6",butter,2.1)+
  path("M-24 -13 Q-6 -18 10 -12 Q25 -18 37 -12 L36 -3 Q35 12 25 12 Q17 12 14 3 Q12 -2 9 -1 Q7 -1 6 4 Q1 17 -13 12 Q-23 9 -24 -13Z",gold,ink,2.8)+
  path("M-20 -10 Q-6 -14 6 -9 Q5 10 -7 10 Q-18 10 -20 -10Z M14 -9 Q24 -13 34 -10 Q34 9 25 9 Q17 9 14 -9Z",paint("night"),ink,1.9)+
  path("M-17 -8 L-10 -10 L0 3 L-4 7Z M17 -8 L23 -9 L31 1 L28 6Z","#8cdbff")+
  line("M-5 -9 L2 -1 M27 -9 L32 -4",white,1.5)+star(-17,-8,5.7));

// Ice. A quilted parka under a long scarf. Leave the striped haunch
// and the four leg joints free, even when the jacket folds flat.
gradient("parkaBlue",["#87fff2","#15b8cd","#0782ba","#484293"]);
define("parka",
  path("M-32 -37 Q-18 -43 -1 -39 Q17 -42 25 -55 L59 -36 Q61 -15 63 -1 Q64 24 44 30 L-17 34 Q-38 29 -32 12 Q-43 1 -34 -11 Q-42 -27 -32 -37Z",paint("parkaBlue"),ink,3.6)+
  line("M-33 -12 Q-7 -6 24 -15 M-31 11 Q4 16 54 3 M-13 -37 Q-21 -21 -13 14","#235281",3)+
  line("M-28 -31 L-22 -31 M-26 -6 L-20 -5 M-26 16 L-20 18","#aefff9",4)+
  path("M-32 18 Q-4 27 54 15 L51 28 Q19 41 -21 34 Q-32 30 -32 18Z","#fff5e0",ink,3)+
  line("M0 -22 v30 M-13 -15 L13 1 M-13 1 L13 -15 M-4 -19 L0 -14 L4 -19","#faffff",3.5)+
  jewel(0,-7,4,butter,1.5));
define("wrap",
  path("M-23 -34 Q9 -49 49 -32 L53 -13 Q7 -4 -25 -19 Q-33 -29 -23 -34Z",berry,ink,3.5)+
  line("M-13 -32 L-9 -20 M-3 -34 L2 -17 M25 -34 L28 -18",butter,5));
define("hat",
  path("M-33 -24 C-39 -54 -9 -56 12 -45 Q28 -41 31 -22Z",berry,ink)+
  path("M-33 -36 Q-15 -46 24 -35 L27 -30 Q-10 -41 -33 -30Z",butter)+
  path("M-36 -27 Q-11 -39 32 -26 Q37 -23 34 -16 Q33 -14 27 -16 Q-6 -25 -33 -17 Q-41 -16 -36 -27Z",snow,ink)+
  line("M-24 -29 l1 7 M-10 -30 v6 M5 -30 v6 M20 -28 l-1 6","#b7afd1",2));
define("pom",path("M-7 -7 Q-4 -14 2 -10 Q10 -11 10 -4 Q15 3 8 7 Q6 13 0 10 Q-7 13 -9 6 Q-15 3 -11 -3 Q-12 -9 -7 -7Z",snow,ink,2.7)
  +line("M-7 -3 Q-3 -8 1 -6",white,2.6));
define("scarf",
  path("M-42 13 Q-20 31 12 27 Q20 39 7 44 Q-20 46 -44 28Z",berry,ink)+
  line("M-32 23 L-34 31 M-19 28 L-21 37 M-5 31 L-6 40 M7 31 L7 39",butter,4));
define("muffler",
  line("M-57 -4 l-8 -2 M-58 1 l-9 1 M-57 6 l-8 4",ink,5)+
  line("M-57 -4 l-8 -2 M-58 1 l-9 1 M-57 6 l-8 4",butter,2.1)+
  path("M2 -7 C-22 -3 -37 -19 -58 -9 L-57 7 C-35 -1 -12 18 1 5Z",berry,ink)+
  line("M-50 -9 L-49 3 M-40 -10 L-39 2 M-15 -5 L-15 6",butter,4));

// The mine lamp swivels down when her helmet slips forward.
define("hardhat",
  path("M-37 -21 C-36 -58 20 -62 32 -22Z",gold,ink)+
  path("M-12 -48 Q-5 -54 1 -50 Q7 -43 8 -26 L-3 -26 Q-3 -40 -12 -48Z",gold,ink,2.3)+
  line("M-30 -33 Q-27 -41 -18 -43",butter,3)+
  path("M-39 -24 Q-16 -32 36 -25 Q43 -23 39 -18 Q37 -15 28 -17 Q-4 -21 -36 -15 Q-44 -15 -39 -24Z",gold,ink,2.8)+
  line("M-34 -21 L-5 -24",butter,2.5));
define("lamp",jewel(0,0,12,teal)+jewel(1,-1,8,"#fff799",2.1)+oval(2,-2,5,5,white));

// The diving mask is clear enough to see her blink. The snorkel curls
// behind her ear so its orange tip reads against both blue and green water.
define("snorkel",
  line("M-27 22 Q-50 21 -49 -1 L-57 -32",ink,11)+
  line("M-27 22 Q-50 21 -49 -1 L-57 -32","#ffbc36",5.5)+
  path("M-61 -21 L-65 -33 L-51 -37 L-48 -24Z","#ff7138",ink,2.5)+
  line("M-61 -30 l8 -2",butter,2));
define("goggles",
  line("M-39 -5 L-24 -4",ink,10)+line("M-39 -5 L-24 -4",teal,5)+
  path("M-25 -13 Q-24 -19 -14 -19 L30 -19 Q41 -20 40 -8 L39 4 Q37 14 26 12 L20 11 Q13 5 8 10 Q4 15 -13 14 Q-24 13 -25 4Z",teal,ink,3)+
  path("M-21 -10 Q-20 -15 -14 -15 L30 -15 Q37 -15 36 -8 L35 4 Q34 10 27 8 Q14 1 6 6 Q-2 12 -15 9 Q-21 8 -21 1Z",paint("glass"),ink,2.1));
// Lenses sit behind the eyes. Keep reflections off the irises.
define("glints",line("M-19 -5 l8 -8 M-18 3 l4 -4 M30 -13 l4 4",white,2.6));
define("fin",path("M4 -9 Q-10 -11 -26 -20 Q-33 -10 -32 10 Q-17 7 3 8Z",gold,ink)
  +line("M-3 -4 Q-17 -6 -24 -11 M-5 1 L-26 2","#ef702e",2)
  +path("M-6 -10 Q1 -15 8 -7 L9 5 L-6 8Z",teal,ink,2.4));

// A little glass bubble with a red feeler and an oxygen pack.
define("pack",path("M-18 1 L-17 -25 Q-16 -35 -3 -35 L16 -35 Q22 -33 22 -25 L23 -3Z",snow,ink)
  +path("M-12 -26 H-1 V-9 H-12Z",teal,ink,2)+line("M6 -26 l10 0 M6 -20 l10 0","#635686",3));
define("seal",path("M-46 24 Q-8 50 39 24 L38 38 Q0 62 -45 38Z",teal,ink)+
  line("M-29 36 Q-14 43 12 41",ice,2.7));
define("visor",
  mist(.12,oval(0,0,54,54,paint("glass")))+
  '<circle r="54" fill="none" stroke="'+ink+'" stroke-width="8"/>'+
  '<circle r="54" fill="none" stroke="'+snow+'" stroke-width="3.7"/>'+
  line("M-46 -10 Q-40 -32 -23 -38",white,4.5)+
  line("M31 33 Q39 28 42 19",ice,2.8)+star(-39,-27,7));

// Cloud. Flap from the shoulder. Spread the feathers into a quilt on landing.
define("plume",path("M0 5 Q-28 16 -69 -9 Q-46 -25 -19 -16 Q6 -9 0 5Z",paint("feather"),ink,3)
  +line("M-52 -10 Q-31 -10 -16 -5",white,2.7));
define("wing",tilt(-12,use("plume"))+tilt(13,use("plume"))+tilt(38,use("plume"))+
  path("M-1 5 Q-23 10 -31 -5 Q-20 -2 -23 -17 Q-7 -9 -9 -24 Q8 -11 6 1Z",snow,ink,2.4)+
  jewel(1,0,7,gold,2)+star(1,-1,5));

function head(outfit,expression,ears,bob=0) {
  const flat=expression==="hide";
  const helmet=outfit==="space";
  const isDiving=outfit==="scuba";
  const cap=outfit==="winter" || outfit==="miner";
  const farEar=flat ? 74+bob : 29+ears*1.1+(expression==="joy" ? 21 : 0);
  const earSize=helmet ? .62 : flat ? .85 : 1;
  const pair=at(17,-23,tilt(farEar,size(.9*earSize,.87*earSize,use("ear"))))+
    at(-32,-18,tilt(flat ? -77-bob : -33-ears,size(earSize,earSize,use("ear"))));
  let behind="",front="";
  if (outfit==="winter") {
    behind=use("scarf");
    front=tilt(flat ? 12 : 0,use("hat")+at(-34,-39+bob,use("pom")));
  } else if (outfit==="miner") {
    front=tilt(flat ? 15 : 0,use("hardhat")+at(14,-28,use("lamp")+(flat ? beam(0,0,16) : "")));
  } else if (outfit==="shades") {
    front=flat ? at(-3,-30,tilt(-12+bob,use("sunnies"))) : use("sunnies");
  } else if (helmet) {
    behind=use("seal")+mist(.44,oval(0,0,53,53,paint("glass")));
    front=use("visor")+at(-12,-51,tilt(flat ? -85+bob*4 : -9+bob,
      line("M0 0 L0 -14",ink,4)+at(0,flat ? -24 : -14,
        (flat ? line("M0 0 v10",ink,4) : "")+jewel(0,0,5,berry,2.6)+oval(-1,-2,1.7,1.7,white))));
  }
  if (isDiving) behind=tilt(flat ? -24 : 0,use("snorkel"));
  const mane=cap ? "" : tilt(-ears*.135,use("mane"));
  const faceArt=["glide","startle","gasp","worry","tender"].includes(expression) ? face(expression,false,bob) : use(isDiving ? "dive-"+expression : expression);
  return behind+pair+faceArt+mane+front;
}

// Keep the glow inside the cell even when the helmet pitches forward.
function beam(x,y,angle) {
  return at(x,y,tilt(angle,mist(.29,path("M0 -5 L23 -14 Q31 0 23 14 L0 5Z","#ffe75b"))+
    mist(.6,path("M0 -4 L16 -7 Q21 0 16 7 L0 4Z","#fffca4"))+star(1,-1,6)));
}

function costumeBack(outfit,bob,flap,lean) {
  // The scarf lifts on takeoff. Tuck its tassels inside the 224 px cell
  // so they cannot show up on the right edge of the preceding pose.
  if (outfit==="winter") return at(18,-36,tilt(9+bob*3,size(lean< -9?1.51:1.64,1.36,use("muffler"))));
  if (outfit==="space") return at(-14,-17,tilt(-12,use("pack")));
  if (outfit==="wings") return at(9,-26,tilt(flap-9,size(.87,.85,use("wing"))));
  return "";
}

// Root is the centre of the barrel. Leg keys are [reach, drop, bend] measured
// from their own joints, in far hind, far fore, near hind, near fore order.
// Record the very same head transforms used by the drawings. The crown
// changes during play, so we can't bake it into the outfit sheets.
let measuring=false;
const anchors={};
function locate(x,y,lean,hx,hy,pitch,scale) {
  const a=lean*Math.PI/180;
  return [Math.round(x+hx*Math.cos(a)-hy*Math.sin(a)),
    Math.round(y+hx*Math.sin(a)+hy*Math.cos(a)),+(lean+pitch).toFixed(2),scale,scale];
}
function pose(outfit,y,neck,legs,tail,expression,lean=0,flap=0,bob=0) {
  const [hx,hy,pitch,ears]=neck;
  const limb=(index,x,h)=>leg(x,h,...legs[index],index<2);
  const space=outfit==="space";
  const winter=outfit==="winter";
  const scale=space ? .93 : winter ? 1 : 1.1;
  const accessory=outfit==="wings" ? at(3,-18,tilt(flap,use("wing"))) : "";
  // Give the antenna room above the helmet on take-off.
  const lift=space ? 17 : winter ? 6 : 0;
  if(measuring) return locate(102,y,lean,hx,hy+lift,pitch,scale);
  const lamp=outfit==="miner" ? beam(14,-28,5) : "";
  return at(102,y,tilt(lean,at(-50,-6,tilt(tail,use("tail")))
    +limb(0,-10,15)+limb(1,46,15)+costumeBack(outfit,bob,flap,lean)+use("body")
    +(winter?use("parka")+use("wrap"):"")
    +limb(2,-30,14)+limb(3,31,15)+accessory+
    at(hx,hy+lift,tilt(pitch,size(scale,scale,head(outfit,expression,ears,bob)+lamp)))));
}

function stand(outfit,rise,eyes="idle") {
  const h=53+rise;
  return pose(outfit,126-rise,[50,-45-rise,1-rise,1-rise*1.8],
    [[10,h-5,-4],[9,h-5,1],[-4,h-1,-5],[-3,h-1,2]],-18+rise*5,eyes,0,13+rise*3,rise-1);
}

// A swimming cycle with an alternating kick and small scoops of the forelegs.
// The snorkel, mask and both fins follow her through the kelp in the jungle too.
function paddle(phase,expression,slope=0) {
  if(measuring) return locate(105,115+Math.round(Math.cos(phase)*3),slope,49,-44,2-slope*.5,1);
  const kick=Math.sin(phase)*18, reach=Math.cos(phase)*11;
  const fin=(x,y,d)=>at(x,y,tilt(d,leg(0,0,-33,10,-2)+at(-33,10,use("fin"))));
  return at(105,115+Math.round(Math.cos(phase)*3),tilt(slope,
    at(-50,-6,tilt(27+kick*.7,use("tail")))+fin(-15,11,-kick+3)+
    leg(45,13,20-reach,25,6,true)+use("body")+fin(-29,16,kick-13)+
    leg(31,16,23+reach,24-reach,6)+at(49,-44,tilt(2-slope*.5,head("scuba",expression,12)))));
}
const run=[
  //          Head           Far legs                    Near legs            Tail
  [113,[49,-44,-4,14], [[-26,33,-4],[33,40,-4],[-49,23,-4],[53,16,-4]], 32],
  [120,[51,-40, 0,16], [[-22,31,-8],[8,51,3],[-37,37,-5],[34,50,-2]],  16],
  [128,[52,-40, 5, 8], [[12,28,-6],[-17,40,7],[-5,32,-10],[6,49,3]],  8],
  [121,[50,-43, 2, 9], [[19,36,-9],[10,27,10],[15,52,-5],[-16,39,8]],  2],
  [123,[49,-43,-2,17], [[-10,51,-3],[28,23,6],[7,55,-4],[3,29,13]],    21],
  [116,[49,-46,-5,15], [[-41,31,-6],[44,28,1],[-25,53,-2],[28,36,6]], 34]
];

// Pillow mode. A low, stuffed middle with pinched corners and four straight
// legs. The far pair land a little higher so all four hooves stay visible.
const cushionStripes=path("M-38 -39 Q-33 -43 -24 -42 L-31 -20Z M-20 -43 L-6 -43 Q-12 -37 -13 -16Z M0 -43 L13 -43 Q7 -30 9 -14Z",stripe);
define("cushion",
  path("M-49 -34 Q-51 -48 -39 -43 C-16 -48 19 -41 37 -46 Q58 -50 58 -26 Q61 0 43 -3 Q-7 5 -40 -3 Q-56 -4 -49 -34Z",coat,ink,3.6)
  +line("M-44 -36 Q-34 -41 -18 -41","#ffe5aa",2.6)+cushionStripes+
  line("M-16 -8 l4 1 M-6 -7 h4 M4 -7 h4 M14 -7 h4","#af88aa",1.7));
// A little cloth tag peeks out only when she's a pillow.
define("tag",path("M-2 7 L-24 6 L-24 -10 L-2 -9Z","#fff4cd",ink,2.1)+
  path("M-14 4 C-26 -3 -17 -10 -14 -5 C-9 -10 -4 -3 -14 4Z","#ef4762"));
function stretched(far,flippers) {
  const end=far ? 62 : 74;
  const band=path("M28 -9 Q23 0 28 9 L35 9 Q31 0 35 -9Z M45 -9 Q41 0 45 9 L51 9 Q48 0 51 -9Z",stripe);
  return path("M0 -10 Q25 -6 54 -10 Q63 -8 61 1 Q60 10 49 10 L-1 10 Q-14 6 0 -10Z",
      far ? paint("shade") : coat,ink,3)+band+
    (flippers ? at(far ? 42 : 46,0,size(-.95,.71,use("fin"))) :
      path("M"+(end-17)+" -10 q21 -5 17 14 q0 6 -17 6 q-5 -10 0 -20Z",hoof,ink,2.9)+
      line("M"+(end-13)+" -6 l8 0","#9f6a96",2.6));
}
function pillow(outfit,bounce,inkOnly) {
  const space=outfit==="space", diving=outfit==="scuba";
  const wings=outfit==="wings", winter=outfit==="winter";
  const rearLegs=(far,x,y)=>at(x,y,size(-1,1,stretched(far,diving)));
  const body=art=>at(94,190,size(1,1+bounce*.027,art));
  const sx=space ? .82 : 1.05;
  const sy=space ? .82 : .75+bounce*.017;
  if(measuring) return [140,(space ? 135 : 145)-bounce,6+bounce*.45,sx,sy];
  const skull=art=>at(140,(space ? 135 : 145)-bounce,tilt(6+bounce*.45,size(sx,sy,art)));
  // The nearest wing folds right over the stripes. Never float ink over it.
  const tag=at(53,156-bounce,tilt(-9+bounce,use("tag")));
  if (inkOnly) return tag+(wings ? "" : body(cushionStripes))+skull(squeezed);
  const tail=at(51,156-bounce,tilt(67+bounce*4,use("tail")));
  let clothes="";
  if (wings) clothes=at(112,155-bounce,tilt(-17+bounce,size(1,.78,use("wing"))));
  if (winter) clothes=at(87,167-bounce,size(.95,.5,use("parka")))+
    at(114,151-bounce,tilt(11+bounce,size(1.38,1,use("muffler"))));
  if (space) clothes=at(76,166-bounce,tilt(-18,size(.85,.82,use("pack"))));
  const bubble=diving ? at(67,142-bounce, jewel(0,0,6,ice,1.7)+jewel(-8,-11,3.2,ice,1.5)) : "";
  return tail+rearLegs(true,83,162)+at(144,162,stretched(true,false))+
    tag+body(use("cushion"))+
    rearLegs(false,80,181)+clothes+at(143,181,stretched(false,false))+
    skull(head(outfit,"hide",0,bounce))+bubble;
}

// Hooves forward on the ice, legs trailing on takeoff, then reaching
// for the landing. One small gust ripples her cheek, pom-pom and scarf.
function skiRows() {
  const wind=[0,1,.2,-.8];
  return [
    wind.map(w=>pose("winter",130,[46,-46,-9,14+w*3],
      [[18,42,-5],[31,41,5],[5,47,-6],[17,45,4]],23+w*5,"glide",0,0,w)),
    wind.map(w=>pose("winter",122,[49,-42,-9,21+w*4],
      [[-12,32,-4],[40,14,9],[-28+w*3,44-w*3,-5],[29,21-w*3,11]],30-5*w,"glide",-14,0,w)),
    wind.map(w=>pose("winter",118,[49,-42,-8,13+w*4],
      [[-14,35,-6],[22,42+w*3,6],[-25,43-w*2,-5],[17-w*4,39+w*3,6]],43+4*w,"glide",8,0,w))
  ];
}

// Each transient pose and the final resting pose are paired with the ink
// that stays visible when she fades. See animateMomo and drawMomo in game.js.
function rowsFor(outfit,flightFace) {
  const hides=[0,-5,6].flatMap(b=>[pillow(outfit,b,false),pillow(outfit,b,true)]);
  const wave=[0,1,2,1];
  if (outfit==="scuba") return [
    wave.map((k,i)=>paddle(k*.41,i===3 ? "blink" : "idle")),
    run.map((_,i)=>paddle(i*Math.PI/3,"run")),
    wave.map((_,i)=>paddle(i*Math.PI/2,"joy",-10)),
    wave.map((_,i)=>paddle(i*Math.PI/2,"surprise",10)),hides
  ];
  return [
    [stand(outfit,0),stand(outfit,1.6),stand(outfit,3),stand(outfit,1,"blink")],
    run.map(([y,neck,legs,tail],i)=>pose(outfit,y,neck,legs,tail,"run",0,[27,13,-10,-23,-9,15][i],(y-121)*.52)),
    wave.map(k=>pose(outfit,121-k,[50,-43,-9,15+k*4],
      [[-12,34-3*k,-4],[40,14+2*k,9],[-28+k*3,47-k*3,-5],[29,23-k*3,11]],
      31-5*k,flightFace || "joy",-15+k*2,27-21*k,2*k)),
    wave.map(k=>pose(outfit,117+k,[49,-40,5+k,3+k*4],
      [[-14,35,-6],[16,47+k*3,6],[-25,45-k*2,-5],[20-k*5,42+k*3,6]],
      42+3*k,flightFace || "surprise",9,16-12*k,-k*3)),
    hides,
    ...(outfit==="winter" ? skiRows() : [])
  ];
}

// The camera comes close enough here to see her pupils shrink.
// Keep these poses separate from the standard five gameplay rows.
function closeup(name,frames) {
  if(measuring) {anchors[name]=frames;return;}
  const width=frames.length*224;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+2*width+'" height="448" viewBox="0 0 '+width+' 224"><defs>'+
    defs.join("")+'</defs><g stroke-linejoin="round" stroke-linecap="round">'+
    frames.map((frame,i)=>at(224*i,0,frame)).join("")+'</g></svg>';
  writeFileSync(join(__dirname,"../art",name+".svg"),svg);
}
function moonCloseup(){
  closeup("lunar/startle",[
    stand("space",1,"blink"),
    pose("space",125,[44,-48,-5,-9],[[4,49,-4],[9,46,1],[-4,52,-5],[-4,51,2]],10,"startle",0,0,-7),
    pose("space",122,[36,-50,-9,-18],[[6,52,-4],[18,33,9],[-4,56,-5],[22,34,5]],28,"gasp",0,0,14),
    pose("space",124,[43,-49,-4,-11],[[6,50,-4],[7,49,2],[-4,54,-5],[2,53,2]],13,"gasp",0,0,3)
  ]);
}

// Plant the same three hooves as the regular stand cycle. She tips
// her head, lifts a forehoof to ask, then calls up to the butterfly.
function meadowCloseup(){
  const ask=(neck,leg,face)=>pose("plain",126,neck,
    [[10,48,-4],[9,48,1],[-4,52,-5],leg],-18,face);
  const [,,up,down]=rowsFor("plain","worry");
  closeup("meadow/expressions",[
    ask([49,-44,5,8],[3,48,4],"surprise"),
    ask([47,-41,12,23],[13,30,10],"surprise"),
    ask([47,-45,-6,3],[10,38,7],"idle"),
    ask([46,-47,-13,-3],[22,22,11],"run"),
    ask([45,-47,-16,0],[26,16,10],"joy"),
    // The wind snatches the leaf. Recoil, reach, then chase it with
    // the normal six running contacts and a furrowed brow.
    ask([40,-50,-10,-9],[15,25,9],"gasp"),
    ask([53,-43,-11,26],[53,4,4],"worry"),
    ...run.map(([y,neck,legs,tail])=>pose("plain",y,neck,legs,tail,"worry")),
    // Watch Tyla, lower the ears and fold a hoof towards her heart.
    ask([47,-44,-12,27],[5,24,14],"worry"),
    ask([46,-37,6,44],[-7,19,12],"tender"),
    ask([48,-41,2,36],[21,29,14],"tender"),
    ...up,...down
  ]);
}

// Same boots and knit hat as the skating sheet, including the crown's
// anchor when she tips an ear or raises a hoof to her chest.
function winterCloseup() {
  const listen=(neck,leg,face,tail)=>pose("winter",126,neck,
    [[10,48,-4],[9,48,1],[-4,52,-5],leg],tail,face);
  closeup("ice/expressions",[
    listen([50,-42,10,12],[8,38,6],"idle",-14),
    listen([48,-44,-11,0],[26,21,10],"run",9),
    listen([40,-45,-8,-6],[15,27,9],"gasp",16),
    listen([47,-41,12,23],[13,30,10],"surprise",-21),
    listen([46,-39,4,38],[-6,21,10],"tender",-24),
    listen([45,-46,-14,2],[25,19,9],"joy",16)
  ]);
}

// A brave idea, a startled recoil, a puzzled tilt, concern and relief.
// Keep the lamp and the moving leaf crown attached to the same head.
function minerCloseup() {
  const look=(neck,leg,face,tail)=>pose("miner",126,neck,
    [[10,48,-4],[9,48,1],[-4,52,-5],leg],tail,face);
  closeup("cave/expressions",[
    look([46,-44,-10,6],[18,26,8],"run",9),
    look([35,-46,-9,-13],[23,21,10],"gasp",24),
    look([47,-40,14,18],[15,31,10],"surprise",-14),
    look([46,-35,8,38],[-7,20,12],"tender",-26),
    look([45,-45,-13,3],[25,18,10],"joy",18)
  ]);
}

const outfits=["plain","winter","miner","shades","wings","space","scuba"];
const requested=process.argv.slice(2);
const root=join(__dirname,"../art/sprites");
for (const outfit of requested.length ? requested : outfits) {
  if(outfit==="--poses") continue;
  if (!outfits.includes(outfit)) throw new Error("Unknown outfit: "+outfit);
  if (outfit==="space") moonCloseup();
  if (outfit==="winter") winterCloseup();
  if (outfit==="miner") minerCloseup();
  if (outfit==="plain") meadowCloseup();
  const rows=rowsFor(outfit);
  const frames=rows.map((row,i)=>row.map((frame,j)=>at(224*j,224*i,frame)).join("\n")).join("\n");
  const height=224*rows.length;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1344" height="${height}" viewBox="0 0 1344 ${height}">\n`+
    '<defs>'+defs.join("\n")+'</defs>\n<g stroke-linejoin="round" stroke-linecap="round">'+frames+'</g></svg>\n';
  const name="momo_"+outfit;
  writeFileSync(join(root,"src",name+".svg"),svg);
  execFileSync("inkscape",["--pipe","--export-type=png","--export-filename="+join(root,name+".png")],{input:svg});
}

measuring=true;
for(const outfit of ["plain","winter","space","scuba"]) anchors[outfit]=rowsFor(outfit);
meadowCloseup();
moonCloseup();
winterCloseup();
minerCloseup();
const rows=Object.entries(anchors).map(([key,poses])=>
  '  "' + key + '": [\n    '+poses.map(row=>JSON.stringify(row)).join(",\n    ")+'\n  ]');
writeFileSync(join(__dirname,"../js/crown-poses.js"),
  "// Generated by node tools/build_momo.cjs --poses. Head x, y, degrees, scale X, scale Y.\n"+
  "const CROWN_POSES={\n"+rows.join(",\n")+"\n};\n");
