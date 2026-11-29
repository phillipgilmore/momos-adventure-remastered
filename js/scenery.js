// Scenery that moves. Each level's painting is a still picture; this draws the living parts over it every
// frame: lava that roils, water that laps, stars that pulse, rubies that glint, embers, snow, and steam.
//
// A level lists what it wants in levels.js, under `alive`: the name of a recipe below, or [name, changes]
// to adjust one. It is all for show: nothing here can catch Momo or get in her way.
//
// Nothing is remembered from one frame to the next. Where a thing is depends only on the time (tickCount)
// and on which thing it is, so every layer is a short loop with no state to keep in step.

const TAU = Math.PI * 2;
const CELL_KINDS = { open: EMPTY, solid: SOLID, pit: PIT, exit: EXIT, blue: BLUE_EXIT, ice: ICE };

// A repeatable random number from 0 to 1 for the n-th thing. The same n always gives the same number.
function chance(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function between(range, n) {
  return range[0] + (range[1] - range[0]) * chance(n);
}

function pick(list, n) {
  return list[Math.min(list.length - 1, Math.floor(chance(n) * list.length))];
}

function frac(value) {
  return value - Math.floor(value);
}

function wrap(value, size) {
  return ((value % size) + size) % size;
}

// "#ff9a28" as "255, 154, 40", the form halo() wants.
function rgbOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) + ", " + ((n >> 8) & 255) + ", " + (n & 255);
}

// ---------------------------------------------------------------- what gets drawn

const softSprites = {};

// A round patch of one colour that fades out to nothing at its edge, drawn once and kept.
// `body` is how far out from the middle it stays strong: small for a glow, large for a puff of smoke.
function softSprite(color, body) {
  const key = color + "/" + body;
  if (!softSprites[key]) {
    const sprite = softSprites[key] = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const spriteCtx = sprite.getContext("2d");
    const grad = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(" + color + ", 1)");
    grad.addColorStop(body, "rgba(" + color + ", " + (body > 0.5 ? 0.85 : 0.45) + ")");
    grad.addColorStop(1, "rgba(" + color + ", 0)");
    spriteCtx.fillStyle = grad;
    spriteCtx.fillRect(0, 0, 64, 64);
  }
  return softSprites[key];
}

// A soft round glow, added to the picture as light. `color` is "r, g, b".
function halo(x, y, radius, color, alpha) {
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(softSprite(color, 0.35), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalCompositeOperation = "source-over";
}

// A puff of steam or smoke: soft at the edge, but it covers what is behind it.
function puff(x, y, radius, color, alpha) {
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(softSprite(color, 0.62), x - radius, y - radius, radius * 2, radius * 2);
}

// A four-pointed twinkle, the same shape as the ones painted into the levels.
function glint(x, y, size, color, alpha) {
  const waist = size * 0.16;
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + waist, y - waist);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + waist, y + waist);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - waist, y + waist);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - waist, y - waist);
  ctx.fill();
}

function disc(x, y, radius, color, alpha) {
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

// A bubble like the ones Momo blows under water.
function ring(x, y, radius, alpha) {
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  if (radius > 3) disc(x - radius * 0.35, y - radius * 0.38, radius * 0.22, "#ffffff", alpha);
}

// A tongue of flame standing on (x, base): `lean` is how far its tip is blown to one side.
function tongue(x, base, height, half, lean) {
  ctx.beginPath();
  ctx.moveTo(x - half, base);
  ctx.bezierCurveTo(x - half * 1.1, base - height * 0.45, x + lean * 0.3 - half * 0.25, base - height * 0.7,
    x + lean, base - height);
  ctx.bezierCurveTo(x + lean * 0.4 + half * 0.55, base - height * 0.62, x + half * 1.1, base - height * 0.35,
    x + half, base);
  ctx.fill();
}

// A shape with corners, turned by `angle` around (x, y). `points` are [across, down] pairs.
function turned(x, y, angle, points) {
  const c = Math.cos(angle), s = Math.sin(angle);
  ctx.beginPath();
  points.forEach(function (p) { ctx.lineTo(x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c); });
  ctx.closePath();
}

// ---------------------------------------------------------------- reading the level

let pools = {};      // what findPools has already worked out for this level
let probe = null;    // a one-pixel canvas for looking at the colour of the painting

// Every patch of one kind of cell that hangs together: a pool of lava, a gap full of water, a fireball.
// Each is { x, w, top, tip, ys }: its left edge and width, its highest point and where along it that is,
// and the height of its surface every four pixels along. Patches are traced on a grid of four-pixel squares.
function findPools(kind) {
  if (pools[kind]) return pools[kind];
  const cols = Math.floor(collision.width / 4), rows = Math.floor(collision.height / 4);
  const seen = new Uint8Array(cols * rows);
  const isKind = function (i, j) { return collision.cells[(j * 4 + 2) * collision.width + i * 4 + 2] === kind; };
  const found = [];
  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] || !isKind(start % cols, Math.floor(start / cols))) continue;
    // Spread from this square to every square joined to it, noting the highest one in each column.
    const tops = {};
    let left = cols, right = 0;
    const todo = [start];
    seen[start] = 1;
    while (todo.length) {
      const at = todo.pop(), i = at % cols, j = (at - i) / cols;
      if (!(tops[i] <= j)) tops[i] = j;
      left = Math.min(left, i);
      right = Math.max(right, i);
      [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].forEach(function (next) {
        const index = next[1] * cols + next[0];
        if (next[0] < 0 || next[0] >= cols || next[1] < 0 || next[1] >= rows || seen[index]) return;
        if (!isKind(next[0], next[1])) return;
        seen[index] = 1;
        todo.push(index);
      });
    }
    const exactTop = function (i) {
      let y = tops[i] * 4 + 2;
      while (cellAt(i * 4 + 2, y - 1) === kind) y -= 1;
      return y;
    };
    // Leave off the ends that run in under an overhang, where there is no surface to see.
    const covered = function (i) {
      const x = i * 4 + 2, y = exactTop(i);
      return cellAt(x, y - 2) !== EMPTY || cellAt(x, y - 8) !== EMPTY || cellAt(x, y - 14) !== EMPTY;
    };
    while (left < right && covered(left)) left += 1;
    while (right > left && covered(right)) right -= 1;
    const pool = { x: left * 4 + 2, w: (right - left + 1) * 4, ys: [] };
    for (let i = left; i <= right; i += 1) pool.ys.push(exactTop(i));
    pool.top = Math.min.apply(null, pool.ys);
    pool.tip = pool.x + pool.ys.indexOf(pool.top) * 4;
    found.push(pool);
  }
  pools[kind] = found;
  return found;
}

