// Ice World mechanics outside the two glacier paths. Heights below zero
// are real world positions. Only the short launch bay is stored in the map.
const IceRun=(()=>{
  const {sin,cos,PI,abs}=Math;
  const state=()=>shared.glacier;
  const x=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const at=(a,b)=>x()>=a && x()<b;
  const lerp=(a,b,u)=>a+(b-a)*u;
  const loop={x:12260,y:543,radius:181};
  // The pass runs west of the glacier atlas. Each column is shared by
  // the cached painting, the slope under Momo and the feet of the props.
  // Keep this tall descent out of the flat 675px-high collision bitmap.
  const start={x:-7600,y:-1160}, practice={lip:-6560,far:-6020,landing:-1065,bed:-820,reset:-7350};
  function run(ice,points) {
    const tops=[], icy=[], bottoms=[];
    for (let i=1;i<points.length;i++) {
      const [l,y]=points[i-1], [r,h]=points[i];
      for(let u=l;u<r;u++) {
        tops.push(Math.round(lerp(y,h,(u-l)/(r-l))));
        icy.push(u>=ice);
        bottoms.push(h+760);
      }
    }
    return {x:points[0][0],end:points.at(-1)[0],tops,icy,bottoms};
  }
  const runs=[
    run(-7220,[[-7820,-1148],[-7680,-1160],[-7220,-1160],[-6680,-970],[practice.lip,-1010]]),
    run(-5380,[[practice.far,practice.landing],[-5380,practice.landing],[-4800,-710],[-4550,-768],
      [-4140,-615],[-3950,-663],[-3590,-475],[-3460,-505]]),
    run(-2430,[[-2730,-380],[-2430,-380],[-1510,88],[-1150,40],[-730,118],[-515,70]])
  ];
  const bankAt=u=>runs.find(b=>u>=b.x && u<b.end);
  const water={cliff:-839, pass:-198, lake:646};
  function cell(u,v) {
    const b=bankAt(u);
    if (!b) {
      if (u<runs[0].x) return v>=water.cliff ? PIT : EMPTY;
      if (u<practice.far) return v>=practice.bed ? SOLID : EMPTY;
      return v >= (u<runs[2].x?water.pass:water.lake) ? PIT : EMPTY;
    }
    const j=u-b.x;
    if (v<b.tops[j]) return EMPTY;
    return b.icy[j] && v<b.tops[j]+20 ? ICE : SOLID;
  }

  // Find the two banks of each real pool once. The practice hollow has
  // a snow floor and the secret shaft has its own exit, so neither qualifies.
  function pools() {
    const gaps=[
      {left:level.glacier.west,right:runs[0].x,top:water.cliff,far:runs[0].tops[0]},
      {left:runs[1].end,right:runs[2].x,top:water.pass,near:runs[1].tops.at(-1),far:runs[2].tops[0]}
    ];
    for(let u=0;u<level.glacier.summit;) {
      if(cellAt(u,water.lake)!==PIT) {u++;continue;}
      const left=u || runs[2].end;
      while(u<level.glacier.summit && cellAt(u,water.lake)===PIT) u++;
      // The first bank overhangs the lake. Its snowy lip is reachable
      // before the base of the cliff.
      let right=u;
      while(right>Math.max(0,left) && surfaceAt(right-1)!==-1) right--;
      gaps.push({left,right,end:u,top:water.lake,near:left<0?runs[2].tops.at(-1):surfaceAt(left-1),
        far:right<level.glacier.summit?surfaceAt(right):null});
    }
    return gaps;
  }

  function fallSpeed() {
    const base=level.gravity, u=x(), y=feet();
    const gap=state().pools.find(p=>u>=p.left && u<p.right);
    if (!gap) return base;
    // Preserve the full jump arc while either bank is reachable, even
    // with a late turn. Include the step up allowed by walk() at the lip.
    const reach=(bank,dir)=>{
      if (bank==null) return 0;
      const ticks=Math.ceil((bank+20-y)/base);
      return ticks<0 ? 0 : player.w/2+ticks*Math.max(level.player.speed,dir*player.speed);
    };
    if (u-gap.left<reach(gap.near,-1) || gap.right-u<reach(gap.far,1)) return base;
    return Math.max(base,Math.min(28,player.downwardForce+3,gap.top-y));
  }

  function fell() {
    // In the deep ravine the lake is below the frame. End an unrecoverable
    // fall when Momo disappears, even if the water is still out of sight.
    if (player.downwardForce>level.gravity && player.y>=horizon(x())+level.viewHeight) return true;
    return footXs(player).some(u=>cellAt(u,feet())===PIT);
  }

  // Follow the mountain rather than every hop. Look farther down a pitch
  // so that the next lip is already on screen as the player accelerates.
  const trail=[[-8080,-1380],[-7370,-1380],[-6640,-1350],[-5560,-1320],[-4480,-1090],
    [-3610,-879],[-2660,-796],[-2290,-710],[-1470,-317],[-550,-260],[350,0]];
  function horizon(u) {
    for (let i=1;i<trail.length;i++) {
      const [l,y]=trail[i-1], [r,h]=trail[i];
      if(u<r) return lerp(y,h,clamp((u-l)/(r-l),0,1));
    }
    return 0;
  }
  // Long shelves at the turns give room to reverse direction. The
  // one-way tops are also the coordinates used to draw the ice.
  const shelves=[
    [13978,410,152],[13790,285,144],[13594,165,142],[13394,45,144],[13202,-80,160],
    [13396,-206,148],[13595,-326,140],[13788,-452,150],[13981,-575,158],
    [13797,-708,138],[13601,-832,150],[13408,-964,142],[13212,-1089,157],
    [13402,-1213,138],[13599,-1338,151],[13404,-1470,141],[13214,-1603,160],
    [13396,-1740,150],[13516,-1880,764]
  ];
  function floor(u,v) {
    return u>=13200 && u<14280 && v<=414 && shelves.some(([l,h,w])=>u>=l && u<l+w && v>=h && v<h+4);
  }
  function begin(retry) {
    const s=state();
    s.props=[[-6940,"powder"],[-5040,"powder"],[-4380,"powder"],[-3640,"powder"],
      [-1580,"rock"],[-694,"powder"],[1150,"rock"],[1990,"powder"],[2110,"powder"],
      [4145,"rock"],[4700,"powder"],[6420,"powder"],[6665,"powder"]]
      .map(([x,kind])=>{
        const b=bankAt(x);
        return {x,kind,y:b?b.tops[x-b.x]:surfaceAt(x),broken:false};
      });
    s.puffs=[];
    s.looped=false;
    s.event=null;
    s.boost=false;
    s.rested=x()>=13800;
    s.camY=x()>=14280?-level.glacier.rise:x()>13100?Math.min(0,feet()-440):0;
    s.shelfY=s.camY;
    if (!retry) event("arrival");
    else if (!savedSpot) place(start.x,start.y);
  }
  function place(u,v) {
    player.x=u-player.w/2;
    player.y=v-player.h;
  }
  function event(type) {
    const s=state();
    s.event=type;
    s.time=0;
    s.from=x();s.base=feet();
    s.momentum=player.speed;
    player.speed=player.downwardForce=player.jumpHeight=player.airTicks=0;
    player.hidden=player.skiing=false;
    player.squash=player.roll=0;
    player.facing=1;
    if (type==="arrival") place(start.x,start.y-250);
  }
  function spray(x,y,parts=false) {
    const s=state();
    s.puffs.push({x,y,parts,start:tickCount});
    for (let i=0;i<12;i++) addEffect("puff",x,y-12,(i-6)*.85,-1-(i%5),7+i%6);
    playEffect("art/fall/rustle.mp3");
  }
  function tick() {
    const s=state();
    if (!s.event) return false;
    const t=++s.time;
    s.pausedTicks++;
    jumpHeld=keys.up;
    if (s.event==="loop") {
      // A fast bottom, a moment of hang time at the crown, then
      // gravity gives her the speed back. The tangent turns with her.
      const a=2*PI*t/s.turn;
      s.angle=a+.25*sin(a);
      place(loop.x+loop.radius*sin(s.angle),loop.y-loop.radius*(1-cos(s.angle)));
      if (!(t%2)) addEffect("sparkle",x(),feet(),0,-.45,6,"#a4ffff");
      if (t>=s.turn) {
        s.looped=true;s.event=null;
        place(loop.x,loop.y);
        player.speed=Math.max(13.7,s.momentum);
        player.skiing=true;
      }
    } else if (s.event==="snowback") {
      // A soft landing, a puzzled beat and one long bounce back up the
      // bank. No loss, modal, repeated thought or checkpoint reload.
      const u=clamp((t-29)/68,0,1);
      const f=u*u*(3-2*u);
      place(lerp(s.from,practice.reset,f),lerp(s.base,start.y,f)-140*sin(PI*u));
      if (t===30) playEffect("art/cave/bounce.mp3");
      if (t===97) {
        s.event=null;
        s.props[0].broken=false;
        player.airTicks=0;
        s.puzzled=tickCount;
      }
    } else if (s.event==="bump") {
      const u=Math.min(1,t/26);
      place(s.from-41*u,s.base-50*sin(PI*u));
      if (t===1) playEffect("art/cave/bounce.mp3");
      if (t===87) finish("bumped");
    } else {
      const intro=s.event==="arrival", hit=intro?30:1;
      const landing=intro?start.x:s.from;
      const y=intro?start.y:530;
      if(t<hit) place(landing,y-250+250*(t/hit)**2);
      else {
        const age=t-hit;
        if (t===hit) spray(landing,y);
        const u=clamp((age-29)/30,0,1);
        const shake=age>=60 && age<93 ? 4*sin((age-60)*.85) : 0;
        place(landing+shake+(intro?0:40*(1-(1-clamp(age/20,0,1))**2)),y-40*sin(PI*u));
        if (age===62) spray(x(),y-32);
        if (age>=101) {
          s.event=null;
          player.speed=0;
          if (!intro) s.rested=true;
        }
      }
    }
    if (!s.event) animateMomo();
    tickEffects();
    return true;
  }

  // Only the long downhill lanes take a powered stride. Keep fine
  // control for the tunnel, waterfall, and the guard patrol.
  function lane() {
    return x()<7300 || IceWorld.onCrossing() || at(10760,13500) && feet()<585;
  }
  function push(under) {
    const s=state();
    s.boost=under===ICE && lane() && keys.right && !keys.left && !keys.down && player.speed>=0;
    return s.boost;
  }
  function limit() {
    if (x()>11500) return 14.4;
    return x()>10500 ? level.slide.max : level.slide.sprint;
  }
  function sprinting() {
    return state().boost && player.speed>6.8;
  }
  function blast() {
    return IceWorld.onCrossing() && sprinting();
  }
  function step() {
    const s=state();
    while(s.puffs.length && tickCount-s.puffs[0].start>54) s.puffs.shift();
    if (x()<7300) {
      for(const p of s.props) {
        if (p.broken || abs(x()-p.x)>51 || feet()<p.y-66 || feet()>p.y+55) continue;
        if (p.kind==="rock") {
          if (sprinting() || player.speed>7.8) {
            event("bump");
            return true;
          }
          // A slow encounter gives her a chance to stop and jump.
          player.x=p.x+(x()<p.x?-51:51)-player.w/2;
          player.speed=0;
        } else {
          p.broken=true;
          spray(p.x,p.y,true);
          // The skis keep their speed while clearing a rock. The next
          // sculpture can meet her a few pixels before her hooves land.
          const carrying=player.skiing && player.speed>6.8 && keys.right && !keys.down;
          if (!sprinting() && !carrying) {
            if (p===s.props[0] && !s.powderDone) {
              event("snowback");
              return true;
            }
            player.speed*=.16;
            player.squash=1;
            s.puzzled=tickCount;
          }
        }
      }
    }
    if (at(practice.lip-20,practice.far+20) && feet()>=practice.bed-12) {
      spray(x(),practice.bed);
      event("snowback");
      return true;
    }
    if (at(loop.x,loop.x+18) && !s.looped && player.speed>=8 && feet()===loop.y) {
      event("loop");
      s.turn=Math.round(2*PI*loop.radius/s.momentum);
      s.angle=0;
      playEffect("art/fall/gale.mp3");
      return true;
    }
    if (at(13500,14150) && !s.rested && feet()===530 && !player.downwardForce) {
      event("drift");
      return true;
    }
    if (x()>13100) climb();
    return false;
  }

  function climb() {
    const s=state(), y=feet();
    if (!player.downwardForce && y<=410) {
      s.shelfY=clamp(y-440,-level.glacier.rise,0);
      // Rest on the two wide shelves, even though they share the same
      // horizontal range as the shelves far below them.
      for (const i of [8,12,16]) {
        const [u,h,w]=shelves[i];
        if (abs(y-h)<=level.standOffset && x()>u-18 && x()<u+w+18 && (!savedSpot || savedSpot.spot[2]>h)) {
          savedSpot={level:"ice",spot:[13800,u+w/2-20,h-40]};
        }
      }
    }
    if (x()>=14280) s.shelfY=-level.glacier.rise;
    if (y>s.camY+615) s.shelfY=Math.min(0,y-510);
    s.camY=lerp(s.camY,s.shelfY,.103);
    if (abs(s.shelfY-s.camY)<.25) s.camY=s.shelfY;
  }

  // The boots under the snow are real. A hidden Momo makes the
  // scout vault over her on his way to the last movement he saw.
  function scout(e) {
    if (e.gone) return;
    const dx=e.x+20-x();
    if (e.disguised) {
      if (dx>265 || dx<0) return;
      e.disguised=false;
      e.wokeAt=tickCount;
      spray(e.x+20,525,true);
    }
    const t=tickCount-e.wokeAt;
    e.facing=-1;
    e.pose=t<19?2:4+Math.floor(t/5)%2;
    if(t<19) return;
    if (player.hidden && dx>70 && dx<115 && !e.hop) e.hop=tickCount;
    if (e.hop) e.y=485-119*sin(PI*clamp((tickCount-e.hop)/37,0,1));
    e.speed=-5.6;
    e.x+=e.speed;
    if (e.x<5550) {e.gone=true;spray(e.x,525);}
  }
  function patrol(e) {
    const warden=e.kind===ENEMIES.caveWarden;
    const summit=e.homeX<level.glacier.summit;
    const dx=x()-(e.x+e.w/2);
    const inside=summit ? at(13000,14340) && feet()<=-1630 :
      x()>=14432 && feet()<-1310;
    const lo=summit?13518:14404, hi=summit?14260:15680;
    if (!inside) {
      e.speed=0;e.pose=0;e.facing=-1;e.call=null;
      e.plodding=false;e.seenTicks=0;
      return;
    }
    if (warden) {
      e.seenTicks++;
      e.call={x:player.x,since:e.call?.since??tickCount,until:tickCount+30};
      e.plodding=e.seenTicks>=(summit?66:144);
      if (e.plodding && abs(dx)<84 && feet()<e.y-48 && !e.lunge)
        e.lunge={dir:e.facing,until:tickCount+32};
      if (tickCount>=e.lunge?.until) e.lunge=null;
      e.facing=e.lunge?.dir||Math.sign(dx)||e.facing;
      e.speed=e.lunge?3.45*e.lunge.dir:e.plodding?clamp(dx,-3.45,3.45):0;
      // While she is still on the switchbacks he can run to meet her,
      // but can't camp on the only landing if she pauses to look up.
      if (summit && feet()>-1880 && x()<13516 && e.x<13800)
        e.speed=clamp(13800-e.x,0,3.45);
      e.pose=e.plodding?3+Math.floor(tickCount/8)%2:1+Math.floor(tickCount/9)%2;
    } else {
      const leader=grabwellRally(e);
      e.searching=player.hidden;
      // Committing to the lunge sends a Rookie past a well-timed
      // jump. He has to plant his boots before he can turn around.
      if (abs(dx)<75 && feet()<e.y-44 && !player.hidden && !e.lunge)
        e.lunge={dir:e.facing,until:tickCount+30};
      if (player.hidden || tickCount>=e.lunge?.until) e.lunge=null;
      const to=player.hidden?e.homeX-e.x:e.lunge?e.lunge.dir*100:dx;
      e.facing=Math.sign(to)||e.facing;
      const pace=feet()<-1740?1:3.35;
      e.speed=player.hidden?clamp(to,-1.9,1.9):clamp(to,-pace,pace);
      if (player.hidden && abs(to)<8) e.speed=0;
      e.phase=player.hidden?"patrol":"dash";
      e.pose=player.hidden?6+Math.floor(tickCount/18)%2:4+Math.floor(tickCount/5)%2;
      if (!leader) e.speed=0;
    }
    e.x=clamp(e.x+e.speed,lo,hi);
  }

  // Only the three launch guards need this narrow check. Reuse the
  // animated poses on a tiny canvas at world scale. Crown decorations,
  // outline antialiasing and clear space around the net cannot catch her.
  let mask;
  function launchContact(e) {
    if(!mask) {
      const tile=document.createElement("canvas");
      tile.width=tile.height=84;
      mask=tile.getContext("2d",{willReadFrequently:true});
    }
    const view={x:Math.round(x())-42,y:Math.round(feet())-61,w:84,h:84};
    mask.clearRect(0,0,84,84);
    drawBody(e,view,mask);
    const m=player, scale=m.h/MOMO.box, size=MOMO.frame*scale;
    const row=MOMO.rows[m.action] ?? MOMO.winterRows[m.action];
    mask.save();
    poseMomo(mask,m,view);
    mask.globalCompositeOperation="destination-in";
    mask.drawImage(momoSheet,m.col*MOMO.frame,row*MOMO.frame,MOMO.frame,MOMO.frame,
      -size/2,-MOMO.ground*scale,size,size);
    mask.restore();
    const pixels=mask.getImageData(0,0,84,84).data;
    let overlap=0;
    for(let i=3;i<pixels.length;i+=4) if(pixels[i]>150 && ++overlap>=6) return true;
    return false;
  }

  // Use the visible coat, cap, boots and net. A pillow hides her from
  // sight but cannot make her intangible. Ignore the transparent padding.
  function contact(e) {
    if (e.gone || e.disguised || player.boarded!==null) return false;
    const dx=(x()-e.x-e.w/2)*e.facing;
    const dy=feet()-e.y-e.h;
    const warden=e.kind===ENEMIES.caveWarden;
    const h=warden?92:e.asleep?61:80;
    const flat=player.action==="hide";
    const reach=flat?30:26;
    if (dy < -h || dy > (flat?22:47)) return false;
    const close=abs(dx)<reach+(e.asleep?29:23) ||
      (!e.asleep && dx>0 && dx<reach+(warden?44:50) && dy>=-(warden?75:49) && dy<22);
    return close && (!state().crew.includes(e) || launchContact(e));
  }

  return {begin,step,tick,floor,shelves,scout,patrol,contact,loop,push,limit,sprinting,blast,
    start,practice,runs,cell,horizon,water,pools,fallSpeed,fell};
})();
