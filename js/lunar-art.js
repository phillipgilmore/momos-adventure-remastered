// Painted layers and live lighting for Moonrise and Moon Base. Use world
// coordinates throughout, including the emitters that actually see Momo.
const LunarArt = (() => {
  const {floor, ceiling, ease} = Lunar;
  const view = {x:0, y:0};
  const gear = {
    drill:[45,5,373,530], rover:[424,123,496,395], door:[968,9,568,507],
    box:[575,579,400,406], camera:[1048,547,442,417]
  };
  const crew = {
    rookie:[[555,43,437,452],[532,518,462,438]],
    scientist:[[1045,23,485,474],[1038,529,456,492]],
    warden:[[0,9,548,461],[18,555,492,465]]
  };
  const rocks = {
    rubble:[0,667,617,311], vein:[625,686,520,292], cell:[1190,655,316,322],
    shelf:[31,398,1480,233], cliff:[1,98,1534,217]
  };
  async function load() {
    const files = {crew:"lunar/crew.webp", gear:"lunar/gear.webp", rock:"lunar/rock.webp", reaction:"lunar/startle.svg"};
    if (level.lunar === "surface") {
      files.explorer = "lunar/explorer.webp";
      files.rocket = "sprites/rocket.png";
      files.outpost = "lunar/outpost.webp";
    } else {
      files.specimens = "deep/lanterns.webp";
      files.archive = "lunar/archive.webp";
      files.mother = "lunar/portrait.webp";
      files.ruby = "ruby_mine/ruby.png";
      files.child = momoSheetPath("plain");
      files.miner = momoSheetPath("miner");
    }
    const result = {};
    await Promise.all(Object.entries(files).map(async ([key,file]) => {
      result[key] = await loadImage("art/" + file);
    }));
    return result;
  }

  const state = () => shared.lunar;
  const visible = (x, r = 150) => x + r >= state().camera && x - r <= state().camera + VIEW_W;
  const tau = Math.PI * 2;
  const wave = (period, k = 0) => Math.sin(tickCount / period + k);
  function light(x, y, r, color, power = .6) {
    halo(x,y,r,color,power);
    ctx.globalAlpha = 1;
  }
  function star(x, y, r, color, alpha) {
    glint(x,y,r,color,alpha);
    ctx.globalAlpha = 1;
  }
  function rect(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function line(x,y,u,v,w,color) {
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
  }
  function oval(x,y,w,h,color,stroke = 0) {
    ctx.beginPath(); ctx.ellipse(x,y,w,h,0,0,tau);
    if (stroke) {ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.stroke();}
    else {ctx.fillStyle = color; ctx.fill();}
  }
  function metal(x,y,w,h) {
    const g = ctx.createLinearGradient(0,y,0,y+h);
    for (const [i,c] of [[0,"#f9dca3"],[.08,"#98869b"],[.2,"#43415a"],[.64,"#29263b"],[.85,"#615275"],[1,"#151329"]]) g.addColorStop(i,c);
    rect(x,y,w,h,g);
  }
  function prop(name, x, bottom, w, h) {
    const box = gear[name] || rocks[name];
    h = h || w * box[3] / box[2];
    ctx.drawImage(gear[name] ? state().art.gear : state().art.rock, ...box, x - w / 2, bottom-h, w,h);
  }
  function label(x,y,text,size,color = "#ffe5a0") {
    ctx.font = "900 " + size + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "#100e26";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, size / 5);
    ctx.strokeText(text,x,y);
    ctx.fillStyle = color;
    ctx.fillText(text,x,y);
  }
  function sign(x,y,w,words,size = 21) {
    metal(x-w/2-4,y-24,w+8,49);
    rect(x-w/2,y-20,w,38,"#661e30");
    rect(x-w/2,y-18,w,33,"#391327");
    drawGrabwellPlate(x-w/2+25,y-1,1.42);
    label(x+19,y-1,words,size);
    for (const d of [-1,1]) oval(x+d*(w/2-3),y-19,3,3,"#ffcb74");
  }
  function arrow(x,y,angle,color) {
    ctx.save();
    ctx.translate(x,y); ctx.rotate(angle);
    for (let j = -1; j <= 1; j += 2) line(-6,j*9,3,0,4,color);
    ctx.restore();
  }
  function cone(x,y,end,target,radius,color,amount) {
    const grad = ctx.createLinearGradient(x,y,target,end);
    grad.addColorStop(0,"rgba("+color+",.84)");
    grad.addColorStop(.54,"rgba("+color+",.35)");
    grad.addColorStop(1,"rgba("+color+",.22)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = amount;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x-6,y); ctx.lineTo(x+6,y);
    ctx.lineTo(target+radius,end); ctx.lineTo(target-radius,end); ctx.fill();
    oval(target,end,radius,7,"rgba("+color+",.5)");
    ctx.restore();
  }
  function stars(s) {
    const left = -Math.min(25+s.camera*.058,2088-VIEW_W);
    ctx.drawImage(artImage, left,0,2088,696);
    for (let i=0; i<97; i++) {
      const x = left + (i*847)%2076, y = (i*179)%443;
      const k = Math.max(0,wave(23+i%29,i*43));
      if (k && x > -12 && x < VIEW_W+12) star(x,y,2+5*k,"#fffbeb",k);
    }
    const a = (tickCount + 126) % 438;
    if (a < 65) {
      const x = 966 - a*9, y = 25 + a*3.3;
      for (let i=0; i<30; i++) oval(x+3*i,y-i*1.1,2-i/20,1.4,"rgba(184,245,255,"+(1-i/30)*Math.sin(a*Math.PI/65)+")");
      star(x,y,6,"white",Math.sin(a*Math.PI/65));
    }
    // The uninhabited horizon gives way to an impossible number of lights.
    const road=s.camera-6600;
    const base=1090-(Math.min(5030,road)-3510)*1.166-Math.max(0,road-5030)*.105;
    if (s.discovered && (s.scene!=="discovery" || s.age>104) && base<VIEW_W) {
      ctx.save();
      if(s.scene==="discovery") ctx.globalAlpha=ease((s.age-104)/26);
      const scale = 1.02;
      const origin = Math.max(VIEW_W-2200,base);
      const top = 45;
      ctx.drawImage(s.art.outpost,origin,top,2172*scale,724*scale);
      for (const [dx,dy] of [[189,388],[766,245],[1097,49],[1385,229],[1765,271],[2050,370]]) {
        const x=origin+dx*scale, y=top+dy*scale, a=wave(13,dx)*.47+.51;
        light(x,y,24,"255,35,23",a);
        star(x,y,4+a*6,"#ffb795",a);
      }
      sign(origin+1097*scale,top+232*scale,230,"GRABWELL",27);
      ctx.restore();
    }
    const shade = ctx.createLinearGradient(0,370,0,680);
    shade.addColorStop(0,"#17133500"); shade.addColorStop(1,"#180e43bb");
    rect(0,370,VIEW_W,310,shade);
  }

  function rocket(s) {
    const y = s.rocket ?? 563;
    const open = s.scene !== "landing" || s.age >= 88;
    if (s.scene === "landing" && s.age < 68) {
      for (let i=0; i<7; i++) {
        const x = 200 + 11*(i-3);
        const r = 85 + wave(1.3,i)*23;
        oval(x,y+43,19,r,"#ff9e3877");
        oval(x,y+20,11,r*.8,"#fff7b9dd");
      }
      light(200,y,164,"255,153,61",.93);
    }
    ctx.drawImage(s.art.rocket,open ? 0 : 360,0,360,760,110,y-380,180,380);
    if (!open) {
      ctx.save();
      ctx.beginPath(); ctx.arc(200,y-230,22,0,tau); ctx.clip();
      ctx.drawImage(momoSheet,69,25,148,121,171,y-255,59,51);
      Crown.at(204,y-242,34,-.07);
      ctx.restore();
    } else light(200,y-52,69,"255,172,63",.7);
    drawGrabwellPlate(200,y-129,1.33);
  }

  // Bake the strata once. Each column of the illuminated lip is aligned
  // with the exact contour used to roll, land and cast the contact shadow.
  function bakeBasin(p) {
    const c=document.createElement("canvas");
    c.width=p.right-p.left;
    c.height=675;
    const g=c.getContext("2d"), rock=state().art.rock;
    for(let i=0;i<c.width;i++) {
      const h=p.heights[i];
      const vein=i+163*p.index+13*Math.sin(.017*i)+8*Math.sin(.041*i);
      const j=vein%830,k=vein%1380;
      const u=60+Math.min(j,830-j)*3.3;
      const v=35+Math.min(k,1380-k)*2;
      g.drawImage(rock,u,166,2,141,i,h+36,1,405);
      g.drawImage(rock,v,122,2,160,i,h-15,1,154);
      g.drawImage(rock,v+35,398,2,194,i,h-12,1,54);
    }
    g.globalCompositeOperation="source-atop";
    for(let i=0;i<c.width;i++) {
      const y=p.heights[i];
      const dark=g.createLinearGradient(0,y,0,y+265);
      dark.addColorStop(0,"#f6acff14");dark.addColorStop(.12,"#71368440");
      dark.addColorStop(.43,"#1810349e");dark.addColorStop(1,"#080927ec");
      g.fillStyle=dark;g.fillRect(i,y,1,395);
    }
    // Starlight catches the crest. Dust strata and little impact pockets
    // break up the repeating rock texture at the bottom of each bowl.
    for(let i=0;i<c.width;i+=3) {
      const y=p.heights[i];
      g.fillStyle=i%15===0?"#ffeee6":"#d6baff94";
      g.fillRect(i,y,3,1.4+Math.sin(i*.23));
      if(i%33) continue;
      const h=y+14+Math.abs(Math.sin(i*41))*64;
      g.fillStyle="#1808318c";
      g.beginPath();g.ellipse(i,h,2+Math.abs(Math.sin(i))*6,2.6,0,0,tau);g.fill();
      g.strokeStyle="#c296f785";g.beginPath();g.ellipse(i,h,5,3,0,0,Math.PI);g.stroke();
    }
    // Leave the top intact. Only fracture the wall below the landing lip.
    g.globalCompositeOperation="destination-out";
    for (const dir of [1,-1]) {
      const edge=dir>0 ? 0 : c.width;
      const y=p.heights[edge]+7;
      g.beginPath();g.moveTo(edge,y);
      for(let i=1;i<=24;i++) {
        const depth=7+i*.7+6*Math.sin(i*2+dir)+5*Math.cos(i*3.5+p.index);
        g.lineTo(edge+dir*depth,y+i*17);
      }
      g.lineTo(edge,675);
      g.closePath();g.fillStyle="#000";g.fill();
    }
    return c;
  }

  function basin(p) {
    p.paint ||= bakeBasin(p);
    const h=x=>Lunar.height(p,x);
    for (const [x,size] of [[p.crest-103,184],[p.crest+210,107],[p.right-196,78]]) {
      ctx.save();
      ctx.translate(x,h(x));
      ctx.rotate(Math.atan((h(x+24)-h(x-24))/48));
      prop("rubble",0,14,size);
      ctx.restore();
    }
    ctx.drawImage(p.paint,p.left,0);
    // The cyan chevrons follow the bank. Pressing the suit into the
    // slope lights a ripple that runs just ahead of her.
    for(const dir of [1,-1]) {
      const a=dir===1 ? p.crest+58 : p.right-45;
      for(let i=0;i<4;i++) {
        const x=a+dir*i*32,y=h(x);
        const angle=Math.atan((h(x+3)-h(x-3))/6);
        const lit=(Math.floor(tickCount/8)+4-dir*i)%5===0;
        ctx.save();ctx.translate(x,y+18);ctx.rotate(angle);
        if (lit) light(0,0,31,"32,255,255",.85);
        arrow(1,1,0,"#210b50");
        arrow(0,0,0,lit?"#fffddd":"#7be6ff");
        ctx.restore();
      }
    }
    // Follow the actual arc at each lip. On the second jump the trail
    // kicks up again where the suit can give Momo a second burst.
    const [vx,vy]=p.launch;
    for(let t=4;t<=40;t+=5) {
      const u=p.right+vx*t, v=h(p.right)+Lunar.flightY(vy,t);
      star(u,v,3+1.6*wave(10,t),"#8fffee",.76);
    }
  }

  // The same rising pair of chevrons marks the tap in midair and the
  // takeoff strip in the last crater. Neither is a solid platform.
  function jumpTrail(x,y,vx,vy,steps) {
    const pulse=(tickCount%48)/48;
    for(let i=1;i<=13;i++) {
      const f=i/13,t=steps*f;
      const u=x+vx*t,v=y+Lunar.flightY(vy,t);
      const a=Math.max(0,1-Math.abs(f-pulse)*6);
      if(a) light(u,v,24,"66,232,255",a*.72);
      oval(u,v,4+2*a,4+2*a,"#142651b5");
      oval(u,v,2.5+2*a,2.5+2*a,a>.4?"#fffac0":"#85f7ffd4");
      if(a) star(u,v,10,"#b8ffff",a);
    }
    ctx.save();
    ctx.translate(x,y-30+6*wave(6));
    light(0,0,56,"255,173,54",.55);
    ctx.scale(1.45,1.45);
    for (let i=0;i<2;i++) {
      arrow(0,12*i+2,-Math.PI/2,"#3c1633");
      arrow(0,12*i,-Math.PI/2,i===0?"#fff9af":"#ffbc45");
    }
    ctx.restore();
  }

  function cutter() {
    const {x,y,r}=Lunar.cutter;
    if (!visible(x,480)) return;
    const launch=x-267;
    for (let i=-3;i<=3;i++) {
      const u=launch+i*26;
      const glow=.55+.4*wave(5,-i*.6);
      light(u,y+12,21,"63,231,255",glow*.75);
      arrow(u,y+15,-Math.PI/2,"#acffff");
    }
    jumpTrail(launch,y-29,...Lunar.vault,51);

    // A recessed rotary cutter. Only the exposed semicircle bites.
    ctx.save(); ctx.translate(x,y);
    light(0,-19,118,"255,44,18",.66+.14*wave(5));
    ctx.save();
    ctx.beginPath();ctx.rect(-r-3,-r-3,2*r+6,r+4);ctx.clip();
    ctx.rotate(tickCount*.075);
    oval(0,0,r-9,r-9,"#260e2f");
    for(let i=0;i<14;i++) {
      ctx.rotate(tau/14);
      ctx.beginPath();
      ctx.moveTo(-13,-r+14);ctx.lineTo(8,-r);ctx.lineTo(6,-r+13);
      ctx.lineTo(-6,-r+18);ctx.closePath();
      ctx.lineWidth=5;ctx.strokeStyle="#531734";ctx.stroke();
      ctx.fillStyle="#ff6a33";ctx.fill();
      line(-11,-r+13,8,-r,3,"#fff5a0");
      line(0,-r+16,-4,-r+27,5,"#a95357");
    }
    oval(0,0,r-14, r-14,"#ff3828",5);
    oval(0,0,r-28, r-28,"#e39e64",3);
    ctx.restore();
    for(let i=0;i<15;i++) {
      const a=(tickCount*1.8+13*i)%31;
      const u=-50-a*(1.9+Math.sin(i)),v=-8-a*(3+i%4)+.17*a*a;
      if(v<0) line(u,v,u+4,v+3,2,i%2?"#ffc251":"#fff5ab");
    }
    metal(-89,0,178,27);
    rect(-84,5,168,16,"#22182d");
    for(let i=-5;i<6;i++) line(i*14-6,19,i*14+2,7,7,"#f9ab44");
    oval(0,4,28,28,"#211331");
    oval(0,4,24,24,"#a45648",3);
    drawGrabwellPlate(0,4,1.35);
    for (const d of [-1,1]) {
      const u=d*78;
      metal(u-9,-9,18,10);
      oval(u,-10,7,7,"#ff5343");
      light(u,-10,29,"255,40,15",.5+.46*wave(4));
    }
    ctx.restore();
  }

  function jewel(x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.scale(r/20,r/20);
    const panel=(d,color)=>{
      ctx.fillStyle=color;ctx.fill(new Path2D(d));
    };
    panel("M-22 -4 L-12 -16 H12 L22 -4 L0 20Z","#520f50");
    panel("M-20 -4 L-11 -14 H11 L20 -4 L0 17Z","#f1266b");
    panel("M-19 -4 L-11 -14 H11 L19 -4Z","#ff97bc");
    panel("M-10 -4 L0 -14 L10 -4 L0 16Z","#ff58a8");
    panel("M10 -4 H20 L0 17Z","#a60046");
    line(-19,-4,19,-4,1.6,"#ffe6e1");star(-8,-8,6,"white",1);
    ctx.restore();
  }

  const surveyFrames=[
    [70,10,402,474],[556,60,423,424],[1043,7,455,478],
    [54,512,414,485],[568,543,349,444],[1060,535,420,480]
  ];
  function ore(e) {
    const {site,p,age}=e, y=Lunar.height(p,site);
    ctx.save();ctx.translate(site,y);
    oval(0,2,63,8,"#21112fb0");
    if (!e.found) {
      prop("rubble",0,9,138);
      light(0,-19,83,"255,26,123",.54+.18*wave(11));
      // A single exposed jewel, hemmed in by broken basalt and pink seams.
      for (const d of [-1,1]) {
        ctx.save();ctx.scale(d,1);
        for (const [a,b] of [[5,"#661139"],[2,"#ff7db6"],[.8,"#fff4be"]]) {
          line(9,-26,22,-16,a,b);line(22,-16,35,-18,a,b);
          line(35,-18,43,-8,a,b);line(43,-8,52,-7,a,b);
        }
        ctx.restore();
      }
      jewel(0,-27,20);
      for(const i of [-1,1]) prop("rubble",i*19,7,i===1?54:63);
      for(let i=0;i<2;i++) arrow(0,-84+i*13+4*wave(9),Math.PI/2,"#ffed9a");
    } else {
      for (const i of [-1,1]) prop("rubble",i*42,7,38);
      if (age>=0 && age<43) {
        const t=age/43;
        light(0,-24,132,"255,124,169",.9*(1-t)**3);
        for (let i=0;i<13;i++) {
          const d=i%2?1:-1, x=d*(10+t*(60+13*(i%7)));
          const h=Lunar.height(p,site+x)-y;
          const u=Math.min(1,t*(1+(i%5)*.16));
          if(u===1) continue;
          ctx.save();
          ctx.translate(x,h-28*(1-u)-u*(1-u)*(108+(i%6)*43));
          ctx.rotate(i+u*d*6);
          prop("rubble",0,6,(23+5*(i%5))*(1-u*u));
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
  function survey(s,e) {
    const {p,site,home,age}=e;
    if(!visible(home,470) && !visible(e.x)) return;
    const y=Lunar.height(p,e.x);
    ore(e);
    const boxX=p.index===2 ? Lunar.cutter.x+132 : home+117;
    prop("box",boxX,Lunar.height(p,boxX)+6,74);
    drawGrabwellPlate(boxX,Lunar.height(p,boxX)-29,1.3);
    if(e.chase) {
      const flying=ease(e.lift/45);
      const tilt=Math.atan((Lunar.height(p,e.x+6)-Lunar.height(p,e.x-6))/12);
      oval(e.x,y,41-19*flying,5,"#1c113e82");
      ctx.save();ctx.translate(e.x,y-e.lift);
      ctx.rotate(tilt*.55*(1-flying)+e.dir*.16*flying);
      const h=Lunar.uniforms.explorer.height;
      if(e.lift>0) {
        ctx.save();ctx.scale(e.dir,1);
        ctx.translate(-36,-67);ctx.rotate(.24);
        const burn=27+7*wave(1.45);
        light(0,22,50,"255,73,19",.8);
        oval(0,11+burn*.76,8,burn,"#ff6636");
        oval(0,10+burn*.5,5,burn*.72,"#ffe998");
        metal(-11,-20,22,34);
        rect(-10,9,20,4,"#ffbe57");
        ctx.restore();
      } else if(e.stepSpeed>3) {
        for(let i=0;i<5;i++){
          const a=(tickCount*1.8+4*i)%20;
          oval(-e.dir*(24+2*a),-a*(1-a/20)*3,6-a*.25,3,"#ebcfff9f");
        }
      }
      Stride.draw("explorer",s.art.explorer,0,0,120,h,e.dir,e.travel||0,true,surveyFrames[5]);
      light(13*e.dir,-h,41,"255,32,21",.72+.25*wave(3));
      label(13*e.dir,-h-20,"!",25+12*(1-ease(e.chase/22)),"#ff7655");
      ctx.restore();
      return;
    }
    const t=(s.time+67*p.index)%226;
    const excited=age>=0 && age<108;
    const leap=excited?Math.sin(Math.PI*clamp((age-14)/49,0,1)):0;
    const dx=-15*leap;
    const x=e.x+dx;
    const frame=excited ? age<10?1:age<35?2:age<65?3:4 :
      t<69?0:t<105?1:t<156?2:t<186?1:0;
    const top=y-6-47*leap;
    const [sx,sy,sw,sh]=surveyFrames[frame];
    const size=frame===1?114:frame===4?122:137;
    const w=size*sw/sh;
    if (e.found && !excited) jewel(boxX,Lunar.height(p,boxX)-78,18);
    oval(x,y-2,47-18*leap,6,"#1c113e82");
    if(!excited) {
      // Scoop the rock, hang on to it for a beat, then let it drift down.
      const flight=clamp((t-75)/43,0,1)-clamp((t-144)/37,0,1);
      const rockX=x-71+17*flight;
      const rockY=y-6-87*flight-55*Math.sin(flight*Math.PI);
      if(frame===0) {
        const u=x-41+12*wave(7);
        light(u,y-10,39,"122,255,111",.54);
        oval(u,y-5,26+7*wave(5),4,"#99ff76",2);
      }
      ctx.save();ctx.translate(rockX,rockY-9);ctx.rotate(flight*tau);
      prop("rubble",0,11,42);ctx.restore();
    }
    ctx.save();ctx.translate(x,top);ctx.scale(-1,1);
    ctx.rotate(.02*wave(9,p.index)-.1*leap);
    ctx.drawImage(s.art.explorer,sx,sy,sw,sh,-w/2,-size,w,size);
    ctx.restore();
    if(excited && age<35) {
      const f=age/35;
      const u=site+(e.x-site-49)*f;
      const v=y-27-112*f-110*Math.sin(f*Math.PI);
      light(u,v,44,"255,93,152",.75);
      jewel(u,v,14);
    }
    if (age>=38 && age<98) PictureCue.heart(x+4,top-size-11-(age-38)*.54,14,1-ease((age-78)/20));
  }


  function surface(s) {
    for (const [x,y,k,w] of [
      [48,564,"rubble",267],[683,566,"rubble",131],[1253,454,"rubble",134],
      [2490,515,"rubble",196],[10685,519,"rubble",177],[11214,518,"vein",136],
      [11560,558,"rover",185],[11930,555,"vein",119],[12450,555,"rubble",151],
      [13370,381,"vein",125],[13700,382,"rubble",130],[14060,536,"rover",182],
      [14704,536,"vein",135],[15680,515,"vein",141],[16270,515,"box",104],[16370,515,"box",74]
    ]) {
      if (!visible(x)) continue;
      prop(k,x,y,w);
      if (k === "vein") {
        light(x,y-30,86,"250,30,64",.45+.15*wave(17,x));
        star(x+12,y-51,9,"#ffe2aa",.5+wave(15,x)*.5);
      }
      if (k === "rover") {
        drawGrabwellPlate(x+20,y-49);
        light(x+4,y-124,23,"255,44,7",.5+.5*wave(8));
      }
    }
    if (visible(200)) rocket(s);
    if (visible(16960,266)) {
      prop("door",16960,519,447);
    }
    for (const p of s.land) {
      const w = p.right - p.left, x = p.left + w/2, y = p.top;
      if (!visible(x,w/2)) continue;
      if (p.heights) { basin(p); continue; }
      if (p.tide) {
        prop("shelf",x,y+79,w+19,97);
        light(x,y+47,87,"55,211,255",.67);
        for (let i=0;i<12;i++) {
          const a = (tickCount+i*17)%82;
          star(x+wave(34,i)*w*.34,y+131-a,3.5,"#adffff",Math.sin(a/82*Math.PI));
        }
      } else {
        // Crop a slice of the rock painting at a consistent scale. The
        // exposed seam is dust, independent of the depth of the cliff.
        const sw = Math.min(1532, w*1.37);
        const sx = Math.floor((1533-sw)*(.5+.5*Math.sin(p.left)));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p.left,y-31);
        ctx.lineTo(p.right,y-31);
        for (const d of [1,-1]) {
          for (let j=0;j<=22;j++) {
            const i=d>0?j:22-j;
            const inset=i===0?0:Math.sin(2*i)*9+Math.sin(i*7.2)*5+i*.65;
            ctx.lineTo(x+d*(w/2-inset),y+i*18);
          }
        }
        ctx.clip();
        ctx.drawImage(s.art.rock,sx,173,sw,141,p.left-18,y+43,w+36,Math.max(130,638-y));
        const shade = ctx.createLinearGradient(0,y,0,675);
        shade.addColorStop(0,"#2c1240a1"); shade.addColorStop(1,"#100d2cd1");
        rect(p.left-18,y+45,w+36,343,shade);
        // Follow a broken seam between the lit cap and shadowed cliff.
        ctx.beginPath();
        ctx.moveTo(p.left-12,y-29);
        for (let i=0;i<=w+48;i+=24) ctx.lineTo(p.left-12+i,y+80+14*Math.sin(i*.71)+6*Math.cos(i*.3));
        ctx.lineTo(p.right+12,y-29);
        ctx.clip();
        ctx.drawImage(s.art.rock,sx,98,sw,217,p.left-11,y-25,w+22,126);
        ctx.restore();
        prop("shelf",x,y+53,w+35,69);
        if (p.left > 11300) {
          const end=p.left;
          light(end,y+116,123,"255,79,26",.51+.1*wave(12));
          for (let i=0;i<18;i++) {
            const a = (tickCount*1.2+i*31)%189;
            star(end-i*7+Math.sin(i+a/19)*9,677-a,2+i%3,"#ffb363",1-a/189);
          }
        }
      }
    }
    const fault=s.basins[1], lip=fault.right;
    if(visible(lip+590,350) && (player.x<lip || s.boost)) {
      const [vx,vy]=fault.launch;
      const apex=Lunar.apexTick(vy);
      jumpTrail(lip+vx*apex,Lunar.height(fault,lip)+Lunar.flightY(vy,apex)-22,vx,Lunar.boostSpeed,74);
    }
    cutter();
    for (const e of s.explorers) survey(s,e);
    for (const d of s.drills) {
      if (!visible(d.x)) continue;
      const y = d.tip;
      // The piston and its lamp share the drive that moves the drill bit.
      for (let i=-1;i<=1;i++) rect(d.x+13*i-7,0,14,Math.max(0,y-215),["#553647","#dc9954","#8b7688"][i+1]);
      prop("drill",d.x+wave(.59)*d.stroke*2,y,192,283);
      for (let i=0;i<7;i++) {
        const phase=(s.time+d.offset)%228;
        const lit=phase>=32+i*12 && phase<174;
        const color=lit?"#ff4e33":"#60fff5";
        rect(d.x-49+14*i,d.y+8,10,6,color);
      }
      if (d.warning || d.stroke>.5) {
        light(d.x,y-156,61,"255,45,12",.63+.35*wave(3));
        oval(d.x,d.y-1,58,7,"#ff4522b0");
        if (d.stroke > .96) {
          for (let j=0;j<25;j++) {
            const f = (tickCount+j*5)%21/21;
            oval(d.x+f*(j%2?1:-1)*(60+j*2),d.y-Math.sin(f*Math.PI)*(10+3*j),3,2,"#ffb645");
          }
        } else line(d.x,y,d.x,d.y,2,"#ff5758b0");
      }
    }
    for (const g of s.stones) {
      if ((s.collected & g.bit) || !visible(g.x)) continue;
      light(g.x,g.cy,61,"51,251,251",.6);
      oval(g.x,g.cy,34,34,"#9afaffbb",2);
      prop("cell",g.x,g.cy+27,55);
      star(g.x+12,g.cy-13,10,"#ecffff",.5+wave(9,g.x)*.5);
      for (let i=0;i<3;i++) {
        const a = tickCount/31 + i*tau/3;
        star(g.x+Math.cos(a)*34,g.cy+Math.sin(a)*34,5,"white",1);
      }
    }
  }

  function moonShield(s,x,y) {
    const active=s.guard || s.bloom;
    const a=s.guard?Math.min(1,s.guard/20):s.bloom/48;
    const r=46+4*wave(7)+13*(1-a);
    if(active) {
      ctx.save();ctx.globalAlpha=a;
      oval(x,y,r,r,"#7eefff34");
      oval(x,y,r,r,"#a3ffff",3);
      for(let i=0;i<6;i++) {
        const t=tickCount/20+i*tau/6;
        star(x+r*Math.cos(t),y+r*Math.sin(t),6,"#e0ffff",a);
      }
      ctx.restore();
    }
    // Crystals trail the backpack between saves, separate from jet exhaust.
    for(let i=0;i<s.shields;i++) {
      const cx=x-player.facing*(40+16*i),cy=y-21+5*wave(9,i);
      light(cx,cy,22,"62,247,255",.7);
      prop("cell",cx,cy+10,20);
    }
  }

  // Assemble the two hangars from unlit window panes. The original outer
  // panels have painted security cameras and searchlights on the towers.
  function hangar(archive,x,arrival) {
    ctx.save();
    ctx.translate(x,70);
    ctx.scale(1,540/510);
    const panel=(image,left,right,at=left,width=right-left)=>{
      ctx.drawImage(image,left,0,right-left,510,at,0,width,510);
    };
    const instruments=(left,right)=>{
      ctx.drawImage(archive,105,512,162,510,left,0,right-left,510);
      for(const edge of [left,right]) metal(edge-6,0,12,510);
    };
    if (arrival) {
      panel(archive,326,1210);
      panel(artImage,0,167);
      instruments(167,326);
    } else {
      panel(artImage,0,801);
      panel(artImage,1019,1408,1019,350);
      instruments(801,1019);
    }
    ctx.translate(1536,0);
    ctx.scale(-1,1);
    panel(artImage,0,167);
    if(arrival) instruments(167,326);
    ctx.restore();
  }

  function laboratory(s) {
    // Keep moving details registered to the glass, even while the camera is
    // panning independently of Momo. The two hangars end at the gravity lab.
    const shift = s.camera * .77;
    const span = 1536;
    for (let j=Math.floor(shift/span); j*span<shift+VIEW_W; j++) {
      const x = j*span - shift;
      const lab = j>=2;
      const specimen = j===4;
      if (lab) ctx.drawImage(specimen ? s.art.archive : artImage,0,512,1536,510,x,70,span,540);
      else hangar(s.art.archive,x,j===0);
      if (specimen) {
        // Put the readouts over the fossil lamps, clear of the Warden's
        // sweep. Keep the skull and horn visible beneath the last display.
        for(const [cx,bottom,sy] of [[563,218,48],[769,209,118],[960,186,296]]) {
          const left=x+cx-79;
          metal(left,69,158,bottom-69);
          for(let k=bottom-100;k>95;k-=9) rect(left+10,k,138,5,"#101025");
          ctx.drawImage(s.art.archive,113,512+sy,138,78,left+6,bottom-92,146,86);
          for (const u of [4,154]) oval(left+u,bottom-6,2,2,"#f6c587");
        }
        for (const dx of [90,1448]) {
          light(x+dx,348,90,"255,18,73",.5+.24*wave(12));
          star(x+dx+4,317,13,"#fffada",.5+.42*wave(12));
        }
      } else if (lab) {
        for (const [cx,w] of [[93,27],[221,63],[1040,67],[1395,25]]) {
          for (let i=0;i<24;i++) {
            const a = (tickCount*(.62+i%4*.19)+i*87)%218;
            oval(x+cx+Math.sin(17*i)*w+wave(16,i)*5,432-a,1+i%4,1+i%4,"#b5ffff98",1);
          }
          light(x+cx,297,114,"21,215,255",.22+.1*wave(23,cx));
        }
        const brightness=.35+.28*wave(6)+.14*wave(3);
        light(x+722,213,137,"129,62,246",brightness);
        for (let k=0;k<5;k++) {
          const a=tickCount/43+k*1.25;
          let u=x+722, v=240;
          for (let i=1;i<=7;i++) {
            const xx=x+722+Math.sin(a)*i*11+wave(1.6,i+k)*6;
            const yy=240+Math.cos(a)*i*11+wave(1.2,i)*3;
            line(u,v,xx,yy,1.7,"#efc5ffcf");
            u=xx; v=yy;
          }
        }
        for (const cx of [76,520,909,1456]) light(x+cx,177,43,"255,47,25",.52+.47*wave(16,cx));
      } else if (j===1) {
        for (let i=0;i<11;i++) {
          const a=(i*29+tickCount)%335;
          star(x+385+a,497+Math.sin(a)*3,5,"#ffebff",.5+.45*wave(5,i));
        }
      }
      rect(x-1,0,span+2,675,lab?"#0d06296c":"#110d276b");
      metal(x-9,66,18,525);
      for (let k=0;k<6;k++) rect(x-6,94+86*k,12,78,"#27192d");
    }
    const shade = ctx.createLinearGradient(0,300,0,580);
    shade.addColorStop(0,"#11042400"); shade.addColorStop(1,"#100923ba");
    rect(0,300,VIEW_W,280,shade);
  }

  function deck(left,y,right,up) {
    ctx.save();
    ctx.translate(left,y); ctx.scale(1,up?-1:1);
    const w=right-left;
    rect(0,0,w,102,"#19132c");
    for (let i=0;i<w;i+=338) {
      if (!visible(left+i,345)) continue;
      const size=Math.min(w-i,338);
      ctx.drawImage(artImage,364,462,size,47,i,0,size,52);
      ctx.drawImage(artImage,45,10,size,43,i,52,size,49);
      line(i,52,i+size,52,3,"#100e22");
    }
    metal(0,0,w,12);
    rect(0,0,w,2,"#ffddac");
    ctx.restore();
  }

  function field(l,r) {
    const t=tickCount;
    rect(l,ceiling,r-l,floor-ceiling,"#6be2ff16");
    for (let i=0;i<2;i++) {
      const x = i?r:l;
      const a = i?Math.PI/2:-Math.PI/2;
      const glow = ctx.createLinearGradient(x-48,0,x+48,0);
      glow.addColorStop(0,"#40ceff00"); glow.addColorStop(.5,"#56e7ffd0"); glow.addColorStop(1,"#40ceff00");
      rect(x-48,ceiling,96,floor-ceiling,glow);
      for (let j=0;j<6;j++) arrow(x,126+(j*74+(i?t:440-t%440)*2)%440,a,"#e4ffff");
      metal(x-60,ceiling-14,120,23); metal(x-60,floor-6,120,27);
      light(x,ceiling,98,"63,224,255",.7);
      light(x,floor,98,"63,224,255",.7);
    }
    for (let j=0;j<46;j++) {
      const x=l+(j*131)%(r-l), y=floor-((j*19+t*(.74+j%3*.23))%(floor-ceiling));
      if (visible(x)) line(x,y,x,y+12,1.6,"#b8fbff77");
    }
  }

  function conveyor(l,r,y) {
    ctx.save();
    ctx.translate(l,y); ctx.scale(1,y===floor?1:-1);
    const w=r-l;
    rect(0,0,w,43,"#0d1627");
    for (let j=16;j<w;j+=36) {
      oval(j,24,15,15,"#807886"); oval(j,24,10,10,"#353048");
      line(j,24,j+wave(6)*9,24+Math.cos(tickCount/6)*9,3,"#dfbe89");
    }
    for (let i=(tickCount*2.48)%44-44;i<w;i+=44) {
      metal(i,-1,41,10);
      if (i+22<w) arrow(i+22,24,0,"#ffca49");
    }
    ctx.restore();
  }

  function laser(l) {
    const {left:x,top:y,bottom:y2,right}=l;
    if (!visible(x,right-x+90)) return;
    const beam = (x,y,u,v) => {
      if (l.on) {
        line(x,y,u,v,21,"#ff175244");
        line(x,y,u,v,9,"#ff0635");
        line(x,y,u,v,3,"#ffefe3");
      } else if (l.warning) line(x,y,u,v,2,"#ffad6694");
      for (const [a,b] of [[x,y],[u,v]]) {
        metal(a-16,b-7,32,14);
        const color=l.on?"#ff4c63":l.warning?"#ffb946":"#54ffc1";
        oval(a,b,8,6,color);
        light(a,b,38,l.on?"255,28,53":l.warning?"255,151,13":"36,253,128",l.warning ? .55 + wave(2)*.4 : .72);
      }
    };
    if (right>x) {
      beam(x,y,right,y);
      for (let j=x;j<right;j+=54) line(j,y,j+33,y2,3,"#ff244889");
    } else beam(x,y,x,y2);
  }

  function lock(p) {
    const u=p.charge/36, open = u===1, color=open?"#70ffad":"#ffcc59";
    const x=p.x, y=p.y, d=y===floor || y===318 ? -1 : 1;
    const end=p.gate;
    const rail=d<0?ceiling+35:ceiling+69;
    for (const [w,c] of [[10,"#140f24"],[3,color]]) {
      line(x,y,x,rail,w,c); line(x,rail,end,rail,w,c);
    }
    metal(end-37,ceiling-5,74,47);
    if (!open) {
      const h=(floor-ceiling)*(1-u*.46);
      for (let i=0;i<h;i+=40) {
        metal(end-27,ceiling+i,54,40);
        rect(end-18,ceiling+i+7,36,4,"#e4463d");
      }
      light(end,ceiling+37,58,"255,59,22",.64);
    } else arrow(end,335,0,color);
    metal(x-76,y-6,152,18);
    rect(x-66,y-5,132,8,"#40243d");
    rect(x-66,y-5,132*u,8,color);
    light(x,y,86,open?"64,255,101":"255,158,44",.45+.16*wave(8));
    if (!open) {
      oval(x,y+d*103,31,31,"#170f2ddd");
      oval(x,y+d*103,31,31,color,3);
      label(x,y+d*103,"↓",32);
      if (u>0) {
        ctx.beginPath(); ctx.arc(x,y+d*103,37,-Math.PI/2,tau*u-Math.PI/2);
        ctx.strokeStyle="#73ffc5"; ctx.lineWidth=5; ctx.stroke();
      }
    } else label(x,y+d*102,"✓",31,color);
  }

  function interior(s) {
    for (const [x,y,txt] of [[3410,175,"X-RAY"],[4870,179,"LAB  01"],[8960,179,"LAB  02"],[11490,176,"TOP SECRET"]]) {
      if (visible(x)) sign(x,y,197,txt,21);
    }
    deck(0,ceiling,collision.width,true);
    deck(0,floor,12970,false);
    deck(13210,floor,collision.width,false);
    for (const [l,r] of Lunar.inverted) if (visible(l,r-l)) field(l,r);
    for (const [l,r,y] of Lunar.belts) if (visible(l,r-l)) conveyor(l,r,y);
    for (const p of s.land) {
      if (!visible(p.left,260)) continue;
      const w=p.right-p.left;
      if (p.top>=450) {
        prop("box",p.left+w/2,floor+1,w+3,floor-p.top+5);
        drawGrabwellPlate(p.left+w/2,p.top+54,1.4);
      } else {
        for (const x of [p.left+18,p.right-18]) {
          line(x,ceiling,x,p.top,7,"#131125"); line(x-1,ceiling,x-1,p.top,2,"#c78f6e");
        }
        metal(p.left,p.top,w,34);
        rect(p.left,p.top,w,3,"#ffe5a2");
        for (let i=14;i<w;i+=29) line(p.left+i,p.top+9,p.left+i-10,p.top+25,6,"#f7aa3a");
      }
    }
    for (const l of s.lasers) laser(l);
    for (const p of s.locks) if (visible(p.x,495)) lock(p);
    if (visible(13090,500)) chamber(s);
  }

  function chamber(s) {
    const t=s.scene==="resonance"?s.age:0;
    const x=13090, lift=s.drop||0;
    const q=ease((t-65)/66), y=421-q*91+wave(14)*q*9;
    metal(x-293,100,586,391);
    rect(x-280,114,560,362,"#0e0d27");
    for (let i=0;i<10;i++) line(x-273,130+37*i,x+273,130+37*i,1,"#2e2141");
    for (let i=-8;i<=8;i++) line(x+i*32,115,x+i*32,475,1,"#2e2141");
    sign(x,149,240,"PROJECT  02",22);
    for (const d of [-1,1]) {
      const cx=x+d*157;
      oval(cx,300,107,107,"#56243b",4);
      oval(cx,300,105,105,"#071228");
      if (q>0) {
        light(cx,300,139,"238,58,150",q*.5);
        ctx.save();
        ctx.globalAlpha=q;
        if (d>0) ctx.drawImage(s.art.mother,cx-72,212,146,175);
        else ctx.drawImage(s.art.child,0,0,224,224,cx-74,238,155,155);
        for (let j=-80;j<90;j+=5) rect(cx-80,300+j,162,2,"#2e173d51");
        ctx.restore();
        oval(cx,300,105,105,"#ffb6d7",2);
        line(cx,415,x,415,2,"#ff6f96");
        line(cx,405,cx,424,2,"#ffbdcd");
      } else label(cx,298,"?",55,"#966781");
      if (t>130) {
        for (let j=0;j<23;j++) {
          const a=(j/23+t/172)%1;
          const amp=Math.sin(Math.PI*a)*14;
          const bx=cx-d*a*155;
          const h=Math.cos(a*12+tickCount/14)*amp;
          line(bx,419+h,bx,419-h,2,j%2?"#ff8da5":"#70eeff");
        }
      }
    }
    if (t>0 && t<74) {
      const a=ease(t/73);
      const cx=t<34?13310:player.x+28;
      const color=t<34?"245,63,44":"78,254,245";
      cone(x,y,580,cx,61,color,.8);
      const sy=477+97*Math.sin(a*Math.PI*2)**2;
      line(cx-50,sy,cx+50,sy,2,"#bfffff");
      if (t<34) label(13310,422,"×",43,"#ff493f");
    }
    if (t>65) {
      const a=wave(9)*.16+.63;
      for (let i=0;i<3;i++) {
        const r=(t*1.18+i*83)%250;
        oval(x,y,r,r,"rgba(255,188,147,"+(1-r/250)*q*.77+")",3);
      }
      light(x,y,170,"255,38,95",a*q);
      light(x,y,70,"255,184,108",q);
      for (let i=0;i<19;i++) star(x+wave(27,i)*59,y+wave(22,i*2)*64,6,"#fff3ad",a);
    }
    const fall=ease((t-204)/48);
    const r=38-30*fall;
    const cy=y+(533+lift-y)*fall;
    if (fall) light(x,cy,71,"255,77,152",.98);
    ctx.drawImage(s.art.ruby,x-r,cy-r,r*2,r*2);
    rect(x-120,floor,240,104,"#080316");
    for (const dx of [-111,111]) {
      metal(x+dx-6,495,12,206);
      light(x+dx,574,50,"255,32,61",.62);
    }
    metal(x-120,floor+lift,240,39);
    for (let j=0;j<7;j++) arrow(x-94+j*31,floor+19+lift,Math.PI/2,"#ffc454");
    if (lift) light(x,678,238,"254,26,79",.85);
  }

  // The same bulbs on the rail and the receivers fill in order. The
  // gap stays dark until the coil actually connects.
  function coils(e) {
    const m=e.magnet;
    const color=m.live?"#edffff":m.charge>.68?"#ff8245":"#61ffff";
    const pulse=m.live?1:m.charge;
    function terminal(u,v) {
      light(u,v,43+30*pulse,m.live?"95,220,255":"255,151,27",.16+.56*pulse);
      metal(u-30,v-7,60,14);
      rect(u-26,v-4,52,8,"#16162b");
      for(let i=0;i<5;i++) rect(u-24+10*i,v-3,8,6,
        i+.1<5*pulse?color:"#4c4360");
      for(const d of [-1,1]) {
        line(u+29*d,v-3,u+29*d,v+3,7,"#d87537");
        oval(u+29*d,v,2,2,"#ffed9e");
      }
    }
    terminal(e.home,e.ground+12);
    for(const [u,v] of m.tips) {
      if(v>ceiling+20) {
        for(const d of [-1,1])line(u+17*d,ceiling,u+17*d,v,3,"#303356");
        for(let y=ceiling+10;y<v-10;y+=14) {
          metal(u-21,y,42,9);
          rect(u-11,y+4,22,3,color);
        }
      }
      terminal(u,v);
      if(m.charge>.5)star(u,v+6,4+6*m.charge,"#ffad48",.8);
    }
    if(m.live || m.charge>.15) {
      const x=e.x-e.dir*17,t=m.age;
      light(x,e.y-9,57,"90,220,255",.28+.48*pulse);
      for(let i=0;i<9;i++) {
        const p=((i*17+t)%23)/23;
        star(x+(i%2?1:-1)*(12+p*46),e.y-3-p*(19+i*4),5*(1-p),"#fcfd9e",pulse);
      }
    }
    for(const arc of m.arcs) {
      ctx.beginPath();
      for(const [u,v] of arc)ctx.lineTo(u,v);
      ctx.lineJoin="round";
      for(const [w,c] of [[26,"#7f69ff48"],[11,"#25ccffaf"],[4,"#faffff"]]) {
        ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
      }
    }
  }
  function jolt(e,h) {
    const {age,live}=e.magnet;
    if(!live && age>=63) return;
    if(live) {
      light(0,-h*.6,104,"96,236,255",.39);
      for(let i=0;i<10;i++) {
        const a=tau*i/10+.1*Math.sin(age);
        const x=53*Math.cos(a),y=-h*.6+68*Math.sin(a);
        const u=14*Math.cos(a),v=14*Math.sin(a);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+u-v*.4,y+v+u*.4);
        ctx.lineTo(x+u+v*.4,y+v-u*.4);ctx.lineTo(x+2*u,y+2*v);
        ctx.lineWidth=3;ctx.strokeStyle=i%2?"#fff374":"#d6ffff";ctx.stroke();
      }
    } else {
      const f=(age-27)/36;
      for(let i=0;i<3;i++) {
        const a=i*tau/3+age*.18;
        star(30*Math.sin(a),-h-14+9*Math.cos(a),9,"#ffe558",1-f);
        oval(-16+i*13+9*wave(8,i),-h-32*f-8*i,6+6*f,8+4*f,"rgba(214,206,231,"+(.45*(1-f))+")");
      }
    }
  }
  function patrol(s) {
    for (const b of s.beams) {
      if (!visible(b.x,410)) continue;
      const c=b.sees?"255,38,48":"255,185,57";
      if (!b.guard) {
        if (!s.base) {
          metal(b.x+11,b.y-94,16,b.end-b.y+97);
          metal(b.x+8,b.y-98,68,15);
          metal(b.x-6,b.end-22,52,23);
          light(b.x+19,b.y-98,22,"255,67,13",.47+.41*wave(9));
          for (let j=b.y;j<b.end;j+=42) line(b.x+12,j,b.x+26,j+20,5,"#e3a050");
        }
        prop("camera",b.x+26,b.y+13,107);
      }
      cone(b.x,b.y,b.end,b.target,b.radius,c,.98);
      light(b.x,b.y,48,c,.75);
    }
    for (const e of s.staff) {
      if (!visible(e.x)) continue;
      if (e.role==="scientist" && e.ground<floor) metal(e.home-e.range-43,e.ground,2*e.range+86,11);
      if(e.magnet) coils(e);
      const last=e.home===13310;
      const startled=e.sees || e.magnet?.live || (last && s.age>=77);
      const frame=crew[e.role][Number(startled || e.pose)];
      const warden=e.role==="warden";
      const h=Lunar.uniforms[e.role].height;
      const w=h*frame[2]/frame[3];
      const walking=!warden && e.range && e.y===e.ground;
      const y=e.y;
      ctx.save();
      ctx.translate(e.x,y);
      ctx.scale(e.dir,1);
      if (warden) {
        const plume=-w*.37, tail=e.pose?-.4:-.29;
        light(plume,h*tail,32+8*wave(2),"255,119,28",.71);
        for (let i=0;i<3;i++) {
          const f=(s.time/13+i/3)%1;
          oval(plume-16*f,h*tail+30*f,3*(1-f),5*(1-f),"#ffbe50bc");
        }
      } else {
        oval(0,e.ground-y,37,5,"#09042473");
        if (!walking) ctx.rotate(.024*wave(5,e.x));
      }
      if (walking || e.magnet) {
        const rig=e.role==="rookie" ? (startled?"lunge":"lunar") : (startled?"alarm":"scientist");
        Stride.draw(rig,s.art.crew,0,0,w,h,1,e.travel,startled && !e.magnet,frame,ctx,e.magnet);
      } else ctx.drawImage(s.art.crew,...frame,-w/2,-h,w,h);
      if(e.magnet) jolt(e,h);
      if (!startled && !warden) drawGrabwellPlate(e.role==="rookie"?-6:-19,-h*.38,.55);
      if (e.role==="scientist" && !startled) light(w*.39,-h*.6,24,"255,26,66",.54);
      ctx.restore();
      if (startled && !e.magnet?.live) label(e.x,y-h-18,"!",25,"#ffbd4f");
    }
  }

  function reaction(s,x,y) {
    const t=s.age;
    const col=t<37 || (t>=83 && t<88)?0:t<44?1:t<67?2:3;
    const scale=player.h/MOMO.box;
    const recoil=Math.sin(Math.PI*clamp((t-37)/33,0,1));
    ctx.drawImage(s.art.reaction,col*448,0,448,448,
      x-112*scale-6*recoil,y+28-192*scale-3*recoil,224*scale,224*scale);
    Crown.frame(CROWN_POSES["lunar/startle"][col],x-6*recoil,y+28-3*recoil,224*scale,1,"space");
    if (t>40 && t<80) PictureCue.rays(x+39,y-30,-.75,.49*Math.sin(Math.PI*(t-40)/40));
  }

  function actors(s) {
    const x=player.x+28, y=player.y+28;
    if (!s.scene && s.support && !s.base) {
      ctx.save();ctx.translate(x,player.y+55);ctx.rotate(s.tilt);
      oval(0,0,30,4,"#23113259");ctx.restore();
    }
    Pneumatics.draw(s);
    if (s.travelling) return;
    if(!s.base && !s.scene) moonShield(s,x,y);
    if (player.hidden) light(x,player.lifted?y-9:y+9,55,"73,216,237",.48);
    if (!(s.scene==="landing" && s.age<96)) {
      if (s.plume || (!s.base && s.boost && player.downwardForce && !s.scene)) {
        const a=x-22*player.facing;
        if (s.plume) {
          light(a,y+31,52,"54,223,255",.96);
          oval(a,y+32,5,9+s.plume*.63,"#c5ffff");
        }
        star(a,y+3,6,"#8dffff",.93);
      }
      ctx.save();
      ctx.translate(x,y); ctx.rotate(s.spin); ctx.translate(-x,-y);
      if (s.tilt) {
        ctx.translate(x,y+28);ctx.rotate(s.tilt);ctx.translate(-x,-y-28);
      }
      if (s.scene==="discovery" && s.age>=31 && s.age<157) reaction(s,x,y);
      else drawMomo(view,s.scene==="resonance" && s.age>=251?s.art.miner:momoSheet);
      ctx.restore();
    }
    if (s.alarm) {
      const u=s.alarm/Lunar.limit;
      const ay=player.lifted?y+63:y-64;
      oval(x,ay,17,17,"#130f28");
      ctx.beginPath(); ctx.arc(x,ay,16,-Math.PI/2,tau*u-Math.PI/2);
      ctx.strokeStyle=u>.5?"#ff4553":"#ffce48"; ctx.lineWidth=4; ctx.stroke();
      label(x,ay,"!",20);
    }
    drawEffects(view);
  }

  function draw() {
    const s=state();
    ctx.save();
    // Use bilinear/mipmap sampling for the large parallax layers. Reserve
    // high quality downsampling for the small painted faces and suits.
    ctx.imageSmoothingQuality = "medium";
    const cx=s.look?s.px-s.start-34:s.scene==="landing"?255:s.scene==="arrival"?400:s.scene==="siphon"?598:540;
    const cy=s.scene==="discovery"?337+188*(1-ease((s.age-113)/46)):s.scene==="landing"?337:443;
    ctx.translate(cx,cy);
    ctx.scale(s.zoom,s.zoom);
    ctx.translate(-cx,-cy);
    if (s.base) laboratory(s);
    else stars(s);
    ctx.translate(-s.camera,0);
    if (s.base) interior(s);
    else surface(s);
    ctx.imageSmoothingQuality = "high";
    Trails.gate();
    patrol(s);
    actors(s);
    ctx.restore();
    if (s.fade) rect(0,0,VIEW_W,675,"rgba(9,4,25,"+s.fade+")");
  }
  return {load,draw};
})();
