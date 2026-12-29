// The surface and the pressure hull share Momo, the pneumatic ducts and the security crew.
// Geometry is evaluated once per simulation tick, even when the display skips a frame.
const Lunar = (() => {
  const floor = 580, ceiling = 92;
  const inverted = [[4790, 6060], [8920, 10110]];
  const belts = [[3330, 4240, floor], [9150, 9690, ceiling]];
  const switches = [{ x: 6720, y: 318, gate: 7080 }, { x: 9840, y: ceiling, gate: 10030 }];
  // left, right, top, optional vertical tide. A drifting shelf is a one-way landing.
  const ridges = [
    [0, 930, 563], [1130, 1600, 454], [8730, 9270, 514],
    [9510, 9830, 407, 57], [10060, 10310, 310, -39], [10550, 11350, 518],
    [11500, 12530, 555], [12740, 13060, 469, 65], [13310, 13740, 381],
    [13990, 14760, 535], [15010, 15300, 526, -90], [15630, 17200, 515]
  ];
  // Each bank has its own takeoff velocity. First ride the whole bowl,
  // then boost over the fault, then hop the cutter on the long runout.
  // The rock and the physics sample the same [x, y, optional slope] knots.
  const bowls = [
    {crest:2810,site:3370,launch:[8.8,-7.8],knots:[
      [2190,514],[2480,514],[2810,385],[3370,613],[3570,613],[4130,378,-.78]]},
    {crest:4700,site:5170,launch:[10,-8.6],knots:[
      [4450,421],[4700,303],[4820,331,.65],[5020,552,.86],[5170,607],[5390,607],[5690,427,-1.14]]},
    {crest:7000,site:7450,launch:[8.4,-4.8],knots:[
      [6660,445],[6800,436,-.22],[7000,327],[7130,368,.45],[7290,531,.99],[7450,593],
      [8100,593],[8300,530,-.52],[8460,418,-.97]]}
  ];
  const cutter={x:7980,y:593,r:60};
  // The cue trails sample the same per-tick flight as the suit.
  const gravity=.215, boostSpeed=-9.35, vault=[10.5,-7.65];
  const flightY=(vy,t)=>vy*t+gravity*t*(t+1)/2;
  const apexTick=vy=>Math.round(-vy/gravity);
  function contour({knots,crest,site,launch},index) {
    const left=knots[0][0], right=knots.at(-1)[0];
    const heights=new Float32Array(right-left+1);
    for(let i=1;i<knots.length;i++) {
      const [a,y,u=0]=knots[i-1], [b,z,v=0]=knots[i];
      for(let j=a;j<=b;j++) {
        const t=(j-a)/(b-a);
        heights[j-left]=lerp(y,z,ease(t))+(b-a)*t*(1-t)*(u*(1-t)-v*t);
      }
    }
    return {left,right,heights,top:heights[0],bottom:675,crest,site,launch,index};
  }
  function height(p,px) {
    return p.heights ? p.heights[clamp(Math.round(px)-p.left,0,p.right-p.left)] : p.top;
  }
  const slope = (p,px) => (height(p,px+6)-height(p,px-6))/12;
  const shelves = [
    [1090, 1200, 470], [1390, 1570, 369], [1830, 1960, 465],
    [4420, 4540, 460], [6340, 6480, 454], [6600, 6840, 318],
    [8410, 8540, 456], [10420, 10550, 462], [10730, 10920, 348], [11150, 11260, 460]
  ];
  // Each high detour takes a second burst. The direct jumps and all three
  // linked crater launches are possible without collecting any stones.
  const stones = [[2640, 144], [9450, 145], [14590, 145]];
  // A curtain leaves just enough room for the pillow. The solid strips on the
  // far wall of a gravity bridge do not leave any clearance.
  const lasers = [
    [3560, ceiling, 530], [3930, ceiling, 530],
    // These emitters are fixed to the ceiling. Leap down past each one.
    [5020, 500, floor, 815], [5370, ceiling, 184], [5720, ceiling, 196],
    [8670, 474, floor, 0, 174, 33], [9120, 510, floor, 830],
    [9340, 142, floor], [9570, 142, floor], [11030, 467, floor, 0, 160, 55]
  ];
  // role, patrol centre, half length, height of feet, period, phase
  const miners = [
    ["rookie", 12130, 241, 555, 353, 35], ["warden", 13580, 217, 214, 344, 66],
    ["rookie", 14370, 165, 535, 363, 18], ["warden", 16190, 162, 304, 292, 0]
  ];
  const staff = [
    ["rookie", 1540, 265, floor, 358, 25], ["warden", 3960, 168, 296, 297, 160],
    ["scientist", 5540, 68, 489, 440, 0], ["scientist", 6740, 222, floor, 406, 35],
    ["warden", 8540, 100, 275, 348, 245], ["scientist", 9455, 42, 496, 382, 37],
    ["rookie", 10820, 214, floor, 410, 58], ["warden", 11150, 210, 252, 376, 20],
    ["scientist", 13310, 0, floor, 1, 0]
  ];
  const x = () => player.x + player.w / 2;
  const feet = () => player.y + player.h;
  function ease(f) {
    const u = clamp(f, 0, 1);
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, f) => a + (b - a) * f;
  const sound = name => playEffect("art/lunar/" + name + ".mp3");
  const map = () => ({width: level.lunar === "surface" ? 17200 : 13700, height: 675});
  const scripted = () => !!shared.lunar?.scene;
  const under = (p, px) => px > p.left - 16 && px < p.right + 16;

  function solid(px, py) {
    const s = shared.lunar;
    if (!s) return false;
    if (s.base && (py >= floor || py < ceiling || Pneumatics.wall(s,px))) return true;
    return s.land.some(p => px >= p.left && px < p.right && py >= Math.floor(height(p,px)) && py < p.bottom);
  }

  function begin(art, retry, ore=0) {
    const base = level.lunar === "base";
    const s = shared.lunar = {
      art, base, finds: retry ? savedSpot?.finds || 0 : ore, time: 0, scene: retry ? null : base ? "arrival" : "landing", age: 0,
      land: (base ? shelves : ridges).map(([left, right, y, tide]) =>
        ({left, right, y, top:y, tide, bottom:base || tide ? y + 40 : 675})),
      stones: base ? [] : stones.map(([x,y],i)=>({x,y,bit:1<<i})),
      collected:retry ? savedSpot?.collected || 0 : 0,
      shields:retry ? savedSpot?.shields || 0 : 0, guard:0, bloom:0,
      staff: (base ? staff : miners).map(([role, home, range, ground, period, phase]) =>
        ({role, home, range, ground, period, phase})),
      drills: base ? [] : [{x:11745, y:555, offset:0}, {x:15830, y:515, offset:92}],
      locks: switches.map(p => ({...p, charge: x() > p.gate ? 36 : 0})),
      alarm: 0, flash: 0, spin: 0, boost: true, fired: false, plume: 0, grace: 5, buffer: 0,
      support: null, discovered: x() >= 10700,
      camera: retry ? clamp(x() - 340, 0, collision.width - VIEW_W) : 0,
      zoom: 1, fade: 0
    };
    if (!base) {
      s.basins=bowls.map(contour);
      s.land.push(...s.basins);
      s.explorers=s.basins.map((p,i)=>{
        const site=p.site;
        return {p,site,home:site+174,x:site+174,dir:-1,chase:0,age:-1,
          speed:0,lift:0,vy:0,found:!!(s.finds & (1<<i))};
      });
      s.sled=s.coast=false;
      s.rolling=s.flip=0;
      s.tilt=0;
    }
    // In the first field both prongs stop short of the ceiling. The
    // second discharges into a collector between the two X-ray curtains.
    if(base) for(const e of s.staff) {
      const room=inverted.findIndex(([l,r])=>e.home>l && e.home<r);
      if(room<0 || e.role!=="scientist") continue;
      const belt=room===1;
      e.magnet={period:belt?252:192,warning:belt?152:78,arcs:[],
        tips:belt?[[e.home,ceiling+6]]:[[e.home-92,210],[e.home+92,210]]};
    }
    Pneumatics.begin(s,x());
    jumpHeld = keys.up;
    updateWorld(s);
    if (!retry) story(s);
  }

  // The winding line is the live wire. Its shape is stable across
  // redraws, pauses and changes in the browser's refresh rate.
  function induction(s,e) {
    const m=e.magnet;
    m.age=(s.time+e.phase)%m.period;
    m.live=m.age<27;
    m.charge=clamp(1-(m.period-m.age)/m.warning,0,1);
    m.arcs.length=0;
    if(!m.live) return;
    if(!m.age && Math.abs(x()-e.home)<620 && !s.scene) sound("pop");
    for(const [u,v] of m.tips) {
      const n=Math.ceil((e.y-v)/16);
      const points=[];
      for(let i=0;i<=n;i++) {
        const f=i/n;
        const jag=i && i<n ? 13*Math.sin(i*17+u+Math.floor(m.age/3)*4) : 0;
        points.push([lerp(e.x-13*e.dir,u,f)+jag,lerp(e.y-6,v,f)]);
      }
      m.arcs.push(points);
    }
  }
  function hitsArc(points,px) {
    // Clip each bolt segment to the player's actual vertical span.
    const top=bodyTop()-3, bottom=bodyBottom()+3, half=player.hidden?31:24;
    for(let i=1;i<points.length;i++) {
      const [x0,y0]=points[i-1],[x1,y1]=points[i];
      if(top>y0 || bottom<y1) continue;
      const a=lerp(x0,x1,Math.max(0,(y0-bottom)/(y0-y1)));
      const b=lerp(x0,x1,Math.min(1,(y0-top)/(y0-y1)));
      if(px+half>Math.min(a,b) && px-half<Math.max(a,b)) return true;
    }
    return false;
  }

  // Beam endpoints are shared by the art and detection, including on the ceiling.
  function updateWorld(s) {
    const t = s.time;
    for (const p of s.land) {
      if (!p.tide) continue;
      const y = p.y + p.tide * Math.sin(t / 69 + p.left);
      if (s.support === p) player.y += y - p.top;
      p.top = y;
      p.bottom = y + 41;
    }
    for (const d of s.drills) {
      const f = (t + d.offset) % 228;
      d.stroke = ease((f - 93) / 32) - ease((f - 167) / 49);
      d.tip = d.y - 411 + 420 * d.stroke;
      d.warning = f >= 48 && f < 126;
    }
    const cameras = s.base ? [[912, 206, floor], [1958, 156, floor], [4510, 114, floor],
      [6530, 152, floor], [10470, 145, floor]] : [[12300, 95, 555], [14480, 215, 535]];
    s.beams = cameras.map(([x, range, end]) => ({
      x, y: s.base ? 176 : 202, end, target: x + range * Math.sin(t / 62 + x), radius: 71
    }));
    for (const e of s.staff) {
      const a = (t + e.phase) * 2 * Math.PI / e.period;
      const next = e.home + e.range * Math.sin(a);
      Stride.advance(e,next-(e.x ?? next));
      e.x = next;
      e.dir = e.range && Math.cos(a) > 0 ? 1 : -1;
      const warden = e.role === "warden";
      const hop = e.role === "rookie" ? Math.max(0, Math.sin(a * 3)) : 0;
      e.y = e.ground - (warden ? 41 * Math.sin(2 * a) : hop * (s.base ? 61 : 169));
      if(e.magnet) induction(s,e);
      e.pose = hop > .15 || (warden && Math.sin(a * 2) < -.14);
      if (warden) {
        const lens = e.x + e.dir * 43;
        // The guard between the two bulkheads keeps his light inside
        // the lab. The small airlocks on each side are safe to restart in.
        const reach = e.home === 8540 ? 45 : 114;
        s.beams.push({x:lens, y:e.y - (e.pose ? 13 : 47), target:lens + e.dir * reach,
          end:s.base ? floor : e.ground === 214 ? 381 : 515, radius:69, guard:e});
      }
    }
    s.lasers = s.base ? lasers.map(([left, top, bottom, width, period, offset]) => {
      const phase = period ? (t + offset) % period : 0;
      return {left, top, bottom, right:left + (width || 0), on:!period || phase < period * .49,
        warning:period && phase > period - 32};
    }) : [];
    if(s.guard) s.guard--;
    if(s.bloom) s.bloom--;
    for (const g of s.stones) g.cy = g.y + 14 * Math.sin(g.x + t / 36);
  }

  function burst(cx, cy, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, v = 1 + i % 5;
      addEffect("sparkle", cx, cy, Math.cos(a) * v, Math.sin(a) * v, 4 + i % 3, color);
    }
  }

  function surface(s, jump) {
    const m = player;
    if (jump && s.grace <= 0 && s.boost && m.y > 38) {
      s.fired = true;
      s.boost = false;
      s.plume = 21;
      m.downwardForce = boostSpeed;
      m.squash = -.65;
      s.buffer = 0;
      burst(x(), feet(), "#a9fbff");
      sound("jet");
    }
    if (s.plume > 0) {
      s.plume--;
      addEffect("puff", x() - m.facing * 20, feet(), -m.speed * .35, 2, 5, "#80f2ff");
    }
    // Release forward to brake a launch. Holding Down through the flight
    // keeps the slide ready for touchdown, including during a suit burst.
    if (keys.down && !s.coast && s.grace <= 0) {
      m.speed *= .63;
      m.downwardForce = Math.min(13, Math.max(m.downwardForce + 1.42, 1.8));
    }
    for (const g of s.stones) {
      if ((s.collected & g.bit) || Math.hypot(g.x - x(), g.cy - m.y - 24) > 51) continue;
      s.collected |= g.bit;
      s.shields++;
      s.bloom=48;
      s.boost = true;
      burst(g.x, g.cy, "#70ffff", 19);
      sound("charge");
    }
  }

  function move(s) {
    const m = player;
    const jump = keys.up && !jumpHeld;
    jumpHeld = keys.up;
    const flip = s.base && inverted.some(([l,r]) => x() >= l && x() < r);
    if (flip !== m.lifted) {
      m.lifted = flip;
      m.downwardForce = 0;
      s.grace = 0;
      s.support = null;
      sound("jet");
    }
    const bowl = !s.base && s.basins.find(p=>under(p,x()));
    const grounded = flip ? m.y === ceiling : (s.base && feet() === floor) ||
      s.land.some(p => under(p, x()) && Math.abs(feet() - height(p,x())) < .01);
    s.grace = grounded ? 6 : Math.max(0, s.grace - 1);
    s.buffer = jump ? 6 : Math.max(0, s.buffer - 1);
    m.hidden = grounded && keys.down;
    if (grounded) s.boost = true;
    const run = Number(keys.right) - Number(keys.left);
    const belt = grounded && s.base && belts.find(([l,r,y]) => x() >= l && x() < r && hoovesY(m) === y);
    if (!s.base) {
      s.sled=!!(bowl && grounded && keys.down && run);
      if (grounded || run!==1) s.coast=false;
      s.rolling=s.sled && run>0 ? 6 : Math.max(0,s.rolling-1);
    }
    if (run && (!m.hidden || s.sled)) m.facing = run;
    if (s.sled) {
      // The hill supplies most of the acceleration. Give her a push
      // if she stopped at the bottom to watch the dig.
      const grade=slope(bowl,x());
      const push=run*m.speed<4.8 ? .54 : .038;
      m.speed=clamp(m.speed+run*push+.20*grade,-12.5,12.5);
      if (s.time%3===0) addEffect("sparkle",x()-run*22,feet()-6,-run*2,-1.6,5,"#a6fcff");
    } else if (!s.coast) {
      m.speed = m.hidden ? 0 : toward(m.speed, run * level.player.speed, s.base ? 1.3 : grounded ? 1 : .65);
    }
    if (s.buffer && s.rolling && grounded && run>0) {
      // Tap Jump in a slide, or roll off Down and onto Jump. Keep enough
      // forward speed to vault the cutter and catch the rising bank.
      [m.speed,m.downwardForce]=vault;
      m.hidden=s.sled=false;
      s.coast=true;
      s.flip=1;
      s.rolling=s.grace=s.buffer=0;
      m.squash=-.65;
      kickDust([-2,-1]);
      sound("pop");
    } else if (s.buffer && s.grace && !m.hidden) {
      m.downwardForce = flip ? 12 : s.base ? -12 : -9.7;
      s.grace = s.buffer = 0;
      s.support = null;
      m.squash = -.68;
      kickDust([-1, 1]);
    } else if (!s.base) surface(s, jump);
    const dx = m.speed + (belt ? 2.48 : 0);
    m.x = clamp(m.x + dx, 0, (s.base ? 12940 : 16724) - m.w / 2);
    if (!s.base) {
      for (const p of s.land) {
        if (p.tide || feet() <= height(p,x()) || !under(p, x())) continue;
        const prev = x() - dx;
        if (!under(p, prev)) {
          m.x = (dx > 0 ? p.left - 16 : p.right + 16) - m.w / 2;
          m.speed = 0;
        }
      }
    } else {
      Pneumatics.barriers(s,m);
      // Floor crates block a run but can be vaulted. Suspended catwalks
      // remain one-way so she can jump up through them from either side.
      for (const p of s.land) {
        if (p.top < 450 || feet() <= p.top || !under(p, x())) continue;
        m.x = (dx > 0 ? p.left - 16 : p.right + 16) - m.w / 2;
        m.speed = 0;
      }
      for (const p of s.locks) {
        if (p.charge < 36 && x() > p.gate - 43) {
          m.x = p.gate - 43 - m.w / 2;
          m.speed = 0;
        }
        if (p.charge === 36) continue;
        if (m.hidden && Math.abs(x() - p.x) < 76 && hoovesY(m) === p.y) {
          if (++p.charge === 36) {
            sound("lock");
            burst(p.x, p.y, "#a5ffbd", 20);
          }
        } else p.charge = Math.max(0, p.charge - 2);
      }
    }
    // Keep her on the downhill and throw a fast pillow off the lip.
    if (bowl && grounded && m.downwardForce===0 && under(bowl,x())) {
      m.y=height(bowl,x())-m.h;
      if (s.sled && x()>=bowl.right-12 && m.speed>6) {
        [m.speed,m.downwardForce]=bowl.launch;
        m.hidden=s.sled=false;
        s.grace=s.rolling=0;
        s.coast=true;
        m.squash=-.82;
        burst(x(),feet(),"#bbfbff");
        sound("jet");
      }
    }
    const old = feet();
    m.downwardForce = clamp(m.downwardForce + (flip ? -.41 : s.base ? .41 : gravity), -14, 14);
    m.y += m.downwardForce;
    s.support = null;
    const roof = s.base ? ceiling : 24;
    if (m.y < roof) {
      m.y = roof;
      m.downwardForce = 0;
    }
    if (!flip && m.downwardForce >= 0) {
      for (const p of s.land) {
        if (!under(p,x())) continue;
        const top=height(p,x());
        if (old <= Math.max(top,height(p,x()-dx)) + .01 && feet() >= top) {
          m.y = top - m.h;
          s.support = p;
          m.downwardForce = 0;
        }
      }
      if (s.base && feet() >= floor) {
        m.y = floor - m.h;
        m.downwardForce = 0;
      }
    }
    if (s.base && flip && feet() > floor) {
      m.y = floor - m.h;
      m.downwardForce = 0;
    }
    if (!s.base) {
      const angle=s.support?.heights ? Math.atan(slope(s.support,x())) : 0;
      s.tilt=toward(s.tilt,angle,.12);
      if (s.support) s.coast=false;
      if (s.flip) {
        s.flip=s.support || s.flip>=45 ? 0 : s.flip+1;
        s.spin=Math.PI*2*ease(s.flip/45);
      }
    }
    if (m.y > VIEW_H) finish("pit");
  }

  // Feet are the sprite anchors. Leave room around the helmet corners,
  // and use Momo's low, wide profile when she slips under a jumping guard.
  const uniforms = {
    explorer: {height:137, width:94}, rookie: {height:113, width:78},
    warden: {height:133, width:108}, scientist: {height:118, width:90},
    assistant: {height:125, width:94}
  };
  const bodyTop = () => player.y + (player.hidden && !player.lifted ? 24 : 2);
  const bodyBottom = () => feet() - (player.hidden && player.lifted ? 24 : 2);
  function touches(role,cx,ground) {
    const suit=uniforms[role];
    const dx=Math.abs(x()-cx)-suit.width/2-(player.hidden ? 33 : 25);
    if(dx>=0) return false;
    const dy=Math.max(ground-suit.height-bodyBottom(),bodyTop()-ground);
    if(dy>=0) return false;
    const radius=23;
    return Math.max(0,dx+radius)**2 + Math.max(0,dy+radius)**2 < radius**2;
  }

  // Follow across the whole crater, including back up the approach.
  // A suit burn lets the explorer pursue a jump without snapping to Momo.
  function pursue(e,px) {
    const {p}=e;
    const returning=!under(p,px);
    if (++e.chase===1) sound("scan");
    const target=returning ? e.home : px;
    if (target!==e.x) e.dir=Math.sign(target-e.x);
    e.speed=returning ? 5 : Math.min(8.7+p.index,Math.max(3.6,e.speed)+.38);
    const ground=height(p,e.x);
    const next=toward(e.x,clamp(target,p.left,p.right),e.speed);
    Stride.advance(e,next-e.x);
    e.x=next;
    const y=height(p,next);
    if(e.lift) e.lift=Math.max(0,e.lift+y-ground);
    const fly=!returning && Math.abs(px-next)<340 && height(p,px)-feet()>55;
    const aim=fly ? clamp(y-feet()-24,0,y-154) : 0;
    e.vy=toward(e.vy,clamp((aim-e.lift)*.18,-12,12),1.6);
    e.lift=Math.max(0,e.lift+e.vy);
    if (!e.lift) e.vy=0;
    if (returning && next===e.home && !e.lift) {
      e.chase=e.speed=0;
      e.dir=-1;
    }
  }

  function prospect(s) {
    const px=x();
    for (const e of s.explorers) {
      if (e.age>=0) e.age++;
      // A held slide counts on the landing tick, before the pose changes.
      if (!e.found && s.support===e.p && keys.down && Math.abs(px-e.site)<72) {
        e.age=0;
        e.found=true;
        e.chase=e.lift=e.vy=0;
        s.finds |= 1<<e.p.index;
        if (savedSpot) savedSpot.finds=s.finds;
        burst(e.site,height(e.p,e.site)-10,"#ffa3db");
        sound("pop");
        sound("charge");
      }
      if (e.age===35) {
        burst(e.x-37,height(e.p,e.x)-121,"#ffca7e");
        sound("echo");
      }
      if (e.found) continue;
      const sliding=keys.down && (s.coast || s.support===e.p);
      const exposed=!sliding && px>=e.site-225-25*e.p.index;
      if (e.chase || (under(e.p,px) && (exposed || px>=e.site+72))) pursue(e,px);
      if (touches("explorer",e.x,height(e.p,e.x)-e.lift)) return finish("pursued");
    }
  }

  // A blue stone can jam a scanner or absorb a drill strike. It can't
  // free Momo from a Grabwell crew member's grasp.
  function equipmentHit(s,reason) {
    if (s.guard) return;
    if (!s.shields) return finish(reason);
    s.shields--;
    s.guard=103;
    s.alarm=s.flash=0;
    burst(x(),player.y+28,"#93faff",23);
    sound("echo");
  }

  const limit = 29;
  function security(s) {
    const px = x(), py = player.y + 28;
    for (const e of s.staff) {
      if (touches(e.role,e.x,e.y)) return finish("netted");
      if(e.magnet?.live && e.magnet.arcs.some(arc=>hitsArc(arc,px))) {
        burst(px,py,"#82ffff",18);
        return finish("zapped");
      }
      // A look in Momo's direction changes the pose, never the light meter.
      const dx = (px - e.x) * e.dir;
      e.sees = !player.hidden && Math.abs(py - e.y + 46) < 68 && dx > -45 &&
        dx < (e.role === "scientist" ? 156 : 110);
    }
    if (!s.base) {
      const dx=Math.max(0,Math.abs(px-cutter.x)-24);
      const dy=Math.max(0,cutter.y-bodyBottom());
      if (dx*dx+dy*dy<cutter.r**2) return equipmentHit(s,"clipped");
    }
    for (const d of s.drills) {
      const dx = Math.abs(d.x - px);
      if (dx < 45 && player.y + (player.hidden ? 26 : 4) < d.tip - dx * .74) return equipmentHit(s,"caught");
    }
    const y1 = bodyTop(), y2 = bodyBottom();
    for (const l of s.lasers) {
      if (l.on && px > l.left - 20 && px < l.right + 20 && y2 > l.top && y1 < l.bottom) return finish("zapped");
    }
    let lit = false;
    for (const b of s.beams) {
      const f = (py - b.y) / (b.end - b.y);
      b.sees = !player.hidden && f > 0 && f < 1 && Math.abs(px - lerp(b.x, b.target, f)) < b.radius * f + 12;
      if (b.sees) lit = true;
    }
    if(s.guard) return;
    if (lit && !s.alarm && !s.flash) {
      sound("scan");
      s.flash = 46;
    }
    if (s.flash) s.flash--;
    s.alarm = clamp(s.alarm + (lit ? 1 : player.hidden ? -3 : -1), 0, limit);
    if (s.alarm >= limit) equipmentHit(s,"spotted");
  }

  // Only safe, stationary ground can be a return point. Passing a locked door
  // also commits its state so the next retry keeps a route back open.
  function saveSpot(s,at,y) {
    if (at > (savedSpot?.spot[0] || 0))
      savedSpot = {level:levelId, spot:[at, at - player.w / 2, y - player.h],
        finds:s.finds,collected:s.collected,shields:s.shields};
  }
  function checkpoint(s) {
    if (player.downwardForce || player.lifted || s.alarm || endState) return;
    const stops = s.base ? [590, 3175, 3320, 4735, 6160, 8145, 8260, 8850, 10200, 12595, 12730] : [1280, 2350, bowls[1].crest, bowls[2].crest, 8870, 10740, 12490, 14060, 15700];
    for (const at of stops) {
      if (x() < at || at <= (savedSpot?.spot[0] || 0)) continue;
      const y = s.base ? floor : height(s.land.find(p => under(p, at)),at);
      saveSpot(s,at,y);
    }
  }

  function startScene(s, name) {
    s.scene = name;
    s.age = 0;
    s.px = x();
    s.py = feet();
    s.start = s.camera;
    s.alarm = 0;
    s.support = null;
    player.speed = player.downwardForce = 0;
    player.facing = 1;
  }

  function story(s) {
    const m = player, t = s.age;
    const f = (start, duration) => ease((t - start) / duration);
    const place = (cx, bottom) => {m.x = cx - m.w / 2; m.y = bottom - m.h;};
    const resume = () => {
      s.scene = null;
      m.hidden = false;
      s.zoom = 1;
      m.downwardForce = 0;
      s.spin = 0;
      s.grace = 6;
    };
    if (s.scene === "landing") {
      if (t === 1) sound("burn");
      if (t === 65) {
        m.squash = 1;
        for (let j = -16; j <= 16; j++) addEffect("puff", 201 + j * 5, 555, j * .42, -Math.random() * 2, 14);
      }
      const q = f(96, 64);
      s.rocket = 563 - Math.pow(1 - Math.min(1, t / 66), 2) * 690;
      place(200 + q * 202, 523 + q * 40 - Math.sin(q * Math.PI) * 135);
      s.spin = q * 2 * Math.PI;
      m.downwardForce = q > 0 && q < 1 ? -1 : 0;
      s.zoom = 1 + .22 * (f(25, 60) - f(141, 64));
      s.camera = 62 * f(146, 62);
      if (t === 97) sound("jet");
      if (t === 160) {m.squash = 1; kickDust([-2, -1, 1, 2]);}
      if (t >= 208) resume();
    } else if (s.scene === "discovery") {
      // Find her face before following her line of sight.
      if (t===38) sound("scan");
      if (t===111) sound("reveal");
      const close=f(0,43)-f(98,68);
      const wide=f(123,77)-f(265,81);
      s.camera=lerp(s.start,11600,wide);
      s.zoom=1+3.95*close+.15*wide;
      s.look=close;
      if (t>=346) resume();
    } else if (s.ride) {
      Pneumatics.step(s,place,resume);
    } else if (s.scene === "resonance") {
      // A dead stone for the researcher. Two matching signatures for Momo.
      if (t === 1) sound("scan");
      if (t === 69) sound("echo");
      if (t === 146) burst(13090, 345, "#ffe8b7", 28);
      if (t === 260) sound("cart");
      const q = f(184, 59);
      s.camera = lerp(s.start, 12610, f(0, 48));
      s.zoom = 1 + .22 * (f(14, 68) - f(210, 65));
      s.drop = f(263, 86) * 314;
      place(lerp(s.px, 13090, q), floor - 131 * Math.sin(q * Math.PI) + s.drop);
      m.downwardForce = q > 0 && q < 1 ? -1 : 0;
      if (t === 243) m.squash = 1;
      if (t === 251) burst(x(), m.y + 16, "#ffbcd9", 22);
      s.fade = f(297, 45);
      if (t >= 346) finish("win");
    }
  }

  function tick() {
    const s = shared.lunar;
    s.time++;
    updateWorld(s);
    tickEffects();
    if (s.scene) {
      s.age++;
      story(s);
      jumpHeld = keys.up;
    } else {
      move(s);
      if (endState) return;
      if (!s.base) prospect(s);
      if (endState) return;
      security(s);
      if (endState) return;
      checkpoint(s);
      const goal = Pneumatics.camera(s,x(),clamp(x() - 340, 0, collision.width - VIEW_W));
      s.camera += (goal - s.camera) * .128;
      if (!s.base && !s.discovered && x() >= 10700 && s.support) {
        s.discovered = true;
        player.hidden=false;
        startScene(s, "discovery");
      } else if (s.base && x() >= 12820 && feet() === floor) startScene(s, "resonance");
      else Pneumatics.approach(s,x(),feet(),startScene,saveSpot);
    }
    animateMomo();
  }

  return {map, solid, height, begin, scripted, tick, floor, ceiling, belts, inverted, ease, limit,
    uniforms, touches, cutter, flightY, apexTick, boostSpeed, vault};
})();
