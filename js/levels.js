// Level data for Momo's Adventure. Numbers, enemy spots, wording, and the
// order of the levels come from the original level pages.
// Paths starting with "art/" or "maps/" are remastered files in this folder.
// Everything else is the original game's file next door.

function frames(prefix, count, first) {
  const list = [];
  for (let i = 0; i < count; i += 1) list.push(prefix + "." + ((first || 1) + i) + ".png");
  return list;
}

function pair(prefix, count) {
  return { right: frames(prefix + "r", count), left: frames(prefix + "l", count) };
}

function same(prefix, count) {
  const list = frames(prefix, count);
  return { right: list, left: list };
}

// Enemy pictures. Momo has her own sprite sheets: see "Momo" in game.js.
const SPRITES = {
  catcher: pair("art/sprites/mrcatcher", 2),
  rookie: pair("art/sprites/rookie_", 8),
  caveWarden: pair("art/sprites/cave_warden_", 5),
  gateWarden: pair("art/sprites/earth_warden_", 5),
  solarWarden: pair("art/sprites/solar_warden_", 5),
  sentry: pair("art/sprites/sentry_", 2),
  sleeper: same("art/sprites/mrcatcher_asleep", 1),
  lavaBall: same("art/sprites/lava_ball", 2),
  magmaChunk: same("art/sprites/magma_chunk", 2),
  fireball: same("art/sprites/fireball", 2),
  magmaGlob: same("art/sprites/magma_glob", 2),
  stingray: { right: frames("graphics/stingray_r", 4), left: frames("graphics/stingray_l", 4) },
  shark: { right: frames("art/sprites/shark_r", 2), left: frames("art/sprites/shark_l", 2) },
  crab: same("art/sprites/crab_r", 2),
  seagull: pair("art/sprites/seagull_", 2),
  urchin: same("art/sprites/urchin", 2),
  // Sun creatures: remastered copies of the family sunrays, plus tinted variants.
  // Right-facing frames are numbered 5-8 (same as the originals).
  sunray: { right: frames("art/sprites/sunray_r", 4, 5), left: frames("art/sprites/sunray_l", 4) },
  suncarpet: { right: frames("art/sprites/suncarpet_r", 4, 5), left: frames("art/sprites/suncarpet_l", 4) },
  sunribbon: { right: frames("art/sprites/sunribbon_r", 4, 5), left: frames("art/sprites/sunribbon_l", 4) },
  sunsail: { right: frames("art/sprites/sunsail_r", 4, 5), left: frames("art/sprites/sunsail_l", 4) },
  sunspark: { right: frames("art/sprites/sunspark_r", 4, 5), left: frames("art/sprites/sunspark_l", 4) },
  parrot: same("art/sprites/parrot", 2),
  bat: same("art/sprites/bat", 2),
  tiger: { right: frames("art/sprites/tiger_r", 2), left: frames("art/sprites/tiger_l", 2) },
  bigTiger: same("art/sprites/big_tiger_r", 3),
  // The villagers of Zebraville, from tools/make_villagers.py: six pictures of a run each way.
  villagerBow: pair("art/sprites/villagers/bow_", 6),
  villagerBlower: pair("art/sprites/villagers/blower_", 6),
  villagerBeanie: pair("art/sprites/villagers/beanie_", 6),
  villagerCap: pair("art/sprites/villagers/cap_", 6),
  villagerLeaf: pair("art/sprites/villagers/leaf_", 6),
  villagerGranny: pair("art/sprites/villagers/granny_", 6),
  villagerShades: pair("art/sprites/villagers/shades_", 6),
  villagerUncle: pair("art/sprites/villagers/uncle_", 6),
  villagerMohawk: pair("art/sprites/villagers/mohawk_", 6),
  villagerBowtie: pair("art/sprites/villagers/bowtie_", 6),
  villagerBalloon: pair("art/sprites/villagers/balloon_", 6),
  villagerPartyhat: pair("art/sprites/villagers/partyhat_", 6),
  villagerPiggyback: pair("art/sprites/villagers/piggyback_", 6),
  // Momo's mum on the balcony, and the railing she stands behind.
  // 48 pictures of waiting for Leaf Day, then 12 of the reunion when she spots Momo.
  mum: same("art/sprites/mum/mum", 60),
  balconyRail: same("art/sprites/home_rail", 1)
};

// End of level screens.
const MODALS = {
  win: { bar: "black", title: "Way to go Momo!", face: "art/faces/momo_face_grin.png", action: "Click Me to Keep Going" },
  homecoming: { bar: "black", title: "Welcome Home, Momo!", face: "art/faces/momo_face_grin.png", action: "Click Me — Leaf Day Awaits" },
  captured: { bar: "yellow", title: "You Are Captured!", face: "art/faces/momo_face_cry.png", action: "Click Me and Run Fast" },
  capturedFirst: { bar: "yellow", title: "You Are Captured!", face: "art/faces/momo_face_cry.png", action: "Click Me to Try Again" },
  toasted: { bar: "red", title: "Ouch! Toasted Zebra", face: "art/faces/momo_face_toasty.png", action: "Click Me and Stay Cool" },
  chilly: { bar: "ice", title: "Brrr! Chilly Momo", face: "art/faces/momo_face_chilly.png", action: "Click Me and Stay Warm" },
  bumped: { bar: "purple", title: "Oops! You bumped into someone", face: "art/faces/momo_face_cry.png", action: "Click Me and Avoid the Crowd" },
  shocked: { bar: "storm", title: "Zap! Shocked Momo", face: "art/faces/momo_face_shocked.png", action: "Click Me and Dodge the Storm" },
  fell: { bar: "purple", title: "Whoops! Momo Fell Out of the Sky", face: "art/faces/momo_face_cry.png", action: "Click Me and Keep Flapping" },
  dizzy: { bar: "purple", title: "Whoa! Dizzy Momo", face: "art/faces/momo_face_dizzy.png", action: "Click Me and Dodge the Swirls" },
  stung: { bar: "red", title: "Ouch! Stung Momo", face: "art/faces/momo_face_stung.png", action: "Click Me and Swim Clear" },
  netted: { bar: "yellow", title: "Oh No! Caught in a Net", face: "art/faces/momo_face_netted.png", action: "Click Me and Swim Deeper" },
  soggy: { bar: "sea", title: "Splash! Soggy Momo", face: "art/faces/momo_face_soggy.png", action: "Click Me and Dry Off" },
  pecked: { bar: "yellow", title: "Squawk! Pecked by a Gull", face: "art/faces/momo_face_cry.png", action: "Click Me and Duck the Gulls" },
  pinched: { bar: "yellow", title: "Ow! Pinched by a Crab", face: "art/faces/momo_face_cry.png", action: "Click Me and Hop Past the Crabs" },
  spotted: { bar: "yellow", title: "Spotted! The Light Found You", face: "art/faces/momo_face_cry.png", action: "Click Me and Freeze in the Light" },
  zapped: { bar: "storm", title: "Zap! Shocked Momo", face: "art/faces/momo_face_shocked.png", action: "Click Me and Mind the Lasers" }
};

