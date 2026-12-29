// The herd closes ranks around its young. Momo can earn a place among
// them. Later she can choose the ground route or a lift from Tyla's mom.
const Volcano = (() => {
  const {sin, cos, PI}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
  const state=()=>shared.volcano;
  const route=()=>level.caldera;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const inRange=([l,r])=>cx()>=l && cx()<=r;
  const carrying=()=>!!state().trip;
  const ground=x=>state().height[clamp(Math.floor(x),0,collision.width-1)];
  const poolAt=x=>state().pools.find(p=>x>=p.left && x<p.right);
  const ink="#41263d";
  const load=()=>Promise.all([loadImage("art/volcano/ferns.webp"),Meadow.revelations.load()]);
  const progress=(t,start,end)=>ease((t-start)/(end-start));
  const chime=()=>playEffect("art/meadow/answer.mp3");
  const bounce=()=>playEffect("art/cave/bounce.mp3");

  function floor(x,y) {
    const top=([l,r,h])=>x>=l && x<r && y>=h && y<h+4;
    return route().clouds.some(top) || route().crowns.some(top);
  }

  function begin([ferns,pictures],fromMeadow) {
    const s=shared.volcano={
      height:[], banks:[], pools:[], trip:null, wait:0,
      art:Meadow.revelations.art(pictures), scene:null, age:0, imagined:false, puzzled:null,
      herdDone:cx()>=route().herd.landing, flown:cx()>4760, landed:0, takeoff:0, startX:0
    };
    // The dino's feet and neck are also solids. Past the last tree use
    // the level ground beneath them. Everything else comes from the map.
    let last=null;
    for (let x=0;x<collision.width;x++) {
      let y=0;
      if (x>=level.dinoRide.frame.x) y=483;
      else while (y<collision.height && cellAt(x,y)===EMPTY) y++;
      const lava=cellAt(x,y)===PIT;
      s.height.push(y);
      if (!last || last.lava!==lava || Math.abs(y-s.height[x-1])>1) {
        last={left:x,top:y,lava};
        (lava ? s.pools : s.banks).push(last);
      }
      last.right=x+1;
    }
    s.vents=route().vents.map(([x,rise,period,offset])=>({x,rise,period,offset,base:poolAt(x).top}));
    s.leaves=foliage(ferns);
    s.basin=paintBanks();
    if (fromMeadow) {
      s.trip="arrival";
      player.x=-76;
      player.y=84;
      player.hidden=true;
      animateMomo();
    }
  }

  // A vent swells for half a second before throwing one glob. Animation
  // and contact both sample this parabola. The little droplets are safe.
  function eruption(v) {
    const age=(tickCount+v.offset)%v.period;
    const t=age/74;
    return {t, warn:clamp((age-v.period+34)/34,0,1),
      x:v.x+sin(PI*2*t)*9, y:v.base-4*v.rise*t*(1-t)};
  }

  function nearHerd() {
    const h=route().herd;
    return !state().herdDone && cx()>=h.shelter && cx()<=h.gate && Math.abs(feet()-536)<9;
  }

  // Only the first guess and the recognition take the camera away.
  // A mistake is one elastic motion, with control back on touchdown.
  function scene(name) {
    const s=state();
    s.scene=name;
    s.age=s.wait=0;
    s.startX=cx();s.startY=feet();
    player.speed=player.downwardForce=player.jumpHeight=0;
    player.hidden=false;
    player.facing=1;
    jumpHeld=keys.up;
  }
  function place(x,y) {
    player.x=x-player.w/2;
    player.y=y-player.h;
  }
  function story() {
    const s=state();
    if (!s.scene) return false;
    const t=++s.age;
    jumpHeld=keys.up;
    if (s.scene==="wish" || s.scene==="memory") {
      const memory=s.scene==="memory";
      if (t===(memory?40:30)) playEffect(memory?"art/cave/chime.mp3":"art/meadow/tyla.mp3");
      if (memory && t===210) chime();
      if (t>=(memory?280:244)) {
        s.scene=null;
        player.hidden=false;
        animateMomo();
      }
    } else {
      const high=s.scene==="buck";
      const u=clamp((t-8)/(high?52:25),0,1);
      const x=mix(s.startX,high?147:421,u);
      const y=mix(s.startY,ground(high?147:421),u)-(high?161:45)*4*u*(1-u);
      place(x,y);
      if (t===8) bounce();
      if (u===1) {
        s.scene=null;
        s.puzzled=tickCount;
        player.squash=1;
        kickDust([-1.6,-.8,.8,1.6]);
        animateMomo();
      }
    }
    tickEffects();
    return true;
  }
  function meetHerd() {
    const s=state(), h=route().herd;
    if (!s.imagined) {
      // Finish an early jump before the close-up. Only the adult at
      // the front of the herd can stop her forward motion.
      if (cx()>h.gate) player.x=h.gate-player.w/2;
      if (cx()>=h.approach && onGround(player)) {
        s.imagined=true;
        scene("wish");
      }
      return;
    }
    if (cx()<h.gate-36) return;
    const airborne=feet()<530 || player.downwardForce!==0;
    if (airborne) {
      if (player.downwardForce<0) return;
      // Her jump can clear a frill, but there is a second row behind it.
      if (feet()<425) return;
      scene("buck");
    } else if (cx()>h.gate) {
      place(h.gate,536);
      scene("jostle");
    }
  }

  function atNest() {
    return inRange(route().nest) && Math.abs(feet()-508)<11;
  }

  function step() {
    const s=state();
    const x=cx(), y=feet();
    // Keep both ears on screen at the top of a jump from a high bough.
    if (player.downwardForce<0 && y<=69) {
      player.downwardForce=level.gravity;
      player.jumpHeight=0;
    }
    if (poolAt(x) && y>=ground(x)) return finish("pit");
    for (const vent of s.vents) {
      if (Math.abs(x-vent.x)>42) continue;
      const blob=eruption(vent);
      const gapX=Math.max(0,Math.abs(blob.x-x)-13);
      const gapY=Math.max(0,Math.abs(blob.y-(y-player.h/2))-16);
      if (blob.t<1 && gapX*gapX+gapY*gapY<13*13) return finish("pit");
    }
    if (!s.herdDone) {
      meetHerd();
      if (s.scene) return;
    }
    const offer=nearHerd() ? "herd" : atNest() ? "flight" : null;
    s.wait=offer && player.hidden ? s.wait+1 : 0;
    if (s.wait>=24) {
      s.startX=x;
      s.trip=offer;
      s.puzzled=null;
      s.takeoff=tickCount;
      s.wait=0;
      player.facing=1;
      player.speed=player.downwardForce=player.jumpHeight=0;
      if (offer==="flight") s.flown=false;
    }
  }

  // Once she's aboard, the animals take the whole trip even if Down is
  // released. Use game ticks so the moving feet and their passenger agree.
  const stampede={run:76,brake:236,brink:264,throw:289,land:357};
  function herd(t) {
    const {lead,brink}=route().herd;
    const {run,brake,brink:stop,throw:launch}=stampede;
    // Constant pace between the acceleration and braking ramps.
    const ramp=stop-brake;
    const elapsed=clamp(t-run,0,stop-run);
    const distance=elapsed<ramp ? elapsed**2/(2*ramp) :
      t>brake ? stop-run-ramp-(stop-run-elapsed)**2/(2*ramp) : elapsed-ramp/2;
    const x=mix(lead,brink,distance/(stop-run-ramp));
    const speed=progress(t,run,run+ramp)*(1-progress(t,brake,stop));
    const dip=Math.sin(Math.PI*progress(t,40,72))+
      progress(t,stop-3,launch-9)-1.36*progress(t,launch-9,launch)+.36*progress(t,launch,launch+15);
    const bob=sin(t*.32)*4*speed;
    return {x,speed,dip,bob,back:536-1.15*(87-bob-dip*20)};
  }

  function flight(t) {
    const s=state();
    const u=clamp((t-49)/184,0,1);
    // Climb before heading out over the first vent, even from the far
    // edge of the nest. Clear its highest eruption with room to spare.
    const x=mix(s.startX,route().roost,ease((u-.11)/.89));
    const high=mix(508,198,ease(u/.36));
    const y=mix(high,route().crowns[0][2],ease((u-.59)/.41))-16*sin(PI*ease((u-.36)/.5));
    const down=ease(t/49);
    return {x,y,wingX:mix(4206+48*sin(s.takeoff*.024),x,down),
      wingY:mix(151+14*sin(s.takeoff*.05),y-41,down)};
  }

  function ride() {
    const s=state(), t=tickCount-s.takeoff;
    let x,y,last;
    if (s.trip==="arrival") {
      const p=ease(t/94);
      x=mix(-56,147,p);
      y=mix(124,ground(147),p)-25*sin(p*PI);
      last=t>=94;
    } else if (s.trip==="herd") {
      const h=herd(t), {landing}=route().herd;
      const first=progress(t,8,34), second=progress(t,39,72);
      const leap=clamp((t-stampede.throw)/(stampede.land-stampede.throw),0,1);
      // One little hop to the lilac auntie, then onto the leader's back.
      x=mix(mix(mix(s.startX,483,first),h.x-12,second),landing,leap);
      y=mix(mix(mix(536,457,first),h.back,second),ground(landing),leap)
        -53*sin(PI*first)-65*sin(PI*second)-208*4*leap*(1-leap);
      if (t===8 || t===39 || t===stampede.throw) bounce();
      if (leap>0 && leap<.85 && t%3===0)
        addEffect("sparkle",x-14,y-21,-1,.4,3+t%5,t%2?"#fff8aa":"#ffce53");
      if (t===stampede.run+4) playEffect("art/cave/rumble.mp3");
      last=t>=stampede.land;
      if (last) s.herdDone=true;
      if (h.speed>0 && t%3===0) addEffect("puff",h.x-32,536,-2,-.45,7,"#efd198");
    } else {
      const pos=flight(t);
      x=pos.x; y=pos.y;
      last=t>=233;
      if (last) s.flown=true;
    }
    player.x=x-player.w/2;
    player.y=y-player.h;
    jumpHeld=keys.up;
    if (last) {
      s.landed=tickCount;
      if (s.trip==="arrival") s.arrived=tickCount;
      if (s.trip==="herd") scene("memory");
      s.trip=null;
      player.squash=.8;
      for (let i=-2;i<=2;i++) addEffect("sparkle",x+i*9,y-24,i*.8,-1.7,5,"#ffdb5c");
    }
  }

  // The patrol has a moment to see what's coming. A hoof-print squash,
  // a spin in the dust and two very dazed, harmless Rookies.
  function scatter(e) {
    const s=state();
    if (e.homeX>route().herd.brink) return false;
    if (s.herdDone) {
      e.gone=true;
      return true;
    }
    if (s.trip!=="herd") return false;
    const h=herd(tickCount-s.takeoff);
    const dx=h.x+57-(e.x+e.w/2);
    if (dx<-212) return false;
    e.speed=e.downwardForce=0;
    e.facing=-1;
    e.pose=dx<-100?2:5;
    e.phase="recover";
    if (dx<0) return true;
    if (!e.trampled) {
      e.trampled=tickCount;
      for (let i=-3;i<=3;i++) addEffect("puff",e.x+22,532,i*1.6,-2,11,"#ffe0ab");
    }
    const t=tickCount-e.trampled;
    const flight=clamp((t-8)/53,0,1);
    e.y=536-e.h-233*4*flight*(1-flight);
    if (t>64) e.gone=true;
    return true;
  }
  function drawRookie(e,v) {
    const t=tickCount-e.trampled, air=clamp((t-8)/53,0,1);
    const squash=progress(t,0,4)-progress(t,8,13);
    const x=e.x+e.w/2-v.x, y=e.y+e.h-v.y;
    const height=e.h+e.pad.top;
    ctx.save();
    ctx.translate(x-74*air,y);
    ctx.scale(1+.6*squash,1-.79*squash);
    ctx.translate(0,-height/2);ctx.rotate(-2*PI*air);ctx.translate(-x,-y+height/2);
    drawBody(e,v);
    ctx.restore();
    if (t>12 && t<48) for(let i=-1;i<=1;i++) {
      ctx.save();glint(x-74*air+i*26,y-height-12+8*sin(i+t*.3),9,"#ffed7e",1);ctx.restore();
    }
  }

  // Drawing helpers shared by the cached valley floor and moving wildlife.
  let g;
  function shape(path,fill,edge=null,width=2) {
    const p=new Path2D(path);
    if (fill) {g.fillStyle=fill;g.fill(p);}
    if (edge) {g.lineWidth=width;g.strokeStyle=edge;g.stroke(p);}
  }
  const line=(d,c,w)=>shape(d,null,c,w);
  function oval(x,y,w,h,c,edge=null,width=2) {
    g.beginPath(); g.ellipse(x,y,w,h,0,0,2*PI); g.fillStyle=c; g.fill();
    if (edge) {g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
  }
  function box(x,y,w,h,c,r=0,edge=null,width=2) {
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
    if (edge) {g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
  }
  function tone(top,bottom,...colors) {
    const gradient=g.createLinearGradient(0,top,0,bottom);
    colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
    return gradient;
  }
  function local(x,y,draw,scale=1,turn=0) {
    g.save();g.translate(x,y);g.rotate(turn);g.scale(scale,scale);draw();g.restore();
  }
  function word(str,x,y,size,fill,stroke=null,font="DejaVu Sans, sans-serif") {
    g.font="bold "+size+"px "+font;
    g.textAlign="center";g.textBaseline="middle";
    if (stroke) {g.strokeStyle=stroke;g.lineWidth=3;g.strokeText(str,x,y);}
    g.fillStyle=fill;g.fillText(str,x,y);
  }
  function buffer(w,h) {
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    const pen=c.getContext("2d");
    pen.lineJoin=pen.lineCap="round";
    return pen;
  }

  // Keep the jagged leaf tips while dropping the faint matte at the
  // transparent edges of the four foliage cutouts.
  function foliage(sheet) {
    const pen=buffer(sheet.width,sheet.height);
    pen.drawImage(sheet,0,0);
    const pixels=pen.getImageData(0,0,sheet.width,sheet.height);
    const data=pixels.data;
    for (let i=0;i<data.length;i+=4) {
      const sat=Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]);
      if (data[i]>142 && sat<69) data[i+3]*=clamp((sat-22)/47,0,1);
      data[i+3]=Math.max(0,data[i+3]*1.65-162);
    }
    pen.putImageData(pixels,0,0);
    return pen.canvas;
  }
  function plant(id,x,y,w,h,flip=false) {
    const crops=[[4,123,621,446],[633,12,617,598],[4,714,617,476],[638,662,604,542]];
    g.save();g.translate(x,y);if (flip) g.scale(-1,1);
    g.drawImage(state().leaves,...crops[id],-w/2,-h,w,h);
    g.restore();
  }

  // The cliffs use staggered bands of fractured basalt. Trace the actual
  // walkable edge again for the gold rim and scalloped layers of turf.
  function cliff(bank) {
    const {left:l,right:r,top}=bank;
    const hot=l>=2720 && l<3690 || l>=4260 && l<4770;
    const edge=new Path2D();
    for (let x=l;x<r;x++) edge.lineTo(x,ground(x));
    edge.lineTo(r,ground(r-1));edge.lineTo(r,675);edge.lineTo(l,675);edge.closePath();
    g.save();g.clip(edge);
    box(l,0,r-l,675,tone(top,685,"#bc5247","#6a3447","#36233e"));
    let seed=l+49;
    const rand=()=>chance(seed++);
    for (let y=210;y<770;y+=54) {
      for (let x=l-rand()*100;x<r+10;) {
        const w=34+rand()*104, a=12+rand()*24, b=rand()*15;
        const color=pick(hot ? ["#69435a","#644061","#51406a","#3c3257","#433453"] :
          ["#ab4f4c","#944452","#c36951","#a74b47","#773748","#69344b"],seed++);
        local(x,y+b,()=>{
          shape("M0 0 L12 -19 L"+(w-a)+" -24 L"+w+" -4 l-5 53 -20 14 L7 50Z",color,"#3d273d",3);
          shape("M0 0 L12 -19 L"+(w-a)+" -24 L"+w+" -4 L"+(w*.56)+" 12 L8 6Z",hot?"#dd948449":"#ffb45d65");
          shape("M4 3 L14 9 L26 17 L19 44 L8 48Z","#ffc78d33");
          shape("M"+w+" -4 l-5 53 -20 9 12 -28 -11 -15Z","#28143257");
          line("M6 -4 l8 -12 "+Math.floor(w*.26)+" -2",hot?"#f3b39285":"#ffb37aa6",2);
        },1,rand()*.24-.12);
        x+=w-5;
      }
    }
    box(l,top-110,r-l,805-top,tone(top,736,"#95273a00","#3f1b3244","#280f35a9"));
    for (const side of [-1,1]) {
      const x=side<0 ? l : r-1;
      const rim=g.createLinearGradient(x,0,x-side*48,0);
      rim.addColorStop(0,"#ff9c41bb");rim.addColorStop(1,"#f13a2000");
      box(x-(side>0 ? 48 : 0),0,48,675,rim);
    }
    // A seam of fire just below the black glass at the crater.
    for (const [dy,h,c] of hot ? [[37,17,"#632b3d"],[30,11,"#e94824"],[25,6,"#ffb334"],[11,16,"#57354a"],[5,10,"#a76357"]] :
      [[41,18,"#471e3399"],[29,18,"#7f3734"],[17,19,"#df793c"],[13,9,"#ffbb59"]]) {
      for (let x=l;x<r;x+=4) {
        const y=ground(x)+dy+sin(x/14)*3+3*sin(x/5);
        oval(x,y,11,h+rand()*4,c);
      }
    }
    if (!hot) {
      for (const [yd,h,c] of [[12,17,"#2d463c"],[8,15,"#3d7737"],[4,12,"#83b535"],[1,7,"#c9db43"]]) {
        for (let x=l;x<r;x+=5) oval(x,ground(x)+yd,9,h*(.65+rand()*.65),c);
      }
      for (let x=l;x<r;x+=5) {
        line("M"+x+" "+(ground(x)+rand()*11)+" l4 -3",rand()<.5 ? "#f4f581" : "#5a942e",1.8);
      }
    } else {
      for (let x=l;x<r;x+=16) {
        const y=ground(x);
        local(x,y,()=>shape("M-13 0 L13 -5 L12 11 L4 17 L-10 12Z",
          pick(["#83536a","#62445b","#6a4152","#774151"],seed++),"#462941",1.5));
      }
    }
    g.strokeStyle=hot ? "#ffe399" : "#fff596";g.lineWidth=6;g.stroke(edge);
    g.restore();
    if (!hot) for (let x=l+6;x<r-7;x+=6) {
      const y=ground(x);
      if (rand()<.55) line("M"+x+" "+(y+2)+" q-1 -6 -6 -9 M"+x+" "+(y+1)+" l5 -6",
        pick(["#f6ef61","#b4e844","#6cb33c"],seed++),2.4);
      if (rand()<.1) {
        const h=18+rand()*54;
        line("M"+x+" "+(y+7)+" q-4 13 0 "+h,"#2b563b",3);
        for (let i=15;i<h+8;i+=8) {
          const d=i%16===15 ? 1 : -1;
          local(x-3,y+i,()=>shape("M0 0 Q14 -3 10 12 Q1 11 0 0",i>38?"#40833d":"#7eb736","#34623a",1.3),.76,d<0 ? 1.2 : 0);
        }
      }
    }
  }

  function fossil(x,y,scale) {
    local(x,y,()=>{
      g.rotate(-.22);
      for (const [color,w] of [["#592a41",13],["#cb8765",8],["#ffcf8a",2]]) {
        line("M-122 -5 Q-74 9 -8 -4 Q13 -8 31 -4",color,w);
        for (let i=0;i<8;i++) {
          local(-84+13*i,0,()=>line("M0 0 q-16 16 -5 26 M0 -2 l-4 -10",color,w-1),.62+i*.047);
        }
      }
      shape("M30 -10 Q52 -37 77 -13 L107 7 L103 18 L49 10 Q28 14 30 -10Z","#e7a875","#622d3d",4);
      oval(54,-6,9,8,"#854046");oval(94,7,4,3,"#854046");
      shape("M66 12 l7 8 3 -6 8 7 2 -7","#ffd79a");
    },scale);
  }

  function paintBanks() {
    const s=state();
    g=buffer(collision.width,collision.height);
    g.imageSmoothingQuality="high";
    const grove=[[1,27,227],[3,294,84],[1,336,78],[2,661,117],[3,759,89],[1,1200,141],[1,1989,113],
      [2,2304,88],[3,2495,66],[3,2762,106],[3,3005,52],[3,3734,79],[1,3824,114],[2,4075,79],
      [3,4828,100],[2,5021,140],[1,5237,141],[1,5558,129],[2,5691,96],[1,6254,214]];
    for (const [id,x,w] of grove) plant(id,x,ground(x)+6,w,w*(id===1 ? 1.15 : .77),x%3===0);
    // The same face on the notice and on the three-horn's back. Stamp
    // the poster once, so the paper and portrait scroll as a single prop.
    local(1903,353,()=>{
      timber(-10,-21,20,219);
      box(-61,-12,122,142,"#814435",4,ink,3);
      for (const y of [-6,39,84]) timber(-58,y,116,42);
      shape("M-49 -5 L50 -3 L53 78 L46 85 L53 85 L51 124 L23 120 L-44 124 L-50 112 L-48 48 L-38 45 L-48 42Z",
        tone(-5,124,"#ffeca2","#ffe7a1","#da9959"),"#632d39",2.5);
      word("WANTED",1,16,18,"#852d2b");
      line("M-37 29 H39 M-37 93 H39","#ab6440",2);
      word("ZEBRAS",3,107,16,"#783b2d");
      for (const x of [-41,42]) oval(x,3,3,3,"#925b44",ink,1.2);
      g.globalCompositeOperation="multiply";
      g.filter="sepia(1)";
      g.drawImage(momoSheet,0,0,MOMO.frame,MOMO.frame,-39,24,76,76);
    },.93,-.06);
    for (const [l,r,h] of route().crowns) {
      const x=(l+r)/2;
      plant(0,x,ground(x)+11,r-l+85,ground(x)+25-h,x===5220);
      // Glossy leaf ledges. Match the two ends to the soft landing strip.
      local(l,h,()=>{
        box(0,0,r-l,15,"#205541",7);
        for (let u=8;u<r-l;u+=12) {
          local(u,1,()=>{
            shape("M0 0 Q20 1 12 22 Q-5 15 -7 3Z",tone(0,20,"#dff25a","#52b727","#13754b"),"#377438",1);
            line("M-3 2 Q6 8 10 17","#b6df4d",1.5);
          },.76,sin(u)*.46);
        }
        line("M2 0 H"+(r-l-2),"#fff9a4",4);
        for (const x of [4,r-l-5]) blossom(x,0);
      });
    }
    ridge(408,423,1435);
    ridge(477,378,1435);
    s.banks.forEach(cliff);
    fossil(279,601,.81);fossil(1310,616,1.06);fossil(3907,611,.91);fossil(5340,605,.87);
    for (const [l,r,h] of route().clouds) cloud(l,r,h);
    for (const [id,x,w] of [[2,90,305],[3,525,175],[2,926,182],[3,1555,213],[2,2338,194],[3,2847,108],
      [3,3118,147],[2,3830,224],[2,4960,251],[3,5530,160],[2,6120,204]]) {
      plant(id,x,727,w,w*.83,x%2===0);
    }
    oval(5965,488,186,11,"#18373e70");
    const result=g.canvas;
    g=ctx;
    return result;
  }

  function blossom(x,y) {
    local(x,y,()=>{
      for (let i=0;i<5;i++) {
        g.rotate(2*PI/5);oval(0,-6,4,6,"#ff7241","#a64229",1);
      }
      oval(0,0,4.6,4.6,"#ffe965");
    });
  }

  function cloud(left,right,y) {
    const w=right-left;
    local(left,y,()=>{
      const path="M0 0 L"+w+" 0 C"+(w+20)+" 5 "+(w+14)+" 33 "+(w-9)+" 32 q-11 22 -40 13 q-22 20 -56 1 Q15 52 10 31 Q-17 27 0 0Z";
      shape(path,tone(0,53,"#fffdf1","#ffe2db","#bda4e7","#8b79d4"),"#855895",3);
      for (let i=0;i<5;i++) {
        oval(14+i*(w-28)/4,13,20,13+6*(i%2),"#fffdfa");
        line("M"+(3+i*(w-29)/4)+" 16 q6 9 19 5","#ffe7f3",3.4);
      }
      box(-2,-4,w+4,10,"#ffa639",5,"#a44d49",2);
      box(1,-3,w-2,4,"#fffac7",2);
      for (const x of [3,w-3]) {
        shape("M"+x+" -11 l8 11 -8 11 -8 -11Z","#fff365","#bb6240",2);
      }
    });
  }

  function glow(x,y,r,color,power) {
    g.save();halo(x,y,r,color,power);g.restore();
  }
  function steam(x,y,r,opacity) {
    g.save();puff(x,y,r,"255,234,215",opacity);g.restore();
  }

  function pool(p) {
    const t=tickCount;
    const {left:l,right:r,top:y}=p;
    const w=r-l;
    glow((l+r)/2,y-12,w,"255,78,12",.36);
    for (let i=0;i<8;i++) {
      const u=frac(t/131+chance(i+p.left));
      const x=l+w*chance(60+i*17);
      steam(x+21*sin(i+u*4),y-4-126*u,14+u*48,(1-u)*.72);
    }
    for (let i=0;i<4;i++) {
      const u=frac(t/97+chance(i+l));
      const x=l+w*(i+.5)/4+sin(u*9+i)*9;
      local(x,y-u*90,()=>{
        g.globalAlpha=.54*sin(PI*u);
        line("M0 6 C-24 -9 26 -18 4 -40","#fff7d5",2+u*4);
      });
    }
    g.save();
    g.beginPath();g.rect(l,y-60,w,740-y);g.clip();
    box(l,y+3,w,680-y,tone(y,680,"#fff37b","#ff961d","#ec3f0e","#9c1832","#68192f"));
    for (let j=0;j<10;j++) {
      const wave=new Path2D();
      const base=y+j*(6+j);
      for (let x=l;x<=r+3;x+=3) {
        wave.lineTo(x,base+sin(x*.064+t*.065+j*.4)*3+
          sin(x*.14-t*.097+j*2)*2+sin(x*.034+j*3+t*.052)*j*1.46);
      }
      g.lineCap="round";g.lineWidth=j===0 ? 8 : 3.7;
      g.strokeStyle=j<2 ? "#fff8aa" : "#ffb329";
      g.stroke(wave);
      g.lineWidth=2;g.strokeStyle=j<2 ? "#fffde0" : "#ffdf4a";g.stroke(wave);
    }
    for (let i=0;i<19;i++) {
      const k=i*7+l;
      const u=frac(t/(51+chance(k)*54)+chance(k+1));
      const x=l+chance(k+2)*w;
      const cy=y+16+chance(k+3)*(680-y)-u*40;
      if (cy<y+10) continue;
      const a=sin(PI*u);
      oval(x,cy,a*(6+21*chance(k+4)),a*6,"#af1f18cd","#ffbe28",2);
    }
    for (let i=0;i<7;i++) {
      const k=l+i*13;
      const u=frac(t/(48+chance(k)*36)+chance(k+1));
      const x=l+chance(k+2)*w, size=4+13*chance(k+3);
      if (u<.69) {
        const radius=size*(.25+u);
        oval(x,y+4,radius,radius*.91,tone(y-radius,y+6,"#fffa8f","#ff960c","#ff6605"),"#ffec66",1.7);
        oval(x-radius*.32,y-radius*.4,radius*.35,radius*.14,"#fffcd1");
      } else {
        const b=(u-.69)/.31;
        for (let j=-1;j<=1;j++) oval(x+size*b*j,y-(1-j*.2)*size*1.8*sin(PI*b),2,3,"#fff79b");
      }
    }
    g.restore();
    for (let i=0;i<14;i++) {
      const u=frac(t/(70+35*chance(i))+chance(i+53));
      const x=l+w*chance(i+33)+sin(4*u+i)*14;
      oval(x,y-120*u,1.8*(1-u),3*(1-u),i%3 ? "#ff9233" : "#fff49b");
    }
  }

  function fire(v) {
    const {t,x,y,warn}=eruption(v);
    const splash=(t-1)*74/24;
    if (splash>=0 && splash<1) {
      for (let i=-3;i<=3;i++) {
        const dx=i*17*splash;
        const dy=(46+sin(i+v.x)*20)*4*splash*(1-splash);
        oval(v.x+dx,v.base-dy,5*(1-splash),8*(1-splash),"#ff9215","#fff584",2);
      }
      steam(v.x,v.base-45*splash,19+39*splash,.82*(1-splash));
    }
    if (warn) {
      local(v.x,v.base,()=>{
        glow(0,-7,42,"255,129,11",.8);
        const h=19*warn+4*sin(tickCount*.47);
        oval(0,-2,23,h+6,"#ff9917","#ffe764",3);
        for (let j=-1;j<=1;j++) oval(15*j,-h+3+sin(tickCount*.3+j)*4,6,8,"#ff7510","#fff3a1",2);
        word("!",0,-41-warn*8,23,"#ffef7b",ink);
      });
    }
    if (t>=1) return;
    glow(x,y,56,"255,109,14",.8);
    local(x,y,()=>{
      const tail=Math.tanh((.5-t)*10);
      for (let j=1;j<=3;j++) {
        oval(sin(t*10+j)*6,tail*(19+j*8),5-j,(6-j)*1.3,"#ff9520","#fa5721",1.5);
      }
      g.scale(1.1-.14*Math.abs(tail),.94+.21*Math.abs(tail));
      shape("M-17 0 Q-20 -11 -8 -16 Q-1 -21 9 -15 Q20 -11 17 1 Q19 16 3 18 Q-15 19 -17 0Z",
        tone(-17,18,"#fff767","#ff9322","#fa390b","#ae1930"),"#a62423",2.8);
      shape("M-12 -1 Q-11 -13 -2 -11 Q2 -5 5 -8 Q11 -7 12 1 Q7 13 -2 10 Q-13 9 -12 -1Z","#ffda28");
      oval(-4,-2,5.4,7,"#fffcd5");oval(6,1,3,3,"#ffffb8");
      line("M-14 6 Q-9 16 2 14","#ff8914",2);
    });
  }

  function summit(view) {
    const offset=view.x*(artImage.width-view.w)/(collision.width-view.w);
    g.drawImage(artImage,-offset,0,artImage.width,675);
    const x=1028-offset,y=272;
    plume(x,y);
  }
  // Both sides of the flight use the same moving plume. The distant
  // valley fades in gradually, including the glow and drifting ash.
  function plume(x,y) {
    g=ctx;
    const opacity=g.globalAlpha;
    glow(x,y,118,"255,132,20",opacity*(.28+.13*sin(tickCount*.09)));
    for (let i=0;i<35;i++) {
      const u=frac(tickCount*.007+chance(i+69));
      const a=x+(chance(i+71)-.5)*226*u+33*sin(i);
      const b=y-sin(u*PI)*(38+107*chance(i+54));
      oval(a,b,1.4,2.2,i%3?"#ffbd16":"#fffda8");
    }
    // Drift across the painted plume, leaving the crater open to the sun.
    for (let i=0;i<12;i++) {
      const u=frac(tickCount*.0026+i/12);
      g.save();puff(x+u*140+sin(i*2)*38,y-60-240*u,45+67*u,
        i%2 ? "255,199,167":"169,101,133",opacity*.23*sin(PI*u));g.restore();
    }
  }

  // Grabwell's loading station. Follow the ore from the cut in the rock
  // to the little gondolas disappearing towards the summit.
  function timber(x,y,w,h) {
    box(x,y,w,h,tone(y,y+h,"#e7a457","#b76842","#784045"),3,ink,2.6);
    line("M"+(x+3)+" "+(y+3)+" h"+(w-6),"#ffca79",2);
    for (const a of [x+6,x+w-6]) oval(a,y+6,2.4,2.4,"#55333c");
  }

  function pulley(x,y,r) {
    local(x,y,()=>{
      oval(0,0,r,r,"#343040","#f7b667",3);
      for (let i=0;i<7;i++) {
        g.rotate(PI*2/7);
        box(-3,-r+2,6,r-5,"#b86a43",2);
      }
      oval(0,0,7,7,"#ffe597","#7c4035",3);
    },1,tickCount*.029);
  }

  function station() {
    // An elevated cableway with hanging, ore-filled Grabwell carts.
    const start=1620,end=3115;
    // Leave open sky between the carts and the top of Momo's arc.
    const cable=x=>119-(x-start)*.031;
    const towers=[start,2505,end];
    for (const x of towers) {
      const y=cable(x), height=ground(x)-y;
      local(x,y,()=>{
        for (const f of [-1,1]) {
          local(f*18,0,()=>timber(-7,0,14,height+12),1,-f*.08);
        }
        for (let i=0;i*71<height;i++) {
          const w=21+i*5;
          line("M"+(-w)+" "+(i*71+7)+" l"+(w*2)+" 71 m0 -71 l"+(-w*2)+" 71","#60333a",10);
          line("M"+(-w)+" "+(i*71+7)+" l"+(w*2)+" 71 m0 -71 l"+(-w*2)+" 71","#c47b46",5);
          timber(-w-8,i*71-5,w*2+16,11);
        }
        box(-35,-17,70,16,"#654457",5,ink);
      });
    }
    for (const dy of [-8,5]) line("M"+start+" "+(cable(start)+dy)+" L"+end+" "+(cable(end)+dy),"#512c40",4);
    for (const x of towers) pulley(x,cable(x),23);
    for (let i=0;i<4;i++) {
      const t=frac(tickCount/752+i*.25);
      const x=mix(start,end,t),y=cable(x);
      local(x,y,()=>{
        g.globalAlpha=ease(t*27)*ease((1-t)*27);
        line("M0 0 L-5 28 L-29 49 M-5 28 L26 49","#3f273a",4);
        oval(0,-2,7,7,"#865750",ink,3);
        local(-36,35,()=>paintMineCart(0,0,tickCount*.05),.78);
      },1,.065*sin(tickCount*.04+i));
    }
    local(start,535,()=>{
      shape("M-151 16 L-142 -86 -128 -88 -124 -148 -83 -195 -59 -190 -47 -220 25 -225 55 -196 81 -203 125 -143 151 1Z",
        tone(-221,2,"#b7654e","#79384a","#452641"),"#512d40",4);
      shape("M-147 0 L-116 -131 -70 -186 -91 -32Z M66 -156 L111 -130 141 -19 88 -78Z","#e08653");
      shape("M-89 5 V-85 Q-84 -171 0 -165 Q82 -174 91 -91 L90 5Z",tone(-169,5,"#231a31","#401a34","#ce5839"));
      for (let d=0;d<3;d++) local(0,0,()=>{
        for (const x of [-79,59]) timber(x,-154,20,154);
        timber(-97,-155,194,18);
      },.54+d*.23);
      for (const side of [-1,1]) line("M"+side*8+" -6 L"+side*39+" 2","#ffc287",4);
      timber(-107,-177,214,18);
      for (const x of [-83,83]) {
        line("M"+x+" -162 v27",ink,3);
        box(x-8,-135,16,21,"#fff597",6,ink,3);
        glow(x,-124,41,"255,148,28",.49);
      }
      box(-138,-219,276,68,"#542e3d",8,ink,4);
      box(-132,-213,264,55,"#863f3d",6,"#dfa656",2);
      drawGrabwellPlate(-87,-185,2.1);
      word("GRABWELL",36,-193,24,"#ffe3a2",ink);
      word("RUBY MINE   •   01",36,-170,12,"#ffd37b");
      for (const x of [-127,127]) for (const y of [-207,-165]) oval(x,y,2,2,"#ffe5a0");
      for (const [x,y] of [[-131,-54],[-115,-51],[100,-52]]) {
        box(x,y,48,52,"#aa623a",4,ink,3);
        line("M"+(x+2)+" "+(y+5)+" l43 41","#edb367",6);
        drawGrabwellPlate(x+23,y+26);
      }
    });
    local(3076,355,()=>{
      timber(-8,-117,16,163);
      box(-65,-136,130,54,"#783840",5,ink,3);
      box(-60,-130,120,42,"#914334",4,"#f8c872",2);
      drawGrabwellPlate(-36,-109,1.16);
      shape("M17 -126 L35 -95 H-1 Z","#ffe565",ink,2);
      word("!",17,-104,21,ink);
    });
  }

  function framing() {
    const s=state(),t=tickCount-s.takeoff;
    if(s.trip==="herd") return progress(t,stampede.throw-36,stampede.land);
    if(s.scene==="memory") return 1-progress(s.age,228,280);
    return 0;
  }
  function wishZoom() {
    const s=state();
    return s.scene==="wish" ? progress(s.age,0,44)-progress(s.age,197,244) : 0;
  }
  function zoom() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return 1;
    const s=state();
    const wish=wishZoom();
    const memory=s.scene==="memory" ? progress(s.age,0,46)-progress(s.age,228,280) : 0;
    const approach=s.trip==="arrival"?progress(tickCount,29,94):1;
    // Keep the approach scale through the foothills. Pull out for the
    // herd launch and pterosaur flight, then come back on landing.
    const flight=s.trip==="flight"?progress(tickCount-s.takeoff,0,62)*(1-progress(tickCount-s.takeoff,176,233)):0;
    const launch=progress(cx(),5590,5770);
    return 1+.18*approach*(1-framing())*(1-flight)*(1-launch)+.54*wish+.46*memory;
  }
  function camera(view) {
    // Keep the whole launch arc on screen. Look back at the friends
    // on the other bank before easing forward to the first vent.
    const back=framing(), wish=wishZoom();
    view.x=clamp(cx()-view.w*(.35+.42*back-.065*wish),0,collision.width-view.w);
    view.y=(675-view.h)*(.84-.14*back-.16*wish);
    if(!carrying() && !player.ride) view.y=clamp(view.y,0,Math.max(0,feet()-87));
  }
  function landscape(view) {
    g=ctx;
    g.save();
    g.lineJoin=g.lineCap="round";
    g.translate(0,-view.y);
    summit(view);
    g.translate(-view.x,0);
    if (view.x<3250 && view.x+view.w>1450) station();
    const s=state();
    const visible=p=>p.right>view.x && p.left<view.x+view.w;
    for (const p of s.pools) if (visible(p)) pool(p);
    g.drawImage(s.basin,view.x,0,view.w,675,view.x,0,view.w,675);
    for (const v of s.vents) if (v.x>view.x-60 && v.x<view.x+view.w+60) fire(v);
    for (const [l,r,y] of route().clouds) {
      for (let i=0;i<4;i++) {
        const t=frac(tickCount/95+.25*i);
        glint(mix(l,r,chance(i+l)),y-17*t,5,"#fffdd0",sin(PI*t));
      }
      g.globalAlpha=1;
    }
    g.restore();
  }

  function brightEye(x,y,shut,scale=1) {
    local(x,y,()=>{
      if (shut) line("M-7 2 Q-1 -6 6 1",ink,3);
      else {
        oval(0,0,7.6,9.6,"#fff9db",ink,2.5);
        oval(2,.4,5.8,8,ink);
        oval(.7,-3,2.5,2.6,"white");
        oval(4,4,1.2,1.2,"#ffe68b");
      }
    },scale);
  }

  function heart(x,y,t) {
    if (t<0 || t>1) return;
    local(x+sin(9*t)*4,y-48*t,()=>{
      shape("M0 10 C-24 -5 -8 -17 0 -7 C8 -17 24 -5 0 10Z","#fa5159","#fff8d2",2.6);
      line("M-8 -4 q1 -4 4 -3","#ffccc2",2);
    },Math.min(1,sin(t*PI)*2));
  }

  // A rocking frill and swinging tail counterbalance each stride. When
  // the calf copies the pillow pose, the feet stick out to either side.
  function threeHorn(x,size,coat,speed,dip,bob,clock,{flop=0,y=536,dir=1,worry=0,joy=0}={}) {
    const green=["#95ffd6","#34c5ac","#147987","#184459"];
    const gold=["#ffed89","#ffae3b","#d65c41","#6c3340"];
    const lilac=["#efa2ec","#b068c6","#7451a3","#44304b"];
    const sky=["#bdf8ff","#53afe5","#3c69ac","#333764"];
    const apricot=["#ffe4ac","#ff916c","#c34d62","#68334c"];
    const [light,skin,shade,rim]=[green,gold,lilac,sky,apricot][coat];
    const baby=size<.7, nod=(1-speed)*(sin(clock*.047)+1)/2;
    const stride=clock*.32;
    local(x,y,()=>{
      g.scale(dir,1);
      oval(1,0,88,8,"#32193863");
      const sink=20*dip+26*flop+bob;
      function leg(hip,offset,far) {
        const beat=stride+offset, reach=sin(beat)*speed;
        local(hip,-39+sink,()=>{
          g.scale(1,(39-sink-11*speed*Math.max(0,cos(beat)))/39+.1*flop);
          shape("M-14 0 Q-11 18 -13 29 Q-16 39 -6 39 H12 Q20 38 14 28 L11 23 Q16 6 13 -2",
            far?shade:tone(0,39,skin,shade),rim,3);
          for(let j=0;j<3;j++) oval(-6+j*8,35,4,3.8,far?"#dfbb91":"#fff5ce",rim,1.5);
        },1,reach*.51-Math.sign(hip)*flop*1.16);
      }
      leg(-25,PI,true);leg(39,.65,true);
      local(0,sink,()=>{
        local(-45,-61,()=>{
          shape("M8 -9 Q-17 -2 -61 -13 Q-31 16 8 19Z",tone(-9,18,light,skin,shade),rim,3);
          line("M-43 -6 Q-21 -2 -11 -3",light,2);
        },1,.21*sin(.063*clock)+.1*speed);
        shape("M-61 -51 C-59 -101 47 -98 60 -61 Q71 -21 11 -20 Q-65 -13 -61 -51Z",
          tone(-88,-21,light,skin,shade),rim,3.4);
        shape("M-51 -41 Q-11 -24 54 -50 Q51 -23 4 -22 Q-41 -20 -51 -41","#ffe8ab");
        line("M-48 -69 Q-34 -82 -13 -82","#ffface",2);
        for(const [u,v,r] of [[-39,-65,6],[-21,-72,4],[-15,-58,7],[-2,-71,6],[10,-61,4]]) {
          oval(u,v,r,r*.83,shade+"b9");
          oval(u-1,v-1,r*.57,r*.4,light);
        }
      });
      leg(-39,0,false);leg(27,PI+.65,false);
      local(47,-61+sink+(1-dip)*nod*12+3*cos(stride)*speed,()=>{
        const frill="M5 26 Q-24 32 -25 17 Q-47 10 -36 -8 Q-49 -24 -31 -34 Q-34 -55 -12 -50 Q0 -67 11 -48 Q33 -51 29 -30 Q43 -25 34 -8Z";
        shape(frill,tone(-54,24,"#ffec8e","#f3874b","#d75244"),rim,3.3);
        local(1,0,()=>shape(frill,tone(-43,26,light,skin,shade),rim,2),.81);
        for(const [a,b] of [[-28,2],[-28,-19],[-17,-36],[1,-40],[19,-33]]) oval(a,b,3.5,4,"#ffef9f");
        const horn="M-5 2 Q15 -7 28 -32 Q26 -9 12 8Z";
        const ivory=tone(-30,4,"#fffce0","#ffdf94");
        local(30,-17,()=>shape(horn,ivory,rim,2.6),baby?.62:.89);
        shape("M-11 -1 C-9 -33 28 -37 43 -15 Q47 -7 59 -2 Q75 7 62 22 Q47 39 13 28 Q-18 23 -11 -1Z",
          tone(-26,33,light,skin,shade),rim,3);
        shape("M26 8 Q33 -5 56 1 Q73 7 62 21 Q51 33 32 28 Q17 23 26 8Z","#ffe8a9",rim,2);
        local(50,0,()=>shape(horn,ivory,rim,4),baby?.3:.55,-.2);
        local(8,-22,()=>shape(horn,ivory,rim,2.8),baby?.5:1);
        oval(56,8,2.2,3.1,rim);
        brightEye(16,2,joy>.65 || flop>.2 || clock%168<7,(baby?1.34:1)+.18*worry);
        local(11,-13,()=>line("M-6 2 q5 -6 10 -5",rim,2),1,-.64*worry);
        if (worry>.4) {
          oval(39,18,6,3+3*worry,rim);
          local(-2,-7+12*frac(clock/29),()=>{
            shape("M0 -8 Q-10 6 0 7 Q10 6 0 -8","#83e7ff","#3c4980",1.8);
          });
        } else line("M28 13 Q40 26 61 17",rim,2.3);
        if (speed<.5 && !baby && worry<.3 && joy<.15) local(55,19,()=>{
          shape("M0 0 Q21 -13 34 -3 Q13 4 0 0 M4 0 Q20 -1 22 15 Q7 11 4 0","#acd738","#365036",2);
        },1,sin(clock*.17)*.25);
      },baby?1.07:1,.42*nod*(1-dip)*(1-worry)-.12*speed-.16*dip-.26*worry-.3*joy);
    },size);
  }

  // A pair of shallow grassy ridges keeps the small ones visible
  // between the frills. As the herd wheels round, they run in the lee
  // of the big green three-horn and stay back from the hot bank.
  const grazers=[
    // resting x, height, coat, far lane, facing
    [560,.69,3,1,1],[698,.81,2,1,1],[826,.58,1,1,-1],[946,.8,0,1,1],
    [1080,.76,4,1,-1],[1192,.54,3,1,1],[1302,.8,1,1,1],
    [510,.91,2,0,1],[766,.92,4,0,1],[911,.62,2,0,-1],[1048,1.01,3,0,1],
    [1220,.64,1,0,-1],[1351,.97,0,0,1]
  ];
  function ridge(y,left,right) {
    const d="M"+(left-38)+" 536 Q"+(left+9)+" "+y+" "+(left+152)+" "+y+
      " H"+(right-101)+" Q"+right+" "+y+" "+(right+87)+" 536 Z";
    g.save();
    shape(d,tone(y,536,"#dfee73","#7eac44","#39714e"),"#45574a",3);
    g.clip(new Path2D(d));
    for(let i=0;i<148;i++) {
      const x=left-32+chance(i+816)*(right-left+111), b=mix(y,536,chance(i+94));
      oval(x,b,3+chance(i+82)*15,1.6,i%2?"#dcf5686e":"#326b4964");
      if(i%12===0) local(x,b,()=>blossom(0,0),.32);
    }
    g.restore();
    for(let x=left+141;x<right-81;x+=8) {
      const h=chance(x+y)*11;
      line("M"+x+" "+(y+5)+" l-6 -"+(7+h)+" l9 8 l7 -8",x%3?"#bbdf42":"#8ab933",3);
    }
  }
  function family(v) {
    const s=state(), clock=tickCount, running=s.trip==="herd";
    const t=running ? clock-s.takeoff : s.herdDone ? stampede.land+clock-s.landed : 0;
    const h=herd(t), launch=stampede.throw;
    const pushing=s.scene==="jostle" || s.scene==="buck";
    const alarm=pushing ? 1-progress(s.age,15,42) :
      s.puzzled===null?0:1-progress(clock-s.puzzled,0,43);
    const shelter=progress(s.wait,0,21);
    const press=running || s.herdDone ? 0 : Math.max(alarm,progress(cx(),435,571))*(1-shelter);
    const cheer=progress(t,launch-10,launch+6);
    const past=v.x+v.w;
    for (const far of [1,0]) {
      const y=far?408:477;
      for(const [i,[rest,size,coat,lane,dir]] of grazers.entries()) {
        if(lane!==far) continue;
        const pivot=progress(t,3+i*1.8,68+i*2);
        const rank=far ? i : i-7;
        const chase=h.x-(far?1020:1090)+rank*(far?140:156);
        const aunt=i===7;
        // The lilac adult kneels first. Her neighbour catches Momo
        // with a second spring, long before the patrol can see her.
        const x=aunt ? mix(510,h.x-185,progress(t,0,30)) :
          mix(rest+(i%2?1:-1)*press*15,Math.max(456+rank*105,chase),pivot);
        if (x<v.x-128 || x>past+128) continue;
        const stride=clock+34*i;
        const speed=Math.max(h.speed,Math.sin(PI*pivot)*.75);
        const wobble=sin(stride*.32)*3*speed;
        const lift=aunt ? .72*sin(PI*progress(t,25,43)) : 0;
        const foot=aunt ? mix(y,536,progress(t,0,28)) :
          mix(y,mix(far?486:511,536,progress(x,1310,1500)),pivot);
        const flop=size<.7 && !t ? Math.max(press,progress(sin(clock*.052-i),.48,.97)) : 0;
        g.save();g.globalAlpha=far?.94:1;
        threeHorn(x,size,coat,speed,lift,wobble,stride,{y:foot,
          dir:pivot>.08?1:dir,worry:press,flop,joy:cheer});
        g.restore();
      }
    }

    const slump=pushing?sin(PI*progress(s.age,0,14)):0;
    const resting=!t && !s.wait;
    const cue=progress(sin((clock-63)*.047),.09,.93);
    const flop=t?1-progress(t,20,44):Math.max(cue,alarm,shelter);
    // The calf backs into the shelter of the front legs and flattens.
    const tuck=progress(cx(),284,455);
    const calfX=mix(456+204*tuck,h.x-318,progress(t,12,76));
    const face=t>32?1:-1;
    // Close the gap with the shoulder, never with the horns.
    const leader=h.x-14*press;
    const leaderDip=h.dip+slump+.3*shelter;
    const mood=Math.max(shelter,t?1-progress(t,49,95):0,cheer);
    if (resting && press>.45 && !pushing) {
      PictureCue.rays(leader-67,386,-1.9,.56*press);
    }
    for (let i=0;i<3;i++) {
      const x=mix(889+193*i,h.x-474-165*i,progress(t,26+i*8,124+i*6));
      if(x<v.x-135 || x>past+135) continue;
      const baby=i===0;
      threeHorn(x,baby?.62:i===1?1.02:.88,[3,1,2][i],h.speed,0,
        h.speed*4*sin(clock*.32+i),clock+41*i,{worry:press,joy:cheer,
          dir:baby && t<52?-1:1,flop:baby?flop*(1-progress(t,0,26)):0});
    }
    threeHorn(leader,1.15,0,h.speed,leaderDip,h.bob,t||clock,
      {dir:face,worry:press,joy:mood});
    threeHorn(calfX,.51,1,Math.max(h.speed,4*tuck*(1-tuck)*Number(!t)),0,-h.bob,clock+80,
      {dir:t>27?1:-1,flop,joy:mood,worry:press});
    if (s.wait && nearHerd()) {
      heart(calfX-9,468,s.wait/37);
      glow(cx(),feet()-17,55,"255,210,78",.66*shelter);
    }
    if (pushing && s.age<20) {
      const kick=sin(PI*s.age/20);
      for(const [x,y] of [[leader-46,382],[806,342],[1148,392]]) PictureCue.rays(x,y,-1.14,kick*.72);
    }
    if (running || s.herdDone) {
      heart(calfX,458,t/68);
      heart(h.x+69,394,(t-launch)/120);
      if (h.speed>.1) for(let i=0;i<22;i++) {
        const z=frac(t/26+i*.32);
        oval(h.x-16-i%6*74-z*116,535-z*(i%3*9+16),z*23,z*14,"rgba(255,212,134,"+(.57*(1-z))+")");
      }
    }
  }

  function nest(x,y,front) {
    local(x,y,()=>{
      if (front) {
        shape("M-94 -15 Q-4 9 94 -15 Q83 19 9 21 Q-65 22 -94 -15Z",tone(-10,20,"#e99143","#86352a"),"#542832",3);
        for (let i=0;i<13;i++) {
          local(-84+13*i,-9+14*sin((i+1)*PI/14),()=>{
            line("M-7 -5 Q3 4 30 4","#692739",7);
            line("M-7 -6 Q3 3 30 3",i%3?"#f1ad46":"#ffe383",3);
          },1,.26-i*.049);
        }
        blossom(-80,0);
        blossom(83,-2);
      } else {
        shape("M-96 -17 Q-71 -40 -20 -29 Q4 -37 37 -29 Q75 -37 96 -17 L62 9 H-61Z","#b9622b",ink,3);
        for(let i=0;i<7;i++) {
          local(i*27-80,-18,()=>{
            line("M-14 -9 Q-1 7 14 -3 M-6 1 L13 -10","#fdc15c",4);
          });
        }
        oval(0,-6,83,13,"#63293a");
        local(68,-19,()=>{
          shape("M-14 13 Q-46 -10 -27 -36 Q-24 -16 -16 -15 L-17 -23 Q-4 -18 -3 -11 Q-2 -27 17 -35 Q20 -9 -14 13",
            "#59caa1",ink,2.4);
          line("M-16 12 L9 -23","#fef294",2);
        },.91,.48);
        local(-64,-19,()=>{
          shape("M-15 4 Q-12 -28 1 -26 Q15 -24 16 3 Q15 15 0 15 Q-17 15 -15 4",
            tone(-27,15,"#ffffdb","#ffe68d","#dfa060"),ink,2.5);
          for (const [u,v,r] of [[-5,-13,4],[2,-19,2],[6,-5,5],[-7,3,2]]) oval(u,v,r,r,"#ce6f43");
        },1,-.36);
      }
    });
  }

  // Same beak and turquoise crest for the chick and its parent.
  function pteroHead(blink,call) {
    shape("M-11 -6 Q-55 -32 -65 -24 Q-51 -10 -18 4Z",tone(-24,4,"#9dfcd6","#128993"),ink,3);
    line("M-57 -21 L-29 -11","#ffe287",2.5);
    shape("M-23 8 Q-32 -9 -48 -16 Q-26 -18 -12 -14 C5 -28 23 -10 18 8 Q15 25 -12 22 L-20 25 L-17 16",
      tone(-18,21,"#ffc069","#fb7353","#c94058"),ink,2.8);
    line("M-11 -12 Q-2 -19 7 -14","#fff1a1",2.7);
    shape("M-3 7 Q2 -4 16 0 L52 15 Q10 33 -11 13Z","#fff0b6",ink,2.5);
    local(1,10,()=>{
      shape("M-3 0 Q5 19 45 4Z","#ffad40",ink,2.3);
    },1,call*.34);
    shape("M-4 4 Q12 -4 15 -4 Q45 2 54 15 Q18 21 -4 10",tone(-3,17,"#fff481","#ff9832"),ink,2.5);
    line("M21 1 L38 7","#fff6ae",2.2);
    oval(19,5,2.5,1.6,ink);
    brightEye(1,-3,blink,.89);
    line("M-7 -13 q4 -4 9 -3",ink,2.1);
  }

  function wing(phase,far) {
    // The outer finger trails the elbow as the wing changes direction.
    const a=sin(phase), b=sin(phase-.64);
    const elbow=-38+40*a, tip=-49+53*b;
    const u=far?1:-1;
    g.save();
    g.scale(u*(.79+.21*cos(phase)),1);
    const membrane="M0 1 Q26 "+(elbow-4)+" 56 "+elbow+
      " Q99 "+(tip-5)+" 147 "+tip+" Q108 "+(tip+15)+" 86 "+(elbow+26)+
      " Q64 "+(elbow+13)+" 56 "+(elbow+40)+" Q37 7 6 11Z";
    shape(membrane,far ? "#ae4159" : tone(elbow-28,elbow+37,"#ffbc49","#ff8254","#bf3655"),ink,3);
    line("M0 1 Q26 "+(elbow-4)+" 56 "+elbow+" Q99 "+(tip-5)+" 145 "+tip,
      far?"#ed7261":"#ffda72",4);
    line("M56 "+elbow+" L86 "+(elbow+26)+" M56 "+elbow+" v39 M56 "+elbow+" L25 5",
      far?"#8b3350":"#a43b4f",2);
    if (!far) {
      for(let i=0;i<3;i++) oval(66+i*7,mix(elbow,tip,.18+i*.072)+9,2.5-i*.4,3,"#ffe695");
      shape("M48 "+elbow+" q0 -12 9 -13 l-1 12","#ffe8be",ink,2);
    }
    g.restore();
  }

  function pterosaur(x,y,turn,grip,call=0) {
    const phase=tickCount*.18;
    local(x,y,()=>{
      local(0,-9,()=>wing(phase+.22,true));
      shape("M-19 3 Q-51 8 -77 -4 L-64 5 L-84 11 Q-54 20 -19 10Z","#279b99",ink,2.5);
      shape("M-51 5 Q-23 -25 12 -19 Q23 -17 37 -35 L50 -25 Q40 8 19 11 Q-10 19 -51 5Z",
        tone(-26,12,"#ffc865","#ff7554","#c83655"),ink,3);
      shape("M-27 7 Q20 7 38 -23 L45 -22 Q37 17 -16 12Z","#ffeab3");
      local(37,-34,()=>pteroHead(tickCount%181<7,call),1,.15+.37*(1-grip));
      local(-7,-10,()=>wing(phase,false));
      for(const i of [-1,1]) {
        local(i*15,7,()=>{
          line("M0 0 L-3 8 L1 14",ink,8);
          line("M0 0 L-3 8 L1 14","#ffb345",4);
        },1,.92*(1-grip));
      }
    },1,turn);
  }

  function rookery(front) {
    const s=state(), home=route().roost, y=route().crowns[0][2];
    const t=tickCount-s.takeoff, age=tickCount-s.landed;
    const flying=s.trip==="flight", arrived=s.flown && s.landed>0;
    const calling=arrived && age<110;
    nest(3972,508,front);
    nest(home,y,front);
    if (!front) {
      local(home+64,y-27-4*sin(.107*tickCount)-(calling?Math.abs(sin(age*.16))*13:0),()=>{
        g.scale(-1,1);
        oval(0,-2,16,19,"#ff8767",ink,2.4);
        local(3,-19,()=>pteroHead(calling || tickCount%149<6,calling?Math.abs(sin(age*.17)):0),.66,-.18);
      });
      if (calling) heart(home+48,y-68,age/102);
    }
    if (front) {
      if (flying && t>=48) {
        // Curl just the toes over the edge of the pillow.
        for (const i of [-1,1]) local(cx()+i*15,feet()-20,()=>{
          line("M-4 -4 q-2 6 2 7 M3 -4 q-1 6 3 7",ink,5);
          line("M-4 -4 q-2 6 2 7 M3 -4 q-1 6 3 7","#ffdc76",2.6);
        });
      }
      return;
    }
    if (flying) {
      const p=flight(t);
      pterosaur(p.wingX,p.wingY,-.32*sin(PI*clamp(t/49,0,1)),ease((t-26)/16));
    } else if (!s.flown || cx()<4450) {
      pterosaur(4206+48*sin(tickCount*.024),151+14*sin(tickCount*.05),0,0);
    } else if (arrived && age<180) {
      pterosaur(home+age*6,y-41-2.8*age,-.28,ease(1-age/20));
    }
  }

  function wildlife(view) {
    g=ctx;g.save();g.translate(-view.x,-view.y);g.lineJoin=g.lineCap="round";
    if (state().trip==="arrival") pterosaur(cx(),feet()-41,.18,1);
    if (state().arrived && tickCount-state().arrived<163) {
      const t=tickCount-state().arrived;
      pterosaur(147+t*6,ground(147)-41-t*3.5,-.32,1-ease(t/29));
    }
    if (view.x<2050) family(view);
    if (view.x+view.w>3850 && view.x<5010) rookery(false);
    g.restore();
    if (state().trip==="herd") {
      for (const e of enemies) if (e.trampled && !e.gone) drawRookie(e,view);
    }
  }
  function foreground(view) {
    g.save();g.translate(-view.x,-view.y);
    g.lineJoin=g.lineCap="round";
    if (view.x+view.w>3850 && view.x<5010) rookery(true);
    g.restore();
  }

  // Imagination. The familiar faces become three-horns. In her head,
  // they make a lane for her and she gets through all by herself.
  function wish(s,t) {
    const change=progress(t,73,103), part=progress(t,108,151);
    const run=progress(t,119,192), x=mix(-212,145,run);
    // The lane opens toward us. Anchor the receding feet on turf.
    oval(0,87,302,54,tone(34,127,"#ffefab","#dce55e","#99be48"));
    for(let i=0;i<32;i++) oval(sin(i*3.47)*211,49+chance(89+i)*70,5,2,"#ffffceaa");
    for(const dir of [-1,1]) {
      const at=25+dir*(74+99*part);
      const size=1-.24*part;
      const y=81-25*part;
      g.save();g.globalAlpha*=1-change;
      Meadow.revelations.foot(s.art.herd[dir===1?1:0],at,y,130,-dir,.035*sin(t/13+dir));
      g.restore();
      g.save();g.globalAlpha*=change;
      threeHorn(at,size,dir===1?0:2,sin(part*PI),.5*part,0,t+dir*11,{y,dir:-dir,joy:part});
      g.restore();
    }
    if (t>116 && t<192) {
      oval(x,114,50,7,"#5a15384f");
      PictureCue.actor("run",Math.floor(t/4)%6,x,114,143);
      for(let i=1;i<=4;i++) oval(x-34-i*10,109-i*2,3+i,2+i,"#ffe5a8b3");
    } else Meadow.revelations.expression(s,t>178?4:2,x,114-24*sin(PI*progress(t,192,219)),143);
    if (t>191) heart(x-47,-8,(t-191)/48);
  }

  // Recognition. When Momo was very small, Mom made herself small
  // too. The dip, spring and landing repeat the timing of the real ride.
  function memory(s,t) {
    const {foot}=Meadow.revelations;
    const bow=progress(t,81,105), toss=progress(t,122,163);
    const dip=sin(PI*progress(t,102,138));
    const ride=progress(t,164,210);
    const backX=128-94*progress(t,93,136)+66*ride, y=110;
    const mx=mix(-78,backX-12,toss), my=y-113*toss-82*sin(toss*PI);
    const kid=progress(t,138,184);
    const kx=mix(-193,backX-23,kid),ky=y-160*kid-101*sin(kid*PI);
    const smile=progress(t,145,174);
    threeHorn(backX,1.32,0,.46*sin(ride*PI),dip,0,t,{y,dir:t<131?-1:1,joy:smile});
    if (bow<.8) {
      local(mx,my,()=>{g.scale(1+.2*bow,1-.52*bow);
        foot(s.art.mum[0],0,0,137,-1,-.06*sin(t/8));
      });
    } else foot(s.art.mum[1],mx,my,160-27*toss,-1,.13*sin(PI*toss));
    if (kid===0) foot(s.art.foal[0],kx,ky-7*Math.abs(sin(t/11)),87);
    else foot(s.art.foal[1],kx,ky,87,1,2*PI*kid);
    if(t>177) PictureCue.heart(backX-97,-58-24*ride,23*progress(t,177,195));
  }

  function reacting() {
    const s=state();
    return s.scene || (s.trip==="herd" && tickCount-s.takeoff>=stampede.throw) ||
      (s.puzzled!==null && tickCount-s.puzzled<58 && !s.trip && player.action==="stand");
  }
  function reaction(view) {
    const s=state(), t=s.age, {expression}=Meadow.revelations;
    const x=cx()-view.x, y=feet()-view.y;
    const size=player.h*MOMO.frame/MOMO.box;
    g=ctx;g.save();g.lineCap=g.lineJoin="round";
    if (s.trip==="herd") {
      const leap=(tickCount-s.takeoff-stampede.throw)/(stampede.land-stampede.throw);
      local(x,y-23,()=>expression(s,leap<.1?5:4,0,23,size),1,.86*(leap-.5));
    } else if (!s.scene) {
      expression(s,1,x,y,size);
    } else if (s.scene==="wish") {
      expression(s,t<24?2:4,x,y-9*sin(PI*progress(t,7,36)),size);
    } else if (s.scene==="memory") {
      const hop=sin(PI*progress(t,202,241));
      expression(s,t<58?5:t<191?2:t<254?4:2,x,y-20*hop,size,-1);
      if (hop>0) PictureCue.rays(x+26,y-49-20*hop,-.59,.7*hop);
      heart(x-31,y-70,(t-213)/67);
    } else {
      const u=progress(t,8,s.scene==="buck"?60:33);
      const turn=s.scene==="buck"?-2*PI*u:-.41*sin(PI*u);
      local(x,y-20,()=>{
        if (t<8) g.scale(1.13,.72);
        expression(s,t<10?5:1,0,20,size);
      },1,turn);
    }
    g.restore();
  }

  function revelation(view) {
    const s=state(), scale=VIEW_W/view.w;
    const x=(cx()-view.x)*scale, y=(feet()-view.y)*scale;
    if (s.scene==="wish" || s.scene==="memory") {
      g=ctx;g.save();g.lineCap=g.lineJoin="round";
      if (s.scene==="wish")
        Meadow.revelations.thought(s,wish,38,211,{kind:"wish",x:584,y:222,tail:x+47,size:.91});
      else Meadow.revelations.thought(s,memory,44,226,{kind:"memory",x:500,y:223,tail:x-56,dir:-1,size:.92});
      g.restore();
    } else if (s.puzzled!==null && !s.scene && !s.trip && !player.hidden) {
      const t=tickCount-s.puzzled;
      if(t<60) {
        g=ctx;g.save();
        g.globalAlpha=progress(t,0,7)-progress(t,38,60);
        word("?",x+21,y-87-6*sin(t/10),34,"#ffef86",ink);
        g.restore();
      }
    }
  }

  // The family at the meadow cliff is the one that helps at the lava vents.
  function visitor(x,y,turn,grip,scale=1,call=0) {
    g=ctx;
    local(x,y,()=>pterosaur(0,0,turn,grip,call),scale);
  }
  function cradle(x,y,front) {
    g=ctx;
    nest(x,y,front);
  }
  function calf(x,y,t,joy) {
    g=ctx;
    threeHorn(x,.79,1,0,0,2*sin(t*.12),t,{y,dir:-1,joy});
  }
  return {load,begin,floor,carrying,story,step,ride,scatter,reacting,zoom,camera,
    landscape,wildlife,foreground,reaction,revelation,visitor,cradle,plume,calf};
})();
