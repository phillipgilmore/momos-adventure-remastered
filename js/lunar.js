// The surface and the pressure hull share Momo, the cart and the security crew.
// Geometry is evaluated once per simulation tick, even when the display skips a frame.
const Lunar = (() => {
  const floor = 580, ceiling = 92;
  const inverted = [[3690, 4960], [6720, 7910]];
  const belts = [[2230, 3140, floor], [6950, 7490, ceiling]];
  const switches = [{ x: 5620, y: 318, gate: 5980 }, { x: 7640, y: ceiling, gate: 7830 }];
  // left, right, top, optional vertical tide. A drifting shelf is a one-way landing.
  const ridges = [
    [0, 930, 563], [1130, 1600, 454], [2190, 2670, 514],
    [2910, 3230, 407, 57], [3460, 3710, 310, -39], [3950, 4750, 518],
    [4900, 5930, 555], [6140, 6460, 469, 65], [6710, 7140, 381],
    [7390, 8160, 535], [8410, 8700, 526, -90], [9030, 10600, 515]
  ];
  const shelves = [
    [1090, 1200, 470], [1390, 1570, 369], [1830, 1960, 465],
    [3320, 3440, 460], [5240, 5380, 454], [5500, 5740, 318],
    [6210, 6340, 456], [8220, 8350, 462], [8530, 8720, 348], [8950, 9060, 460]
  ];
  const stones = [[1810, 233], [2700, 281], [3270, 182], [6100, 305], [6650, 208], [8500, 285], [8780, 243]];
  // A curtain leaves just enough room for the pillow. The solid strips on the
  // far wall of a gravity bridge do not leave any clearance.
  const lasers = [
    [2460, ceiling, 530], [2830, ceiling, 530],
    [3920, 500, floor, 815], [4270, ceiling, 184, 0, 186, 0], [4620, ceiling, 196, 0, 186, 89],
    [6470, 474, floor, 0, 174, 33], [6920, 510, floor, 830],
    [7140, 142, floor], [7370, 142, floor], [8830, 467, floor, 0, 160, 55]
  ];
  // role, patrol centre, half length, height of feet, period, phase
  const miners = [
    ["rookie", 5530, 241, 555, 353, 35], ["warden", 6980, 217, 214, 344, 66],
    ["rookie", 7770, 165, 535, 363, 18], ["warden", 9590, 162, 304, 292, 0]
  ];
  const staff = [
    ["rookie", 1540, 265, floor, 358, 25], ["warden", 2860, 168, 296, 297, 160],
    ["scientist", 4440, 68, 489, 440, 0], ["scientist", 5640, 222, floor, 406, 35],
    ["warden", 6340, 100, 275, 348, 245], ["scientist", 7255, 42, 496, 382, 37],
    ["rookie", 8620, 214, floor, 410, 58], ["warden", 8950, 210, 252, 376, 20],
    ["scientist", 10010, 0, floor, 1, 0]
  ];
  const x = () => player.x + player.w / 2;
  const feet = () => player.y + player.h;
  function ease(f) {
    const u = clamp(f, 0, 1);
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, f) => a + (b - a) * f;
  const sound = name => playEffect("art/lunar/" + name + ".mp3");
  const map = () => ({width: level.lunar === "surface" ? 10600 : 10400, height: 675});
  const scripted = () => !!shared.lunar?.scene;
  const under = (p, px) => px > p.left - 16 && px < p.right + 16;

  function solid(px, py) {
    const s = shared.lunar;
    if (!s) return false;
    if (s.base && (py >= floor || py < ceiling)) return true;
    return s.land.some(p => px >= p.left && px < p.right && py >= Math.floor(p.top) && py < p.bottom);
  }

  function begin(art, retry) {
    const base = level.lunar === "base";
    const s = shared.lunar = {
      art, base, time: 0, scene: retry ? null : base ? "inspection" : "landing", age: 0,
      land: (base ? shelves : ridges).map(([left, right, y, tide]) =>
        ({left, right, y, top:y, tide, bottom:base || tide ? y + 40 : 675})),
      stones: stones.map(([x, y]) => ({x, y, rest: 0})),
      staff: (base ? staff : miners).map(([role, home, range, ground, period, phase]) =>
        ({role, home, range, ground, period, phase})),
      drills: base ? [] : [{x:5145, y:555, offset:0}, {x:9230, y:515, offset:92}],
      locks: switches.map(p => ({...p, charge: x() > p.gate ? 36 : 0})),
      alarm: 0, flash: 0, spin: 0, boost: true, fired: false, plume: 0, grace: 5, buffer: 0,
      support: null, discovered: x() >= 4100,
      camera: retry ? clamp(x() - 340, 0, collision.width - VIEW_W) : 0,
      zoom: 1, cart: base ? (retry ? 308 : -86) : 9970, fade: 0
    };
    jumpHeld = keys.up;
    updateWorld(s);
    if (!retry) story(s);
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
    const cameras = s.base ? [[912, 206, floor], [1958, 156, floor], [3410, 114, floor],
      [5430, 152, floor], [8270, 145, floor]] : [[5700, 95, 555], [7880, 215, 535]];
    s.beams = cameras.map(([x, range, end]) => ({
      x, y: s.base ? 176 : 202, end, target: x + range * Math.sin(t / 62 + x), radius: 71
    }));
    for (const e of s.staff) {
      const a = (t + e.phase) * 2 * Math.PI / e.period;
      e.x = e.home + e.range * Math.sin(a);
      e.dir = e.range && Math.cos(a) > 0 ? 1 : -1;
      const warden = e.role === "warden";
      const hop = e.role === "rookie" ? Math.max(0, Math.sin(a * 3)) : 0;
      e.y = e.ground - (warden ? 41 * Math.sin(2 * a) : hop * (s.base ? 61 : 169));
      e.pose = hop > .15 || (warden && Math.sin(a * 2) < -.14);
      if (warden) {
        const lens = e.x + e.dir * 43;
        // The guard between the two bulkheads keeps his light inside
        // the lab. The small airlocks on each side are safe to restart in.
        const reach = e.home === 6340 ? 45 : 114;
        s.beams.push({x:lens, y:e.y - (e.pose ? 13 : 47), target:lens + e.dir * reach,
          end:s.base ? floor : e.ground === 214 ? 381 : 515, radius:69, guard:e});
      }
    }
    s.lasers = s.base ? lasers.map(([left, top, bottom, width, period, offset]) => {
      const phase = period ? (t + offset) % period : 0;
      return {left, top, bottom, right:left + (width || 0), on:!period || phase < period * .49,
        warning:period && phase > period - 32};
    }) : [];
    for (const g of s.stones) {
      if (g.rest) g.rest--;
      g.cy = g.y + 14 * Math.sin(g.x + t / 36);
    }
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
      m.downwardForce = -9.35;
      m.squash = -.65;
      s.buffer = 0;
      burst(x(), feet(), "#a9fbff");
      sound("jet");
    }
    if (s.plume > 0) {
      s.plume--;
      addEffect("puff", x() - m.facing * 20, feet(), -m.speed * .35, 2, 5, "#80f2ff");
    }
    // Air braking gives the player a way to set down on a narrow, moving stone.
    if (keys.down && s.grace <= 0) {
      m.speed *= .63;
      m.downwardForce = Math.min(13, Math.max(m.downwardForce + 1.42, 1.8));
    }
    for (const g of s.stones) {
      if (g.rest || Math.hypot(g.x - x(), g.cy - m.y - 24) > 59) continue;
      g.rest = 112;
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
    const grounded = flip ? m.y === ceiling : (s.base && feet() === floor) ||
      s.land.some(p => under(p, x()) && Math.abs(feet() - p.top) < .01);
    s.grace = grounded ? 6 : Math.max(0, s.grace - 1);
    s.buffer = jump ? 6 : Math.max(0, s.buffer - 1);
    m.hidden = grounded && keys.down;
    if (grounded) s.boost = true;
    const run = Number(keys.right) - Number(keys.left);
    const belt = grounded && s.base && belts.find(([l,r,y]) => x() >= l && x() < r && hoovesY(m) === y);
    if (run && !m.hidden) m.facing = run;
    m.speed = m.hidden ? 0 : toward(m.speed, run * level.player.speed, s.base ? 1.3 : grounded ? 1 : .65);
    if (s.buffer && s.grace && !m.hidden) {
      m.downwardForce = flip ? 12 : s.base ? -12 : -9.7;
      s.grace = s.buffer = 0;
      s.support = null;
      m.squash = -.68;
      kickDust([-1, 1]);
    } else if (!s.base) surface(s, jump);
    const dx = m.speed + (belt ? 2.48 : 0);
    m.x = clamp(m.x + dx, 0, (s.base ? 9640 : 10050) - m.w / 2);
    if (!s.base) {
      for (const p of s.land) {
        if (p.tide || feet() <= p.top || !under(p, x())) continue;
        const prev = x() - dx;
        if (!under(p, prev)) {
          m.x = (dx > 0 ? p.left - 16 : p.right + 16) - m.w / 2;
          m.speed = 0;
        }
      }
    } else {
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
    const old = feet();
    m.downwardForce = clamp(m.downwardForce + (flip ? -.41 : s.base ? .41 : .215), -14, 14);
    m.y += m.downwardForce;
    s.support = null;
    const roof = s.base ? ceiling : 24;
    if (m.y < roof) {
      m.y = roof;
      m.downwardForce = 0;
    }
    if (!flip && m.downwardForce >= 0) {
      for (const p of s.land) {
        if (under(p, x()) && old <= p.top + .01 && feet() >= p.top) {
          m.y = p.top - m.h;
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
    if (m.y > VIEW_H) finish("pit");
  }

  const limit = 29;
  function security(s) {
    const px = x(), py = player.y + 28;
    for (const d of s.drills) {
      const dx = Math.abs(d.x - px);
      if (dx < 45 && player.y + (player.hidden ? 26 : 4) < d.tip - dx * .74) return finish("caught");
    }
    const y1 = player.y + (player.hidden && !player.lifted ? 24 : 2);
    const y2 = feet() - (player.hidden && player.lifted ? 24 : 2);
    for (const l of s.lasers) {
      if (l.on && px > l.left - 20 && px < l.right + 20 && y2 > l.top && y1 < l.bottom) return finish("zapped");
    }
    let risk = null;
    for (const b of s.beams) {
      const f = (py - b.y) / (b.end - b.y);
      b.sees = !player.hidden && f > 0 && f < 1 && Math.abs(px - lerp(b.x, b.target, f)) < b.radius * f + 12;
      if (b.sees) risk = "spotted";
    }
    for (const e of s.staff) {
      const dx = (px - e.x) * e.dir;
      e.sees = !player.hidden && Math.abs(py - e.y + 46) < 68 && dx > -45 &&
        dx < (e.role === "scientist" ? 156 : 81);
      if (e.sees) risk = "netted";
    }
    if (risk && !s.alarm && !s.flash) {
      sound("scan");
      s.flash = 46;
    }
    if (s.flash) s.flash--;
    s.alarm = clamp(s.alarm + (risk ? 1 : player.hidden ? -3 : -1), 0, limit);
    if (s.alarm >= limit) finish(risk);
  }

  // Only safe, stationary ground can be a return point. Passing a locked door
  // also commits its state so the next retry keeps a route back open.
  function checkpoint(s) {
    if (player.downwardForce || player.lifted || s.alarm || endState) return;
    const stops = s.base ? [590, 2220, 3635, 5060, 6060, 6650, 8000, 9430] : [1280, 2350, 4140, 5890, 7460, 9100];
    for (const at of stops) {
      if (x() < at || at <= (savedSpot?.spot[0] || 0)) continue;
      const y = s.base ? floor : s.land.find(p => under(p, at)).y;
      savedSpot = {level:levelId, spot:[at, at - player.w / 2, y - player.h]};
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
      if (t === 14) sound("reveal");
      const q = f(7, 86) - f(151, 78);
      s.camera = lerp(s.start, 5000, q);
      s.zoom = 1 + q * .15;
      if (t >= 231) resume();
    } else if (s.scene === "dispatch") {
      const q = f(6, 45);
      if (t === 43) sound("cart");
      s.cart = 9970 + 420 * f(50, 92);
      s.camera = lerp(s.start, 9510, f(0, 45));
      s.zoom = 1 + .22 * f(0, 44);
      place(lerp(s.px, s.cart, q), 515 - 66 * q - 100 * Math.sin(q * Math.PI));
      m.hidden = true;
      s.spin = Math.PI * 2 * q;
      s.fade = f(117, 32);
      if (t >= 155) finish("win");
    } else if (s.scene === "inspection") {
      if (t === 1) sound("cart");
      if (t === 79) sound("scan");
      if (t === 121) sound("lock");
      s.fade = 1 - f(0, 24);
      s.cart = lerp(-86, 308, f(0, 72));
      const q = f(144, 52);
      m.hidden = t < 145;
      s.zoom = 1 + .58 * (f(28, 58) - f(126, 78));
      s.camera = 174 * f(158, 55);
      s.spin = Math.PI * 2 * q;
      place(s.cart + 206 * q, 514 + 66 * q - 119 * Math.sin(q * Math.PI));
      m.downwardForce = q > 0 && q < 1 ? -1 : 0;
      if (t === 196) m.squash = 1;
      if (t >= 213) resume();
    } else if (s.scene === "resonance") {
      // A dead stone for the researcher. Two matching signatures for Momo.
      if (t === 1) sound("scan");
      if (t === 69) sound("echo");
      if (t === 146) burst(9790, 345, "#ffe8b7", 28);
      if (t === 260) sound("cart");
      const q = f(184, 59);
      s.camera = lerp(s.start, 9310, f(0, 48));
      s.zoom = 1 + .22 * (f(14, 68) - f(210, 65));
      s.drop = f(263, 86) * 314;
      place(lerp(s.px, 9790, q), floor - 131 * Math.sin(q * Math.PI) + s.drop);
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
      security(s);
      if (endState) return;
      checkpoint(s);
      const goal = clamp(x() - 340, 0, collision.width - VIEW_W);
      s.camera += (goal - s.camera) * .128;
      if (!s.base && !s.discovered && x() >= 4100 && s.support) {
        s.discovered = true;
        startScene(s, "discovery");
      } else if (!s.base && Math.abs(x() - s.cart) <= 98 && player.hidden) {
        startScene(s, "dispatch");
      } else if (s.base && x() >= 9520 && feet() === floor) startScene(s, "resonance");
    }
    animateMomo();
  }

  return {map, solid, begin, scripted, tick, floor, ceiling, belts, inverted, ease, limit};
})();
