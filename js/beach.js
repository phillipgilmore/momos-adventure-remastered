// Beach. World coordinates are shared by the scenery, hazard tells and collisions.
const Beach = (() => {
  async function load() {
    const files = ["lagoon.webp", "keep.webp", "shore.webp", "wildlife.webp", "turtles.webp", "turret.svg"];
    const images = await Promise.all(files.map(file => loadImage("art/beach/" + file)));
    return Object.fromEntries(files.map((file, i) => [file.split(".")[0], images[i]]));
  }

  // Crops include tips of flippers, leaves, wings and claws. Draw at a bottom-center anchor.
  const props = {
    palm: [63, 0, 525, 631], red: [652, 5, 580, 610],
    aqua: [38, 633, 558, 616], flowers: [605, 708, 643, 523]
  };
  const animals = {
    up: [15, 0, 403, 397], down: [443, 127, 382, 297], dive: [851, 122, 393, 279],
    crab: [0, 506, 419, 280], claws: [421, 460, 427, 330], ball: [869, 457, 355, 340],
    urchin: [0, 845, 413, 405], star: [415, 833, 411, 399], shell: [831, 844, 423, 385]
  };
  const turtles = [[70,150,530,369], [730,213,434,305], [33,696,573,390], [676,700,560,445]];
  const sin = Math.sin, pi = Math.PI;
  const fraction = v => clamp(v, 0, 1);
  const ease = n => { const t = fraction(n); return t*t*(3-2*t); };
  const center = () => player.x + player.w/2;
  const feet = () => player.y + player.h;

  function stamp(sheet, crop, x, foot, w, h, mirror = false, turn = 0) {
    ctx.save();
    ctx.translate(x, foot-h/2);
    ctx.scale(mirror ? -1 : 1, 1);
    ctx.rotate(turn);
    ctx.drawImage(shared.beach.art[sheet], ...crop, -w/2, -h/2, w, h);
    ctx.restore();
  }

  function critter(name, ...args) { stamp("wildlife", animals[name], ...args); }
  function prop(name, ...args) { stamp("shore", props[name], ...args); }
  function oval(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,pi*2);
    ctx.fill();
  }
  function line(x,y,u,v,color,width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
  }
  function grad(y, h, ...colors) {
    const g = ctx.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function begin(art, retry) {
    shared.beach = { art, retry, age: 0, arc: null, shade: 0, dive: 0, seen: false,
      cue: "", until: 0, taught: false };
    shared.heat = 0;
    shared.beachFloating = false;
  }

  function hint(action, frames, low = false) {
    const b = shared.beach;
    b.cue = action;
    b.lowHint = low;
    b.until = tickCount+frames;
  }

  function sheltered() {
    return level.shelters.some(([x,y,w]) => Math.abs(center()-x)<w*.48 &&
      feet()>y-82 && feet()<=y+18);
  }

  function heat() {
    const h = level.heat;
    const shade = shared.beachFloating || sheltered() || shared.beach.shade > 0.64;
    const hot = onGround(player) && !shade && player.x < level.cliff.start;
    const scale = player.x < level.beachPhases.castle ? 1 : 0.56;
    shared.heat = clamp(shared.heat + (hot ? scale*h.burn : shade ? -h.coolShade : -h.coolAir),0,h.max);
    if (shared.heat >= h.max) {
      if(Starbound.catchFoal(shared.beach)) shared.heat=0;
      else finish(h.lose);
    }
    else if (shared.heat > 0.62*h.max && tickCount%6 === 0) {
      addEffect("puff", center()+sin(tickCount)*15, player.y-2, 0.1,-1.3,4,"#fff3cd");
    }
  }

  function tide() {
    const {period,high,rise} = level.tide;
    const t = tickCount % period;
    return ease(Math.min(t/rise, 1+(high-t)/rise));
  }

  function waterline(pool) {
    return pool[2]-7 - (pool[2]-pool[3]+3)*tide();
  }

  function floatOnTide() {
    const b = shared.beach;
    const pool = level.tide.pools.find(p => center() > p[0]+12 && center() < p[1]-12);
    const afloat = pool && tide() >= 0.6 && feet() >= waterline(pool)-5 && player.downwardForce >= 0;
    if (afloat) {
      if (!shared.beachFloating) splash(center(),waterline(pool),6);
      b.dive = toward(b.dive, keys.down ? 1 : 0, 0.15);
      // A short paddle or a jump gets her back onto either lip as the water recedes.
      const room = Math.min(center()-pool[0],pool[1]-center());
      const depth = (9+29*b.dive+sin(tickCount*0.1)*2) * ease((room-22)/45);
      player.y = Math.min(waterline(pool)+depth, pool[2]-10, pool[3]+Math.max(0,room-26))-player.h;
      player.downwardForce = 0;
      player.jumpHeight = 0;
      if (b.dive > 0.35 && tickCount%6 === 0) {
        addEffect("bubble",center()+16,player.y+12,0,-0.9,2,"#cfffff");
      }
    } else b.dive = 0;
    shared.beachFloating = !!afloat;
  }

  function splash(x,y,count) {
    for (let i=0;i<count;i++) {
      addEffect("puff",x,y,(i%2 ? 1 : -1)*(1+i*0.24),-1-i%4,4+i%3,"#dcffff");
    }
  }

  function step() {
    const b = shared.beach;
    const x = center();
    b.age++;
    b.shade = ease((sin((tickCount-312)*0.011)-0.66)*3);
    floatOnTide();
    if (!b.taught && x > 404 && x < 685) {
      b.taught = true;
      hint("hide",165);
    }
    if (player.hidden && x < 685) b.until = tickCount;
    if (b.taught && x > 680 && x < 720) b.until = tickCount;
    if (!b.castle && x >= level.beachPhases.castle && x < 1770) {
      b.castle = true;
      hint("bridge",136);
    }
    const [firstPool, secondPool] = level.tide.pools;
    if (!b.reef && x >= level.beachPhases.tide && x < firstPool[0]+230) {
      b.reef = true;
      hint("tide",180);
    }
    if (!b.dip && x >= firstPool[1]-40 && x < secondPool[0]+270) {
      b.dip = true;
      hint("hide",170);
    }
    if (x >= level.cliff.edge-200 && onGround(player) && !b.seen) {
      b.seen = true;
      b.arc = 0;
      player.speed = 0;
      player.facing = 1;
      player.hidden = false;
      shared.heat = 0;
      b.until = 0;
    }
    if (x > level.cliff.edge && !b.wet && feet() >= level.cliff.water-8) {
      splash(x,level.cliff.water,12);
      b.wet = true;
    }
  }

  // The hatchling makes the first leap. Hold the camera until the two noses touch.
  function reunion() {
    const b = shared.beach;
    if (b.arc == null) return false;
    b.arc++;
    animateMomo();
    tickEffects();
    if (b.arc === 55) splash(level.cliff.edge+116,level.cliff.water,10);
    if (b.arc >= 152) {
      b.arc = null;
      b.depart = tickCount;
      hint("leap",165);
      jumpHeld = false;
    }
    return true;
  }

  function camera(view) {
    const b = shared.beach;
    // Lift the frame before the ramparts. Even the highest crab bounce
    // needs headroom, while the tide pools need the bottom of the map.
    const ramparts=ease((center()-2090)/535)*(1-ease((center()-3810)/470));
    view.y=(VIEW_H-view.h)*(1-ramparts);
    if (!b.seen) return;
    const pan = b.arc != null ? ease(b.arc/62) : 1-ease((tickCount-b.depart)/65);
    view.x+=(collision.width-view.w-view.x)*pan;
  }

  function bridgeCycle() {
    const d = level.drawbridge;
    return tickCount % (d.down+d.raised+d.swing*2);
  }
  function bridgeDown() { return bridgeCycle() < level.drawbridge.down; }

  function tell(x,y) {
    const r = 12+sin(tickCount*0.37)*2;
    oval(x,y,r,r,"#fff1bd");
    oval(x,y,r-2,r-2,"#b5322b");
    line(x,y-6,x,y+1,"#fffaf2",3);
    oval(x,y+5,1.8,1.8,"#fffaf2");
  }

  function patrol(e, speed) {
    if (e.x <= e.min) e.facing = 1;
    if (e.x >= e.max) e.facing = -1;
    e.x = clamp(e.x+e.facing*speed,e.min,e.max);
  }
  function bounds(e, spot) {
    e.min = spot[3];
    e.max = spot[4]-e.w;
  }
  function lost() {
    return anyScripted() || player.hidden || shared.beach.dive > 0.35;
  }

  // Pick a point while circling, then commit. Moving out of that shadow is always a dodge.
  function fly(e) {
    if (!near(e,1.4)) return;
    const b = shared.beach;
    if (e.swoop) {
      const s = e.swoop;
      const t = ++s.age;
      const drop = ease((t-32)/34);
      const climb = ease((t-72)/48);
      e.x = s.x+(s.target-s.x)*drop + e.facing*55*climb;
      e.y = s.y+(s.low-s.y)*drop*(1-climb) - sin(t*0.098)*7;
      if (t >= 120) { e.swoop = null; e.rest = 100; }
    } else {
      patrol(e,1.48);
      e.y = e.base+sin(tickCount*0.037+e.homeX)*19;
      if (e.rest > 0) e.rest--;
      const dx = center()-(e.x+e.w/2);
      const teach = e.homeX === 770 && !b.retry && tickCount === 121;
      const overWater = e.min >= level.beachPhases.tide;
      const hunt = !lost() && !sheltered() && b.shade < .7 && !e.rest &&
        (overWater ? shared.beachFloating : onGround(player)) && Math.abs(dx)<260 &&
        center() > e.min && center() < e.max+e.w && player.y > e.y+50;
      if (teach || hunt) {
        const target = teach ? 604 : clamp(center()+player.speed*(overWater ? 62 : 43),e.min+24,e.max);
        const ground = overWater ? 560 : surfaceAt(Math.round(target));
        e.facing = target > e.x+e.w/2 ? 1 : -1;
        e.swoop = {x:e.x, y:e.y, target:target-e.w/2, low:ground-e.h-12, age:0};
      }
    }
    if (!lost() && touching(e,player)) finish("pecked");
  }

  function gull(e,v) {
    const x=e.x+e.w/2-v.x, y=e.y-v.y+e.h;
    const s=e.swoop;
    if (s && s.age < 62) {
      const tx=s.target+e.w/2-v.x;
      const ty=s.low+e.h+12-v.y;
      oval(tx,ty,41-s.age*.3,6,"#5d355e82");
      if (s.age < 37) tell(x,y-67);
    }
    const diving = s && s.age > 32 && s.age < 71;
    const up = tickCount%32 < 19;
    const pose = diving ? "dive" : up ? "up" : "down";
    critter(pose,x, y+(diving ? 3 : up ? 0 : 12),72,diving ? 48 : up ? 65 : 54,e.facing<0);
  }

  function scuttle(e) {
    if (!near(e,1.3)) return;
    const dx = center()-(e.x+e.w/2);
    if (lost()) e.windup = e.dash = 0;
    if (e.windup) {
      if (!--e.windup) e.dash=34;
    } else if (e.dash) {
      patrol(e,2.65);
      if (!--e.dash) e.rest=68;
    } else {
      patrol(e,lost() ? .75 : 1.05);
      if (e.rest) e.rest--;
      if (!e.rest && !lost() && Math.abs(dx)<175 && Math.abs(feet()-e.y-e.h)<37) {
        e.facing=dx<0 ? -1 : 1;
        e.windup=25;
      }
    }
    // Keep both feet above the sand.
    e.y = Math.min(surfaceAt(Math.round(e.x+5)), surfaceAt(Math.round(e.x+e.w-5)))-e.h;
    if (!lost() && touching(e,player)) finish("caught");
  }
  function crab(e,v) {
    const x=e.x+e.w*.5-v.x, y=e.y+e.h-v.y;
    oval(x,y,32,5,"#592a4870");
    const arms=e.windup || e.dash;
    critter(arms ? "claws" : "crab", x, y+2, 71, (arms ? 55 : 47)+sin(tickCount*.58)*2,e.facing<0,
      sin(tickCount*.45)*(e.windup ? .09 : .035));
    if (e.windup) tell(x,y-73);
  }

  // Only the little tower is visible until Momo steps onto its rampart.
  // Leave an unpatrolled landing at the left edge, including on a retry.
  function setupTower(e, spot) {
    e.floor = e.y;
    e.y -= e.h;
    e.wake = spot[3];
    e.min = e.wake + 94;
    e.max = spot[4] - e.w - 24;
    e.leaps = spot[5] === "leap";
    e.facing = -1;
    e.phase = "sleep";
    e.age = 0;
  }

  function bounce(e) {
    player.y = e.y - player.h;
    // Limit the rebound so Momo stays on screen even on a high catch.
    landLeap(Math.min(117, e.y - 76),21);
    player.squash = -1;
    shared.heat = 0;
    shared.beach.until = tickCount;
    e.phase = "tucked";
    e.age = 0;
    for (let i=-5; i<=5; i++) {
      addEffect("sparkle", e.x+e.w/2+i*5, e.y, i*.62, -1.3-Math.abs(i%3), 6, TRAIL[Math.abs(i)]);
    }
    if (level.jumpSound) playEffect(level.jumpSound);
  }

  function guardTower(e) {
    if (!near(e,1.2)) return;
    if (e.phase === "sleep") {
      if (center() < e.wake || center() > e.max+e.w) return;
      hint(e.leaps ? "run" : "leap", 112, true);
      for (let i=-3; i<=3; i++) addEffect("grit", e.x+e.w/2+i*9, e.floor, i*.64, -2-i%2, 4, "#ffcc6a");
      e.phase = "warn";
    }
    const oldTop = e.y;
    e.age++;
    if (e.phase === "tucked") {
      e.y = Math.min(e.floor-e.h, e.y+e.age*.55);
      return;
    }
    if (e.phase === "warn") {
      if (e.age >= (e.leaps ? 32 : 40)) {
        e.phase = "cross";
        e.age = 0;
        e.from = e.x;
      }
    } else if (e.phase === "cross") {
      const target = e.facing < 0 ? e.min : e.max;
      const t = fraction(e.age / (e.leaps ? 68 : 56));
      e.x = e.from + (target-e.from)*t;
      if (e.leaps) e.y = e.floor-e.h - 108*4*t*(1-t);
      if (t === 1) {
        e.phase = "rest";
        e.age = 0;
        e.facing *= -1;
        for (let i=-2; i<=2; i++) addEffect("puff", e.x+e.w/2, e.floor, i*1.8, -1, 5);
      }
    } else if (e.age >= 38) {
      e.phase = "warn";
      e.age = 0;
    }

    // Test the crossing of the moving roof before the claws. A descending
    // hoof gets a little grace at the rim, even if the crab is springing up.
    if (Math.abs(center()-e.x-e.w/2) > (e.w+player.w)/2) return;
    if (player.downwardForce >= 0 && feet() >= e.y && feet()-player.downwardForce <= oldTop+9) {
      bounce(e);
    } else if (feet() > e.y+12 && player.y < e.y+e.h-5) {
      finish("pinched");
    }
  }

  function towerCrab(e,v) {
    const x = e.x+e.w/2-v.x;
    if (x < -90 || x > v.w+90) return;
    const floor = e.floor-v.y;
    // Pop out once, then crouch before each leap. Tuck back in on a bounce.
    let up = 1;
    if (e.phase === "sleep") up = 0;
    else if (e.phase === "tucked") up = 1-ease(e.age/12);
    else if (e.phase === "warn") {
      if (e.from == null) up = ease(e.age/14);
      if (e.leaps) up -= .22*ease((e.age-21)/10);
    }
    const warn = e.phase === "warn";
    const moving = e.phase === "cross";
    const stride = moving && !e.leaps ? sin(e.age*.67) : 0;
    const y = e.y+e.h-v.y;
    const top = y-43-(e.h-43)*up+stride*2;
    oval(x,floor+1,39-(floor-y)*.16,5,"#60304566");
    ctx.save();
    ctx.beginPath(); ctx.rect(x-90,-40,180,floor+42); ctx.clip();
    ctx.translate(x,top);
    ctx.rotate(warn ? sin(e.age*.65)*.065 : stride*.05);
    // Pennants trail the runner. A successful bounce unfurls a gold one.
    const won = e.phase === "tucked";
    const pole = won ? 18+ease(e.age/20)*29 : 18;
    const wave = sin(tickCount*.17)*3;
    ctx.save();
    ctx.scale(-e.facing,1);
    line(19,5,19,-pole,"#67323b",4);
    line(18,4,18,-pole,"#ffc454",1.5);
    ctx.translate(19,-pole);
    ctx.beginPath();
    ctx.moveTo(0,0); ctx.bezierCurveTo(12,-7,17,5,31,wave);
    ctx.lineTo(24,7+wave); ctx.lineTo(31,14+wave);
    ctx.bezierCurveTo(18,18,14,8,0,14); ctx.closePath();
    ctx.fillStyle = won ? "#ffcd24" : e.leaps ? "#9944df" : "#ef3652";
    ctx.strokeStyle = "#642947"; ctx.lineWidth = 2;
    ctx.stroke(); ctx.fill();
    oval(0,-2,3,3,"#ffde58");
    glint(11,6,5,"white",1);
    ctx.restore();
    ctx.drawImage(shared.beach.art.turret,-33,0,66,46);
    ctx.restore();
    if (up > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x-48,top+31,96,y-top-29); ctx.clip();
      const raised = warn || (moving && e.leaps);
      critter(raised ? "claws" : "crab",x,y+2+(1-up)*45,82,raised ? 59 : 52,e.facing<0,stride*.08);
      ctx.restore();
    }
    if (warn) tell(x,top-21);
  }

  const creatures = {
    beachCrab: { w:55,h:43, setup:bounds, tick:scuttle, paint:crab },
    seagull: {
      w:48, h:31,
      setup(e,spot) { bounds(e,spot); e.base=e.y; e.rest=0; },
      tick:fly, paint:gull
    },
    towerCrab: { w:66, h:84, setup:setupTower, tick:guardTower, paint:towerCrab },
    sandDrop: {
      w:36,h:36,
      setup(e,spot) { e.floor=e.y; e.offset=spot[3]; },
      tick(e) {
        e.time=(tickCount+e.offset)%145;
        const t = e.time-52;
        e.y=e.floor-212+Math.min(28,Math.max(0,t))**2*.24;
        e.falling = t>=0 && e.y+e.h<e.floor;
        if (e.falling && touching(e,player)) finish("sanded");
        if (t===28 && near(e,1)) {
          for (let i=-3;i<=3;i++) addEffect("grit",e.x+18,e.floor,i,-2-Math.abs(i),5,"#ffcc6a");
        }
      }, paint:bucket
    },
    urchin: {
      w:46,h:42,
      tick(e) {
        if (tide()<.6 && touching(e,player)) finish("stung");
      },
      paint(e,v) {
        const safe = tide()>=.6;
        const h=(safe ? 28 : 49)+sin(tickCount*.08+e.x)*2;
        critter("urchin",e.x+23-v.x,e.y+43-v.y,h+4,h,false,sin(e.x+tickCount*.04)*.09);
      }
    }
  };

  // Lashings, brass pins, sunlit board edges and tide-worn posts.
  function post(x,y,h,w=14) {
    ctx.fillStyle="#6b3741";
    ctx.fillRect(x-w/2,y-h,w,h);
    ctx.fillStyle="#b55d34";
    ctx.fillRect(x-w/2+1,y-h,w*.64,h);
    line(x-w/2+2,y-h,x-w/2+2,y-2,"#eb9042",2);
    oval(x,y-h,w/2,3,"#ffcb7b");
    for (let i=0;i<3;i++) line(x-w/2-2,y-h+8+i*4,x+w/2+1,y-h+6+i*4,"#ffc662",3);
  }
  function bucket(e,v) {
    const x=e.x+18-v.x, y=e.floor-v.y;
    if (x < -90 || x>v.w+90) return;
    const release = e.time>=18 && e.time<52;
    post(x+62,y,242,13);
    line(x+62,y-171,x+13,y-236,"#783c32",8);
    line(x+86,y-236,x-18,y-236,"#6a3944",14);
    line(x+86,y-240,x-18,y-240,"#f8b664",5);
    line(x,y-236,x,y-215,"#713b35",4);
    oval(x,y-236,9,9,"#794034");
    oval(x,y-236,5,5,"#ffd163");
    ctx.save();
    ctx.translate(x,y-213);
    ctx.rotate(release ? sin(tickCount*.55)*.13 : .05);
    ctx.fillStyle = grad(-10,34,"#ffb047","#f44a26","#ab2435");
    ctx.beginPath(); ctx.moveTo(-17,-11); ctx.lineTo(17,-11);
    ctx.lineTo(23,20); ctx.lineTo(-23,20); ctx.fill();
    line(-19,0,19,0,"#fff3bc",5);
    line(-24,18,24,18,"#9b2832",7);
    line(-24,16,24,16,"#ffa63c",3);
    oval(0,-11,17,4,"#ffce63");
    ctx.restore();
    if (release) {
      oval(x,y,24,5,"#b43924a8");
      for (let i=0;i<6;i++) {
        oval(x+sin(i*43)*14,y-185+(tickCount*5+i*31)%168,2,3,i%2 ? "#fff3bc" : "#ad5b31");
      }
    }
    if (e.falling) critter("ball",x,e.y+36-v.y,39,38,false,e.y/27);
  }

  function bridge() {
    const d=level.drawbridge;
    const at=bridgeCycle();
    const raised=ease(Math.min(at-d.down,d.down+2*d.swing+d.raised-at)/d.swing);
    const warn=at>d.down-44 && at<d.down;
    const span=(d.x1-d.x0)/2;
    for (const dir of [1,-1]) {
      ctx.save();
      ctx.translate(dir===1 ? d.x0 : d.x1,d.y);
      ctx.scale(dir,1);
      post(-9,4,119);
      const angle=-raised*1.19;
      line(-8,-92,Math.cos(angle)*span,Math.sin(angle)*span,"#543b47",4);
      line(-8,-94,Math.cos(angle)*span,Math.sin(angle)*span-2,"#f3ba66",2);
      const light=warn ? (tickCount%14<7 ? "#ff4c18" : "#ffda4b") : raised ? "#eb4a32" : "#70f4b2";
      oval(-9,-122,12,12,"#763c30");
      oval(-9,-122,8,8,light);
      if (warn) oval(-9,-122,19,19,"#ffb53655");
      ctx.rotate(angle);
      ctx.fillStyle="#603344"; ctx.fillRect(0,0,span,21);
      for (let n=0;n<10;n++) {
        const x=n*span/10;
        ctx.fillStyle=grad(0,17,"#ffd586","#bb5b32","#854438");
        ctx.fillRect(x,0,span/10-1,17);
        oval(x+7,9,2,2,"#5e3430");
      }
      line(0,0,span,0,"#fff2b4",3);
      ctx.restore();
    }
  }

  function ocean(view) {
    const off = (2172-view.w)*view.x/(collision.width-view.w);
    ctx.drawImage(shared.beach.art.lagoon,off,0,view.w,724,0,0,view.w,675);
    // Foam bands breathe against the beach. Air farther from the camera moves slowly.
    for (let i=0; i<84; i++) {
      const x=(i*113.7-off*.95+tickCount*.08+2300)%1140-30;
      const y=385+(i*47)%145;
      const a=0.5+0.5*sin(i*8+tickCount*.052);
      oval(x,y,2+a*11,.6+a*.6,"rgba(232,255,248,"+a*.86+")");
      if (a>.8 && i%4===1) {
        glint(x,y,3+(a-.8)*20,"#ffffff",(a-.8)*4);
        ctx.globalAlpha=1;
      }
    }
    for(let j=0;j<3;j++) {
      const baseline=444+j*44+sin(tickCount*.025+j)*7;
      const wave=x=>baseline+4*sin(x/53+off*.042+tickCount*.024+j)+2*sin(x/28+j+off*.05);
      ctx.beginPath(); ctx.moveTo(0,wave(0));
      for(let x=0;x<=view.w;x+=8) ctx.lineTo(x,wave(x));
      ctx.lineTo(view.w,baseline+27); ctx.lineTo(0,baseline+27); ctx.closePath();
      ctx.fillStyle=grad(baseline-4,30,"#f3ffffaa","#9dffed55","#44dacd00");
      ctx.fill();
      for(let i=0;i<35;i++) {
        const x=(i*73+off*.61+j*40)%1110-16;
        oval(x,wave(x),12+sin(i+tickCount*.04)*8,1.6,"#efffffd6");
      }
    }
    // Sunlight softens as a bank of cloud passes overhead.
    const b=shared.beach;
    if (b.shade>0) {
      ctx.fillStyle="rgba(67,94,158,"+b.shade*.19+")";
      ctx.fillRect(0,0,view.w,VIEW_H);
    }
    for(let i=0;i<4;i++) {
      const x=840-off*.60+sin(tickCount*.006)*140+i*46;
      const y=180+sin(i*21)*22+sin(tickCount*.023+i)*6;
      const wing=sin(tickCount*.076+i)*4;
      ctx.strokeStyle="#5c729caa"; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.moveTo(x-10,y+wing);
      ctx.quadraticCurveTo(x-6,y-5,x,y+2); ctx.quadraticCurveTo(x+6,y-5,x+10,y+wing); ctx.stroke();
    }
  }

  function shelter(x,y,w,type) {
    if(type==="palm") {
      const left=x===1526;
      prop(type,x+(left ? 4 : -4),y+12,w*1.25,w*1.52,left);
      prop("flowers",x+(left ? 89 : -89),y+5,111,82,left);
    } else {
      prop(type,x,y+4,w,w*1.02,false,sin(tickCount*.025+x)*.012);
    }
  }

  function shadow(x,y,w) {
    oval(x,y+3,w*.48,10,"#65436766");
    oval(x,y+3,w*.41,6,"#54376156");
  }

  function sandDecor(v) {
    // Centerline, type, width. Shells sit just below the walking edge.
    for (const [x,y,kind,w] of [
      [60,588,"star",36],[164,614,"shell",24],[390,585,"shell",28],[420,589,"star",20],
      [728,593,"star",35],[876,624,"shell",32],[1209,600,"shell",24],[1231,592,"star",36],
      [1504,544,"shell",26],[2224,581,"star",43],[2470,576,"shell",36],[4310,561,"shell",23],
      [4491,593,"star",37],[5080,604,"shell",31],[5206,596,"star",24],[5932,600,"star",32],[6222,554,"shell",34]
    ]) {
      if (x<v.x-40 || x>v.x+v.w+40) continue;
      oval(x,y+1,w*.5,w*.14,"#842c3f54");
      critter(kind,x,y,w,w*.89,false,sin(x)*.54);
    }
    for(const [x,y,w] of [[-12,560,221],[669,560,64],[1284,548,114],[1944,516,76],[3977,424,53],
                           [4228,504,93],[5046,560,69],[6080,512,70],[6200,464,68]]) {
      if (x>=v.x-w && x<=v.x+v.w+w) prop("flowers",x,y+5,w,w*.66,x%2===0);
    }
    for (const [l,r,y] of [[1916,2220,516],[2220,2510,428],[2510,2790,350],[2790,3180,278],
                            [3180,3330,318],[3330,3700,278],[3700,3950,346],[3950,4180,424]]) {
      if (r<v.x || l>v.x+v.w) continue;
      const m=(l+r)/2;
      critter("shell",m,y+82,43,39);
      for(const dir of [-1,1]) {
        for(let i=0;i<7;i++) {
          const x=m+dir*(22+i*(r-l)*.05);
          const py=y+64+15*sin(i*.55);
          oval(x,py+2,4,4,"#b5683d"); oval(x,py,4,4,"#ffe9b9");
          oval(x-1,py-1,2,2,"#fffbea");
        }
      }
    }
  }

  function landscape(v) {
    ctx.save();ctx.translate(0,-v.y);ocean(v);ctx.restore();
    ctx.save();
    ctx.translate(-v.x,-v.y);
    const art=shared.beach.art;
    // Far towers move behind the walkable, sharply rimmed battlements.
    const k=2340+(v.x-2680)*.18;
    if (v.x+v.w>=k && v.x<=k+1600) {
      ctx.globalAlpha=.9;
      ctx.drawImage(art.keep,k,11,1600,624);
      ctx.globalAlpha=1;
    }
    if (v.x<320) prop("palm",-44,563,409,515);
    for(const s of level.shelters) {
      if (s[0]>v.x-240 && s[0]<v.x+v.w+240) shelter(...s);
    }
    if (v.x+v.w>level.cliff.start) {
      prop("palm",6140,502,291,352,true);
      prop("flowers",6070,522,124,92);
    }
    ctx.drawImage(artImage,v.x,v.y,v.w,v.h,v.x,v.y,v.w,v.h);
    sandDecor(v);
    for(const s of level.shelters) shadow(...s);
    if (v.x<1925 && v.x+v.w>1600) bridge();
    const b=shared.beach;
    if (b.shade>0) {
      ctx.fillStyle="rgba(40,56,129,"+b.shade*.12+")";
      ctx.fillRect(v.x,v.y,v.w,v.h);
    }
    if (onGround(player) && !beachPlanted()) oval(center(),feet()+1,20,4,"#55324655");
    drawFamily();
    ctx.restore();
  }

  function turtle(pose,x,y,w,flip=false,angle=0) {
    const crop=turtles[pose];
    stamp("turtles",crop,x,y,w,w*crop[3]/crop[2],flip,angle);
  }
  function drawFamily() {
    const b=shared.beach;
    const paddle = Math.floor(tickCount/16)%2+2;
    const edge=level.cliff.edge;
    const sea=level.cliff.water;
    if (!b.retry && tickCount<355) {
      const hide=tickCount>141 && tickCount<214;
      const t=ease((tickCount-224)/131);
      const x=604+t*161, y=560-55*t+sin(t*17)*3+42*ease((t-.8)/.2);
      ctx.save();
      ctx.beginPath(); ctx.rect(540,385,300,177-43*ease(t/.86)); ctx.clip();
      if (t<.22) oval(x,y,21,4,"#60304050");
      turtle(hide ? 1 : t<.22 ? 0 : paddle, x, y+sin(tickCount*.2), hide ? 38 : 50);
      ctx.restore();
      if (tickCount>147 && tickCount<208) glint(x-8,y-21,5,"#fff5ae",.82);
    }
    if (center()<edge-880) return;
    const at=b.arc ?? (b.seen ? 152+tickCount-b.depart : 0);
    const go=ease((at-152)/240);
    const jump=fraction((at-16)/39);
    const greet=ease((at-55)/54);
    const bob=sin(tickCount*.063)*3;
    const momX=edge+305-55*greet+go*310;
    const childX=edge-38+154*jump+47*greet+go*310;
    const childY=level.cliff.top+(sea-level.cliff.top+5+bob)*jump-139*sin(jump*pi);
    turtle(paddle,momX,sea+17+bob,137,at<145,.045*sin(tickCount*.055));
    turtle(at<16 ? 0 : paddle,childX,childY,55,false,-.35*sin(jump*pi*2));
    if (at>100 && at<147) {
      const t=(at-100)/47;
      ctx.save(); ctx.translate(edge+192,sea-88-30*t);
      ctx.scale(1.18,1.18); ctx.globalAlpha=sin(pi*t);
      ctx.fillStyle="#ff5261"; ctx.strokeStyle="#fff4c2"; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(0,9); ctx.bezierCurveTo(-24,-6,-8,-17,0,-7);
      ctx.bezierCurveTo(8,-17,24,-6,0,9); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function water(l,r,top,base,a) {
    const h=base-top;
    const wave = x => top + sin(tickCount*.048+x*.037)*2.9 + sin(tickCount*.11-x*.091)*1.3;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(l,base);
    for(let x=l;x<r;x+=5) ctx.lineTo(x,wave(x));
    ctx.lineTo(r,wave(r)); ctx.lineTo(r,base); ctx.closePath();
    ctx.clip();
    ctx.fillStyle=grad(top,h,"#a6fff6a6","#08b6c49e","#005894ca","#12305cee");
    ctx.fillRect(l,top-6,r-l,h+8);
    for(let i=0;i<Math.floor((r-l)/10);i++) {
      const x=l+((i*37.45+tickCount*.28)%(r-l));
      const y=top+((h-((tickCount*.33+i*23.4)%h))%h);
      oval(x,y,1+i%3,1+i%3,"#b4fff659");
      if(i%3===0) oval(x,wave(x)+9+(i%4)*4,7+sin(i)*4,1,"#adf4ec9c");
    }
    ctx.lineWidth=4+3*a; ctx.strokeStyle="#f2fff5";
    ctx.beginPath(); ctx.moveTo(l,wave(l));
    for (let x=l;x<=r;x+=4) ctx.lineTo(x,wave(x));
    ctx.stroke();
    ctx.restore();
    for (let x=l+3;x<r;x+=23) {
      const foam=sin(x+tickCount*.043);
      oval(x,wave(x),6+foam*5,1.7+foam,"#fffef3cf");
    }
    if (center()>l && center()<r && feet()>=top && (shared.beachFloating || center()>level.cliff.edge)) {
      const x=center();
      oval(x-23, wave(x-23),11,2.6,"#ffffff");
      oval(x+22, wave(x+22),9,2.7,"#ffffff");
    }
  }

  function foreground(v) {
    ctx.save();
    ctx.translate(-v.x,-v.y);
    Starbound.companion(shared.beach,center(),player.y-50);
    const t=tide();
    for (const pool of level.tide.pools) {
      if(pool[1]<v.x || pool[0]>v.x+v.w) continue;
      water(pool[0],pool[1],waterline(pool),pool[2],t);
      const left=pool[0]-16, lip=pool[3];
      post(left,lip,77,9);
      // Pairs of wave marks rise with the tide. A warm pulse warns that it is receding.
      const draining=tickCount%level.tide.period > level.tide.high-42 && t>.25;
      const color=draining ? "#ff863e" : t>=.6 ? "#37efd2" : "#ffc14f";
      for(const d of [0,8]) {
        line(left-10,lip-29-d-t*25,left+10,lip-29-d-t*25,"#5c3641",7);
        line(left-10,lip-29-d-t*25,left+10,lip-29-d-t*25,color,4);
      }
      if (draining) oval(left,lip-78,6+2*sin(tickCount*.25),6,"#ff6b25");
    }
    if (v.x<1916 && v.x+v.w>1620) water(1620,1916,628,646,.2);
    if (v.x+v.w>level.cliff.edge) water(level.cliff.edge,collision.width,level.cliff.water,675,1);
    const b=shared.beach;
    if (beachPlanted()) {
      ctx.drawImage(artImage,center()-49,560,98,100,center()-49,560,98,100);
      oval(center(),558,43,9,"#f7ba65");
      for (let j=-3;j<=3;j++) {
        const r=3+Math.abs(j)*2;
        oval(center()+j*10,558,12,r,"#e79946");
        oval(center()+j*10,556,12,r,"#ffe39a");
      }
    }
    if (player.hidden && !shared.beachFloating) {
      // Pile the sand over her back, leaving her squeezed-shut eyes and
      // crooked sunglasses just above the sand whichever way she faces.
      const depth=ease((player.actionTicks-4)/12);
      for (let j=-2;j<=2;j++) {
        const x=center()+player.facing*j*10;
        const height=(j<0 ? 9 : 6-j*1.5)*depth;
        oval(x,feet()-1,10,height*.75,"#ea9940");
        oval(x,feet()-height*.5,10,height*.8,"#ffdd87");
      }
    }
    ctx.restore();
    if (b.arc != null) {
      const h=Math.round(36*ease(b.arc/19)*ease((152-b.arc)/24));
      ctx.fillStyle="#192036";
      ctx.fillRect(0,0,v.w,h); ctx.fillRect(0,v.h-h,v.w,h);
    }
  }

  function cues() {
    const b=shared.beach;
    if (b.arc!=null) return;
    ctx.save();
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    if (!b.retry && tickCount<154) {
      ctx.globalAlpha = ease(tickCount/28)*ease((154-tickCount)/32);
      ctx.font="bold 38px Georgia";
      ctx.shadowColor="#25486899"; ctx.shadowBlur=6; ctx.shadowOffsetY=3;
      ctx.fillStyle="#fff9e0";
      ctx.fillText(level.name,VIEW_W/2,85);
    } else if (tickCount<b.until && b.cue) {
      ctx.globalAlpha=ease((b.until-tickCount)/15);
      const tideCue=b.cue==="tide", bridge=b.cue==="bridge";
      if (bridge || tideCue) {
        const safe=bridge ? bridgeDown() : tide()>=.6;
        if (safe) PictureCue.show("run");
        else {
          // The rising water and a filling ring show when the way opens.
          const d=level.drawbridge;
          const progress=bridge ? (bridgeCycle()-d.down)/(d.raised+2*d.swing) : tide()/.6;
          oval(540,53,30,30,"#ffdf9b");
          oval(540,53,28,28,"#24334c");
          ctx.beginPath();ctx.arc(540,53,24,-pi/2,2*pi*progress-pi/2);
          ctx.strokeStyle="#a1ffda";ctx.lineWidth=4;ctx.stroke();
          ctx.fillStyle="#fff3ac";
          for(const x of [530,544]) ctx.fillRect(x,43,6,20);
        }
      } else PictureCue.show(b.cue,{y:b.lowHint?619:52});
    }
    ctx.restore();
  }

  return { load, begin, creatures, heat, sheltered, bridgeDown, step, reunion, camera, landscape, foreground, cues };
})();
