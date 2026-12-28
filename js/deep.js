// The deep sea between the hatching pool and the reef. The sea itself is
// the obstacle course. Every setback is local, and a sung note stays sung.
const Deep = (() => {
  const { sin, cos, PI, hypot, abs } = Math;
  const width = 12700, home = 10150, pop = 147, arrival = 212;
  const mix = (a, b, f) => a + (b - a) * f;
  function ease(t, a, b) {
    const f = clamp((t - a) / (b - a), 0, 1);
    return f * f * (3 - 2 * f);
  }
  const cx = () => player.x + 20;
  const cy = () => player.y + 20;
  function put(x, y) { player.x = x - 20; player.y = y - 20; }
  const load = () => Promise.all(["lanterns", "reef", "whale", "tides", "basalt", "watcher"]
    .map(name => loadImage("art/deep/" + name + ".webp")));
  const sound = name => playEffect("art/deep/" + name + ".mp3");

  // x, roof, bed. Reefs, runnels and the trench all share this profile.
  const profile = [
    [0, 24, 530], [460, -90, 645], [820, -24, 481], [1120, 232, 618],
    [1420, 54, 596], [1730, -72, 393], [1950, 32, 325], [2250, 53, 535],
    [2680, 345, 632], [3020, 102, 579], [3400, -35, 319], [3690, -88, 351],
    [4030, 195, 612], [4380, 262, 715], [4640, 148, 636], [4900, 142, 576],
    [5230, -28, 350], [5540, 111, 655], [5820, 285, 598], [6170, 149, 633],
    [6460, -60, 433], [6700, -120, 388], [7040, 54, 596], [7350, 18, 576],
    [7680, 258, 700], [8050, 132, 513], [8330, -34, 448], [8600, 42, 605],
    [8920, 32, 350], [9300, 57, 498], [9540, -130, 627], [9900, -160, 730],
    [11450, -265, 900], [width, -140, 880]
  ];
  const shells = [
    { x: 1950, gate: 2260, color: "#8dfff4", light: "30,243,232" },
    { x: 5820, gate: 6150, color: "#ffbdea", light: "255,84,200" },
    { x: 8920, gate: 9250, color: "#ffea83", light: "255,172,38" }
  ];
  // Bell centre, excursion, phase and size.
  const jellies = [
    [1390, 351, 170, 1, 1], [2950, 370, 166, 2, 1.13], [3310, 166, 112, 0, .78],
    [5410, 239, 132, 4, .94], [6630, 161, 151, 0, .91], [6890, 366, 117, 3, .8],
    [7940, 414, 160, 1, .97], [8290, 161, 155, 4, .91], [8610, 378, 180, 2, 1.07]
  ];
  function map() {
    const roof = new Int16Array(width), bed = new Int16Array(width);
    let i = 0;
    for (let x = 0; x < width; x++) {
      if (x >= profile[i+1][0]) i++;
      const a = profile[i], b = profile[i+1], f = ease(x, a[0], b[0]);
      roof[x] = mix(a[1], b[1], f) + 9*sin(x/43) + 3*sin(x/13);
      bed[x] = mix(a[2], b[2], f) + 8*sin(x/56) + 4*sin(x/18);
    }
    return { width, height: 675, roof, bed };
  }
  // Downsample once, not every time a little frond sways.
  function sprites(sheet, frames) {
    return frames.map(([x,y,w,h], i) => {
      const canvas = document.createElement("canvas");
      const scale = frames===animals && i<2 ? .24 : .51;
      canvas.width = Math.round(w*scale);
      canvas.height = Math.round(h*scale);
      const g = canvas.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(sheet,x,y,w,h,0,0,canvas.width,canvas.height);
      return canvas;
    });
  }
  function begin([fish, garden, whale, tides, basalt, watcher]) {
    const rock = ctx.createPattern(basalt,"repeat");
    rock.setTransform(new DOMMatrix().scale(.68));
    shared.deep = {
      animals: sprites(fish, animals), reef: sprites(garden, reef), whale, tides, rock, watcher,
      walls: new Map(), buddy: { x: 835, y: 272 }, notes: [],
      anglers: [4800, 7280].map(x => ({ x, y: 340, alert: 0, dash: 0, rest: 0 })),
      grace: 0, bounce: 0, dark: 0, eyelid: 0, song: 0, camera: 0
    };
  }
  const scripted = () => tickCount < arrival || shared.deep.song > 0;
  function spray(x, y, count, color, speed = 1) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, v = (1.1 + 2.3 * chance(i)) * speed;
      addEffect(color ? "sparkle" : "bubble", x, y, v*cos(a), v*sin(a)-1, 2+5*chance(i+40), color);
    }
  }
  function plunge(s) {
    const t = tickCount;
    if (t === 1) sound("plunge");
    const fall = 1 - Math.pow(Math.max(0, 1 - t/72), 2);
    put(210 + 175*fall + 70*ease(t, pop, arrival), -102 + 554*fall - 142*ease(t, 65, pop)
        + 61*ease(t, pop, 172) - 43*ease(t, 172, arrival));
    player.downwardForce = t < 64 || (t >= pop && t < 172) ? 2 : -1;
    if (t < 59) {
      const side = t%2 ? -1 : 1;
      addEffect("bubble", cx()+side*(14+31*chance(t)), cy()-26-25*chance(t+70),
        side*(.3+1.3*chance(t+91)), -1.2-2*chance(t+133), 2+7*chance(t+172));
    }
    if (t === pop) {
      sound("pop");
      spray(cx(), cy(), 36, null, 1.6);
      spray(cx(), cy(), 18, "#fff4a9");
      player.squash = 1.7;
    }
    const b = s.buddy;
    b.x = 835 - 314*ease(t, 40, 108) - 54*ease(t, 130, pop) + 104*ease(t, pop, 170);
    b.y = 333 + 52*sin(t/22) - 45*ease(t, pop, arrival);
  }
  function pearl(i) {
    const x = shells[i].x;
    return { x, y: collision.bed[x] - 97 + 7*sin(tickCount/24) };
  }
  const opened = (s,i) => s.notes[i] ? ease(tickCount - s.notes[i], 8, 77) : 0;
  function gap(s, i) {
    const x = shells[i].gate, top = collision.roof[x], bottom = collision.bed[x];
    const f = opened(s, i);
    return { x, top, bottom, up: mix((top + bottom)/2 - 32, top - 58, f),
      down: mix((top + bottom)/2 + 32, bottom + 58, f) };
  }
  function listen(s) {
    const i = s.notes.length;
    if (i === shells.length || player.hidden) return;
    const p = pearl(i);
    if (hypot(cx()-p.x,cy()-p.y) < 69) {
      s.notes.push(tickCount);
      sound("note" + i);
      spray(p.x, p.y, 26, shells[i].color);
    }
  }
  // Down quiets the pair, pinning their depth. They can also glide up
  // under cover. Letting go returns Momo to her normal slow sink.
  function swim(s) {
    const m = player;
    m.hidden = keys.down && !s.bounce;
    const speed = m.hidden ? 1.85 : level.player.speed;
    if (s.bounce) {
      m.speed *= .968;
      m.downwardForce *= .936;
      s.bounce--;
    } else {
      m.speed = toward(m.speed, (Number(keys.right)-Number(keys.left))*speed, .32);
      m.downwardForce = toward(m.downwardForce, keys.up ? (m.hidden ? -1.5 : -3.1) : m.hidden ? 0 : 2.25, .37);
      if (m.speed) m.facing = Math.sign(m.speed);
    }
    let x = clamp(cx() + m.speed, 52, home);
    const y = cy() + m.downwardForce;
    for (let i = 0; i < shells.length; i++) {
      if (opened(s, i) === 1) continue;
      const {x: gate, up, down} = gap(s, i);
      if (abs(x-gate)<67 && (y < up+66 || y > down-66)) {
        x = cx() < gate ? gate-67 : gate+67;
      }
    }
    // Don't let holding right auto-climb a reef. Gentle grades guide the
    // swimmer along their contour, steeper faces require a stroke or a dive.
    const roof = a => Math.max(42, collision.roof[Math.floor(a)] + 34);
    const bed = a => Math.min(631, collision.bed[Math.floor(a)] - 31);
    if ((roof(x) > y && roof(x) > roof(cx()) + 1) ||
        (bed(x) < y && bed(x) < bed(cx()) - 1)) x = cx();
    put(x, clamp(y, roof(x), bed(x)));
    if (cy() !== y) m.downwardForce = 0;
    s.dark = toward(s.dark, m.hidden ? 1 : 0, .08);
    s.eyelid = toward(s.eyelid, Number(s.dark>.86), .055);
  }
  function rebound(s, x, y, force) {
    s.grace = 108;
    s.bounce = 27;
    player.speed = cx() > x ? force : -force;
    player.downwardForce = cy() < y ? -4 : 4;
    player.squash = 1.5;
    spray(cx(), cy(), 20);
    sound("boing");
  }
  function bell([x, y, range, phase, size]) {
    const t = tickCount/52 + phase, pulse = .5 + .5*sin(t*3);
    return { x: x + 24*cos(t), y: y + range*sin(t), pulse,
      w: size*(136-46*pulse), h: size*(94+61*pulse) };
  }
  function drift(s) {
    for (const j of jellies) {
      const b = bell(j);
      if (!s.grace && hypot((cx()-b.x)/(b.w*.44+15), (cy()-b.y)/(b.h*.42+15)) < 1) {
        rebound(s, b.x, b.y, 6.6);
      }
    }
  }

  // A lure sweeps slowly across the channel. The fish fixes its aim a
  // moment before the gulp. A dark swimmer can drift right past its nose.
  function hunt(s, a) {
    const dx = a.x-cx(), dy = cy()-a.y;
    if (a.rest) { a.rest--; return; }
    if (a.dash) {
      a.dash--;
      const jaw = mouth(a);
      if (!s.grace && !player.hidden && hypot(cx()-jaw.x,cy()-jaw.y)<76) {
        rebound(s, cx()+1, jaw.y, 10);
        a.dash = Math.min(31, a.dash);
      }
      if (!a.dash) a.rest = 112;
      return;
    }
    a.y = toward(a.y, a.alert ? clamp(cy(), 172, 516) : 324+88*sin(tickCount/64+a.x), a.alert ? 2.3 : 1.35);
    if (dx > -25 && dx < 437 && abs(dy) < 113 + .23 * dx && !s.grace && !player.hidden) {
      if (++a.alert === 65) {
        a.alert = 0;
        a.dash = 64;
        a.distance = clamp(dx-68, 12, 343);
        sound("gulp");
      }
    } else {
      if (a.alert > 9 && player.hidden) {
        a.rest = 105;
        spray(a.x-72, a.y-60, 12);
      }
      a.alert = 0;
    }
  }
  function mouth(a) {
    const t = 64-a.dash;
    return { x: a.x-75-(a.dash ? a.distance*(ease(t, 7, 24)-ease(t, 32, 64)) : 0), y: a.y };
  }
  function follow(s) {
    const b = s.buddy, n = s.notes.length;
    let x = cx()-player.facing*64, y = cy()-45 + 12*sin(tickCount/16);
    // Look back from an unsung pearl if the swimmer has missed it.
    if (n < shells.length && cx() > shells[n].x - 302) {
      const p = pearl(n);
      x = p.x - 59; y = p.y - 37 + 14*sin(tickCount/12);
    }
    if (player.hidden) { x = cx()-player.facing*8; y = cy()-15; }
    b.x = mix(b.x, x, player.hidden ? .24 : .082);
    b.y = mix(b.y, Math.max(38, y), .12);
  }

  // First the struck pearls return to the three stars on her back. Then
  // she gives Momo a lift through the shoals and blows her one last bubble.
  function whalePose(s) {
    const t = s.song;
    const rise = ease(t, 159, 275), ride = ease(t, 208, 529);
    const flick = ease(t, 380, 408);
    return { x: 10672 - 152*ease(t, 59, 191) + 1210*ride,
      y: 443 + 12*sin(tickCount/43) - 146*rise + 107*ride + 36*rise*sin(t/29) - 34*flick,
      angle: -.16*rise*(1-ride) + .076*ride*cos(t/24) - .22*flick,
      smile: t > 382, awake: t > 137 };
  }
  function perch(w) {
    return {x:w.x+141, y:w.y-95+141*w.angle};
  }
  function surface(s) {
    const t = s.song, w = whalePose(s);
    const ride = ease(t, 123, 234), flying = ease(t, 391, 503);
    const seat = perch(w);
    const x = mix(s.startX, seat.x, ride);
    const y = mix(s.startY + 19*sin(t/23), seat.y, ride);
    put(x + 417*flying, mix(y, -137, flying) - 86*sin(flying*PI));
    player.facing = 1;
    player.hidden = false;
    player.speed = 0;
    player.downwardForce = t < 123 || t>226 && t<391 ? 0 : -1;
    s.dark = toward(s.dark, 0, .07);
    s.camera = mix(s.startX-328, w.x-525, ease(t, 0, 148));
    s.buddy.x = mix(s.buddy.x, mix(cx()+78,w.x+322,ease(t,340,411)), .1);
    s.buddy.y = mix(s.buddy.y, mix(cy()-25+18*sin(t/14),w.y-178+24*sin(t/9),ease(t,340,411)), .09);
    if (t === 2) sound("answer");
    Crown.touch(seat.x,seat.y);
    if (t === 391) {
      sound("spout");
      spray(cx(), cy()+30, 40);
    }
    if (t >= 510) finish("win");
    else s.song++;
  }
  function tick() {
    const s = shared.deep;
    tickEffects();
    if (tickCount <= arrival) {
      plunge(s);
      s.camera = 127*ease(tickCount,152,arrival);
    }
    else if (s.song) surface(s);
    else {
      if (s.grace) s.grace--;
      swim(s);
      listen(s);
      drift(s);
      for (const a of s.anglers) hunt(s, a);
      follow(s);
      s.camera = Math.max(0, cx()-328);
      if (cx() >= home && s.notes.length === 3) {
        s.startX = cx(); s.startY = cy(); s.song = 1;
      }
    }
    animateMomo();
    if (tickCount < pop) player.roll = -.09*sin(tickCount/12) + .22*(1-ease(tickCount, 15, 71));
    else if (s.bounce) player.roll = .27*sin(s.bounce/4);
    else if (s.song) player.roll = s.song>391 ? -.16 : whalePose(s).angle/PI;
    else player.roll = player.hidden ? .018*sin(tickCount/13) : player.facing*player.downwardForce*.015;
  }

  // Painting. Everything below uses world coordinates, except for the
  // five layers of water and the light shafts, which scroll at depth.
  const animals = [[12,23,474,416],[494,120,510,328],[24,506,483,395],[524,506,491,395],
    [12,1035,494,345],[568,931,363,582]];
  const reef = [[12,0,495,512],[530,3,428,507],[1022,4,511,507],
    [0,564,512,425],[510,540,497,441],[1011,539,525,452]];
  function stamp(image, x, y, w, h, alpha=1, angle=0, rect=null) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x,y);
    if (angle) ctx.rotate(angle);
    ctx.scale(Math.sign(w),Math.sign(h));
    ctx.drawImage(image, ...(rect || [0,0,image.width,image.height]), -abs(w)/2,-abs(h)/2,abs(w),abs(h));
    ctx.restore();
  }
  function line(x,y,r,color,alpha,weight=1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*PI);
    ctx.stroke();
  }
  function wash(color,alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0,0,VIEW_W,675);
  }
  // A shy neighbour beyond the trench. It mirrors Momo's pillow pose
  // after a short delay. No hit box, even if she swims across its eye.
  function watcher(s) {
    const t=tickCount, x=s.camera;
    const seen=ease(x,4430,4960)*(1-ease(x,5320,5690));
    if (!seen) return;
    const alpha=.78*seen;
    ctx.save();
    ctx.translate(620-(x-4990)*.48+19*sin(t/92),354+23*sin(t/76));
    ctx.scale(1.13,1.13);
    ctx.translate(-754,-466);
    ctx.globalAlpha=alpha;
    ctx.drawImage(s.watcher,0,0);
    const k=Math.max(s.eyelid,1-ease(abs(t%342-171),3,18));
    halo(765,499,163,"0,216,215",seen*(1-k)*.32);
    if (k) {
      ctx.beginPath();
      ctx.moveTo(559,535);
      ctx.bezierCurveTo(650,411,794,399,941,398);
      const lidEdge = () => ctx.bezierCurveTo(884,408+150*k,667,441+187*k,559,535);
      lidEdge();
      ctx.closePath();
      ctx.globalAlpha = seen;
      const lid=ctx.createLinearGradient(735,408,769,561);
      lid.addColorStop(0,"#081633"); lid.addColorStop(.68,"#16345a"); lid.addColorStop(1,"#081830");
      ctx.fillStyle=lid;ctx.fill();
      ctx.beginPath();ctx.moveTo(941,398);lidEdge();
      ctx.lineWidth=5;ctx.strokeStyle="#021022";ctx.stroke();
      for(let j=0;j<9;j++) {
        const u=721+20*j;
        disc(u,461+sin(j*.5)*16-4*j,1+chance(j)*2,"#51dee4",k*seen*.5);
      }
    }
    for (let j=0;j<11;j++) {
      const u=705+30*j, v=676-10*j+7*sin(j*2);
      glint(u,v,6+4*sin(t/12+j),"#8afffb",seen*(.48+.33*cos(t/15-j)));
    }
    ctx.restore();
  }
  function water(s) {
    const t = tickCount, x = s.camera;
    const midnight = ease(x, 2920, 3980), stars = ease(x, 6790, 8100), dawn = ease(s.song, 225, 355);
    function ocean(sheet,row,scroll,alpha) {
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sheet,0,row*512+3,1536,505,-scroll*(2090-VIEW_W),-6,2090,687);
    }
    if (midnight<1) ocean(artImage,0,clamp(x/3700,0,1),1);
    if (stars<1) ocean(s.tides,0,clamp((x-3270)/4300,0,1),midnight);
    if (dawn<1) ocean(artImage,1,clamp((x-7150)/3700,0,1),stars);
    ocean(s.tides,1,ease(s.song,216,550),dawn);
    wash("#03082a", .12+.15*midnight-.22*dawn);
    watcher(s);
    // Drifting caustic ribbons, made up of short overlapping rays of light.
    const light = 1-midnight+dawn, glow = stars-dawn;
    if (light > 0) {
      const rays = ctx.createLinearGradient(0,0,0,572);
      rays.addColorStop(0,"#fffacb");
      rays.addColorStop(1,"#78ffff00");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rays;
      for (let i=0; i<22; i++) {
        const u = ((chance(i+12)*1650 + 1600 - x*.12)%1650) - 217 + 35*sin(i+t/85);
        const v = u + 270 + 94*cos(i+t/93), w = 3 + 40*chance(i);
        ctx.globalAlpha = (.043+.032*cos(i+t/39))*light;
        ctx.beginPath();
        ctx.moveTo(u,0); ctx.lineTo(u+w,0); ctx.lineTo(v+2*w,585); ctx.lineTo(v,585);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }
    if (glow > 0) {
      for (let i=0; i<3; i++) {
        const g = ctx.createLinearGradient(0,0,VIEW_W,0);
        g.addColorStop(0,"#39ead2"); g.addColorStop(.5,"#9e78ff"); g.addColorStop(1,"#ff89eb");
        ctx.strokeStyle = g;
        ctx.globalCompositeOperation = "lighter";
        for (let j=0; j<15; j+=3) {
          ctx.globalAlpha = glow*(.092-.0059*j);
          ctx.lineWidth = j ? 13 : 2.5;
          ctx.beginPath();
          for (let u=-10; u<VIEW_W+20; u+=17) {
            const a = u+x*.36 + t*.57;
            const h = 126 + 66*i + 85*sin(i*.7+a/176) + 27*cos(a/89+t/49) + j*(3+2*sin(a/108+i));
            ctx.lineTo(u,h);
          }
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
      }
    }
    // Small schools fold away from Momo as she comes close.
    for (let i=0; i<3; i++) {
      const u = ((t*.59+2210*i+5320-x*.57)%1700+1700)%1700-234;
      const v = 136+i*140+88*sin(t/124+i*2);
      for (let j=0; j<23; j++) {
        const f = chance(i*92+j), r = 4+6*f;
        const px = u + 256*f + 14*sin(t/16+j);
        let py = v + 88*(chance(j+53)-.5)+sin(f*6+t/39)*30;
        py += Math.sign(py-cy())*(1-ease(hypot(px+x-cx(),py-cy()),25,149))*62;
        const col = dawn>.54 ? "#fff09f" : i===1 ? "#dbb9ff" : "#69fcef";
        ctx.fillStyle = col;
        ctx.globalAlpha = .18 + .4*chance(j+55);
        ctx.beginPath();
        ctx.ellipse(px,py,r*.7,r*.22,0,0,2*PI);
        ctx.moveTo(px,py); ctx.lineTo(px-r,py-r*.36);ctx.lineTo(px-r,py+r*.36);
        ctx.fill();
      }
    }
    // A second, impossibly distant pod is revealed by the whale's answer.
    if (x > 7560 && dawn<1) {
      for (let i=0; i<3; i++) {
        const u = 308+324*i-(x-8500)*.13+63*sin(t/344+i);
        const v = 140+84*i+31*sin(t/89+i);
        stamp(s.whale,u,v,341-i*73,93-i*20,.21*(1-dawn)*ease(x,7560,8340),-.15,[0,0,1254,344]);
      }
    }
    for (let i=0; i<182; i++) {
      const u = ((chance(i)*1200 + t*.25 + 12700 - x*(.14+.76*chance(750+i)))%1200)-60;
      const v = (chance(i+529)*735-t*(.12+.3*chance(i))+735*100)%735 - 30;
      const a = .48+.42*sin(i*30+t/30);
      if (i%8===0) {
        halo(u,v,17,"26,220,238",a*.39);
        glint(u,v,1+5*a,"#defffd",a);
      } else disc(u,v,1.68*chance(i+765)+.35,i%3 ? "#7affed" : "#ffe0a4",a);
    }
    if (tickCount < pop) {
      const hot = 1-ease(t, 22, pop);
      halo(217,-65,545,"255,120,28",hot);
      for (let i=0;i<48;i++) {
        const u = 220+sin(i*354)*(48+chance(i)*120)+t*.52;
        const v = (i*37+t*1.6)%494-49;
        halo(u,v,17,"255,81,5",hot*.36);
        disc(u,v,1.8,"#ffdc8b",hot);
      }
    }
  }

  // Fan gardens and strings of light grow from both faces of the cave.
  // The lights answer the octopus in a ripple when Momo swims past.
  function tendrils(s, x, y, dir, length, seed) {
    const t=tickCount, lit=(1-s.dark)*(1-ease(hypot(cx()-x,cy()-y), 74, 335));
    const gold = seed%4===1;
    for (let j=0;j<4;j++) {
      const dx = (j-1.5)*22, end = y - dir*length*(.38+.62*chance(seed+j));
      const u = x + dx + sin(j+t/61+seed)*18;
      ctx.globalAlpha=.76;
      ctx.lineWidth=1.65;
      ctx.strokeStyle=gold ? "#cd917d" : "#50afc5";
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+dx*1.6,y,u-dx,end+dir*51,u,end);
      ctx.stroke();
      const a = .34+.28*sin(t/26-j)+.5*lit;
      halo(u,end,26+lit*27,gold?"255,142,45":"25,246,213",a*.75);
      disc(u,end,2.75+lit*2,gold?"#ffde7e":"#63fff4",a+.2);
      disc(u-1,end-1,1.55,"#fffdea",a);
      if (lit>.25) glint(u,end,9*lit,"#fdffec",a);
    }
  }
  function wall(s, index, dir, edge) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 675;
    const g = canvas.getContext("2d");
    g.translate(-index*1080,0);
    const start = Math.max(0,index*1080-9), end = Math.min(width-1,(index+1)*1080+18);
    const at = x => edge[x];
    g.save();
    g.beginPath();
    g.moveTo(start,dir>0 ? 800 : -125);
    for (let x=start;x<end;x+=9) g.lineTo(x,at(x));
    g.lineTo(end,dir>0 ? 800 : -125);
    g.closePath();
    g.clip();
    const colors = ["#51bdcb","#2076a4","#283c82","#141f59","#070d30"];
    for (let i=4;i>=0;i--) {
      g.globalAlpha=1;
      g.fillStyle=colors[i];
      g.beginPath();
      for(let x=start;x<end;x+=9) g.lineTo(x,at(x)-dir*5);
      for(let x=start+9*Math.floor((end-start)/9);x>=start;x-=9) {
        const depth = i===4 ? 550 : [4,13,32,88][i]*(1+.36*sin(x/27+i)+.35*chance(x));
        g.lineTo(x,at(x)+dir*depth);
      }
      g.fill();
    }
    g.fillStyle = s.rock;
    g.globalAlpha = .81;
    g.fillRect(start,0,end-start,675);
    g.restore();
    return canvas;
  }
  function coast(s, dir) {
    const edge = dir===1 ? collision.bed : collision.roof;
    const start = Math.max(0,Math.floor((s.camera-170)/9)*9), end = Math.min(width-1,s.camera+VIEW_W+160);
    if (start>10620) return;
    const at = x => edge[Math.min(width-1,Math.max(0,x))];
    // Feather corals behind the lip, leaning into the swell.
    for (let i=Math.floor(start/97); i*97<end; i++) {
      const k = i*dir+382, x = 97*i+Math.floor(53*chance(k));
      const y = at(x);
      if (y < -76 || y>754 || x>9950 || shells.some(p=>abs(p.x-x)<80 || abs(p.gate-x)<75)) continue;
      if (chance(k+30)>.65) tendrils(s,x,y,dir,83+64*chance(k+50),k);
      else {
        const h = (66+147*chance(k+73))*(dir>0 ? 1 : .74);
        const kind = Math.floor(chance(k+22)*3);
        const alpha = .39+.5*(1-ease(hypot(cx()-x,cy()-y),94,345))*(1-s.dark);
        const lean = sin(tickCount/67+i)*.11;
        stamp(s.reef[kind],x+lean*h*.4,y-dir*h*.32,h*(chance(k+1)>.5 ? .91 : -.91),dir*h,alpha,dir*lean);
      }
    }
    // Only cache the static rock. The polyps and tendrils respond every frame.
    const tile = Math.floor(s.camera/1080);
    ctx.globalAlpha = 1;
    for (const key of s.walls.keys()) {
      if (abs(key)<tile+1 || abs(key)>tile+3) s.walls.delete(key);
    }
    for (let i=tile;i*1080<s.camera+VIEW_W && i*1080<width;i++) {
      const key = (i+1)*dir;
      if (!s.walls.has(key)) s.walls.set(key, wall(s, i, dir, edge));
      ctx.drawImage(s.walls.get(key),i*1080,0);
    }
    for (let x=start;x<end;x+=9) {
      const y = at(x);
      if (y < -26 || y>708) continue;
      const f = chance(x+125), u = x+6*sin(x), v = y+(6+sin(x)*11)*dir;
      disc(u,v,1.6+f*4,dir===1 ? "#66ffe0" : "#a99bff",.19+.46*f);
      if (x%27===0) {
        const a = (.5+.3*sin(tickCount/31+x))*(1-ease(abs(cx()-x),40,485))*(1-s.dark);
        halo(u,v,47,"20,225,217",.14+a*.72);
        glint(u,v,6,"#fff9d7",.18+a);
      }
    }
  }

  function note(x,y,r,c,alpha) {
    halo(x,y,r*4,c.light,alpha*.84);
    disc(x,y,r,c.color,alpha*.9);
    line(x,y,r,"#fffede",alpha,1.8);
    disc(x-r*.35,y-r*.38,r*.25,"white",alpha);
    ctx.globalAlpha=alpha;
    ctx.strokeStyle="#fffdec"; ctx.lineWidth=Math.max(1.8,r*.21); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(x+r*.89,y);ctx.lineTo(x+r*.89,y-2.45*r);
    ctx.quadraticCurveTo(x+2*r,y-2.29*r,x+1.74*r,y-r*1.62);ctx.stroke();
  }
  function flowers(s,i) {
    const c = shells[i], p = pearl(i), g = gap(s,i), t = tickCount;
    if (c.x < s.camera-545 || c.x>s.camera+VIEW_W+160) return;
    const f = opened(s,i), age = t-s.notes[i];
    // A single continuous vine across the channel splits with the note.
    for (let j=0; j<2; j++) {
      const y = j ? g.down : g.up, base = j ? g.bottom : g.top, dir = j ? 1 : -1;
      for (let k=0;k<5;k++) {
        const a = g.x+(k-2)*11, bend = sin(k+t/64)*59;
        ctx.lineCap="round";
        for (let r=0; r<2; r++) {
          ctx.globalAlpha=1; ctx.lineWidth=r ? 6 : 16;
          ctx.strokeStyle=r ? (k%2 ? "#178397" : "#6455a0") : "#142453";
          ctx.beginPath();ctx.moveTo(a,base+16*dir);
          ctx.bezierCurveTo(a+bend,base-dir*69,a-bend,y+dir*59,a,y);ctx.stroke();
        }
      }
      stamp(s.reef[0],g.x,base-dir*12,141,dir*107,.93);
      for (let k=0;k<17;k++) {
        const u = mix(base,y,k/17), v = g.x+35*cos(k+t/48);
        halo(v,u,19,c.light,.42+.36*sin(t/22-k));
        disc(v,u,3,c.color,.88);
      }
      const w = 153+8*sin(t/28);
      halo(g.x,y,126,c.light,.51);
      stamp(s.reef[5],g.x,y+dir*11,w,dir*113);
    }
    stamp(s.reef[3],p.x,collision.bed[p.x]+60,231,156);
    halo(p.x,p.y,137,c.light,.61);
    stamp(s.reef[4],p.x,collision.bed[p.x]-69,163,146-18*f);
    if (!s.notes[i]) {
      line(p.x,p.y,26+(t%92)*.6,c.color,1-(t%92)/92,2);
      note(p.x,p.y,17+2*sin(t/12),c,1);
      glint(p.x-9,p.y-10,15+9*sin(t/14),"#fff",.89);
    } else if (age < 93) {
      line(p.x,p.y,age*5,c.color,1-age/93,4);
      for (let j=0;j<17;j++) {
        const u = clamp((age-j*1.4)/48,0,1);
        glint(mix(p.x,g.x,u),mix(p.y,(g.up+g.down)*.5,u)-64*sin(u*PI)+9*sin(j*95),
          4+7*sin(u*PI),"#fff6d3",sin(u*PI));
      }
    }
  }

  function jellyfish(s,j) {
    const {x,y,w,h,pulse} = bell(j);
    if (abs(x-s.camera-VIEW_W/2)>VIEW_W/2+170) return;
    const step = ease(pulse,.36,.72);
    halo(x,y,h*1.04,"255,39,108",.31+pulse*.22);
    if (step<1) stamp(s.animals[4],x,y,w,h,1-step,.09*cos(tickCount/36));
    if (step>0) stamp(s.animals[5],x,y,w,h,step,.09*cos(tickCount/36));
    for (let k=0;k<10;k++) {
      const f = ((tickCount+17*k)%84)/84;
      disc(x+sin(k*12+f*4)*w*.47,y+h*(.35-.99*f),1.9,"#ffc8d9",1-f);
    }
  }
  function angler(s,a) {
    if (abs(a.x-s.camera-VIEW_W/2)>VIEW_W/2+670) return;
    const t = tickCount, m = mouth(a), charge = a.alert/65, doze = sin(a.rest*PI/112);
    const x = m.x+75+15*charge, y = m.y-26-doze*79;
    const lureX = x-100, lureY = y-36;
    if (!a.rest && !a.dash) {
      const lamp = ctx.createLinearGradient(x-459,0,lureX,0);
      lamp.addColorStop(0,"#ff858700");
      lamp.addColorStop(.65,"#ff8a965d");
      lamp.addColorStop(1,"#ffdba7ca");
      ctx.fillStyle = lamp;
      ctx.globalAlpha = .33+.57*charge;
      ctx.beginPath(); ctx.moveTo(lureX,lureY);
      ctx.lineTo(x-460,m.y-210); ctx.lineTo(x-460,m.y+208);ctx.fill();
      if (charge) {
        line(cx(),cy(),63-24*charge,"#ffd392",charge+.13,2.5);
        halo(cx(),cy(),86,"255,100,53",charge*.52);
      }
    }
    const open = (a.dash>19 || charge>.73);
    const retreat = ease(cx(),a.x-180,a.x+10);
    stamp(s.animals[open ? 3 : 2],x,y,249+10*sin(t/15),188+7*cos(t/15),1-.61*retreat,.06*sin(t/32)+doze*.31);
    halo(lureX,lureY,84+17*cos(t/8),"255,70,112",.6+.35*charge-.46*doze);
    glint(lureX,lureY,12+9*charge,"#fff4b2",1-doze);
    if (a.rest>0) {
      for (let k=0; k<3; k++) ring(x-93-19*k,y-10-k*18+8*sin(t/9+k),5+k*3,doze*.75);
    }
    if (a.alert>14 && !player.hidden) {
      const u = cx()+29, v = cy()>124 ? cy()-72 : cy()+70;
      disc(u,v,17,"#181d49",.79); line(u,v,17,"#fcdda8",.91,1.5);
      ctx.globalAlpha=1; ctx.strokeStyle="#fff4ce"; ctx.lineWidth=3.6;
      const h=v+sin(t/6)*2;
      ctx.beginPath(); ctx.moveTo(u,h-8);ctx.lineTo(u,h+7);
      ctx.moveTo(u-7,h);ctx.lineTo(u,h+7);ctx.lineTo(u+7,h);ctx.stroke();
    }
  }

  function whale(s) {
    if (s.camera < 8960) return;
    const w = whalePose(s), t = s.song;
    ctx.save();
    ctx.translate(w.x,w.y);
    ctx.rotate(w.angle);
    halo(0,0,594,"88,169,255",.32+.27*ease(t,95,187));
    // The long lower fin and the upturned fluke share one band of the
    // atlas. Split the source at the narrow joint between the two.
    ctx.save();
    ctx.globalAlpha=1;
    ctx.scale(.692,.692);
    if (!w.awake) ctx.drawImage(s.whale,0,0,1254,345,-627,-172,1254,345);
    else if (!w.smile) {
      ctx.drawImage(s.whale,0,350,402,398,-627,-172,402,398);
      ctx.drawImage(s.whale,402,350,852,420,-225,-172,852,420);
    } else {
      ctx.drawImage(s.whale,0,752,402,496,-627,-184,402,496);
      ctx.drawImage(s.whale,402,773,852,475,-225,-163,852,475);
    }
    ctx.restore();
    for(let i=0;i<15;i++) {
      const f = (tickCount*.003 + chance(i+239))%1;
      glint(-379+i*52, sin(i*21)*43+6,3+7*f,"#fff9ba",sin(f*PI));
    }
    if (!w.awake) {
      for(let i=0;i<3;i++) {
        const q = (tickCount/131+i/3)%1;
        ring(328+12*cos(6*q),-67-111*q,5+10*q, .68*(1-q));
      }
    }
    if (t>=385 && t<484) {
      const alpha = ease(t,385,395)*(1-ease(t,443,484));
      for(let i=0;i<80;i++) {
        const f = (chance(i)+t/47)%1;
        const x = 182+148*f*sin(i*2.35);
        const y = -53-291*f+92*f*f*cos(i*6);
        ring(x,y,1+9*chance(i*35),alpha*(1-f));
        halo(x,y,29,"99,249,255",.31*alpha);
      }
    }
    ctx.restore();
    const seat = perch(w);
    Crown.resting(seat.x,seat.y+13,-.75+w.angle,20);
    if (t>126 && t<241) {
      for (let i=0; i<3; i++) {
        const v = (t-126-i*11)/93;
        if (v>0 && v<1) line(w.x+200,w.y,623*v,"#fff0c2",.88*(1-v),3);
      }
    }
  }
  function chorus(s) {
    const t = tickCount;
    for (let i=0;i<s.notes.length;i++) {
      const age = t-s.notes[i], p=pearl(i), c=shells[i];
      const f = ease(age, 0, 48), turn = i*2.1+t/45;
      let x = mix(p.x,s.buddy.x+45*cos(turn),f);
      let y = mix(p.y,s.buddy.y+32*sin(turn),f)-sin(f*PI)*74;
      if (s.song) {
        const w = whalePose(s), q=ease(s.song,i*29+4,i*29+56);
        const tx = i*96-117, ty= -5-19*i;
        x = mix(x,w.x+tx*cos(w.angle)-ty*sin(w.angle),q);
        y = mix(y,w.y+ty*cos(w.angle)+tx*sin(w.angle),q)-187*sin(q*PI);
        if (q===1) {
          const u = ease(s.song-i*29,56,94);
          if (u<1) line(x,y,108*u,c.color,1-u,2);
          glint(x,y,17+11*sin(t/12),"#fffde8",1-ease(s.song,156,210));
        }
      }
      const alpha = (1-s.dark)*(1-ease(s.song,137,168));
      if (alpha) note(x,y,s.song ? 12 : 6+(1-f)*11,c,alpha);
    }
  }
  function bubble(x,y,r,alpha) {
    halo(x,y,r*1.65,"117,243,255",alpha*.26);
    const g = ctx.createRadialGradient(x,y,r*.42,x,y,r);
    g.addColorStop(0,"#baf8ff00"); g.addColorStop(.76,"#78cef31c");
    g.addColorStop(.95,"#c5f9ff7f");g.addColorStop(1,"#77dcfaee");
    disc(x,y,r,g,alpha);
    line(x,y,r,"#e5ffff",alpha,2.3);
    ctx.lineWidth=5;ctx.strokeStyle="#ffffff";
    ctx.beginPath();ctx.arc(x,y,r*.86,3.7,4.28);ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle="#ffc6dc";
    ctx.beginPath();ctx.arc(x,y,r*.89,.37,1.52);ctx.stroke();
    disc(x-r*.18,y-r*.83,3,"white",alpha);
    glint(x+r*.89,y-r*.48,13,"#f7ffff",alpha);
  }
  function pair(s) {
    const t=tickCount, b=s.buddy;
    const intro = 1-ease(t,158,arrival);
    const face = (t<177 || s.song>60 || b.x>cx()+40) ? -1 : player.facing;
    const wing = sin(t/5), h = 46 + 32*intro + 13*ease(s.song,295,382);
    const size = h*(1-.31*s.dark);
    const light = (1-s.dark)*(.85+.12*sin(t/21));
    halo(b.x,b.y,183,"255,150,48",light*.42);
    halo(b.x,b.y,58,"255,187,67",light*.68);
    if (s.grace) line(cx(),cy(),38+4*sin(t/6),"#acfcff",.37+.28*sin(t/4),2);
    stamp(s.animals[wing>0?0:1],b.x,b.y,size*1.2*face,size*(.87+.16*wing),1-.59*s.dark,.13*cos(t/7));
    glint(b.x+face*size*.18,b.y-size*.19,7+sin(t/6)*3,"#fffb9e",light);
    chorus(s);
    ctx.imageSmoothingQuality="high";
    drawMomo({x:0,y:0});
    if (t<pop) bubble(cx(),cy()-4,65+sin(t/8)*3,1);
    if (t>=pop && t<pop+15) line(cx(),cy(),65+(t-pop)*4,"#d3ffff",1-(t-pop)/15,3);
    if (s.song>393) bubble(cx(),cy(),64,ease(s.song,393,407));
  }

  function draw() {
    const s=shared.deep, t=tickCount;
    ctx.save();
    ctx.lineCap="round";
    // Track the plunge close up, then open out to show the path ahead.
    const zoom = 1+.52*(1-ease(t,152,arrival));
    ctx.scale(zoom,zoom);
    ctx.translate(-64*(zoom-1),-clamp(cy()-227,0,222)*(zoom-1)/.52);
    ctx.imageSmoothingQuality="low";
    water(s);
    ctx.translate(-s.camera,0);
    coast(s,-1); coast(s,1);
    Trails.gate();
    for (let i=0;i<shells.length;i++) flowers(s,i);
    whale(s);
    for (const j of jellies) jellyfish(s,j);
    for (const a of s.anglers) angler(s,a);
    drawEffects({x:0,y:0});
    pair(s);
    ctx.restore();
    ctx.save();
    const shade=ctx.createRadialGradient(516,333,235,530,338,665);
    shade.addColorStop(0,"#0c123000");
    shade.addColorStop(1,"#0804219b");
    wash(shade,1-ease(s.song,253,384));
    const fade=ease(s.song,465,510);
    if (fade) wash("#dffff9",fade);
    ctx.restore();
  }
  return {load, map, begin, tick, draw, scripted};
})();