// What every level starts from. A level only lists what is different.
const LEVEL_DEFAULTS = {
  gravity: 5,
  standOffset: 5,          // how far below her feet the ground still counts as "standing"
  air: "second",           // frame enemies show in the air: "second" or "animate"
  idle: "first",           // frame enemies show standing still: "first" or "animate"
  dust: "#e9d6bd",         // colour of the puffs Momo's hooves kick up, or null for none
  water: false,            // under water: she paddles and blows bubbles
  sparkles: false,         // her wings shed sparkles when she flaps
  highLine: 0,             // pits above this height are a second kind of hazard, with their own lose screen: `highPit`
  lightning: false,        // those high pits are storm clouds: they crackle, and any touch counts
  birds: false,            // friendly flocks fly by and share their tailwind
  alive: [],               // the scenery that moves, from the recipes in scenery.js: a name, or [name, changes]
  jumpSound: "sound/trotting.m4a",
  swimSoundChance: 0,
  lookUp: 250,             // how far above Momo the view starts on tall levels
  viewHeight: 675,         // how much of the level's height is on screen; more than 675 shrinks the picture to fit
  catcher: { speed: 1, hop: 700, jumpGain: 1.5, jumpLimit: 2 },
  caught: MODALS.captured,
  pit: MODALS.toasted,
  enemies: []
};

// Momo. speed, jump, jumpGain and jumpLimit work like the original:
// she rises by `jump` each tick until jumpGain has added up to jumpLimit x her height.
// outfit picks her sprite sheet, art/sprites/momo_<outfit>.png.
const PLAYER_DEFAULTS = { w: 40, h: 40, speed: 4, jump: -8, jumpGain: 0.5, jumpLimit: 3, swim: false, outfit: "plain" };

function spots(kind, list) {
  return list.map(function (spot) { return [kind, spot[0], spot[1]]; });
}

