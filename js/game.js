// The game engine. Level data lives in levels.js. The soundtrack page and the
// ending live in extras.js.

const ASSET_ROOT = new URL("../momos_adventure/", location.href);
const VIEW_W = 1080;
const VIEW_H = 675;
const STEP = 1000 / 60;
const EMPTY = 0, SOLID = 1, PIT = 2, EXIT = 3, BLUE_EXIT = 4, ICE = 5;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingQuality = "high"; // sprites are drawn much smaller than their files
const titleEl = document.getElementById("title");
const playButton = document.getElementById("play");
const modalEl = document.getElementById("modal");
const modalTitle = document.getElementById("modal-title");
const modalFace = document.getElementById("modal-face");
const modalAction = document.getElementById("modal-action");
const bannerEl = document.getElementById("banner");
const bannerTitle = document.getElementById("banner-title");
const bannerText = document.getElementById("banner-text");
const bannerAction = document.getElementById("banner-action");

const keys = { left: false, right: false, up: false, down: false };
let jumpHeld = false;
let levelId = null;
let cameFrom = null;
let level = null;
let artImage = null;
let collision = null;
let player = null;
let enemies = [];
let shared = {};      // per-level state that several enemies use together
let running = false;
let tickCount = 0;
let endState = null;
let loadId = 0;
let loopId = 0;

// ---------------------------------------------------------------- files and sound

// Remastered files live in this folder. Everything else is the original game's file next door.
function asset(path) {
  const own = path.startsWith("art/") || path.startsWith("maps/");
  return new URL(path, own ? location.href : ASSET_ROOT).href;
}

function loadImage(path) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { reject(new Error("Missing " + path)); };
    image.src = asset(path);
  });
}

const spriteImages = {};

function spriteFrames(paths) {
  return paths.map(function (path) {
    if (!spriteImages[path]) {
      spriteImages[path] = new Image();
      spriteImages[path].src = asset(path);
    }
    return spriteImages[path];
  });
}

const TITLE_MUSIC = "sound/Momo title.m4a";
const music = new Audio();
const stinger = new Audio();
music.loop = true;
let musicPath = "";

function playMusic(path) {
  stinger.pause();
  stinger.removeAttribute("src");
  if (musicPath !== path) {
    music.pause();
    musicPath = path;
    music.src = asset(path);
  }
  startMusic();
}

function startMusic() {
  if (document.hidden) {
    musicWaiting = true;   // nobody is looking: it starts when they do
    return;
  }
  const pending = music.play();
  if (pending) pending.catch(function () {});
}

// A tab that is out of sight stops its music, and picks it up again when it is looked at. Left to itself it
// would play on behind whatever else is open, and the title theme never ends.
let musicWaiting = false;
window.addEventListener("visibilitychange", function () {
  if (document.hidden) {
    musicWaiting = musicWaiting || !music.paused;
    music.pause();
  } else if (musicWaiting) {
    musicWaiting = false;
    startMusic();
  }
});

// Only one copy of the game makes music at a time. A second tab or window of it, left open on the title
// screen, would go on playing its theme over this one's level. Whichever copy starts a tune hushes the rest.
const otherCopies = window.BroadcastChannel ? new BroadcastChannel("momo-music") : null;

function hushOtherCopies() {
  if (otherCopies) otherCopies.postMessage("hush");
}

music.onplay = hushOtherCopies;
if (otherCopies) {
  otherCopies.onmessage = function () {
    music.pause();
    stopTrack();   // the soundtrack page's player, in extras.js
  };
}

// The music can be turned off and on with the button in the corner, or the M key. It stays as it was left the
// next time the game is opened. Sound effects still play.
const musicButton = document.getElementById("music-off");

function setMusicOff(off) {
  music.muted = off;
  if (off) musicButton.classList.add("off");
  else musicButton.classList.remove("off");
  musicButton.title = off ? "Music is off. Click, or press M, to turn it on." : "Music is on. Click, or press M, to turn it off.";
  try {
    localStorage.setItem("momo-music-off", off ? "1" : "");
  } catch (error) { /* a browser that will not remember: it still works until the page is closed */ }
}

function musicWasOff() {
  try {
    return localStorage.getItem("momo-music-off") === "1";
  } catch (error) {
    return false;
  }
}

setMusicOff(musicWasOff());
musicButton.addEventListener("click", function () {
  setMusicOff(!music.muted);
  musicButton.blur();   // or the next press of space, to jump, would click it again
});

function playEffect(path) {
  stinger.pause();
  stinger.src = asset(path);
  const pending = stinger.play();
  if (pending) pending.catch(function () {});
}

// ---------------------------------------------------------------- collision map

// Black is solid, red is a pit, green is the exit, blue is the secret exit.
// Pale blue is bare ice: solid, and slippery. See slideMomo.
function readCollision(image) {
  const hidden = document.createElement("canvas");
  hidden.width = image.width;
  hidden.height = image.height;
  const hiddenCtx = hidden.getContext("2d", { willReadFrequently: true });
  hiddenCtx.drawImage(image, 0, 0);
  const data = hiddenCtx.getImageData(0, 0, image.width, image.height).data;
  const cells = new Uint8Array(image.width * image.height);
  for (let i = 0, p = 0; i < cells.length; i += 1, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    if (data[p + 3] < 250) continue;
    if (r < 40 && g < 40 && b < 40) cells[i] = SOLID;
    else if (r > 180 && g < 80 && b < 80) cells[i] = PIT;
    else if (g > 180 && r < 80 && b < 80) cells[i] = EXIT;
    else if (b > 180 && r < 90 && g < 60) cells[i] = BLUE_EXIT;
    else if (b > 180 && g > 180 && r < 80) cells[i] = ICE;
  }
  return { width: image.width, height: image.height, cells: cells };
}

function cellAt(x, y) {
  x = Math.floor(x);
  y = Math.floor(y);
  if (upsideDown) y = collision.height - 1 - y;   // while a lift beam has Momo: see turnOver
  if (x < 0 || x >= collision.width || y < 0) return EMPTY;
  if (y >= collision.height) return PIT;
  if (level.sections) {
    const shaft = level.depthShaft;
    if (level.ledges.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom)) return SOLID;
    if (x >= shaft.left && x < shaft.right) return y >= shaft.bottom ? SOLID : EMPTY;
    // The gallery is entered from the bottom of the lift, through the catwalk opening.
    if (x >= shaft.right && x < shaft.right + 70 && y < shaft.bottom - 82) return SOLID;
    const section = level.sections.find(part => x >= part.left && x < part.right);
    if (section.pit) {
      if (x >= section.pit[0] && x < section.pit[1]) {
        return y >= section.exitFloor + 110 ? PIT : EMPTY;
      }
      const floor = x < section.pit[0] ? section.floor : section.exitFloor;
      return y >= floor ? SOLID : EMPTY;
    }
    const localY = y - section.depth;
    if (localY < 0) return EMPTY;
    if (localY >= collision.atlasHeight) return SOLID;
    return collision.cells[localY * collision.atlasWidth + x - section.left + section.source];
  }
  const base = collision.cells[y * collision.width + x];
  if (level.sunHeatFields && x < 9180 && y < 508 && base === PIT) return EMPTY;
  return base;
}

function mapSolidAt(x, y) {
  const cell = cellAt(x, y);
  return cell === SOLID || cell === ICE;
}

// Walls and filled terrain. Soft platforms are not here — they are one-way floors only.
function solidAt(x, y) {
  return mapSolidAt(x, y);
}

// A standable top: map solid with air above it, or a soft platform strip (lift, ruby, carpet, cart).
function floorAt(x, y) {
  if (mapSolidAt(x, y) && !mapSolidAt(x, y - 1)) return true;
  return softSolidAt(x, y);
}

// Rising into a roof: solid just above the head, while the torso column is open.
// A wall beside her is solid through the torso too, so it must not cancel the jump.
function hitsCeiling(b) {
  if (b.downwardForce >= 0) return false;
  const x = b.x + b.w / 2;
  const above = b.y + b.downwardForce - 1;
  const torso = b.y + Math.min(18, Math.floor(b.h * 0.4));
  return mapSolidAt(x, above) && !mapSolidAt(x, torso);
}

// ---------------------------------------------------------------- bodies

// Anything that moves through the level: a box with a speed. Its pictures are added by makeEnemy or makeMomo.
function makeBody(x, y, w, h) {
  return { x: x, y: y, w: w, h: h, speed: 0, downwardForce: 0, jumpHeight: 0, jumpGain: 0.5, jumpLimit: 3 };
}

function leading(b) {
  return b.speed < 0 ? b.x : b.x + b.w;
}

function trailing(b) {
  return b.speed < 0 ? b.x + b.w : b.x;
}

// Sample points across the feet, close enough together that nothing slips between them.
function footXs(b) {
  const xs = [];
  const count = Math.max(1, Math.ceil((b.w - 12) / 28));
  for (let i = 0; i <= count; i += 1) xs.push(b.x + 6 + ((b.w - 12) * i) / count);
  return xs;
}

function feetInSolid(b) {
  // Only map fill digs her in. Soft floors are thin tops and must not pin her from below.
  return footXs(b).some(function (x) { return mapSolidAt(x, b.y + b.h - 1); });
}

function liftOutOfGround(b) {
  // Head-down in the sand: stay planted until she shakes loose.
  if (b === player && beachPlanted()) return 0;
  let step = 0;
  while (step < 36 && feetInSolid(b)) {
    b.y -= 1;
    step += 1;
  }
  return step;
}

// How far below the feet the ground is, or -1 when there is none within reach.
// Only top surfaces count — a vertical wall face is never a floor.
function groundGap(b) {
  const xs = footXs(b).concat([b.x + b.w / 2]);
  for (let gap = 0; gap <= level.standOffset; gap += 1) {
    for (let i = 0; i < xs.length; i += 1) {
      if (floorAt(xs[i], b.y + b.h + gap)) return gap;
    }
  }
  return -1;
}

function onGround(b) {
  return groundGap(b) >= 0;
}

function blockedAhead(b) {
  if (solidAt(b.x + 6, b.y + 8) || solidAt(b.x + b.w - 6, b.y + 8)) return true;
  const front = b.speed > 0 ? b.x + b.w - 6 : b.x + 6;
  for (let dy = 24; dy <= b.h - 24; dy += 16) {
    if (solidAt(front, b.y + dy)) return true;
  }
  return false;
}

// A few enemies start deeper in the ground than they are tall.
function startsBuried(b) {
  for (let up = 0; up <= b.h; up += 1) {
    const y = b.y + b.h - 1 - up;
    if (!footXs(b).some(function (x) { return solidAt(x, y); })) return false;
  }
  return true;
}

// How fast a body falls: the level's gravity, unless something has given it a pull of its own.
function pullOn(b) {
  return b.pull || level.gravity;
}

// Movement for anything with feet: gravity, jumping, walking up slopes, stopping at walls.
function walk(b) {
  // As in the original, whatever starts buried stays stuck where it is.
  if (b.buried === undefined) b.buried = startsBuried(b);
  if (b.buried) {
    if (b === player && level && level.tubeLight && !tubeScripted()) clearPlayerBuried();
    else {
      b.speed = 0;
      return;
    }
  }
  if (b.downwardForce < 0) {
    b.jumpHeight += -b.downwardForce * b.jumpGain;
    if (b.jumpHeight >= b.h * b.jumpLimit) {
      b.downwardForce = pullOn(b);
      b.jumpHeight = 0;
    }
  } else {
    const gap = groundGap(b);
    b.downwardForce = gap >= 0 ? 0 : pullOn(b);
    if (gap > 0) b.y += gap;
  }

  if (b.speed !== 0) {
    const fromX = b.x;
    const fromY = b.y;
    b.x += b.speed;
    const climbed = liftOutOfGround(b);
    const offMap = b.x < 0 || b.x + b.w > collision.width;
    if (offMap || feetInSolid(b) || blockedAhead(b) || climbed > 20) {
      b.x = fromX;
      b.y = fromY;
      b.speed = 0;
    }
  }
  if (b.downwardForce < 0 && hitsCeiling(b)) {
    b.downwardForce = pullOn(b);
    b.jumpHeight = 0;
  }
  b.y += b.downwardForce;
  liftOutOfGround(b);
}

// The original game's movement, kept for the lava ball. It is bigger than its tunnel,
// so it cannot stand on the floor. It rolls along sunk into the rock, as it always did.
function sink(b) {
  const standing = solidAt(leading(b), b.y + b.h - 1) || solidAt(trailing(b), b.y + b.h - 1);
  b.downwardForce = standing ? 0 : level.gravity;
  if (b.speed !== 0 && solidAt(leading(b) + b.speed, b.y + b.h * 0.66)) b.speed = 0;
  b.x += b.speed;
  b.y += b.downwardForce;
}

// Small magma hazards: race downhill and launch off the spike ramps.
function rollBounce(e) {
  if (e.downwardForce < 0) {
    e.jumpHeight += -e.downwardForce * e.jumpGain;
    if (e.jumpHeight >= e.h * e.jumpLimit) {
      e.downwardForce = level.gravity;
      e.jumpHeight = 0;
    }
  } else {
    const gap = groundGap(e);
    e.downwardForce = gap >= 0 ? 0 : level.gravity;
    if (gap > 0) e.y += gap;
  }

  const fromX = e.x;
  const fromY = e.y;
  e.x += e.speed;
  const climbed = liftOutOfGround(e);
  const offMap = e.x < 0 || e.x + e.w > collision.width;
  if (climbed > 5 && e.downwardForce >= 0) {
    e.downwardForce = e.bounce;
    e.jumpHeight = 0;
    e.speed = Math.min(e.speed * 1.08, e.maxSpeed || e.speed);
    addEffect("sparkle", e.x + e.w * 0.5, e.y + e.h * 0.4,
      (Math.random() - 0.5) * 2, -1.5 - Math.random(), 4 + Math.random() * 3, "#ffb14a");
  } else if (offMap || feetInSolid(e) || blockedAhead(e) || climbed > 30) {
    e.x = fromX;
    e.y = fromY;
    if (e.downwardForce >= 0) {
      e.downwardForce = e.bounce * 0.85;
      e.jumpHeight = 0;
    }
  }
  if (hitsCeiling(e)) {
    e.downwardForce = level.gravity;
    e.jumpHeight = 0;
  }
  e.y += e.downwardForce;
  liftOutOfGround(e);
}

// Movement for anything that flies or swims: no gravity, and it stops for good at a wall.
function drift(b) {
  if (b.speed !== 0 && solidAt(leading(b) + b.speed, b.y + b.h * 0.66)) b.speed = 0;
  b.x += b.speed;
}

// Enemies have two to four pictures each way, stretched over their box.
// Standing still, an enemy keeps looking the way it last faced.
function picturesOf(b) {
  return b.speed < 0 || (b.speed === 0 && b.facing < 0) ? b.left : b.right;
}

function animate(b) {
  if (b.pose != null) return;
  const frames = picturesOf(b);
  let mode = "animate";
  if (!b.always) {
    if (b.downwardForce !== 0) mode = level.air;
    else if (b.speed === 0) mode = level.idle;
  }
  if (mode === "animate") {
    if (tickCount % b.rate === 0 && !b.held) {
      const next = b.frame + 1;
      // loopTo: keep cycling a prefix (Mum waiting). holdAt: freeze on a picture once the strip ends (reunion).
      if (next >= frames.length && b.holdAt != null) { b.frame = b.holdAt; b.held = true; }
      else if (b.loopTo != null && next >= b.loopTo) b.frame = 0;
      else b.frame = next % frames.length;
    }
    b.shown = b.frame % frames.length;
  } else {
    b.shown = mode === "second" ? 1 : 0;
  }
}

// Most pictures are stretched over the body's box. A body with a `pad` has pictures bigger than its box,
// by that much on each side, so that hats and tails can poke out of it.
const NO_PAD = { side: 0, top: 0, bottom: 0 };

function drawBody(b, view) {
  const pad = b.pad || NO_PAD;
  const x = b.x - pad.side;
  const y = b.y - pad.top;
  const w = b.w + 2 * pad.side;
  const h = b.h + pad.top + pad.bottom;
  if (x + w < view.x || x > view.x + view.w || y + h < view.y || y > view.y + view.h) return;
  const sprite = picturesOf(b)[b.pose ?? b.shown];
  if (sprite && sprite.naturalWidth) ctx.drawImage(sprite, Math.round(x - view.x), Math.round(y - view.y), w, h);
}

function touchesKind(b, kind) {
  const xs = [b.x + 6, b.x + b.w - 6];
  const ys = [b.y + 4, b.y + b.h * 0.5, b.y + b.h - 2];
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = 0; j < ys.length; j += 1) {
      if (cellAt(xs[i], ys[j]) === kind) return true;
    }
  }
  return false;
}

// The original pit test: one point under her front foot. Some levels count on it,
// like Moon Base, where she drops in right beside a fireball.
function overPit(b) {
  return cellAt(leading(b), b.y + b.h) === PIT;
}

// The original catch test: boxes overlap, and the bottom quarter of the enemy is forgiven.
// `full` ignores that forgiveness — used for the lava-run timer boulder you cannot hop.
function touching(enemy, other, full) {
  const top = full ? enemy.y : enemy.y + enemy.h * 0.25;
  return enemy.x + enemy.w >= other.x && enemy.x <= other.x + other.w &&
    enemy.y + enemy.h >= other.y && top <= other.y + other.h;
}

// ---------------------------------------------------------------- enemies

function near(e, screens) {
  return Math.abs(player.x - e.x) <= VIEW_W * screens;
}

// How the enemies that chase Momo decide where to go:
//  - She is hiding: they have lost her, and stroll about where they are, turning back at walls and drops.
//  - They can get to her: they head straight for her.
//  - They are right under or over her and cannot reach her: they stop, and after a moment each goes to a
//    post, a spot a little way to one side of her. Enemies stuck in the same place pick different posts, so
//    they spread out and cut her off instead of crowding together. The one at the middle post jumps up at
//    her. Every few seconds they swap posts.
const POSTS = [0, -150, 150, -330, 330, -520, 520];   // how far to the side of Momo each post is, nearest first

// Is there ground to step onto on that side, or only a drop?
function groundOn(e, side) {
  const x = e.x + e.w / 2 + side * (e.w / 2 + 6);
  for (let y = e.y + e.h - 20; y <= e.y + e.h + 40; y += 4) {
    if (solidAt(x, y)) return true;
  }
  return false;
}

// Which way a strolling enemy goes this tick: -1 left, 1 right, 0 standing a while.
function stroll(e, blocked) {
  e.strollTicks -= 1;
  if (e.strollTicks <= 0) {
    e.strollWay = [-1, 1, -1, 1, 0][Math.floor(Math.random() * 5)];
    e.strollTicks = 60 + Math.random() * 150;
    e.strollTurned = false;
  }
  const walker = onGround(e);   // swimmers are not: they have no drops to mind
  if (e.strollWay !== 0 && (blocked || (walker && !groundOn(e, e.strollWay)))) {
    // It turns back once. Turned back a second time, it has no room to stroll here, and stands for now.
    const canTurn = !e.strollTurned && (!walker || groundOn(e, -e.strollWay));
    e.strollWay = canTurn ? -e.strollWay : 0;
    e.strollTurned = true;
  }
  return e.strollWay;
}

// One of the three nearest posts that no other enemy has taken, so a crowd fills in from the middle outward.
function pickPost(e) {
  const mine = e.plan ? e.plan.post : null;
  const taken = enemies.filter(function (other) { return other !== e && other.plan; })
    .map(function (other) { return other.plan.post; });
  let free = POSTS.filter(function (post) { return post !== mine && taken.indexOf(post) < 0; });
  if (!free.length) free = POSTS;
  const post = free[Math.floor(Math.random() * Math.min(3, free.length))];
  return { post: post, shift: (Math.random() - 0.5) * 50, ticks: 180 + Math.random() * 180 };
}

function chaseMomo(e, speed) {
  if (e.buried) return;                                   // stuck in the ground for good: see walk
  const dx = player.x + player.w / 2 - (e.x + e.w / 2);   // how far to the side Momo is
  const blocked = e.going !== 0 && e.x === e.wasX;        // it tried to move last tick and could not
  // The same up-and-down test as `touching`: when this passes, walking up to her catches her.
  const inReach = e.y + e.h * 0.75 >= player.y && e.y <= player.y + player.h;
  let go = dx < 0 ? -1 : 1;
  e.wantsJump = false;
  if (player.hidden) {
    e.plan = null;
    e.stumped = 0;
    go = stroll(e, blocked);
    speed *= 0.6;
  } else if (inReach) {
    e.plan = null;
    e.stumped = 0;
  } else if (e.plan) {
    e.plan.ticks -= 1;
    if (e.plan.ticks <= 0 || blocked) e.plan = pickPost(e);   // time for a change, or it cannot get to that post
    const toPost = dx + e.plan.post + e.plan.shift;
    go = Math.abs(toPost) <= speed * 2 ? 0 : (toPost < 0 ? -1 : 1);
    if (go === 0) {
      // At its post, watching her. The one right under her jumps up at her now and then.
      e.facing = dx < 0 ? -1 : 1;
      e.wantsJump = e.plan.post === 0 && player.y < e.y && e.downwardForce === 0 && Math.random() < 0.008;
    }
  } else if (Math.abs(dx) < (e.w + player.w) * 0.3) {
    // Right under or over her, and out of reach. Stop, and if she stays there, go to a post.
    e.stumped += 1;
    go = 0;
    if (e.stumped > 20) e.plan = pickPost(e);
  } else {
    e.stumped = 0;
  }
  if (go !== 0) e.facing = go;
  if (level.catcher && level.catcher.clever) go = cleverCatcher(e, go, dx);
  e.going = go;
  e.wasX = e.x;
  e.speed = go * speed;
}

function groundAhead(e, side, near, far) {
  const foot = e.y + e.h;
  for (let dist = near; dist <= far; dist += 16) {
    const x = e.x + e.w / 2 + side * dist;
    for (let y = foot - 16; y <= foot + 28; y += 8) {
      if (solidAt(x, y)) return true;
    }
  }
  return false;
}

// Ruby catchers: they keep their feet, telegraph a lunge, and don't pile onto one spot.
function cleverCatcher(e, go, dx) {
  const sameFloor = Math.abs((player.y + player.h) - (e.y + e.h)) < 48;
  const close = sameFloor && Math.abs(dx) < 120;
  if (go !== 0 && onGround(e) && !groundOn(e, go)) {
    if (groundAhead(e, go, 36, 88)) e.wantsJump = true;
    else go = 0;
  }
  if (close && e.downwardForce === 0) {
    e.tell = (e.tell || 0) + 1;
    const beat = e.tell % 84;
    if (beat < 16) {
      go = 0;
      e.facing = dx < 0 ? -1 : 1;
    } else if (beat === 16) {
      e.wantsJump = true;
    }
  } else {
    e.tell = 0;
  }
  // A catcher already closer to her holds this one back, so they don't form a wall.
  for (let i = 0; i < enemies.length; i += 1) {
    const other = enemies[i];
    if (other === e || !other.kind || other.kind.sprite !== "catcher" || other.gone) continue;
    if (Math.abs(other.x - e.x) > 150 || Math.abs(other.y - e.y) > 50) continue;
    if (Math.abs(player.x - other.x) + 30 < Math.abs(dx)) {
      go = other.x > e.x ? -1 : 1;
      if (!groundOn(e, go)) go = 0;
      e.wantsJump = false;
      break;
    }
  }
  if (go !== 0) e.facing = go;
  return go;
}

function onSunCarpet(e) {
  // Standing on / just above a rideable sun creature's back.
  if (!e.kind.ride || e.gone || !player) return false;
  const feet = player.y + player.h;
  return feet >= e.y - 8 && feet <= e.y + e.h * 0.45 &&
    player.x + player.w > e.x + 6 && player.x < e.x + e.w - 6;
}

function catchMomo(e) {
  if (anyScripted()) return;
  // Rideables only burn if she hits their belly from below — not when landing on the back.
  if (e.kind.ride && onSunCarpet(e)) return;
  if (touching(e, player, e.catchFull || e.kind.catchFull)) finish("caught");
}

// One tick of a catcher who is after Momo. `how` is his speed, his grip on bare ice if the level has any,
// and how often he hops.
function runCatcher(e, how) {
  const was = e.speed;
  chaseMomo(e, how.speed);
  // On bare ice he cannot start, stop or turn at once, so he overshoots, and can be led off an edge.
  if (how.grip && standingOn(e) === ICE) e.speed = toward(was, e.speed, how.grip);
  if (e.wantsJump && how.clever && e.downwardForce === 0) e.downwardForce = -8;
  else if (how.hop && (e.wantsJump || Math.random() * how.hop < 1)) e.downwardForce = -1;
  catchMomo(e);
  walk(e);
}

// A sleeper hears Momo when she is within `hears` of him to either side, and no more than half that above
// or below him, and makes a noise: 1 for every tick her hooves trot, and enough to wake him at once for the
// thump of a jump or a landing. Gliding makes no noise at all.
// What he has heard adds up, and drains away again while it is quiet. At `wakeAt` he wakes.
function listen(e) {
  const s = level.sleeper;
  const inEarshot = Math.abs(player.x - e.x) < s.hears && Math.abs(player.y - e.y) < s.hears / 2;
  const heard = inEarshot ? player.loud : 0;
  e.noise = heard ? e.noise + heard : Math.max(0, e.noise - 0.5);
  if (e.noise < s.wakeAt) return;
  e.asleep = false;
  e.wokeAt = tickCount;
  e.right = spriteFrames(SPRITES.catcher.right);
  e.left = spriteFrames(SPRITES.catcher.left);
}