function heightAt(pool, x) {
  return pool.ys[clamp(Math.floor((x - pool.x) / 4), 0, pool.ys.length - 1)];
}

// The pools a recipe is about: of one kind of cell (`of`), lying wholly below `from`, and no narrower or
// wider than `wide`. Or, instead of pools, one level `line` drawn by hand: [from x, to x, height].
function poolsFor(recipe) {
  if (recipe.line) {
    const ys = [];
    for (let x = recipe.line[0]; x < recipe.line[1]; x += 4) ys.push(recipe.line[2]);
    return [{ x: recipe.line[0], w: ys.length * 4, top: recipe.line[2], tip: recipe.line[0], ys: ys }];
  }
  const wide = recipe.wide || [40, 1200];
  return findPools(CELL_KINDS[recipe.of]).filter(function (pool) {
    return pool.w >= wide[0] && pool.w <= wide[1] && pool.top >= recipe.from;
  });
}

// Is the painting dark at this spot: night sky, and not a cloud, a tree, or a planet?
function paintedDark(x, y) {
  if (!probe) {
    probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    probe = probe.getContext("2d", { willReadFrequently: true });
  }
  probe.drawImage(artImage, Math.floor(x), Math.floor(y), 1, 1, 0, 0, 1, 1);
  const p = probe.getImageData(0, 0, 1, 1).data;
  return p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11 < 95;
}

// ---------------------------------------------------------------- twinkles: things that stay put and flash

// Glints and stars. They are scattered over one kind of cell (`on`), `per` of them to every 100 x 100
// pixels of it, inside `box` when there is one. Or they sit exactly at `spots`.
function makeTwinkles(r) {
  const places = [];
  if (r.spots) {
    r.spots.forEach(function (spot) { places.push([spot[0], spot[1]]); });
  } else {
    const box = r.box || [0, 0, Infinity, Infinity];
    const x0 = box[0], y0 = box[1];
    const w = Math.min(box[2], collision.width) - x0, h = Math.min(box[3], collision.height) - y0;
    const tries = Math.round(r.per * w * h / 10000);
    for (let n = 0; n < tries; n += 1) {
      const x = x0 + chance(r.seed + n * 3) * w, y = y0 + chance(r.seed + n * 3 + 1) * h;
      if (cellAt(x, y) === CELL_KINDS[r.on] && (!r.dark || paintedDark(x, y))) places.push([x, y]);
    }
  }
  return {
    glow: r.glow && rgbOf(r.glow),
    spots: places.map(function (place, i) {
      const n = r.seed + i * 5;
      return { x: place[0], y: place[1], size: between(r.size, n), color: pick(r.colors, n + 1),
        every: between(r.every, n + 2), phase: chance(n + 3) };
    })
  };
}

function drawTwinkles(layer, view, t) {
  const r = layer.recipe;
  layer.spots.forEach(function (s) {
    const x = s.x - view.x, y = s.y - view.y;
    if (x < -20 || x > view.w + 20 || y < -20 || y > view.h + 20) return;
    const wave = Math.sin((t / s.every + s.phase) * TAU);
    // Steady ones swell and fade like a star. The others are dark most of the time and flash, like a gem.
    const lit = r.steady ? 0.5 + 0.5 * wave : Math.pow(Math.max(0, wave), 6);
    if (lit < 0.03) return;
    if (layer.glow) halo(x, y, s.size * 2.4, layer.glow, 0.5 * lit);
    glint(x, y, s.size * (0.4 + 0.6 * lit), s.color, lit);
  });
}

// ---------------------------------------------------------------- drifters: things in the air or the water

