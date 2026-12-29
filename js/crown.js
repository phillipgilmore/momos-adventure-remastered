// The same little garland grows from Tyla's first gift to the reunion.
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
    stopPortrait();
    const index=trail.indexOf(id);
    // A level selected directly previews the crown she'd arrive wearing.
    const leaves=new Set(previous ? previous.leaves : trail.slice(0,index<0?trail.indexOf("ice"):index));
    if(id==="meadow") leaves.clear();
    const lower=index>=0 && (!previous || previous.lower);
    const trails=new Set(previous?.trails);
    // Remember the early gifts without drawing a trail Mom never took.
    const ruby=previous ? previous.ruby : ["sun","cloud","falling","beach"].includes(id);
    return {id,lower,leaves,trails,ruby,pickedAt:null};
  }
  function eligible() {
    return state().lower && !state().leaves.has(levelId);
  }
  function award() {
    if(eligible()) state().leaves.add(levelId);
  }
  // The local exit decides when Momo reaches its leaf. Award it on
  // contact, independent of the camera, elapsed time or the win card.
  function collect() {
    if(!eligible()) return;
    const note=Math.min(6,count());
    award();
    state().pickedAt=tickCount;
    bell.src=asset("art/cloud/bell"+note+".mp3");
    bell.volume=.66;
    bell.play().catch(()=>{});
    for(let i=0;i<12;i++) {
      const a=i*2.4, speed=1.1+(i%4)*.55;
      addEffect("sparkle",player.x+player.w/2,player.y+player.h*.5,
        Math.cos(a)*speed,Math.sin(a)*speed-1,4+i%5,i%2?"#ffcb23":"#fff2a6");
    }
  }
  function touch(x,y) {
    if(x>=player.x-6 && x<=player.x+player.w+6 &&
       y>=player.y-6 && y<=player.y+player.h+6) collect();
  }
  function finish() {
    state().pickedAt=null;
    bell.pause();
  }
  function tick() {
    const at=state().pickedAt;
    if(at===null) return;
    const age=tickCount-at;
    if(age>=22) finish();
    else if(age>12) bell.volume=.66*(22-age)/10;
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
  // Gameplay and the close-up share the same fan. Open the first
  // pair wide, then make space for the outer leaves as they arrive.
  function slot(i,n) {
    const ring=Math.ceil(i/2),side=i%2?-1:1;
    return {x:side*ring*4.8,y:-2-ring*.6,
      angle:side*ring*(n<=3?.44:n<=5?.35:.262)-.035,
      w:1.12*(1-ring*.05),h:1.36*(1-ring*.038)};
  }
  function blade(g,{x,y,angle,w,h}) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
    gold(g);g.restore();
  }
  function loose(x,y,r,angle) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.scale(r/18,r/18);ctx.translate(0,18);
    gold(ctx);ctx.restore();
  }
  function band(g) {
    const vine="M-48 18 Q-34 -3 0 1 Q34 -3 48 18";
    shape(g,vine,null,"#41192e",13);
    shape(g,vine,null,"#567722",8);
    shape(g,vine,null,"#e2d853",2.5);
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
  }
  // The mine, the two skies and the final portrait use the same cut gem.
  function prism(g,x,y,r,angle=0,icy=false) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r/20,r/20);
    g.lineJoin="round";
    const outline="M0 -20 L10 -4 L8 9 L0 20 L-9 10 L-11 -3Z";
    shape(g,outline,icy?"#356bdf":"#ba164b","#291549",4.7);
    shape(g,"M0 -20 L-11 -3 L-4 3 L2 -9Z",icy?"#baffff":"#ffaae0");
    shape(g,"M0 -20 L10 -4 L2 -9Z","#fcf6ff");
    shape(g,"M2 -9 L10 -4 L8 9 L0 16 L-4 3Z",icy?"#72ddff":"#ff2863");
    shape(g,"M-11 -3 L-4 3 L0 20 L-9 10Z",icy?"#543cb7":"#720d56");
    shape(g,"M10 -4 L-4 3 L8 9Z",icy?"#e0ffff":"#ff7985");
    shape(g,outline,null,icy?"#8cffff":"#ffb6cf",1.6);
    shape(g,"M0 -18 L-4 3 L0 18 M-10 -3 L-4 3 L9 -4",null,"#fff6fe",1.25);
    if(!icy) shape(g,"M-3 8L-8 2 M-3 9L7 3 M-3 2L5 -6",null,"#fff2df",1.45);
    g.restore();
  }
  function art(n) {
    const upper=!state().lower, ruby=state().ruby;
    const key=upper ? (ruby?"ruby":"sky") : n;
    if(cache.has(key)) return cache.get(key);
    const pic=document.createElement("canvas");
    pic.width=384;pic.height=258;
    const g=pic.getContext("2d");
    g.scale(3,3);g.translate(64,60);g.lineCap="round";g.lineJoin="round";
    if(upper) {
      // Blue crystals at the fork, then one ruby leaf from the geode.
      for(const d of [-1,1]) {
        prism(g,d*28,-10,16,d*1.1,true);
        prism(g,d*18,-20,21,d*.57,true);
      }
      if(ruby) prism(g,0,-29,27);
    } else for(let i=n-1;i>=0;i--) blade(g,slot(i,n));
    band(g);
    cache.set(key,pic);
    return pic;
  }

  // A discovery Momo can bring home. Never count these as Mom's leaves.
  function moons(crown=state()) {
    const marks=crown?.trails;
    return marks?Number(marks.has("moon"))+Number(marks.has("moonBase"))+Number(marks.has("ruby")):0;
  }
  function silver(g) {
    const n=moons();
    if(!n) return;
    g.save();
    for(let i=0;i<n;i++) {
      const u=[0,-36,36][i],v=i?4:-2;
      g.save();g.translate(u,v);g.rotate(i===1?-.32:i===2?.32:0);
      const gem=new Path2D("M0 -19 Q6 -6 13 0 Q6 5 0 14 Q-7 5 -13 0 Q-6 -6 0 -19");
      g.lineWidth=6;g.strokeStyle="#2a2658";g.stroke(gem);
      g.fillStyle=i?"#4ba4ff":"#63fff5";g.fill(gem);
      g.strokeStyle="#d8fffe";g.lineWidth=2.7;g.stroke(gem);
      g.fillStyle="#fff";g.fill(new Path2D("M0 -14L3 -3L0 6L-5 -1Z"));
      g.restore();
    }
    if(n===3) {
      g.fillStyle="#f2ffff";g.strokeStyle="#25317b";g.lineWidth=2;
      const crescent=new Path2D("M-16 -24 Q0 -13 16 -24 Q1 -1 -16 -24");
      g.stroke(crescent);g.fill(crescent);
    }
    g.restore();
  }
  function at(x,y,width,angle=0,flat=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(width/108,width/108*flat);
    ctx.drawImage(art(count()),-64,-60,128,86);
    silver(ctx);
    ctx.restore();
  }
  // Coordinates relative to Momo's hooves, after the sprite flip,
  // pillow squash, ski slope or somersault has been applied.
  const bands={plain:-28,space:-43,miner:-47,scuba:-33,winter:-37};
  function frame(pose,x,y,size,dir=1,outfit="plain",hidden=false) {
    const [hx,hy,angle,sx,sy]=pose;
    ctx.save();ctx.translate(x,y);ctx.scale(dir*size/224,size/224);
    ctx.translate(hx-112,hy-192);ctx.rotate(angle*Math.PI/180);ctx.scale(sx,sy);
    at(0,bands[outfit]??bands.plain,96,-.075,hidden?.56:1);
    ctx.restore();
  }
  function sprite(sheet,action,col,size) {
    const outfit=sheet.src?.match(/momo_(\w+)/)?.[1] || level.player.outfit;
    const poses=CROWN_POSES[outfit] || CROWN_POSES.plain;
    const row=MOMO.rows[action] ?? MOMO.winterRows[action];
    frame(poses[row][col],0,0,size,1,outfit,action==="hide");
  }
  // Hand-painted scenes use cropped illustrations. The first three
  // numbers are relative to the centre and width of each crop.
  const paintings={
    airborne:[[.17,-.105,.49,.26],[.15,-.145,.42,.24],[.17,-.055,.36,-.08,.56],[.18,-.055,.37,.22,.56]],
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
  // The game clock stops on a result card. Use one short, cancellable
  // animation on the card's own canvas. It never changes progress.
  const mix=(a,b,p)=>a+(b-a)*p;
  function ease(t,a,b) {
    const p=clamp((t-a)/(b-a),0,1);
    return p*p*(3-2*p);
  }
  function gleam(g,x,y,r,alpha) {
    if(alpha<=0) return;
    g.save();g.globalAlpha=alpha;g.translate(x,y);g.scale(r,r);
    shape(g,"M0 -1 Q.09 -.08 .82 0 Q.09 .08 0 1 Q-.09 .08 -.82 0 Q-.09 -.08 0 -1",
      "#fffde8","#ffb930",.08);
    g.restore();
  }
  // Follow the leaf with the amber eyes from tools/make_faces.py.
  // The eye sockets stay fixed relative to her stripes and muzzle.
  function lookUp(g,side,p) {
    if(p<=0) return;
    g.save();g.globalAlpha=p;
    g.translate(0,92);g.scale(600/136,600/136);
    for(const dir of [-1,1]) {
      g.save();g.translate(13*dir,0);g.scale(-dir,1);
      const eye=new Path2D("M-10 1 C-10 -15 9 -15 10 0 Q10 12 1 11 Q-9 11 -10 1Z");
      g.clip(eye);
      g.fillStyle="#fffefc";g.fill(eye);
      const amber=g.createLinearGradient(0,-9,0,8);
      amber.addColorStop(0,"#31152a");amber.addColorStop(.6,"#a94414");amber.addColorStop(1,"#ffce46");
      const x=1-dir*side*3*p,y=-3.6*p;
      g.fillStyle=amber;g.beginPath();g.ellipse(x,y,7.6,10,0,0,Math.PI*2);g.fill();
      g.fillStyle="#261120";g.beginPath();g.ellipse(x,y-2,5.8,7.4,0,0,Math.PI*2);g.fill();
      bead(g,x+dir*3,y-3.5,2.9,"white");bead(g,x-dir*2,y+3,1.4,"#fffc");
      g.strokeStyle="#29162e";g.lineWidth=2;g.stroke(eye);
      shape(g,"M-10 2 C-11 -12 6 -15 9 -4",null,"#29162e",2.9);
      g.restore();
    }
    g.restore();
  }
  function closeup(g,n,t) {
    const last=slot(n-1,n),dir=last.x<0?-1:1;
    const pan=ease(t,380,1460),rest=ease(t,1930,2700);
    const zoom=1+.46*pan-.34*rest;
    const flight=ease(t,470,1510);
    const pop=Math.sin(Math.PI*ease(t,1510,1850));
    const shine=ease(t,1260,1560)*(1-ease(t,1770,2310));
    g.clearRect(0,0,1200,600);
    g.save();g.translate(600,212+81*pan-57*rest+13*pop);
    g.scale(zoom,zoom);g.rotate(dir*.041*Math.sin(Math.PI*pan));
    g.drawImage(modalFace,-300,-208,600,600);
    g.lineJoin=g.lineCap="round";
    lookUp(g,dir*(1-flight),ease(t,370,780)*(1-ease(t,1600,1980)));

    // Work in the same units as the crown on the sprite. Float the
    // middle of the leaf along an arc, then seat its stem in the vine.
    g.scale(3.12,3.12);
    const angle=last.angle+dir*(1-flight)*(.93*Math.cos(flight*8)-.35);
    const h=last.h*(1.2-.2*flight+.19*pop);
    const x=mix(dir*122,last.x+18*last.h*Math.sin(last.angle),flight);
    const y=mix(18,last.y-18*last.h*Math.cos(last.angle),flight)-24*Math.sin(Math.PI*flight);
    const leaf={x:x-18*h*Math.sin(angle),y:y+18*h*Math.cos(angle),angle,h,
      w:last.w*(1.3-.3*flight+.13*pop)};
    const appear=ease(t,360,600);
    g.save();
    g.globalAlpha=appear;
    const light=g.createRadialGradient(x,y,0,x,y,38+shine*15);
    light.addColorStop(0,"#ffffbf");light.addColorStop(.45,"#ffd44baf");light.addColorStop(1,"#ffae1600");
    bead(g,x,y,54,light);
    blade(g,leaf);
    g.restore();
    for(let i=n-2;i>=0;i--) {
      const pose=slot(i,n);
      pose.angle=mix(slot(i,n-1).angle,pose.angle,ease(t,950,1450));
      blade(g,pose);
    }
    band(g);
    for(let i=0;i<12;i++) {
      const a=i*2.4+flight*.9,r=12+i%5*3+ease(t,1490,2170)*31;
      gleam(g,x+r*Math.cos(a),y+r*Math.sin(a),1+i%3+shine*1.8,
        appear*(1-ease(t,1620,2200))*(.68+.31*Math.sin(t*.011+i)));
    }
    const tipX=leaf.x+33*h*Math.sin(angle),tipY=leaf.y-33*h*Math.cos(angle);
    gleam(g,tipX,tipY,3+6*shine,appear);
    g.restore();
  }

  let animation, portraitId=0;
  function stopPortrait() {
    portraitId++;
    if(animation) cancelAnimationFrame(animation);
    animation=null;
  }
  function portrait(face,won) {
    stopPortrait();
    const pic=document.getElementById("modal-crown"),n=count();
    const g=pic.getContext("2d");
    const earned=won && state().leaves.has(levelId);
    modalEl.classList.toggle("leaf-award",earned);
    pic.width=earned?1200:400;
    pic.height=earned?600:400;
    if(!earned) {
      const kind=face.match(/momo_face_(\w+)\.png/)?.[1];
      const id=portraitId;
      function garland(front) {
        if (id!==portraitId) return;
        const icy=kind==="chilly";
        const scale=(icy?210:249)/120;
        g.save();
        g.translate(200,224);
        if (kind==="dizzy") g.rotate(-Math.PI/30);
        g.translate(0,icy?-76:-87);
        if (kind==="netted") g.scale(.88,.60); // The sack folds the long leaves down.
        g.drawImage(art(n),-64*scale,-60*scale,128*scale,86*scale);
        g.scale(scale,scale);silver(g);
        g.restore();
        if (front) {
          // Reapply the exact foreground from the face builder only where
          // the leaves cover it. Elsewhere the PNG already has that glaze.
          g.save();
          g.globalCompositeOperation="source-atop";
          g.drawImage(front,0,0,pic.width,pic.height);
          g.restore();
        }
      }
      if (won || !kind || kind==="cry" || kind==="grin") return garland();
      return loadImage("art/faces/"+kind+"_front.svg").then(garland,()=>garland());
    }
    const quiet=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start;
    function paint(now) {
      animation=null;
      if(modalEl.classList.contains("hidden")) return;
      if(modalFace.complete) {
        if(!modalFace.naturalWidth) return;
        start ??= now;
        const t=quiet?2700:now-start;
        closeup(g,n,t);
        if(t>=2700) return;
      }
      animation=requestAnimationFrame(paint);
    }
    animation=requestAnimationFrame(paint);
  }

  // The stem stays planted on the terrain while the tip stirs.
  // Draw in the host's coordinate system, including a rocking whale
  // or the hinge of the ice shelf. The reef carries its leaf in a bubble.
  function resting(x,y,angle,r=21) {
    if(!eligible()) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle+.065*Math.sin(tickCount*.083));
    marker(0,-r,0,r);
    ctx.restore();
  }
  function marker(x,y,angle,r) {
    if(!eligible()) return;
    const pulse=.5+.5*Math.sin(tickCount*.069);
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);
    ctx.lineJoin=ctx.lineCap="round";
    halo(0,0,r*2.5,"255,178,41",.54+.26*pulse);
    ctx.globalAlpha=1;
    loose(0,0,r,0);
    glint(-r*.21,-r*.42,4+6*pulse,"#fffdd7",1);
    glint(r*.48,-r*.93,2+5*(1-pulse),"#ffea83",1-pulse);
    ctx.restore();
  }
  return {begin,finish,prism,count,moons,eligible,collect,touch,award,tick,at,frame,sprite,painted,portrait,resting,marker,loose};
})();
