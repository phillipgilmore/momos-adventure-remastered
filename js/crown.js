// The same little garland grows from Pip's first gift to the reunion.
// Keep the route with this playthrough. Sea and Jungle can be reached
// from either side of the fork, even if a checkpoint restarts the level.
const Crown=(()=>{
  const trail=["meadow","volcano","ice","lavaCave","lavaRun","underwaterCave","sea","jungle","home"];
  const state=()=>shared.crown;
  const count=()=>state()?.leaves.size || 0;
  // The single effect channel is already playing the crack in the ice,
  // the moths' alarm or the cascade. Let those sounds finish.
  const bell=new Audio();

  function begin(id,previous) {
    bell.pause();
    const index=trail.indexOf(id);
    // A level selected directly previews the crown she'd arrive wearing.
    const leaves=new Set(previous ? previous.leaves : trail.slice(0,index<0?trail.indexOf("ice"):index));
    if(id==="meadow") leaves.clear();
    const lower=index>=0 && (!previous || previous.lower);
    return {lower,leaves,gift:null};
  }
  function eligible() {
    return state().lower && !state().leaves.has(levelId);
  }
  function award() {
    if(eligible()) state().leaves.add(levelId);
  }
  function offer(duration,dx,dy) {
    if(!eligible() || state().gift) return;
    state().gift={at:tickCount,duration,dx,dy};
    bell.src=asset("art/cloud/bell"+Math.min(6,count())+".mp3");
  }
  function finish(won) {
    // A late landing near the long-neck's tail can shorten the ride.
    if(won && state().gift) award();
    state().gift=null;
    bell.pause();
  }
  function tick() {
    const gift=state().gift;
    if(!gift) return;
    const age=tickCount-gift.at-gift.duration;
    if(age===0) {
      award();
      bell.volume=.66;
      bell.play().catch(()=>{});
    }
    if(age>16) bell.volume=.66*Math.max(0,(30-age)/14);
    if(age>=30) {
      bell.pause();
      state().gift=null;
    }
  }

  // Draw once per stage of growth, at print-like resolution for closeups.
  const cache=new Map();
  function shape(g,d,fill,edge,width) {
    const p=new Path2D(d);
    if(edge) {g.strokeStyle=edge;g.lineWidth=width;g.stroke(p);}
    if(fill) {g.fillStyle=fill;g.fill(p);}
  }
  function bead(g,x,y,r,color) {
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  function gold(g) {
    const light=g.createLinearGradient(0,-36,0,0);
    light.addColorStop(0,"#fffab1");light.addColorStop(.26,"#ffea49");
    light.addColorStop(.68,"#ffb314");light.addColorStop(1,"#da5410");
    shape(g,"M0 0 Q-17 -9 0 -36 Q17 -13 0 0Z",light,"#632522",3.4);
    shape(g,"M0 -2 Q12 -13 0 -32Z","#f5840f");
    shape(g,"M0 -1 L0 -31 M0 -9 L6 -16 M0 -15 L-5 -21 M0 -20 L4 -25",null,"#fff6a0",1.55);
    shape(g,"M-5 -14 Q-6 -21 0 -32",null,"#ffffdd",1.9);
  }
  function flower(g,x,y) {
    g.save();g.translate(x,y);
    for(let i=0;i<5;i++) {
      g.rotate(2*Math.PI/5);
      shape(g,"M0 0 C-13 -9 3 -17 4 -9 Q6 -4 0 0Z","#f66682","#73243c",2.7);
      bead(g,-.5,-7,2.6,"#ffbeac");
    }
    bead(g,0,0,4.8,"#a94631");bead(g,0,0,3.6,"#ffe439");bead(g,-1,-1,1.7,"#fffad9");
    g.restore();
  }
  function art(n) {
    if(cache.has(n)) return cache.get(n);
    const pic=document.createElement("canvas");
    pic.width=360;pic.height=216;
    const g=pic.getContext("2d");
    g.scale(3,3);g.translate(60,46);g.lineCap="round";g.lineJoin="round";
    const vine="M-48 18 Q-34 -3 0 1 Q34 -3 48 18";
    shape(g,vine,null,"#41192e",13);
    shape(g,vine,null,"#567722",8);
    shape(g,vine,null,"#e2d853",2.5);
    // Grow outwards in pairs. Spread early leaves far enough apart to
    // read as individual gifts even on a phone.
    for(let i=n-1;i>=0;i--) {
      const ring=Math.ceil(i/2),side=i%2?-1:1;
      g.save();
      g.translate(side*ring*4.8,-2-ring*.6);
      g.rotate(side*ring*(n<=3?.44:n<=5?.36:.258)-.035);
      g.scale(1-ring*.055,1-ring*.046);
      gold(g);g.restore();
    }
    for(const dir of [-1,1]) {
      g.save();g.scale(dir,1);
      for(const [x,y,a] of [[8,0,-.38],[13,1,.33],[31,7,-.20],[35,9,.55]]) {
        g.save();g.translate(x,y);g.rotate(a);
        shape(g,"M0 0 Q8 -10 19 -1 Q9 7 0 0Z","#8eb731","#43202b",2.8);
        shape(g,"M1 0 Q10 -4 16 -1",null,"#eff675",2.3);g.restore();
      }
      flower(g,29,4);
      bead(g,15,3,3.2,"#ffde62");
      g.restore();
    }
    bead(g,0,0,10,"#5c1932");bead(g,0,0,8.4,"#ffda4c");
    bead(g,0,0,6.6,"#b61540");bead(g,0,-1,5.2,"#fd4053");bead(g,-2,-3,2.5,"#fff9c2");
    cache.set(n,pic);
    return pic;
  }

  function at(x,y,width,angle=0,flat=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(width/108,width/108*flat);
    const origin=state()?.gift && ctx.getTransform();
    ctx.drawImage(art(count()),-60,-46,120,72);
    ctx.restore();
    return origin;
  }
  // Coordinates relative to Momo's hooves, after the sprite flip,
  // pillow squash, ski slope or somersault has been applied.
  const bands={plain:-28,space:-43,miner:-47,scuba:-33,winter:-37};
  function frame(pose,x,y,size,dir=1,outfit="plain",hidden=false) {
    const [hx,hy,angle,sx,sy]=pose;
    ctx.save();ctx.translate(x,y);ctx.scale(dir*size/224,size/224);
    ctx.translate(hx-112,hy-192);ctx.rotate(angle*Math.PI/180);ctx.scale(sx,sy);
    const origin=at(0,bands[outfit]??bands.plain,96,-.075,hidden?.68:1);
    ctx.restore();
    return origin;
  }
  function sprite(sheet,action,col,size) {
    const outfit=sheet.src?.match(/momo_(\w+)/)?.[1] || level.player.outfit;
    const poses=CROWN_POSES[outfit] || CROWN_POSES.plain;
    const row=MOMO.rows[action] ?? MOMO.winterRows[action];
    return frame(poses[row][col],0,0,size,1,outfit,action==="hide");
  }
  // Hand-painted scenes use cropped illustrations. The first three
  // numbers are relative to the centre and width of each crop.
  const paintings={
    airborne:[[.17,-.105,.49,.26],[.15,-.145,.42,.24],[.17,-.055,.36,-.08,.7],[.18,-.055,.37,.22,.7]],
    wet:[[.18,-.26,.49,-.12],[.125,-.23,.46,.14],[.14,-.285,.48,-.08],[.03,-.27,.415,-.11]],
    reunion:[[-.207,.082,.206,-.4],[-.24,-.033,.195,-.35],[-.247,-.064,.185,-.19],[-.295,-.14,.182,-.3]],
    thoughts:[null,[.066,-.358,.423,-.46],null,[-.074,-.395,.405,-.48]],
    lost:[[.229,-.308,.33,-.32],[.26,-.34,.32,.57],[.11,-.223,.48,.17]]
  };
  function painted(set,pose,x,y,w,h,tilt=0,dir=1) {
    const [u,v,band,angle,flat]=paintings[set][pose];
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(dir,1);
    at(w*u,h*v,w*band,angle,flat);
    ctx.restore();
  }
  function portrait(face) {
    const g=document.getElementById("modal-crown").getContext("2d");
    g.clearRect(0,0,400,400);
    const chilly=face.includes("chilly");
    const w=chilly?210:249;
    g.drawImage(art(count()),200-w/2,chilly?68:42,w,w*.6);
  }

  // A familiar face in the light, a leaf, then a little starburst at
  // the clasp. The existing exit keeps moving under this wordless beat.
  function overlay() {
    const gift=state()?.gift;
    if(!gift?.target) return;
    const target=gift.target;
    gift.target=null;
    const {at:start,duration,dx,dy}=gift;
    const t=tickCount-start, p=Math.min(1,t/duration);
    const k=p*p*(3-2*p);
    const x=target.e,y=target.f;
    // Let the leaf stay behind briefly while Momo slides past it.
    gift.origin ??= [clamp(x+dx,108,VIEW_W-108),clamp(y+dy,106,VIEW_H-80)];
    const [fromX,fromY]=gift.origin;
    const u=fromX+(x-fromX)*k+20*Math.sin(p*3*Math.PI)*(1-k);
    const v=fromY+(y-fromY)*k-45*Math.sin(Math.PI*p);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    if(p<1) {
      const a=clamp(Math.min(p*6,(.89-p)*3.5),0,1);
      const mx=fromX+Math.sign(dx)*32,my=fromY-49;
      halo(mx,my,96,"255,199,83",a*.72);
      Meadow.leafMemory(state().mother,mx,my,Math.sign(dx),a);
      const glow=Math.min(1,p*7);
      halo(u,v,64,"255,177,35",glow*.81);
      ctx.save();ctx.globalAlpha=glow;ctx.translate(u,v);
      ctx.rotate(-.3+.8*Math.sin(p*8));ctx.scale(1.42-k,1.42-k);ctx.translate(0,18);
      gold(ctx);ctx.restore();
      glint(u-5,v-9,9,"#fffef2",glow);
    }
    const burst=clamp((t-duration+5)/34,0,1);
    for(let i=0;i<9;i++) {
      const angle=i*2.4+t*.03,r=16+7*Math.sin(i+t*.16)+burst*55;
      glint(u+Math.cos(angle)*r,v+Math.sin(angle)*r,3+i%4+5*Math.sin(burst*Math.PI),
        i%2?"#ffcf43":"#fff9c7",Math.min(1,p*5)*(1-burst));
    }
    ctx.restore();
  }
  return {begin,finish,count,eligible,offer,award,tick,at,frame,sprite,painted,portrait,overlay};
})();