const LEVELS = {
  meadow: {
    name: "Level 1",
    art: "art/level1.png",
    collision: "block_map2_1080_675.png",
    music: "sound/Momosadventuresoundtrack - 5_1_21, 4.13 PM.mp3",
    standOffset: 10,
    dust: "#f4f1c9",
    alive: ["pollen", ["beacon", { spots: [[685, 74, 150]] }], ["shimmer", { per: 4 }]],
    player: { x: 48, y: 80, speed: 7, jumpGain: 1, jumpLimit: 6 },
    enemies: [["rookie", 700, 100, 695, 780]],
    caught: MODALS.capturedFirst,
    pit: null,
    next: "volcano"
  },
  volcano: {
    name: "Volcano",
    // The ?4 and ?2 make browsers fetch these again after the art and the map were redone.
    art: "art/level2.png?4",
    collision: "maps/volcano_block.png?2",
    music: "sound/volcanolvl_music.mp3",
    // The crater spits and smokes, the lava pits roil, and pterosaurs cross the sky, far off and near.
    alive: ["pollen", ["magma", { wide: [80, 400] }], ["spout", { from: 150, wide: [40, 70] }],
      ["smoke", { from: 150, wide: [40, 70], colors: ["#d9d4e6", "#f4f2f8"], alpha: 0.6, rise: 240, lean: 50 }],
      ["beacon", { spots: [[3083, 70, 150]] }],
      // The far ones pass behind the trunks of the grove and of the last tree, which the collision map leaves out.
      ["pterosaurs", { far: "#8a80dc", count: 3, lap: 2300, high: [70, 220], size: [0.32, 0.5], speed: [0.5, 0.9],
        alpha: 0.9, behind: [[3690, 4150], [4710, 4800]] }], "pterosaurs"],
    player: { x: 40, y: 100 },
    // Rookie patrols keep to their own stretches of ground; the last is before the long-neck.
    enemies: [
      ["rookie", 700, 100, 630, 745], ["rookie", 200, 400, 140, 265],
      ["rookie", 2000, 100, 1930, 2010], ["rookie", 3700, 98, 3690, 3775],
      ["rookie", 4000, 98, 3925, 4030], ["rookie", 4600, 100, 4570, 4650]
    ],
    // The way out is the long-neck at the end, with its head in the last tree: see rideDino and drawLongNeck
    // in game.js. Its shape and its pictures come from tools/build_volcano_dino.py, and these numbers go with it.
    dinoRide: {
      back: { x0: 4815, x1: 5280, y0: 240, y1: 400 },   // where her hooves are when she stands on it, head to tail tip
      speed: 8,                                // how fast she slides along it
      fling: { x: 6.5, y: -12, slow: 0.45 },   // how fast its tail sends her off, across and up, and how the rise dies away
      sheet: "art/sprites/long_neck.png",      // its pictures, side by side: one for each angle its tail swings to
      bends: [-4, -3, -2, -1, 0, 1, 2, 3, 4, 9, 16, 23, 30],   // that angle in each picture, in degrees up from where it rests
      frame: { x: 4765, y: 190, w: 570, h: 320 },              // where a picture goes in the level, and its size
      eye: { x: 4853, y: 287 },                // the middle of its eye, which the game draws
      mouth: { x: 4809, y: 302 }               // where the leaves it is chewing meet its lips
    },
    next: "ice"
  },
  ice: {
    name: "Ice World",
    art: "art/ice.png?4",
    collision: "maps/ice_block.png?3",     // from tools/build_ice_world.py, which sets out the shape of the level
    music: "sound/Ice world.m4a",
    standOffset: 14,                       // keeps her hooves on the ice as she speeds down a slope
    alive: ["snow", ["snow", { count: 12, size: [2.6, 4.4], front: true }],
      ["glints", { colors: ["#ffffff", "#dff0ff"] }], ["glints", { on: "ice", per: 2.2, colors: ["#ffffff"] }], "icewater",
      // The moon she is going to, over the rocket. And the warm glow of the grotto under the ski jump.
      ["beacon", { spots: [[11240, 110, 230]], color: "#fff4c0" }],
      ["beacon", { spots: [[7080, 600, 120]], color: "#ff8a3c", every: 130 }],
      ["steam", { spots: [[7080, 606]], puffs: 5, rise: 120, size: [10, 30], spread: 20 }]],
    dust: "#ffffff",
    player: { x: 60, y: 100, outfit: "winter", jump: -10 },
    // How she moves here: see slideMomo in game.js. Each is a change of speed per tick.
    slide: {
      snow: 0.6,       // on snow she has grip: she is at full speed, or stopped, almost at once
      grip: 0.07,      // on bare ice she gets going this slowly
      coast: 0.018,    // ... and loses speed this slowly when she lets go of the keys
      brake: 0.16,     // ... or this fast when she holds down, or pushes back against her slide
      pull: 0.26,      // how hard a slope of bare ice pulls her down it
      air: 0.2,        // how much she can steer in the air
      max: 10          // the fastest she can slide
    },
    // Mr. Catchers asleep above the glacier. Each hears her within `hears` of him: trotting makes 1 noise a
    // tick, a jump or a landing wakes him at once, and gliding with the keys let go makes none. Noise he has
    // heard drains away at half that while it is quiet, and he wakes when it reaches `wakeAt`.
    sleeper: { speed: 3.4, grip: 0.08, hears: 440, wakeAt: 30, hop: 700, jumpGain: 1.5, jumpLimit: 2 },
    // The icicles in the tunnel: where they hang from, the floor they smash on, and for each one its x, how
    // many ticks a whole turn takes, and how far into its turn it starts. See icicleNow in game.js.
    icicles: {
      top: 420, floor: 600, length: 54, wide: 26,
      rows: [[4354, 120, 0], [4390, 120, 8], [4426, 120, 16],
        [4684, 104, 40], [4720, 104, 48], [4756, 104, 56],
        [5124, 92, 16], [5160, 92, 8], [5196, 92, 0],
        // the last lot fall one after another, from left to right, at about the speed she trots
        [5574, 110, 45], [5610, 110, 36], [5646, 110, 27], [5694, 110, 18], [5730, 110, 9], [5766, 110, 0]]
    },
    // The way out: she climbs in at `door`, and it takes her to the Moon. See drawRocket in game.js.
    rocket: {
      sheet: "art/sprites/rocket.png", x: 11150, y: 120, w: 180, h: 380,
      door: { x0: 11220, x1: 11260, y0: 420, y1: 500 },
      hatch: { x: 11240, y: 467 },
      window: { x: 90, y: 150, r: 21 },                 // on the rocket's picture: where she looks out
      nozzle: 8                                         // how far above the ground its flame starts
    },
    enemies: [
      ["rookie", 2860, 540, 2790, 2930], ["rookie", 8600, 440, 8530, 8670],
      ["rookie", 9200, 489, 9130, 9270], ["rookie", 10800, 459, 10730, 10870]
    ].concat(spots("sleeper", [[4850, 90], [5330, 145], [5740, 200]])),
    pit: MODALS.chilly,
    next: "moon",
    blueNext: "lavaCave"
  },
  moon: {
    name: "Moon Base",
    art: "art/moon.png?6",
    collision: "maps/moon_block.png?2",      // from tools/build_moon_base.py, which sets out the shape of the level
    music: "sound/moonlevel_music.mp3",
    // Stars over the short lunar approach, the spout and the crack, Earthlight, and the glow of the ore lift.
    alive: [["stars", { box: [0, 0, 2200, 430] }], ["spout", { wide: [39, 100] }],
      ["magma", { wide: [101, 400], swell: null, crest: null, pops: null }],
      ["beacon", { spots: [[470, 60, 100], [1480, 80, 110]], color: "#e8e0ff", every: 170 }],
      ["beacon", { spots: [[8210, 560, 130]], color: "#ff5a78", alpha: 0.25, every: 140 }]],
    gravity: 2,
    dust: "#dfe2ee",
    player: { x: 110, y: 540, outfit: "space", jump: -2 },
    // Mr. Catcher on his beat: see runPatrol in game.js.
    patrol: { walk: 1.3, pause: 50, sight: 260, wide: 70, keeps: 560, forget: 150, chase: { speed: 3.3, hop: 400 },
      jumpGain: 1, jumpLimit: 3 },
    lights: [
      { x: 1280, y: 150, sweep: [[1120, 592], [1440, 592]], wide: 75, period: 400, offset: 0 },
      { x: 1580, y: 150, sweep: [[1440, 592], [1760, 592]], wide: 75, period: 400, offset: 200 }
    ],
    lightGrace: 30,
    fields: [
      { box: [3100, 150, 3260, 600], pull: -4 },
      { box: [3260, 150, 3520, 240], pull: -4 },
      { box: [3775, 330, 3855, 600], pull: -4 },
      { box: [3855, 330, 4105, 410], pull: -4 },
      { box: [4275, 330, 4355, 600], pull: -4 },
      { box: [4355, 330, 4960, 410], pull: -4 },
      { box: [6190, 150, 7190, 600], pull: -4, every: [180, 180, 180], other: 4, carries: "ore" },
      { box: [7290, 150, 7410, 600], pull: -4 },
      { box: [7430, 150, 7545, 600], pull: 4 },
      { box: [7565, 150, 7685, 600], pull: -4 },
      { box: [7705, 150, 7820, 600], pull: 4 },
      { box: [7840, 150, 7940, 600], pull: -4 },
      { box: [7960, 150, 8030, 600], pull: 4 },
      { box: [8030, 150, 8150, 600], pull: -4 },
      { box: [8150, 150, 8270, 675], pull: -4, name: "lift", carries: "rubies" }
    ],
    core: { x: 6530, y: 250, r: 46, field: 6 },
    lever: { box: [8060, 150, 8100, 215], off: "lift" },
    lasers: [
      [5300, 470, 5300, 600, 220, 120, 0], [5500, 470, 5500, 600, 220, 120, 73], [5700, 470, 5700, 600, 220, 120, 146], [6500, 160, 6640, 160, 0, 0, 0], [6770, 590, 6890, 590, 0, 0, 0], [7550, 150, 7550, 280, 200, 110, 0], [7800, 150, 7800, 280, 200, 110, 100]
    ],
    belt: [5150, 5850, 600, -2],
    checkpoints: [[2350, 2350, 255], [2800, 2800, 555], [3670, 3580, 555], [5000, 4990, 555], [6000, 6000, 555], [7210, 7205, 555]],
    enemies: [
      // Warden spots end with kit, then the top and bottom of the flight patrol.
      ["gateWarden", 1060, 540, 985, 1190, "earth", 497, 549],
      ["patrol", 2060, 540, 2060, 2060, 0, -1],
      ["patrol", 2130, 540, 2130, 2130, 0, -1],
      ["patrol", 2260, 550, 2260, 2440, 0],
      ["patrol", 3880, 550, 3880, 4140, 0],
      ["gateWarden", 4540, 491, 4290, 4800, "earth", 383, 535],
      ["gateWarden", 5960, 488, 5860, 6050, "earth", 335, 535],
      ["gateWarden", 7520, 285, 7370, 7660, "earth", 174, 525],
      ["gateWarden", 7920, 385, 7750, 8090, "earth", 174, 525]
    ],
    spotted: MODALS.spotted,
    zapped: MODALS.zapped,
    netted: { ...MODALS.netted, action: "Try Again" },
    next: "ruby"
  },
  ruby: {
    name: "Ruby Mine",
    art: "art/ruby.png?22",
    collision: "maps/ruby_block.png?13",
    music: "sound/rubycave_music.mp3",
    alive: [["glints", { per: 3, every: [120, 360] }], ["glints", { per: 5, box: [0, 0, 12500, 500] }], "dust",
      ["beacon", { spots: [[11040, 70, 180]], color: "#ffe27a" }],
      ["beacon", { spots: [[9560, 340, 140]], color: "#ffd0e0", alpha: 0.22, every: 160 }],
      ["beacon", { spots: [[11360, 470, 200]], color: "#6aff90", alpha: 0.28 }]],
    dust: "#f7c3dc",
    player: { x: 60, y: 380, outfit: "miner", jump: -10 },
    rubies: [
      { box: [280, 360, 358, 394], hold: 38 },
      { box: [420, 300, 498, 334], hold: 38 },
      { box: [580, 240, 658, 274], hold: 38 },
      { box: [760, 300, 838, 334], hold: 38 },
      { box: [940, 220, 1018, 254], hold: 38 },
      { box: [1120, 280, 1198, 314], hold: 38 },
      { box: [1300, 200, 1378, 234], hold: 38 },
      { box: [1480, 260, 1558, 294], hold: 38 },
      { box: [1700, 210, 1778, 244], hold: 38 },
      { box: [1920, 170, 1998, 204], hold: 38 },
      { box: [2140, 230, 2218, 264], hold: 38 },
      { box: [2320, 280, 2398, 314], hold: 38 },
      { box: [9800, 322, 9878, 356], hold: 18 }
    ],
    rubyGone: 200,
    mineTracks: [
      { left: 2370, right: 2825, start: 2720, speed: -2.65 },
      { left: 2970, right: 3440, start: 3060, speed: 2.8 },
      { left: 3575, right: 4250, start: 3575, speed: 3.15, shuttle: true },
      { left: 4480, right: 5435, start: 4480, speed: 4.2, shuttle: true }
    ],
    parkedCarts: [1260, 2075, 5720],
    mineScanners: [3940, 5160],
    oreSorter: 4890,
    rubblePits: [
      { left: 1060, right: 1168, period: 235, offset: 45 },
      { left: 1880, right: 1996, period: 224, offset: 135 },
      { left: 3710, right: 4210, chuteX: 3755, period: 208, offset: 88 },
      { left: 4590, right: 5390, chuteX: 5300, period: 252, offset: 110 }
    ],
    relicDiscovery: [7960, 8125, 480],
    rubyPortals: [
      { x: 11040, y: 102, rx: 45, ry: 43, color: "255, 222, 136", turn: 1 },
      { x: 11360, y: 469, rx: 58, ry: 53, color: "153, 255, 222", turn: -1 }
    ],
    lifts: [
      { x: 5980, w: 110, low: 560, high: 270, period: 400, hold: 65 },
      { x: 8340, w: 110, low: 560, high: 270, period: 460, hold: 75 },
      { x: 6296, w: 88, low: 775, high: 270, period: 460, hold: 90, summon: true, speed: 1.12 }
    ],
    lasers: [
      [10380, 200, 10380, 320, 190, 70, 40],
      [10840, 148, 11060, 148, 210, 80, 0]
    ],
    zapped: MODALS.zapped,
    checkpoints: [[2348, 2305, 559], [3610, 3520, 560], [4230, 4212, 560], [4450, 4420, 560], [5440, 5415, 560], [5800, 5720, 230], [6900, 6780, 230], [9540, 9480, 316],
      [11000, 10900, 518, [390, 558]], [10820, 10720, 136, [0, 220]]],
    enemies: [
      // The first floor, first lift landing, then the established gallery encounter.
      ["caveWarden", 480, 539, 245], ["caveWarden", 5860, 210, 90], ["caveWarden", 7830, 217],
      ["rookie", 255, 550, 225, 315], ["rookie", 840, 550, 780, 910],
      ["rookie", 1400, 540, 1320, 1470], ["rookie", 2020, 540, 2000, 2030],
      ["rookie", 5690, 217, 5670, 5730], ["rookie", 5910, 217, 5875, 5918],
      ["rookie", 7600, 230, 7520, 7680], ["rookie", 8100, 230, 8030, 8180],
      // The second lift opens onto two routes, with a foreman on each.
      ["caveWarden", 8790, 539, 165], ["caveWarden", 8970, 239, 140],
      ["rookie", 8620, 540, 8540, 8670], ["rookie", 9080, 540, 9015, 9130],
      ["rookie", 8805, 210, 8740, 8820], ["rookie", 9200, 242, 9130, 9215],
      // The elite guards intercept at the stair approaches to the two gates.
      ["gateWarden", 10570, 155, 10280, 10650, "solar", 65, 169],
      ["gateWarden", 10550, 474, 10360, 10760, "earth", 430, 507]
    ],
    netted: { ...MODALS.netted, action: "Try Again" },
    sorted: { ...MODALS.spotted, title: "Jump over the ore rake at the amber arrow!", action: "Try Again" },
    scanned: { ...MODALS.spotted, title: "Hold ↓ in the ore cart to fool the scanner!", action: "Try Again" },
    next: "beach",
    blueNext: "sun"
  },
  sun: {
    name: "Sun",
    art: "art/sun.png?2",
    collision: "sun_block_map_675_9817.png",
    music: "sound/sunlevel_music.mp3",
    // Crust burns; cool in the air, on high beams, or riding a sun carpet.
    heat: { max: 200, burn: 1, coolAir: 1.3, coolHigh: 2.8, coolRide: 3.5, crust: 500, lose: "caught" },
    sunIntro: true,
    alive: [["sunFlames", { line: [50, 9200, 524] }], "sparks", "fireballs",
      ["beacon", { spots: [[9400, 260, 220]], color: "#7ec8ff", alpha: 0.35, every: 140 }],
      ["beacon", { spots: [[9600, 240, 300]], color: "#ffffff", alpha: 0.2 }]],
    air: "animate",
    idle: "animate",
    dust: "#fff0a3",
    player: { x: 180, y: 80, outfit: "shades", jump: -10 },
    // Early stretch is carpets to learn riding; sparks and embers show up later.
    enemies: [].concat(
      spots("sunCarpet", [[520, 300], [980, 280], [1500, 320], [2100, 260], [2800, 300], [3600, 250],
        [4500, 310], [5400, 270], [6300, 300], [7200, 280]]),
      spots("sunRibbon", [[1800, 220], [3200, 200], [5000, 230], [6800, 210]]),
      spots("sunSail", [[2600, 340], [4200, 360], [6000, 330]]),
      spots("sunSpark", [[3100, 160], [4500, 180], [6200, 170], [7800, 190]]),
      spots("sunEmber", [[3400, 400], [5200, 390], [7000, 370]]),
      [["sunGuard", 9000, 270], ["sunGuard2", 9000, 270], ["sunGuard3", 9000, 270]]
    ),
    caught: MODALS.toasted,
    next: "cloud",
    blueNext: "cloud"
  },
  cloud: {
    name: "Cloud",
    art: "art/cloud.png",
    collision: "cloud_block_map_675_9817.png",
    music: "sound/cloudmusic.mp3",
    gravity: 2,
    air: "animate",
    jumpSound: null,
    dust: "#ffffff",
    sparkles: true,
    highLine: 400,
    lightning: true,
    birds: true,
    // Stars over the sunset, and rain under the storm clouds and the cloud at the end.
    alive: [["stars", { box: [0, 6, 9817, 260] }], ["rain", { box: [7640, 300, 8300, 675], alpha: 0.4 }],
      ["rain", { box: [8700, 300, 9080, 675], alpha: 0.4 }], ["rain", { box: [9080, 400, 9817, 675] }]],
    player: { x: 100, y: 20, w: 80, h: 80, outfit: "wings", speed: 2, jump: -4, jumpLimit: 0.5, swim: true },
    pit: MODALS.fell,
    highPit: MODALS.shocked,
    next: "falling",
    blueNext: "falling"
  },
  falling: {
    name: "Falling",
    art: "art/falling.png",
    collision: "block_map_falling_1080_3080_v2.png",
    // Night falls on the way down: stars, the moon, fireflies over the soft landings, and the dizzy goo.
    alive: [["stars", { box: [0, 1050, 1080, 2940] }], ["beacon", { spots: [[250, 2130, 160]], color: "#fff6c8" }],
      ["fireflies", { count: 26, box: [230, 2640, 860, 2990] }], ["goo", { from: 2900 }]],
    music: "sound/cloudmusic.mp3",
    player: { x: 900, y: 0 },
    pit: MODALS.dizzy,
    enemies: [].concat(
      spots("parrotRight", [[200, 400], [200, 500]]),
      spots("parrotLeft", [[300, 800], [350, 700]]),
      spots("batRight", [[200, 2400], [200, 2500], [200, 2600], [200, 2700], [200, 2800],
        [300, 2400], [300, 2500], [300, 2600], [300, 2700], [300, 2800]]),
      spots("batLeft", [[800, 2600], [800, 2700], [800, 2800], [800, 2900], [800, 3000],
        [800, 3100], [800, 3150], [800, 3050], [800, 3205], [800, 3230]]),
      spots("guardLeft", [[100, 2400], [150, 2500]]),
      spots("guardRight", [[675, 2500], [725, 2330]]),
      [["guardMiddle", 500, 2600]]),
    next: "jungle"
  },
  jungle: {
    name: "Night Jungle",
    art: "art/jungle.png?1",
    collision: "maps/jungle_block.png?1",
    music: "sound/momosadventures_nightjunglemusic - 1_14_23, 7.43 PM.mp3",
    viewHeight: 1080,      // the whole jungle, from the tree tops down to the tigers on the ground
    alive: [["stars", { box: [0, 40, 8300, 400], size: [5, 10] }], ["beacon", { spots: [[840, 150, 180]], color: "#fff6c8" }],
      ["fireflies", { count: 44, size: [2.6, 4.4], box: [0, 120, 8700, 900] }],
      ["leaves", { count: 7, size: [12, 18] }]],
    gravity: 2,
    air: "animate",
    jumpSound: null,
    dust: "#d9f2c4",
    player: { x: 740, y: 680, w: 80, h: 80, jump: -4, jumpGain: 0.25, jumpLimit: 0.5 },
    jungleIntro: true,
    kelp: [840, 788, 1060, 1040],
    enemies: [["tiger", 1180, 612, "drink"], ["tiger", 1500, 612, "drink"]].concat(spots("tiger", [
      [2200, 600], [2800, 600], [3500, 600], [4200, 600], [5600, 600]])).concat([["bigTiger", 6700, 625]]),
    pit: null,
    next: "home",
    blueNext: "home"
  },
  home: {
    name: "Momo's Home",
    art: "art/home.png",
    collision: "momo_home_level_blockmap.png",
    music: "sound/homelevel_music.mp3",
    // Leaf Day: confetti and leaves come down over the whole town.
    alive: [["confetti", { count: 70, size: [6, 11] }], ["leaves", { count: 14, size: [13, 20], front: true }]],
    viewHeight: 1080,
    gravity: 2,
    air: "animate",
    jumpSound: null,
    player: { x: 100, y: 20, w: 100, h: 120, jump: -4, jumpGain: 0.25, jumpLimit: 0.5 },
    // The spots, sizes, and speeds are the original's. A few of its look-alikes are now somebody else of the same size.
    enemies: [["villagerLeaf", 150, 600], ["villagerBow", 130, 600], ["villagerPiggyback", 200, 600],
      ["villagerBlower", 400, 600], ["villagerBowtie", 500, 600], ["villagerGranny", 600, 600],
      ["villagerBeanie", 800, 600], ["villagerShades", 850, 600], ["villagerBow", 900, 600],
      ["villagerBlower", 1200, 600], ["villagerCap", 1205, 600], ["villagerPartyhat", 1600, 600],
      ["villagerBalloon", 1800, 600], ["villagerPiggyback", 2000, 600], ["villagerUncle", 2100, 600],
      ["villagerCap", 2300, 600], ["villagerLeaf", 2400, 600], ["villagerShades", 2480, 600],
      ["villagerBeanie", 3000, 600], ["villagerMohawk", 3600, 600], ["villagerBowtie", 3900, 600],
      ["villagerBalloon", 4400, 600], ["villagerPartyhat", 4600, 600], ["villagerGranny", 5000, 600],
      ["villagerUncle", 7200, 600], ["villagerMohawk", 7200, 600],
      // Mum stands on the balcony floor (y = 602 in the painting), behind its railing.
      ["mum", 8240, 82], ["balconyRail", 8348, 500]],
    caught: MODALS.bumped,
    pit: null,
    win: MODALS.homecoming,
    next: "ending",
    blueNext: "ending"
  },

  // The side path. The blue exit in Ice World leads here.
  lavaCave: {
    name: "Lava Cave",
    art: "art/lava_cave.png",
    collision: "lava_cave_w_dropin_block_map_675_6400.png",
    music: "sound/undergroundlava_music.mp3",
    alive: ["embers", "magma", "flames", ["beacon", { spots: [[250, 0, 170]], color: "#dcebff" }],
      ["beacon", { spots: [[6390, 120, 220]], color: "#ffe9a0" }]],
    player: { x: 200, y: 10, outfit: "miner" },
    enemies: [
      ["caveWarden", 830, 140],
      ["rookie", 700, 100, 635, 770], ["rookie", 185, 395, 125, 195],
      ["rookie", 1000, 195, 985, 1060], ["rookie", 1570, 200, 1500, 1590],
      ["rookie", 2000, 100, 1975, 2070], ["rookie", 2500, 50, 2430, 2570],
      ["rookie", 3630, 100, 3555, 3650], ["rookie", 3970, 100, 3910, 3985],
      ["rookie", 5320, 460, 5260, 5380], ["rookie", 6300, 50, 6290, 6340]
    ],
    next: "lavaRun"
  },
  lavaRun: {
    name: "Lava Run",
    art: "art/lava_run.png",
    collision: "maps/lava_run.png",
    music: "sound/lavaboss_music.mp3",
    // Opening: dark cave + falling boulder light, dodge, then chase. Eruptions after control unlocks.
    player: { x: 350, y: 100, w: 30, h: 30, outfit: "miner", speed: 3.55, jump: -5.5, jumpLimit: 2.2 },
    enemies: [["lavaBall", -400, -420]],
    magmaPoolX: 4810,
    tubeIntro: true,
    tubeLight: true,
    // The pool at the end is the cool way out: it laps, glitters and steams.
    alive: [["embers", { count: 16 }], "spring", "steam", ["shimmer", { per: 3 }]],
    poolErupt: {
      period: 300,   // ticks between eruptions: every 5 seconds
      spacing: 300   // each one rains about one rock per this much tunnel, all the way along it
    },
    caught: MODALS.toasted,
    next: "underwaterCave",
    blueNext: "beach"
  },
  underwaterCave: {
    name: "Underwater Cave",
    art: "art/underwater_cave.png",
    collision: "underwater_block_7555_675.png",
    music: "sound/underwaterlvl_music.mp3",
    gravity: 2,
    jumpSound: "sound/swim_fx.m4a",
    swimSoundChance: 0.02,
    dust: null,
    water: true,
    // The vents on the cave floor roil, bubble and smoke.
    alive: ["plankton", "bubbles", "vent", "smoke",
      ["beacon", { spots: [[7560, 200, 430]], color: "#bfe4ff", alpha: 0.2 }]],
    player: { x: 100, y: 200, outfit: "scuba", speed: 2, jump: -4, jumpLimit: 0.5, swim: true },
    enemies: spots("stingray", [[200, 500], [1000, 100], [2000, 100], [3000, 100], [4000, 100], [5000, 100],
      [6000, 100]]),
    pit: MODALS.toasted,
    next: "sea",
    blueNext: "lavaCave"
  },
  sea: {
    name: "Under the Sea",
    art: "sea_color_map_675_9750.png",
    collision: "sea_block_map_675_9750.png",
    music: "sound/sealevelmusic.mp3",
    gravity: 2,
    air: "animate",
    jumpSound: "sound/swim_fx.m4a",
    swimSoundChance: 0.19,
    dust: null,
    water: true,
    // The anemones glow and their stings flash.
    alive: ["plankton", "bubbles", "anemone",
      ["glints", { on: "pit", box: [0, 300, 9750, 675], per: 2, size: [4, 8], colors: ["#fff6b0", "#ffffff"] }]],
    player: { x: 100, y: 200, outfit: "scuba", speed: 2, jump: -4, jumpLimit: 0.5, swim: true },
    enemies: [["crab", 300, 400], ["shark", 600, 100], ["crab", 1300, 400], ["shark", 2000, 80],
      ["crab", 2400, 300], ["shark", 4000, 50], ["crab", 4000, 300], ["crab", 5200, 300], ["crab", 5400, 300],
      ["shark", 6000, 230], ["crab", 6400, 300], ["crab", 7200, 300], ["shark", 7700, 100],
      ["crab", 8100, 300], ["shark", 8800, 100], ["shark", 9300, 300]],
    pit: MODALS.stung,       // the anemones on the sea floor
    highLine: 200,
    highPit: MODALS.netted,  // the fishing nets hanging from the boats
    next: "jungle",
    blueNext: "jungle"
  },
  beach: {
    name: "Beach",
    art: "art/beach.png?8",
    collision: "maps/beach_block.png?5",
    music: "sound/beachlvl_music.mp3",
    dust: "#fbe9b4",
    beachIntro: true,
    // Sun on the open sand, shade under a cloud bank or an umbrella.
    // Burn is high enough that a sunny phase will toast you without shade.
    heat: { mode: "beach", max: 160, burn: 0.85, coolAir: 0.25, coolShade: 2.6, lose: "toasted" },
    // Leap cliff at the end: climb the steps, jump into the water.
    cliff: { edge: 4280, top: 398, water: 520 },
    tide: {
      period: 560,
      high: 250,
      rise: 48,
      pools: [[1580, 1840, 642, 560], [2430, 2710, 648, 560], [3270, 3550, 636, 560]]
    },
    umbrellas: [[1040, 430, 150], [2140, 430, 150], [2940, 430, 160], [3680, 430, 140]],
    alive: [
      ["shimmer", { on: "open", box: [40, 418, 3920, 500], per: 3.2, size: [3, 7], colors: ["#ffffff", "#d8ffff"] }],
      ["glitter", { on: "solid", box: [0, 540, 4400, 675], per: 0.9, size: [2, 4], colors: ["#fff6d8", "#ffffff"] }],
      ["pollen", { count: 18, colors: ["#fff6e0", "#ffffff"], box: [0, 360, 4400, 560], alpha: 0.55 }]
    ],
    player: { x: 220, y: 200, outfit: "shades", jump: -10 },
    enemies: [].concat(
      [["seagull", 900, 280, 700, 2100], ["seagull", 2300, 250, 1800, 3300], ["seagull", 3500, 300, 2800, 4100]],
      [["beachCrab", 1100, 504, 960, 1540], ["beachCrab", 2100, 504, 1900, 2400],
        ["beachCrab", 3000, 504, 2760, 3240], ["beachCrab", 3600, 504, 3480, 3800]],
      [["urchin", 1640, 598], ["urchin", 1765, 598], ["urchin", 2505, 604], ["urchin", 2625, 604],
        ["urchin", 3340, 592], ["urchin", 3465, 592]]
    ),
    caught: MODALS.pinched,
    pecked: MODALS.pecked,
    stung: MODALS.stung,
    toasted: MODALS.toasted,
    pit: MODALS.soggy,
    next: "sea",
    blueNext: "sea"
  }
};