// How each kind of drifter is drawn. `m` is the mote, `a` how solid it is, 0 to 1, `t` the time.
const MOTES = {
  dot: function (x, y, m, a) {
    disc(x, y, m.size, m.color, a);
  },
  glow: function (x, y, m, a) {
    halo(x, y, m.size * 4.5, m.glow, a * 0.7);
    disc(x, y, m.size, m.color, a);
  },
  bubble: function (x, y, m, a) {
    ring(x, y, m.size, a);
  },
  confetti: function (x, y, m, a, t) {
    ctx.globalAlpha = a;
    ctx.fillStyle = m.color;
    // A scrap of paper tumbling: it turns, and thins to nothing as it flips edge-on.
    const thin = m.size * 0.5 * Math.cos(t * m.swing * 3 + m.phase * TAU);
    turned(x, y, t * m.swing + m.phase * TAU, [[-m.size, -thin], [m.size, -thin], [m.size, thin], [-m.size, thin]]);
    ctx.fill();
  },
  leaf: function (x, y, m, a, t) {
    ctx.globalAlpha = a;
    ctx.fillStyle = m.color;
    const s = m.size;
    turned(x, y, Math.sin(t * m.swing + m.phase * TAU) * 1.1 + m.phase * TAU,
      [[-s, 0], [-s * 0.35, -s * 0.42], [s * 0.4, -s * 0.36], [s, 0], [s * 0.4, s * 0.36], [-s * 0.35, s * 0.42]]);
    ctx.fill();
  },
  rain: function (x, y, m, a) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - m.vx * m.size * 0.1, y - m.vy * m.size * 0.1);
    ctx.stroke();
  }
};

// `count` motes to a screenful, each with its own speed, size and colour.
function makeDrifters(r) {
  const motes = [];
  for (let i = 0; i < r.count; i += 1) {
    const n = r.seed + i * 11;
    const color = pick(r.colors, n + 4);
    motes.push({ x: chance(n), y: chance(n + 1), vx: between(r.vx, n + 2), vy: between(r.vy, n + 3), color: color,
      glow: rgbOf(color), size: between(r.size, n + 5), phase: chance(n + 6), swing: 0.012 + 0.02 * chance(n + 7) });
  }
  return { motes: motes };
}

function drawDrifters(layer, view, t) {
  const r = layer.recipe;
  const pad = 40;
  const w = view.w + pad * 2, h = view.h + pad * 2;
  const box = r.box || [-Infinity, -Infinity, Infinity, Infinity];
  const fade = r.fade || 30;
  layer.motes.forEach(function (m) {
    // Every mote keeps to its own path through the level. The screen is a window onto a field of them
    // that repeats, so there is always the same number in view.
    const wx = view.x - pad + wrap(m.x * w + m.vx * t - (view.x - pad), w) +
      Math.sin(t * m.swing + m.phase * TAU) * r.sway;
    const wy = view.y - pad + wrap(m.y * h + m.vy * t - (view.y - pad), h) +
      Math.cos(t * m.swing * 0.7 + m.phase * 9) * (r.bob || 0);
    if (wx < box[0] || wx > box[2] || wy < box[1] || wy > box[3]) return;
    if (r.on && cellAt(wx, wy) !== CELL_KINDS[r.on]) return;
    // Fade in and out at the edges of the part of the level they belong to, and flicker if they glow.
    let alpha = r.alpha * Math.min(1, (wx - box[0]) / fade, (box[2] - wx) / fade, (wy - box[1]) / fade,
      (box[3] - wy) / fade);
    if (r.blink) alpha *= 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin((t / (r.blink * (0.6 + m.phase)) + m.phase) * TAU), 2);
    MOTES[r.shape](wx - view.x, wy - view.y, m, alpha, t);
  });
}

// ---------------------------------------------------------------- liquids: lava, water, and goo

// One pass over every pool of a liquid: its glow, the swell of its surface, the lines of light that run
// along it, bubbles that swell and pop, and things that rise off it. A recipe uses the parts it wants.
function makeLiquid(r) {
  return { pools: poolsFor(r), glow: r.glow && rgbOf(r.glow) };
}