// Over a sleeper's head: a string of z's while he sleeps, a question mark that grows as he stirs, and an
// exclamation mark when he wakes.
function drawSleeper(e, view) {
  const x = e.x + e.w / 2 - view.x;
  const y = e.y - view.y;
  const write = function (text, size, dx, dy, alpha) {
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.font = "bold " + Math.round(size) + "px Georgia";
    ctx.lineWidth = size / 5;
    ctx.strokeText(text, x + dx, y + dy);
    ctx.fillText(text, x + dx, y + dy);
  };
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#33334a";
  ctx.fillStyle = "#ffffff";
  if (!e.asleep) {
    const age = tickCount - e.wokeAt;
    if (age < 50) write("!", 34, 0, -8 - Math.min(age, 8), 1 - (age - 35) / 15);
  } else if (e.noise > 0) {
    write("?", 16 + 18 * e.noise / level.sleeper.wakeAt, 0, -8, 1);
  } else {
    for (let i = 0; i < 3; i += 1) {
      const t = (tickCount / 90 + i / 3) % 1;    // each z drifts up and away, growing, and fades
      write("z", 11 + 13 * t, -8 - 22 * t, -4 - 34 * t, Math.sin(Math.PI * t));
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "start";
}

// Top of the solid ground at x, or -1 when there is none.
function surfaceAt(x) {
  const max = collision.height - 2;
  for (let y = 8; y < max; y += 1) {
    if (solidAt(x, y) && !solidAt(x, y - 1)) return y;
  }
  return -1;
}

// Walkable crest for the timer boulder (skips the low cave roof band).
function runSurfaceAt(x) {
  const max = collision.height - 2;
  for (let y = 40; y < max; y += 1) {
    if (solidAt(x, y) && !solidAt(x, y - 1)) return y;
  }
  return -1;
}

// Underside of the cave ceiling at x, or -1 when there is no low roof.
function ceilingAt(x) {
  let y = 0;
  while (y < 170 && solidAt(x, y)) y += 1;
  if (y < 10 || y >= 170) return -1;
  return y - 1;
}

function magmaPoolX() {
  return level.magmaPoolX || 4810;
}

// Top of a magma pit column, or -1.
function pitSurfaceAt(x) {
  for (let y = 300; y < collision.height - 4; y += 1) {
    if (cellAt(x, y) === PIT) return y;
  }
  return -1;
}

// Roiling end pool: bubbles and heat blips while Momo is near (or during eruption telegraph).
function tickMagmaPool() {
  if (!level.magmaPoolX) return;
  const pool = magmaPoolX();
  const nearPool = player.x + VIEW_W >= pool - 200 && player.x <= pool + VIEW_W;
  if (!nearPool && !shared.eruptWarn && !(shared.eruptFlash > 0)) return;
  const bursts = (shared.eruptWarn ? 8 : 4) + (tickCount % 11 === 0 ? 3 : 0);
  for (let n = 0; n < bursts; n += 1) {
    if (Math.random() > (shared.eruptWarn ? 0.45 : 0.7)) continue;
    const x = pool - 40 + Math.random() * 260;
    const y = pitSurfaceAt(x);
    if (y < 0) continue;
    addEffect("lavaBubble", x, y + 2 + Math.random() * 10,
      (Math.random() - 0.5) * 1.1, -1.6 - Math.random() * (shared.eruptWarn ? 3.5 : 2.4),
      3 + Math.random() * 9, Math.random() > 0.45 ? "#ff9a28" : "#ffe45c");
  }
}

function drawMagmaPool(view) {
  if (!level.magmaPoolX) return;
  const pool = magmaPoolX();
  if (pool + 280 < view.x || pool - 50 > view.x + view.w) return;
  // Soft heat shimmer / swell across the pool mouth.
  for (let i = 0; i < 8; i += 1) {
    const x = pool - 30 + i * 36 + Math.sin(tickCount / 8 + i * 0.9) * 14;
    const y = pitSurfaceAt(x);
    if (y < 0) continue;
    const swell = 12 + Math.sin(tickCount / 6 + i * 1.4) * 7;
    ctx.globalAlpha = 0.28 + 0.14 * Math.sin(tickCount / 4 + i);
    ctx.fillStyle = i % 2 ? "#ffb14a" : "#ff5a12";
    ctx.beginPath();
    ctx.ellipse(x - view.x, y - view.y + 5, swell, 6 + swell * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Melt and sink into the end magma pool — the leap past it is Momo's alone.
function sinkIntoMagmaPool(e) {
  e.sinking = true;
  e.melt = (e.melt || 0) + 1;
  e.speed = 0;
  e.downwardForce = 0;
  const cx = e.x + e.w * 0.5;
  const t = Math.min(1, e.melt / 95);
  const size = Math.max(36, (e.baseSize || e.w) * (1 - t * 0.72));
  e.w = size;
  e.h = Math.max(20, size * (1 - t * 0.55));
  e.x = cx - e.w * 0.5;
  e.y += 1.2 + t * 2.2;
  if (e.melt % 3 === 0) {
    addEffect("lavaBubble", e.x + Math.random() * e.w, e.y + e.h * 0.55,
      (Math.random() - 0.5) * 1.5, -1.5 - Math.random() * 2,
      4 + Math.random() * 6, "#ffb14a");
  }
  if (e.melt > 100 || e.h < 24) e.gone = true;
}

function timerBoulder() {
  for (let i = 0; i < enemies.length; i += 1) {
    if (enemies[i].timerBoulder) return enemies[i];
  }
  return null;
}

// Chase start: boulder on the run slope, clearly behind Momo (never overlapping her feet).
function placeChaseBoulderBehind(b) {
  if (!b || !player) return;
  b.intro = false;
  b.speed = 0;
  b.downwardForce = 0;
  b.w = b.baseSize;
  b.h = b.baseSize;
  const behind = Math.max(260, b.w + 80);
  const feetX = player.x - behind;
  b.x = feetX - b.w * 0.5;
  const probe = b.x + b.w * 0.55;
  let surf = runSurfaceAt(probe);
  if (surf < 0) surf = runSurfaceAt(probe + 20);
  if (surf < 0) surf = runSurfaceAt(probe - 20);
  if (surf >= 0) b.y = surf - b.h + (b.sunk || 0);
}

function tubeScripted() {
  return !!(shared.intro && shared.intro.phase !== "run");
}

function sunScripted() {
  return !!(shared.sunIntro && shared.sunIntro.phase !== "run");
}

function anyScripted() {
  return tubeScripted() || sunScripted() || beachScripted() || jungleScripted();
}

function clearPlayerBuried() {
  if (!player) return;
  const sx = player.x + player.w * 0.5;
  let surf = surfaceAt(sx);
  if (surf < 0) surf = runSurfaceAt(sx);
  if (surf >= 0) player.y = surf - player.h;
  liftOutOfGround(player);
  player.buried = false;
}

function seatBoulderOnFloor(b) {
  if (!b) return;
  const probe = b.x + b.w * 0.55;
  let surf = runSurfaceAt(probe);
  if (surf < 0) surf = runSurfaceAt(probe + 20);
  if (surf < 0) surf = runSurfaceAt(probe - 20);
  if (surf >= 0) b.y = surf - b.h + (b.sunk || 0);
}

// The opening plays itself and hands over the controls at the end, with a "!" over Momo's head.
function endTubeIntro() {
  const intro = shared.intro;
  const b = timerBoulder();
  intro.phase = "run";
  intro.glow = 1;
  intro.bangUntil = tickCount + 75;   // the "!" stays up for the first moments of play
  player.scripted = false;
  player.speed = 0;
  player.downwardForce = 0;
  clearPlayerBuried();
  b.intro = false;
  b.speed = 0;
  b.x = Math.min(b.x, player.x - b.w - 100);   // never hand over with the boulder on top of her
  seatBoulderOnFloor(b);
  b.rollAt = tickCount + 40;          // it settles for a beat before it starts to roll
}

function prepareLavaRunPlayer() {
  if (!level.tubeLight) return;
  player.buried = false;
  clearPlayerBuried();
  player.speed = 0;
  player.downwardForce = 0;
  if (level.tubeIntro) beginTubeIntro();
  else {
    shared.intro = { phase: "run", glow: 1 };
    player.scripted = false;
    placeChaseBoulderBehind(timerBoulder());
  }
}

// The opening, before the player has control: Momo stands in the dark, the boulder's light pours in
// from above, and she leaps clear to the right of where it comes down.
const TUBE_INTRO = {
  dark: 55,        // ticks of darkness before any light
  glow: 80,        // ticks the light takes to build, while the boulder is still above the screen
  hang: 320,       // how far above the screen the boulder starts
  leapSpeed: 8,    // how fast Momo leaps sideways
  leapRise: 13,    // ticks she rises for
  plungeWait: 8,   // ticks after she takes off before the boulder drops in
  plunge: 12       // how fast it drops
};

function beginTubeIntro() {
  const b = timerBoulder();
  shared.intro = { phase: "dark", t: 0, age: 0, glow: 0, slammed: false };
  player.scripted = true;
  player.facing = 1;
  b.intro = true;
  b.w = b.baseSize;
  b.h = b.baseSize;
  b.speed = 0;
  // It comes down right where she is standing.
  b.x = player.x + player.w * 0.5 - b.w * 0.5;
  seatBoulderOnFloor(b);
  shared.intro.restY = b.y;
  b.y = -b.h - TUBE_INTRO.hang;
}

function tickTubeIntro() {
  const intro = shared.intro;
  const b = timerBoulder();
  intro.t += 1;
  intro.age += 1;
  // Whatever happens, the controls are never locked for long.
  if (intro.age > 360) {
    endTubeIntro();
    return;
  }

  if (intro.phase === "dark") {
    if (intro.t > TUBE_INTRO.dark) {
      intro.phase = "glow";
      intro.t = 0;
    }
  } else if (intro.phase === "glow") {
    // The light arrives before the boulder does: it sinks toward the top of the screen, brightening.
    intro.glow = intro.t / TUBE_INTRO.glow;
    b.y = -b.h - TUBE_INTRO.hang * (1 - intro.glow);
    if (intro.glow >= 1) {
      intro.phase = "leap";
      intro.t = 0;
      player.downwardForce = level.player.jump;
      player.jumpHeight = 0;
      player.squash = -1;
      kickDust([-0.8, 0.8]);
      if (level.jumpSound) playEffect(level.jumpSound);
    }
  } else {
    // She leaps to the right, and the boulder slams down where she stood.
    const landed = intro.t > TUBE_INTRO.leapRise && onGround(player);
    player.speed = landed ? 0 : TUBE_INTRO.leapSpeed;
    if (intro.t === TUBE_INTRO.leapRise) {
      player.downwardForce = level.gravity;
      player.jumpHeight = 0;
    }
    if (!intro.slammed && intro.t > TUBE_INTRO.plungeWait) {
      b.y = Math.min(intro.restY, b.y + TUBE_INTRO.plunge);
      if (b.y === intro.restY) {
        intro.slammed = true;
        for (let i = 0; i < 8; i += 1) {
          addEffect("lavaBubble", b.x + Math.random() * b.w, b.y + b.h * 0.65,
            (Math.random() - 0.5) * 3, -2 - Math.random() * 2.5, 4 + Math.random() * 5, "#ffb14a");
          addEffect("puff", b.x + Math.random() * b.w, b.y + b.h - 4,
            (Math.random() - 0.5) * 2, -0.4, 5 + Math.random() * 4);
        }
      }
    }
    if (landed && intro.slammed) endTubeIntro();
  }
}

// The "!" over Momo's head as the opening ends: time to run.
function drawIntroBang(view) {
  const until = (shared.intro && shared.intro.bangUntil) || (shared.sunIntro && shared.sunIntro.bangUntil) || 0;
  const left = until - tickCount;
  if (!(left > 0)) return;
  const x = Math.round(player.x + player.w * 0.5 - view.x);
  const y = Math.round(player.y - 20 - view.y + Math.sin(tickCount / 3.5) * 3);
  ctx.save();
  ctx.globalAlpha = Math.min(1, left / 12);
  ctx.font = "bold 40px Georgia";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#1a0608";
  ctx.fillStyle = "#ffe45c";
  ctx.strokeText("!", x, y);
  ctx.fillText("!", x, y);
  ctx.restore();
}

// Lava Run timer boulder: stays on Momo's slope, grows, melts in the pool.
function chaseTimerBoulder(e) {
  if (e.intro) return;
  if (e.sinking || e.gone) {
    if (!e.gone) sinkIntoMagmaPool(e);
    return;
  }
  // Fresh from the opening it sits a beat, then picks up speed, so the "!" leaves time to react.
  const rolling = tickCount - (e.rollAt || 0);
  if (rolling < 0) return;
  const sprint = level.player.speed;
  const pool = magmaPoolX();
  const chaseGap = e.w * 0.52 + 48;
  const heel = Math.min(player.x - chaseGap, pool - e.w * 0.55);
  e.speed = (sprint / 1.18) * clamp(rolling / 60, 0.3, 1);
  e.facing = 1;
  e.x += e.speed;
  if (e.x > heel) e.x = heel;

  const grow = clamp(e.x / 4200, 0, 1);
  const size = e.baseSize + (e.maxSize - e.baseSize) * grow;
  const feetX = e.x + e.w * 0.5;
  e.w = size;
  e.h = size;
  e.x = feetX - e.w * 0.5;
  if (e.x > heel) e.x = heel;
  // At the bottom of the run it comes to rest against the lip of the pool, and stops turning.
  e.held = e.x >= pool - e.w * 0.55 - 0.5;
  if (e.held) e.speed = 0;

  if (e.x + e.w * 0.45 >= pool) {
    sinkIntoMagmaPool(e);
    return;
  }

  const probe = e.x + e.w * 0.55;
  let surf = runSurfaceAt(probe);
  if (surf < 0) surf = runSurfaceAt(probe - 16);
  if (surf < 0) surf = runSurfaceAt(probe + 12);
  if (surf >= 0) {
    const targetY = surf - e.h + e.sunk;
    if (targetY < e.y - 2) e.y = Math.max(targetY, e.y - 22);
    else if (targetY > e.y + 2) e.y = Math.min(targetY, e.y + level.gravity + 4);
    else e.y = targetY;
    e.downwardForce = 0;
  } else {
    sinkIntoMagmaPool(e);
  }
}

// The magma pool erupts on a steady beat. Each blast throws rocks up out of the pool and, a moment later,
// showers the whole tunnel with them: they come down through the roof and punch on through the floor.
function tickPoolErupt() {
  const cfg = level.poolErupt;
  if (!cfg || tubeScripted()) return;
  const pool = magmaPoolX();
  enemies = enemies.filter(function (e) {
    if (e.timerBoulder && e.gone) return false;
    if (!e.hazard) return true;
    if (e.gone) return false;
    if (e.y > collision.height + 80) return false;
    return true;
  });
  if (shared.eruptFlash > 0) shared.eruptFlash -= 1;
  if (shared.eruptAt == null) shared.eruptAt = tickCount + cfg.period;
  const until = shared.eruptAt - tickCount;
  shared.eruptWarn = until > 0 && until <= 50;
  if (shared.eruptWarn && tickCount % 4 === 0) {
    const y = pitSurfaceAt(pool + 60);
    if (y >= 0) {
      addEffect("lavaBubble", pool - 20 + Math.random() * 180, y,
        (Math.random() - 0.5) * 1.4, -2 - Math.random() * 3, 5 + Math.random() * 8, "#ff8a20");
    }
  }
  if (tickCount < shared.eruptAt) return;
  shared.eruptAt = tickCount + cfg.period;
  shared.eruptWarn = false;
  shared.eruptFlash = 22;
  // The blast itself: rocks shoot up out of the pool and away through the roof.
  const mouth = pitSurfaceAt(pool + 70);
  const baseY = mouth >= 0 ? mouth - 10 : 520;
  for (let i = 0; i < 6; i += 1) {
    const e = makeEnemy(["magmaChunk", pool + 20 + Math.random() * 120, baseY - Math.random() * 30]);
    e.erupt = "up";
    e.vx = -0.5 - Math.random() * 3.5;
    e.vy = -20 - Math.random() * 7;
    enemies.push(e);
  }
  // The shower: one rock for every stretch of the tunnel, each coming down in its own time.
  let x = 60 + Math.random() * cfg.spacing;
  while (x < pool - 60) {
    const e = makeEnemy(["magmaChunk", x, 0]);
    e.w = 44 + Math.floor(Math.random() * 18);
    e.h = e.w;
    e.y = -e.h - 60;                              // waiting just above the screen
    e.erupt = "wait";
    e.wait = 30 + Math.floor(Math.random() * 70);
    e.vx = (Math.random() - 0.5) * 1.2;
    e.vy = 4.2 + Math.random() * 0.8;
    enemies.push(e);
    x += cfg.spacing * (0.6 + Math.random() * 0.8);
  }
}

// A rock from the pool: "up" out of the blast, "wait" above the screen, then "fall" through the tunnel.
// It fades away as it sinks into the floor: `punched` counts the ticks since it broke through.
const ROCK_SINK = 12;

function fallMagmaChunk(e) {
  if (e.erupt === "wait") {
    e.wait -= 1;
    if (e.wait <= 0) e.erupt = "fall";
    return;
  }
  e.x += e.vx;
  e.y += e.vy;
  if (e.erupt === "up") {
    e.vy += 0.3;
    catchMomo(e);
    if (e.y + e.h < -40) e.gone = true;
    return;
  }
  e.vy += 0.03;
  if (e.punched) {
    e.punched += 1;
    if (e.punched > ROCK_SINK) e.gone = true;
  }
  if (!(e.punched > ROCK_SINK / 2)) catchMomo(e);   // spent once it is mostly under the floor
  const ground = surfaceAt(e.x + e.w * 0.5);
  if (!e.punched && ground >= 0 && e.y + e.h >= ground) {
    e.punched = 1;
    if (!near(e, 1)) return;
    for (let i = 0; i < 3; i += 1) {
      addEffect("puff", e.x + Math.random() * e.w, ground,
        (Math.random() - 0.5) * 1.5, -0.5, 4 + Math.random() * 3);
      addEffect("lavaBubble", e.x + Math.random() * e.w, ground,
        (Math.random() - 0.5) * 1, -1, 3, "#ff9a28");
    }
  }
  if (e.y > collision.height + 60) e.gone = true;
}

// The villagers' pictures come from tools/make_villagers.py. With the box 136 units wide, as Momo's is,
// each picture has this much room around the box for hats, tails, and balloons.
const VILLAGER_ART = { box: 136, side: 44, top: 60, bottom: 12 };

function villager(sprite, w, h, speed) {
  return {
    sprite: sprite, w: w, h: h,
    setup: function (e) {
      const unit = w / VILLAGER_ART.box;
      e.direction = 1;
      e.pad = { side: VILLAGER_ART.side * unit, top: VILLAGER_ART.top * unit, bottom: VILLAGER_ART.bottom * unit };
      e.rate = Math.max(4, Math.min(12, Math.round(7 / speed)));  // quick ones gallop, slow ones amble
      e.frame = Math.floor(Math.random() * 6);                    // out of step with each other
    },
    tick: function (e) {
      e.speed = speed * e.direction;
      if (e.x <= 100 || e.x >= collision.width - 1600) {
        e.direction *= -1;
        e.speed = e.direction;
      }
      // It is a stampede: hooves kick up dust.
      if (level.dust && e.downwardForce === 0 && near(e, 1) && (tickCount + e.frame * 7) % 22 === 0) {
        addEffect("puff", e.x + e.w / 2 - e.direction * e.w * 0.3, e.y + e.h - 3, -e.direction * 0.3, -0.15, e.w / 14);
      }
      catchMomo(e);
      walk(e);
    }
  };
}

function drawSunAura(e, view) {
  if (!e.aura) return;
  const x = e.x - view.x + e.w / 2;
  const y = e.y - view.y + e.h / 2;
  const g = ctx.createRadialGradient(x, y, 4, x, y, e.w * 0.55);
  g.addColorStop(0, e.aura);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, e.w * 0.5, e.h * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Sun creatures: some are rideable carpets, some toast on touch. `wave` sets the path shape.
// Turn bounds use turnL/turnR — never e.left/e.right, those hold the sprite frames.
function sunWave(wave, opts) {
  opts = opts || {};
  return {
    sprite: opts.sprite || "sunray", w: opts.w || 200, h: opts.h || 56,
    ride: !!opts.ride, catchFull: !!opts.catchFull,
    setup: function (e) {
      e.speed = opts.speed != null ? opts.speed : -3.4;
      e.amp = opts.amp != null ? opts.amp : 130;
      e.mid = opts.mid != null ? opts.mid : 300;
      e.period = opts.period || 190;
      e.turnL = opts.turnL != null ? opts.turnL : 80;
      e.turnR = opts.turnR != null ? opts.turnR : 9000;
      e.rate = opts.rate || 4;
      e.always = true;
      e.aura = opts.aura || null;
      e.pad = opts.pad || { side: 10, top: 8, bottom: 4 };
    },
    tick: function (e) {
      e.wasX = e.x;
      const riding = e.kind.ride && onSunCarpet(e);
      drift(e);
      e.y = wave(e.x / e.period) * e.amp + e.mid;
      if (e.x <= e.turnL || e.x >= e.turnR) e.speed *= -1;
      if (riding) {
        player.y = e.y - player.h + 4;
        player.x += e.x - e.wasX;
        player.downwardForce = 0;
        shared.ridingCarpet = true;
      } else {
        catchMomo(e);
      }
    },
    drawBehind: drawSunAura
  };
}

// Exit guardians: share one angle and orbit the planar tear. Not rideable.
function sunCircle(quarterTurn, opts) {
  opts = opts || {};
  const cx = opts.cx != null ? opts.cx : 9000;
  const cy = opts.cy != null ? opts.cy : 280;
  const r = opts.r != null ? opts.r : 170;
  return {
    sprite: opts.sprite || "sunray", w: opts.w || 210, h: opts.h || 60, catchFull: true,
    setup: function (e) {
      e.speed = -4; e.rate = 3; e.always = true;
      e.aura = opts.aura || "rgba(255,80,40,0.4)";
      e.pad = { side: 12, top: 10, bottom: 6 };
    },
    tick: function (e) {
      e.wasX = e.x;
      shared.angle = ((shared.angle === undefined ? 90 : shared.angle) + (opts.spin || 0.012)) % 360;
      const a = shared.angle + (opts.phase || 0);
      e.y = (quarterTurn ? Math.cos(a) : Math.sin(a)) * r + cy;
      e.x = -(quarterTurn ? Math.sin(a) : Math.cos(a)) * r + cx;
      catchMomo(e);
    },
    drawBehind: drawSunAura
  };
}

// Parrots sink and flutter, bats rise. Both bounce between the two sides.
function flyer(sprite, speed, rise, flutter) {
  return {
    sprite: sprite, w: 40, h: 40,
    setup: function (e) { e.speed = speed; },
    tick: function (e) {
      drift(e);
      e.x += e.speed;
      e.y -= rise;
      if (e.x === collision.width * 0.10 || e.x === collision.width * 0.90) e.speed *= -1;
      if (flutter) {
        if (Math.floor(Math.random() * 5) === 1) e.y -= 6;
      } else if (Math.floor(Math.random() * 100) === 1) {
        e.speed *= -1;
      }
      catchMomo(e);
    }
  };
}

// Big bats that guard the pools at the bottom of the fall.
function guard(low, high) {
  return {
    sprite: "bat", w: 70, h: 70,
    setup: function (e) { e.speed = 2; },
    tick: function (e) {
      drift(e);
      e.x += e.speed;
      if (e.x <= low || e.x >= high) e.speed *= -1;
      catchMomo(e);
    }
  };
}

// The Rookie commits to one direction when he raises his net. The player can
// bait the charge and cross during the net-fumble recovery. If she ducks into
// hide before the net lands, the charge misses and he loses track of her.
const ROOKIE_TELL = 28;
const ROOKIE_DASH = 18;
const ROOKIE_RECOVERY = 48;

// Try a nearby landing when a step is too tall to walk or the floor drops away.
function grabwellFits(e, x, y, passingCart) {
  if (x < 0 || x + e.w > collision.width || y < 0) return false;
  for (const sx of [x + 6, x + e.w / 2, x + e.w - 6]) {
    for (const sy of [y + 2, y + e.h / 2, y + e.h - 1]) {
      const cell = cellAt(sx, sy);
      if (cell === SOLID || cell === ICE || cell === PIT || softSolidAt(sx, sy, passingCart)) return false;
    }
  }
  return true;
}

function grabwellArc(arc, t) {
  const across = clamp((t - 0.30) / 0.35, 0, 1);
  const up = Math.min(1, t / 0.30);
  const down = Math.max(0, (t - 0.65) / 0.35);
  const y = arc.y0 + (arc.top - arc.y0) * up + (arc.y1 - arc.top) * down;
  return { x: arc.x0 + (arc.x1 - arc.x0) * across, y };
}

function beginGrabwellTraverse(e) {
  const rookie = e.kind === ENEMIES.rookie;
  const rise = rookie ? 70 : 108;
  const drop = rookie ? 105 : 148;
  const feet = e.y + e.h;
  for (const distance of [30, 44, 60, 76]) {
    const landing = e.x + e.facing * distance;
    const x = grabwellPostTarget(e, landing);
    // A ledge move cannot carry a posted Warden past his chase boundary.
    if ((x - e.x) * e.facing < 18) continue;
    for (let step = -rise; step <= drop; step += 1) {
      if (Math.abs(step) <= 20) continue;
      const floor = feet + step;
      const y = e.y + step;
      if (!solidAt(x + 6, floor) || !solidAt(x + e.w - 6, floor) || !grabwellFits(e, x, y)) continue;
      const arc = { x0: e.x, y0: e.y, x1: x, y1: y, top: Math.min(e.y, y) - 12,
        age: 0, duration: rookie ? 32 : 24, up: step < 0 };
      let clear = true;
      for (let i = 1; i <= arc.duration && clear; i += 1) {
        const point = grabwellArc(arc, i / arc.duration);
        clear = grabwellFits(e, point.x, point.y);
      }
      if (clear) {
        e.ledge = arc;
        return true;
      }
    }
  }
  return false;
}

function tickGrabwellTraverse(e) {
  if (!e.ledge) return false;
  const arc = e.ledge;
  arc.age += 1;
  const point = grabwellArc(arc, arc.age / arc.duration);
  if (!grabwellFits(e, point.x, point.y)) {
    e.ledge = null;
    e.speed = 0;
    e.downwardForce = 0;
    walk(e);
    return true;
  }
  e.x = point.x;
  e.y = point.y;
  e.speed = 0;
  e.downwardForce = arc.age === arc.duration ? 0 : -1;
  const rookie = e.kind === ENEMIES.rookie;
  e.pose = rookie ? (arc.up ? 2 : 5) : 3 + Math.floor(arc.age / 6) % 2;
  if (arc.age === arc.duration) {
    e.ledge = null;
    if (rookie) {
      e.phase = "patrol";
      e.ledgeRest = arc.up ? 36 : 24;
      e.ledgeStumble = !arc.up;
      e.ledgeRestText = arc.up ? "HUFF..." : "WHOA!";
    }
  }
  return true;
}

function walkGrabwell(e, canTraverse = false) {
  const x = e.x;
  const wanted = e.speed;
  if (wanted) {
    // Look for a real floor top near the lead foot — below (downslope) or a short
    // rise above (upslope / step). Only looking down made ramps look like cliffs.
    const foot = leading(e) + wanted - Math.sign(wanted) * 6;
    const feet = e.y + e.h;
    let supported = false;
    for (let dy = -22; dy <= 22 && !supported; dy += 1) {
      supported = floorAt(foot, feet + dy);
    }
    if (!supported) e.speed = 0;
  }
  walk(e);
  if (canTraverse && wanted && e.x === x && !e.buried && e.downwardForce === 0 &&
      tickCount >= (e.nextLedgeCheck || 0) && onGround(e)) {
    if (!beginGrabwellTraverse(e)) e.nextLedgeCheck = tickCount + 9;
  }
}

function clearGrabwellSight(e, dx, dy, range, height) {
  if (e.gone || anyScripted() || Math.abs(dx) > range || Math.abs(dy) > height) return false;
  const samples = Math.ceil(Math.hypot(dx, dy) / 12);
  for (let i = 1; i < samples; i += 1) {
    if (solidAt(e.x + e.w / 2 + dx * i / samples, e.y + e.h / 2 + dy * i / samples)) return false;
  }
  return true;
}

function drawWardenThrust(e, view) {
  if (!e.thrusting && e.downwardForce >= 0) return;
  const x = e.x + e.w / 2 - e.facing * 13 - view.x;
  const y = e.y + e.h - 9 - view.y;
  ctx.save();
  ctx.fillStyle = "#f68143";
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.lineTo(x + 5, y);
  ctx.lineTo(x - e.facing * 3, y + 13 + tickCount % 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff0b0";
  ctx.fillRect(x - 2, y, 4, 7);
  ctx.restore();
}

function grabwellRally(e, reachY = 130) {
  let nearest = null;
  let best = Infinity;
  for (const warden of shared.wardens || []) {
    if (warden === e || !warden.call || warden.gone) continue;
    const distance = Math.abs(e.homeX - warden.homeX);
    if (distance > VIEW_W || distance >= best || Math.abs(e.y - warden.y) > reachY) continue;
    nearest = warden;
    best = distance;
  }
  return nearest;
}

function grabwellSearchX(e, warden) {
  const offset = Math.min(138, 46 + Math.abs(e.homeX - warden.homeX) * 0.15);
  return warden.call.x + (e.homeX < warden.homeX ? -offset : offset);
}

function grabwellPostTarget(e, x) {
  return e.postRadius > 0 ? clamp(x, e.homeX - e.postRadius, e.homeX + e.postRadius) : x;
}

function answerGrabwellCall(e) {
  const warden = grabwellRally(e);
  if (!warden) return false;
  const dxToPlayer = player.x + player.w / 2 - (e.x + e.w / 2);
  const dyToPlayer = player.y + player.h / 2 - (e.y + e.h / 2);
  const seesPlayer = !player.hidden && clearGrabwellSight(e, dxToPlayer, dyToPlayer, 110, 50);
  const target = seesPlayer ? e.x + dxToPlayer : grabwellSearchX(e, warden);
  const dx = grabwellPostTarget(e, target) - e.x;
  e.speed = 0;
  if (Math.abs(dx) > 8 && onGround(e)) {
    e.facing = dx < 0 ? -1 : 1;
    e.speed = e.facing * (seesPlayer ? 2.15 : 1.55);
  }
  walkGrabwell(e, e.kind === ENEMIES.caveWarden);
  if (seesPlayer) catchMomo(e);
  return true;
}

function advanceMineWarden(e, targetX, pace) {
  const distance = grabwellPostTarget(e, targetX) - e.x;
  if (Math.abs(distance) > 4 && onGround(e)) {
    e.facing = Math.sign(distance);
    e.speed = clamp(distance, -pace, pace);
  }
  walkGrabwell(e, true);
  if (e.speed) e.plodTicks += 1;
  e.pose = 3 + Math.floor(e.plodTicks / 14) % 2;
}

function tickMineWarden(e) {
  if (e.gone) return;
  if (tickGrabwellTraverse(e)) {
    catchMomo(e);
    return;
  }
  const dx = player.x + player.w / 2 - (e.x + e.w / 2);
  const dy = player.y + player.h / 2 - (e.y + e.h / 2);
  const sees = clearGrabwellSight(e, dx, dy, 330, 86);

  e.speed = 0;
  e.pose = 0;
  if (!sees && e.plodding && e.pursuit && tickCount < e.pursuit.until) {
    advanceMineWarden(e, e.pursuit.x, 1.4);
    return;
  }
  if (!sees) {
    e.hiddenTicks = 0;
    e.seenTicks = 0;
    e.plodding = false;
    if (e.rubyAlarm && tickCount < e.rubyAlarm.until) {
      e.call = e.rubyAlarm;
    } else if (!e.call?.until || tickCount >= e.call.until) {
      e.call = null;
    }
    if (e.call) {
      e.facing = e.call.x < e.x + e.w / 2 ? -1 : 1;
      e.pose = 1 + Math.floor((tickCount - e.call.since) / 10) % 2;
    } else if (answerGrabwellCall(e)) {
      if (e.speed) e.plodTicks += 1;
      e.pose = 3 + Math.floor(e.plodTicks / 14) % 2;
      return;
    }
    walk(e);
    return;
  }

  e.facing = dx < 0 ? -1 : 1;
  e.pursuit = { x: e.x + dx, until: tickCount + 100 };
  if (!e.plodding) {
    e.hiddenTicks = player.hidden ? e.hiddenTicks + 1 : 0;
    e.seenTicks = player.hidden ? 0 : e.seenTicks + 1;
    e.plodding = e.hiddenTicks * STEP > 5000 || e.seenTicks >= (Math.abs(dx) < 90 ? 24 : 52);
  }

  if (e.plodding && player.hidden) {
    e.call = null;
  } else {
    const previous = e.call;
    e.call = {
      x: player.hidden && previous ? previous.x : player.x,
      since: previous ? previous.since : tickCount,
      until: tickCount + 140
    };
  }

  if (e.plodding) {
    advanceMineWarden(e, e.pursuit.x, player.hidden ? 1.1 : 1.55);
    catchMomo(e);
  } else {
    e.pose = 1 + Math.floor((tickCount - e.call.since) / 10) % 2;
    walk(e);
  }
}

// A pack has a vertical beat of its own. In the vault the gravity lane also
// nudges the Warden's patrol toward the ceiling or floor.
function flyGateWarden(e, x, y, unstable = false) {
  const pace = unstable ? 4.2 : e.galleryPursuer ? 3.4 : 2.25;
  const nextX = e.x + clamp(x - e.x, -pace, pace);
  const climb = unstable ? 3.4 : e.solar ? 2.1 : 1.45;
  const nextY = e.y + clamp(y - e.y, -climb, climb);
  const clear = function (px, py) {
    return !solidAt(px + 5, py + 3) && !solidAt(px + e.w - 5, py + 3) &&
      !solidAt(px + 5, py + e.h - 1) && !solidAt(px + e.w - 5, py + e.h - 1);
  };
  if (clear(nextX, e.y)) e.x = nextX;
  if (clear(e.x, nextY)) e.y = nextY;
  e.thrusting = true;
}

function tickWardenBurnout(e) {
  if (!e.burnout) {
    if (e.solar ? e.laserShots < 2 : e.packHeat < 246) return false;
    e.burnout = e.solar ? 106 : 121;
    e.windup = 0;
    e.recover = 0;
    e.speed = 0;
    e.downwardForce = 0;
    e.stallX = e.postLeft - 35;
    e.stallY = Math.max(42, e.y - 77);
  }

  e.pose = e.burnout % 12 < 6 ? 3 : 4;
  if (e.solar) {
    // Kick into the ceiling-side wall and sputter away from the approach to the portal.
    const jitter = Math.sin(e.burnout * 0.29);
    flyGateWarden(e, e.stallX + jitter * 15, e.stallY + jitter * 22, true);
    e.thrusting = e.burnout % 12 < 6;
    if (e.burnout % 9 === 0 && near(e, 1)) {
      addEffect("sparkle", e.x + e.w / 2 - e.facing * 13, e.y + e.h - 9, 1.5, 0.7, 4, "#ff9259");
    }
    e.burnout -= 1;
  } else {
    e.thrusting = false;
    e.pose = 4;
    walk(e);
    if (e.downwardForce === 0 && onGround(e)) e.burnout -= 1;
  }
  if (e.burnout === 0) {
    e.packHeat = 0;
    e.laserShots = 0;
    e.netCooldown = Math.max(e.netCooldown, 32);
  }
  return true;
}

function tickGateWarden(e) {
  const galleryGuard = level.galleryChase && e.homeX >= level.galleryChase.gate;
  const restricted = galleryGuard && player.x < level.galleryChase.gate;
  if (restricted) {
    e.net = null;
    e.windup = 0;
  }
  if (e.net) tickGuardNet(e);
  if (endState || e.gone || tickWardenBurnout(e)) return;
  const dx = player.x + player.w / 2 - (e.x + e.w / 2);
  const dy = player.y + player.h / 2 - (e.y + e.h / 2);
  const alerted = galleryGuard && shared.galleryAlarm;
  const sight = alerted ? 460 : e.solar ? 345 : 310;
  const sees = !restricted && clearGrabwellSight(e, dx, dy, sight, e.solar ? 210 : 170);
  const rally = grabwellRally(e, 190);
  if (!e.solar && e.thrusting) e.packHeat += 1;
  const previousX = e.x;
  e.speed = 0;
  e.pose = 0;
  if (e.netCooldown > 0) e.netCooldown -= 1;

  if (!e.windup && !e.recover) {
    if (sees) e.facing = dx < 0 ? -1 : 1;
    else if (e.x <= e.postLeft + 0.1 || e.x >= e.postRight - 0.1) e.facing = e.x <= e.postLeft + 0.1 ? 1 : -1;

    if (sees && Math.abs(dx) >= 58 && Math.abs(dx) <= (e.solar ? 278 : 235) && !e.net && e.netCooldown === 0) {
      e.windup = e.solar ? 22 : 26;
      e.netAimX = player.x + player.w / 2;
      e.netAimY = player.y + player.h / 2;
      e.attackHeight = clamp(e.y - (e.solar ? 43 : 34), e.airTop, e.airBottom);
    } else {
      const span = e.airBottom - e.airTop;
      const field = level.fields ? fieldAt(e) : 0;
      const laneBias = span > 140 ? Math.sign(field) * span * 0.12 : 0;
      const patrolY = (e.airTop + e.airBottom) / 2 + Math.sin(tickCount / 60 + e.homeX / 113) * span * 0.43 + laneBias;
      const targetY = sees || e.galleryPursuer ? player.y - (e.solar ? 32 : 52) : patrolY;
      const pace = sees ? (e.solar ? 2.25 : 1.8) : galleryGuard ? 1.3 : 0.95;
      // Keep a firing gap. Close targets prompt a retreat instead of a dive into Momo.
      const direction = !sees || Math.abs(dx) > 175 ? e.facing : Math.abs(dx) < 80 ? -e.facing : 0;
      const targetX = e.galleryPursuer && !sees
        ? player.x - 125 : !sees && rally ? grabwellSearchX(e, rally) : e.x + direction * pace;
      flyGateWarden(e, clamp(targetX, e.postLeft, e.postRight), clamp(targetY, e.airTop, e.airBottom));
      e.stride += 1;
      e.pose = 1 + Math.floor(e.stride / (sees ? 7 : 13)) % 2;
    }
  }

  if (e.windup > 0) {
    // The Solar guard can correct its aim early in the windup. Its last
    // twelve ticks are locked so Momo gets a readable dodge window.
    if (e.solar && sees && e.windup > 12 && Math.sign(dx) === e.facing) {
      e.netAimX = player.x + player.w / 2;
      e.netAimY = player.y + player.h / 2;
    }
    flyGateWarden(e, e.x, e.attackHeight);
    e.pose = 3;
    e.windup -= 1;
    if (e.windup === 0) {
      launchGuardNet(e);
      if (e.solar) e.laserShots += 1;
      else e.packHeat += 18;
      e.netCooldown = e.solar ? 82 : 122;
      e.recover = e.solar ? 18 : 30;
      e.pose = 4;
    }
  } else if (e.recover > 0) {
    e.recover -= 1;
    flyGateWarden(e, e.x, e.airBottom);
    e.pose = 4;
  }

  // A wall can stop this beat before the room's nominal patrol boundary.
  if (e.noticedAt && tickCount - e.noticedAt < 30 && !e.windup) {
    e.pose = 2 + Math.floor((tickCount - e.noticedAt) / 8) % 2;
  }
  if (!sees && e.pose <= 2 && previousX === e.x) e.facing *= -1;
  if (!restricted) catchMomo(e);
}

function launchGuardNet(e) {
  const x = e.x + e.w / 2 + e.facing * 14;
  const y = e.y + 14;
  const dx = e.netAimX - x;
  const dy = e.netAimY - y;
  const flight = e.solar ? Math.hypot(dx, dy) / 7.2 : Math.max(24, Math.abs(dx) / 5.5);
  const gravity = e.solar ? 0 : 0.18;
  e.net = { x, y, vx: dx / flight, vy: dy / flight - gravity * (flight - 1) / 2, gravity, solar: e.solar, age: 0 };
}

function tickGuardNet(e) {
  const net = e.net;
  net.x += net.vx;
  net.y += net.vy;
  net.vy += net.gravity;
  net.age += 1;
  const radius = Math.min(13, 4 + net.age * 0.6);
  if (net.age >= 53 || solidAt(net.x + Math.sign(net.vx) * radius, net.y) ||
      solidAt(net.x, net.y + radius)) {
    e.net = null;
    return;
  }
  if (!anyScripted() && touching({ x: net.x - radius, y: net.y - radius, w: radius * 2, h: radius * 2 }, player, true)) {
    finish("netted");
  }
}

function drawGuardNet(net, view) {
  const radius = Math.min(13, 4 + net.age * 0.6);
  ctx.save();
  ctx.translate(net.x - view.x, net.y - view.y);
  ctx.rotate(net.solar ? Math.atan2(net.vy, net.vx) : net.age * 0.11 * Math.sign(net.vx));
  ctx.strokeStyle = net.solar ? "#aa244a" : "#33291f";
  ctx.lineWidth = 3;
  ctx.strokeRect(-radius, -radius, radius * 2, radius * 2);
  ctx.strokeStyle = net.solar ? "#ffb0b9" : "#f5ae66";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-radius, -radius, radius * 2, radius * 2);
  ctx.beginPath();
  for (let line = -2; line <= 2; line += 1) {
    const at = line * radius / 3;
    ctx.moveTo(at, -radius);
    ctx.lineTo(at, radius);
    ctx.moveTo(-radius, at);
    ctx.lineTo(radius, at);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGrabwellCall(text, e, view) {
  ctx.save();
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#252b23";
  ctx.fillStyle = "#fff1cd";
  const x = e.x + e.w / 2 - view.x;
  const y = e.y - 19 - view.y;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
}

function tickRookie(e) {
  if (e.gone || !near(e, 2)) return;
  if (tickGrabwellTraverse(e)) return;
  if (e.ledgeRest > 0) {
    e.ledgeRest -= 1;
    // His momentum carries him into a short stagger. The fumble pose is safe to pass.
    const stumbling = e.ledgeStumble && e.ledgeRest > 17;
    e.speed = stumbling ? e.facing * (e.ledgeRest > 20 ? 1.2 : -0.6) : 0;
    e.pose = stumbling && e.ledgeRest > 20 ? 5 : 3;
    walkGrabwell(e);
    return;
  }
  const dx = player.x + player.w / 2 - (e.x + e.w / 2);
  const grounded = onGround(e);
  const previousSpeed = e.speed;
  e.speed = 0;
  e.pose = 0;
  const recruited = grabwellRally(e);
  const call = recruited?.call;
  const searchX = recruited ? grabwellSearchX(e, recruited) : null;
  const heightGap = Math.abs(player.y - e.y);
  const canPursue = !player.hidden && Math.abs(dx) <= 145 && heightGap <= 150;

  if (recruited && player.hidden) {
    e.phase = "patrol";
    e.timer = 0;
    e.searching = true;
    if (grounded && Math.abs(searchX - e.x) > 8) {
      e.facing = searchX < e.x ? -1 : 1;
      e.speed = e.facing * 1.55;
    }
    walkGrabwell(e, true);
    e.pose = 6 + Math.floor((tickCount - call.since) / 20) % 2;
    return;
  }
  e.searching = false;

  // Hide before contact: the lunge swings through empty air, then he recovers.
  if ((e.phase === "windup" || e.phase === "dash") && player.hidden) {
    e.phase = "recover";
    e.timer = ROOKIE_RECOVERY;
  }

  if (e.phase === "patrol" && grounded) {
    if (!player.hidden && Math.abs(dx) <= 105 && Math.abs(player.y - e.y) <= 48) {
      e.facing = dx < 0 ? -1 : 1;
      e.phase = "windup";
      e.timer = ROOKIE_TELL;
    } else if (canPursue && heightGap > 48) {
      e.facing = dx < 0 ? -1 : 1;
      e.speed = e.facing * 1.75;
    } else if (recruited) {
      if (Math.abs(searchX - e.x) > 8) {
        e.facing = searchX < e.x ? -1 : 1;
        e.speed = e.facing * 1.55;
      }
    } else {
      if (e.x <= e.patrolLeft) e.facing = 1;
      if (e.x >= e.patrolRight) e.facing = -1;
      e.speed = e.facing * 0.85;
    }
  }

  if (e.phase === "windup") e.pose = 2;
  if (e.phase === "dash") {
    // Alternate extended and compressed strides during the short charge.
    e.pose = 4 + Math.floor((ROOKIE_DASH - e.timer) / 4) % 2;
    const dashSpeed = e.facing * 4.5;
    // The Rookie needs a few strides to get traction on bare ice.
    e.speed = standingOn(e) === ICE ? toward(previousSpeed, dashSpeed, 0.35) : dashSpeed;
  }
  if (e.phase === "recover") e.pose = 3;

  walkGrabwell(e, !!recruited || canPursue);
  if (e.ledge) return;

  if (e.phase === "patrol") {
    if (e.speed) {
      e.walkTicks += 1;
      e.pose = Math.floor(e.walkTicks / 8) % 2;
    } else if (grounded) {
      e.facing *= -1;
    }
    return;
  }
  // Only a visible Momo can be caught. Hide mid-dash already flipped him to recover.
  if (e.phase === "dash" && !player.hidden) catchMomo(e);

  e.timer -= 1;
  if (e.phase === "dash" && (!e.speed || e.timer <= 0)) {
    e.phase = "recover";
    e.timer = ROOKIE_RECOVERY;
  } else if (e.timer <= 0 && e.phase === "windup") {
    e.phase = "dash";
    e.timer = ROOKIE_DASH;
  } else if (e.timer <= 0 && e.phase === "recover") {
    e.phase = "patrol";
  }
}

const ENEMIES = {
  rookie: {
    sprite: "rookie", w: 40, h: 40, bonk: true,
    setup: function (e, spot) {
      e.patrolLeft = spot[3];
      e.patrolRight = spot[4];
      e.phase = "patrol";
      e.timer = 0;
      e.walkTicks = 0;
      e.pad = { side: 13, top: 14, bottom: 0 };
    },
    tick: tickRookie,
    draw: function (e, view) {
      if (e.ledgeRest > 0) drawGrabwellCall(e.ledgeRestText, e, view);
      else if (e.searching) drawGrabwellCall("?", e, view);
    }
  },
  caveWarden: {
    sprite: "caveWarden", w: 48, h: 48,
    setup: function (e, spot) {
      e.postRadius = spot[3] || 0;
      e.hiddenTicks = 0;
      e.seenTicks = 0;
      e.plodTicks = 0;
      e.pad = { side: 20, top: 16, bottom: 0 };
      (shared.wardens ??= []).push(e);
    },
    tick: tickMineWarden,
    draw: function (e, view) {
      const call = e.call;
      if (call && (tickCount - call.since) % 95 < 62) {
        drawGrabwellCall(call === e.rubyAlarm ? "WHO'S THERE?" : "OVER THERE!", e, view);
      }
    }
  },
  catcher: {
    sprite: "catcher", w: 40, h: 40, bonk: true,
    setup: function (e) {
      e.jumpGain = level.catcher.jumpGain;
      e.jumpLimit = level.catcher.jumpLimit;
    },
    tick: function (e) {
      if (e.gone || !near(e, 2) || answerGrabwellCall(e)) return;
      // Where he has a `sight`, he stands about until Momo comes that close, and only then goes after her.
      if (level.catcher.sight && !e.seen) {
        if (Math.abs(player.x - e.x) > level.catcher.sight) return walk(e);
        e.seen = true;
      }
      runCatcher(e, level.catcher);
    }
  },
  // Mr. Catcher having a nap. He wakes if he hears Momo, and then he is after her: see `listen`.
  sleeper: {
    sprite: "sleeper", w: 40, h: 40, bonk: true,
    setup: function (e) {
      e.jumpGain = level.sleeper.jumpGain;
      e.jumpLimit = level.sleeper.jumpLimit;
      e.facing = -1;
      e.asleep = true;
      e.noise = 0;       // how much he has heard lately. Quiet lets it drain away again
      e.wokeAt = 0;
    },
    tick: function (e) {
      if (e.gone || !near(e, 2)) return;
      if (!e.asleep) return runCatcher(e, level.sleeper);
      walk(e);           // he only settles onto his perch
      listen(e);
      catchMomo(e);
    },
    draw: drawSleeper
  },
  gateWarden: {
    sprite: "gateWarden", w: 48, h: 48,
    setup: function (e, spot) {
      e.postLeft = spot[3];
      e.postRight = spot[4];
      e.solar = spot[5] === "solar";
      e.airTop = spot[6];
      e.airBottom = spot[7];
      if (e.solar) {
        e.right = spriteFrames(SPRITES.solarWarden.right);
        e.left = spriteFrames(SPRITES.solarWarden.left);
      }
      e.netCooldown = 24;
      e.packHeat = 0;
      e.laserShots = 0;
      e.burnout = 0;
      e.windup = 0;
      e.recover = 0;
      e.stride = 0;
      e.pad = { side: 20, top: 16, bottom: 0 };
    },
    tick: tickGateWarden,
    draw: function (e, view) {
      drawWardenThrust(e, view);
      if (e.noticedAt && tickCount - e.noticedAt < 32) {
        const age = tickCount - e.noticedAt;
        const x = e.x + e.w / 2 + e.facing * 11 - view.x;
        const y = e.y + 7 - view.y;
        ctx.save();
        halo(x, y, 17, "255, 155, 97", 0.65 * (1 - age / 32));
        glint(x, y, 4 + (age % 7), "#ffda97", 1 - age / 32);
        ctx.restore();
      }
      if (e.burnout) drawGrabwellCall(e.solar ? "THRUSTER FAULT!" : "RECHARGING", e, view);
      else if (e.windup > 0) drawGrabwellCall(e.solar ? "LASER NET!" : "NET!", e, view);
      if (e.net) drawGuardNet(e.net, view);
    }
  },
  // A miner who wandered down the old stair. Slow, and he shows the hop before he takes it.
  sentry: {
    sprite: "sentry", w: 40, h: 40,
    setup: function (e) {
      e.jumpGain = 1.2;
      e.jumpLimit = 1.6;
      e.seen = false;
    },
    tick: function (e) {
      if (e.gone || !near(e, 2) || answerGrabwellCall(e)) return;
      if (!e.seen) {
        if (Math.abs(player.x - e.x) > 220 || Math.abs(player.y - e.y) > 120) return walk(e);
        e.seen = true;
      }
      runCatcher(e, { speed: 1.15, hop: 0, clever: true });
    }
  },
  // Mr. Catcher on his beat with a torch: see runPatrol.
  patrol: {
    sprite: "catcher", w: 40, h: 40,
    setup: function (e, spot) {
      e.jumpGain = level.patrol.jumpGain;
      e.jumpLimit = level.patrol.jumpLimit;
      e.beat = [spot[3], spot[4]];
      e.phase = spot[5] || 0;
      e.post = spot[6] || 1;
      e.state = "beat";      // "beat", "after" her, or on his way "back"
      e.since = 0;           // the tick he last went after her, or gave up
      e.lost = 0;            // ticks since he last had sight of her
      e.stuck = 0;
    },
    tick: function (e) {
      if (!e.gone && near(e, 2) && !answerGrabwellCall(e)) runPatrol(e);
    },
    draw: drawPatrol
  },
  lavaBall: {
    sprite: "lavaBall", w: 180, h: 180,
    setup: function (e) {
      e.timerBoulder = true;
      e.always = true;
      e.rate = 4;
      e.baseSize = 180;
      e.maxSize = 320;
      e.sunk = 18;
      e.catchFull = true;
      e.intro = !!level.tubeIntro;
    },
    tick: function (e) {
      if (e.gone || e.intro) return;
      if (!near(e, 3) && !e.sinking) return;
      chaseTimerBoulder(e);
      if (!e.sinking && touching(e, player, true)) finish("caught");
    }
  },
  // Ceiling-fall rocks from the end pool's eruptions.
  magmaChunk: {
    sprite: "magmaChunk", w: 52, h: 52,
    setup: function (e) {
      e.hazard = true;
      e.always = true;
      e.rate = 3;
      e.pad = { side: 5, top: 5, bottom: 4 };
    },
    tick: function (e) {
      if (e.gone) return;
      fallMagmaChunk(e);
    }
  },
  stingray: {
    sprite: "stingray", w: 260, h: 83,
    setup: function (e) { e.jumpGain = 1; e.jumpLimit = 0.5; },
    tick: function (e) {
      if (!near(e, 2)) return;
      chaseMomo(e, 1);
      if (e.wantsJump || Math.random() * 100 < 1) e.downwardForce = -1;
      catchMomo(e);
      walk(e);
    }
  },
  shark: {
    sprite: "shark", w: 300, h: 150,
    tick: function (e) {
      const distance = Math.abs(player.x - e.x);
      if (distance > VIEW_W) return;
      chaseMomo(e, distance < e.w * 2 ? 1 : 0.1);
      catchMomo(e);
      drift(e);
    }
  },
  crab: {
    sprite: "crab", w: 90, h: 80,
    tick: function (e) {
      if (!near(e, 2)) return;
      chaseMomo(e, 0.5);
      if (Math.random() < 0.29) e.speed *= -0.9;
      catchMomo(e);
      walk(e);
    }
  },
  // A beach crab keeps to a stretch of sand and pinches whatever walks into him.
  beachCrab: {
    sprite: "crab", w: 70, h: 56,
    setup: function (e, spot) {
      e.leftBound = spot[3];
      e.rightBound = spot[4];
      e.facing = 1;
    },
    tick: function (e) {
      if (!near(e, 2)) return;
      let dir = e.facing || 1;
      if (e.x < e.leftBound) dir = 1;
      if (e.x + e.w > e.rightBound) dir = -1;
      e.facing = dir;
      e.speed = dir * 1.15;
      walk(e);
      catchMomo(e);
    }
  },
  seagull: {
    sprite: "seagull", w: 64, h: 40,
    setup: function (e, spot) {
      e.baseY = spot[2];
      e.leftBound = spot[3] || 400;
      e.rightBound = spot[4] || 4000;
      e.facing = 1;
      e.dive = 0;
      e.phase = spot[1] * 0.01;
    },
    tick: function (e) {
      if (!near(e, 2)) return;
      let dir = e.facing || 1;
      if (e.x < e.leftBound) dir = 1;
      if (e.x + e.w > e.rightBound) dir = -1;
      e.facing = dir;
      e.x += dir * 1.7;
      if (e.dive > 0) {
        e.dive -= 1;
        e.y += e.dive > 12 ? 3.2 : -2.4;
      } else {
        const glide = Math.sin(tickCount * 0.05 + e.phase) * 16;
        e.y += (e.baseY + glide - e.y) * 0.08;
        const dx = player.x - e.x;
        if (!anyScripted() && e.y < player.y - 30 && Math.abs(dx) < 160 && Math.abs(dx) > 24 && tickCount % 110 === 0) {
          e.dive = 26;
          e.facing = dx < 0 ? -1 : 1;
        }
      }
      if (!anyScripted() && touching(e, player)) finish("pecked");
    }
  },
  urchin: {
    sprite: "urchin", w: 48, h: 44,
    tick: function (e) {
      if (anyScripted() || tideLevel() > 0.45) return;
      if (touching(e, player)) finish("stung");
    }
  },
  tiger: {
    sprite: "tiger", w: 190, h: 180,
    setup: function (e, spot) {
      e.prowl = Math.random() > 0.5 ? 1 : -1;
      e.prowlTicks = Math.floor(Math.random() * 100) + 50;
      e.chaseTicks = 0;
      e.drinking = spot[3] === "drink";
      if (e.drinking) e.facing = -1;
    },
    tick: function (e) {
      const calm = e.drinking && shared.jungle && !shared.jungle.alert &&
        (!shared.jungle.safe || player.y + player.h < 500);
      if (calm) {
        e.speed = 0;
        e.facing = -1;
        e.bob = (e.bob || 0) + 1;
        walk(e);
        return;
      }
      if (player.hidden) e.chaseTicks = 0;  // lost her: back to prowling
      else if (Math.random() < 0.01) e.chaseTicks = 50;
      if (e.chaseTicks > 0) {
        chaseMomo(e, 1.5);
        e.chaseTicks -= 1;
      } else {
        e.speed = 0.5 * e.prowl;
        e.prowlTicks -= 1;
        if (e.prowlTicks <= 0) {
          e.prowl *= -1;
          e.prowlTicks = Math.floor(Math.random() * 100) + 50;
        }
      }
      catchMomo(e);
      walk(e);
    },
    draw: function (e, view) {
      if (!e.drinking || (shared.jungle && shared.jungle.alert)) return;
      const x = e.x + 16 - view.x;
      const y = e.y + e.h - 6 - view.y;
      ctx.strokeStyle = "rgba(180, 230, 220, 0.7)";
      ctx.lineWidth = 2;
      const ripple = (e.bob || 0) % 40;
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + ripple * 0.3, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  bigTiger: {
    sprite: "bigTiger", w: 480, h: 460,
    setup: function (e) { e.rate = 50; e.always = true; },  // the big tiger just sleeps
    tick: catchMomo
  },
  sunWave: sunWave(Math.cos, { ride: true, sprite: "suncarpet", aura: "rgba(255,220,80,0.35)" }),
  sunWaveLow: sunWave(Math.sin, { ride: true, sprite: "suncarpet", mid: 360, amp: 100, aura: "rgba(255,160,60,0.3)" }),
  sunCircle: sunCircle(false, { cx: 9000, cy: 280, r: 180, sprite: "sunray" }),
  sunCircle2: sunCircle(true, { cx: 9000, cy: 280, r: 180, phase: 1.2, sprite: "sunray" }),
  sunFerry: {
    sprite: "suncarpet", w: 234, h: 63, ride: true,
    setup: function(e, [, , y, right, farY, phase, pace]) {
      Object.assign(e, {homeY: y, farX: right, farY, phase, pace, wait: 0, outbound: false});
    },
    tick: tickSunFerry
  },
  sunGnat: {
    sprite: "sunray", w: 32, h: 24,
    setup: function(e, [, , , swarmX]) {
      Object.assign(e, {homeY: e.y, swarmX, lock: 0, dive: 0, recover: 0});
    },
    tick: tickSunGnat
  },
  sunMigrant: {
    sprite: "sunray", w: 144, h: 44,
    setup: function(e, [, , y, right, bath, period, offset]) {
      Object.assign(e, {homeY: y, farX: right, bath, period, offset, rate: 6, always: true});
    },
    tick: tickSunMigrant
  },
  // Rideable magic carpets — hop on top, cool off the crust.
  sunCarpet: sunWave(Math.cos, { ride: true, sprite: "suncarpet", w: 230, h: 70, speed: -3.0, amp: 100, mid: 290, period: 210,
    turnL: 380, turnR: 9000, aura: "rgba(255,230,120,0.35)" }),
  sunRibbon: sunWave(Math.sin, { ride: true, sprite: "sunribbon", w: 250, h: 68, speed: -2.6, amp: 140, mid: 250, period: 240,
    turnL: 1200, turnR: 9000, aura: "rgba(255,120,200,0.3)" }),
  sunSail: sunWave(Math.cos, { ride: true, sprite: "sunsail", w: 270, h: 74, speed: 2.8, amp: 90, mid: 330, period: 260,
    turnL: 2000, turnR: 8800, aura: "rgba(120,200,255,0.3)" }),
  // Hazards: toast on any touch.
  sunSpark: sunWave(Math.sin, { sprite: "sunspark", w: 100, h: 40, speed: -5.2, amp: 160, mid: 280, period: 140, catchFull: true,
    turnL: 2800, turnR: 9200, aura: "rgba(255,60,20,0.35)" }),
  sunEmber: sunWave(Math.cos, { sprite: "sunspark", w: 120, h: 44, speed: 4.6, amp: 120, mid: 360, period: 160, catchFull: true,
    turnL: 3000, turnR: 9000, aura: "rgba(255,140,40,0.3)" }),
  // Exit guardians around the planar tear.
  sunGuard: sunCircle(false, { cx: 9000, cy: 270, r: 200, w: 230, h: 70, spin: 0.014, sprite: "sunray",
    aura: "rgba(255,40,20,0.35)" }),
  sunGuard2: sunCircle(true, { cx: 9000, cy: 270, r: 200, w: 230, h: 70, spin: 0.014, phase: 1.6, sprite: "sunray",
    aura: "rgba(255,90,40,0.3)" }),
  sunGuard3: sunCircle(false, { cx: 9000, cy: 270, r: 110, w: 170, h: 56, spin: 0.02, phase: 0.7, sprite: "sunspark",
    aura: "rgba(255,200,80,0.3)" }),
  parrotRight: flyer("parrot", 1, -2.5, true),
  parrotLeft: flyer("parrot", -1, -2.5, true),
  batRight: flyer("bat", 1, 2.5, false),
  batLeft: flyer("bat", -1, 1.5, false),
  guardLeft: guard(1080 * 0.06, 1080 * 0.27),
  guardRight: guard(1080 * 0.62, 1080 * 0.90),
  guardMiddle: guard(396, 604),  // one 4-pixel step past 400 and 600, as in the original
  // The original's eight villagers, and five more who share a size and speed with one of them.
  villagerBow: villager("villagerBow", 90, 100, 1),
  villagerBlower: villager("villagerBlower", 90, 100, 1),
  villagerBeanie: villager("villagerBeanie", 90, 100, 1),
  villagerCap: villager("villagerCap", 130, 140, 1.2),
  villagerLeaf: villager("villagerLeaf", 130, 160, 0.8),
  villagerGranny: villager("villagerGranny", 130, 160, 0.8),
  villagerShades: villager("villagerShades", 130, 160, 1.5),
  villagerUncle: villager("villagerUncle", 180, 180, 0.2),
  villagerMohawk: villager("villagerMohawk", 100, 100, 1.4),
  villagerBowtie: villager("villagerBowtie", 110, 110, 1.1),
  villagerBalloon: villager("villagerBalloon", 110, 110, 1.1),
  villagerPartyhat: villager("villagerPartyhat", 170, 170, 0.75),
  villagerPiggyback: villager("villagerPiggyback", 170, 170, 0.75),
  // Momo's mum, on the balcony of the hall at the end of the street, and the balcony's railing. Nothing can
  // touch either of them. They are in this list to be drawn with everybody else: the railing after her, so
  // that it is in front of her. Her pictures (tools/make_villagers.py): 48 of waiting for Leaf Day, then 12 of
  // the reunion. She starts looping the wait; when Momo reaches the zebra float she spots her and the reunion
  // plays once, then holds on her proud smile.
  mum: {
    sprite: "mum", w: 500, h: 540,
    setup: function (e) { e.rate = 8; e.always = true; e.loopTo = 48; e.reunion = false; },
    tick: function (e) {
      if (e.reunion || player.x + player.w < 7400) return;
      e.reunion = true;
      e.loopTo = null;
      e.holdAt = 56;   // a proud, joyful picture near the end of the reunion
      e.frame = 48;    // first reunion picture (0-based)
      e.held = false;
    }
  },
  balconyRail: { sprite: "balconyRail", w: 340, h: 112, setup: function (e) { e.always = true; }, tick: function () {} }
};

function makeEnemy(spot) {
  const kind = ENEMIES[spot[0]];
  const e = makeBody(spot[1], spot[2], kind.w, kind.h);
  e.homeX = e.x;
  e.kind = kind;
  e.right = spriteFrames(SPRITES[kind.sprite].right);
  e.left = spriteFrames(SPRITES[kind.sprite].left);
  e.frame = 0;
  e.shown = 0;
  e.rate = 5;          // ticks between animation frames
  e.always = false;    // keep animating even when still
  // What an enemy that chases Momo is up to: see chaseMomo.
  e.facing = 1;        // which way it looks when it stands still: 1 right, -1 left
  e.going = 0;         // which way it tried to go last tick, and where it was then
  e.wasX = e.x;
  e.stumped = 0;       // ticks spent right under or over Momo, unable to reach her
  e.plan = null;       // the post it has gone to: { post, shift, ticks }
  e.strollWay = 0;     // strolling while she hides: -1, 0 or 1, and for how many more ticks
  e.strollTicks = 0;
  e.strollTurned = false;   // has it already turned back once on this stroll?
  e.wantsJump = false;
  if (kind.setup) kind.setup(e, spot);
  return e;
}

// ---------------------------------------------------------------- little effects

// Dust puffs, bubbles, sparkles, and gusts of wind. The game draws them itself instead of having them painted
// into Momo's pictures, so they only show up when something happens: a step, a landing, a breath.
const EFFECT_LIFE = { puff: 24, bubble: 80, sparkle: 28, gust: 16, lavaBubble: 36, grit: 40 };  // in ticks
let effects = [];

// `color` is for sparkles / lava bubbles. Without one they are gold.
function addEffect(kind, x, y, vx, vy, size, color) {
  if (effects.length < 100) effects.push({ kind: kind, x: x, y: y, vx: vx, vy: vy, size: size, color: color, age: 0 });
}

function tickEffects() {
  effects = effects.filter(function (e) {
    e.age += 1;
    e.x += e.vx;
    e.y += e.vy;
    if (e.kind === "bubble") {
      e.x += Math.sin(e.age / 7) * 0.3;
      if (solidAt(e.x, e.y - e.size)) return false;  // bubbles pop on the cave roof
    }
    if (e.kind === "lavaBubble") {
      e.x += Math.sin(e.age / 5) * 0.45;
      e.vy += 0.04;  // slow arc back down into the pool
    }
    if (e.kind === "grit") e.vy += 0.09;
    return e.age < EFFECT_LIFE[e.kind];
  });
}

function drawEffects(view) {
  effects.forEach(function (e) {
    const t = e.age / EFFECT_LIFE[e.kind];  // 0 when new, 1 when gone
    const x = e.x - view.x;
    const y = e.y - view.y;
    ctx.globalAlpha = Math.min(1, 2.5 * (1 - t));
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (e.kind === "sparkle") {
      const r = e.size * Math.sin(Math.PI * t);
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.fillStyle = e.color || "#fff6b0";
      ctx.strokeStyle = e.color ? "#ffffff" : "#f0b429";
    } else if (e.kind === "gust") {
      ctx.ellipse(x, y, e.size, 1, 0, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    } else if (e.kind === "bubble") {
      ctx.arc(x, y, e.size, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.strokeStyle = "#ffffff";
    } else if (e.kind === "lavaBubble") {
      const r = e.size * (0.7 + 0.5 * Math.sin(Math.PI * (1 - t)));
      ctx.ellipse(x, y, r * 1.1, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = e.color || "#ff8a20";
      ctx.strokeStyle = "#ffe45c";
    } else if (e.kind === "grit") {
      const r = e.size * (1 - 0.35 * t);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.55, y);
      ctx.lineTo(x, y + r * 0.8);
      ctx.lineTo(x - r * 0.55, y);
      ctx.closePath();
      ctx.fillStyle = e.color || "#ff6a88";
      ctx.strokeStyle = "#fff4f6";
    } else {
      ctx.arc(x, y, e.size * (0.6 + 0.9 * t), 0, Math.PI * 2);
      ctx.fillStyle = level.dust;
      ctx.strokeStyle = "rgba(51, 51, 74, 0.3)";
    }
    ctx.fill();
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- Momo

// Momo's pictures come from tools/make_momo.py: one sheet per outfit, one row per action.
// She is drawn a little bigger than her collision box, standing on the middle of its bottom edge.
const MOMO = {
  frame: 224,    // each picture on the sheet is 224 x 224
  box: 136,      // the square of the picture that matches her collision box
  ground: 192,   // where her hooves meet the ground in the picture
  rows: { stand: 0, run: 1, up: 2, down: 3, hide: 4 }
};
const TRAIL = ["#ff7eb6", "#ffb14a", "#ffe45c", "#8ff0a4", "#7ecbff", "#c9a2ff"];  // sparkle colours in a tailwind
let momoSheet = null;

function makeMomo(p) {
  const m = makeBody(p.x, p.y, p.w, p.h);
  m.jumpGain = p.jumpGain;
  m.jumpLimit = p.jumpLimit;
  m.facing = 1;          // 1 looks right, -1 looks left
  m.hidden = false;      // hiding: enemies that chase her lose track of her
  m.action = "stand";    // the row of pictures on show
  m.actionTicks = 0;
  m.fallTicks = 0;
  m.col = 0;
  m.airTicks = 0;
  m.squash = 0;          // above 0 she is squashed flat, below 0 stretched tall
  m.wind = 0;            // 0 to 1: how strong a tailwind the birds are giving her
  m.ride = null;         // on the volcano's long-neck: "slide" along its back, then "flung" off its tail
  m.loud = 0;            // the noise she is making this tick, for sleepers to hear: see `listen`
  m.boarded = null;      // the tick she climbed into the rocket at the end of Ice World
  m.lifted = false;      // a lift beam has her: she falls up, and stands on ceilings
  m.pull = 0;            // how fast she falls in a beam. 0 outside one: the level's gravity
  m.roll = 0;            // how far she has turned over, 0 to 1
  return m;
}

// The way out of the volcano is a ride on the long-neck at the end of it. Once Momo is standing on it,
// anywhere along its back, she slides down its neck and up its tail, and the tail flings her off the
// side of the screen, which wins the level. From the moment she is on, the player has no say in it.

// Is she on the ride? This is also what starts it.
function onDinoRide() {
  const d = level.dinoRide;
  if (!d) return false;
  if (!player.ride) {
    const x = player.x + player.w / 2;
    const feet = player.y + player.h;
    const standing = player.downwardForce === 0 && onGround(player);
    if (!standing || x < d.back.x0 || x > d.back.x1 || feet < d.back.y0 || feet > d.back.y1) return false;
    player.ride = "slide";
    player.rideAt = tickCount;
  }
  return true;
}

// One tick of the ride. It moves her itself, in place of `walk`.
function rideDino() {
  const d = level.dinoRide;
  const m = player;
  m.facing = 1;
  if (m.ride === "flung") {
    m.x += m.speed;
    m.y += m.downwardForce;
    m.downwardForce += d.fling.slow;
    if (m.x > collision.width + m.w / 2 || m.y + m.h < 0) finish("win");   // out of sight: off the side, or the top
    return;
  }
  m.speed = d.speed;
  m.downwardForce = 0;
  m.x += d.speed;
  // Keep her hooves on its back however steep it gets: find the top of it under the middle of her.
  const x = m.x + m.w / 2;
  let y = m.y + m.h;
  while (solidAt(x, y - 1)) y -= 1;
  while (!solidAt(x, y) && y < collision.height) y += 1;
  m.y = y - m.h;
  if (x >= d.back.x1) {
    // The tip of its tail lets go of her.
    m.ride = "flung";
    m.flungAt = tickCount;
    m.speed = d.fling.x;
    m.downwardForce = d.fling.y;
    m.squash = -1;
    kickDust([-1.1, 1.1]);
    if (level.jumpSound) playEffect(level.jumpSound);
  }
}

// The long-neck is drawn by the game, not painted into the level, so that it can move. Its tail sways, and
// whips up as it flings Momo. It chews the leaves in its mouth, blinks, and watches her come. For as long
// as she is riding it holds its tail still for her and shuts its eye in a grin.
const LONG_NECK = {
  sway: 4,           // how far its tail swings each way as it stands about, in degrees
  swayTicks: 45,     // how slowly it swings: a full swing there and back takes about six times this many ticks
  settle: 12,        // ticks its tail takes to come to rest once she is on its back
  whip: [9, 16, 23, 30, 30, 30, 30, 30, 23, 23, 16, 16, 9, 9, 4, 4],   // its tail's angle, tick by tick, after it lets go of her
  leaves: [[168, 25], [200, 22], [138, 20]],   // the leaves in its mouth: which way each one points, in degrees, and its length
  blinkEvery: 210,   // ticks from one blink to the next
  ink: "#17504A"
};
let longNeckSheet = null;

function drawLongNeck(view) {
  const d = level.dinoRide;
  const f = d.frame;
  if (f.x + f.w < view.x || f.x > view.x + view.w) return;
  const riding = !!player.ride;
  ctx.save();
  ctx.translate(-Math.round(view.x), -Math.round(view.y));

  // The picture whose tail is nearest the angle wanted.
  let bend = LONG_NECK.sway * Math.sin(tickCount / LONG_NECK.swayTicks);
  if (riding) bend *= Math.max(0, 1 - (tickCount - player.rideAt) / LONG_NECK.settle);
  if (player.ride === "flung") bend = LONG_NECK.whip[tickCount - player.flungAt] || 0;
  let picture = 0;
  d.bends.forEach(function (angle, i) {
    if (Math.abs(angle - bend) < Math.abs(d.bends[picture] - bend)) picture = i;
  });
  ctx.drawImage(longNeckSheet, picture * f.w, 0, f.w, f.h, f.x, f.y, f.w, f.h);

  // The leaves bob as it chews: a few chews, then a rest.
  const chew = riding ? 0 : Math.sin(tickCount / 5) * Math.max(0, Math.sin(tickCount / 70));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 1.8;
  ctx.fillStyle = "#35B24E";    // the greens of the tree it is eating
  ctx.strokeStyle = "#125F2C";
  LONG_NECK.leaves.forEach(function (leaf) {
    const length = leaf[1];
    const wide = length * 0.28;
    ctx.save();
    ctx.translate(d.mouth.x, d.mouth.y + chew);
    ctx.rotate((leaf[0] + chew * 6) * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(length * 0.3, -wide, length * 0.75, -wide, length, 0);
    ctx.bezierCurveTo(length * 0.75, wide, length * 0.3, wide, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  const e = d.eye;
  ctx.strokeStyle = LONG_NECK.ink;
  if (riding || tickCount % LONG_NECK.blinkEvery < 7) {
    // Shut: one curved line. A grin curves up in the middle, a blink curves down.
    const dip = riding ? -1 : 1;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(e.x - 9, e.y + 1.5 - 2.5 * dip);
    ctx.quadraticCurveTo(e.x, e.y + 1.5 + 9.5 * dip, e.x + 9, e.y + 1.5 - 2.5 * dip);
    ctx.stroke();
  } else {
    // Open, and looking at Momo wherever she is.
    const dx = player.x + player.w / 2 - e.x;
    const dy = player.y + player.h / 2 - e.y;
    const far = Math.hypot(dx, dy) || 1;
    const x = e.x + 3 * dx / far;
    const y = e.y + 2.5 * dy / far;
    const dot = function (cx, cy, rx, ry, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    dot(e.x, e.y, 9.5, 11, "#ffffff");
    dot(x, y, 5.8, 7, "#1B1B28");
    dot(x + 2.5, y - 3.5, 2.4, 2.4, "#ffffff");
    dot(x - 2.5, y + 3.5, 1.1, 1.1, "#ffffff");
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, 9.5, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function momoDoing() {
  if (player.ride) return "up";   // the same happy leap all the way down the long-neck and off its tail
  if (player.hidden) return "hide";
  if (player.downwardForce < 0) return "up";
  // Under water she keeps paddling along while she sinks.
  if (level.water && player.speed !== 0) return "run";
  if (player.downwardForce > 0) return "down";
  if (level.slide) {
    // Where she can slide, her legs only go while she is trotting. Otherwise she glides, or crouches to brake.
    if (keys.left || keys.right) return "run";
    return keys.down && Math.abs(player.speed) >= 0.5 ? "hide" : "stand";
  }
  return player.speed !== 0 ? "run" : "stand";
}

// A burst of dust at her hooves. Each number in `sides` is one puff: how far to the side it starts and drifts.
function kickDust(sides) {
  if (!level.dust) return;
  const unit = player.h / 40;
  sides.forEach(function (side) {
    addEffect("puff", player.x + player.w / 2 + side * 6 * unit, hoovesY(player) - (player.lifted ? -3 : 3) * unit,
      side * 0.45 * unit, -0.1 * unit, 3.6 * unit);
  });
}

// The height of her hooves: the bottom of her box, or the top of it when she is standing on a ceiling.
function hoovesY(m) {
  return m.lifted ? m.y : m.y + m.h;
}

function animateMomo() {
  const m = player;
  const doing = momoDoing();
  m.roll = toward(m.roll, m.lifted ? 1 : 0, 0.125);
  // A fall has to last a moment before she shows it, so a bump in the ground does not make her flicker.
  m.fallTicks = doing === "down" ? m.fallTicks + 1 : 0;
  if (doing !== m.action && (doing !== "down" || m.fallTicks > 2)) {
    m.action = doing;
    m.actionTicks = 0;
  }
  const t = m.actionTicks;
  m.actionTicks += 1;
  if (m.action === "stand") m.col = t % 220 >= 212 ? 3 : [0, 1, 2, 1][Math.floor(t / 14) % 4];  // breathe, and blink now and then
  else if (m.action === "run") m.col = Math.floor(t / (level.player.speed > 3 ? 4 : 6)) % 6;
  else if (m.action === "hide") m.col = 0;  // holding perfectly still
  else m.col = Math.floor(t / 5) % 4;

  const unit = m.h / 40;  // effects grow with her
  const midX = m.x + m.w / 2;
  const feetY = hoovesY(m) + (m.lifted ? 6 * unit : 0);
  m.squash *= 0.8;
  if (m.downwardForce !== 0) {
    m.airTicks += 1;
  } else {
    if (m.airTicks > 16) m.loud = 99;   // the thump of a landing
    if (level.dust && m.airTicks > 8) {
      // Landing: a squash and a burst of dust.
      m.squash = 1;
      kickDust([-1.5, -0.5, 0.5, 1.5]);
    }
    m.airTicks = 0;
    if (level.dust && m.speed !== 0 && tickCount % 8 === 0) {
      addEffect("puff", midX - m.facing * m.w * 0.3, feetY - 3 * unit, -m.facing * 0.3 * unit, -0.15 * unit, 3.2 * unit);
    }
    if (level.slide && m.action === "hide" && !m.hidden && tickCount % 3 === 0) {
      // Braking: her hooves throw up a spray of ice in front of her.
      const way = m.speed < 0 ? -1 : 1;
      addEffect("puff", midX + way * m.w * 0.45, feetY - 2 * unit, way * (0.6 + Math.random()) * unit, -(0.5 + Math.random() * 0.6) * unit, 2.6 * unit);
    }
  }
  if (level.water && !m.hidden && tickCount % (m.action === "up" ? 10 : 34) === 0) {  // she holds her breath to hide
    addEffect("bubble", midX + m.facing * m.w * 0.55, feetY - m.h * 1.1, 0, -0.7 * unit, (1.6 + Math.random() * 1.6) * unit);
  }
  if (level.sparkles) {
    // Flapping sheds gold sparkles. In a tailwind they keep coming: more of them, bigger, and in every colour.
    const windy = m.wind > 0.05;
    const every = Math.max(1, Math.round(4 - 3 * m.wind));
    if ((windy || m.action === "up") && tickCount % every === 0) {
      addEffect("sparkle", midX - m.facing * m.w * 0.15 + (Math.random() - 0.5) * m.w * 0.6,
        feetY - (0.5 + Math.random() * 0.5) * m.h, -m.facing * 0.3 * unit, 0.5 * unit,
        (2.5 + Math.random() * 2.5) * unit * (1 + m.wind), windy ? TRAIL[Math.floor(tickCount / every) % TRAIL.length] : null);
    }
    if (m.wind > 0.3 && tickCount % 5 === 0) {
      // Streaks of wind blow past her.
      addEffect("gust", m.x - Math.random() * m.w, m.y + (Math.random() * 1.2 - 0.1) * m.h, m.speed + 3, 0, (8 + Math.random() * 8) * unit);
    }
  }
}

let momoTint = null;

function momoHeatFlush() {
  // Beach heat shows on her body: 0 is cool, 1 is about to toast.
  if (!level.heat || level.heat.mode !== "beach" || !shared.heat) return 0;
  return Math.min(1, shared.heat / level.heat.max);
}

function drawMomoFrame(sheetX, sheetY, size, scale) {
  const flush = momoHeatFlush();
  if (flush < 0.03) {
    ctx.drawImage(momoSheet, sheetX, sheetY, MOMO.frame, MOMO.frame, -size / 2, -MOMO.ground * scale, size, size);
    return;
  }
  if (!momoTint) momoTint = document.createElement("canvas");
  if (momoTint.width !== MOMO.frame) {
    momoTint.width = MOMO.frame;
    momoTint.height = MOMO.frame;
  }
  const tctx = momoTint.getContext("2d");
  tctx.clearRect(0, 0, MOMO.frame, MOMO.frame);
  tctx.drawImage(momoSheet, sheetX, sheetY, MOMO.frame, MOMO.frame, 0, 0, MOMO.frame, MOMO.frame);
  tctx.globalCompositeOperation = "source-atop";
  tctx.fillStyle = "rgba(255," + Math.floor(90 - 70 * flush) + "," + Math.floor(50 * (1 - flush)) + "," +
    (0.18 + 0.62 * flush) + ")";
  tctx.fillRect(0, 0, MOMO.frame, MOMO.frame);
  tctx.globalCompositeOperation = "source-over";
  ctx.drawImage(momoTint, -size / 2, -MOMO.ground * scale, size, size);
}

function drawMomo(view) {
  const m = player;
  const scale = m.h / MOMO.box;
  const size = MOMO.frame * scale;
  // Climbing into the rocket, she fades from sight as its hatch shuts on her.
  const aboard = m.boarded === null ? 0 : (tickCount - m.boarded) / LAUNCH.shut;
  if (aboard >= 1) return;
  ctx.save();
  ctx.globalAlpha = 1 - aboard;
  // In a lift beam she rolls over about her middle, to stand on the ceiling.
  ctx.translate(Math.round(m.x + m.w / 2 - view.x), Math.round(m.y + m.h / 2 - view.y));
  ctx.rotate(m.roll * Math.PI);
  // Put the origin at her hooves, so turning around, squashing, and stretching all happen about that spot.
  ctx.translate(0, m.h / 2);
  ctx.scale((m.roll > 0.5 ? -1 : 1) * m.facing * (1 + 0.14 * m.squash), 1 - 0.14 * m.squash);
  const row = MOMO.rows[m.action] * MOMO.frame;
  // Hiding, she fades until she is mostly see-through. Her stripes, the next picture along, stay at full strength.
  if (m.hidden) ctx.globalAlpha = 1 - 0.6 * Math.min(1, m.actionTicks / 10);
  drawMomoFrame(m.col * MOMO.frame, row, size, scale);
  if (m.hidden) {
    ctx.globalAlpha = 1;
    drawMomoFrame(MOMO.frame, row, size, scale);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- birds and storms

// Friendly flocks of birds. Fly along with one and it shares its tailwind:
// the longer Momo keeps up, the faster they all go.
const BIRDS = {
  sheet: "art/sprites/birds.png",  // from tools/make_sprites.py: 4 wing beats across, 3 colours down
  cell: 96,          // each picture on the sheet is 96 x 96
  size: 48,          // how big a bird is drawn
  speed: 3,          // a flock on its own is a little faster than Momo on her own
  windSpeed: 2,      // how much faster it flies with Momo at full tailwind
  boost: 1.55,       // how much of her own speed a full tailwind adds to Momo: just enough to outpace the flock
  gain: 150,         // ticks of flying together to build a full tailwind
  fade: 300,         // ticks for the tailwind to die away afterwards
  places: [[0, 0], [-38, -26], [-38, 26], [-76, -52], [-76, 52], [-114, -78], [-114, 78]]  // a V, leader first
};
let flock = null;      // { x, y, lane, age }: where the leader is, and the height the flock keeps to
let flockWait = 0;     // ticks until the next flock arrives

// How low the storm clouds hang over a stretch of sky, or 0 where the sky is clear.
function stormBottom(fromX, toX) {
  let bottom = 0;
  for (let x = fromX; x <= toX; x += 100) {
    for (let y = level.highLine; y > bottom; y -= 16) {
      if (cellAt(x, y) === PIT) bottom = y;
    }
  }
  return bottom;
}

function tickBirds() {
  const midX = player.x + player.w / 2;
  const midY = player.y + player.h / 2;
  if (!flock) {
    flockWait -= 1;
    if (flockWait <= 0) {
      // A new flock comes in from behind, at about Momo's height.
      const lane = clamp(midY, 170, collision.height - 275);
      flock = { x: midX - VIEW_W * 0.35 - 60, y: lane, lane: lane, age: 0 };
    }
  }
  let riding = false;
  if (flock) {
    flock.age += 1;
    flock.x += BIRDS.speed + BIRDS.windSpeed * player.wind;
    // The flock bobs gently along its lane, and dips well ahead of time to pass under storm clouds.
    const storm = stormBottom(flock.x - 200, flock.x + 1400);
    const top = storm ? storm + 188 : 110;
    const bottom = Math.max(top, collision.height - 215);
    const aim = clamp(flock.lane + Math.sin(flock.age / 80) * 60, top, bottom);
    flock.y += clamp(aim - flock.y, -1.5, 1.5);
    // Momo is flying with the flock anywhere from its tail to just in front of its leader.
    const ahead = midX - flock.x;
    riding = ahead > -300 && ahead < 140 && Math.abs(midY - flock.y) < 120;
    if (ahead < -VIEW_W || ahead > VIEW_W * 0.6) {
      // Out of sight. The next flock comes along in a little while.
      flock = null;
      flockWait = 300 + Math.random() * 240;
    }
  }
  player.wind = clamp(player.wind + (riding ? 1 / BIRDS.gain : -1 / BIRDS.fade), 0, 1);
}

function drawBirds(view) {
  const sheet = spriteFrames([BIRDS.sheet])[0];
  if (!flock || !sheet.naturalWidth) return;
  BIRDS.places.forEach(function (place, i) {
    const x = flock.x + place[0] - view.x;
    const y = flock.y + place[1] + Math.sin(flock.age / 12 + i * 2) * 4 - view.y;
    const beat = Math.floor(flock.age / 5 + i * 1.5) % 4;
    ctx.drawImage(sheet, beat * BIRDS.cell, (i % 3) * BIRDS.cell, BIRDS.cell, BIRDS.cell,
      Math.round(x - BIRDS.size / 2), Math.round(y - BIRDS.size / 2), BIRDS.size, BIRDS.size);
  });
}

// Lightning inside the storm clouds: short jagged bolts that flash and fade.
const BOLT_LIFE = 10;  // in ticks
let bolts = [];

function crackle() {
  bolts = bolts.filter(function (bolt) {
    bolt.age += 1;
    return bolt.age < BOLT_LIFE;
  });
  if (Math.random() > 0.18) return;
  // Try a few spots near the screen. From the first one inside a storm cloud, a bolt zigzags down to the cloud's edge.
  for (let tries = 0; tries < 6; tries += 1) {
    let x = player.x + (Math.random() * 1.6 - 0.5) * VIEW_W;
    let y = Math.random() * level.highLine * 0.5;
    const points = [];
    while (points.length < 9 && cellAt(x, y) === PIT) {
      points.push([x, y]);
      x += (Math.random() - 0.5) * 80;
      y += 22 + Math.random() * 28;
    }
    if (points.length > 2) {
      bolts.push({ points: points, age: 0 });
      return;
    }
  }
}

function drawBolts(view) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  bolts.forEach(function (bolt) {
    ctx.globalAlpha = 1 - bolt.age / BOLT_LIFE;
    ctx.beginPath();
    bolt.points.forEach(function (point) { ctx.lineTo(point[0] - view.x, point[1] - view.y); });
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#ffe45c";
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- screens

function hideScreens() {
  ["title", "modal", "banner", "soundtrack", "levels", "ending"].forEach(function (id) {
    document.getElementById(id).classList.add("hidden");
  });
}

function showTitle() {
  running = false;
  level = null;
  hideScreens();
  titleEl.classList.remove("hidden");
  playMusic(TITLE_MUSIC);
}

function showBanner(title, text, label, action) {
  running = false;
  bannerTitle.textContent = title;
  bannerText.textContent = text;
  bannerAction.textContent = label;
  bannerAction.onclick = action;
  bannerEl.classList.remove("hidden");
}

function showModal(spec, onClick) {
  running = false;
  modalEl.className = "modal bar-" + spec.bar;
  modalTitle.textContent = spec.title;
  modalFace.src = asset(spec.face);
  modalAction.textContent = spec.action;
  modalEl.onclick = function () {
    modalEl.classList.add("hidden");
    onClick();
  };
}

function finish(state) {
  if (endState) return;
  endState = state;
  music.pause();
  if (state === "win" || state === "blue") {
    const next = state === "blue" && level.blueNext ? level.blueNext : level.next;
    playEffect("sound/Win1.m4a");
    showModal(level.win || MODALS.win, function () {
      cameFrom = levelId;
      if (next === "ending") showEnding(0);
      else startLevel(next);
    });
    return;
  }
  const spec = level[state];     // each way of losing has its own screen: caught, pit, highPit, spotted, zapped
  const again = levelId;
  if (!spec) {
    startLevel(again, true);
    return;
  }
  playEffect("sound/lose_fx.m4a");
  showModal(spec, function () { startLevel(again, true); });
}

// ---------------------------------------------------------------- the game loop

function controlMomo() {
  if (anyScripted()) return;
  const p = level.player;
  if (level.slide) {
    slideMomo();
  } else {
    if (keys.right) player.speed = p.speed * (1 + BIRDS.boost * player.wind);  // a tailwind only helps going right
    if (keys.left) player.speed = -p.speed;
    if (!keys.left && !keys.right) player.speed = 0;
    if (player.speed !== 0) player.facing = player.speed < 0 ? -1 : 1;
  }
  if (player.rubyRide != null) {
    const b = level.rubies[player.rubyRide].box;
    if (player.x + player.w <= b[0] || player.x >= b[2]) player.rubyRide = null;
  }
  if (player.rubbleStun > 0) {
    player.rubbleStun -= 1;
    player.speed = player.rubblePush;
    jumpHeld = keys.up;
    return;
  }
  if (p.swim) {
    // Swimming and flying: hold up to keep rising.
    if (keys.up) {
      player.downwardForce = p.jump;
      if (level.jumpSound && Math.random() < level.swimSoundChance && (stinger.paused || stinger.ended)) {
        playEffect(level.jumpSound);
      }
    }
  } else if (keys.up && !jumpHeld && (onGround(player) || player.rubyRide != null)) {
    player.rubyRide = null;
    const cart = level.oreSorters && riddenShuttle();
    if (cart && level.oreSorters.some(bar => bar.x > cart.left && bar.x < cart.right &&
        Math.abs(player.x - bar.x) < 150)) {
      player.sorterJump = cart.speed;
    }
    player.downwardForce = p.jump;
    player.jumpHeight = 0;
    player.squash = -1;  // stretch as she takes off
    player.loud = 99;    // the thump of a jump
    kickDust([-0.8, 0.8]);
    if (level.jumpSound) playEffect(level.jumpSound);
  }
  jumpHeld = keys.up;
}

// ---------------------------------------------------------------- slipping and sliding

function toward(value, target, step) {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

// What a body's feet are on: SOLID, which has grip, or ICE. EMPTY when it is in the air.
// Uses floor tops only, so a wall beside her never reads as the ground under her.
function standingOn(b) {
  if (b.downwardForce < 0) return EMPTY;
  const xs = [b.x + b.w / 2, b.x + 6, b.x + b.w - 6];
  for (let i = 0; i < xs.length; i += 1) {
    for (let gap = 0; gap <= level.standOffset; gap += 1) {
      const y = b.y + b.h + gap;
      if (!floorAt(xs[i], y)) continue;
      const cell = cellAt(xs[i], y);
      if (cell === SOLID || cell === ICE) return cell;
      if (softSolidAt(xs[i], y)) return SOLID;
    }
  }
  return EMPTY;
}

// How steeply the ground under a body falls away to the right: 0.5 is one down for every two along.
// It is negative where the ground climbs to the right, and 0 at an edge.
function slopeUnder(b) {
  const feet = b.y + b.h;
  const top = function (x) {
    for (let y = feet - 20; y <= feet + 20; y += 1) {
      if (floorAt(x, y)) return y;
    }
    return null;
  };
  const left = top(b.x + 6);
  const right = top(b.x + b.w - 6);
  return left === null || right === null ? 0 : (right - left) / (b.w - 12);
}

// How Momo moves in a level with `slide`. On snow she has grip, as she has everywhere else. On bare ice she
// is slow to get going and slow to stop, a slope pulls her down it, and she keeps her speed when she lets go
// of the keys. Holding down digs her hooves in, which is the quickest way to stop. In the air she keeps the
// speed she left the ground with, and can steer a little.
function slideMomo() {
  const s = level.slide;
  const m = player;
  const want = keys.left ? -level.player.speed : keys.right ? level.player.speed : 0;
  const under = standingOn(m);
  if (under === EMPTY) {
    if (want !== 0 && want * (want - m.speed) > 0) m.speed = toward(m.speed, want, s.air);
  } else if (under === ICE) {
    const slope = slopeUnder(m);
    m.speed += s.pull * slope / (1 + slope * slope);
    if (keys.down) m.speed = toward(m.speed, 0, s.brake);
    else if (want === 0) m.speed = toward(m.speed, 0, s.coast);
    else if (want * m.speed < 0) m.speed = toward(m.speed, want, s.brake);    // turning back: she skids to a stop first
    else if (Math.abs(m.speed) > Math.abs(want)) m.speed = toward(m.speed, want, s.coast);   // faster than she can trot
    else m.speed = toward(m.speed, want, s.grip);
    m.speed = clamp(m.speed, -s.max, s.max);
  } else {
    m.speed = toward(m.speed, want, s.snow);
  }
  if (want !== 0) m.facing = want < 0 ? -1 : 1;
  else if (Math.abs(m.speed) > 0.5) m.facing = m.speed < 0 ? -1 : 1;
}

// ---------------------------------------------------------------- falling rubies and mining lifts

// Soft solids: not in the collision map. Rubies, lifts and carpets are one-way top strips so a
// descending cabin never pins Momo. Mine carts keep a full body for Grabwell pathing (3rd arg set),
// and only their deck strip counts as a standable floor.
function softSolidAt(x, y, passingCart) {
  if (level.rubies && shared.ruby) {
    for (let i = 0; i < level.rubies.length; i += 1) {
      if (shared.ruby[i].fallenAt) continue;
      const b = level.rubies[i].box;
      if (x >= b[0] && x < b[2] && y >= b[1] && y < b[1] + 4) return true;
    }
  }
  if (shared.mineCarts) {
    const pathing = arguments.length >= 3;
    for (let i = 0; i < shared.mineCarts.length; i += 1) {
      const cart = shared.mineCarts[i];
      if (cart === passingCart || x < cart.x || x >= cart.x + CART_WIDTH) continue;
      const deck = cart.floor - CART_HEIGHT;
      if (pathing) {
        if (y >= deck && y < cart.floor) return true;
      } else if (y >= deck && y < deck + 3) {
        return true;
      }
    }
  }
  if (level.lifts) {
    for (let i = 0; i < level.lifts.length; i += 1) {
      const cab = liftFloor(level.lifts[i]);
      if (x >= cab.x0 && x < cab.x1 && y >= cab.y && y < cab.y + 3) return true;
    }
  }
  if (level.sunPerches?.some(([left, right, top]) => x >= left && x < right && y >= top && y < top + 3)) return true;
  // Rideable sun carpets: only their top strip is solid.
  if (enemies) {
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.kind.ride || e.gone) continue;
      if (x >= e.x + 6 && x < e.x + e.w - 6 && y >= e.y - 2 && y < e.y + 4) return true;
    }
  }
  return false;
}

function sunFerryUnder(body) {
  return enemies.find(e => e.kind === ENEMIES.sunFerry && body.downwardForce >= 0 &&
    body.x + body.w > e.x + 9 && body.x < e.x + e.w - 9 &&
    Math.abs(body.y + body.h - e.y) < 10);
}

function sunWingCover() {
  return Boolean(shared.sunBelly);
}

function updateSunBelly() {
  const want = keys.down && !keys.up && !keys.left && !keys.right;
  const mount = shared.sunBelly || sunFerryUnder(player);
  if (!mount) return;
  if (want) {
    shared.sunBelly = mount;
    player.speed = 0;
    player.downwardForce = 0;
  } else if (shared.sunBelly) {
    player.y = mount.y - player.h;
    shared.sunBelly = null;
  }
}

function tickSunMigrant(e) {
  const at = (tickCount + e.offset) / e.period * Math.PI * 2;
  const course = (1 - Math.cos(at)) / 2;
  e.x = e.homeX + (e.farX - e.homeX) * course;
  const approachingBath = e.bath ? clamp(1 - Math.abs(e.x + e.w / 2 - e.bath) / 315, 0, 1) : 0;
  e.y = e.homeY + Math.sin(at * 2) * 21 + 202 * Math.sin(approachingBath * Math.PI / 2) ** 2;
  e.facing = Math.sin(at) < 0 ? -1 : 1;
  catchMomo(e);
}

function tickSunFerry(e) {
  if (sunScripted()) return;
  const rider = shared.sunBelly === e || (!shared.sunBelly && sunFerryUnder(player) === e);
  const before = e.x;
  if (e.x === e.homeX && !rider && !e.outbound) {
    e.y = e.homeY;
    return;
  }
  if (e.wait > 0) {
    e.wait--;
  } else {
    if (e.x === e.homeX) e.outbound = true;
    e.x = toward(e.x, e.outbound ? e.farX : e.homeX, e.pace);
    if (e.x === e.farX) {
      e.outbound = false;
      e.wait = 110;
    }
  }
  const progress = (e.x - e.homeX) / (e.farX - e.homeX);
  e.y = e.homeY + (e.farY - e.homeY) * progress -
    Math.sin(Math.PI * progress) * (e.phase === 2 ? 94 : 38) +
    Math.sin(progress * Math.PI * 4) * (e.phase === 2 ? 18 : 7);
  e.facing = e.outbound || e.wait ? 1 : -1;
  if (!rider) return;
  if (!shared.sunShadeCoach) {
    shared.sunShadeCoach = tickCount;
  }
  player.x += e.x - before;
  player.y = shared.sunBelly === e ? e.y + 42 : e.y - player.h;
  player.downwardForce = 0;
  shared.ridingCarpet = true;
}

function tickSunGnat(e) {
  const target = player.x + player.w / 2;
  const nearby = Math.abs(target - e.swarmX) <= 410;
  const drift = tickCount * 0.027 + e.swarmX;
  const buzz = tickCount * 0.19 + e.homeX;
  const orbitX = e.homeX + Math.sin(drift * 0.73) * 45 + Math.sin(buzz) * 17;
  const orbitY = e.homeY + Math.sin(drift) * 66 + Math.cos(buzz * 1.1) * 14;
  const covered = sunWingCover();
  e.facing = target < e.x + e.w / 2 ? -1 : 1;
  if (!e.dive && !e.recover) {
    e.x = orbitX;
    e.y = orbitY;
    const inFlareSea = level.sunFlareSea.some(([left, right]) => target >= left && target < right);
    const exposed = nearby && !inFlareSea && !covered && (sunFerryUnder(player) || player.y > 402) &&
      Math.abs(target - e.x) < 210 && Math.abs(player.y - e.y) < 180;
    e.lock = exposed ? Math.min(28, e.lock + 1) : Math.max(0, e.lock - 3);
    if (e.lock === 28) {
      e.dive = 43;
      e.aimX = target;
      e.aimY = player.y + 14;
    }
  }
  if (e.dive && (covered || level.sunFlareSea.some(([left, right]) => e.x >= left - 20 && e.x < right))) {
    e.dive = 0;
    e.recover = 55;
    e.lock = 0;
  }
  if (e.dive > 0) {
    e.dive--;
    if (e.dive > 17) {
      e.aimX = toward(e.aimX, target, 4.2);
      e.aimY = toward(e.aimY, player.y + 15, 3.1);
    }
    e.x = toward(e.x, e.aimX - e.w / 2, 8.0) + Math.sin(e.dive * 0.8) * 1.9;
    e.y = toward(e.y, e.aimY, 6.9) + Math.sin(e.dive * 1.1) * 3.0;
    catchMomo(e);
    if (!e.dive) { e.recover = 105; e.lock = 0; }
  } else if (e.recover > 0) {
    e.recover--;
    e.x = toward(e.x, orbitX, 3.8);
    e.y = toward(e.y, orbitY, 4.1);
  }
}

const SUN_PLASMA_BASE = 524;
const SUN_FLARE_IGNITION = 44;
const SUN_FLARE_LIFTOFF = 82;
const SUN_FLARE_END = 116;

function sunFlareState(period, offset, height, tick = tickCount) {
  const phase = (tick + offset) % period;
  const build = clamp((phase - 19) / (SUN_FLARE_IGNITION - 19), 0, 1);
  const surge = clamp((phase - SUN_FLARE_IGNITION) / (SUN_FLARE_LIFTOFF - SUN_FLARE_IGNITION), 0, 1);
  const lift = clamp((phase - SUN_FLARE_LIFTOFF) / (SUN_FLARE_END - SUN_FLARE_LIFTOFF), 0, 1);
  return {
    height: height * (0.12 + 0.58 * build + 0.95 * surge),
    base: SUN_PLASMA_BASE - 570 * lift ** 1.45,
    live: phase >= SUN_FLARE_IGNITION && lift < 0.58,
    alpha: phase < SUN_FLARE_IGNITION ? build * 0.65 : (1 - lift) ** 0.9,
    phase
  };
}

// The leading edge of the surge doubles as the collision surface.
function solarArcHeight(offset, width, flare) {
  const span = offset / width;
  return flare.base - flare.height * Math.sqrt(Math.max(0, 1 - span ** 2)) *
    (1 + 0.11 * Math.sin(span * 3 + flare.phase * 0.13));
}

function tickSunFlight() {
  if (!shared.ridingCarpet && player.y + player.h >= 518 &&
      level.sunHeatFields.some(([left, right]) => player.x + player.w * 0.63 > left && player.x + player.w * 0.37 < right)) {
    finish("whiteHeat");
    return;
  }
  for (const [x, period, offset, width, height] of level.sunFlares) {
    const flare = sunFlareState(period, offset, height);
    if (!flare.live) continue;
    const middle = player.x + player.w / 2;
    for (const sample of [middle - 12, middle, middle + 12]) {
      if (Math.abs(sample - x) > width) continue;
      const y = solarArcHeight(sample - x, width, flare);
      if (player.y + 5 < y + 8 && player.y + player.h - 5 > y - 8) {
        finish("caught");
        return;
      }
    }
  }
  if (!shared.sunGreeting && player.x >= 2430 && player.y + player.h <= 461 && player.y >= 290) {
    shared.sunGreeting = tickCount;
  }
}

function carryOnCarpets(b) {
  shared.ridingCarpet = Boolean(level.sunPerches && (shared.sunBelly || sunFerryUnder(b)));
  if (!enemies || b.downwardForce < 0) return;
  for (let i = 0; i < enemies.length; i += 1) {
    const e = enemies[i];
    if (!e.kind.ride || e.gone || e.kind === ENEMIES.sunFerry) continue;
    const feet = b.y + b.h;
    if (feet < e.y - 8 || feet > e.y + e.h * 0.45) continue;
    if (b.x + b.w <= e.x + 6 || b.x >= e.x + e.w - 6) continue;
    b.y = e.y - b.h + 4;
    b.downwardForce = 0;
    if (e.wasX !== undefined) b.x += e.x - e.wasX;
    shared.ridingCarpet = true;
    return;
  }
}

// Sun crust heat: standing on the boiling surface fills a burn meter; air, beams and carpets cool it.
function tickHeat() {
  if (!level.heat) return;
  if (level.heat.mode === "beach") return tickBeachHeat();
  const h = level.heat;
  shared.heat = shared.heat || 0;
  const feet = player.y + player.h;
  const onCrust = onGround(player) && !shared.ridingCarpet && feet > (h.crust || 500);
  if (level.sunPerches && shared.sunBelly) {
    shared.heat = Math.min(h.max, shared.heat + h.bellyBurn);
    if (shared.heat > h.max * 0.52 && tickCount % 8 === 0) spitFootFire();
  } else if (onCrust) {
    shared.heat = Math.min(h.max, shared.heat + (h.burn || 1));
    if (shared.heat > h.max * 0.35 && tickCount % 4 === 0) spitFootFire();
  } else {
    let cool = h.coolAir || 1.2;
    if (shared.ridingCarpet) cool = h.coolRide || 3.2;
    else if (onGround(player) && feet <= (h.crust || 500)) cool = h.coolHigh || 2.6;
    shared.heat = Math.max(0, shared.heat - cool);
  }
  if (shared.heat >= h.max) finish(h.lose || "caught");
}

function spitFootFire() {
  if (!player) return;
  const mid = player.x + player.w / 2;
  const feet = player.y + player.h - 2;
  addEffect("lavaBubble", mid - 10 + Math.random() * 20, feet,
    (Math.random() - 0.5) * 1.2, -1.4 - Math.random() * 1.6, 3 + Math.random() * 3, "#ff7a20");
  if (Math.random() < 0.55) {
    addEffect("sparkle", mid + (Math.random() - 0.5) * 28, feet - 4,
      (Math.random() - 0.5) * 0.8, -1.2 - Math.random(), 4 + Math.random() * 3, "#ffe45c");
  }
}

// Hot-foot opening: Momo lands on the crust, hops with flaming hooves, then control is handed over.
function beginSunIntro() {
  shared.sunIntro = { phase: "sizzle", t: 0, age: 0, hops: 0, way: 1, bangUntil: 0 };
  shared.heat = 55;
  player.scripted = true;
  player.facing = 1;
  player.speed = 0;
  player.downwardForce = 0;
  clearPlayerBuried();
  // Seat her on the crust so the hot-foot demo starts immediately.
  const surf = surfaceAt(player.x + player.w * 0.5);
  if (surf >= 0) player.y = surf - player.h;
}

function endSunIntro() {
  const intro = shared.sunIntro;
  intro.phase = "run";
  intro.bangUntil = tickCount + 90;
  player.scripted = false;
  player.speed = 0;
  player.downwardForce = 0;
  shared.heat = Math.min(shared.heat || 0, 90);
}

function tickSunIntro() {
  const intro = shared.sunIntro;
  const hopDuration = 12;
  intro.t += 1;
  intro.age += 1;
  if (intro.age > 420) {
    endSunIntro();
    return;
  }
  // Keep her on the crust and show the burn without toasting her during the demo.
  if (onGround(player) && !shared.ridingCarpet) {
    shared.heat = Math.min((level.heat.max || 200) - 20, (shared.heat || 0) + 1.4);
    if (intro.t % 3 === 0) spitFootFire();
  }
  if (intro.phase === "sizzle") {
    player.speed = 0;
    if (intro.t > 50 && onGround(player)) {
      intro.phase = "hop";
      intro.t = 0;
      intro.hops = 0;
      intro.hopFloor = player.y;
      player.squash = -1;
      spitFootFire();
      if (level.jumpSound) playEffect(level.jumpSound);
    }
  } else if (intro.phase === "hop") {
    const progress = Math.min(1, intro.t / hopDuration);
    player.y = intro.hopFloor - Math.sin(Math.PI * progress) * 9;
    player.facing = intro.way;
    if (intro.t <= hopDuration) player.x += intro.way * 0.8;
    if (intro.t === hopDuration) {
      player.y = intro.hopFloor;
      spitFootFire();
    }
    if (intro.t === hopDuration + 5) {
      intro.hops += 1;
      intro.t = 0;
      if (intro.hops === 2) {
        intro.phase = "point";
      } else {
        intro.way *= -1;
        player.squash = -1;
        if (level.jumpSound) playEffect(level.jumpSound);
      }
    }
  } else if (intro.phase === "point") {
    player.speed = 0;
    player.facing = 1;
    if (intro.t > 42) endSunIntro();
  }
}

function drawSunHint() {
  const intro = shared.sunIntro;
  if (!intro || intro.phase === "run") {
    if (intro && intro.bangUntil > tickCount && tickCount < intro.bangUntil) {
      // brief tip after handover
      ctx.font = "16px Georgia";
      ctx.fillStyle = "rgba(20, 8, 0, 0.55)";
      const tip = "Ride the sun creatures to cool off";
      const tw = ctx.measureText(tip).width;
      ctx.fillRect(VIEW_W / 2 - tw / 2 - 14, 58, tw + 28, 32);
      ctx.fillStyle = "#fff6e4";
      ctx.fillText(tip, VIEW_W / 2 - tw / 2, 80);
    }
    return;
  }
  let tip = "Ouch! Hot feet!";
  if (intro.phase === "point") tip = "Aim for the bright backs";
  ctx.font = "18px Georgia";
  ctx.fillStyle = "rgba(20, 8, 0, 0.6)";
  const tw = ctx.measureText(tip).width;
  ctx.fillRect(VIEW_W / 2 - tw / 2 - 16, 58, tw + 32, 34);
  ctx.fillStyle = "#ffe45c";
  ctx.fillText(tip, VIEW_W / 2 - tw / 2, 82);
}

function drawHeat() {
  if (!level.heat || shared.heat == null) return;
  // On the beach her body flush is the heat cue — no corner gauge.
  if (level.heat.mode === "beach") return;
  const h = level.heat;
  const t = shared.heat / h.max;
  const x = VIEW_W - 200;
  const y = 14;
  ctx.fillStyle = "rgba(20, 8, 0, 0.55)";
  ctx.fillRect(x, y, 184, 40);
  ctx.font = "13px Georgia";
  ctx.fillStyle = t > 0.72 ? "#ffd0a0" : "#fff6e4";
  ctx.fillText(t > 0.72 ? "Too hot — jump!" : "Surface heat", x + 10, y + 16);
  ctx.fillStyle = "#3a1808";
  ctx.fillRect(x + 10, y + 22, 164, 10);
  ctx.fillStyle = "rgb(255," + Math.floor(210 - 160 * t) + "," + Math.floor(40 * (1 - t)) + ")";
  ctx.fillRect(x + 10, y + 22, 164 * t, 10);
  ctx.strokeStyle = "rgba(255,240,200,0.7)";
  ctx.strokeRect(x + 10, y + 22, 164, 10);
}

// ---------------------------------------------------------------- beach: sun, tide, and the sandy landing

function beachScripted() {
  return !!(shared.beachIntro && shared.beachIntro.phase !== "run");
}

function beachPlanted() {
  const intro = shared.beachIntro;
  return !!(intro && (intro.phase === "stuck" || intro.phase === "shake"));
}

function beachCover() {
  // 0 is full sun, 1 is heavy cloud. Long sunny stretches and big shade banks trade off.
  // Each step is [ticks, cover]. Cover lerps from the previous step's cover.
  const phases = [
    [220, 0], [70, 1], [150, 1], [60, 0],
    [280, 0], [90, 1], [260, 1], [80, 0.12],
    [130, 0], [90, 0.9], [80, 0]
  ];
  let total = 0;
  for (let i = 0; i < phases.length; i += 1) total += phases[i][0];
  let at = tickCount % total;
  let prev = phases[phases.length - 1][1];
  for (let i = 0; i < phases.length; i += 1) {
    const dur = phases[i][0];
    const next = phases[i][1];
    if (at < dur) {
      const t = dur <= 1 ? 1 : at / dur;
      return prev + (next - prev) * t;
    }
    at -= dur;
    prev = next;
  }
  return 0;
}

function underUmbrella() {
  if (!level.umbrellas) return false;
  const cx = player.x + player.w / 2;
  const head = player.y;
  for (let i = 0; i < level.umbrellas.length; i += 1) {
    const u = level.umbrellas[i];
    if (cx > u[0] && cx < u[0] + u[2] && head > u[1] - 30 && head < u[1] + 150) return true;
  }
  return false;
}

function tideLevel() {
  const t = level.tide;
  if (!t) return 0;
  const at = tickCount % t.period;
  const rise = t.rise || 50;
  if (at < rise) return at / rise;
  if (at < t.high) return 1;
  if (at < t.high + rise) return 1 - (at - t.high) / rise;
  return 0;
}

function inTidePool() {
  const feet = player.y + player.h;
  const pools = level.tide.pools;
  for (let i = 0; i < pools.length; i += 1) {
    const p = pools[i];
    if (player.x + player.w > p[0] + 10 && player.x < p[1] - 10 && feet > p[3] + 28) return true;
  }
  return false;
}

function tickBeachHeat() {
  const h = level.heat;
  shared.heat = shared.heat || 0;
  const cover = beachCover();
  const shade = cover > 0.72 || underUmbrella();
  const burning = cover < 0.4 && onGround(player) && !shade;
  if (burning) shared.heat = Math.min(h.max, shared.heat + (h.burn || 0.5));
  else shared.heat = Math.max(0, shared.heat - (shade ? (h.coolShade || 2.2) : (h.coolAir || 0.6)));
  if (shared.heat >= h.max) finish(h.lose || "caught");
}

function beginBeachIntro() {
  shared.beachIntro = { phase: "fall", t: 0, bangUntil: 0 };
  shared.heat = 0;
  player.scripted = true;
  player.x = 220;
  player.y = -40;
  player.speed = 0;
  player.downwardForce = 8;
  player.facing = 1;
  player.roll = 0;
}

function endBeachIntro() {
  const intro = shared.beachIntro;
  intro.phase = "run";
  intro.bangUntil = tickCount + 140;
  player.scripted = false;
  player.roll = 0;
  player.speed = 0;
  player.downwardForce = 0;
  const surf = surfaceAt(player.x + player.w * 0.5);
  if (surf >= 0) player.y = surf - player.h;
}

function tickBeachIntro() {
  const intro = shared.beachIntro;
  intro.t += 1;
  if (intro.phase === "fall") {
    player.pull = 8;
    player.speed = 0.4;
    if (onGround(player)) {
      intro.phase = "stuck";
      intro.t = 0;
      player.speed = 0;
      player.pull = 0;
      player.squash = 1;
    }
  } else if (intro.phase === "stuck") {
    player.speed = 0;
    if (intro.t > 36) {
      intro.phase = "shake";
      intro.t = 0;
    }
  } else if (intro.phase === "shake") {
    player.speed = 0;
    if (intro.t % 4 === 0) {
      addEffect("puff", player.x + player.w / 2, player.y + player.h - 4,
        (Math.random() - 0.5) * 1.4, -0.6, 4, "#f0d7a4");
    }
    if (intro.t > 42) {
      intro.phase = "pop";
      intro.t = 0;
      player.squash = -1;
    }
  } else if (intro.phase === "pop") {
    player.speed = 0;
    if (intro.t > 24) endBeachIntro();
  }
}

function poseBeachIntro() {
  const intro = shared.beachIntro;
  if (!intro || intro.phase === "fall" || intro.phase === "pop" || intro.phase === "run") return;
  const surf = surfaceAt(player.x + player.w / 2);
  if (surf < 0) return;
  player.y = surf - player.h * 0.42;
  player.downwardForce = 0;
  player.speed = 0;
  if (intro.phase === "shake") player.x += Math.sin(intro.t * 1.4) * 1.6;
}

function poseBeachRoll() {
  const intro = shared.beachIntro;
  if (!intro || intro.phase === "run" || intro.phase === "fall") return;
  if (intro.phase === "pop") player.roll = toward(player.roll, 0, 0.18);
  else player.roll = toward(player.roll, 1, 0.2);
}

function drawBeachHorizon(view) {
  if (!level.heat || level.heat.mode !== "beach") return;
  // Living strip of sea behind the sand: layered crests and glitter over the painted water.
  const yTop = 408;
  const yBot = 512;
  if (yBot < view.y || yTop > view.y + view.h) return;
  ctx.save();
  const t = tickCount * 0.05;
  for (let band = 0; band < 3; band += 1) {
    const y = yTop + 10 + band * 14 - view.y;
    ctx.strokeStyle = "rgba(240, 255, 252, " + (0.55 - band * 0.12) + ")";
    ctx.lineWidth = 2.2 - band * 0.3;
    ctx.beginPath();
    const x0 = Math.max(0, 40 - view.x);
    const x1 = Math.min(view.w, 3700 - view.x);
    for (let x = x0; x <= x1; x += 10) {
      const wx = x + view.x;
      const yy = y + Math.sin(wx * 0.02 + t + band * 1.3) * (3.5 - band) +
        Math.sin(wx * 0.05 - t * 1.4 + band) * 1.6;
      if (x === x0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (let i = 0; i < 18; i += 1) {
    const wx = ((i * 211 + tickCount * 1.6) % 3900);
    const x = wx - view.x;
    if (x < -8 || x > view.w + 8) continue;
    const y = yTop + 16 + (i % 5) * 8 + Math.sin(tickCount * 0.08 + i) * 3 - view.y;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(tickCount * 0.1 + i));
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + (i % 3), 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawCliffWaves(view);
}

function drawCliffWaves(view) {
  // Foam surging up the cliff face at the leap.
  const cliff = level.cliff;
  if (!cliff) return;
  const edge = cliff.edge;
  const water = cliff.water;
  if (edge < view.x - 40 || edge > view.x + view.w + 40) return;
  ctx.save();
  const t = tickCount * 0.09;
  for (let i = 0; i < 6; i += 1) {
    const surge = 0.5 + 0.5 * Math.sin(t + i * 0.9);
    const x = edge - view.x + 4 + (i % 3) * 10;
    const y0 = water - 8 - surge * 22 - view.y;
    const y1 = water + 28 + surge * 10 - view.y;
    ctx.globalAlpha = 0.25 + 0.35 * surge;
    ctx.fillStyle = "#e8fffa";
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.quadraticCurveTo(x + 18 + surge * 8, (y0 + y1) / 2, x + 6, y0);
    ctx.quadraticCurveTo(x - 4, (y0 + y1) / 2, x, y1);
    ctx.fill();
    ctx.globalAlpha = 0.45 + 0.4 * surge;
    ctx.strokeStyle = "#f7fffc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(edge - view.x, water - view.y + Math.sin(t * 1.3 + i) * 3);
    ctx.quadraticCurveTo(edge - view.x + 30 + i * 8, water - view.y - 6 - surge * 10,
      edge - view.x + 55 + i * 10, water - view.y + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUmbrellaShade(view) {
  if (!level.umbrellas || !level.heat || level.heat.mode !== "beach") return;
  const sun = 1 - beachCover();
  if (sun < 0.22) return;
  const floor = 560;
  ctx.save();
  level.umbrellas.forEach(function (u) {
    const cx = u[0] + u[2] * 0.5 - view.x;
    const cy = floor + 10 - view.y;
    const rx = u[2] * 0.48;
    ctx.globalAlpha = 0.18 + 0.34 * sun;
    ctx.fillStyle = "#4a2c12";
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy, rx, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.1 + 0.16 * sun;
    ctx.fillStyle = "#2a1808";
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy, rx * 0.62, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawBeachSky() {
  if (!level.heat || level.heat.mode !== "beach") return;
  const cover = beachCover();
  const sun = 1 - cover;
  const sx = 132;
  const sy = 58;
  ctx.save();
  // Sunbeams when the sky is open.
  if (sun > 0.12) {
    for (let i = 0; i < 11; i += 1) {
      const ang = -1.15 + i * 0.2 + Math.sin(tickCount * 0.035 + i * 0.7) * 0.05;
      const len = 220 + Math.sin(tickCount * 0.04 + i) * 28;
      const half = 0.035 + (i % 3) * 0.01;
      ctx.globalAlpha = (0.08 + 0.16 * sun) * (0.7 + 0.3 * Math.sin(tickCount * 0.06 + i));
      ctx.fillStyle = "#ffe7a0";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang - half) * len, sy + Math.sin(ang - half) * len + 40);
      ctx.lineTo(sx + Math.cos(ang + half) * len, sy + Math.sin(ang + half) * len + 40);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Sun disc.
  ctx.globalAlpha = 0.35 + 0.55 * sun;
  const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 48);
  glow.addColorStop(0, "#fff8d0");
  glow.addColorStop(0.45, "#ffe089");
  glow.addColorStop(1, "rgba(255, 200, 80, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75 + 0.25 * sun;
  ctx.fillStyle = "#fff1a8";
  ctx.beginPath();
  ctx.arc(sx, sy, 20 + 3 * sun, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe45c";
  ctx.beginPath();
  ctx.arc(sx, sy, 13, 0, Math.PI * 2);
  ctx.fill();

  // Cloud banks: large, uneven swaths that thicken with cover.
  const banks = [
    { y: 36, h: 26, w: 160, gap: 520, speed: 0.55, phase: 0 },
    { y: 58, h: 34, w: 220, gap: 640, speed: 0.32, phase: 180 },
    { y: 44, h: 20, w: 120, gap: 380, speed: 0.7, phase: 90 },
    { y: 72, h: 28, w: 190, gap: 700, speed: 0.22, phase: 300 }
  ];
  banks.forEach(function (b, bi) {
    const alpha = 0.2 + 0.7 * cover;
    if (alpha < 0.08) return;
    ctx.fillStyle = bi % 2 ? "#eef3f8" : "#f7fafc";
    const drift = tickCount * b.speed + b.phase;
    for (let k = -1; k < 4; k += 1) {
      const x = ((k * b.gap + drift) % (VIEW_W + b.gap * 1.2)) - b.w;
      ctx.globalAlpha = alpha * (0.75 + 0.25 * ((k + bi) % 3) / 2);
      ctx.beginPath();
      ctx.ellipse(x, b.y, b.w * 0.55, b.h, 0, 0, Math.PI * 2);
      ctx.ellipse(x + b.w * 0.35, b.y + 4, b.w * 0.4, b.h * 0.75, 0, 0, Math.PI * 2);
      ctx.ellipse(x - b.w * 0.28, b.y + 6, b.w * 0.32, b.h * 0.65, 0, 0, Math.PI * 2);
      if (bi === 1) ctx.ellipse(x + b.w * 0.1, b.y - 8, b.w * 0.28, b.h * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawTide(view) {
  if (!level.tide) return;
  const tide = tideLevel();
  ctx.save();
  level.tide.pools.forEach(function (p, pi) {
    const lip = p[3];
    const basin = p[2];
    const surface = basin - (basin - lip + 8) * tide;
    const x0 = p[0] - view.x;
    const x1 = p[1] - view.x;
    const y0 = surface - view.y;
    const y1 = basin + 30 - view.y;
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, "rgba(120, 210, 230, " + (0.2 + 0.45 * tide) + ")");
    grad.addColorStop(0.55, "rgba(36, 140, 180, " + (0.35 + 0.4 * tide) + ")");
    grad.addColorStop(1, "rgba(18, 70, 110, " + (0.45 + 0.35 * tide) + ")");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let x = x0; x <= x1; x += 8) {
      const wx = x + view.x;
      ctx.lineTo(x, y0 + Math.sin(wx * 0.05 + tickCount * 0.08 + pi) * (1.8 + 2 * tide));
    }
    ctx.lineTo(x1, y1);
    ctx.lineTo(x0, y1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(235, 255, 250, " + (0.45 + 0.4 * tide) + ")";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 6) {
      const wx = x + view.x;
      const yy = y0 + Math.sin(wx * 0.05 + tickCount * 0.08 + pi) * (1.8 + 2 * tide);
      if (x === x0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  });
  ctx.restore();
}

function drawBeachHint() {
  const intro = shared.beachIntro;
  if (!intro) return;
  let tip = "";
  if (intro.phase === "fall" || intro.phase === "stuck") tip = "Headfirst into the sand!";
  else if (intro.phase === "shake" || intro.phase === "pop") tip = "Shake it off!";
  else if (intro.bangUntil > tickCount) tip = "Umbrellas shade you. Leap the pools — and the cliff into the sea.";
  if (!tip) return;
  drawTip(tip, "#1a3a44", "#e8fbff");
}

// ---------------------------------------------------------------- jungle: out of the kelp, up before the tigers look

function jungleScripted() {
  return !!(shared.jungle && shared.jungle.phase !== "run");
}

function beginJungleIntro(retry) {
  shared.jungle = { phase: "swim", t: 0, alert: false, safe: false, grace: 0, bangUntil: 0 };
  player.scripted = true;
  player.speed = 0;
  player.downwardForce = 0;
  player.facing = -1;
  clearPlayerBuried();
  if (!retry && cameFrom === "falling") {
    shared.jungle.phase = "fall";
    player.x = 960;
    player.y = 70;
    player.facing = 1;
  } else {
    player.x = 960;
    player.y = 900;
  }
}

function endJungleIntro() {
  const intro = shared.jungle;
  intro.phase = "run";
  intro.t = 0;
  intro.bangUntil = tickCount + 160;
  player.scripted = false;
  player.speed = 0;
  player.downwardForce = 0;
}

function tickJungleIntro() {
  const intro = shared.jungle;
  intro.t += 1;
  if (intro.phase === "fall") {
    player.pull = 7;
    player.speed = 0;
    if (player.y > 860) {
      intro.phase = "swim";
      intro.t = 0;
      player.pull = 0;
      player.x = 960;
      player.y = 900;
      player.facing = -1;
      for (let i = 0; i < 8; i += 1) {
        addEffect("puff", player.x + 20 + i * 8, player.y, (Math.random() - 0.5) * 1.2, -1.5, 5, "#b8fff0");
      }
    }
  } else if (intro.phase === "swim") {
    player.speed = -2.2;
    player.facing = -1;
    if (intro.t > 220 || (player.x < 760 && player.y + player.h < 820)) endJungleIntro();
  }
}

function poseJungleIntro() {
  const intro = shared.jungle;
  if (!intro || intro.phase !== "swim") return;
  // Lift her out of the pool toward the bank. Gravity already pulled this tick.
  if (player.y + player.h > 800) player.y -= 3.4;
  player.downwardForce = 0;
}

function tickJungleWatch() {
  const intro = shared.jungle;
  if (!intro || intro.phase !== "run" || intro.safe) return;
  if (player.y + player.h < 420) {
    intro.safe = true;
    intro.bangUntil = tickCount + 90;
    return;
  }
  intro.grace += 1;
  if (intro.grace > 700) intro.alert = true;
}

function drawKelp(view) {
  if (!level.kelp) return;
  const box = level.kelp;
  ctx.save();
  for (let i = 0; i < 9; i += 1) {
    const x = box[0] + 20 + i * 24 - view.x;
    const sway = Math.sin(tickCount * 0.04 + i) * 8;
    const top = box[1] - 140 - (i % 3) * 24 - view.y;
    const foot = box[3] - view.y;
    ctx.strokeStyle = i % 2 ? "rgba(40, 160, 100, 0.85)" : "rgba(20, 120, 80, 0.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, foot);
    ctx.quadraticCurveTo(x + sway, (top + foot) / 2, x + sway * 0.4, top);
    ctx.stroke();
    ctx.fillStyle = "rgba(170, 230, 150, 0.8)";
    ctx.beginPath();
    ctx.arc(x + sway * 0.4, top, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJungleHint() {
  const intro = shared.jungle;
  if (!intro) return;
  let tip = "";
  if (intro.phase === "fall") tip = "Down through the kelp!";
  else if (intro.phase === "swim") tip = "Out of the water...";
  else if (!intro.safe && !intro.alert) tip = intro.grace > 480 ? "They're looking up!" : "Into the trees — they're drinking.";
  else if (intro.safe && intro.bangUntil > tickCount) tip = "Up in the leaves.";
  else if (intro.alert && intro.grace < 760) tip = "The tigers noticed you!";
  if (!tip) return;
  drawTip(tip, "#102018", "#e7ffe8");
}

function drawTip(tip, plate, ink) {
  ctx.font = "16px Georgia";
  ctx.fillStyle = plate;
  ctx.globalAlpha = 0.72;
  const tw = ctx.measureText(tip).width;
  ctx.fillRect(VIEW_W / 2 - tw / 2 - 14, 58, tw + 28, 32);
  ctx.globalAlpha = 1;
  ctx.fillStyle = ink;
  ctx.fillText(tip, VIEW_W / 2 - tw / 2, 80);
}

function liftFloor(L) {
  if (L.summon) {
    const st = shared.service && shared.service[L.x];
    return { x0: L.x, x1: L.x + L.w, y: st ? st.y : L.descent ? L.high : L.low };
  }
  const move = Math.max(1, L.period - 2 * L.hold);
  const half = move / 2;
  const at = tickCount % L.period;
  let y;
  if (at < L.hold) {
    y = L.low;
  } else if (at < L.hold + half) {
    y = L.low + (L.high - L.low) * ((at - L.hold) / half);
  } else if (at < 2 * L.hold + half) {
    y = L.high;
  } else {
    y = L.high + (L.low - L.high) * ((at - 2 * L.hold - half) / half);
  }
  return { x0: L.x, x1: L.x + L.w, y: y };
}

// Service lifts move only after boarding and hold at the destination until she steps off.
function stepSummon(L) {
  const entry = L.descent ? L.high : L.low;
  const exit = L.descent ? L.low : L.high;
  const speed = L.speed || 1.8;
  shared.service ||= {};
  const st = shared.service[L.x] ||= { phase: "wait", y: entry, prev: entry, t: 0 };
  st.prev = st.y;
  const feet = player.y + player.h;
  const aboard = player.x + player.w > L.x + 4 && player.x < L.x + L.w - 4 &&
    feet >= st.y - 10 && feet <= st.y + 14;
  if (st.phase === "wait") {
    if (aboard && player.downwardForce >= 0) st.phase = "depart";
  } else if (st.phase === "depart") {
    st.y = toward(st.y, exit, speed);
    if (st.y === exit) {
      st.phase = "hold";
      st.t = 0;
    }
  } else if (st.phase === "hold") {
    if (++st.t > (L.hold || 90) && !aboard) st.phase = "return";
  } else {
    st.y = toward(st.y, entry, speed);
    if (st.y === entry) st.phase = "wait";
  }
}

function tickServiceLifts() {
  if (!level.lifts) return;
  for (let i = 0; i < level.lifts.length; i += 1) {
    if (level.lifts[i].summon) stepSummon(level.lifts[i]);
  }
}

function prepareRubies() {
  if (!level.rubies) return;
  shared.ruby = level.rubies.map(function () { return { stood: 0, fallenAt: 0, landed: false, landingY: 0 }; });
}

function tickRubies() {
  if (!level.rubies) return;
  if (!shared.ruby) prepareRubies();
  const gone = level.rubyGone || 200;
  for (let i = 0; i < level.rubies.length; i += 1) {
    const st = shared.ruby[i];
    const gem = level.rubies[i];
    const b = gem.box;
    if (st.fallenAt) {
      if (player.rubyRide === i) rideFallingRuby(b, st);
      const bottom = b[3] - b[1];
      if (!st.landed && rubyFallY(b, st) >= st.landingY) {
        st.landed = true;
      }
      if (st.landed && st.landingY != null && st.landingY + bottom < collision.height) {
        const x = (b[0] + b[2]) / 2;
        const y = st.landingY + bottom;
        st.landingY = null;  // The impact is a single event.
        for (const warden of shared.wardens || []) {
          if (warden.gone || Math.abs(warden.x - x) > 450 || Math.abs(warden.y - y) > 350) continue;
          warden.rubyAlarm = { x, since: tickCount, until: tickCount + 165 };
        }
        for (let k = 0; k < 6; k += 1) {
          addEffect("grit", x, y - 2, (k - 2.5) * 0.6, -1.5, 3, "#ff8496");
        }
      }
      // A ruby that grows back inside Momo can pin her against the floor or a lift.
      const occupied = player.x < b[2] && player.x + player.w > b[0] &&
        player.y < b[3] && player.y + player.h > b[1];
      if (tickCount - st.fallenAt >= gone && !occupied) {
        st.fallenAt = 0;
        st.stood = 0;
      }
      continue;
    }
    const feet = player.y + player.h;
    const standing = player.downwardForce === 0 &&
      player.x + player.w > b[0] + 2 && player.x < b[2] - 2 &&
      feet >= b[1] - 1 && feet <= b[1] + level.standOffset + 2;
    if (standing) {
      st.stood += 1;
      const shaky = st.stood > (gem.hold || 38) * 0.45;
      if (tickCount % (shaky ? 2 : 4) === 0) {
        const along = Math.random();
        const x = along < 0.2 ? b[0] + 3 : along > 0.8 ? b[2] - 3 : b[0] + Math.random() * (b[2] - b[0]);
        addEffect("grit", x, b[3] - 1, (Math.random() - 0.5) * 0.35, 0.35 + Math.random() * 0.45,
          shaky ? 2.4 + Math.random() * 1.6 : 1.6 + Math.random() * 1.2,
          Math.random() < 0.35 ? "#fff0f3" : "#ff5a78");
      }
      if (st.stood >= (gem.hold || 38)) {
        st.fallenAt = tickCount;
        st.landed = false;
        if (player.rubyRide == null) player.rubyRide = i;
        const x = (b[0] + b[2]) / 2;
        let floor = b[3];
        while (floor < collision.height && cellAt(x, floor) !== SOLID) floor += 1;
        st.landingY = floor - (b[3] - b[1]);
        for (let k = 0; k < 5; k += 1) {
          addEffect("sparkle", (b[0] + b[2]) / 2 + (k - 2) * 8, b[1] + 8, (k - 2) * 0.6, -1.2 - Math.random(),
            5 + Math.random() * 4, "#ff8496");
        }
      }
    } else {
      st.stood = 0;
    }
  }
}

function rideFallingRuby(box, state) {
  const y = Math.min(rubyFallY(box, state), state.landingY ?? Infinity) - player.h;
  const feet = player.y + player.h;
  const previousTop = box[1] + 0.45 * (tickCount - state.fallenAt - 1) ** 2;
  if (state.landed || player.downwardForce < 0 || player.x + player.w <= box[0] ||
      player.x >= box[2] || Math.abs(feet - previousTop) > level.gravity + 8) {
    player.rubyRide = null;
    return;
  }
  for (let floor = Math.min(feet, y + player.h); floor < y + player.h; floor += 1) {
    if (footXs(player).some(function (x) { return solidAt(x, floor); })) {
      player.rubyRide = null;
      return;
    }
  }
  player.y = y;
  player.downwardForce = 0;
  if (y + player.h >= state.landingY) player.rubyRide = null;
}

function carryOnLifts(b) {
  // Ride from above only. A cabin descending onto her head does not swallow or pin her.
  if (!level.lifts || b.downwardForce < 0) return;
  for (let i = 0; i < level.lifts.length; i += 1) {
    const L = level.lifts[i];
    const cab = liftFloor(L);
    const feet = b.y + b.h;
    if (b.x + b.w <= cab.x0 + 4 || b.x >= cab.x1 - 4) continue;
    let top = cab.y - 10;
    let bot = cab.y + level.standOffset + 2;
    if (L.summon && shared.service && shared.service[L.x]) {
      const st = shared.service[L.x];
      // Follow a moving deck she is already on, still never catch her from below the cabin.
      const deck = Math.min(st.prev, st.y);
      top = deck - 12;
      bot = deck + level.standOffset + 2;
    }
    if (feet < top || feet > bot) continue;
    b.y = cab.y - b.h;
    b.downwardForce = 0;
    b.jumpHeight = 0;
    return;
  }
}

const CART_WIDTH = 92;
const CART_HEIGHT = 56;
const CART_FLOOR = 600;

function mineTrackFloor(track, x) {
  if (!track.ramp) return track.baseFloor ?? track.floor;
  const base = track.baseFloor ?? track.floor;
  const at = x - track.left;
  const upper = track.ramp.findIndex(([offset]) => at <= offset);
  if (upper === -1) return base + track.ramp.at(-1)[1];
  if (upper === 0) return base;
  const [a, low] = track.ramp[upper - 1], [b, high] = track.ramp[upper];
  return base + low + (high - low) * (at - a) / (b - a);
}

function prepareMineCarts() {
  if (!level.mineTracks) return;
  shared.mineCarts = level.mineTracks.map(track => ({
    x: track.start, left: track.left, right: track.right, speed: track.speed, floor: track.floor, baseFloor: track.floor, ramp: track.ramp,
    wait: 0, angle: 0, shuttle: track.shuttle, gated: track.gated, transfer: track.transfer, receiver: track.receiver,
    stops: track.stops || [], stopIndex: 0, departed: false
  }));
  shared.mineInspections = shared.mineCarts.flatMap(cart => cart.stops.map(([stop, duration], index) => {
    const x = stop + CART_WIDTH / 2;
    const deck = cart.floor - 164;
    const guard = makeEnemy(["caveWarden", x - 28, deck - ENEMIES.caveWarden.h, 0]);
    guard.facing = index % 2 ? -1 : 1;
    return { cart, stop, duration, x, deck, guard, exposed: 0 };
  }));
  for (const cart of level.parkedCarts) {
    shared.mineCarts.push({ ...cart, parked: true, angle: 0 });
  }
}

function mineCartSupports(body, cart) {
  return body.downwardForce >= 0 && Math.abs(body.y + body.h - (cart.floor - CART_HEIGHT)) <= 2.5 &&
    body.x + body.w > cart.x && body.x < cart.x + CART_WIDTH;
}

function riddenShuttle() {
  const center = player.x + player.w / 2;
  return shared.mineCarts.find(cart => cart.shuttle && mineCartSupports(player, cart) &&
    center > cart.x && center < cart.x + CART_WIDTH);
}

function coveredByOre(cart = riddenShuttle()) {
  return Boolean(cart && keys.down && !keys.left && !keys.right);
}

function tickMineSecurity() {
  if (level.mineScanners.some(({ x, floor }) =>
    player.x <= x + 3 && player.x + player.w >= x - 3 &&
    player.y + player.h > floor - 563 && player.y < floor + 38) && !coveredByOre()) {
    finish("scanned");
  }
  for (const inspection of shared.mineInspections) {
    const { cart, stop, duration } = inspection;
    const watching = cart.x === stop && cart.wait > 0 && duration - cart.wait >= 16;
    const underLookout = Math.abs(player.x + player.w / 2 - inspection.x) < 64 &&
      player.y + player.h >= inspection.deck && player.y < cart.floor + 16;
    inspection.exposed = watching && underLookout && !coveredByOre() ? inspection.exposed + 1 : 0;
    if (inspection.exposed >= 14) finish("inspected");
  }
  if (level.oreSorters.some(({ x, floor }) =>
    player.x + player.w > x - 9 && player.x < x + 9 &&
    player.y + player.h > floor - CART_HEIGHT - 33 && player.y < floor - CART_HEIGHT + 5)) {
    finish("sorted");
  }
}

function tickMineCarts() {
  const bodies = [player, ...enemies.filter(e => !e.gone && !e.ledge && !e.thrusting)];
  for (const cart of shared.mineCarts) {
    if (cart.parked) continue;
    if (cart.gated && !cart.departed) {
      if (!mineCartSupports(player, cart)) {
        if (cart.receiver) {
          const nextDock = cart.left + 22 * (1 - Math.cos(tickCount * 0.04));
          cart.angle += (nextDock - cart.x) / 12;
          cart.x = nextDock;
        }
        continue;
      }
      cart.departed = true;
      cart.wait = 26;
    }
    if (cart.wait > 0) {
      cart.wait -= 1;
      continue;
    }
    let next = clamp(cart.x + cart.speed, cart.left, cart.right);
    const stop = cart.stops[cart.stopIndex];
    const atStop = cart.speed > 0 && stop && cart.x < stop[0] && next >= stop[0];
    if (atStop) next = stop[0];
    const step = next - cart.x;
    const floor = mineTrackFloor(cart, next);
    const rise = floor - cart.floor;
    const edge = step > 0 ? next + CART_WIDTH : next;
    const moves = [];
    let blocked = false;
    for (const b of bodies) {
      if (b.x >= next + CART_WIDTH || b.x + b.w <= next || b.y >= cart.floor) continue;
      const feet = b.y + b.h;
      const rider = mineCartSupports(b, cart);
      if (!rider && feet <= cart.floor - CART_HEIGHT + 2.5) continue;
      const x = rider ? b.x + step : step > 0 ? edge : edge - b.w;
      const y = rider ? b.y + rise : b.y;
      if (!grabwellFits(b, x, y, cart)) {
        blocked = true;
        break;
      }
      moves.push([b, x, y]);
    }
    if (!blocked) {
      for (const [b, x, y] of moves) {
        b.x = x;
        b.y = y;
      }
      cart.x = next;
      cart.floor = floor;
      cart.angle = (cart.angle + step / 12) % (Math.PI * 2);
      if (atStop) {
        cart.stopIndex++;
        cart.wait = stop[1];
      }
    }
    if (blocked || cart.x === cart.left || cart.x === cart.right) {
      cart.speed *= -1;
      cart.wait = blocked ? 14 : cart.transfer ? 240 : 90;
      if (cart.x === cart.left) {
        cart.departed = false;
        cart.stopIndex = 0;
      }
    }
  }
}

function pitRubble(pit, t) {
  // Chute warns first; the staggered rocks then spread across both sides of the opening.
  const cycle = (t + pit.offset) % pit.period;
  const middle = pit.chuteX ?? (pit.left + pit.right) / 2;
  const rocks = [];
  for (let i = 0; i < 3; i += 1) {
    const age = cycle - 38 - i * 8;
    if (age < 0 || age > 54) continue;
    const floor = pit.floor ?? CART_FLOOR;
    const y = floor - 345 + age * 2.5 + age ** 2 * 0.077;
    if (y > floor + 63) continue;
    rocks.push({ x: middle + (i - 1) * (16 + age * 0.91), y, age, i });
  }
  return rocks;
}

function tickMineRubble() {
  if (player.rubbleStun > 0 || (level.mineScanners && coveredByOre())) return;
  for (const pit of level.rubblePits) {
    for (const rock of pitRubble(pit, tickCount)) {
      if (!touching({ x: rock.x - 14, y: rock.y - 12, w: 28, h: 24 }, player, true)) continue;
      const middle = pit.chuteX ?? (pit.left + pit.right) / 2;
      player.rubyRide = null;
      player.rubbleStun = 19;
      player.rubblePush = player.x + player.w / 2 < middle ? 3.1 : -3.1;
      player.downwardForce = 5;
      player.jumpHeight = 0;
      addEffect("grit", rock.x, rock.y, -player.rubblePush * 0.35, 1, 4, "#e7abcd");
      return;
    }
  }
}

function drawMineRubble(view) {
  for (const pit of level.rubblePits) {
    const center = (pit.chuteX ?? (pit.left + pit.right) / 2) - view.x;
    if (center < -90 || center > view.w + 90) continue;
    const floor = pit.floor ?? CART_FLOOR;
    if (pit.mounted) drawMountedChute(center, floor - 600 - view.y);
    drawGrabwellPlate(center - 31, floor - 429 - view.y);
    const cycle = (tickCount + pit.offset) % pit.period;
    if (cycle < 38) {
      ctx.fillStyle = cycle % 14 < 8 ? "#ffc56b" : "#a64c36";
      ctx.fillRect(center - 7, (pit.floor ?? CART_FLOOR) - 369 - view.y, 14, 8);
      for (let i = 0; i < 5; i += 1) {
        const x = center + (i - 2) * 7;
        const y = (pit.floor ?? CART_FLOOR) - 351 - view.y + (cycle + i * 7) % 36;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    for (const rock of pitRubble(pit, tickCount)) {
      ctx.save();
      ctx.translate(rock.x - view.x, rock.y - view.y);
      ctx.rotate(rock.age * 0.085 * (rock.i === 1 ? -1 : 1));
      const side = rock.i === 1 ? 1 : -1;
      ctx.scale(side, 1);
      ctx.lineJoin = "round";
      paintMineFacet([[-17, 3], [-11, -10], [1, -14], [16, -5], [14, 7], [1, 13], [-11, 10]],
        "#8f3c61", "#3c273e", 2);
      paintMineFacet([[-11, -10], [1, -14], [16, -5], [3, -3], [-7, 3]], "#df7190");
      paintMineFacet([[3, -3], [16, -5], [14, 7], [1, 13]], "#a84c73");
      paintMineFacet([[-6, -9], [1, -12], [5, -9], [-5, -5]], "#ffc0b8");
      ctx.restore();
    }
  }
}

function drawMountedChute(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#463545";
  for (const rail of [-55, 55]) ctx.fillRect(rail - 3, 0, 6, 142);
  paintMineFacet([[-70, 124], [70, 124], [64, 163], [25, 217], [22, 243],
    [-22, 243], [-26, 216], [-62, 169]], "#788366", "#423040", 4);
  paintMineFacet([[-58, 132], [56, 132], [29, 171], [-40, 175]], "#a6a47a");
  ctx.fillStyle = "#54404a";
  ctx.fillRect(-65, 142, 130, 12);
  for (let i = -60; i < 55; i += 15) {
    paintMineFacet([[i, 154], [i + 5, 154], [i + 12, 142], [i + 7, 142]], "#e8b257");
  }
  mineWarning(6, 182, "•");
  ctx.restore();
}

function paintMineFacet(points, fill, edge, weight, target = ctx) {
  target.beginPath();
  points.forEach(([x, y], i) => i ? target.lineTo(x, y) : target.moveTo(x, y));
  target.closePath();
  target.fillStyle = fill;
  target.fill();
  if (edge) {
    target.strokeStyle = edge;
    target.lineWidth = weight;
    target.stroke();
  }
}

function drawCartOre(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  paintMineFacet([[7, 17], [17, 8], [27, 11], [38, 2], [51, 5], [59, 13], [67, 7], [84, 17]],
    "#a52d61", "#40233e", 3);
  paintMineFacet([[17, 8], [26, 13], [34, 14], [38, 2], [51, 5], [47, 15], [58, 13], [67, 7], [76, 12], [67, 17], [12, 17]],
    "#ed6486");
  paintMineFacet([[37, 5], [47, 6], [44, 11], [35, 11]], "#ffb5ae");
  ctx.restore();
}

function drawGrabwellPlate(x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-46, -31);
  paintMineFacet([[31, 23], [61, 23], [59, 39], [33, 39]], "#51594b", "#473644", 2);
  ctx.fillStyle = "#f7d495";
  ctx.fillRect(44, 23, 4, 5);
  ctx.fillRect(39, 27, 14, 3);
  paintMineFacet([[40, 28], [37, 30], [35, 35], [39, 37], [43, 34], [40, 34], [43, 29]], "#f7d495");
  paintMineFacet([[52, 28], [55, 30], [57, 35], [53, 37], [49, 34], [52, 34], [49, 29]], "#f7d495");
  ctx.restore();
}

function paintMineCart(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  drawCartOre(0, 0);
  paintMineFacet([[3, 17], [89, 17], [83, 41], [70, 46], [21, 46], [10, 41]],
    "#985a40", "#352735", 3);
  paintMineFacet([[7, 19], [85, 19], [80, 37], [13, 37]], "#d59760");
  paintMineFacet([[10, 39], [82, 39], [74, 45], [21, 45]], "#70484a");
  paintMineFacet([[4, 16], [88, 16], [88, 22], [4, 22]], "#f1ba7c", "#352735", 2);
  // A cast side plate and the Grabwell grappler stencil.
  paintMineFacet([[9, 24], [17, 24], [22, 38], [14, 38]], "#a86b4b");
  paintMineFacet([[74, 24], [85, 23], [80, 37], [69, 40]], "#ac754e");
  drawGrabwellPlate(46, 31);
  for (const rivet of [20, 27, 65, 72]) disc(rivet, 25, 1.4, "#ffe1a5", 1);
  for (const cx of [22, 70]) {
    disc(cx, 45, 10, "#352735", 1);
    disc(cx, 45, 6.5, "#9b7060", 1);
    ctx.save();
    ctx.translate(cx, 45);
    ctx.rotate(angle);
    ctx.fillStyle = "#e5ab77";
    ctx.fillRect(-5, -1, 10, 2);
    ctx.fillRect(-1, -5, 2, 10);
    ctx.restore();
    disc(cx, 45, 2.2, "#473440", 1);
  }
  ctx.restore();
}

function drawIncline(view, track) {
  const center = CART_WIDTH / 2;
  if (track.right + center < view.x || track.left > view.x + view.w) return;
  const profile = track.ramp || [[0, 0], [track.right - track.left, 0]];
  const points = profile.map(([offset, rise]) =>
    [track.left + offset + center - view.x, track.floor + rise - view.y]);
  ctx.save();
  ctx.lineJoin = "round";
  for (let offset = 90; offset < track.right - track.left - 55; offset += 64) {
    const x = track.left + offset + center - view.x;
    const y = mineTrackFloor(track, track.left + offset) - view.y;
    paintMineFacet([[x - 11, y - 1], [x + 8, y - 1], [x + 11, y + 14], [x - 7, y + 14]],
      "#a36b4e", "#392c3b", 2);
    disc(x - 1, y + 9, 1.6, "#e6b77c", 1);
    ctx.fillStyle = "#4a3442";
    ctx.fillRect(x - 4, y, 8, Math.max(16, track.floor + 148 - view.y - y));
    ctx.fillStyle = "#a66f59";
    ctx.fillRect(x - 4, y, 3, Math.max(16, track.floor + 148 - view.y - y));
  }
  for (let offset = 154; offset < track.right - track.left - 55; offset += 128) {
    const x = track.left + offset + center - view.x;
    const y = mineTrackFloor(track, track.left + offset) - view.y;
    ctx.beginPath();
    ctx.moveTo(x - 62, mineTrackFloor(track, track.left + offset - 64) - view.y + 29);
    ctx.lineTo(x, y + 78);
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#604451";
    ctx.stroke();
  }
  for (const [dy, weight, color] of [[2, 10, "#352638"], [0, 4, "#d2a270"], [14, 4, "#80545a"]]) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy));
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  if (track.transfer) {
    const x = track.right + center - view.x;
    const y = mineTrackFloor(track, track.right) - view.y;
    ctx.fillStyle = "#4e3542";
    ctx.fillRect(x - 15, y - 31, 29, 18);
    ctx.fillRect(x - 2, y - 12, 4, 12);
    for (const shift of [-8, 2]) {
      paintMineFacet([[x + shift, y - 28], [x + shift + 7, y - 22], [x + shift, y - 16],
        [x + shift - 3, y - 19], [x + shift + 1, y - 22], [x + shift - 3, y - 25]], "#f0bc6f");
    }
  }
  ctx.restore();
}

function drawMineInspections(view) {
  for (const inspection of shared.mineInspections) {
    const { x: worldX, deck, guard, cart, stop, duration, exposed } = inspection;
    const x = worldX - view.x, y = deck - view.y;
    if (x < -145 || x > view.w + 145) continue;
    const active = cart.x === stop && cart.wait > 0;
    const checking = active && duration - cart.wait >= 16;
    ctx.save();
    for (const post of [-48, 48]) {
      ctx.fillStyle = "#3f303f";
      ctx.fillRect(x + post - 3, y - 166, 7, 169);
      ctx.fillStyle = "#916451";
      ctx.fillRect(x + post - 2, y - 166, 2, 165);
    }
    drawMineLiftDeck(x - 58, y, 116, 19);
    drawBody(guard, view);
    drawGrabwellPlate(x, y + 12, 0.78);
    const lamp = checking ? (exposed ? "#fa8664" : "#efc069") : active ? "#ffe6a4" : "#94ba9c";
    disc(x + 47, y + 7, 4.4, lamp, 1);
    if (checking) {
      const tip = cart.floor - CART_HEIGHT + 6 - view.y;
      const cone = ctx.createLinearGradient(0, y, 0, tip);
      cone.addColorStop(0, "rgba(255, 211, 130, 0.26)");
      cone.addColorStop(1, exposed ? "rgba(246, 92, 75, 0.34)" : "rgba(255, 211, 130, 0.05)");
      paintMineFacet([[x + 47, y + 8], [x - 60, tip], [x + 67, tip]], cone);
    }
    ctx.restore();
  }
}

function drawMineCarts(view) {
  for (const track of level.mineTracks) drawIncline(view, track);
  for (const cart of shared.mineCarts) {
    if (cart.x + CART_WIDTH < view.x || cart.x > view.x + view.w) continue;
    paintMineCart(cart.x - view.x, cart.floor - CART_HEIGHT - view.y, cart.angle);
  }
}

function drawOreCover(view, cart) {
  drawCartOre(cart.x - view.x, cart.floor - CART_HEIGHT - 8 - view.y);
}

function mineWarning(x, y, symbol) {
  ctx.save();
  ctx.lineJoin = "round";
  paintMineFacet([[x, y - 17], [x + 19, y + 15], [x - 19, y + 15]], "#f6bf62", "#352938", 3);
  ctx.fillStyle = "#45303b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillText(symbol, x, y + 5);
  ctx.restore();
}

function drawMineScanner(view, scanner) {
  const x = scanner.x - view.x;
  const top = scanner.floor - 563 - view.y;
  if (x < -20 || x > view.w + 20) return;
  ctx.save();
  paintMineFacet([[x - 15, top - 38], [x + 15, top - 38], [x + 13, top - 9],
    [x + 7, top], [x - 7, top], [x - 13, top - 9]], "#646c59", "#392c3d", 3);
  paintMineFacet([[x + 8, top - 35], [x + 14, top - 35], [x + 12, top - 10],
    [x + 6, top - 7]], "#3e4949");
  ctx.fillStyle = "#e8bd84";
  ctx.fillRect(x - 11, top - 37, 22, 3);
  ctx.fillStyle = "#f8a68a";
  ctx.fillRect(x - 6, top - 5, 12, 5);
  mineWarning(x, top - 16, "✷");
  const covered = coveredByOre();
  ctx.strokeStyle = covered ? "#4a9c86" : "#a93155";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, scanner.floor + 38 - view.y);
  ctx.stroke();
  ctx.strokeStyle = covered ? "#c5ffe0" : "#ffc88f";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawOreSorter(view, sorter) {
  const x = sorter.x - view.x;
  const y = sorter.floor - CART_HEIGHT - 33 - view.y;
  if (x < -108 || x > view.w + 108 || y < -90 || y > view.h + 90) return;
  const cart = riddenShuttle();
  const center = player.x + player.w / 2;
  const ready = cart && cart.speed > 0 && center >= sorter.x - 95 && center < sorter.x - 20;
  ctx.save();

  // The powered rake sits at ore height, just above the cart rim.
  ctx.fillStyle = "#332635";
  ctx.fillRect(x - 7, y + 25, 14, 111);
  ctx.fillStyle = "#76564a";
  ctx.fillRect(x - 4, y + 35, 5, 92);
  ctx.fillStyle = "#382632";
  ctx.fillRect(x - 14, y - 3, 28, 42);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y, 20, 32);
  ctx.clip();
  ctx.fillStyle = "#492a32";
  ctx.fillRect(x - 10, y, 20, 32);
  ctx.strokeStyle = "#f0ac52";
  ctx.lineWidth = 4;
  for (let i = -8; i < 48; i += 9) {
    ctx.beginPath();
    ctx.moveTo(x - 14, y + i);
    ctx.lineTo(x + 14, y + i - 14);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const tooth = y + 28 + i * 4;
    ctx.fillStyle = "#c3926d";
    ctx.fillRect(x - 18, tooth, 10, 2);
  }
  disc(x + 6, y + 34, 3, tickCount % 36 < 20 ? "#ffd083" : "#996443", 1);

  // The amber marker gives a fixed point to watch from the approaching cart.
  ctx.fillStyle = ready ? "#ffd76e" : "#ad7951";
  ctx.fillRect(x - 96, y + 42, 6, 22);
  ctx.beginPath();
  ctx.moveTo(x - 103, y + 46);
  ctx.lineTo(x - 93, y + 36);
  ctx.lineTo(x - 83, y + 46);
  ctx.closePath();
  ctx.fill();
  mineWarning(x + 7, y + 67, "↑");
  if (ready) halo(x - 93, y + 45, 22, "255, 191, 81", 0.26);
  ctx.restore();
}

const RUBY_STRATA_ART = "art/ruby_mine/ore-face.jpg";
const RUBY_WALL_ART = "art/ruby_mine/cave-wall.jpg?2";
const RUBY_GEODE_ART = "art/ruby_mine/geode-wall.jpg";

async function preloadRubyArt() {
  await Promise.all([RUBY_STRATA_ART, RUBY_WALL_ART, RUBY_GEODE_ART].map(async function (path) {
    spriteImages[path] ||= await loadImage(path);
  }));
}

function drawGemPlatform(x, y, w, h, shake) {
  ctx.save();
  ctx.translate(x + shake, y);
  ctx.scale(w / 78, h / 34);
  ctx.lineJoin = "round";
  paintMineFacet([[1, 12], [12, 4], [30, 2], [43, 5], [58, 2], [76, 10],
    [71, 20], [54, 30], [42, 33], [27, 27], [14, 30], [5, 22]], "#8e254e", "#48213d", 2);
  paintMineFacet([[2, 12], [12, 5], [30, 3], [43, 6], [58, 3], [75, 10],
    [57, 14], [44, 13], [29, 16], [15, 14]], "#ed6782");
  paintMineFacet([[12, 6], [29, 3], [38, 7], [21, 11], [7, 12]], "#ffb0a2");
  paintMineFacet([[30, 16], [44, 13], [57, 14], [52, 24], [42, 32]], "#cb426e");
  paintMineFacet([[5, 19], [15, 14], [25, 21], [18, 27], [12, 25]], "#bc3b67");
  paintMineFacet([[57, 14], [75, 10], [70, 20], [64, 24]], "#a22d58");
  ctx.restore();
}

const RUBY_STORY = { walk: 62, surprise: 45, duration: 278 };
const GALLERY_ECHO_LIFE = 74;
let rubyStorySeen = {};

function tickRubyDiscovery() {
  const center = player.x + player.w / 2;
  const lift = level.lifts.find(cab => cab.descent);
  const feet = player.y + player.h;
  const atLanding = shared.service?.[lift.x]?.phase === "hold" &&
    center >= lift.x && center < lift.x + lift.w && Math.abs(feet - lift.low) <= 2;
  if (!rubyStorySeen.arrival && atLanding) {
    shared.rubyStory = { start: tickCount };
    player.speed = 0;
    player.hidden = false;
    player.facing = 1;
    return true;
  }
  if (shared.galleryEcho && tickCount - shared.galleryEcho.start >= GALLERY_ECHO_LIFE) {
    shared.galleryEcho = null;
  }
  if (!rubyStorySeen.arrival || shared.galleryAlarm || Math.abs(feet - level.galleryWalk) > 90) return false;
  const carving = level.galleryMemories.find(memory =>
    Math.abs(center - memory.x) <= 66 && !rubyStorySeen[memory.kind]);
  if (carving) {
    rubyStorySeen[carving.kind] = true;
    shared.galleryEcho = { carving, start: tickCount };
  }
  return false;
}

function tickRubyStory() {
  const scene = shared.rubyStory;
  const age = tickCount - scene.start;
  const script = RUBY_STORY;
  if (age >= script.duration) {
    rubyStorySeen.arrival = true;
    shared.rubyStory = null;
    jumpHeld = keys.up;
    return;
  }
  if (age <= script.walk) {
    player.speed = 2.25;
    walk(player);
  } else {
    player.speed = 0;
  }
  if (age === script.walk + 1) {
    player.squash = -0.36;
  }
  animateMomo();
  tickEffects();
}

// Positions in the repeating wall paintings, before mirroring the parallax tiles.
const RUBY_WALL_GLINTS = [[0.05,0.18], [0.14,0.14], [0.19,0.05], [0.10,0.78], [0.17,0.79],
  [0.37,0.93], [0.50,0.75], [0.52,0.17], [0.64,0.92], [0.74,0.10], [0.80,0.71], [0.89,0.82], [0.95,0.30]];
const GEODE_WALL_GLINTS = [[0.08,0.62], [0.16,0.24], [0.26,0.46], [0.33,0.15], [0.39,0.61],
  [0.46,0.66], [0.52,0.26], [0.61,0.53], [0.68,0.18], [0.76,0.60], [0.86,0.49], [0.94,0.75]];

function crystalGlint(x, y, phase, size, color, glow) {
  const wave = Math.max(0, Math.sin(tickCount * 0.034 + phase));
  const light = wave ** 4;
  if (light < 0.04) return;
  ctx.save();
  if (glow) halo(x, y, size * 3.5, glow, light * 0.35);
  glint(x, y, size * (0.45 + 0.55 * light), color, light * 0.85);
  ctx.restore();
}

const GEODE_CRYSTAL_FACETS = [
  // Roof points, floor clusters and the faces of the five carved ancestors.
  [6400, 84], [6820, 80], [7200, 87], [7680, 85], [8130, 90], [8690, 92],
  [10020, 102], [11290, 74], [11740, 110], [11905, 145],
  [6410, 567], [6760, 569], [7120, 566], [7490, 569], [8030, 560], [8290, 570],
  [9550, 577], [10990, 525], [11580, 523], [11845, 565],
  [6665, 472], [7075, 478], [7445, 459], [7745, 478], [8050, 443]
];

function drawGeodeShimmer(view) {
  ctx.save();
  if (rubyStorySeen.arrival && !shared.galleryAlarm) {
    level.galleryMemories.forEach(({ x: worldX, kind, glow }, i) => {
      const x = worldX - view.x, y = level.galleryFloor - 66 - view.y;
      if (rubyStorySeen[kind] || x < -130 || x > view.w + 130) return;
      const pulse = 0.5 + 0.5 * Math.sin(tickCount * 0.034 + i * 1.5);
      halo(x, y, 82, glow, 0.19 + 0.23 * pulse);
    });
  }
  GEODE_CRYSTAL_FACETS.forEach(([worldX, worldY], i) => {
    const x = worldX + level.depthShaft.right - 6390 - view.x;
    const y = worldY + level.sections.at(-1).depth - view.y;
    if (x < -100 || x > view.w + 100 || y < -100 || y > view.h + 100) return;
    const phase = i * 2.4;
    const tint = i % 3 === 1 ? "132, 188, 255" : "205, 120, 255";
    halo(x, y, 63 + 9 * Math.sin(tickCount * 0.014 + phase), tint,
      0.15 + 0.065 * Math.sin(tickCount * 0.022 + phase));
    crystalGlint(x, y, phase, 9, "#f7ddff", tint);
    crystalGlint(x + 14, y + 19, phase + 1.9, 5, "#d3ebff", tint);
  });
  ctx.restore();
}

let haulageBackdropLayer;
const HAULAGE_BLEND = 240;

function drawHaulageBackdrop(view, part) {
  const palettes = [
    ["#39283f", "#4b344c", "#654050", "#865063"],
    ["#271f42", "#3b2b54", "#503665", "#6d477e"],
    ["#1a1c31", "#292943", "#383853", "#505777"]
  ];
  const [base, far, near, rim] = palettes[part.district];
  const l = Math.max(0, part.left - HAULAGE_BLEND - view.x), r = Math.min(view.w, part.right + HAULAGE_BLEND - view.x);
  if (r <= l) return;
  haulageBackdropLayer ||= document.createElement("canvas");
  const layer = haulageBackdropLayer;
  const widthPx = Math.ceil(view.w), heightPx = Math.ceil(view.h);
  if (layer.width !== widthPx) layer.width = widthPx;
  if (layer.height !== heightPx) layer.height = heightPx;
  const paint = layer.getContext("2d");
  paint.clearRect(0, 0, widthPx, heightPx);
  paint.save();
  paint.beginPath();
  paint.rect(l, 0, r - l, view.h);
  paint.clip();
  paint.fillStyle = base;
  paint.fillRect(l, 0, r - l, view.h);
  const vein = spriteImages[RUBY_WALL_ART];
  const span = 1610, driftX = view.x * 0.30;
  const rowY = -Math.min(72, Math.max(0, (view.y - part.depth) * 0.15));
  for (let tile = Math.floor((l + driftX) / span); tile * span - driftX < r; tile++) {
    const left = tile * span - driftX;
    paint.save();
    paint.translate(left + (tile % 2 ? span : 0), rowY);
    paint.scale(tile % 2 ? -1 : 1, 1);
    paint.drawImage(vein, 0, 0, span, view.h + 76);
    paint.restore();
  }
  paint.globalAlpha = 0.70;
  paint.fillStyle = base;
  paint.fillRect(l, 0, r - l, view.h);
  for (const [scale, width, height, color, trim] of [[0.17, 390, 490, far, near], [0.36, 545, 550, near, rim]]) {
    const drift = view.x * scale;
    for (let i = Math.floor((l + drift) / width) - 1; i * width - drift < r; i++) {
      const x = i * width - drift;
      const y = part.floor - 625 - view.y * scale - part.depth * (1 - scale)
        + ((i % 3 + 3) % 3) * 35;
      const seed = (Math.imul(i + 17, 7919) ^ Math.imul(part.district + 41, 131)) >>> 0;
      const shoulder = 38 + seed % 46;
      const crown = 99 + (seed >>> 5) % 85;
      const crest = y + 57 + (seed >>> 9) % 79;
      const right = x + Math.min(width - 12, crown + 133 + (seed >>> 13) % 59);
      const root = Math.max(view.h + 90, y + height);
      const join = y + 335;
      const body = paint.createLinearGradient(0, crest, 0, root);
      body.addColorStop(0, color);
      body.addColorStop(0.61, color);
      body.addColorStop(1, base);
      paint.globalAlpha = scale === 0.17 ? 0.91 : 0.98;
      // Keep the foot of every formation below the camera, including on the tier drops.
      paintMineFacet([[x - 23, root], [x + shoulder, y + 204], [x + crown, crest],
        [right - 28, crest + 26], [right, join], [right + 47, root]], body, null, 0, paint);
      paintMineFacet([[x + crown, crest], [right - 28, crest + 26], [right - 50, crest + 42],
        [x + crown + 19, crest + 27], [x + shoulder, y + 204]], trim, null, 0, paint);
      paintMineFacet([[x + crown + 19, crest + 27], [right - 50, crest + 42],
        [right, join], [right + 47, root], [x + crown + 62, root]], color, base, 2, paint);
      paintMineFacet([[x + shoulder, y + 217], [x + crown + 9, y + 177],
        [x + crown + 69, y + 191], [right - 35, y + 166], [right - 44, y + 185],
        [x + crown + 70, y + 199], [x + crown + 12, y + 187]], trim, null, 0, paint);
      if (seed % 3 !== 0) {
        const spur = x + width - 57;
        const tip = y + 236 + seed % 58;
        paintMineFacet([[spur - 54, root], [spur - 12, tip + 30], [spur + 13, tip],
          [spur + 48, tip + 30], [spur + 61, root]], color, base, 3, paint);
        paintMineFacet([[spur - 12, tip + 30], [spur + 13, tip], [spur + 48, tip + 30],
          [spur + 18, tip + 44]], trim, null, 0, paint);
      }
      // Ceiling silhouettes continue past the camera rather than leaving an empty top band.
      paintMineFacet([[x - 40, -40], [x + width + 24, -40], [x + width - 18, y + 61],
        [x + 310, y + 44], [x + 219, y + 96], [x + 141, y + 43], [x + 56, y + 68]], color, null, 0, paint);
      const spark = Math.max(0, Math.sin(tickCount * 0.03 + i * 2.4)) ** 5;
      if (spark > 0.08) {
        paint.globalAlpha = spark * 0.65;
        paint.fillStyle = part.color;
        paint.fillRect(x + crown + 18, crest + 23, 2, 5);
        paint.fillRect(x + crown + 16, crest + 25, 6, 2);
        paint.globalAlpha = 1;
      }
    }
  }
  paint.restore();
  const seam = part.left - view.x;
  const fade = paint.createLinearGradient(seam - HAULAGE_BLEND, 0, seam + HAULAGE_BLEND, 0);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.33, "rgba(0,0,0,0.23)");
  fade.addColorStop(0.67, "rgba(0,0,0,0.77)");
  fade.addColorStop(1, "#000");
  paint.globalCompositeOperation = "destination-in";
  paint.fillStyle = fade;
  paint.fillRect(0, 0, widthPx, heightPx);
  if (part.district === 2) {
    const end = part.right - view.x;
    const exit = paint.createLinearGradient(end - HAULAGE_BLEND, 0, end + HAULAGE_BLEND, 0);
    exit.addColorStop(0, "#000");
    exit.addColorStop(1, "transparent");
    paint.fillStyle = exit;
    paint.fillRect(0, 0, widthPx, heightPx);
  }
  paint.globalCompositeOperation = "source-over";
  ctx.drawImage(layer, 0, 0);
}

function paintRubyWallLayer(target, view, art, spots) {
  const width = 2150;
  const drift = view.x * 0.30;
  const first = Math.floor(drift / width);
  target.save();
  for (let tile = first; tile * width - drift < view.w; tile++) {
    const x = tile * width - drift;
    target.save();
    target.translate(x + (tile % 2 ? width : 0), 0);
    target.scale(tile % 2 ? -1 : 1, 1);
    target.drawImage(art, 0, 0, width, view.h);
    target.fillStyle = "rgba(25, 26, 45, 0.53)";
    target.fillRect(0, 0, width, view.h);
    spots.forEach(([u, v], i) => {
      const lit = Math.max(0, Math.sin(tickCount * 0.034 + i * 2.1 + tile)) ** 4;
      if (lit < 0.04) return;
      const x = u * width, y = v * view.h, tip = 2 + lit * 2;
      target.globalAlpha = lit * 0.7;
      paintMineFacet([[x, y - tip], [x + 0.75, y - 0.75], [x + tip, y], [x + 0.75, y + 0.75],
        [x, y + tip], [x - 0.75, y + 0.75], [x - tip, y], [x - 0.75, y - 0.75]],
        "#c2a0ca", null, 0, target);
      target.globalAlpha = 1;
    });
    target.restore();
  }
  target.restore();
}

let rubyGeodeBackdrop;

function blendRubyGeode(view) {
  const shaft = level.depthShaft;
  if (view.x + view.w < shaft.left - 510) return;
  if (view.x > shaft.right + 620) {
    paintRubyWallLayer(ctx, view, spriteImages[RUBY_GEODE_ART], GEODE_WALL_GLINTS);
    return;
  }
  rubyGeodeBackdrop ||= document.createElement("canvas");
  const layer = rubyGeodeBackdrop;
  const width = Math.ceil(view.w), height = Math.ceil(view.h);
  if (layer.width !== width) layer.width = width;
  if (layer.height !== height) layer.height = height;
  const paint = layer.getContext("2d");
  paint.clearRect(0, 0, width, height);
  paintRubyWallLayer(paint, view, spriteImages[RUBY_GEODE_ART], GEODE_WALL_GLINTS);
  const x = shaft.right - view.x;
  const y = shaft.bottom - 410 - view.y;
  const veil = paint.createLinearGradient(x - 330, y - 145, x + 370, y + 165);
  veil.addColorStop(0, "transparent");
  veil.addColorStop(0.25, "rgba(0,0,0,0.10)");
  veil.addColorStop(0.52, "rgba(0,0,0,0.54)");
  veil.addColorStop(0.78, "rgba(0,0,0,0.88)");
  veil.addColorStop(1, "#000");
  paint.globalCompositeOperation = "destination-in";
  paint.fillStyle = veil;
  paint.fillRect(0, 0, width, height);
  paint.globalCompositeOperation = "source-over";
  ctx.drawImage(layer, 0, 0);
}

function drawRubyParallax(view, zoom) {
  ctx.save();
  ctx.scale(zoom, zoom);
  if (view.x <= level.depthShaft.right + 620) {
    paintRubyWallLayer(ctx, view, spriteImages[RUBY_WALL_ART], RUBY_WALL_GLINTS);
  }

  if (view.x < level.sections[0].right + HAULAGE_BLEND) {
    ctx.save();
    ctx.translate(0, -view.y);
    drawDistantMine(view);
    ctx.restore();
  }
  for (const part of level.sections) if (part.pit) drawHaulageBackdrop(view, part);
  blendRubyGeode(view);

  for (const pit of level.rubblePits) {
    const x = pit.left - view.x;
    if (pit.right < view.x || x > view.w) continue;
    const top = (pit.floor ?? CART_FLOOR) - view.y;
    const dark = ctx.createLinearGradient(0, top, 0, top + 62);
    dark.addColorStop(0, "rgba(12, 8, 22, 0.45)");
    dark.addColorStop(0.8, "#030309");
    dark.addColorStop(1, "#000000");
    ctx.fillStyle = dark;
    ctx.fillRect(x, top, pit.right - pit.left, view.h - top);
  }
  ctx.restore();
}

function drawDistantOreCart(x, railY) {
  ctx.save();
  ctx.translate(x, railY);
  ctx.fillStyle = "#a75070";
  ctx.beginPath();
  ctx.moveTo(4, -14);
  ctx.lineTo(10, -20);
  ctx.lineTo(15, -17);
  ctx.lineTo(21, -22);
  ctx.lineTo(30, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#996846";
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(34, -15);
  ctx.lineTo(29, -6);
  ctx.lineTo(5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#bb8c64";
  ctx.fillRect(0, -15, 34, 2);
  for (const wheel of [8, 26]) {
    disc(wheel, -4, 4, "#332739", 1);
    disc(wheel, -4, 1.5, "#9e776c", 1);
  }
  ctx.restore();
}

function drawMineCrate(x, y, width) {
  const h = width * 0.83;
  paintMineFacet([[x, y + 3], [x + 5, y], [x + width, y], [x + width, y + h],
    [x + width - 5, y + h + 3], [x, y + h + 3]], "#6c5452", "#342c3f", 1.5);
  paintMineFacet([[x + 1, y + 3], [x + 5, y], [x + width, y],
    [x + width - 5, y + 4]], "#b29472");
  ctx.fillStyle = "#947456";
  ctx.fillRect(x + 3, y + 5, width - 8, h - 5);
  paintMineFacet([[x + 3, y + h], [x + 5, y + h + 1], [x + width - 5, y + 7],
    [x + width - 8, y + 6]], "#bd9672");
}

function drawMineLiftDeck(x, y, width, height, distant = false) {
  const shoulder = Math.min(9, width / 8);
  ctx.save();
  ctx.lineJoin = "round";
  paintMineFacet([[x, y], [x + width, y], [x + width, y + height * 0.55],
    [x + width - shoulder, y + height], [x + shoulder, y + height], [x, y + height * 0.55]],
    distant ? "#725a5e" : "#af7753", "#372b3b", 2.4);
  ctx.fillStyle = distant ? "#baa186" : "#ffcc8d";
  ctx.fillRect(x + 1, y + 1, width - 2, height * 0.17);
  ctx.fillStyle = "#554351";
  ctx.fillRect(x + 3, y + height * 0.37, width - 6, height * 0.27);
  for (let bolt = 10; bolt < width - 6; bolt += distant ? 13 : 17) {
    disc(x + bolt, y + height * 0.5, distant ? 1 : 1.7, "#e4b580", 1);
  }
  for (const edge of [shoulder, width - shoulder]) {
    disc(x + edge, y + height * 0.78, height * 0.25, "#473442", 1);
    disc(x + edge, y + height * 0.78, height * 0.11, "#b58a71", 1);
  }
  ctx.restore();
}

function drawDistantMine(view) {
  if (view.x > 6320) return;
  const shift = view.x * 0.65;
  const right = 4550 - shift;
  ctx.save();
  ctx.strokeStyle = "#695d76";
  ctx.lineWidth = 3;
  for (const y of [145, 174]) {
    ctx.beginPath();
    ctx.moveTo(-shift, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    for (let n = Math.max(0, Math.floor(shift / 53)); n * 53 - shift < Math.min(right, view.w); n += 1) {
      const x = n * 53 - shift;
      ctx.fillStyle = "#4e455d";
      ctx.fillRect(x, y + 3, 7, 13);
    }
  }
  for (const x of [505, 940, 1470, 2140, 2870, 3370]) {
    const left = x - shift;
    if (left < -38 || left > view.w) continue;
    drawMineCrate(left + 12, 151, 17);
    drawMineCrate(left, 155, 18);
  }
  for (let n = 0; n < 6; n += 1) {
    const x = (tickCount * 1.2 + n * 597) % 4550 - shift;
    const y = n % 2 ? 145 : 174;
    if (x > -34 && x < right - 34 && x < view.w) drawDistantOreCart(x, y);
  }
  for (const [x0, offset] of [[630, 0], [1550, 111], [2350, 220], [3140, 83], [4080, 182]]) {
    const x = x0 - shift;
    if (x < -60 || x > view.w + 24) continue;
    const y = 103 + (1 - Math.cos((tickCount + offset) / 55)) * 75;
    ctx.fillStyle = "#403347";
    ctx.fillRect(x - 7, 44, 62, 9);
    ctx.fillRect(x - 4, 0, 8, 60);
    ctx.fillRect(x + 44, 0, 8, 60);
    for (const cable of [11, 36]) {
      disc(x + cable, 49, 4, "#956c55", 1);
      ctx.fillStyle = "#87758f";
      ctx.fillRect(x + cable - 1, 52, 2, y - 52);
    }
    drawMineLiftDeck(x, y, 48, 13, true);
  }
  ctx.restore();
}

function drawRelicBaseFacets(view) {
  const section = level.sections.at(-1);
  const shift = section.left - section.source;
  // Small crystal faces tie the cavern floor and portal alcoves to the playable rubies.
  for (const [localX, floor, face, side] of [
    [6725, 600, "#b17dcc", "#563e79"], [7145, 600, "#8ec6d5", "#486d91"],
    [8085, 600, "#b883d1", "#684680"], [9516, 600, "#b788de", "#593e84"],
    [10952, 558, "#8fd1b7", "#426f6e"], [11592, 558, "#96d9c0", "#457a76"],
    [11116, 176, "#eca86f", "#995d5b"]
  ]) {
    const x = localX + shift - view.x;
    const y = floor + section.depth - view.y;
    if (x < -35 || x > view.w + 35 || y < -10 || y > view.h + 32) continue;
    paintMineFacet([[x - 17, y], [x - 14, y - 13], [x - 8, y - 18], [x - 3, y - 12],
      [x + 5, y - 27], [x + 11, y - 22], [x + 18, y]], face, "#382b53", 2);
    paintMineFacet([[x + 5, y - 27], [x + 11, y - 22], [x + 18, y], [x + 2, y]], side);
    paintMineFacet([[x - 8, y - 16], [x - 4, y - 11], [x - 10, y - 10]], "#e4c9e5");
  }
}

function drawRubyPortals(view) {
  for (const portal of level.rubyPortals) {
    const x = portal.x - view.x;
    if (x + portal.rx < 0 || x - portal.rx > view.w) continue;
    ctx.save();
    ctx.translate(x, portal.y - view.y);
    ctx.scale(portal.rx, portal.ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();
    const light = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1);
    light.addColorStop(0, "rgba(" + portal.color + ", 0.40)");
    light.addColorStop(0.45, "rgba(" + portal.color + ", 0.7)");
    light.addColorStop(1, "rgba(" + portal.color + ", 0)");
    ctx.globalCompositeOperation = "screen";
    ctx.strokeStyle = light;
    ctx.lineWidth = 0.095;
    ctx.lineCap = "round";
    for (let arm = 0; arm < 3; arm += 1) {
      const angle = arm * Math.PI * 2 / 3 + tickCount * 0.016 * portal.turn;
      ctx.beginPath();
      for (let p = 0; p <= 42; p += 1) {
        const radius = 0.10 + p * 0.021;
        const turn = angle + portal.turn * p * 0.086;
        const px = Math.cos(turn) * radius;
        const py = Math.sin(turn) * radius;
        if (p) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function visionZebra(x, y, scale, mirror, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);
  ctx.globalAlpha *= opacity;
  ctx.lineJoin = "round";
  paintMineFacet([[-60, 38], [-52, 1], [-30, -6], [6, -3], [20, -27], [19, -47],
    [26, -62], [31, -48], [41, -60], [42, -43], [58, -31], [68, -20], [62, -10],
    [42, -12], [31, 7], [38, 46], [27, 46], [20, 27], [-20, 28], [-24, 48],
    [-36, 48], [-31, 26], [-46, 24], [-48, 45], [-59, 45]], "#c4a4de", "#f8ddff", 1.5);
  for (const stripe of [
    [[-49, 0], [-40, -4], [-34, 21], [-43, 18]],
    [[-25, -5], [-14, -4], [-10, 26], [-19, 27]],
    [[1, -3], [12, -9], [16, 21], [7, 25]],
    [[18, -22], [25, -36], [35, -30], [27, -16]],
    [[31, -46], [43, -42], [48, -36], [37, -38]],
    [[37, -18], [55, -20], [59, -15], [42, -13]]
  ]) paintMineFacet(stripe, "#604b83");
  disc(48, -32, 2.2, "#352444", ctx.globalAlpha);
  ctx.restore();
}

function drawAncestralVision(kind, x, y, age, veil) {
  ctx.save();
  ctx.translate(x, y);
  const scale = VIEW_H / 675;
  ctx.scale(scale, scale);
  ctx.globalAlpha = veil * 0.85;
  const fade = clamp((age - 27) / 46, 0, 1);
  const wave = Math.sin(age * 0.038);
  if (kind === "elder") {
    visionZebra(-71, 21, 1.26, false, fade);
    ctx.strokeStyle = "#e5c788";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -32);
    ctx.quadraticCurveTo(18, -91, 113, -71);
    ctx.stroke();
    for (const [sx, sy, size] of [[12, -54, 5], [48, -70, 8], [82, -76, 5], [113, -71, 13]]) {
      glint(sx, sy, size, "#ffe2a3", veil * fade);
    }
  } else if (kind === "siblings") {
    visionZebra(-68 + wave * 12, 24 - Math.max(0, wave) * 27, 0.84, false, fade);
    visionZebra(68 - wave * 12, 24 + Math.min(0, wave) * 27, 0.84, true, fade);
    ctx.strokeStyle = "#9be4ed";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-118, 56); ctx.quadraticCurveTo(0, -48, 118, 56); ctx.stroke();
    glint(0, -1, 9, "#d5fcfc", veil * fade);
  } else if (kind === "courage") {
    for (const height of [-58, -20, 15, 48]) {
      ctx.strokeStyle = "#aa9be1";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-140, height * 0.6 + wave * 13);
      ctx.quadraticCurveTo(-45, height - 64, 48, height);
      ctx.stroke();
    }
    visionZebra(28, 12, 1.18, true, fade);
    glint(22, -26, 11, "#ffe3cf", veil * fade);
  } else {
    visionZebra(0, 45, 0.79, false, fade);
    for (const [side, color] of [[-1, "#94dcc3"], [1, "#ffc386"]]) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.ellipse(side * 91, -34 + wave * side * 7, 35, 47, side * 0.23, 0, Math.PI * 2);
      ctx.stroke();
      glint(side * 91, -36 + wave * side * 7, 12, color, veil * fade);
    }
  }
  ctx.restore();
}

function drawGalleryEcho(view) {
  const echo = shared.galleryEcho;
  if (!echo || shared.galleryAlarm) return;
  const age = tickCount - echo.start;
  const fade = clamp(Math.min(age / 11, (GALLERY_ECHO_LIFE - age) / 19), 0, 1);
  if (!fade) return;
  const { carving } = echo;
  const x = carving.x - view.x;
  const y = level.galleryWalk - 80 - view.y;
  ctx.save();
  halo(x, y + 15, 112, carving.glow, fade * 0.42);
  const stone = level.galleryFloor - 145 - view.y;
  const thread = ctx.createLinearGradient(0, y + 45, 0, stone);
  thread.addColorStop(0, "rgba(" + carving.glow + ", 0)");
  thread.addColorStop(0.44, "rgba(" + carving.glow + ", 0.58)");
  thread.addColorStop(1, "rgba(" + carving.glow + ", 0.12)");
  ctx.globalAlpha = fade * 0.7;
  ctx.strokeStyle = thread;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + 8, stone);
  ctx.bezierCurveTo(x - 42, stone - 72, x + 40, y + 112, x, y + 45);
  ctx.stroke();
  if (carving.kind === "mother") {
    ctx.globalAlpha = fade * 0.83;
    visionZebra(x - 35, y + 3, 0.87, false, 1);
    visionZebra(x + 34, y + 26, 0.51, true, 1);
  } else {
    drawAncestralVision(carving.kind, x, y, 28 + age * 1.7, fade);
  }
  ctx.restore();
}

function drawRubyDiscovery() {
  const scene = shared.rubyStory;
  if (!scene) return;
  const age = tickCount - scene.start;
  const duration = RUBY_STORY.duration;
  const opening = RUBY_STORY.walk + 4;
  const veil = clamp(Math.min((age - opening) / 17, (duration - age) / 30), 0, 1);
  if (!veil) return;
  const centerX = VIEW_W * 0.57, centerY = VIEW_H * 0.49;
  ctx.save();
  ctx.fillStyle = "rgba(24, 13, 51, " + veil * 0.32 + ")";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  halo(centerX, centerY, VIEW_H * 0.38, "210, 140, 253", veil * 0.42);
  const beat = age - opening;
  const ring = clamp(beat / 76, 0, 1);
  if (ring < 1) {
    ctx.save();
    ctx.globalAlpha = veil * Math.sin(Math.PI * ring) * 0.64;
    ctx.strokeStyle = "#f4c8fa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, 10 + ring * 270, 8 + ring * 132, -0.23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const drift = Math.sin(age * 0.025) * 5;
  const figureScale = 0.90 * VIEW_H / 675;
  const adult = clamp((beat - 40) / 45, 0, 1), foal = clamp((beat - 84) / 45, 0, 1);
  const thread = clamp((beat - 125) / 46, 0, 1);
  ctx.globalAlpha = veil * 0.79;
  visionZebra(centerX - 57 * figureScale, centerY + drift, figureScale * 1.45, false, adult);
  visionZebra(centerX + (72 - 18 * thread) * figureScale, centerY + 39 * figureScale + drift,
    figureScale * 0.86, true, foal);
  if (thread > 0) {
    ctx.globalAlpha = veil * thread * 0.72;
    ctx.strokeStyle = "#f3ccec";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - 30 * figureScale, centerY + 56 * figureScale + drift);
    ctx.bezierCurveTo(centerX + 18, centerY + 139 * figureScale,
      centerX + 108 * figureScale, centerY + 21, centerX + 157 * figureScale, centerY + 135 * figureScale);
    ctx.stroke();
  }
  const scale = VIEW_H / 675;
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4 + age * 0.009;
    const radius = (85 + (i % 3) * 25) * scale;
    glint(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius * 0.57,
      4 + i % 3, "#ffdcfa", veil * (0.25 + 0.25 * Math.sin(age / 13 + i)));
  }
  ctx.restore();
}

function rubyFallY(b, st) {
  return b[1] + 0.45 * (tickCount - st.fallenAt) ** 2;
}

function drawRubies(view) {
  if (!level.rubies || !shared.ruby) return;
  level.rubies.forEach(function (gem, i) {
    const st = shared.ruby[i];
    const b = gem.box;
    if (b[2] < view.x - 20 || b[0] > view.x + view.w + 20) return;
    let y = b[1];
    let shake = 0;
    if (st.fallenAt) {
      if (st.landed) return;
      y = rubyFallY(b, st);
    } else if (st.stood > (gem.hold || 38) * 0.5) {
      shake = Math.sin(tickCount * 1.8) * (1 + 2 * st.stood / (gem.hold || 38));
    }
    const x = b[0] - view.x + shake, w = b[2] - b[0], h = b[3] - b[1];
    const top = y - view.y;
    drawGemPlatform(x, top, w, h, 0);
    crystalGlint(x + w * 0.40, top + h * 0.26, i * 1.7, 10, "#fff1fb", "255, 120, 186");
    crystalGlint(x + w * 0.69, top + h * 0.47, i * 1.7 + 2.2, 6, "#ffd0f0");
  });
}

function drawLifts(view) {
  if (!level.lifts) return;
  level.lifts.forEach(function (L) {
    const cab = liftFloor(L);
    if (cab.x1 < view.x - 20 || cab.x0 > view.x + view.w + 20) return;
    const x = cab.x0 - view.x, y = cab.y - view.y;
    const top = L.high - (L.descent ? 96 : 112) - view.y;
    ctx.save();
    // Twin cables stay attached to the same deck. The rollers ride the painted guide rails.
    for (const edge of [12, L.w - 12]) {
      ctx.fillStyle = "#211c23";
      ctx.fillRect(x + edge - 2, top, 5, y - top);
      ctx.fillStyle = "#9c8e78";
      ctx.fillRect(x + edge, top, 1, y - top);
    }
    drawMineLiftDeck(x - 3, y, L.w + 6, 25);
    ctx.restore();
  });
}

// ---------------------------------------------------------------- icicles

// The icicles that fall. Each one grows, shivers, drops, smashes on the floor, and after a moment starts
// again, over and over in its own time. What one is doing depends only on the clock, so nothing is
// remembered from tick to tick. In levels.js each is [x, how many ticks a whole turn takes, how far into
// its turn it is when the level starts].
const ICICLE = {
  shiver: 28,    // ticks it shivers before it lets go
  pull: 0.9,     // how fast it picks up speed as it falls
  gone: 16       // ticks after it smashes before the next one starts to grow
};

function icicleNow(spec) {
  const set = level.icicles;
  const drop = set.floor - set.top - set.length;                 // how far its tip hangs above the floor
  const fall = Math.ceil(Math.sqrt(2 * drop / ICICLE.pull));    // ticks it takes to fall that far
  const grow = spec[1] - ICICLE.shiver - fall - ICICLE.gone;
  const at = (tickCount + spec[2]) % spec[1];
  const it = { x: spec[0], y: set.top, length: set.length, falling: false, smashed: false, landed: false };
  if (at < grow) {
    it.length *= 0.2 + 0.8 * at / grow;
  } else if (at < grow + ICICLE.shiver) {
    it.x += Math.sin(at * 1.7) * (1 + 2 * (at - grow) / ICICLE.shiver);
  } else if (at < grow + ICICLE.shiver + fall) {
    const t = at - grow - ICICLE.shiver;
    it.falling = true;
    it.y += Math.min(drop, 0.5 * ICICLE.pull * t * t);
  } else {
    it.smashed = true;
    it.landed = at === grow + ICICLE.shiver + fall;
  }
  return it;
}

function tickIcicles() {
  const set = level.icicles;
  set.rows.forEach(function (spec) {
    if (Math.abs(spec[0] - player.x) > VIEW_W) return;
    const it = icicleNow(spec);
    if (it.landed) {
      for (let i = 0; i < 4; i += 1) {
        addEffect("sparkle", it.x + (i - 1.5) * 7, set.floor - 6, (i - 1.5) * 0.9, -1.2 - Math.random(), 5 + Math.random() * 3, "#dff0ff");
      }
    }
    if (!it.falling) return;
    const hits = function (b) {
      return b.x + b.w - 6 > it.x - set.wide / 2 && b.x + 6 < it.x + set.wide / 2 &&
        b.y + 6 < it.y + it.length && b.y + b.h > it.y;
    };
    // One that lands on a catcher is the end of him.
    enemies.forEach(function (e) {
      if (!e.kind.bonk || e.gone || !hits(e)) return;
      e.gone = true;
      for (let i = 0; i < 5; i += 1) addEffect("puff", e.x + e.w / 2 + (i - 2) * 8, e.y + e.h * 0.6, (i - 2) * 0.5, -0.4, 7);
    });
    if (hits(player)) finish("pit");
  });
}

function drawIcicles(view) {
  const set = level.icicles;
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#5f86d8";
  set.rows.forEach(function (spec) {
    if (spec[0] < view.x - 40 || spec[0] > view.x + view.w + 40) return;
    const it = icicleNow(spec);
    if (it.smashed) return;
    const x = it.x - view.x;
    const y = it.y - view.y;
    const half = set.wide / 2 * (0.45 + 0.55 * it.length / set.length);
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.lineTo(x + half, y);
    ctx.lineTo(x, y + it.length);
    ctx.closePath();
    ctx.fillStyle = "#b4d0f8";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();     // its lit side
    ctx.moveTo(x - half + 2.5, y + 1.5);
    ctx.lineTo(x - half * 0.15, y + 1.5);
    ctx.lineTo(x - 1, y + it.length * 0.84);
    ctx.closePath();
    ctx.fillStyle = "#f2f9ff";
    ctx.fill();
  });
}

// ---------------------------------------------------------------- the rocket

// The way out of Ice World is a rocket to the Moon. When Momo reaches its hatch she climbs in, the hatch
// shuts, she looks out of the window, the engine lights, and it lifts off. From the moment she is in, the
// player has no say in it. Its pictures come from tools/build_ice_world.py: hatch open, and hatch shut.
const LAUNCH = {
  shut: 14,      // ticks after she climbs in: the hatch is shut
  face: 26,      // ... she is at the window
  light: 40,     // ... the engine lights
  lift: 84,      // ... it leaves the ground
  pull: 0.3      // how fast it picks up speed
};
let rocketSheet = null;

// Is she in the rocket? This is also what puts her in it.
function onRocket() {
  const r = level.rocket;
  if (!r) return false;
  if (player.boarded === null) {
    const d = r.door;
    if (player.x + player.w < d.x0 || player.x > d.x1 || player.y + player.h < d.y0 || player.y > d.y1) return false;
    player.boarded = tickCount;
    player.speed = 0;
    player.facing = 1;
    kickDust([-1, 1]);
  }
  // Up the ladder and in at the hatch.
  player.x += (r.hatch.x - player.w / 2 - player.x) * 0.25;
  player.y += (r.hatch.y - player.h - player.y) * 0.25;
  return true;
}

// How far the rocket has climbed.
function rocketRise() {
  if (player.boarded === null) return 0;
  const t = tickCount - player.boarded - LAUNCH.lift;
  return t > 0 ? 0.5 * LAUNCH.pull * t * t : 0;
}

function drawRocket(view) {
  const r = level.rocket;
  if (r.x + r.w < view.x - 300 || r.x > view.x + view.w + 300) return;
  const age = player.boarded === null ? -1 : tickCount - player.boarded;
  const rise = rocketRise();
  const lit = age >= LAUNCH.light;
  const x = r.x - view.x + (lit && rise < 60 ? Math.sin(tickCount * 2.1) * 1.5 : 0);   // it shudders before it goes
  const y = r.y - rise - view.y;
  const ground = r.y + r.h - view.y;
  const mid = x + r.w / 2;
  if (lit) {
    // Smoke rolls out along the pad to both sides, and the flame grows as the rocket climbs clear of it.
    for (let k = 0; k < 14; k += 1) {
      const old = age - LAUNCH.light - k * 6;
      if (old < 0 || old > 90) continue;
      const out = (k % 2 ? 1 : -1) * (16 + old * 1.7 + k * 3);
      puff(mid + out, ground - 14 - old * 0.3, 20 + old * 0.55, "238, 242, 252", 0.85 * (1 - old / 90));
    }
    ctx.globalAlpha = 1;
    const power = clamp((age - LAUNCH.light) / 30, 0.35, 1);
    const top = y + r.h - r.nozzle;
    [["#ff7a1f", 1], ["#ffd84a", 0.64], ["#ffffff", 0.32]].forEach(function (layer, i) {
      const length = Math.min((120 + 16 * Math.sin(tickCount * 0.9 + i)) * power * layer[1], ground - top + rise * 0.4 + 8);
      const half = r.w * 0.16 * layer[1];
      const tip = mid + Math.sin(tickCount * 0.7 + i) * 4;
      ctx.fillStyle = layer[0];
      ctx.beginPath();
      ctx.moveTo(mid - half, top);
      ctx.bezierCurveTo(mid - half * 1.25, top + length * 0.5, tip - half * 0.3, top + length * 0.8, tip, top + length);
      ctx.bezierCurveTo(tip + half * 0.3, top + length * 0.8, mid + half * 1.25, top + length * 0.5, mid + half, top);
      ctx.fill();
    });
  }
  const half = rocketSheet.width / 2;
  ctx.drawImage(rocketSheet, age >= LAUNCH.shut ? half : 0, 0, half, rocketSheet.height, x, y, r.w, r.h);
  if (age >= LAUNCH.face) {
    // Momo at the window. Her head is cut out of the picture of her standing.
    const w = r.window;
    const scale = w.r / 58;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + w.x, y + w.y, w.r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(momoSheet, 0, 0, MOMO.frame, MOMO.frame, x + w.x - 143 * scale, y + w.y - 88 * scale,
      MOMO.frame * scale, MOMO.frame * scale);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- lift beams

// Moon Base has lift beams: boxes of the level where things fall up. In levels.js each is
// { box: [left, top, right, bottom], pull }, and a pull below 0 is upward. One with `every: [on, off, start]`
// comes and goes: it is on for `on` ticks out of every on + off, and pulls by `other` the rest of the time.
// One with a `name` can be shut off by the lever. Only Momo feels them: Mr. Catcher's boots are too heavy.
//
// Nothing about how she moves is written a second time for the ceiling. While a beam has her, her moves are
// worked out with the level turned upside down (see cellAt), and she is turned back before anything else
// looks at where she is.
const BEAM = {
  warn: 50,      // ticks of flicker before a beam that comes and goes changes
  gap: 46        // how far apart its arrows are
};
let upsideDown = false;

function fieldPull(f) {
  if (f.name && shared.off[f.name]) return 0;
  if (!f.every) return f.pull;
  const at = (tickCount + f.every[2]) % (f.every[0] + f.every[1]);
  return at < f.every[0] ? f.pull : f.other || 0;
}

// How many ticks until a beam that comes and goes next changes.
function fieldChangesIn(f) {
  const at = (tickCount + f.every[2]) % (f.every[0] + f.every[1]);
  return at < f.every[0] ? f.every[0] - at : f.every[0] + f.every[1] - at;
}

// The pull on a body from the beam its middle is in. 0 is no beam at all.
function fieldAt(b) {
  const x = b.x + b.w / 2;
  const y = b.y + b.h / 2;
  for (let i = 0; i < level.fields.length; i += 1) {
    const box = level.fields[i].box;
    if (x >= box[0] && x < box[2] && y >= box[1] && y < box[3]) {
      const pull = fieldPull(level.fields[i]);
      if (pull) return pull;
    }
  }
  return 0;
}

function turnOver(b) {
  b.y = collision.height - b.y - b.h;
  upsideDown = !upsideDown;
}

// Which way is down for Momo this tick, and how hard.
function feelFields() {
  const m = player;
  const pull = fieldAt(m);
  if ((pull < 0) !== m.lifted) {
    m.lifted = pull < 0;
    if (m.downwardForce < 0) {   // down became up in the middle of a jump: the jump is over
      m.downwardForce = 0;
      m.jumpHeight = 0;
    }
  }
  m.pull = Math.abs(pull);
}

// A ruby, as the game draws the ones that ride the conveyor and the ore lift.
function drawRuby(x, y, size) {
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#5a0620";
  ctx.fillStyle = "#f4283f";
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.25);
  ctx.lineTo(x - size * 0.5, y - size);
  ctx.lineTo(x + size * 0.5, y - size);
  ctx.lineTo(x + size, y - size * 0.25);
  ctx.lineTo(x, y + size);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ff8496";
  ctx.beginPath();
  ctx.moveTo(x - size * 0.72, y - size * 0.3);
  ctx.lineTo(x - size * 0.4, y - size * 0.82);
  ctx.lineTo(x + size * 0.1, y - size * 0.82);
  ctx.lineTo(x - size * 0.1, y - size * 0.3);
  ctx.closePath();
  ctx.fill();
}

function drawFields(view) {
  level.fields.forEach(function (f, n) {
    const box = f.box;
    if (box[2] < view.x || box[0] > view.x + view.w) return;
    const pull = fieldPull(f);
    const x0 = box[0] - view.x, y0 = box[1] - view.y, w = box[2] - box[0], h = box[3] - box[1];
    if (f.carries) drawCarried(f, n, pull, view);
    if (!pull) return;
    const up = pull < 0;
    // About to change, it flickers.
    const soon = f.every ? fieldChangesIn(f) : BEAM.warn;
    const strength = soon < BEAM.warn && Math.floor(soon / 5) % 2 === 0 ? 0.35 : 1;
    ctx.fillStyle = up ? "rgba(150, 120, 255, " + 0.15 * strength + ")" : "rgba(255, 176, 96, " + 0.13 * strength + ")";
    ctx.fillRect(x0, y0, w, h);
    // Arrows drift the way it pulls.
    ctx.strokeStyle = up ? "#d9ccff" : "#ffd9a8";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const drift = (tickCount * Math.abs(pull) * 0.35) % BEAM.gap;
    const across = Math.max(1, Math.round(w / BEAM.gap));
    const point = up ? -5 : 5;
    for (let i = 0; i < across; i += 1) {
      const x = x0 + (i + 0.5) * w / across;
      for (let k = -1; k * BEAM.gap < h; k += 1) {
        const y = up ? y0 + h - k * BEAM.gap - drift - (i % 2) * BEAM.gap / 2 : y0 + k * BEAM.gap + drift + (i % 2) * BEAM.gap / 2;
        if (y < y0 + 6 || y > y0 + h - 6) continue;
        const edge = Math.min(y - y0, y0 + h - y);
        ctx.globalAlpha = 0.55 * strength * clamp(edge / 30, 0, 1);
        ctx.beginPath();
        ctx.moveTo(x - 6, y - point);
        ctx.lineTo(x, y + point);
        ctx.lineTo(x + 6, y - point);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";
  });
}

// What a beam has hold of. "rubies" stream up the ore lift for as long as it runs. "ore" is loose rock in the
// core, which goes up and comes down with everything else there.
function drawCarried(f, n, pull, view) {
  const box = f.box;
  const w = box[2] - box[0], h = box[3] - box[1];
  if (f.carries === "rubies") {
    if (!pull) return;
    for (let k = 0; k < 6; k += 1) {
      const rise = (tickCount * 1.6 + k * h / 6) % h;
      const x = box[0] + w * (0.25 + 0.5 * chance(n * 31 + k)) - view.x;
      drawRuby(x + Math.sin(tickCount / 23 + k) * 3, box[3] - rise - view.y, 8 + 3 * chance(k + 5));
    }
    return;
  }
  const lap = f.every[0] + f.every[1];
  const at = (tickCount + f.every[2]) % lap;
  for (let k = 0; k < 12; k += 1) {
    const x = box[0] + 30 + (w - 60) * chance(n * 17 + k) - view.x;
    const quick = 2.2 + 1.4 * chance(k + 40);
    const top = box[1] + 14, low = box[3] - 12;
    const y = at < f.every[0] ? Math.max(top, low - at * quick) : Math.min(low, top + (at - f.every[0]) * quick);
    const size = 6 + 5 * chance(k + 70);
    if (k % 3 === 0) {
      drawRuby(x, y - view.y, size);
    } else {
      disc(x, y - view.y, size, "#33334a", 1);
      disc(x - 1, y - view.y - 1, size - 1.8, "#b9b4e6", 1);
    }
  }
  ctx.globalAlpha = 1;
}

// The dial on the core: which way it is pulling, and how long until it turns over.
function drawCore(view) {
  const c = level.core;
  const f = level.fields[c.field];
  const x = c.x - view.x, y = c.y - view.y;
  if (x < -200 || x > view.w + 200) return;
  const up = fieldPull(f) < 0;
  const left = fieldChangesIn(f) / (up ? f.every[0] : f.every[1]);
  halo(x, y, c.r * 2.2, up ? "150, 120, 255" : "255, 176, 96", 0.45 + 0.2 * Math.sin(tickCount / 9));
  ctx.globalAlpha = 1;
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(20, 16, 60, 0.75)";
  ctx.beginPath();
  ctx.arc(x, y, c.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = up ? "#c9b4ff" : "#ffc27a";
  ctx.beginPath();
  ctx.arc(x, y, c.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
  ctx.stroke();
  // An arrow in the middle of it.
  const point = up ? -1 : 1;
  ctx.fillStyle = up ? "#e6dcff" : "#ffe2b8";
  ctx.beginPath();
  ctx.moveTo(x, y + point * c.r * 0.55);
  ctx.lineTo(x - c.r * 0.42, y - point * c.r * 0.05);
  ctx.lineTo(x - c.r * 0.16, y - point * c.r * 0.05);
  ctx.lineTo(x - c.r * 0.16, y - point * c.r * 0.5);
  ctx.lineTo(x + c.r * 0.16, y - point * c.r * 0.5);
  ctx.lineTo(x + c.r * 0.16, y - point * c.r * 0.05);
  ctx.lineTo(x + c.r * 0.42, y - point * c.r * 0.05);
  ctx.closePath();
  ctx.fill();
}

// The lever on the ceiling of the vault. Touching it shuts off the beam it names, for good.
function tickLever() {
  const l = level.lever;
  const box = l.box;
  if (shared.off[l.off]) return;
  if (player.x + player.w < box[0] || player.x > box[2] || player.y + player.h < box[1] || player.y > box[3]) return;
  shared.off[l.off] = tickCount;
  for (let i = 0; i < 8; i += 1) {
    addEffect("sparkle", (box[0] + box[2]) / 2, box[3], (i - 3.5) * 0.7, 0.5 + Math.random(), 5 + Math.random() * 4, "#ffe45c");
  }
}

function drawLever(view) {
  const l = level.lever;
  const box = l.box;
  const x = (box[0] + box[2]) / 2 - view.x, y = box[1] - view.y, reach = box[3] - box[1] - 12;
  if (x < -60 || x > view.w + 60) return;
  const off = !!shared.off[l.off];
  // It swings over when it is pulled.
  const swing = off ? clamp((tickCount - shared.off[l.off]) / 8, 0, 1) : 0;
  const angle = (0.5 - swing) * 1.1;
  const knobX = x + Math.sin(angle) * reach, knobY = y + Math.cos(angle) * reach;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#2a2466";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();
  ctx.strokeStyle = "#dedbf7";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.lineCap = "butt";
  disc(knobX, knobY, 10, "#2a2466", 1);
  disc(knobX, knobY, 7.5, off ? "#ff5a6e" : "#5fe6a0", 1);
  disc(knobX - 2, knobY - 2.5, 2.2, "#ffffff", 0.9);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- lights that look for her

// Can a straight line be drawn from one spot to the other without crossing anything solid?
function clearLine(x0, y0, x1, y1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14);
  for (let i = 1; i < steps; i += 1) {
    if (solidAt(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps)) return false;
  }
  return true;
}

// Is the middle of a body in a beam of light? The beam starts at (x, y) and spreads to `wide` on either
// side of (tx, ty). It does not shine through walls.
function inBeam(x, y, tx, ty, wide, b) {
  const px = b.x + b.w / 2 - x, py = b.y + b.h / 2 - y;
  const ax = tx - x, ay = ty - y;
  const length = Math.hypot(ax, ay);
  const along = (px * ax + py * ay) / (length * length);     // 0 at the lamp, 1 at the far end of the beam
  if (along <= 0 || along > 1.05) return false;
  if (Math.abs(px * ay - py * ax) / length > wide * along + b.w * 0.3) return false;
  return clearLine(x, y, x + px, y + py);
}

// The searchlights outside the base. Each swings its beam back and forth along the ground. Whatever moves in
// the light is seen: Momo is safe in it only while she hides. Seen for `lightGrace` ticks, she is caught.
function lightAim(light) {
  const swing = 0.5 - 0.5 * Math.cos((tickCount + light.offset) / light.period * Math.PI * 2);
  const a = light.sweep[0], b = light.sweep[1];
  return [a[0] + (b[0] - a[0]) * swing, a[1] + (b[1] - a[1]) * swing];
}

function tickLights() {
  let lit = false;
  level.lights.forEach(function (light) {
    if (Math.abs(light.x - player.x) > VIEW_W * 1.5) return;
    const aim = lightAim(light);
    if (!player.hidden && inBeam(light.x, light.y, aim[0], aim[1], light.wide, player)) lit = true;
  });
  shared.seen = lit ? shared.seen + 1 : Math.max(0, shared.seen - 2);
  if (shared.seen >= level.lightGrace) finish("spotted");
}

// A mark over somebody's head: "!" or "?".
function shout(text, x, y, size, alpha) {
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.font = "bold " + Math.round(size) + "px Georgia";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = size / 5;
  ctx.strokeStyle = "#33334a";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
  ctx.textAlign = "start";
}

function drawLights(view) {
  const alarm = clamp(shared.seen / level.lightGrace, 0, 1);   // the beams redden as she is seen
  const color = "255, " + Math.round(240 - 150 * alarm) + ", " + Math.round(180 - 110 * alarm);
  level.lights.forEach(function (light) {
    if (light.x < view.x - 900 || light.x > view.x + view.w + 900) return;
    const aim = lightAim(light);
    const x = light.x - view.x, y = light.y - view.y, tx = aim[0] - view.x, ty = aim[1] - view.y;
    const length = Math.hypot(tx - x, ty - y);
    const nx = -(ty - y) / length * light.wide, ny = (tx - x) / length * light.wide;
    const grad = ctx.createLinearGradient(x, y, tx, ty);
    grad.addColorStop(0, "rgba(" + color + ", 0.6)");
    grad.addColorStop(1, "rgba(" + color + ", 0.2)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + nx * 0.07, y + ny * 0.07);
    ctx.lineTo(tx + nx, ty + ny);
    ctx.lineTo(tx - nx, ty - ny);
    ctx.lineTo(x - nx * 0.07, y - ny * 0.07);
    ctx.closePath();
    ctx.fill();
    // The pool of light where it meets the ground.
    ctx.fillStyle = "rgba(" + color + ", 0.4)";
    ctx.beginPath();
    ctx.ellipse(tx, ty + 5, light.wide * 1.08, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    // The lamp, turned to where it is looking.
    const turn = Math.atan2(ty - y, tx - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = "#2a2466";
    ctx.fillRect(-16, -11, 28, 22);
    ctx.fillStyle = "#dedbf7";
    ctx.fillRect(-13, -8, 22, 16);
    ctx.fillStyle = "rgb(" + color + ")";
    ctx.fillRect(9, -9, 5, 18);
    ctx.restore();
  });
  if (shared.seen > 0) shout("!", player.x + player.w / 2 - view.x, player.y - 10 - view.y, 22 + 16 * alarm, 0.5 + alarm);
}

// ---------------------------------------------------------------- Mr. Catcher on patrol

// In Moon Base Mr. Catcher walks a beat with a torch. He sees Momo only when she is in its light, not hiding,
// with no wall between them. Then he is after her, as he is everywhere else, until he has lost sight of her
// for `forget` ticks: she hid, she got away, or she put a wall between them. Then he goes back to his beat.
//
// Where he is on his beat depends only on the clock, so two guards stay in step with each other however
// long they have been off chasing her. In levels.js each is ["patrol", x, y, the two ends of his beat, how far
// round it he starts (0 to 1), and for one who stands guard at one spot, which way he faces].
function beatNow(e) {
  const p = level.patrol;
  const far = e.beat[1] - e.beat[0];
  if (far <= 0) return { x: e.beat[0], facing: e.post };
  const leg = far / p.walk;
  const lap = 2 * (leg + p.pause);
  const at = (tickCount + e.phase * lap) % lap;
  // He stops at each end, and turns round halfway through the stop.
  if (at < leg) return { x: e.beat[0] + at * p.walk, facing: 1 };
  if (at < leg + p.pause) return { x: e.beat[1], facing: at < leg + p.pause / 2 ? 1 : -1 };
  if (at < 2 * leg + p.pause) return { x: e.beat[1] - (at - leg - p.pause) * p.walk, facing: -1 };
  return { x: e.beat[0], facing: at < lap - p.pause / 2 ? -1 : 1 };
}

// How far his torch shines before it meets a wall.
function torchReach(e) {
  const x = e.x + e.w / 2, y = e.y + e.h * 0.4;
  let reach = 0;
  while (reach < level.patrol.sight && !solidAt(x + e.facing * (reach + 10), y)) reach += 10;
  return reach;
}

function torchSees(e) {
  const p = level.patrol;
  const x = e.x + e.w / 2, y = e.y + e.h * 0.4;
  return !player.hidden && inBeam(x, y, x + e.facing * p.sight, y, p.wide, player);
}

function runPatrol(e) {
  const p = level.patrol;
  if (!e.placed) {
    e.x = beatNow(e).x;
    e.placed = true;
  }
  if (e.state === "after") {
    const inSight = !player.hidden && Math.abs(player.x - e.x) < p.keeps && Math.abs(player.y - e.y) < p.keeps * 0.6 &&
      clearLine(e.x + e.w / 2, e.y + e.h * 0.4, player.x + player.w / 2, player.y + player.h / 2);
    e.lost = inSight ? 0 : e.lost + 1;
    if (e.lost <= p.forget) return runCatcher(e, p.chase);
    e.state = "back";
    e.since = tickCount;
    e.plan = null;
    e.stuck = 0;
  }
  // On his beat he keeps to the clock. Off it, he walks back to where the clock says he should be by now.
  const want = beatNow(e);
  const gap = want.x - e.x;
  if (Math.abs(gap) < 3) e.state = "beat";
  const step = e.state === "beat" ? 3 : p.walk * 1.5;
  e.speed = clamp(gap, -step, step);
  e.facing = e.state === "beat" ? want.facing : (gap < 0 ? -1 : 1);
  const from = e.x;
  walk(e);
  if (e.state === "back") {
    // He cannot get back: this is his post from now on.
    e.stuck = e.x === from ? e.stuck + 1 : 0;
    if (e.stuck > 60) {
      e.beat = [e.x, e.x];
      e.post = e.facing;
    }
  }
  if (torchSees(e)) {
    e.state = "after";
    e.since = tickCount;
    e.lost = 0;
  }
  catchMomo(e);
}

function drawPatrol(e, view) {
  const p = level.patrol;
  const x = e.x + e.w / 2 - view.x, y = e.y + e.h * 0.4 - view.y;
  const after = e.state === "after";
  const reach = torchReach(e);
  if (reach > 20) {
    const far = x + e.facing * reach;
    const half = p.wide * reach / p.sight;
    const color = after ? "255, 110, 80" : "255, 236, 150";
    const grad = ctx.createLinearGradient(x, y, far, y);
    grad.addColorStop(0, "rgba(" + color + ", 0.6)");
    grad.addColorStop(1, "rgba(" + color + ", 0.1)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + e.facing * 14, y - 3);
    ctx.lineTo(far, y - half);
    ctx.lineTo(far, y + half);
    ctx.lineTo(x + e.facing * 14, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  const age = tickCount - e.since;
  if (e.since && age < 50) {
    shout(after ? "!" : "?", e.x + e.w / 2 - view.x, e.y - 8 - Math.min(age, 8) - view.y, after ? 34 : 26, 1 - (age - 35) / 15);
  }
}

// ---------------------------------------------------------------- lasers and the conveyor

// Lasers. In levels.js each is [x0, y0, x1, y1, ticks for a whole turn, ticks of it that it is on, how far
// into its turn it starts]. One whose turn is 0 ticks is always on.
const LASER = { warn: 26 };    // ticks of warning, as a thin flickering line, before one comes on

// 1 when it is on, 0 when it is off, and 0.5 while it warns.
function laserNow(spec) {
  if (!spec[4]) return 1;
  const at = (tickCount + spec[6]) % spec[4];
  if (at < spec[5]) return 1;
  return at >= spec[4] - LASER.warn ? 0.5 : 0;
}

function tickLasers() {
  const m = player;
  level.lasers.forEach(function (spec) {
    if (laserNow(spec) < 1) return;
    if (m.x + m.w - 6 > Math.min(spec[0], spec[2]) - 3 && m.x + 6 < Math.max(spec[0], spec[2]) + 3 &&
        m.y + m.h - 4 > Math.min(spec[1], spec[3]) - 3 && m.y + 4 < Math.max(spec[1], spec[3]) + 3) finish("zapped");
  });
}

function drawLasers(view) {
  level.lasers.forEach(function (spec) {
    if (Math.max(spec[0], spec[2]) < view.x - 20 || Math.min(spec[0], spec[2]) > view.x + view.w + 20) return;
    const now = laserNow(spec);
    const x0 = spec[0] - view.x, y0 = spec[1] - view.y, x1 = spec[2] - view.x, y1 = spec[3] - view.y;
    if (level.sections) {
      const mount = Math.max(y0, y1) + (x0 === x1 ? -40 : 28);
      ctx.fillStyle = "#6d504d";
      ctx.fillRect(x0 - 30, mount - 46, 6, 46);
      mineWarning(x0 - 27, mount - 43, "✷");
    }
    ctx.lineCap = "round";
    if (now === 1) {
      const throb = 0.75 + 0.25 * Math.sin(tickCount * 0.8);
      [[9, "rgba(255, 60, 80, " + 0.35 * throb + ")"], [4.5, "rgba(255, 90, 110, 0.9)"], [1.6, "#ffffff"]].forEach(function (layer) {
        ctx.lineWidth = layer[0];
        ctx.strokeStyle = layer[1];
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });
    } else if (now > 0 && tickCount % 6 < 3) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 120, 130, 0.8)";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    // The two ends it shines between: lit when it is on.
    [[x0, y0], [x1, y1]].forEach(function (end) {
      disc(end[0], end[1], 7, "#2a2466", 1);
      disc(end[0], end[1], 4.5, now === 1 ? "#ff5a6e" : now ? "#ffb0a0" : "#6a6490", 1);
    });
    ctx.globalAlpha = 1;
  });
}

// The conveyor: [from, to, the height of its top, how fast it carries what stands on it].
function beltUnder(b) {
  const belt = level.belt;
  if (!belt || upsideDown || b.downwardForce !== 0) return 0;
  const x = b.x + b.w / 2;
  return x >= belt[0] && x <= belt[1] && Math.abs(b.y + b.h - belt[2]) <= level.standOffset + 1 ? belt[3] : 0;
}

function drawBelt(view) {
  const belt = level.belt;
  if (belt[1] < view.x || belt[0] > view.x + view.w) return;
  const far = belt[1] - belt[0];
  const y = belt[2] - view.y;
  // Its ridges, moving.
  ctx.strokeStyle = "#2a2466";
  ctx.lineWidth = 3;
  for (let k = 0; k * 24 < far; k += 1) {
    const x = belt[0] + wrap(k * 24 + tickCount * belt[3], far) - view.x;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x - 5, y + 11);
    ctx.stroke();
  }
  // And the rubies riding it.
  for (let k = 0; k * 150 < far; k += 1) {
    const along = wrap(k * 150 + tickCount * belt[3], far);
    if (along < 16 || along > far - 16) continue;
    drawRuby(belt[0] + along - view.x, y - 9, 9 + 3 * chance(k + 11));
  }
}

// ---------------------------------------------------------------- starting again part of the way through

// Checkpoints store [trigger x, spawn x, spawn y], optionally followed by a route's trigger y range.
// A retry starts at the last checkpoint. Entering the level starts at the beginning.
let savedSpot = null;      // { level, spot }: the last checkpoint she reached, and in which level

function tickGalleryChase() {
  const chase = level.galleryChase;
  if (player.x < chase.gate) return;
  if (!shared.galleryAlarm) {
    const observer = enemies.find(enemy => {
      if (enemy.homeX < chase.gate) return false;
      const dx = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
      const dy = player.y + player.h / 2 - (enemy.y + enemy.h / 2);
      const range = player.hidden ? 105 : Math.sign(dx) === enemy.facing ? 500 : 260;
      return clearGrabwellSight(enemy, dx, dy, range, 190);
    });
    if (!observer) return;
    observer.noticedAt = tickCount;
    observer.facing = player.x < observer.x ? -1 : 1;
    shared.galleryAlarm = { since: tickCount };
  }
  const alarm = shared.galleryAlarm;
  if (!alarm.pursuer && tickCount - alarm.since >= 155 && player.x >= chase.gate + 135) {
    const x = chase.gate + 36;
    let floor = player.y + player.h < chase.high + 100 ? chase.high : chase.low;
    while (floor > 0 && solidAt(x, floor - 1)) floor -= 1;
    while (floor < collision.height && !solidAt(x + 16, floor)) floor += 1;
    if (floor >= collision.height) return;
    const pursuer = makeEnemy(["gateWarden", x, floor - 52, chase.gate + 22,
      x + 1360, "earth", chase.high - 150, chase.low - 45]);
    pursuer.galleryPursuer = true;
    enemies.push(pursuer);
    alarm.pursuer = pursuer;
  }
}

function saveSpot() {
  level.checkpoints.forEach(function (spot) {
    if (player.x < spot[0] || (spot[3] && (player.y < spot[3][0] || player.y > spot[3][1]))) return;
    const changedRoute = spot[3] && savedSpot?.spot[3] && spot !== savedSpot.spot;
    if (!savedSpot || savedSpot.level !== levelId || savedSpot.spot[0] < spot[0] || changedRoute) {
      savedSpot = { level: levelId, spot: spot };
    }
  });
}

function tick() {
  if (!player || endState) return;
  tickCount += 1;
  if (shared.rubyStory) {
    tickRubyStory();
    return;
  }
  if (onRocket()) {
    // In the rocket: nothing else moves until it has gone, and then the level is won.
    if (rocketRise() > level.rocket.h + 240) finish("win");
    tickEffects();
    return;
  }
  player.loud = 0;
  const scripting = anyScripted();
  const riding = onDinoRide();
  if (!scripting) player.scripted = false;
  if (riding) {
    rideDino();
  } else if (!scripting) {
    if (touchesKind(player, EXIT)) return finish("win");
    if (touchesKind(player, BLUE_EXIT)) return finish("blue");
    // Some levels have a second kind of hazard up high, like storm clouds, with its own lose screen.
    const high = level.highLine > 0 && player.y < level.highLine;
    // A storm cloud shocks her as soon as any part of her touches it.
    if (high && level.lightning && touchesKind(player, PIT)) return finish("highPit");
    if (overPit(player)) return finish(high ? "highPit" : "pit");
    if (level.tide && tideLevel() > 0.72 && inTidePool()) return finish("pit");
    if (level.fields) {
      feelFields();
      if (player.lifted) turnOver(player);
    }
    if (level.sunPerches) updateSunBelly();
    controlMomo();
  } else if (sunScripted()) {
    tickSunIntro();
  } else if (beachScripted()) {
    tickBeachIntro();
  } else if (jungleScripted()) {
    tickJungleIntro();
  } else {
    tickTubeIntro();
  }
  tickServiceLifts();
  if (shared.mineCarts) tickMineCarts();
  if (!riding && !shared.sunBelly && shared.sunIntro?.phase !== "hop") {
    // A conveyor carries her along on top of whatever she is doing herself.
    const own = player.speed;
    const carried = beltUnder(player);
    if (player.sorterJump && (player.downwardForce < 0 || !onGround(player))) player.speed += player.sorterJump;
    else player.sorterJump = 0;
    player.speed += carried;
    walk(player);
    if (beachPlanted()) poseBeachIntro();
    if (jungleScripted()) poseJungleIntro();
    if (carried) player.speed = own;
    carryOnLifts(player);
  }
  if (upsideDown) turnOver(player);
  // Hold down while standing still to hide.
  player.hidden = !scripting && !riding && keys.down && !keys.left && !keys.right && player.downwardForce === 0 &&
    Math.abs(player.speed) < 0.5;
  // Her hooves make a noise when she trots, which wakes sleepers. Gliding along with the keys let go does not.
  if (!riding && !scripting && (keys.left || keys.right) && onGround(player)) player.loud = Math.max(player.loud, 1);
  if (level.birds) tickBirds();
  if (level.lightning) crackle();
  if (level.poolErupt) tickPoolErupt();
  if (level.magmaPoolX) tickMagmaPool();
  if (level.rubies) tickRubies();
  if (level.rubblePits) tickMineRubble();
  if (level.mineScanners) tickMineSecurity();
  if (level.galleryMemories && tickRubyDiscovery()) return;
  if (level.galleryChase) tickGalleryChase();
  if (level.icicles) tickIcicles();
  if (level.lights) tickLights();
  if (level.lasers) tickLasers();
  if (level.lever) tickLever();
  if (level.checkpoints) saveSpot();
  if (endState) return;
  animateMomo();
  poseBeachRoll();
  if (level.jungleIntro) tickJungleWatch();
  tickEffects();
  for (let i = 0; i < enemies.length && !endState; i += 1) {
    const guard = enemies[i];
    guard.kind.tick(guard);
    if (level.galleryChase && guard.homeX >= level.galleryChase.gate) {
      guard.x = Math.max(guard.x, level.galleryChase.gate);
    }
    if (level.lifts && !enemies[i].thrusting) carryOnLifts(enemies[i]);
    animate(enemies[i]);
  }
  // Carpets move in the enemy tick; ride them after, then update surface heat.
  if (!riding && !scripting) carryOnCarpets(player);
  if (!riding && !scripting) {
    if (level.sunPerches) tickSunFlight();
    if (!endState) tickHeat();
  }
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function lightSpot(sx, sy, radius, r, g, b, strength) {
  const grad = ctx.createRadialGradient(sx, sy, radius * 0.05, sx, sy, radius);
  grad.addColorStop(0, "rgba(" + r + "," + g + "," + b + "," + strength + ")");
  grad.addColorStop(0.45, "rgba(" + r + "," + g + "," + b + "," + (strength * 0.35) + ")");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
}

// The darkness is painted on a layer of its own, with holes cut in it where light falls, and then laid
// over the picture. Cutting the holes in the game's own canvas would cut the cave out along with the dark.
const darkLayer = document.createElement("canvas");
darkLayer.width = VIEW_W;
darkLayer.height = VIEW_H;
const darkCtx = darkLayer.getContext("2d");

function punchDarkness(sx, sy, radius, strength) {
  const grad = darkCtx.createRadialGradient(sx, sy, radius * 0.1, sx, sy, radius);
  grad.addColorStop(0, "rgba(0,0,0," + strength + ")");
  grad.addColorStop(0.5, "rgba(0,0,0," + (strength * 0.45) + ")");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  darkCtx.fillStyle = grad;
  darkCtx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
}

// How brightly a rock from the pool glows, 0 to 1: nothing while it waits above the screen or is off to
// the side of it, and dimming as it sinks into the floor. `screenX` is where it is across the screen.
function rockGlow(e, screenX) {
  if (!e.erupt || e.erupt === "wait" || screenX < -150 || screenX > VIEW_W + 150) return 0;
  return e.punched ? Math.max(0, 1 - e.punched / ROCK_SINK) : 1;
}

// Darkness of the lava tube, punched by the boulder, falling rocks, and the end pool.
function drawTubeLighting(view, zoom) {
  if (!level.tubeLight) return;
  const pool = magmaPoolX();
  const progress = clamp((player.x - 280) / Math.max(1, pool - 280), 0, 1);
  const scripting = tubeScripted();
  // How much of the boulder's light has arrived: it builds through the opening, then stays.
  const glow = shared.intro.glow;

  let ambient = 0.97 - 0.04 * glow - progress * progress * 0.72;
  if (shared.eruptWarn) ambient = Math.max(0.2, ambient - 0.06);
  if (shared.eruptFlash > 0) ambient = Math.max(0.12, ambient - shared.eruptFlash * 0.02);

  const sx = function (wx) { return (wx - view.x) * zoom; };
  const sy = function (wy) { return (wy - view.y) * zoom; };
  const momoCx = sx(player.x + player.w * 0.5);
  const momoCy = sy(player.y + player.h * 0.45);

  darkCtx.globalCompositeOperation = "source-over";
  darkCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  darkCtx.fillStyle = "rgba(3, 1, 6, " + ambient + ")";
  darkCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  darkCtx.globalCompositeOperation = "destination-out";
  punchDarkness(momoCx, momoCy, 105 * zoom, 0.5 + 0.42 * glow);
  enemies.forEach(function (e) {
    if (e.gone) return;
    const ex = sx(e.x + e.w * 0.5);
    const ey = sy(e.y + e.h * 0.45);
    // The boulder is the lantern: its light reaches about as far as the screen is wide.
    if (e.timerBoulder) punchDarkness(ex, ey, VIEW_W * 1.3, 0.95 * glow * (e.sinking ? 0.55 : 1));
    else if (rockGlow(e, ex) > 0) punchDarkness(ex, ey, 90 * zoom, 0.85 * rockGlow(e, ex));
  });
  ctx.drawImage(darkLayer, 0, 0);

  ctx.globalCompositeOperation = "lighter";
  enemies.forEach(function (e) {
    if (e.gone) return;
    if (e.timerBoulder) {
      const bx = sx(e.x + e.w * 0.5);
      const by = sy(e.y + e.h * 0.45);
      const lit = glow * (e.sinking ? 0.55 : 1);
      lightSpot(bx, by, VIEW_W * 0.7, 255, 160, 55, 0.32 * lit);
      lightSpot(bx, by, (140 + e.w * 0.9) * zoom, 255, 190, 90, 0.3 * lit);
    } else if (rockGlow(e, sx(e.x + e.w * 0.5)) > 0) {
      lightSpot(sx(e.x + e.w * 0.5), sy(e.y + e.h * 0.5), 70 * zoom, 255, 120, 40,
        0.28 * rockGlow(e, sx(e.x + e.w * 0.5)));
    }
  });

  lightSpot(momoCx, momoCy, 115 * zoom, 255, 220, 175, 0.15 * glow);

  const poolY = pitSurfaceAt(pool + 80);
  if (poolY >= 0 && !scripting) {
    const poolStrength = 0.2 + progress * 0.55 + (shared.eruptWarn ? 0.2 : 0) + (shared.eruptFlash || 0) * 0.015;
    lightSpot(sx(pool + 90), sy(poolY + 10), (220 + progress * 280) * zoom, 255, 120, 40, poolStrength);
    lightSpot(sx(pool + 40), sy(poolY - 20), (120 + progress * 160) * zoom, 255, 200, 80, poolStrength * 0.55);
  }

  if (!scripting && ((shared.eruptFlash || 0) > 0 || shared.eruptWarn)) {
    const flash = (shared.eruptFlash || 0) / 22;
    const warn = shared.eruptWarn ? 0.12 : 0;
    lightSpot(VIEW_W + 40, VIEW_H * 0.7, VIEW_W * 0.55, 255, 90, 30, 0.15 * flash + warn);
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintRubyRock(view, left, top, right, bottom, shade, material = "wall") {
  const x = Math.max(view.x, left), y = Math.max(view.y, top);
  const w = Math.min(view.x + view.w, right) - x;
  const h = Math.min(view.y + view.h, bottom) - y;
  if (w <= 0 || h <= 0) return;
  const bedrock = material === "ore" || material === "geode";
  const image = spriteImages[bedrock ? RUBY_STRATA_ART : RUBY_WALL_ART];
  const tileW = bedrock ? 1180 : 1570;
  const tileH = bedrock ? 310 : 515;
  const grade = material === "geode" ? "hue-rotate(-30deg) saturate(75%)" : "saturate(87%)";
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - view.x, y - view.y, w, h);
  ctx.clip();
  ctx.filter = grade;
  for (let row = Math.floor((y - top) / tileH); top + row * tileH < y + h; row++) {
    for (let col = Math.floor(x / tileW); col * tileW < x + w; col++) {
      const invert = (row + col) % 2;
      ctx.save();
      ctx.translate(col * tileW - view.x + (invert ? tileW : 0),
        top + row * tileH - view.y + (row % 2 ? tileH : 0));
      ctx.scale(invert ? -1 : 1, row % 2 ? -1 : 1);
      if (bedrock) {
        ctx.drawImage(image, 0, image.height * 0.16, image.width, image.height * 0.67, 0, 0, tileW, tileH);
      } else {
        ctx.drawImage(image, 0, 0, tileW, tileH);
      }
      ctx.restore();
    }
  }
  ctx.filter = "none";
  ctx.fillStyle = shade;
  ctx.fillRect(x - view.x, y - view.y, w, h);
  ctx.restore();
}

function drawHaulageRock(view, left, top, right, bottom, district) {
  const shades = ["rgba(30, 18, 38, 0.20)", "rgba(48, 25, 74, 0.28)",
    "rgba(14, 22, 48, 0.37)", "rgba(55, 30, 85, 0.39)"];
  paintRubyRock(view, left, top, right, bottom, shades[district], district === 3 ? "geode" : "ore");
  const x = Math.max(left, view.x), r = Math.min(right, view.x + view.w);
  if (r <= x || top < view.y - 3 || top > view.y + view.h) return;
  ctx.save();
  ctx.fillStyle = ["#bd91b4", "#ba8fc8", "#8e88b1", "#c4a3df"][district];
  for (let edge = Math.floor(x / 96) * 96; edge < r; edge += 96) {
    const from = Math.max(x, edge + 3), end = Math.min(r, edge + 79);
    if (end > from) ctx.fillRect(from - view.x, top - view.y, end - from, 2.5);
  }
  ctx.restore();
}

function drawHaulageBanks(view, part) {
  const [gapLeft, gapRight] = part.pit;
  drawHaulageRock(view, part.left, part.floor, gapLeft, collision.height, part.district);
  drawHaulageRock(view, gapRight, part.exitFloor, part.right, collision.height, part.district);
  const left = Math.max(gapLeft, view.x) - view.x;
  const right = Math.min(gapRight, view.x + view.w) - view.x;
  if (right > left) {
    const lip = part.floor + 34 - view.y;
    const shadow = ctx.createLinearGradient(0, lip, 0, lip + (part.exitFloor - part.floor) + 128);
    shadow.addColorStop(0, "transparent");
    shadow.addColorStop(1, "#0d0a1c");
    ctx.fillStyle = shadow;
    ctx.fillRect(left, lip, right - left, view.h - lip);
  }
}

function drawRestrictedPlate() {
  paintMineFacet([[-49, -17], [49, -17], [49, 17], [-49, 17]], "#6e626a", "#342936", 3);
  ctx.fillStyle = "#ba9d87";
  ctx.fillRect(-46, -15, 92, 3);
  disc(-23, 0, 13, "#332937", 1);
  disc(-23, 0, 10, "#e9bb99", 1);
  ctx.strokeStyle = "#b7494e";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-23, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-30, 7); ctx.lineTo(-16, -7); ctx.stroke();
  paintMineFacet([[14, -11], [34, -11], [34, 7], [24, 12], [14, 7]], "#403647", "#ccaa76", 2);
  paintMineFacet([[24, -8], [30, -2], [24, 5], [18, -2]], "#f0c783");
  for (const bolt of [-43, 43]) disc(bolt, 11, 1.7, "#e9c3a0", 1);
}

function drawCarvedMineSign(view, sign) {
  const x = sign.x - view.x, y = sign.y - view.y;
  if (x < -100 || x > view.w + 100 || y < -64 || y > view.h + 38) return;
  const crystal = sign.mark === "beam";
  const ink = sign.color || "#ffdcaa";
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  paintMineFacet([[-45, 9], [-35, 11], [-37, 52], [-47, 52]], "#564050");
  paintMineFacet([[40, 9], [48, 8], [47, 52], [39, 52]], "#564050");
  if (sign.mark === "restricted") {
    drawRestrictedPlate();
    ctx.restore();
    return;
  }
  paintMineFacet([[-67, -10], [-52, -19], [56, -17], [69, -3], [60, 18], [-61, 16]],
    crystal ? "#695086" : "#795442", "#392b3c", 3);
  paintMineFacet([[-66, -9], [-52, -18], [56, -16], [66, -5], [43, -11], [-55, -11]],
    crystal ? "#ac80c0" : "#b7855a");
  for (const bolt of [-55, 54]) disc(bolt, 4, 2.3, "#d8a976", 1);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 11px system-ui, sans-serif";
  if (!sign.mark) {
    ctx.fillText(sign.title, 0, 1);
  } else {
    ctx.fillText(sign.title, 13, 1);
    const sx = -37;
    ctx.strokeStyle = "#3e3146";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sx, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (sign.mark === "rake") {
      ctx.moveTo(sx - 6, 5); ctx.quadraticCurveTo(sx, -13, sx + 6, 5);
      ctx.moveTo(sx - 4, 6); ctx.lineTo(sx + 4, 6);
    } else if (sign.mark === "beam") {
      ctx.moveTo(sx, -8); ctx.lineTo(sx, -2);
      ctx.moveTo(sx - 6, 5); ctx.lineTo(sx + 6, 5);
      ctx.moveTo(sx - 5, 2); ctx.lineTo(sx + 5, 2);
    } else {
      ctx.moveTo(sx, -7); ctx.lineTo(sx, 7);
      ctx.moveTo(sx - 4, 3); ctx.lineTo(sx, 7); ctx.lineTo(sx + 4, 3);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawGeodeCeiling(view, part) {
  const left = Math.max(part.left, view.x), right = Math.min(part.right, view.x + view.w);
  const lip = part.depth - view.y;
  if (right <= left || lip < -35) return;
  const facetWidth = 84;
  const edge = index => lip + 10 + Math.sin(index * 1.52) * 17 + Math.sin(index * 0.67) * 9;
  const start = Math.floor(left / facetWidth), end = Math.ceil(right / facetWidth);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - view.x, 0, right - left, view.h);
  ctx.clip();
  const outline = [[left - view.x, -4], [right - view.x, -4]];
  for (let i = end; i >= start; i--) outline.push([i * facetWidth - view.x, edge(i)]);
  const seam = part.left - view.x;
  const shade = ctx.createLinearGradient(seam, 0, seam + 192, 0);
  shade.addColorStop(0, "rgba(35, 25, 51, 0.10)");
  shade.addColorStop(1, "#332447");
  paintMineFacet(outline, shade);
  for (let i = start; i < end; i++) {
    const x = i * facetWidth - view.x, y = edge(i), next = edge(i + 1);
    const peak = 38 + (i % 5) * 13;
    ctx.globalAlpha = clamp((i * facetWidth - part.left + 28) / 192, 0.12, 1);
    paintMineFacet([[x, y], [x + facetWidth, next], [x + 66, next - peak * 0.58],
      [x + 30, y - peak], [x + 5, y - peak * 0.68]], i % 3 === 1 ? "#5b427a" : "#483461");
    paintMineFacet([[x + 5, y - peak * 0.68], [x + 30, y - peak], [x + 66, next - peak * 0.58],
      [x + 44, y - peak * 0.47]], "#624a83");
    paintMineFacet([[x + 12, y - 5], [x + 34, y - 14], [x + 65, next - 4],
      [x + 43, y - 6]], "#38284f");
    if (i % 2 === 0) {
      paintMineFacet([[x - 18, y - peak - 56], [x + 37, y - peak - 111], [x + 130, y - peak - 83],
        [x + 159, y - peak - 37], [x + 74, y - peak - 23]], "#3d2c55");
      paintMineFacet([[x + 37, y - peak - 111], [x + 130, y - peak - 83], [x + 79, y - peak - 70],
        [x + 2, y - peak - 65]], "#493761");
    }
  }
  ctx.restore();
}

function drawDeepRubyArt(view) {
  const shaft = level.depthShaft;
  for (const part of level.sections) {
    const left = Math.max(part.left, view.x), right = Math.min(part.right, view.x + view.w);
    if (right <= left) continue;
    if (part.pit) {
      drawHaulageBanks(view, part);
      continue;
    }
    const top = Math.max(part.depth, view.y);
    const rockBase = part.depth + 607;
    const bottom = Math.min(rockBase, view.y + view.h);
    if (part.left === shaft.right) drawGeodeCeiling(view, part);
    if (bottom > top) ctx.drawImage(artImage, part.source + left - part.left, top - part.depth,
      right - left, bottom - top, left - view.x, top - view.y, right - left, bottom - top);
    if (part.left === shaft.right) {
      drawHaulageRock(view, part.left, rockBase, part.right, collision.height, 3);
      continue;
    }
    const underfloor = rockBase;
    const pits = level.rubblePits.filter(pit => pit.left >= part.left && pit.right <= part.right);
    let bank = part.left;
    for (const pit of [...pits, { left: part.right, right: part.right }]) {
      drawHaulageRock(view, bank, underfloor, pit.left, collision.height, 0);
      paintRubyRock(view, pit.left, underfloor, pit.right, collision.height, "rgba(11, 8, 25, 0.78)");
      bank = pit.right;
    }
  }

  if (view.x < 24) paintRubyRock(view, 0, 0, 24, collision.height, "rgba(26, 15, 39, 0.39)", "ore");
  // Masonry keys the old haulage ledges into the exposed rock at each drop.
  for (const part of level.sections.slice(2, -2)) {
    const x = part.left - view.x;
    const y = part.depth + 280 - view.y;
    if (x < -12 || x > view.w + 80 || y < -380 || y > view.h + 22) continue;
    for (let course = 0; course < 6; course++) {
      const width = 39 + course * 5;
      const top = y + course * 56;
      ctx.fillStyle = "#33273d";
      ctx.fillRect(x - width, top, width, 55);
      ctx.fillStyle = "#594052";
      ctx.fillRect(x - width + 5, top + 3, width - 9, 46);
      ctx.fillStyle = "#8c6274";
      ctx.fillRect(x - width + 5, top + 3, width - 12, 3);
      ctx.fillStyle = "#433246";
      ctx.fillRect(x - 12, top + 6, 7, 44);
    }
  }
  for (const [left, top, right, bottom] of level.ledges) {
    if (right < view.x || left > view.x + view.w || bottom < view.y || top > view.y + view.h) continue;
    const x = left - view.x, y = top - view.y;
    paintRubyRock(view, left, top, right, bottom, "rgba(34, 16, 38, 0.28)", "ore");
    ctx.fillStyle = "#a87a8e";
    ctx.fillRect(x, y, right - left, 4);
    ctx.fillStyle = "#684459";
    for (let rung = 8; rung < right - left; rung += 17) ctx.fillRect(x + rung, y + 4, 3, 15);
  }
  const x = shaft.left - view.x, y = shaft.top - view.y;
  if (x > -180 && x < view.w) {
    const tunnel = ctx.createLinearGradient(x, 0, x + 100, 0);
    tunnel.addColorStop(0, "rgba(13, 8, 23, 0.57)");
    tunnel.addColorStop(0.5, "rgba(41, 25, 60, 0.05)");
    tunnel.addColorStop(1, "rgba(13, 8, 23, 0.62)");
    ctx.fillStyle = tunnel;
    ctx.fillRect(x, y - 300, 100, shaft.bottom - shaft.top + 360);
    const jamb = ctx.createLinearGradient(x + 100, 0, x + 194, 0);
    jamb.addColorStop(0, "rgba(22, 13, 38, 0.46)");
    jamb.addColorStop(1, "transparent");
    ctx.fillStyle = jamb;
    ctx.fillRect(x + 100, y - 300, 94, shaft.bottom - shaft.top + 218);
    for (let brace = y - 100; brace < shaft.bottom - view.y; brace += 122) {
      ctx.fillStyle = "#372735";
      ctx.fillRect(x + 2, brace, 96, 8);
      ctx.fillStyle = "#825852";
      ctx.fillRect(x + 2, brace, 96, 2);
    }
    for (const side of [5, 90]) {
      ctx.fillStyle = "#91604d";
      ctx.fillRect(x + side, y - 180, 5, shaft.bottom - shaft.top + 180);
    }
    ctx.fillStyle = "#996850";
    ctx.fillRect(x - 5, y - 106, 110, 14);
  }
  for (const sign of level.signs) drawCarvedMineSign(view, sign);
}

function drawGalleryAlarm(view) {
  const chase = level.galleryChase;
  if (!chase) return;
  const alarm = shared.galleryAlarm;
  for (const [worldX, floor] of [[chase.gate + 154, chase.low], [chase.gate + 351, chase.high + 30]]) {
    const x = worldX - view.x, y = floor - view.y - 81;
    if (x < -70 || x > view.w + 70) continue;
    ctx.save();
    ctx.fillStyle = "#594651";
    ctx.fillRect(x - 4, y + 12, 8, 69);
    paintMineFacet([[x - 14, y + 12], [x - 12, y - 3], [x + 12, y - 3],
      [x + 14, y + 12]], alarm ? "#ec6b58" : "#757264", "#392938", 3);
    if (alarm) {
      const pulse = 0.35 + 0.3 * Math.sin((tickCount - alarm.since) * 0.13);
      halo(x, y + 2, 66, "255, 93, 68", pulse);
    }
    ctx.restore();
  }
}

function drawBottomWorksLight(view) {
  const bottom = level.sections?.find(part => part.district === 2);
  if (!bottom || player.x < bottom.left || player.x >= level.depthShaft.right) return;
  const cartDepth = clamp((player.x - bottom.left) / 820, 0, 0.87);
  const emergence = clamp((player.y - (level.depthShaft.bottom - 280)) / 230, 0, 1);
  const strength = cartDepth * (1 - emergence);
  const x = player.x + player.w / 2 - view.x;
  const y = player.y - view.y + 12;
  const direction = player.facing;
  const beam = ctx.createRadialGradient(x, y, 36, x + direction * 136, y + 24, 334);
  beam.addColorStop(0, "rgba(7, 5, 20, 0)");
  beam.addColorStop(0.48, "rgba(7, 5, 20, " + strength * 0.16 + ")");
  beam.addColorStop(1, "rgba(7, 5, 20, " + strength + ")");
  ctx.save();
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, view.w, view.h);
  if (strength > 0.05) halo(x + direction * 10, y - 7, 36, "255, 204, 143", strength * 0.50);
  ctx.restore();
}

function drawSunGnat(e, x, y) {
  ctx.save();
  ctx.translate(x + e.w / 2, y + e.h / 2);
  ctx.scale(e.facing, 1);
  ctx.lineJoin = "round";
  const beat = Math.sin(tickCount * 1.45 + e.homeX);
  const locked = e.lock / 28;
  halo(-8, 2, 27 + locked * 12, "255, 112, 48", 0.24 + locked * 0.28);
  ctx.globalAlpha = 1;
  for (const side of [-1, 1]) {
    const tip = side * (16 + beat * 7);
    ctx.beginPath();
    ctx.moveTo(1, side * 2);
    ctx.bezierCurveTo(-2, tip, -16, tip * 1.38, -21, tip * 0.81);
    ctx.quadraticCurveTo(-20, side * 6, -6, side * 3);
    ctx.fillStyle = side < 0 ? "#ffe2a4" : "#ed886a";
    ctx.fill();
    ctx.strokeStyle = "#91475b";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5, side * 4);
    ctx.quadraticCurveTo(-9, tip * 0.8, -17, tip * 0.92);
    ctx.strokeStyle = "#fff0ba";
    ctx.stroke();
  }
  ctx.fillStyle = "#623048";
  ctx.beginPath(); ctx.ellipse(-6, 2, 12, 8, -0.22, 0, Math.PI * 2); ctx.fill();
  disc(-7, 1, 7.3, "#c35150", 1);
  disc(4, 1, 8, "#a84250", 1);
  disc(11, -2, 6.7, "#ea8a62", 1);
  disc(12, -2, 3.9, "#442d44", 1);
  disc(13, -3.1, 1.4, "#fff0c2", 1);
  ctx.beginPath();
  ctx.moveTo(11, -7);
  ctx.quadraticCurveTo(12, -13, 17, -12);
  ctx.strokeStyle = "#69364a";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  disc(17, -12, 1.5, "#ffd08b", 1);
  disc(-10, 2, 2.2, "#fda05f", 1);
  for (let i = 0; i < 5; i++) {
    const age = (tickCount + i * 7) % 25;
    const spark = Math.max(0, 1 - age / 25);
    glint(-15 - age, Math.sin(i * 2.2 + tickCount * 0.16) * (4 + age * 0.6),
      2 + spark * 2.9, i % 2 ? "#fff1a6" : "#ff8d55", spark);
  }
  ctx.restore();
}

function drawSunMigrant(e, view) {
  const x = e.x + e.w / 2 - view.x;
  const y = e.y + e.h / 2 - view.y;
  if (x < -95 || x > view.w + 95 || y < -65 || y > view.h + 65) return;
  const sweep = Math.sin(tickCount * 0.061 + e.homeX) * 12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(e.facing * e.w / 106, e.h / 56);
  ctx.globalAlpha *= e.y < 170 ? 0.74 : 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [rootX, rootY, tail] of [[-40, -24 + sweep, false], [-43, 23 - sweep, false], [-60, 6 + sweep / 2, true]]) {
    const flicker = Math.sin(tickCount * 0.21 + rootX);
    const stretch = (tail ? 41 : 31) + flicker * 8;
    const flame = ctx.createLinearGradient(rootX, 0, rootX - stretch, 0);
    flame.addColorStop(0, "#fff5a8");
    flame.addColorStop(0.33, "#ff9e45");
    flame.addColorStop(0.72, "#ef503aba");
    flame.addColorStop(1, "#e1514400");
    ctx.beginPath();
    ctx.moveTo(rootX + 10, rootY - 7);
    ctx.bezierCurveTo(rootX - 1, rootY - 14, rootX - stretch * 0.63, rootY + 5, rootX - stretch, rootY - 9 + flicker * 10);
    ctx.quadraticCurveTo(rootX - stretch * 0.55, rootY + 15, rootX + 9, rootY + 6);
    ctx.fillStyle = flame;
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const age = (tickCount + i * 13 + Math.abs(rootX)) % 39 / 39;
      disc(rootX - age * (stretch + 17), rootY - age * 13 + Math.sin(i + age * 7) * 5,
        2.8 - age * 1.65, i === 1 ? "#ff7f45" : "#fff0aa", 1 - age);
    }
  }
  ctx.strokeStyle = "#753c55";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-17, 5);
  ctx.bezierCurveTo(-42, 15, -51, -3 + sweep / 2, -69, 5 + sweep / 2);
  ctx.stroke();

  // Broad scalloped fins fold around a warm, freckled body.
  ctx.beginPath();
  ctx.moveTo(36, -3);
  ctx.bezierCurveTo(18, -15, -6, -14, -41, -29 + sweep);
  ctx.bezierCurveTo(-37, -9 + sweep, -32, 0, -22, 5);
  ctx.bezierCurveTo(-31, 12, -36, 17, -45, 28 - sweep);
  ctx.bezierCurveTo(-24, 25 - sweep, -7, 20, 7, 10);
  ctx.quadraticCurveTo(24, 15, 36, -3);
  ctx.fillStyle = "#d57865";
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(25, -4);
  ctx.quadraticCurveTo(-3, -6, -32, -21 + sweep);
  ctx.quadraticCurveTo(-19, -5, 4, 2);
  ctx.quadraticCurveTo(-10, 17, -35, 22 - sweep);
  ctx.quadraticCurveTo(-2, 18, 25, -4);
  ctx.fillStyle = "#fac28d";
  ctx.fill();
  disc(24, 1, 2.9, "#603444", 1);
  disc(25, 0, 1, "#fff1c3", 1);
  for (const [spotX, spotY, size] of [[13,-4,1.6], [7,-3,1.2], [0,-2,1.15], [-6,-3,0.9]]) {
    disc(spotX, spotY, size, "#ffe5aa", 1);
  }
  ctx.restore();
}

function sunFlightCreature(e, view) {
  const x = e.x - view.x, y = e.y - view.y;
  if (x < -e.w - 60 || x > view.w + 60 || y < -100 || y > view.h + 100) return;
  if (e.kind === ENEMIES.sunGnat) {
    drawSunGnat(e, x, y);
    return;
  }
  const edge = "#39304d", face = "#100e1b", light = "#a8f7ec";
  const wing = Math.sin(tickCount * 0.049 + e.homeX * 0.007);
  const blink = (tickCount + Math.floor(e.homeX)) % 165 > 154;
  ctx.save();
  ctx.translate(x + e.w / 2, y);
  ctx.scale(e.facing, 1);
  ctx.lineJoin = "round";
  const angle = tickCount * 0.025 + e.homeX * 0.015;
  const shimmer = ctx.createLinearGradient(-135, 9 + 8 * Math.sin(angle), 108, 60 + 18 * Math.cos(angle));
  const hues = [322, 38, 68, 161, 203, 261, 324];
  hues.forEach((hue, i) => {
    shimmer.addColorStop(i / (hues.length - 1),
      `hsla(${hue}, 88%, 64%, ${0.36 + 0.45 * (0.5 + 0.5 * Math.sin(angle + i * 0.95))})`);
  });
  const undershine = ctx.createLinearGradient(0, 39, 0, 75);
  undershine.addColorStop(0, "#274660");
  undershine.addColorStop(1, "#151324");
  // Long blanket-like fins hang below the bright landing ridge.
  paintMineFacet([[-68, 26], [-99, 36], [-135, 33 + wing * 9], [-121, 48 + wing * 7],
    [-78, 51], [-33, 36]], face, edge, 3);
  paintMineFacet([[-78, 27], [-61, 11], [-41, 2], [26, 1], [68, 7], [93, 17],
    [107, 27], [96, 42], [61, 48], [-9, 47], [-60, 40]], face, edge, 4);
  paintMineFacet([[-57, 12], [-38, 4], [25, 2], [66, 8], [83, 17],
    [39, 14], [-19, 17]], shimmer);
  paintMineFacet([[-65, 26], [-21, 21], [13, 29], [65, 26], [89, 19],
    [69, 33], [11, 35], [-20, 28], [-54, 33]], shimmer);
  paintMineFacet([[-58, 35], [-19, 38], [27, 31], [78, 34],
    [59, 52 + wing * 13], [29, 62 + wing * 14], [-14, 58 + wing * 11], [-44, 45]], undershine, edge, 3);
  paintMineFacet([[-40, 41], [-13, 49], [29, 53 + wing * 10], [63, 42], [49, 49 + wing * 9],
    [28, 58 + wing * 13], [-16, 54 + wing * 10]], shimmer);
  for (const fin of [-10, 15, 39]) disc(fin, 25, 2.7, light, 1);
  for (const [x, y] of [[-53, 26], [-45, 30], [-38, 25], [-28, 31], [4, 28], [27, 24]]) {
    disc(x, y, (x % 3 === 0 ? 1.9 : 1.2), light, 0.75);
  }
  if (blink) {
    ctx.strokeStyle = light;
    ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.moveTo(71, 24); ctx.quadraticCurveTo(77, 19, 83, 23); ctx.stroke();
  } else {
    disc(77, 23, 7.5, "#304c63", 1);
    disc(78.5, 21, 3.3, "#fff3d0", 1);
  }
  const breath = (tickCount + Math.round(e.homeX * 0.4)) % 182;
  if (breath < 46) {
    for (let vent = 0; vent < 3; vent++) {
      const age = breath - vent * 6;
      if (age < 0) continue;
      glint(-20 + vent * 5 - age * 0.47, -5 - age * 0.8,
        2.5 + vent, light, 0.67 * (1 - age / 46));
    }
  }
  ctx.strokeStyle = "#68819a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(81, 34); ctx.quadraticCurveTo(90, 40, 98, 33); ctx.stroke();
  ctx.restore();
}

function drawSolarSurfaceLife(view) {
  const base = SUN_PLASMA_BASE - view.y;
  if (base > view.h + 70 || base < -140) return;
  ctx.save();
  for (let i = Math.floor(view.x / 97) - 1; i * 97 < view.x + view.w + 45; i++) {
    const world = i * 97;
    if (world < 40 || world > 9190) continue;
    const x = world - view.x;
    const whiteHot = level.sunHeatFields.some(([left, right]) => world > left && world < right);
    if (whiteHot) continue;
    const sway = Math.sin(tickCount * 0.045 + i * 2.17);
    const height = 15 + (i * 13 % 53) + sway * 9;
    const y = base - height;
    const warm = ["#fff0b2", "#f7b26f", "#c97167"];
    paintMineFacet([[x - 9, base + 3], [x - 11 + sway * 6, y + 17], [x + sway * 12, y],
      [x + 10 + sway * 11, y + 14], [x + 13, base + 3]], warm[2]);
    paintMineFacet([[x - 5, base], [x - 7 + sway * 6, y + 19], [x + sway * 12, y],
      [x + 5, base]], warm[1]);
    if (i % 3 === 1) {
      const pulse = 0.30 + 0.38 * (0.5 + 0.5 * Math.sin(tickCount * 0.085 + i));
      glint(x + sway * 12, y + 2, 3.4 + pulse * 4, warm[0], pulse);
    }
  }
  ctx.restore();
}

function drawSunFlightland(view) {
  for (const [left, right] of level.sunHeatFields) {
    const a = Math.max(left - view.x - 32, 0), b = Math.min(right - view.x + 32, view.w);
    if (b <= a) continue;
    const ground = SUN_PLASMA_BASE - view.y;
    const warmEdge = ctx.createLinearGradient(left - view.x - 32, 0, right - view.x + 32, 0);
    warmEdge.addColorStop(0, "transparent");
    warmEdge.addColorStop(0.08, "#638adbd9");
    warmEdge.addColorStop(0.52, "#665bbfc4");
    warmEdge.addColorStop(0.92, "#638adbd9");
    warmEdge.addColorStop(1, "transparent");
    ctx.fillStyle = warmEdge;
    ctx.fillRect(a, ground, b - a, view.h - ground);
    ctx.save();
    ctx.beginPath();
    ctx.rect(a, ground - 96, b - a, view.h - ground + 96);
    ctx.clip();
    for (let i = Math.floor((view.x + a) / 126) - 1; i * 126 - view.x < b; i++) {
      const x = i * 126 - view.x + Math.sin(i * 23.7) * 26;
      if (x + view.x < left - 18 || x + view.x > right + 18) continue;
      const drift = tickCount * 0.045 + i * 2.4;
      const rise = 32 + Math.sin(drift) * 13;
      const span = 43 + Math.cos(i * 2.1) * 18;
      const y = ground + 51 + Math.sin(i * 1.7) * 37;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(i * 43.2) * 0.5);
      ctx.scale(0.8 + Math.sin(i * 2.7) * 0.21, 0.8 + Math.cos(i * 3.2) * 0.33);
      ctx.translate(-x, -y);
      ctx.beginPath();
      ctx.moveTo(x - span, y + 22);
      ctx.bezierCurveTo(x - 14, y + 33, x + 54, y + 19, x + 46, y - 7);
      ctx.bezierCurveTo(x + 38, y - rise, x - 1, y - 12, x + 12, y + 1);
      ctx.bezierCurveTo(x - 11, y - 9, x + 6, y - rise - 13, x + 36, y - rise);
      ctx.bezierCurveTo(x + 105, y - 4, x + 36, y + 61, x - span, y + 22);
      const convection = ctx.createLinearGradient(0, y - rise, 0, y + 38);
      convection.addColorStop(0, "#49478dbb");
      convection.addColorStop(1, "#49478d00");
      ctx.fillStyle = convection;
      ctx.fill();
      ctx.strokeStyle = "#9fbaff35";
      ctx.lineWidth = 2 + Math.sin(drift);
      ctx.stroke();
      ctx.restore();
    }
    for (let i = Math.floor((view.x + a) / 56) - 1; i * 56 - view.x < b; i++) {
      const x = i * 56 - view.x;
      if (x + view.x < left - 5 || x + view.x > right + 5) continue;
      const phase = i * 1.8 + tickCount * 0.095;
      const flicker = 30 + (Math.sin(phase) + 1) * 26 + (i % 4 === 0 ? 20 : 0);
      const lean = Math.sin(phase * 0.8) * 24;
      const plasma = ctx.createLinearGradient(0, ground - flicker, 0, ground + 14);
      plasma.addColorStop(0, "#a2c6ff39");
      plasma.addColorStop(0.43, "#769feada");
      plasma.addColorStop(0.73, "#f9ffff");
      plasma.addColorStop(1, "#729cdf00");
      ctx.beginPath();
      ctx.moveTo(x - 34, ground + 12);
      ctx.bezierCurveTo(x - 26, ground - 15, x + 7, ground - 9, x - 7, ground - flicker * 0.7);
      ctx.quadraticCurveTo(x - 14, ground - flicker * 0.93, x + lean, ground - flicker);
      ctx.bezierCurveTo(x + lean - 12, ground - flicker * 0.6, x + 42, ground - 35, x + 28, ground + 12);
      ctx.closePath();
      ctx.fillStyle = plasma;
      ctx.fill();
      const age = (tickCount + i * 17) % 51 / 51;
      disc(x + lean * age, ground - 13 - age * (flicker + 12), 2.4 - age * 1.5, "#d5f8ff", 1 - age);
    }
    ctx.restore();
  }
  drawSolarSurfaceLife(view);
  for (const [left, right, top] of level.sunPerches) {
    const a = left - view.x, b = right - view.x, y = top - view.y;
    if (b < -30 || a > view.w + 30) continue;
    paintMineFacet([[a - 2, y + 4], [a + 26, y - 2], [b - 27, y - 3], [b + 1, y + 4],
      [b - 33, y + 21], [a + 58, y + 29], [a + 14, y + 16]], "#ad8d8d", "#61384f", 3);
    paintMineFacet([[a + 4, y + 3], [a + 26, y - 2], [b - 27, y - 3], [b - 6, y + 4],
      [b - 41, y + 9], [a + 36, y + 8]], "#ffe1b2");
    paintMineFacet([[a + 20, y + 15], [b - 27, y + 10], [b - 38, y + 22], [a + 57, y + 29]], "#7e6482");
    for (const x of [a + 25, b - 26]) crystalGlint(x, y + 4, left / 75 + x / 200, 5, "#fff9d2");
  }
}

function drawSunTornado(view) {
  const { x, height } = level.sunTornado;
  const center = x - view.x;
  if (center < -150 || center > view.w + 150) return;
  const base = SUN_PLASMA_BASE - view.y;
  const time = tickCount * 0.065;
  const axis = (rise) => center + 56 * rise * rise + Math.sin(rise * 5 - time * 0.5) * 23 * rise;
  const radius = (rise) => 15 + 98 * rise ** 1.4;
  ctx.save();
  halo(center, base, 92, "38, 143, 255", 0.7);
  const flame = ctx.createLinearGradient(0, base, 0, base - height);
  flame.addColorStop(0, "#e5ffff");
  flame.addColorStop(0.22, "#68eaff");
  flame.addColorStop(0.59, "#008cdd");
  flame.addColorStop(0.9, "#2379cbad");
  flame.addColorStop(1, "#66c7ff00");
  ctx.lineCap = "round";
  for (let strand = 0; strand < 5; strand++) {
    ctx.beginPath();
    for (let step = 0; step <= 84; step++) {
      const rise = step / 84;
      const spin = rise * Math.PI * 9 - time + strand * Math.PI * 0.4;
      const sx = axis(rise) + radius(rise) * Math.cos(spin);
      const sy = base - rise * height + Math.sin(spin) * 12 * rise;
      if (step === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = "#008bf042";
    ctx.lineWidth = 24;
    ctx.stroke();
    ctx.strokeStyle = flame;
    ctx.lineWidth = 6 + strand * 1.6;
    ctx.stroke();
  }
  for (let i = 0; i < 42; i++) {
    const rise = ((tickCount * (0.8 + i % 5 * 0.13) + i * 23) % 140) / 140;
    const spin = time * 1.7 + i * 2.4;
    const sx = axis(rise) + Math.cos(spin) * (radius(rise) + i % 11);
    const sy = base - rise * (height + 16) + Math.sin(spin) * 18;
    const lick = 11 + i % 6 * 4;
    const lean = Math.sin(spin) * lick * 0.6;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy + 7);
    ctx.bezierCurveTo(sx - 11, sy - 2, sx + lean, sy - 4, sx + lean, sy - lick);
    ctx.quadraticCurveTo(sx + lean + 13, sy - 5, sx + 5, sy + 4);
    ctx.fillStyle = i % 3 ? "#38bfffab" : "#d8ffffda";
    ctx.fill();
  }
  ctx.restore();
}

function drawSunFlightHazards(view) {
  for (const [x, period, offset, width, height] of level.sunFlares) {
    const center = x - view.x;
    const flare = sunFlareState(period, offset, height);
    if (!flare.alpha || center + width < -30 || center - width > view.w + 30) continue;
    ctx.save();
    ctx.globalAlpha *= flare.alpha;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let point = 0; point <= 80; point++) {
      const dx = -width + point * width / 40;
      const y = solarArcHeight(dx, width, flare) - view.y;
      if (!point) ctx.moveTo(center + dx, y);
      else ctx.lineTo(center + dx, y);
    }
    if (flare.live || flare.phase >= SUN_FLARE_LIFTOFF) {
      const core = flare.live ? "#fffae6" : "#ffdeb1";
      for (const [line, color] of [[34, "#e64e7855"], [20, "#fb764bcd"], [10, "#ffc773"], [3, core]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = line;
        ctx.stroke();
      }
      ctx.setLineDash([14, 23, 4, 18]);
      ctx.lineDashOffset = -flare.phase * 3;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#fff7cdbf";
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const age = (flare.phase * 0.043 + i * 0.177) % 1;
        const dx = Math.sin(i * 4.81) * width * 0.9;
        const y = solarArcHeight(dx, width, flare) - view.y;
        disc(center + dx + age * Math.sin(i) * 18, y - age * 49, 3.5 - age * 2,
          i % 2 ? "#fff4b3" : "#ff995e", 1 - age);
      }
    } else {
      ctx.setLineDash([9, 10]);
      ctx.lineDashOffset = -flare.phase;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffca87";
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSunBellyMomo(view) {
  const y = player.y - view.y + player.h * 0.49;
  ctx.save();
  ctx.translate(0, y * 2);
  ctx.scale(1, -1);
  drawMomo(view);
  ctx.restore();
}

function drawSunShadeCue(view) {
  const age = tickCount - (shared.sunShadeCoach || -999);
  if (age > 125 || age < 10 || sunWingCover()) return;
  const x = player.x + player.w / 2 - view.x, y = player.y - view.y - 36;
  ctx.save();
  ctx.globalAlpha = clamp(Math.min((age - 10) / 12, (125 - age) / 20), 0, 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 13px system-ui, sans-serif";
  const label = "↓ Hold to hang beneath • Release to cool";
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = "#492a43";
  ctx.fillRect(x - w / 2, y - 11, w, 22);
  ctx.fillStyle = "#fff0c9";
  ctx.fillText(label, x, y);
  ctx.restore();
}

function drawSunGreeting(view) {
  if (!shared.sunGreeting) return;
  const age = tickCount - shared.sunGreeting;
  if (age > 145) return;
  const x = 2545 - view.x, y = 366 - view.y;
  const glow = clamp(Math.min(age / 22, (145 - age) / 36), 0, 1);
  ctx.save();
  halo(x, y + 22, 116, "255, 199, 116", glow * 0.42);
  ctx.globalAlpha = glow * 0.44;
  visionZebra(x - 16, y - 7, 0.49, false, 1);
  for (let i = 0; i < 5; i++) glint(x - 36 + i * 19, y - 14 - Math.sin(i) * 24, 4, "#fff3c8", glow * 0.62);
  ctx.restore();
}

function draw() {
  if (!artImage || !player) return;
  // The part of the level on screen. Levels that show more than 675 of their height are drawn smaller to fit.
  const serviceLift = level.galleryMemories && level.lifts.find(lift => lift.summon);
  let shaftDepth = 0;
  let zoom = VIEW_H / level.viewHeight;
  if (serviceLift && player.x + player.w / 2 >= serviceLift.x &&
      player.x + player.w / 2 < serviceLift.x + serviceLift.w) {
    const progress = clamp((player.y + player.h - serviceLift.high) / (serviceLift.low - serviceLift.high), 0, 1);
    const focus = Math.sin(Math.PI * progress) ** 2;
    zoom *= 1 + 0.65 * focus;
    shaftDepth = focus;
  }
  const scene = shared.rubyStory;
  const age = scene ? tickCount - scene.start : 0;
  const arrival = Boolean(scene);
  const duration = scene ? RUBY_STORY.duration : 1;
  const ease = scene ? Math.sin(Math.PI * age / duration) ** 2 : 0;
  if (arrival) zoom *= 1 - 0.18 * ease;
  const view = { w: VIEW_W / zoom, h: VIEW_H / zoom };
  const bounds = level.sections ? collision : artImage;
  view.x = clamp(player.x + player.w / 2 - view.w * 0.35 + (arrival ? 230 * ease : 0), 0, Math.max(0, bounds.width - view.w));
  view.y = clamp(player.y - level.lookUp + (arrival ? 98 * ease : 0), 0, Math.max(0, bounds.height - view.h));
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (level.rubyPortals) {
    drawRubyParallax(view, zoom);
    if (player.x < level.depthShaft.right) {
      const depth = clamp((player.y - 540) / 1800, 0, 1);
      ctx.fillStyle = "rgba(28, 16, 48, " + depth * 0.39 + ")";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
  ctx.save();
  ctx.scale(zoom, zoom);
  if (level.sections) {
    drawDeepRubyArt(view);
    drawGalleryAlarm(view);
  }
  else ctx.drawImage(artImage, view.x, view.y, view.w, view.h, 0, 0, view.w, view.h);
  if (level.sunPerches) drawSunFlightland(view);
  if (level.rubyPortals) {
    drawRelicBaseFacets(view);
    drawGeodeShimmer(view);
    drawRubyPortals(view);
  }
  drawScenery(view, false);
  drawBeachHorizon(view);
  drawUmbrellaShade(view);
  if (level.magmaPoolX) drawMagmaPool(view);
  if (level.dinoRide) drawLongNeck(view);
  if (level.rocket) drawRocket(view);
  if (level.lifts) drawLifts(view);
  if (level.rubies) drawRubies(view);
  if (shared.mineCarts) {
    drawMineCarts(view);
    drawMineInspections(view);
  }
  if (level.rubblePits) drawMineRubble(view);
  if (level.mineScanners) {
    for (const scanner of level.mineScanners) drawMineScanner(view, scanner);
    for (const sorter of level.oreSorters) drawOreSorter(view, sorter);
  }
  if (level.icicles) drawIcicles(view);
  if (level.core) drawCore(view);
  if (level.belt) drawBelt(view);
  if (level.fields) drawFields(view);
  if (level.lever) drawLever(view);
  if (level.lasers) drawLasers(view);
  if (level.sunPerches) {
    if (level.sunTornado) drawSunTornado(view);
    drawSunFlightHazards(view);
    drawSunGreeting(view);
  }
  enemies.forEach(function (enemy) {
    if (enemy.gone) return;
    if (enemy.kind === ENEMIES.sunMigrant) {
      drawSunMigrant(enemy, view);
      return;
    }
    if (enemy.kind === ENEMIES.sunFerry || enemy.kind === ENEMIES.sunGnat) {
      sunFlightCreature(enemy, view);
      return;
    }
    // The boulder fades as it melts into the pool, and a fallen rock as it sinks into the floor.
    if (enemy.sinking) ctx.globalAlpha = Math.max(0.12, 1 - (enemy.melt || 0) / 95);
    else if (enemy.punched) ctx.globalAlpha = Math.max(0, 1 - enemy.punched / ROCK_SINK);
    if (enemy.kind.drawBehind) enemy.kind.drawBehind(enemy, view);
    drawBody(enemy, view);
    ctx.globalAlpha = 1;
    if (enemy.kind.draw) enemy.kind.draw(enemy, view);
  });
  drawBolts(view);
  drawBirds(view);
  drawEffects(view);
  if (level.tide) drawTide(view);
  if (level.kelp) drawKelp(view);
  if (shaftDepth > 0) {
    const shade = ctx.createRadialGradient(player.x + player.w / 2 - view.x, player.y - view.y,
      34, player.x + player.w / 2 - view.x, player.y - view.y, view.w * 0.66);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(1, "rgba(12, 6, 24, " + shaftDepth * 0.85 + ")");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (level.galleryMemories) drawGalleryEcho(view);
  const shuttle = level.mineScanners ? riddenShuttle() : null;
  const oreCover = shuttle && coveredByOre(shuttle);
  if (level.sunPerches && sunWingCover()) drawSunBellyMomo(view);
  else drawMomo(oreCover ? { ...view, y: view.y - 18 } : view);
  if (oreCover) drawOreCover(view, shuttle);
  if (level.sunPerches) drawSunShadeCue(view);
  const startled = age - RUBY_STORY.walk;
  if (arrival && startled > 0 && startled < RUBY_STORY.surprise) {
    const x = player.x + player.w / 2 - view.x;
    const y = player.y - view.y - 23;
    ctx.save();
    for (const side of [-1, 1]) {
      glint(x + side * 19, y - 3, 7, "#fff2cc", Math.sin(Math.PI * startled / RUBY_STORY.surprise));
    }
    ctx.restore();
  }
  if (level.lights) drawLights(view);
  drawScenery(view, true);
  ctx.restore();
  if (level.galleryMemories) drawRubyDiscovery();
  drawTubeLighting(view, zoom);
  if (level.tubeLight || (shared.sunIntro && shared.sunIntro.bangUntil)) {
    ctx.save();
    ctx.scale(zoom, zoom);
    drawIntroBang(view);
    ctx.restore();
  }
  drawLabel(level.name);
  drawHeat();
  drawSunHint();
  drawBeachSky();
  drawBeachHint();
  drawJungleHint();
}

function drawLabel(text) {
  ctx.font = "22px Georgia";
  ctx.fillStyle = "rgba(20, 10, 6, 0.55)";
  ctx.fillRect(16, 16, ctx.measureText(text).width + 24, 36);
  ctx.fillStyle = "#fff6e4";
  ctx.fillText(text, 28, 41);
}

function startLoop() {
  const id = ++loopId;
  let lastTime = 0;
  let accumulator = 0;
  running = true;
  requestAnimationFrame(function step(time) {
    if (id !== loopId || !running) return;
    if (!lastTime) lastTime = time;
    accumulator += Math.min(50, time - lastTime);
    lastTime = time;
    while (accumulator >= STEP) {
      tick();
      accumulator -= STEP;
    }
    draw();
    requestAnimationFrame(step);
  });
}

// `retry` is for starting again after a fall: it keeps the checkpoint she had reached.
async function startLevel(id, retry) {
  const myLoad = ++loadId;
  levelId = id;
  level = Object.assign({}, LEVEL_DEFAULTS, LEVELS[id]);
  if (id === "ruby") level = deepRubyMine(level);
  level.player = Object.assign({}, PLAYER_DEFAULTS, LEVELS[id].player);
  playMusic(level.music);
  endState = null;
  running = false;
  hideScreens();
  ctx.fillStyle = "#140e0a";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawLabel(level.name + " is loading...");
  let loaded;
  try {
    loaded = await Promise.all([loadImage(level.art), loadImage(level.collision),
      loadImage("art/sprites/momo_" + level.player.outfit + ".png"),
      level.dinoRide ? loadImage(level.dinoRide.sheet) : null,
      level.rocket ? loadImage(level.rocket.sheet) : null,
      level.rubies ? preloadRubyArt() : null]);
  } catch (error) {
    if (myLoad !== loadId) return;
    showTitle();
    showBanner("The level art did not load", error.message, "Back", function () {
      bannerEl.classList.add("hidden");
    });
    return;
  }
  if (myLoad !== loadId) return;
  if (id === "ruby" && !retry) rubyStorySeen = {};
  artImage = loaded[0];
  collision = readCollision(loaded[1]);
  if (level.sections) {
    collision.atlasWidth = collision.width;
    collision.atlasHeight = collision.height;
    collision.width = level.sections.at(-1).right;
    collision.height += level.sections.at(-1).depth;
  }
  momoSheet = loaded[2];
  longNeckSheet = loaded[3];
  rocketSheet = loaded[4];
  shared = { off: {}, seen: 0 };   // beams the lever has shut off, and how long a searchlight has had her
  upsideDown = false;
  prepareRubies();
  prepareMineCarts();
  effects = [];
  bolts = [];
  flock = null;
  flockWait = 240;
  if (level.birds) spriteFrames([BIRDS.sheet]);  // start loading the birds' pictures
  prepareScenery();
  player = makeMomo(level.player);
  if (!retry || !savedSpot || savedSpot.level !== id) {
    savedSpot = null;
  } else {
    player.x = savedSpot.spot[1];
    player.y = savedSpot.spot[2];
  }
  enemies = level.enemies.map(makeEnemy);
  tickCount = 0;
  if (level.tubeLight) prepareLavaRunPlayer();
  if (level.sunIntro && !(retry && savedSpot?.level === id)) beginSunIntro();
  if (level.beachIntro) beginBeachIntro();
  if (level.jungleIntro) beginJungleIntro(!!retry);
  startLoop();
}

// ---------------------------------------------------------------- input

const keyMap = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  KeyS: "down",
  KeyW: "up",
  Space: "up"
};

window.addEventListener("keydown", function (event) {
  if (event.code === "KeyM" && !event.repeat && musicButton.offsetParent) setMusicOff(!music.muted);  // not on the soundtrack page, where the button is put away
  // Review keys: ] skips to the next level and [ goes back one.
  if (level && (event.code === "BracketRight" || event.code === "BracketLeft")) {
    const step = event.code === "BracketRight" ? 1 : -1;
    const at = LEVEL_ORDER.indexOf(levelId);
    cameFrom = levelId;
    startLevel(LEVEL_ORDER[(at + step + LEVEL_ORDER.length) % LEVEL_ORDER.length]);
    return;
  }
  const name = keyMap[event.code];
  if (!name) return;
  keys[name] = true;
  if (level) event.preventDefault();
});

window.addEventListener("keyup", function (event) {
  const name = keyMap[event.code];
  if (!name) return;
  keys[name] = false;
});

playButton.addEventListener("click", function () {
  if (location.protocol === "file:") {
    showBanner(
      "Open it from the local server",
      "The collision maps need http://127.0.0.1 so the browser will read them.",
      "OK",
      function () { bannerEl.classList.add("hidden"); }
    );
    return;
  }
  startLevel(FIRST_LEVEL);
});

// Browsers hold all sound back until the first click, tap, or key press.
// Start the title theme on whichever comes first, anywhere on the page.
// The two face tiles are left out so the theme does not blip before they act.
function wakeTitleMusic(event) {
  if (titleEl.classList.contains("hidden") || !music.paused) return;
  if (event.target.closest && event.target.closest(".face-tile")) return;
  playMusic(TITLE_MUSIC);
}

window.addEventListener("pointerdown", wakeTitleMusic, true);
window.addEventListener("keydown", wakeTitleMusic, true);