const FIRST_LEVEL = "meadow";

// The order the review keys ( [ and ] ) step through.
const LEVEL_ORDER = ["meadow", "volcano", "ice", "moon", "ruby", "sun", "cloud", "falling", "jungle", "home",
  "lavaCave", "lavaRun", "underwaterCave", "sea", "beach"];

// The ending, shown after Momo's Home: Leaf Day's speech, Mum's wish, and Momo coming home.
// `bubble` places the speech bubble on the 1080 x 675 stage. Pictures live in art/ending/.
const ENDING = [
  {
    art: "art/ending/1_speech.png",
    bubble: { left: 24, top: 18, width: 520, tail: "right" },
    lines: ["Thank you all for gathering today for our biggest holiday —",
      "LEAF DAY!",
      "Thank you for making this day possible,",
      "and for this wonderful float that brings us together."]
  },
  {
    art: "art/ending/2_tears.png",
    bubble: { left: 28, top: 22, width: 360, tail: "down-left" },
    lines: ["I only wish that my daughter", "Momo could be with us today…", "*sniff*"]
  },
  {
    art: "art/ending/3_dry.png",
    bubble: { left: 380, top: 20, width: 280, tail: "down-left" },
    lines: ["Huh? What's that?"]
  },
  { art: "art/ending/4_sundrop.png", seconds: 2.6 },
  {
    art: "art/ending/5_oof.png",
    // Bubble up-left so Mum and Momo on the balcony stay clear.
    bubble: { left: 36, top: 24, width: 280, tail: "down-left" },
    lines: ["Oof!", "Hi Mom!"]
  },
  { art: "art/ending/6_end.png" }
];