function drawLiquid(layer, view, t) {
  const r = layer.recipe;
  layer.pools.forEach(function (s, si) {
    if (s.x + s.w < view.x - 100 || s.x > view.x + view.w + 100) return;
    const seed = r.seed + si * 97;
    const sx = function (x) { return x - view.x; };
    const sy = function (x) { return heightAt(s, x) - view.y; };

    if (r.glow) {
      for (let x = s.x + 16; x < s.x + s.w; x += 60) {
        halo(sx(x), sy(x), r.glowSize * (1 + 0.08 * Math.sin(t / 23 + x)), layer.glow,
          r.glowAlpha * (0.7 + 0.3 * Math.sin(t / 31 + x * 0.7)));
      }
    }

    // The surface heaving: soft blobs of colour that slide along it and swell.
    if (r.swell) {
      for (let i = 0; i * 36 < s.w - 12; i += 1) {
        const x = clamp(s.x + 12 + i * 36 + Math.sin(t / 8 + i * 0.9) * 12, s.x + 4, s.x + s.w - 4);
        const size = 11 + Math.sin(t / 6 + i * 1.4) * 6;
        ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t / 4 + i);
        ctx.fillStyle = r.swell[i % r.swell.length];
        ctx.beginPath();
        ctx.ellipse(sx(x), sy(x) + 5, size, 5 + size * 0.18, 0, 0, TAU);
        ctx.fill();
      }
    }

    // Lines of light that ripple along the surface, and a little way under it.
    (r.crest || []).forEach(function (line) {
      ctx.globalAlpha = line.alpha;
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.width;
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.beginPath();
      const from = Math.max(0, Math.floor((view.x - s.x) / 4) - 2);
      const to = Math.min(s.ys.length, Math.ceil((view.x + view.w - s.x) / 4) + 2);
      for (let j = from; j < to; j += 1) {
        const x = s.x + j * 4;
        ctx.lineTo(sx(x), s.ys[j] - view.y + line.drop +
          line.amp * (Math.sin(x * 0.05 + t * line.speed) + 0.5 * Math.sin(x * 0.11 - t * line.speed * 1.7)));
      }
      ctx.stroke();
    });

    // Bubbles that swell up out of the surface, burst, and come up again somewhere else.
    if (r.pops) {
      for (let k = 0; k * r.pops.every < s.w; k += 1) {
        const n = seed + k * 13;
        const turn = t / between(r.pops.period, n) + chance(n + 1);
        const age = frac(turn);
        const x = s.x + 8 + chance(n + 2 + Math.floor(turn) * 7) * (s.w - 16);
        const size = between(r.pops.size, n + 3);
        const px = sx(x), py = sy(x);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = r.pops.stroke;
        ctx.beginPath();
        if (age < 0.8) {
          const grown = size * Math.sin(age / 0.8 * Math.PI / 2);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = pick(r.pops.fill, n + 4);
          ctx.ellipse(px, py - grown * 0.25, grown * 1.1, grown * 0.85, 0, 0, TAU);
          ctx.fill();
        } else {
          const burst = (age - 0.8) / 0.2;
          ctx.globalAlpha = 1 - burst;
          ctx.ellipse(px, py - size * 0.25, size * (1.1 + burst * 0.9), size * (0.85 + burst * 0.5), 0, 0, TAU);
        }
        ctx.stroke();
      }
    }

    // Things that rise off the surface and fade: sparks, bubbles, mist.
    if (r.risers) {
      for (let k = 0; k * r.risers.every < s.w; k += 1) {
        const n = seed + 500 + k * 17;
        const turn = t / between(r.risers.period, n) + chance(n + 1);
        const age = frac(turn);
        // They come up anywhere along the surface, or out of its highest point if the recipe says `tip`.
        const where = chance(n + 2 + Math.floor(turn) * 5);
        const home = r.risers.tip ? s.tip + (where - 0.5) * 16 : s.x + 6 + where * (s.w - 12);
        const size = between(r.risers.size, n + 3);
        // Most drift up, wavering. Ones thrown in an `arc` fly out to one side and fall back.
        const out = r.risers.arc ? (chance(n + 5 + Math.floor(turn) * 3) - 0.5) * 2 : Math.sin(age * 7 + n);
        const up = r.risers.arc ? 4 * age * (1 - age) * (0.5 + 0.5 * chance(n + 6 + Math.floor(turn))) : age;
        const px = sx(home) + out * r.risers.sway * age;
        const py = sy(home) - r.risers.rise * up;
        const alpha = r.risers.alpha * Math.min(1, age * 8) * (1 - age);
        const color = pick(r.risers.colors, n + 4);
        if (r.risers.shape === "bubble") ring(px, py, size, alpha);
        else if (r.risers.shape === "mist") halo(px, py, size * (1 + age * 1.5), rgbOf(color), alpha);
        else MOTES.glow(px, py, { size: size, color: color, glow: rgbOf(color) }, alpha);
      }
    }

    // Chips of ice bobbing on the water.
    if (r.floats) {
      for (let k = 0; (k + 1) * r.floats.every < s.w; k += 1) {
        const n = seed + 900 + k * 19;
        const x = s.x + (k + 0.3 + 0.6 * chance(n)) * r.floats.every + Math.sin(t / 240 + n) * 10;
        const half = between(r.floats.size, n + 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#f4fbff";
        ctx.strokeStyle = "#9fc0f0";
        ctx.lineWidth = 1.2;
        turned(sx(x), sy(x) + 1 + Math.sin(t / 36 + n) * 1.6, Math.sin(t / 52 + n * 3) * 0.14,
          [[-half, -half * 0.45], [half * 0.7, -half * 0.55], [half, half * 0.3], [-half * 0.8, half * 0.45]]);
        ctx.fill();
        ctx.stroke();
      }
    }
  });
}

// ---------------------------------------------------------------- flames along a surface

function makeFlames(r) {
  return { pools: poolsFor(r) };
}

function drawFlames(layer, view, t) {
  const r = layer.recipe;
  layer.pools.forEach(function (s, si) {
    if (s.x + s.w < view.x - 60 || s.x > view.x + view.w + 60) return;
    for (let k = 0; (k + 0.5) * r.every < s.w; k += 1) {
      const n = r.seed + si * 71 + k * 7;
      const x = s.x + (k + 0.2 + 0.6 * chance(n)) * r.every;
      if (x < view.x - 60 || x > view.x + view.w + 60) continue;
      // Each tongue grows and shrinks and is blown about in its own time.
      const height = between(r.height, n + 1) * (0.78 + 0.2 * Math.sin(t * 0.17 + n) + 0.1 * Math.sin(t * 0.41 + n * 3));
      const half = height * r.slim;
      const lean = half * (0.9 * Math.sin(t * 0.06 + n * 5) + 0.35 * Math.sin(t * 0.23 + n * 11));
      const base = heightAt(s, x) - view.y + 4;
      ctx.globalAlpha = r.alpha;
      ctx.fillStyle = r.colors[0];
      tongue(x - view.x, base, height, half, lean);
      ctx.fillStyle = r.colors[1];
      tongue(x - view.x, base, height * 0.58, half * 0.55, lean * 0.6);
    }
  });
}

// ---------------------------------------------------------------- plumes of steam and smoke

// Puffs that rise from the middle of each pool of a liquid, or from `spots`, growing and thinning as they go.
function makePlumes(r) {
  const sources = r.spots || poolsFor(r).map(function (s) {
    const x = s.x + s.w / 2;
    return [x, heightAt(s, x)];
  });
  return { sources: sources, colors: r.colors.map(rgbOf) };
}

