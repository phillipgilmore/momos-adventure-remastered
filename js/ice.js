// Ice World. The morning pass gives way to the aurora as Momo travels east.
// Ice, snow and the ledges come straight from the same pixels as her hooves.
const IceWorld = (() => {
  const {sin, cos, PI} = Math;
  const ink = "#162c68", brass = "#ffd77b";
  const state = () => shared.glacier;
  const middle = () => player.x + player.w / 2;
  const feet = () => player.y + player.h;
  const ease = v => { const t=clamp(v,0,1); return t*t*(3-2*t); };
  const mix = (a,b,u) => a+(b-a)*u;
  const progress = (t,a,b) => ease((t-a)/(b-a));
  let g;

  async function load(retry) {
    // Carry the lesson across retries, never the patrol or a running scene.
    if (retry && state()) {
      const {falls,bay,spruce,land,art,seen,remembered,crest}=state();
      return {falls,bay,spruce,land,art,seen,remembered,crest};
    }
    const files=level.glacier;
    const [falls,bay,spruce,mum,lost,faces]=await Promise.all([
      files.falls,files.bay,files.spruce,"art/leaf/mother.webp","art/meadow/lost.webp",
      "art/ice/expressions.svg"
    ].map(path=>loadImage(path)));
    return {falls,bay,spruce,art:{...Meadow.revelations.family(mum,lost),faces}};
  }

  function begin(loaded) {
    const s=shared.glacier={seen:new Set(),...loaded,flag:savedSpot?.spot[0],flagAt:null,slide:null,
      scene:null,age:0,crest:false,puzzled:loaded.crest?0:null,startled:null,pausedTicks:0,
      route:loaded.crest?"ridge":null,passengerAt:null,metAt:0,
      chick:4269,coast:0,crossed:false,tracks:[],beats:[]};
    if (s.remembered) {
      s.chick=5952;
      s.crossed=true;
    }
    s.land=loaded.land || paintTerrain();
    s.lights=northernLights();
    s.sleepers=enemies.filter(e=>e.kind===ENEMIES.sleeper);
    s.crew=enemies.filter(e=>e.homeX>10580 && (e.kind===ENEMIES.rookie || e.kind===ENEMIES.caveWarden));
    for (const guard of s.crew) guard.facing=-1;
    // A capture still ends the attempt. Take the next one from the
    // snowy lip, with room to look, build speed or turn back to the fork.
    if (loaded.crest) {
      player.x=4214-player.w/2;
      player.y=120-player.h;
    }
  }

  const onCrossing=()=>middle()>=4290 && middle()<5840 && feet()<400;
  const duration={wish:248,memory:318};
  function scene(name) {
    const s=state();
    s.scene=name;
    s.age=0;
    player.squash=0;
    player.facing=name==="wish"?1:-1;
    jumpHeld=keys.up;
  }

  // Both close-ups start on snow. Keep the player's speed through the
  // first one, so holding Right resumes the same run down the bank.
  function story() {
    const s=state();
    if (!s.scene) return false;
    const t=++s.age, memory=s.scene==="memory";
    s.pausedTicks++;
    jumpHeld=keys.up;
    if (t===28) playEffect("art/meadow/pip.mp3");
    if (memory && t===76) playEffect("art/cave/chime.mp3");
    if (!memory && s.route==="tunnel" && t===130) playEffect("art/cave/bounce.mp3");
    if (memory && t===245) playEffect("art/meadow/answer.mp3");
    if (t>=duration[s.scene]) {
      s.scene=null;
      if (memory) {
        s.remembered=true;
        player.speed=0;
      }
      animateMomo();
    }
    tickEffects();
    return true;
  }

  function step() {
    const s=state(),x=middle();
    if (savedSpot && savedSpot.spot[0]!==s.flag) {
      s.flag=savedSpot.spot[0];
      s.flagAt=tickCount;
    }
    if (endState==="caught" && s.route==="ridge" && s.sleepers.some(e=>!e.asleep && touching(e,player))) {
      s.crest=true;
    }
    if (endState || s.remembered || x>6240) return;
    // Choose at the landing, never just by horizontal position. A player
    // can still backtrack from the crest to the sheltered lower path.
    if (!player.downwardForce && !s.crossed) {
      const route=feet()===120 && x>=4160 && x<4300 ? "ridge" :
        feet()===600 && x>=3820 && x<4310 ? "tunnel" : null;
      if (route && route!==s.route) {
        const first=!s.route;
        s.route=route;
        s.metAt=tickCount;
        s.passengerAt=null;
        s.chick=route==="ridge"?4269:Math.max(3908,x+48);
        if (first && !s.seen.has(route) && (route==="ridge" || x<4180)) {
          s.seen.add(route);
          scene("wish");
          return;
        }
        if (route==="tunnel") s.puzzled=tickCount;
      }
    }
    if (!s.route) return;
    if (s.route==="tunnel") {
      if (s.passengerAt===null && x>=3860) s.passengerAt=tickCount;
      if (x>=5850 && !player.downwardForce && feet()===600) s.crossed=true;
      if (s.crossed && x>=6030 && !player.downwardForce) scene("memory");
      return;
    }
    if (x<4100) return;
    const awake=s.sleepers.some(e=>!e.asleep);
    if (s.sleepers.some(e=>!e.asleep && e.wokeAt===tickCount)) {
      if (s.startled===null || tickCount-s.startled>90) playEffect("art/fall/wake.mp3");
      s.startled=tickCount;
    }
    const quiet=onCrossing() && player.action==="glide" && !player.loud && player.speed>1;
    if (quiet) {
      s.coast+=player.speed;
      s.tracks.push({x,y:feet()+Math.max(0,groundGap(player)),at:tickCount});
    } else if (onCrossing() && player.loud && (player.loud>1 || tickCount%9===0)) {
      s.beats.push({x,y:feet(),at:tickCount,thump:player.loud>1});
    }
    while (s.tracks.length && tickCount-s.tracks[0].at>25) s.tracks.shift();
    while (s.beats.length && tickCount-s.beats[0].at>24) s.beats.shift();

    // A few steps, then the chick skates on its heels. It balks at a
    // shout, but ventures further as Momo learns to travel quietly.
    if (s.chick<4440) s.chick=Math.min(4440,s.chick+(s.chick<4300?2.6:5));
    if (s.coast>60 && !awake) s.chick=Math.max(s.chick,Math.min(x+78,s.chick+11,5810));
    if (onCrossing() && x>=5800 && s.coast>60 && !awake) s.crossed=true;
    if (s.crossed) {
      s.chick=Math.min(5952,s.chick+9);
      if (feet()===600 && !player.downwardForce && x>=5840 && !awake && s.chick===5952) scene("memory");
    }
  }

  // The last stretch of snow under the ski jump hinges down towards the
  // 60px shaft at x=7080. Both the drawing and Momo ride the same slope.
  const shelf={hinge:7310, top:590, lip:7110, leaf:7141, split:38, drop:88, gone:102};

  function secretExit() {
    const s=state(), x=middle();
    if (!s.slide) {
      // Only the low passage. Leave the jump and the landing outside
      // the tunnel playable, including the chance to turn back.
      if (x>7290 || x<shelf.lip || player.y+player.h!==shelf.top) return false;
      s.slide={start:tickCount, from:x, angle:0};
      music.pause();
      playEffect("art/ice/ice-break.mp3");
      player.facing=-1;
      player.speed=player.downwardForce=0;
      player.hidden=false;
      player.roll=player.squash=0;
    }
    const a=s.slide, t=tickCount-a.start;
    if (t>=shelf.gone) {
      // Let the empty hole sit in silence for one second. No pit check,
      // retry or lose sting while the player is waiting for the verdict.
      if (t===shelf.gone) stinger.pause();
      if (t===shelf.gone+60) finish("blue");
      return true;
    }
    const slip=clamp((t-48)/(shelf.drop-48),0,1);
    const fall=Math.max(0,t-shelf.drop);
    a.angle=.29*ease((t-shelf.split)/23)+.023*sin((t-60)*.38)*ease((t-56)/5)*ease((75-t)/14);
    // A couple more steps, a double take, then all four feet lose grip.
    const stop=a.from-36;
    const foot=stop+36*Math.max(0,1-t/18)**2-(stop-shelf.lip)*slip**2;
    const y=shelf.top+(shelf.hinge-foot)*Math.tan(a.angle);
    player.x=foot-player.w/2-30*ease(fall/9);
    player.y=y-player.h+2.3*fall+.36*fall*fall;
    // The leaf turns with the shelf. A landing past its stem counts too.
    const leafX=shelf.hinge-(shelf.hinge-shelf.leaf)*cos(a.angle);
    if (player.x<=leafX+6) Crown.collect();
    player.roll=-(a.angle+1.12*ease(fall/9))/PI;
    player.hidden=t>=48 && !fall;
    player.actionTicks=0; // keep the pillow pose opaque
    if (player.hidden) {
      player.action="hide";
      player.col=t<52?2:t<57?4:0;
    } else if (t<16 || (t>=shelf.split && !fall)) {
      player.action="run";
      player.col=Math.floor(t/(t<16?4:2))%6;
    } else {
      player.action="down";
      player.col=2*(Math.floor(t/6)%2);
    }
    tickEffects();
    return true;
  }

  function focus() {
    const {scene,age}=state();
    return scene ? progress(age,0,50)-progress(age,duration[scene]-51,duration[scene]) : 0;
  }
  function zoom() {
    const a=state().slide;
    return a?1+1.36*ease((tickCount-a.start)/56):1+1.25*focus();
  }

  // Frame the two high jumps before take-off. Follow the route, so the
  // horizon doesn't bounce with every hop or drift up inside the tunnel.
  function headroom() {
    const x=middle(),feet=player.y+player.h;
    const crest=ease((x-3500)/510)*ease((4800-x)/475)*ease((520-feet)/150);
    const falls=ease((x-9710)/480)*ease((10660-x)/330);
    return Math.round(Math.max(68*crest,48*falls,65-feet));
  }

  function box(x,y,w,h,r,fill,edge,width=2) {
    g.beginPath();g.roundRect(x,y,w,h,r);
    paint(fill,edge,width);
  }
  function oval(x,y,w,h,fill,edge,width=2) {
    g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);
    paint(fill,edge,width);
  }
  function paint(fill,edge,width,p) {
    if (fill) {g.fillStyle=fill; p ? g.fill(p) : g.fill();}
    if (edge) {g.strokeStyle=edge;g.lineWidth=width; p ? g.stroke(p) : g.stroke();}
  }
  function path(d,fill,edge,width=2) {
    paint(fill,edge,width,typeof d==="string"?new Path2D(d):d);
  }
  function line(d,color,w) { path(d,null,color,w); }
  function shade(y0,y1,...stops) {
    const c=g.createLinearGradient(0,y0,0,y1);
    stops.forEach((color,i)=>c.addColorStop(i/(stops.length-1),color));
    return c;
  }
  function local(x,y,fn,scale=1) {
    g.save();g.translate(x,y);g.scale(scale,scale);fn();g.restore();
  }
  function word(text,x,y,size,fill,edge) {
    g.font="bold "+size+"px DejaVu Sans, sans-serif";
    g.textBaseline="middle";g.textAlign="center";
    if (edge) {g.lineWidth=3;g.strokeStyle=edge;g.strokeText(text,x,y);}
    g.fillStyle=fill;g.fillText(text,x,y);
  }
  function shine(x,y,r,color,strength) {
    g.save();halo(x,y,r,color,strength);g.restore();
  }
  function prop(id,x,y,w,flip=false) {
    const crops=[[102,42,480,625],[682,53,480,614],[38,738,544,461],[636,822,579,338]];
    const src=crops[id], h=w*src[3]/src[2];
    local(x,y,()=>{
      if (flip) g.scale(-1,1);
      g.drawImage(state().spruce,...src,-w/2,-h,w,h);
    });
  }

  // Follow connected top surfaces column by column, including overhangs
  // and platforms above other platforms. Only the launch roof moves.
  function shelves() {
    const {width,height,cells}=collision;
    const all=[];
    let prev=[];
    // Skip the two solid map borders. Ice uses a single untransformed map.
    for (let x=24;x<width-24;x++) {
      const cur=[];
      for (let y=0;y<height;) {
        const kind=cells[y*width+x];
        if (kind!==SOLID && kind!==ICE) {y++;continue;}
        const top=y;
        while (++y<height) {
          const next=cells[y*width+x];
          if (next!==SOLID && next!==ICE) break;
        }
        if (x>=10560 && top<160) continue;
        let bank=prev.find(b=>Math.abs(b.tops.at(-1)-top)<=1);
        if (!bank) {
          bank={x,tops:[],bottoms:[],icy:[]};
          all.push(bank);
        }
        bank.tops.push(top);bank.bottoms.push(y);bank.icy.push(kind===ICE);
        cur.push(bank);
      }
      prev=cur;
    }
    return all;
  }

  function frost(x,y,h,w) {
    local(x,y,()=>{
      g.scale(w/12,h/32);
      path("M-6 -2L6 -2 4 9 -1 32 -5 15Z","#c0f3ff","#2453a3",1.6);
      path("M-5 0H1L-1 28Z","#ffffff");
      path("M1 0H6L0 22Z","#74adea");
    });
  }

  // Take one continuous, slightly different cut from the bay painting
  // for each bank. Repeating or reflecting facets makes visible seams.
  function crystalFill(x,y,w,h) {
    const picture=state().bay;
    const height=Math.max(165,h),width=Math.max(w,height*5);
    g.drawImage(picture,0,757,picture.width,234,x-(width-w)*chance(x),y,width,height);
  }

  function ledge(x,y,w,ice) {
    local(x,y,()=>{
      const shadow=shade(0,34,"#20469a","#101c72");
      box(-2,1,w+4,34,8,"#12175362");
      box(-1,0,w+2,31,6,shadow,ink,2.5);
      if (x<4800 || x>5900) {
        for (let i=18;i<w-9;i+=25+Math.floor(chance(x+i)*26)) {
          frost(i,28,10+chance(i+x+6)*19,9+chance(i+38)*7);
        }
      }
      g.save();g.beginPath();g.roundRect(3,2,w-6,24,5);g.clip();
      crystalFill(0,0,w,30);
      box(0,0,w,28,0,shade(3,27,"#6efff7","#6df2ff96","#94b4ff22"));
      for (let i=3;i<w;i+=16) local(i,9,()=>{
        path("M0 0H19L10 17Z",chance(x+i)>.5?"#a9faff88":"#326dd558");
      });
      g.restore();
      if (ice) {
        box(0,-2,w,13,6,"#59eadf","#153e87",3);
        box(2,0,w-4,8,4,"#fbffff");
      } else snow(0,0,w);
    });
  }

  function snow(x,y,w) {
    box(x,y-3,w,10,5,"#bde8ff");
    for(let i=6;i<w-3;i+=9) {
      const h=4+chance(x+i)*6;
      oval(x+i,y+3,9,h,"#92bbef");
      oval(x+i,y,9,h,"#ffffff");
    }
  }

  function bank(b) {
    const {x,tops,bottoms,icy}=b, w=tops.length;
    const y0=Math.min(...tops),end=Math.max(...bottoms);
    if (end-y0<=38 && tops[0]===tops[w-1]) {
      ledge(x,y0,w,icy[0]);return;
    }
    const cut=new Path2D();
    for (let i=0;i<w;i++) cut.lineTo(x+i,tops[i]);
    cut.lineTo(x+w,tops[w-1]);
    for (let i=w-1;i>=0;i--) {
      cut.lineTo(x+i+1,bottoms[i]);cut.lineTo(x+i,bottoms[i]);
    }
    cut.closePath();
    g.save();g.clip(cut);
    crystalFill(x,y0,w,end-y0);
    box(x,y0,w,end-y0,0,shade(y0,end,"#5ee4ff25","#2155bb43","#162369ad"));
    // Shade the vertical cuts. Draw each section of the rim with its
    // actual surface material, even when it changes halfway down a hill.
    for (let j=0;j<2;j++) {
      const a=j?x+w:x, d=j?-1:1;
      const wash=g.createLinearGradient(a,0,a+35*d,0);
      wash.addColorStop(0,j?"#13348fab":"#a3fcffb5");
      wash.addColorStop(1,"#5782e500");
      box(a,y0,35*d,end-y0,0,wash);
    }
    path(cut,null,"#193574",7);
    for (let start=0;start<w;) {
      let stop=start+1;
      while (stop<w && icy[stop]===icy[start]) stop++;
      const rim=new Path2D(), glass=icy[start];
      for (let i=start;i<stop;i++) rim.lineTo(x+i,tops[i]);
      rim.lineTo(x+stop,tops[stop-1]);
      g.lineCap="butt";
      line(rim,"#14338389",55);
      line(rim,glass?"#58aef7":"#8eafea",46);
      if (glass) {
        line(rim,"#50e3e8",28);
        line(rim,"#e9fffc",15);
        for (let i=start+4;i<stop-8;i+=13) {
          local(x+i,tops[i]+8,()=>path("M0 0H6L-4 13H-11Z","#ffffff8c"));
        }
      } else {
        for (let i=start;i<stop;i+=12) {
          oval(x+i,tops[i]+4,14,7+chance(x+i)*9,"#e0f1ff");
        }
        line(rim,"white",21);
      }
      g.lineCap="round";
      start=stop;
    }
    g.restore();
    for (let i=6;i<w-5;i+=8) {
      if (!icy[i]) oval(x+i,tops[i]+1,8,3+chance(i+x)*5,"#fff");
    }
    if (x>=4180 && x<5840 && end===420) {
      box(x,411,w,9,4,"#193576");
      for(let i=6;i<w;i+=9) oval(x+i,410,7,3+chance(i+x)*5,"#79c8fa");
    }
  }

  function tunnel() {
    // The lamps light safe pockets between the four groups of falling teeth.
    g.save();
    g.beginPath();g.rect(4180,420,1660,180);g.clip();
    for (const x of [4180,5010]) {
      g.drawImage(state().bay,100,286,1320,402,x,420,830,180);
    }
    box(4180,420,1660,180,0,shade(420,600,"#0a174de0","#11227771","#343292b8"));
    for (const x of [4980,5460]) local(x,420,()=>{
      path("M-40 0H40L124 180H-124Z",shade(0,180,"#c3f5ffce","#6fe7ff20"));
      path("M-24 0H-5L-28 171H-84Z","#d3fdff30");
    });
    g.restore();
    for (const x of [4220,4562,4952,5364,5812]) {
      local(x,443,()=>{
        line("M0 -27V1",ink,4);
        lantern(0,4,.83);
      });
    }
    local(7030,520,()=>{
      box(0,0,310,70,0,"#231345");
      box(0,0,310,70,0,shade(0,70,"#1f124b","#772f52","#e06b39"));
      box(20,68,60,88,0,shade(68,155,"#dd6438","#812545","#e44722","#ffb823"));
      path("M20 78L35 86 28 102 37 120 27 126 31 155H20Z","#47204e");
      path("M80 70L65 81 73 93 62 112 72 120 69 134 80 155Z","#682348");
      line("M28 102L37 120 27 126 31 155 M62 112L72 120 69 134","#ff9535",2);
      for (const x of [9,114,232]) {
        box(x,0,12,70,3,"#8a473d","#3e2246",3);
        box(x,46,12,18,2,"#ce7444");
        path("M"+x+" 22 l35 -25 h12 l-47 38Z","#bc6945","#442335",2);
        for (const y of [20,52]) oval(x+6,y,2,2,brass,"#572439",1);
      }
      box(0,0,310,9,0,"#60243c");
    });
  }

  function lantern(x,y,scale=1) {
    local(x,y,()=>{
      box(-9,-13,18,26,6,"#ffb340","#42243c",3);
      box(-5,-10,9,20,4,"#fff8b5");
      for (const y of [-11,8]) box(-12,y,24,4,2,"#a3563c","#42243c",2);
      path("M-10 -12Q-9 -24 0 -24T10 -12Z","#ba6f44","#42243c",2);
      line("M-5 -15 Q-3 -20 0 -20",brass,2);
    },scale);
  }

  function paintTerrain() {
    const c=document.createElement("canvas");
    c.width=collision.width;c.height=collision.height;
    g=c.getContext("2d");
    g.lineJoin=g.lineCap="round";g.imageSmoothingQuality="high";
    // Painted drifts only grow on the banks. Keep the jumping lanes open.
    for (const [id,x,y,w] of [
      [1,14,237,183],[3,129,227,85],[3,325,239,58],[2,1235,349,83],[3,1284,347,77],
      [1,1361,370,135],[2,1915,454,75],[1,2343,455,153],[0,2432,457,186],
      [3,2496,460,91],[3,3345,478,81],[2,3483,490,75],[1,3673,612,133],
      [3,3905,606,74],[2,4090,614,125],[2,5978,615,102],[3,6177,607,92],
      [1,6271,500,124],[0,6464,400,119],[2,6653,267,55],[2,7981,538,97],
      [3,8174,530,68],[2,8533,496,79],[2,8782,496,70],[3,9134,549,73]
    ]) prop(id,x,y,w,x%2===0);
    tunnel();
    // The water itself ends at the exact surface probed by overPit.
    for (let x=0;x<c.width;) {
      if (cellAt(x,646)!==PIT) {x++;continue;}
      const l=x;
      while (x<c.width && cellAt(x,646)===PIT) x++;
      box(l,646,x-l,30,0,shade(646,676,"#559af8","#114ead","#0e2c83"));
    }
    shelves().forEach(bank);
    for (const [id,x,y,w] of [[2,23,770,295],[3,245,732,239],[2,917,762,216],
      [3,1071,746,212],[2,1526,732,148],[3,2033,717,171],[2,2410,731,209],
      [2,3425,707,98],[2,6348,765,244],[3,6563,739,222],[2,6861,735,181],
      [2,8189,745,165],[2,8699,740,161],[2,9363,750,169],[2,10907,755,203],
      [2,11625,734,172]]) prop(id,x,y,w,x%2===1);

    // Mark the takeoffs with the same expedition lamps as the tunnel.
    // Only the crescent gives away the destination of the last climb.
    for(const [x,y] of [[245,220],[6706,250],[8095,520],[9257,530]]) local(x,y,()=>{
      box(-5,-70,10,71,4,"#ae6345",ink,2);
      box(-3,-70,3,63,1,"#ffca73");
      if (x===8095) {
        oval(0,-70,24,24,ink,brass,3);
        path("M4 -86 A16 16 0 1 0 15 -66 Q-6 -62 4 -86Z","#fff4b3");
        snow(-20,-92,40);
      } else lantern(0,-72,1);
    });
    // Small hoofprints become a pair of uninterrupted, polished lines.
    for (let i=0;i<6;i++) local(4248+i*11,127+5*(i%2),()=>{
      g.rotate(1.24);
      line("M-3 3 C-7 -6 7 -6 3 3","#586eb3",2);
    });
    for(const d of [7,12]) {
      const p=new Path2D();
      for (let i=0;i<=225;i++) p.lineTo(4306+i,123+d+i*110/240);
      line(p,"#3e70bf",2);g.translate(0,-1);line(p,"#fcffff",1.2);g.translate(0,1);
    }
    g=ctx;
    return c;
  }

  // Draw a single soft ray once. Its luminous lower rim trails off into
  // violet overhead. Overlapping rays form the folds of each curtain.
  function ray(color) {
    const c=document.createElement("canvas");
    c.width=40;c.height=128;
    const p=c.getContext("2d");
    const light=p.createLinearGradient(0,0,0,128);
    light.addColorStop(0,"#5034da00");
    light.addColorStop(.56,"#7972ff4a");
    light.addColorStop(.88,color);
    light.addColorStop(1,color+"00");
    p.fillStyle=light;p.fillRect(0,0,40,128);
    const edge=p.createLinearGradient(0,0,40,0);
    edge.addColorStop(0,"transparent");
    edge.addColorStop(.5,"white");
    edge.addColorStop(1,"transparent");
    p.globalCompositeOperation="destination-in";
    p.fillStyle=edge;p.fillRect(0,0,40,128);
    return c;
  }

  function northernLights() {
    // Sample the painted sky in panorama coordinates, independent of the
    // camera. Equally spaced samples keep the tight folds from burning out.
    const mint=ray("#18fbaf"),lilac=ray("#ec79ff");
    const bands=[
      [mint,"M48 205 C293 211 159 107 363 111 S418 63 508 -26"],
      [lilac,"M152 228 C432 209 175 161 415 151 S432 61 605 -38"],
      [mint,"M326 155 C668 193 335 70 605 34 C663 26 694 10 749 -35"],
      [mint,"M466 203 C575 197 518 105 782 85 S847 5 891 -30"],
      [lilac,"M509 237 C616 131 614 160 763 131 S922 115 981 50 S1040 29 1161 -48"],
      [mint,"M660 195 C823 97 955 216 1028 114 S1188 63 1250 -34"]
    ];
    const arc=document.createElementNS("http://www.w3.org/2000/svg","path");
    const rays=[];
    for (const [image,curve] of bands) {
      arc.setAttribute("d",curve);
      const length=arc.getTotalLength();
      for (let d=0;d<length;d+=4) {
        const {x,y}=arc.getPointAtLength(d);
        rays.push({image,x,y,d,fade:ease(d/125),seed:chance(rays.length+62)});
      }
    }
    // The light is diffuse. Blend on a small layer, then incline the
    // whole sky once, instead of shearing hundreds of translucent images.
    const layer=document.createElement("canvas");
    layer.width=650;layer.height=145;
    const p=layer.getContext("2d");
    p.globalCompositeOperation="lighter";
    return {rays,layer,p,frame:-1};
  }

  function paintLights({rays,layer,p},t) {
    p.clearRect(0,0,layer.width,layer.height);
    for (const r of rays) {
      const wave=r.d*.014-t*1.55;
      const sweep=.5+.5*cos(wave);
      const ripple=sin(.043*r.d-t*2.2+r.y*.021);
      const y=r.y+15*sin(wave*.64)+6*ripple;
      const x=r.x+.44*y+13*cos(wave*.82);
      const h=84+52*sweep+22*r.seed;
      p.globalAlpha=r.fade*(.016+.095*sweep*sweep);
      p.drawImage(r.image,(x-15)/2,(y-.86*h)/2,15,h/2);
      // A few fine vertical rays brighten in succession along each wave.
      if (r.seed>.58) {
        p.globalAlpha*=.9+.75*sin(r.d*.18-3*t);
        p.drawImage(r.image,(x-2)/2,(y-h)/2,2.5,h*.58);
      }
    }
  }

  function aurora(offset,dusk) {
    const lights=state().lights;
    const frame=Math.floor(tickCount/2);
    if (lights.frame!==frame) {
      paintLights(lights,frame/30);
      lights.frame=frame;
    }
    g.save();
    g.globalCompositeOperation="lighter";
    g.globalAlpha=dusk;
    g.transform(2,0,-.88,2,offset,0);
    g.drawImage(lights.layer,0,0);
    g.restore();
  }

  function panorama(view) {
    const {falls}=state(),cam=view.x;
    const dusk=ease((cam-3220)/2400);
    if (dusk<1) {
      const climb=ease(cam/2120);
      const left=-cam*.245, y=-144+climb*118;
      g.drawImage(artImage,left,y,2490,830);
      // The distant crater is the last sight of the long-neck's valley.
      const crater=left+400;
      if (crater>-100) {
        const top=y+273;
        shine(crater,top,83,"255,98,18",.43+.15*sin(tickCount*.075));
        for(let i=0;i<14;i++) {
          const u=frac(tickCount/103+chance(68+i));
          oval(crater+sin(i)*45*u,top-(12+chance(i)*30)*sin(u*PI),1.3,1.8,"#ffdf68");
        }
      }
    }
    if (dusk>0) {
      g.save();g.globalAlpha=dusk;
      const shift=(cam-3220)*1134/7600;
      g.drawImage(falls,-shift,0,2214,738);
      g.restore();
      aurora(850-shift,dusk);
    }
  }

  function beacon(x,y) {
    local(x,y,()=>{
      for (const [color,w] of [[ink,5],["#888bc4",2]]) {
        line("M-20 0L-9 -70 H9L20 0 M-10 -65L14 -46H-14L10 -65 M-14 -45L17 -23H-17L14 -45 M-17 -22L18 0 M17 -22L-18 0",color,w);
      }
      box(-17,-75,34,7,3,"#db9051",ink,2.5);
      lantern(0,-88,.83);
      shine(0,-86,47,"255,153,36",.77+.19*cos(tickCount*.08));
    });
  }

  // Draw the detached shelf from the cached bank, so the facets match
  // exactly until the first fissure runs under her hooves.
  function breakingIce(a) {
    const t=tickCount-a.start, split=t-shelf.split;
    const w=shelf.hinge-shelf.lip;
    local(shelf.hinge,shelf.top,()=>{
      if (split>0) {
        // Dark rock and hot air behind the slab. The bank above stays put.
        box(-w,-8,w,94,0,shade(-8,85,"#c55a43","#892e45","#371d52"));
        path("M-200 14L-166 4 -149 14 -119 6 -91 14 -64 2 -17 8 0 0V86H-200Z",
          shade(0,85,"#722644","#391d46","#b74732"));
        path("M-200 14L-166 4 -182 33 -152 54 -200 69Z","#ac3a34");
        path("M-166 4L-149 14 -182 33Z M-119 6L-130 40 -91 14Z","#4d2149");
        line("M-166 4L-182 33 -152 54 M-119 6L-130 40","#ff7a36",1.6);
        g.save();
        g.rotate(-a.angle);
        g.drawImage(state().land,shelf.lip,shelf.top-5,w,90,-w,-5,w,90);
        // The snow shakes free, exposing polished ice.
        g.globalAlpha=ease(split/12);
        box(-w,-2,w,20,0,shade(-2,18,"#f3ffff","#62f1f6","#3089dc"));
        for(let x=-w+4;x<-10;x+=14) local(x,0,()=>path("M1 0H8L-1 13H-8Z","#ffffff84"));
        line("M-200 0H0","#ecffff",4);
        g.restore();
      }
      local(0,0,()=>{
        g.rotate(-a.angle);
        // Stagger the forks so the crack races from hoof to hinge to lip.
        g.lineJoin="miter";
        for (const [start,d] of [
          [4,"M-60 0l-11 13 5 8 -17 14 -5 23 -21 28"],
          [10,"M-71 13l-35 -7 -14 9 -30 -7 -49 30"],
          [15,"M-66 21l25 9 15 -12 14 7 12 -26"],
          [22,"M-120 15l8 18 -29 13 -5 24 -32 15"],
          [27,"M-41 30l-5 13 17 18 -4 14 10 10"],
          [29,"M-150 8l-22 10 -14 -10 -14 3"]
        ]) {
          if (t<=start) continue;
          g.setLineDash([(t-start)*9,500]);
          line(d,"#172a66",start<10?3.5:2);
          line(d,split>0?"#9affff":"#e5feff",start<10?1.6:.85);
        }
      });
      if (t>16 && t<44) {
        local(-83,-37,()=>{
          const marks="M-6 -2L-15 -9 M-4 -7L-7 -18 M-8 4L-18 4";
          line(marks,"#602744",5);
          line(marks,"#fff58c",3);
        },ease((t-16)/6)*ease((44-t)/5));
      }
      // Send little splinters and clumps of snow off the breaking edge.
      for (let i=0;i<32;i++) {
        const age=split-8*chance(i+21);
        if (age<0 || age>44) continue;
        const x=-w*chance(42+i);
        const y=age*(.105*age-1-2.7*chance(i));
        local(x-age*chance(100+i),y,()=>{
          g.rotate(age*.18+i);
          path("M-3 -2L3 -4 2 1 -3 4Z",i%3?"#ecffff":"#75eafa","#448edc",.8);
        },.45+chance(i+4));
      }
    });
  }

  // A chick that still has its down. The parent has the same sweep of
  // dark feathers, with gold along the cheeks instead of a tousled tuft.
  function penguin(x,y,dir,adult,lean,joy,flap) {
    const t=tickCount, rim="#172353", orange="#ff992b";
    const coat=adult?"#16265a":"#697eac";
    local(x,y,()=>{
      g.scale(dir,1);
      oval(0,0,25,4,"#0f2c885a");
      for (const side of [-1,1]) local(side*10,-3,()=>{
        g.rotate(side*.12-.45*lean);
        path("M-7 -1 Q-5 -11 3 -7 Q17 -8 15 0 Q4 4 -6 2Z",orange,rim,2);
      });
      g.translate(0,-5);g.rotate(lean*.32);
      const wing=side=>local(side*15,-29,()=>{
        g.rotate(-side*(.4+flap*1.12+.09*sin(t*.34)));
        path("M-6 0 Q0 -10 7 0 Q11 12 2 30 Q-7 30 -6 0Z",coat,rim,2.5);
        line("M-3 4 Q-3 20 1 24","#9ee0f9",1.5);
      });
      wing(1);
      g.scale(1,(adult?1.31:1)+.025*sin(t/11));
      path("M-18 -34 Q-33 2 1 0 Q34 0 19 -34Z",shade(-32,0,coat,"#354875"),rim,2.5);
      oval(5,-17,15,16,shade(-31,0,adult?"#ffae25":"#c4e9fa","#fffbef","#afaedc"));
      local(0,-38,()=>{
        g.rotate(.09*sin(t/18)+.12*joy);
        if (!adult) path("M-9 -15 Q-14 -30 -1 -20 Q3 -33 5 -16",coat,rim,2.5);
        oval(0,0,22,19,shade(-19,19,"#4960a0","#182350","#332e59"),rim,2.3);
        if (adult) path("M-18 -1 Q-15 16 0 15 L-3 9 Q-10 6 -10 -2 Q-14 -11 -18 -1Z",brass);
        else path("M-12 12 Q-20 -5 -8 -10 Q-1 -13 6 -6 Q17 -15 20 -3 Q24 16 3 17Z",
          shade(-13,17,"#d5eafa","#fffdfa","#f9e4d1"));
        const blink=joy || (t+(adult?61:0))%124<6;
        for (const eye of [0,14]) {
          const ex=adult?eye+5:eye-3;
          if (adult && eye) continue;
          if (blink) local(ex,1,()=>line("M-4 0 Q0 -7 4 0",adult?"#ffefe0":rim,2.4));
          else {
            oval(ex,0,3.6,5,"#211734",adult?"#93ace0":null,1);
            oval(ex-1,-2,1.45,1.7,"#fff");
          }
        }
        path(adult?"M15 1 Q29 0 33 6 L17 8Z":"M3 5 Q9 0 14 5 L8 10Z",orange,rim,1.6);
        line("M-16 -9 Q-9 -18 0 -16","#99caf4",2);
      });
      wing(-1);
    },adult?1.04:.74);
  }

  // Stay on the same ribbons of ice as Momo and hop across the seams.
  function chickFeet(x) {
    if (x<=4300) return 120;
    if (x<4540) return mix(120,230,(x-4300)/240);
    if (x<4940) return 230+(x-4540)/40;
    if (x<5020) return mix(240,285,(x-4940)/80)-23*sin(PI*(x-4940)/80);
    if (x<5420) return 285+(x-5020)/40;
    if (x<5500) return mix(295,340,(x-5420)/80)-23*sin(PI*(x-5420)/80);
    if (x<=5810) return 340+(x-5500)/34;
    const u=(x-5810)/142;
    return 349+251*u*u-50*sin(u*PI);
  }

  // A stamping hoof throws warm sound ripples. The two thin ribbons
  // only grow from quiet motion and follow the ice over both drops.
  function crossing() {
    const s=state(),t=tickCount;
    for (const beat of s.beats) {
      const f=(t-beat.at)/25, r=(beat.thump?151:78)*f+4;
      local(beat.x,beat.y,()=>{
        g.globalAlpha=1-f;
        oval(0,0,r,r*.23,null,"#fb742c",4);
        oval(0,-2,r,r*.23,null,"#fff59a",2);
        for (const d of [-1,1]) {
          g.beginPath();g.arc(0,0,r,-2.75,-1.92);
          paint(null,"#ff9a47",5);
          paint(null,"#fffbc3",2);g.scale(-1,1);
        }
      });
    }
    for (let i=1;i<s.tracks.length;i++) {
      const a=s.tracks[i-1],b=s.tracks[i];
      if (b.at-a.at>1) continue;
      const f=(t-b.at)/26;
      local(b.x,b.y,()=>{
        g.globalAlpha=1-f;
        for(const dy of [0,5]) {
          g.beginPath();g.moveTo(0,dy);g.lineTo(a.x-b.x,a.y-b.y+dy);
          paint(null,dy?"#b271fc":"#0cf8ee",6);
          paint(null,"#f0ffff",2);
        }
        if (!(b.at%4)) glint(0,-5-f*(13+19*chance(b.at)),4+3*sin(f*PI),"#ecffff",1-f);
      });
    }
    const home=s.crossed && (s.route==="tunnel" || s.chick>=5952);
    const tHome=s.scene==="memory"?s.age:0;
    const cuddle=home ? progress(tHome,4,38)+(s.remembered?1:0) : 0;
    const x=(home?5952:s.chick)-14*cuddle;
    const skating=!home && ((x>4300 && x<4440) || (x>=4440 && s.coast>60 && !s.sleepers.some(e=>!e.asleep)));
    const shake=!skating && !home && x>=4440 ? sin(t*.85)*1.5 : 0;
    if (skating) {
      for(let i=1;i<=7;i++) {
        const u=Math.max(4300,x-i*7);
        local(u,chickFeet(u),()=>glint(0,-5-6*sin(i+t*.13),5,"#ffffff",1-i/8));
      }
    }
    penguin(5906,600,1,true,.38*cuddle,home,home?.1:.56+.38*sin(t/10));
    if (home || s.route==="ridge") {
      const y=(home?600:chickFeet(x))-17*sin(PI*progress(tHome,4,36));
      emerge(x+shake,y,()=>penguin(0,0,skating?1:-1,false,
        skating?-.55:cuddle*.42,skating || home,skating?.93:home?.14:.19));
    }
    if (tHome>19 && tHome<73) local(5929,510-(tHome-19)*.6,()=>{
      PictureCue.heart(0,0,12*sin(PI*(tHome-19)/54));
    });
  }

  function emerge(x,y,draw) {
    const s=state();
    const u=s.metAt?progress(tickCount-s.metAt,0,24):1;
    local(x,y,()=>{
      if (u<1) {
        g.beginPath();g.rect(-45,-95,90,96);g.clip();
        g.translate(0,46*(1-u)-18*sin(PI*u));
      }
      draw();
    });
  }

  // In the tunnel the chick prefers a lift. It grips the scarf, ducks
  // with Momo and springs clear at the last safe patch of snow.
  function passenger(view) {
    const s=state();
    if (s.route!=="tunnel" || s.crossed) return;
    const aboard=s.passengerAt===null?0:progress(tickCount-s.passengerAt,0,25);
    const off=progress(middle(),5788,5850);
    const x=mix(mix(s.chick,middle()-14*player.facing,aboard),5952,off);
    const y=mix(mix(600,feet()-(player.action==="hide"?15:28),aboard),600,off);
    const hop=sin(PI*aboard)+sin(PI*off);
    g=ctx;
    emerge(x-view.x,y-45*hop-view.y,()=>{
      g.lineJoin=g.lineCap="round";
      const scale=1-.34*aboard*(1-off);
      g.scale(scale,scale);
      penguin(0,0,aboard<.5?-1:1,false,-.23*hop,off>0,hop);
    });
  }

  function air(view) {
    const t=tickCount;
    if (view.x<5910 && view.x+view.w>4150) {
      for (const x of [4220,4562,4952,5364,5812]) shine(x,447,48,"255,140,23",.7+.18*sin(x+t*.078));
    }
    if (view.x<7500 && view.x>5850) {
      // Only wisps of steam give the grotto away from above. As Momo
      // drops onto the shelf, the light of the cave spills out to meet her.
      const warmth=ease((middle()-6850)/180)*ease((player.y+player.h-475)/106);
      g.save();
      g.globalAlpha=(1-warmth)*.89;
      box(7030,520,310,66,0,shade(520,586,"#0e1b4d","#214493"));
      box(7050,586,60,89,0,shade(586,675,"#324c98","#16215e"));
      g.restore();
      const slide=state().slide;
      if (slide) breakingIce(slide);
      if (warmth>.3 || slide) local(shelf.hinge,shelf.top,()=>{
        g.rotate(-(slide?.angle || 0));
        Crown.resting(shelf.leaf-shelf.hinge,0,.85,16);
      });
      shine(7080,596,130,"255,118,39",warmth*(.84+.16*sin(t*.065)));
      for (let i=0;i<16;i++) {
        const u=frac(t/61+chance(i+326));
        oval(7080+sin(u*4+i)*21,675-u*142,1.5*warmth,2.3*warmth,"#ffda59");
      }
    }
    if (view.x>7960) {
      // Spindrift at the foot of the falls. Keep the gap between the
      // light mist and the top edges of the stepping stones distinct.
      g.save();
      for (let i=0;i<30;i++) {
        const u=frac(t/189+chance(i));
        puff(9220+54*i+40*u,644-u*71,23+u*48,"182,237,255",sin(PI*u)*.36);
      }
      g.restore();
    }
  }

  function camera(view) {
    view.y=-headroom();
    const s=state();
    if (s.scene) {
      const u=focus();
      view.x=mix(view.x,middle()-view.w*(s.scene==="memory"?.75:.26),u);
      view.y=mix(view.y,feet()-view.h*.86,u);
    }
    const a=state().slide;
    if (a) {
      const t=tickCount-a.start;
      const focus=ease(t/56);
      const centre=7190-55*ease((t-56)/40);
      view.x=(a.from-view.w*.35)*(1-focus)+(centre-view.w/2)*focus;
      view.y=collision.height-view.h;
      const shake=t-shelf.split;
      if (shake>=0 && shake<12) view.x+=3*sin(shake*2.2)*(1-shake/12);
    }
    // Settle on the centre of the launch slot as the hatch closes.
    if (player.boarded!==null) {
      const centre=level.rocket.hatch.x-view.w/2;
      view.x+=(centre-view.x)*ease((tickCount-player.boarded)/LAUNCH.light);
    }
  }

  // Once Momo is aboard, nobody can catch her. The pad patrol scrambles
  // out of the way, then both Rookies catch their hats in their own nets.
  function launch() {
    const age=tickCount-player.boarded;
    for (const e of state().crew) {
      if (e.gone) continue;
      const before=e.x;
      const rookie=e.kind===ENEMIES.rookie;
      const dx=level.rocket.hatch.x-(e.x+e.w/2);
      e.facing=dx<0?-1:1;
      e.call=null;
      e.searching=rookie && age<LAUNCH.shut;
      e.speed=0;
      if (age>=LAUNCH.shut && age<LAUNCH.light+12 && Math.abs(dx)<(rookie?175:270)) {
        const stride=rookie?3.8:1.65;
        e.speed=-e.facing*stride*ease((LAUNCH.light+12-age)/12);
        walkGrabwell(e);
      }
      Stride.advance(e,e.x-before);
      if (rookie) {
        if (age>=LAUNCH.light && age<LAUNCH.lift) e.pose=3;
        else if (e.speed) e.pose=4+Math.floor(age/5)%2;
        else e.pose=6+Math.floor(age/22)%2;
      } else {
        e.pose=e.speed?3+Math.floor(age/10)%2:age<LAUNCH.lift?2:0;
      }
    }
  }

  // The roof stays solid through the approach. The automatic launch owns
  // Momo once the hatch closes, so no change to the walking map is needed.
  function aperture() {
    if (player.boarded===null) return 0;
    return ease((tickCount-player.boarded-LAUNCH.light)/(LAUNCH.lift-LAUNCH.light-4));
  }

  function door(side,open) {
    // In local coordinates the moving inner end is at zero.
    local(11240+side*231*open,-42,()=>{
      g.scale(side,1);
      g.drawImage(state().bay,0,766,1330,203,0,-80,715,160);
      box(0,79,715,70,5,shade(79,149,"#f5bc60","#b35435","#9a4942"),ink,4);
      box(2,93,705,39,3,shade(93,132,"#ef9636","#ffca54","#e38535"),"#703640",3);
      for(let i=45;i<710;i+=48) {
        oval(i,115,4,4,"#be6334","#8c5132",1.6);
        oval(i-1,113,2,1.5,"#ffeaa6");
        if (i>70 && i%5===0) frost(i,148,25,12);
      }
      box(0,81,24,67,3,"#372c45","#51243c",2.5);
      for (const y of [85,111]) path("M1 "+y+" l22 18 v12 l-22 -18Z","#ffd164");
      for (let i=10;i<720;i+=22) {
        const a=chance(i+side)*9;
        oval(i,81,19,9+a,"#99b6f4");
        oval(i,77,20,7+a,"white");
      }
    });
  }

  function bay() {
    const s=state(),open=aperture();
    g.save();
    // Wrap the cave around the mouth of the passage. The cart track
    // stops at the cut in the floor, with more distant rock behind it.
    g.clip(new Path2D("M10560 -200H11900V646H11760V500H10580L10530 435L10548 367L10526 315L10568 225L10560 167Z"));
    box(10525,-200,1375,846,0,"#102058");
    // Keep the Moon above the closed doors. It only comes into view
    // through the widening slot when the two halves part.
    g.drawImage(s.bay,0,0,1585,213,10901,0,878,121);
    g.drawImage(s.bay,0,213,1585,489,10901,121,878,379);
    g.save();
    g.clip(new Path2D("M10518 104H10932L10902 192L10959 261L10921 382L10965 500H10518Z"));
    g.drawImage(s.bay,80,215,534,485,10516,104,452,398);
    g.restore();
    g.save();
    g.clip(new Path2D("M11900 0H11722L11685 149L11749 261L11711 336L11765 403L11751 537L11746 649H11900Z"));
    g.drawImage(s.bay,1204,142,381,554,11678,0,222,649);
    g.restore();
    box(10525,75,1375,571,0,shade(75,646,"#09175000","#0b1e6040","#1519519a","#081042"));
    if (open>0) {
      local(11240,0,()=>{
        g.globalAlpha=open;
        path("M-177 0L-326 498H326L177 0Z",shade(0,499,"#a7ffe924","#86eafb00"));
        shine(0,58,155,"255,235,165",.12*open);
      });
    }
    g.restore();
    g.save();g.beginPath();g.rect(10560,-180,1200,368);g.clip();
    door(-1,open);door(1,open);
    g.restore();
    // The snow doors run into the two cut faces of the glacier.
    for (const side of [-1,1]) local(side<0?10633:11710,0,()=>{
      g.scale(side,1);
      const rock=new Path2D("M0 -200 H200 V146 L147 128 L111 167 L65 150 L17 165 L-21 114 L0 77Z");
      g.save();
      if (side<0) {g.beginPath();g.rect(-30,-200,103,400);g.clip();}
      g.clip(rock);
      g.drawImage(s.bay,20,325,505,313,-24,-26,303,208);
      path(rock,null,"#92efff",8);
      g.restore();
      for (let i=0;i<6;i++) frost(17+i*10,161-i*3,9+chance(8+i)*33,13);
    });
    // A single wagon ties this depot back to the ruby cableway.
    local(11590,248,()=>{
      for (const x of [-87,87]) {
        box(x-3,-140,6,102,3,"#9585a5",ink,3);
        box(x-8,-58,16,20,4,"#dc883a",ink,3);
      }
      box(-136,-38,272,76,8,"#55213c","#291e3d",4);
      box(-128,-31,256,60,5,shade(-31,29,"#993452","#71203d"),brass,2.5);
      drawGrabwellPlate(-88,0,2);
      word("GRABWELL",31,1,26,"#ffe696","#441d36");
      for (const x of [-119,119]) for (const y of [-19,19]) oval(x,y,3.4,3.4,brass,"#4a2936",1);
      snow(-131,-38,262);
      for (const x of [-117,87,116]) frost(x,38,x===87?26:15,12);
    });
    for (const x of [10703,10952,11438,11745]) {
      lantern(x,333);
      shine(x,333,77,"255,140,31",.88+.1*sin(tickCount*.07+x));
    }
    local(11585,488,()=>{
      for(let x=-118;x<=118;x+=40) box(x,-2,20,14,2,"#ae653e",ink,2);
      box(-134,-9,263,9,3,"#ffce8c",ink,3);
      local(-60,-78,()=>paintMineCart(0,0,0),1.32);
      shine(3,-61,45,"255,39,53",.47);
      glint(-8,-68,7,"#fff4bc",.55+.44*cos(tickCount*.085));
    });
    for (const x of [11355,11397]) box(x,166,8,324,2,"#a2a4c8","#1c2855",3);
    for (let i=0;i<7;i++) local(11359,169+i*46,()=>{
      const bars="M0 0H42L0 46H42L0 0";
      line(bars,ink,6);line(bars,"#a6acc7",2);
    });
    box(11348,160,58,10,4,"#c47c49",ink,3);
    oval(11376,151,8,8,"#ffbc37","#662d4c",3);
    shine(11376,149,32,"255,158,35",.7+.3*sin(tickCount*.14));
    const arm=1-ease(open*3);
    if (arm) box(11355-74*arm,299,74*arm,10,3,"#999ec3",ink,3);
  }

  function boardingPad() {
    const open=aperture();
    // The yellow boarding pad sits level with the snow.
    local(11240,500,()=>{
      box(-206,-7,608,26,5,"#bac4e8",ink,3);
      box(-200,0,596,12,2,"#3a354e");
      for(let i=-198;i<382;i+=30) path("M"+i+" 12l11 -12h16l-11 12Z","#ffb83d");
      line("M-199 -4H390","#fff5e0",3);
    });
    if (open>0) {
      shine(11240,494,136,"255,146,61",.7*open);
      for (let i=0;i<26;i++) {
        const d=frac((tickCount-player.boarded)/31+chance(i));
        const side=i%2?1:-1;
        oval(11240+side*(70+140*open+chance(i+2)*60),144+113*d*d,3*(1-d),3*(1-d),"#effbff");
      }
    }
  }

  function landscape(view) {
    g=ctx;
    g.save();g.lineJoin=g.lineCap="round";
    // Only the close-up crops the top of the landscape.
    const top=Math.max(0,view.y);
    g.translate(0,-top);
    panorama(view);
    g.translate(-view.x,top-view.y);
    if (view.x+view.w>10290) beacon(10354,220);
    if (view.x+view.w>10526) bay();
    g.drawImage(state().land,view.x,top,view.w,view.h,view.x,top,view.w,view.h);
    if (view.x+view.w>11034) boardingPad();
    air(view);
    if (view.x<6100 && view.x+view.w>4150) crossing();
    for (const [x,y] of [[245,148],[6706,178],[9257,458]]) {
      if (x>view.x-40 && x<view.x+view.w+40) shine(x,y,54,"255,169,71",.55+.09*sin(tickCount/14));
    }
    g.restore();
  }

  // Warning ice chips use the same shiver as icicleNow. Only the full
  // icicle can hit Momo. The chips fall away before it reaches the floor.
  function splinters(it,x,y) {
    if (!it.warning && !it.falling) return;
    g=ctx;g.save();
    if (it.warning) {
      for (let i=0;i<4;i++) {
        const t=frac(it.warning*1.5+i/4);
        local(x+sin(i*5+it.x*.02)*15*t,y+9+80*t*t,()=>{
          g.rotate(i+t*5);
          path("M-3 -2L1 -4L4 2L0 4Z","#ecffff","#42bff1",1);
        },1-t*.48);
      }
      g.globalAlpha=it.warning;
      oval(x,level.icicles.floor-1,13,3,"#ffb04c",ink,1);
    }
    shine(x,y+it.length-6,21,"255,147,85",it.falling?.95:it.warning);
    g.restore();
  }

  // Two versions of a frozen pond. The pink sky stays bright even
  // while the guard snores. In the memory the real aurora returns.
  function pond(s) {
    const memory=s.scene==="memory";
    g.save();
    g.globalAlpha*=memory?.81:.24;
    g.drawImage(s.falls,-497,-209,1290,430);
    if (memory) {
      g.translate(-340,-192);
      g.scale(.77,.77);
      aurora(-46,g.globalAlpha);
    }
    g.restore();
    for(const d of [-1,1]) {
      prop(0,302*d,64,174,d===1);
      prop(3,252*d,70,146);
    }
    path("M-370 41 Q-180 57 0 47 T370 41 V180 H-370Z","#ebffff");
    box(-360,59,720,170,0,shade(59,186,"#4e71bb","#69d3f0","#4754af"));
    for(let i=0;i<52;i++) {
      const x=sin(i*1.61)*310, y=65+i*2.1;
      local(x,y,()=>line("M-12 0 l44 -2","#f3ffff56",i%4+1));
    }
  }

  // In Momo's imagination even a shard as long as her leg bounces
  // harmlessly off her pillow pose.
  function pillowWish(s,t) {
    const drop=progress(t,91,129), bounce=progress(t,130,181);
    const squash=sin(PI*progress(t,125,145));
    const x=-53+218*bounce, y=-128+194*drop-139*sin(PI*bounce)+45*bounce;
    for(const d of [-1,1]) local(d*124,-183,()=>{
      path("M-40 0 H35 L22 61 L7 38 L-12 116 L-32 33Z",shade(0,107,"#406bc6","#a1eeff"),ink,3);
      line("M-2 25 L-13 84 M21 20 L22 45","#efffff",5);
    });
    oval(0,110,98,9,"#26388283");
    local(0,108,()=>{
      g.scale(1+.16*squash,1-.28*squash);
      if (t<83) face(s,1,0,0,176);
      else PictureCue.actor("hide",t<90?2:t<96?4:0,0,0,202);
    });
    local(x+sin(t*1.6)*4*(1-drop),y,()=>{
      g.rotate(-4*bounce);
      path("M-34 -89 L-23 -111 L30 -104 L32 -79 L0 0Z",shade(-103,0,"#4c69b5","#96ecff"),ink,3);
      path("M-24 -82 L-1 -89 L-2 -19Z","#e8fcff");
    });
    if (t>=131 && t<176) PictureCue.rays(-49,21,-2.25,sin(PI*(t-131)/45));
    if (t>167) PictureCue.heart(56,9,21*progress(t,167,182));
  }

  // After vaulting the Rookie in the bowl, surely she can just
  // leapfrog this one too. Even the landing doesn't disturb his nap.
  function wish(s,t) {
    const run=progress(t,64,179), leap=progress(t,94,154);
    const x=mix(-207,193,run), y=118-182*sin(PI*leap);
    const nap=s.sleepers[0].left[0];
    oval(1,89,74,11,"#20264c66");
    g.drawImage(nap,-109,-50+3*sin(t/8),218,153-3*sin(t/8));
    for(let i=0;i<3;i++) {
      const p=frac(t/81+i/3);
      local(-31-67*p,-37-p*56,()=>{
        g.globalAlpha*=sin(p*PI);
        word("z",0,0,21+14*p,"white",ink);
      });
    }
    oval(x,119,49,6,"#35214e69");
    if (t>=94 && t<155) {
      PictureCue.actor(leap<.5?"skiUp":"skiDown",Math.floor(t/4)%4,x,y,122);
    } else if (t>=65 && t<175) {
      PictureCue.actor("run",Math.floor(t/4)%6,x,y,125);
    } else face(s,t<94?1:5,x,y,129,t<94?1:-1);
    if (t>=174) PictureCue.rays(x+14,10,-.8,.87*progress(t,174,188));
  }

  // The same shiver, shower of chips and impact as the real tunnel.
  function rememberedIce(t) {
    path("M-50 -196 H171 V-143 L137 -125 L83 -134 L42 -119 L-9 -134 L-50 -137Z",
      shade(-183,-118,"#212066","#4567ad","#a4f8ff"),ink,2);
    for (let i=0;i<3;i++) {
      const age=t-114-i*5;
      const x=16+i*47, y=-140;
      if (age<18) local(x+3*sin(t*1.65+i),y+Math.max(0,age)**2*.57,()=>{
        path("M-22 0 H22 L0 74Z",shade(0,74,"#92bdf9","#ebfffe"),"#4569b5",2.5);
        path("M-18 4 L-3 57 L-4 5Z","white");
        const chip=frac((age+17)/14);
        oval(-12,72+74*chip,3,5,"#e9feff");
      });
      else local(x,108,()=>{
        const f=progress(age,18,34);
        g.globalAlpha*=1-f;
        for (let n=0;n<6;n++) local((n-2.5)*24*f,-30*(1+n%3)*sin(f*PI),()=>{
          g.rotate(f*6+n);
          path("M0 -12 L6 0 L-5 7Z","#ddfffd","#769bdf",1.5);
        });
      });
    }
  }

  // Her first skate. On the lower route she remembers the pause too.
  // Mom waited for the last shard to break before pushing off.
  function memory(s,t) {
    const tunnel=s.route==="tunnel";
    const push=progress(t,tunnel?144:99,184), alone=progress(t,156,240);
    const mx=-178+115*push, x=mx+95+144*alone;
    if (tunnel) rememberedIce(t);
    const joy=progress(t,189,211);
    const kid=s.art.foal[joy>.5?0:3];
    const peek=t>=163 && t<197;
    const y=111-13*sin(PI*joy)-10*sin(PI*progress(t,154,172));
    const lineEnd=x-32;
    for (const offset of [0,6]) {
      g.beginPath();
      g.moveTo(-194,103+offset);
      g.bezierCurveTo(-142,92+offset,-98,126+offset,lineEnd,109+offset);
      paint(null,offset?"#b98bff":"#47ffe0",7);
      paint(null,"#f6ffff",2);
    }
    const family=()=>{
      Meadow.revelations.foot(s.art.mum[0],mx,106,162,-1,.065*sin(t/11));
      Meadow.revelations.foot(kid,x,y,joy>.5?123:97,peek?-1:1,
        .14*sin(t*.27)*(1-push)+.07*sin(t*.11));
    };
    g.save();g.translate(0,158);g.scale(1,-.45);g.globalAlpha*=.29;family();g.restore();
    family();
    if (t>177) {
      const love=progress(t,177,198);
      PictureCue.heart(mx+121,-47-17*love,23*love);
    }
  }

  function face(s,pose,x,y,size,dir=1) {
    local(x,y,()=>{
      g.scale(dir,1);
      g.drawImage(s.art.faces,448*pose,0,448,448,-size/2,-size*MOMO.ground/MOMO.frame,size,size);
      Crown.frame(CROWN_POSES["ice/expressions"][pose],0,0,size,1,"winter");
    });
  }

  function puzzled() {
    const s=state();
    return s.puzzled!==null && tickCount-s.puzzled<65 && !player.hidden;
  }
  function reacting() {
    const s=state();
    return s.scene || (puzzled() && player.action==="stand") ||
      (s.startled!==null && tickCount-s.startled<18 && !player.hidden);
  }
  function reaction(view) {
    const s=state(),t=s.age, memory=s.scene==="memory";
    const x=middle()-view.x, y=feet()-view.y;
    const hop=memory ? sin(PI*progress(t,240,278)) : s.scene ? .43*sin(PI*progress(t,15,45)) : 0;
    const pose=memory ? (t<32?2:t<208?4:t<242?0:5) :
      s.scene ? (t<32?0:t<162?1:5) : puzzled()?3:2;
    g=ctx;
    face(s,pose,x,y-18*hop,player.h*MOMO.frame/MOMO.box,memory?-1:1);
    if (memory && hop>0) PictureCue.rays(x+23,y-47-18*hop,-.64,.64*hop);
    if (memory && t>250) PictureCue.heart(x-31,y-74-9*hop,10*sin(PI*(t-250)/68));
  }
  function revelation(view) {
    const s=state(), z=VIEW_W/view.w, x=(middle()-view.x)*z;
    g=ctx;g.save();g.lineJoin=g.lineCap="round";
    if (s.scene==="wish") {
      Meadow.revelations.thought(s,s.route==="tunnel"?pillowWish:wish,40,208,
        {kind:"wish",x:582,y:215,tail:x+48,size:.92,backdrop:pond});
    } else if (s.scene==="memory") {
      Meadow.revelations.thought(s,memory,74,248,{kind:"memory",x:504,y:209,tail:x-59,dir:-1,size:.9,backdrop:pond});
    } else if (puzzled()) {
      g.globalAlpha=1-progress(tickCount-s.puzzled,40,65);
      word("?",x+24,(feet()-view.y)*z-77+4*sin(tickCount/7),34,brass,ink);
    }
    g.restore();
  }

  function cues(view) {
    const s=state();
    if (player.boarded!==null) return;
    if (s.slide) {
      const t=tickCount-s.slide.start;
      // Leave a few embers visible after she vanishes.
      ctx.save();
      ctx.globalAlpha=.84*ease((t-shelf.gone)/37);
      ctx.fillStyle="#080920";
      ctx.fillRect(0,0,VIEW_W,VIEW_H);
      ctx.restore();
      return;
    }
    const reached=s.flagAt!==null && tickCount-s.flagAt<72;
    if (s.scene || puzzled()) revelation(view);
    else if (reached) {
      g=ctx;
      local(540,43,()=>{
        oval(0,0,26,26,"#122048ed","#98ffed",2);
        line("M-9 15 V-15","#fff5ba",3);
        path("M-8 -14 H14 L7 -6 L14 2 H-8Z",brass);
      });
    } else if (tickCount<100 && !s.flag) drawLabel(level.name);
  }

  return {load,begin,step,camera,headroom,landscape,splinters,cues,aperture,launch,secretExit,zoom,passenger,
    story,reacting,reaction,onCrossing};
})();