// The soundtrack page, in the original order.
const SOUNDTRACK = [
  ["Momo Title", "sound/Momo title.m4a"],
  ["Level 1 - Intro", "sound/Momosadventuresoundtrack - 5_1_21, 4.13 PM.mp3"],
  ["Volcano Level", "sound/volcanolvl_music.mp3"],
  ["Ice World", "sound/Ice world.m4a"],
  ["Moon Base", "sound/moonlevel_music.mp3"],
  ["Ruby Cave", "sound/rubycave_music.mp3"],
  ["Sun", "sound/sunlevel_music.mp3"],
  ["Cloud", "sound/cloudmusic.mp3"],
  ["Lava Cave", "sound/lavaboss_music.mp3"],
  ["Underwater Cave", "sound/underwaterlvl_music.mp3"],
  ["Under the Sea", "sound/sealevelmusic.mp3"],
  ["Beach", "sound/beachlvl_music.mp3"],
  ["Night Jungle", "sound/momosadventures_nightjunglemusic - 1_14_23, 7.43 PM.mp3"],
  ["Momo's Home", "sound/homelevel_music.mp3"]
];

const SOUND_FX = [
  ["Trot", "sound/trotting.m4a"],
  ["Swim", "sound/swim_fx.m4a"],
  ["You Win", "sound/Win1.m4a"],
  ["You Lose", "sound/lose_fx.m4a"]
];
// The Ruby Mine uses the painted mine as an atlas. Reusing local cave pieces
// keeps the collision bitmap small even when the playable cavern is very deep.
function deepRubyMine(mine) {
  const start = 2340, end = 5560, span = end - start;
  const tierCount = 5, tierDrop = 320;
  const extra = (tierCount - 1) * span;
  const lastDepth = (tierCount - 1) * tierDrop;
  const galleryDepth = 2240;
  const shaftLeft = 6290 + extra, shaftRight = 6390 + extra;
  const shaftTop = lastDepth + 600, galleryLanding = galleryDepth + 270;
  const sections = [{ left: 0, right: start, source: 0, depth: 0 }];
  for (let i = 0; i < tierCount; i += 1) {
    sections.push({ left: start + i * span, right: end + i * span, source: start, depth: i * tierDrop });
  }
  sections.push({ left: end + extra, right: shaftLeft, source: end, depth: lastDepth });
  sections.push({ left: shaftRight, right: 12500 + extra, source: 6390, depth: galleryDepth });
  const tracks = [], pits = [], checkpoints = [], scanners = [], sorters = [], signs = [], ledges = [];
  const districts = [
    { name: "Upper Haulage", color: "#e8ad70", caption: "Learn the ore run", rake: true },
    { name: "Timber Incline", color: "#ffd091", caption: "Stay aboard over the steep crest",
      ramp: [[0, 0], [95, 0], [260, -142], [350, -142], [580, 0], [675, 0]] },
    { name: "Amethyst Freight", color: "#cfafff", caption: "Duck through the twin scan gates", rake: true,
      ramp: [[0, 0], [145, 0], [242, -90], [300, -90], [506, 0], [675, 0]] },
    { name: "Deep Sorting", color: "#9ce0db", caption: "Jump the rake, then get low", rake: true, extraRake: true },
    { name: "Bottom Works", color: "#ff9fbd", caption: "Ride the drop into the final scan gates", rake: true,
      ramp: [[0, 0], [100, 0], [240, -130], [350, -130], [490, 0], [675, 0]] }
  ];
  for (let i = 0; i < tierCount; i += 1) {
    const shift = i * span, depth = i * tierDrop;
    const district = districts[i];
    Object.assign(sections[i + 1], { district: i, color: district.color });
    for (const track of mine.mineTracks) {
      const firstShuttle = track.shuttle && track.left < 4000;
      tracks.push({
        ...track, left: track.left + shift, right: track.right + shift, start: track.start + shift,
        floor: 600 + depth, ramp: firstShuttle ? district.ramp : undefined,
        speed: firstShuttle && district.ramp ? (i === 4 ? 4.1 : 3.7) : track.speed
      });
    }
    for (const pit of mine.rubblePits.slice(2)) pits.push({
      ...pit, left: pit.left + shift, right: pit.right + shift, chuteX: pit.chuteX + shift,
      offset: pit.offset + i * 29, floor: 600 + depth
    });
    for (const x of mine.mineScanners) {
      const position = x === 3940 && (district.ramp || district.extraRake) ? 4210 : x;
      scanners.push({ x: position + shift, floor: 600 + depth });
    }
    if (district.rake) sorters.push({ x: mine.oreSorter + shift, floor: 600 + depth });
    if (district.extraRake) sorters.push({ x: 3910 + shift, floor: 600 + depth });
    if (i === 2 || i === 4) scanners.push({ x: 5350 + shift, floor: 600 + depth });
    if (i) {
      const edge = start + shift;
      ledges.push([edge, depth + 390, edge + 75, depth + 412],
        [edge + 92, depth + 495, edge + 172, depth + 517]);
      checkpoints.push([edge + 12, edge + 22, 560 + depth]);
    }
    for (const point of mine.checkpoints.slice(0, 5)) {
      checkpoints.push([point[0] + shift, point[1] + shift, point[2] + depth]);
    }
    signs.push({ x: 4745 + shift, y: 441 + depth,
      title: district.rake ? "ORE RAKE" : "FREIGHT SCAN",
      caption: district.rake ? "Jump at the amber arrow" : "Duck into the ore at the beam" });
    signs.push({ x: 2590 + shift, y: 390 + depth,
      title: district.name, caption: district.caption, color: district.color });
  }
  signs.push({ x: 6170 + extra, y: 506 + lastDepth, title: "GALLERY LIFT", caption: "Step aboard to descend" });
  checkpoints.push([shaftLeft - 46, shaftLeft - 78, shaftTop - 40]);
  const eastBox = ([x, y, right, bottom]) => [x + extra, y + galleryDepth, right + extra, bottom + galleryDepth];
  const placed = (x, y) => x >= end
    ? [x + extra, y + (x >= 6390 ? galleryDepth : lastDepth)] : [x, y];
  for (const [x, spawn, y, band] of mine.checkpoints.slice(5)) {
    const depth = x >= 6390 ? galleryDepth : lastDepth;
    checkpoints.push([x + extra, spawn + extra, y + depth, band && band.map(value => value + depth)]);
  }
  const lifts = mine.lifts.map(lift => {
    if (lift.summon) return { ...lift, x: lift.x + extra, high: shaftTop, low: galleryLanding,
      descent: true, speed: 1.7 };
    const depth = lift.x >= 6390 ? galleryDepth : lastDepth;
    return { ...lift, x: lift.x + extra, high: lift.high + depth, low: lift.low + depth };
  });
  return {
    ...mine, sections, depthShaft: { left: shaftLeft, right: shaftRight, top: shaftTop, bottom: galleryLanding },
    signs, ledges, mineTracks: tracks, rubblePits: [...mine.rubblePits.slice(0, 2), ...pits],
    mineScanners: scanners, oreSorters: sorters, lifts, checkpoints,
    parkedCarts: mine.parkedCarts.map(x => { const [worldX, floor] = placed(x, 600); return { x: worldX, floor }; }),
    rubies: mine.rubies.map(gem => gem.box[0] >= end ? { ...gem, box: eastBox(gem.box) } : gem),
    relicDiscovery: [mine.relicDiscovery[0] + extra, mine.relicDiscovery[1] + extra, mine.relicDiscovery[2] + galleryDepth],
    rubyPortals: mine.rubyPortals.map(portal => ({ ...portal, x: portal.x + extra, y: portal.y + galleryDepth })),
    lasers: mine.lasers.map(([x, y, right, bottom, ...timing]) => [...eastBox([x, y, right, bottom]), ...timing]),
    enemies: mine.enemies.map(([kind, x, y, ...args]) => {
      const [worldX, worldY] = placed(x, y);
      if (x >= end && ["rookie", "gateWarden"].includes(kind)) {
        args[0] += extra;
        args[1] += extra;
      }
      if (kind === "gateWarden") {
        args[3] += galleryDepth;
        args[4] += galleryDepth;
      }
      return [kind, worldX, worldY, ...args];
    }),
    alive: [...sections.map(part => ["glints", {
      per: 4, every: [120, 360], box: [part.left, part.depth + 245, part.right, part.depth + 619]
    }]), ...mine.alive.filter(entry => !Array.isArray(entry) || entry[0] !== "glints").map(entry =>
      Array.isArray(entry) && entry[0] === "beacon"
        ? [entry[0], { ...entry[1], spots: entry[1].spots.map(([x, y, size]) => [x + extra, y + galleryDepth, size]) }]
        : entry)]
  };
}