function drawPlumes(layer, view, t) {
  const r = layer.recipe;
  layer.sources.forEach(function (source, si) {
    if (source[0] < view.x - 200 || source[0] > view.x + view.w + 200) return;
    // Puffs are let go one after another. The newest is number `newest`; the j-th before it is that much older.
    const turn = t * r.puffs / r.period + si * 0.37;
    const newest = Math.floor(turn);
    for (let j = r.puffs - 1; j >= 0; j -= 1) {
      const age = (j + frac(turn)) / r.puffs;
      const n = r.seed + si * 131 + (newest - j) * 3;
      const x = source[0] + (chance(n) - 0.5) * r.spread * (0.4 + age * 1.6) + r.lean * age +
        Math.sin(age * 5 + n) * 7 * age - view.x;
      const y = source[1] - r.rise * age - view.y;
      const radius = r.size[0] + (r.size[1] - r.size[0]) * Math.sqrt(age);
      const alpha = r.alpha * Math.min(1, age * 6) * Math.pow(1 - age, 1.3);
      puff(x, y, radius, layer.colors[0], alpha);
      puff(x - radius * 0.2, y - radius * 0.22, radius * 0.68, layer.colors[1], alpha * 0.8);   // its lit side
    }
  });
}

// ---------------------------------------------------------------- fireballs and beacons

// The fireballs that hang in the sky on the Moon and the Sun are small pits. They flicker and spit sparks.
function makeFireballs(r) {
  return {
    glow: rgbOf(r.glow),
    balls: poolsFor(r).map(function (s) {
      const x = s.x + s.w / 2 - 2;
      return { x: x, y: heightAt(s, x) + s.w / 2, r: s.w / 2 };
    })
  };
}

function drawFireballs(layer, view, t) {
  const r = layer.recipe;
  layer.balls.forEach(function (ball, i) {
    const x = ball.x - view.x, y = ball.y - view.y;
    if (x < -80 || x > view.w + 80 || y < -80 || y > view.h + 80) return;
    const flicker = 0.75 + 0.25 * Math.sin(t / 7 + i * 2.1) * Math.sin(t / 3.1 + i);
    halo(x, y, ball.r * (2.4 + 0.3 * Math.sin(t / 19 + i)), layer.glow, r.alpha * flicker);
    for (let k = 0; k < r.sparks; k += 1) {
      const n = r.seed + i * 41 + k * 9;
      const turn = t / between([34, 70], n) + chance(n + 1);
      const age = frac(turn);
      const angle = chance(n + 2 + Math.floor(turn) * 3) * TAU;
      const out = ball.r * (0.8 + 1.5 * age);
      disc(x + Math.cos(angle) * out, y + Math.sin(angle) * out - age * age * 12, 2.2 * (1 - age * 0.6),
        pick(r.colors, n + 3), 1 - age);
    }
  });
}

// A light that breathes: the sun, the moon, a door full of light. `spots` are [x, y, radius].
function makeBeacons(r) {
  return { glow: rgbOf(r.color) };
}

function drawBeacons(layer, view, t) {
  const r = layer.recipe;
  r.spots.forEach(function (spot, i) {
    const x = spot[0] - view.x, y = spot[1] - view.y;
    if (x < -spot[2] * 1.2 || x > view.w + spot[2] * 1.2) return;
    const wave = Math.sin((t / r.every + i * 0.3) * TAU);
    halo(x, y, spot[2] * (1 + 0.06 * wave), layer.glow, r.alpha * (0.6 + 0.4 * wave));
  });
}

// ---------------------------------------------------------------- flyers

// A pterosaur seen from the side, flying to the right. `lift` is where its wings are in their beat:
// 1 is high over its back, -1 down under its belly. With no `look.ink` it is a flat shape, a long way off.
function pterosaur(x, y, size, facing, lift, look, alpha) {
  const part = function (color, points) {
    ctx.beginPath();
    points.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (look.ink) ctx.stroke();
  };
  // A wing is two bones and the skin behind them, from its shoulder out to its tip and back to its hip.
  // The outer bone trails the inner one, so the wing bends as it beats.
  const wing = function (color, raise) {
    const inner = raise * 1.1, outer = raise * 0.85;
    const wx = 10 - 10 * Math.cos(inner), wy = -3 - 26 * Math.sin(inner);
    const tx = wx - 4 - 22 * Math.cos(outer), ty = wy - 46 * Math.sin(outer);
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(wx, wy);
    ctx.lineTo(tx, ty);
    ctx.quadraticCurveTo((tx - 14) / 2 + (wx - tx) * 0.3, (ty + 3) / 2 + (wy - ty) * 0.3, -14, 3);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (look.ink) ctx.stroke();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = look.ink || look.body;
  ctx.translate(7, -2);
  wing(look.far, lift * 0.85 + 0.14);                                  // the wing on its far side
  ctx.translate(-7, 2);
  part(look.body, [[-15, 0], [-36, 5], [-15, 6]]);                     // its legs, trailing
  part(look.crest, [[21, -14], [1, -25], [17, -7]]);                   // the crest on the back of its head
  part(look.beak, [[27, -14], [58, -6], [27, -5]]);
  // Its neck, body and head are one shape: all three in ink first, a little bigger, then all three in colour.
  const trunk = [
    function () { ctx.moveTo(5, -5); ctx.lineTo(19, -14); ctx.lineTo(25, -6); ctx.lineTo(11, 4); ctx.closePath(); },
    function () { ctx.ellipse(-3, 1.5, 15, 6.5, 0.1, 0, TAU); },
    function () { ctx.ellipse(24, -10, 7, 5.2, 0, 0, TAU); }];
  ctx.lineWidth = 4.4;
  ctx.fillStyle = look.body;
  [look.ink, look.body].forEach(function (color, colouring) {
    if (!color) return;
    trunk.forEach(function (shape) {
      ctx.beginPath();
      shape();
      if (colouring) ctx.fill(); else ctx.stroke();
    });
  });
  ctx.lineWidth = 2.2;
  if (look.ink) {
    ctx.beginPath();
    ctx.arc(26, -11, 1.5, 0, TAU);
    ctx.fillStyle = look.ink;
    ctx.fill();
  }
  wing(look.wing, lift);
  ctx.restore();
}

// How clear the sky is around a flyer at (x, y) that reaches `body` from its middle, from 0 to 1: 0 while
// ground or cloud is touching it, 1 once that is 40 pixels off. Flyers a long way off fade out as they come
// up to something, and so pass behind it. They keep clear of the ground below them by the height of the
// tallest plants painted on it, 100 pixels, so they pass behind those too.
function clearSky(x, y, body) {
  let clear = body + 40;
  for (let d = 0; d < clear; d += 4) {
    for (let row = y - body * 1.5; row < y + body; row += body) {
      if (cellAt(x + d, row) !== EMPTY || cellAt(x - d, row) !== EMPTY) clear = d;
    }
  }
  let under = 0;
  while (under < 140 && cellAt(x, y + under) === EMPTY) under += 8;
  return clamp((clear - body) / 40, 0, 1) * clamp((under - 100) / 40, 0, 1);
}

// `count` flyers to every `lap` of the level, each with its own height, speed and size.
function makeFlyers(r) {
  const flyers = [];
  for (let i = 0; i < r.count; i += 1) {
    const n = r.seed + i * 13;
    flyers.push({ x: chance(n) * r.lap, y: between(r.high, n + 1), size: between(r.size, n + 2),
      speed: between(r.speed, n + 3) * (chance(n + 4) < 0.5 ? -1 : 1), phase: chance(n + 5) * TAU,
      look: r.far ? { body: r.far, wing: r.far, far: r.far, crest: r.far, beak: r.far } : pick(r.looks, n + 6) });
  }
  return { flyers: flyers };
}

function drawFlyers(layer, view, t) {
  const r = layer.recipe;
  const pad = 140;
  layer.flyers.forEach(function (f) {
    // Each one crosses the level and comes round again a lap later, so for long spells the sky is empty.
    const x = view.x - pad + wrap(f.x + f.speed * t - (view.x - pad), r.lap);
    if (x > view.x + view.w + pad) return;
    const y = f.y + Math.sin(t / 110 + f.phase) * 16;
    let alpha = r.alpha;
    if (r.far) {
      const body = 34 * f.size;
      alpha *= clearSky(x, y, body);
      (r.behind || []).forEach(function (span) {
        alpha *= clamp((Math.max(span[0] - x, x - span[1]) - body) / 40, 0, 1);
      });
    }
    if (alpha < 0.02) return;
    // It beats its wings for a while, then holds them up and glides.
    const beating = clamp(0.5 + 1.6 * Math.sin(t / 170 + f.phase * 3), 0, 1);
    const beat = Math.sin(t * 0.14 + f.phase);
    pterosaur(x - view.x, y - view.y + beat * beating * 3 * f.size, f.size, f.speed < 0 ? -1 : 1,
      0.7 + beating * (0.85 * beat - 0.45), f.look, alpha);
  });
}

// ---------------------------------------------------------------- the recipes

const LAYERS = {
  twinkle: { make: makeTwinkles, draw: drawTwinkles },
  drift: { make: makeDrifters, draw: drawDrifters },
  liquid: { make: makeLiquid, draw: drawLiquid },
  flames: { make: makeFlames, draw: drawFlames },
  plume: { make: makePlumes, draw: drawPlumes },
  fireballs: { make: makeFireballs, draw: drawFireballs },
  beacon: { make: makeBeacons, draw: drawBeacons },
  flyers: { make: makeFlyers, draw: drawFlyers }
};

const EMBER_COLORS = ["#ffd23c", "#ff9a3c", "#fff0a0"];
const MAGMA = {
  layer: "liquid", of: "pit", from: 300,
  glow: "#ff7828", glowSize: 70, glowAlpha: 0.22,
  swell: ["#ffb14a", "#ff5a12"],
  crest: [{ color: "#ffe45c", alpha: 0.6, width: 2.5, amp: 1.6, speed: 0.06, drop: 3 }],
  pops: { every: 34, size: [5, 11], period: [70, 150], fill: ["#ff9a28", "#ffe45c"], stroke: "#ffe45c" }
};

// Speeds are in pixels a tick, times in ticks: 60 ticks to the second.
const ALIVE = {
  // Twinkles. `on` is the kind of cell they sit on, `per` how many to every 100 x 100 pixels of it,
  // `every` how long between one flash and the next.
  glints: { layer: "twinkle", on: "solid", per: 0.8, size: [5, 11], colors: ["#ffffff", "#ffd9e2"],
    every: [150, 420], glow: "#ffffff" },
  // Stars only go where the painting is dark (`dark`), so none land on a cloud or a planet.
  stars: { layer: "twinkle", on: "open", dark: true, steady: true, per: 0.55, size: [3, 7],
    colors: ["#ffffff", "#cfe4ff", "#fff2b0"], every: [70, 210] },
  // Light on the water of a way out, and sunlight on the sea far off.
  shimmer: { layer: "twinkle", on: "exit", per: 2.4, size: [4, 9], colors: ["#ffffff", "#d8ffff"],
    every: [90, 260] },
  glitter: { layer: "twinkle", on: "open", per: 1.1, size: [3, 6], colors: ["#ffffff"], every: [50, 150] },

  // Drifters. `count` to a screenful. `on` hides them where the level is not that kind of cell, so sparks
  // pass behind rock. `box` keeps them to one part of the level: [left, top, right, bottom].
  // Fluff on the breeze, low over the grass.
  pollen: { layer: "drift", shape: "dot", count: 30, colors: ["#fffbe0", "#ffffff"], size: [1.4, 2.8],
    vx: [0.15, 0.5], vy: [-0.22, 0.06], sway: 12, bob: 8, alpha: 0.8, on: "open", box: [0, 330, Infinity, 675],
    fade: 120 },
  snow: { layer: "drift", shape: "dot", count: 60, colors: ["#ffffff"], size: [1.4, 3.4],
    vx: [-0.6, -0.15], vy: [0.5, 1.3], sway: 12, alpha: 0.9 },
  embers: { layer: "drift", shape: "glow", count: 30, colors: EMBER_COLORS, size: [1.1, 2.6],
    vx: [-0.2, 0.2], vy: [-0.9, -0.3], sway: 9, alpha: 0.95, blink: 50, on: "open" },
  sparks: { layer: "drift", shape: "dot", count: 34, colors: ["#ffffff", "#fff6c0"], size: [1.4, 3.2],
    vx: [-0.15, 0.25], vy: [-1.2, -0.4], sway: 10, alpha: 0.85, blink: 70, on: "open" },
  dust: { layer: "drift", shape: "dot", count: 22, colors: ["#ffb0c8", "#ffffff"], size: [0.9, 2],
    vx: [-0.12, 0.12], vy: [-0.1, 0.1], sway: 14, bob: 10, alpha: 0.55, blink: 160, on: "open" },
  fireflies: { layer: "drift", shape: "glow", count: 18, colors: ["#f4ff9a", "#c8ff8a"], size: [1.8, 3],
    vx: [-0.25, 0.25], vy: [-0.12, 0.12], sway: 26, bob: 18, alpha: 0.95, blink: 110 },
  bubbles: { layer: "drift", shape: "bubble", count: 18, colors: ["#ffffff"], size: [2.5, 7],
    vx: [-0.05, 0.05], vy: [-1.1, -0.5], sway: 6, alpha: 0.8, on: "open" },
  plankton: { layer: "drift", shape: "dot", count: 36, colors: ["#d8f4ff", "#ffffff"], size: [0.8, 1.8],
    vx: [0.05, 0.3], vy: [-0.08, 0.08], sway: 10, bob: 10, alpha: 0.5, blink: 200, on: "open" },
  confetti: { layer: "drift", shape: "confetti", count: 40, size: [5, 9],
    colors: ["#ff7eb6", "#ffb14a", "#ffe45c", "#8ff0a4", "#7ecbff", "#c9a2ff"],
    vx: [-0.35, 0.35], vy: [0.7, 1.6], sway: 16, alpha: 0.95 },
  leaves: { layer: "drift", shape: "leaf", count: 9, colors: ["#5fd45a", "#9be05a", "#2fae5f"], size: [9, 15],
    vx: [-0.7, -0.2], vy: [0.5, 1.1], sway: 30, alpha: 0.95, on: "open" },
  rain: { layer: "drift", shape: "rain", count: 70, colors: ["#bfe0ff", "#ffffff"], size: [10, 18],
    vx: [-1.6, -1], vy: [9, 13], sway: 0, alpha: 0.6 },

  // Liquids. `of` is the kind of cell that is the liquid; only surfaces below `from` count.
  magma: Object.assign({}, MAGMA, {
    risers: { every: 44, shape: "glow", colors: EMBER_COLORS, size: [1.4, 2.6], rise: 150, sway: 12,
      period: [110, 220], alpha: 1 }
  }),
  // A cone of lava that spits: no flat surface to roil, just a glow and sparks thrown high from its tip.
  spout: { layer: "liquid", of: "pit", from: 300, glow: "#ff7828", glowSize: 80, glowAlpha: 0.25,
    risers: { every: 5, shape: "glow", colors: EMBER_COLORS, size: [2.2, 4.4], rise: 200, sway: 70,
      period: [70, 130], alpha: 1, arc: true, tip: true } },
  // Lava under the sea: it bubbles instead of sparking.
  vent: Object.assign({}, MAGMA, {
    risers: { every: 30, shape: "bubble", colors: ["#ffffff"], size: [2.5, 6], rise: 330, sway: 12,
      period: [170, 300], alpha: 0.85 }
  }),
  water: { layer: "liquid", of: "pit", from: 300,
    crest: [{ color: "#ffffff", alpha: 0.8, width: 3, amp: 2.2, speed: 0.05, drop: 1 },
      { color: "#bfefff", alpha: 0.45, width: 2, amp: 3, speed: -0.035, drop: 13 },
      { color: "#bfefff", alpha: 0.3, width: 2, amp: 3.5, speed: 0.028, drop: 29 }],
    // Drops of spray that hop off the waves and fall back.
    risers: { every: 26, shape: "glow", colors: ["#ffffff", "#d8f6ff"], size: [1.2, 2.4], rise: 34, sway: 16,
      period: [70, 150], alpha: 0.9, arc: true } },
  icewater: { layer: "liquid", of: "pit", from: 300,
    crest: [{ color: "#ffffff", alpha: 0.85, width: 2.5, amp: 1.6, speed: 0.04, drop: 1 },
      { color: "#cfe8ff", alpha: 0.5, width: 2, amp: 2, speed: -0.03, drop: 10 }],
    floats: { every: 58, size: [7, 12] },
    risers: { every: 40, shape: "mist", colors: ["#ffffff"], size: [14, 24], rise: 46, sway: 14,
      period: [200, 360], alpha: 0.3 } },
  // The pool at the end of Lava Run: cool water under a hot roof, so it steams.
  spring: { layer: "liquid", of: "exit", from: 300,
    crest: [{ color: "#ffffff", alpha: 0.85, width: 3, amp: 2.4, speed: 0.06, drop: 1 },
      { color: "#e8ffff", alpha: 0.5, width: 2, amp: 3, speed: -0.04, drop: 14 },
      { color: "#e8ffff", alpha: 0.35, width: 2, amp: 3.5, speed: 0.03, drop: 32 }],
    risers: { every: 26, shape: "mist", colors: ["#ffffff"], size: [16, 30], rise: 90, sway: 16,
      period: [150, 280], alpha: 0.32 } },
  goo: { layer: "liquid", of: "pit", from: 300,
    swell: ["#ff7eb6", "#7ecbff", "#ffe45c", "#8ff0a4", "#c9a2ff"],
    crest: [{ color: "#ffffff", alpha: 0.55, width: 2.5, amp: 2.5, speed: 0.05, drop: 2 }],
    pops: { every: 30, size: [5, 12], period: [80, 170], fill: ["rgba(255, 255, 255, 0.4)"], stroke: "#ffffff" },
    risers: { every: 50, shape: "bubble", colors: ["#ffffff"], size: [3, 7], rise: 110, sway: 10,
      period: [150, 260], alpha: 0.8 } },
  // The stinging anemones of the sea floor.
  anemone: { layer: "liquid", of: "pit", from: 300,
    glow: "#ff6aa8", glowSize: 80, glowAlpha: 0.2,
    risers: { every: 60, shape: "bubble", colors: ["#ffffff"], size: [2, 4.5], rise: 190, sway: 10,
      period: [200, 340], alpha: 0.7 } },

  // Flames. `every` is the gap between tongues, `slim` how wide each is for its height.
  flames: { layer: "flames", of: "pit", from: 300, every: 40, height: [34, 78], slim: 0.2,
    colors: ["#ff7a1f", "#ffd84a"], alpha: 0.55 },
  sunFlames: { layer: "flames", every: 64, height: [44, 120], slim: 0.2, colors: ["#fff3b0", "#ffffff"], alpha: 0.3 },

  // Plumes. `puffs` are in the air at once, each taking `period` to rise `rise` and fade.
  steam: { layer: "plume", of: "exit", from: 300, puffs: 8, period: 330, rise: 300, size: [16, 54], spread: 46,
    lean: 0, colors: ["#e6e2ee", "#ffffff"], alpha: 0.5 },
  smoke: { layer: "plume", of: "pit", from: 300, puffs: 7, period: 430, rise: 190, size: [24, 62], spread: 50,
    lean: 16, colors: ["#8c8caa", "#bdbdce"], alpha: 0.85 },

  fireballs: { layer: "fireballs", of: "pit", from: 0, wide: [16, 50], glow: "#ff9628", alpha: 0.5, sparks: 4,
    colors: ["#ffe45c", "#ff9a28", "#ffffff"] },
  beacon: { layer: "beacon", color: "#fff4b0", alpha: 0.3, every: 260 },

  // Flyers. `high` is the range of heights they keep to, `lap` how far apart one is from itself coming
  // round again. With a `far` colour they are small flat shapes in the distance, which pass behind the
  // ground and the clouds, and behind the stretches of the level listed in `behind`: [from x, to x].
  pterosaurs: { layer: "flyers", count: 2, lap: 3200, high: [44, 170], size: [0.8, 1.05], speed: [1.5, 2.1], alpha: 1,
    looks: [
      { body: "#f29a5c", wing: "#ffca8c", far: "#d9804e", crest: "#e8503a", beak: "#ffeaa8", ink: "#8a3a22" },
      { body: "#e87a9a", wing: "#ffc2ce", far: "#c95f84", crest: "#ffd84a", beak: "#fff0b0", ink: "#8a2a4a" }] }
};

// ---------------------------------------------------------------- putting it on screen

let scenery = [];

// Work out where everything goes for the level that has just loaded.
function prepareScenery() {
  pools = {};
  scenery = level.alive.map(function (entry, i) {
    const named = typeof entry === "string";
    const recipe = Object.assign({ seed: (i + 1) * 1000 }, ALIVE[named ? entry : entry[0]], named ? null : entry[1]);
    return Object.assign({ recipe: recipe }, LAYERS[recipe.layer].make(recipe));
  });
}

// Most scenery goes behind Momo and the enemies. Recipes marked `front` go over them.
function drawScenery(view, front) {
  scenery.forEach(function (layer) {
    if (Boolean(layer.recipe.front) !== front) return;
    LAYERS[layer.recipe.layer].draw(layer, view, tickCount);
    ctx.globalAlpha = 1;
  });
}
