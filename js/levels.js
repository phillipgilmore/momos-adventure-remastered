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
  sleeper: pair("art/sprites/sleeper_", 6),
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
  win: { bar: "black", title: "Way to go Momo!", face: "art/faces/momo_face_grin.png?v=2", action: "Click Me to Keep Going" },
  homecoming: { bar: "black", title: "Welcome Home, Momo!", face: "art/faces/momo_face_grin.png?v=2", action: "Click Me — Leaf Day Awaits" },
  captured: { bar: "yellow", title: "You Are Captured!", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Run Fast" },
  capturedFirst: { bar: "yellow", title: "You Are Captured!", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me to Try Again" },
  toasted: { bar: "red", title: "Ouch! Toasted Zebra", face: "art/faces/momo_face_toasty.png?v=2", action: "Click Me and Stay Cool" },
  chilly: { bar: "ice", title: "Brrr! Chilly Momo", face: "art/faces/momo_face_chilly.png?v=2", action: "Click Me and Stay Warm" },
  bumped: { bar: "purple", title: "Oops! You bumped into someone", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Avoid the Crowd" },
  shocked: { bar: "storm", title: "Zap! Shocked Momo", face: "art/faces/momo_face_shocked.png?v=2", action: "Click Me and Dodge the Storm" },
  fell: { bar: "purple", title: "Whoops! Momo Fell Out of the Sky", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Keep Flapping" },
  dizzy: { bar: "purple", title: "Whoa! Dizzy Momo", face: "art/faces/momo_face_dizzy.png?v=2", action: "Click Me and Dodge the Swirls" },
  stung: { bar: "red", title: "Ouch! Stung Momo", face: "art/faces/momo_face_stung.png?v=2", action: "Click Me and Swim Clear" },
  netted: { bar: "yellow", title: "Oh No! Caught in a Net", face: "art/faces/momo_face_netted.png?v=2", action: "Click Me and Swim Deeper" },
  soggy: { bar: "sea", title: "Splash! Soggy Momo", face: "art/faces/momo_face_soggy.png?v=2", action: "Click Me and Dry Off" },
  pecked: { bar: "yellow", title: "Squawk! Pecked by a Gull", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Duck the Gulls" },
  pinched: { bar: "yellow", title: "Ow! Pinched by a Crab", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Hop Past the Crabs" },
  spotted: { bar: "yellow", title: "Spotted! The Light Found You", face: "art/faces/momo_face_cry.png?v=2", action: "Click Me and Freeze in the Light" },
  zapped: { bar: "storm", title: "Zap! Shocked Momo", face: "art/faces/momo_face_shocked.png?v=2", action: "Click Me and Mind the Lasers" }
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
    art: "art/volcano/valley.webp",
    collision: "maps/volcano_block.png?3",
    music: "sound/volcanolvl_music.mp3",
    alive: ["pollen", ["pterosaurs", { far: "#655686", count: 5, lap: 2090, high: [69, 193],
      size: [0.30, 0.57], speed: [0.5, 0.85], alpha: 0.74 }]],
    player: { x: 62, y: 336 },
    enemies: [
      ["rookie", 846, 462, 804, 905], ["rookie", 1120, 462, 1090, 1195],
      ["rookie", 1994, 409, 1950, 2018], ["rookie", 4212, 457, 4150, 4285],
      ["rookie", 4500, 413, 4470, 4540]
    ],
    checkpoints: [[1420, 1490, 423], [2080, 2110, 338], [2820, 2825, 402], [3890, 3932, 224]],
    caldera: {
      // One-way floors. Gold-lined clouds and flowering crowns share their drawn top with the landing test.
      clouds: [[2344, 2494, 268], [2610, 2768, 300], [3460, 3604, 258]],
      crowns: [[3888, 4108, 264], [4210, 4430, 312], [4570, 4790, 266]],
      // Vent centre, height above lava, ticks per eruption, phase offset.
      vents: [[1744, 302, 194, 0], [2402, 194, 166, 58], [2707, 174, 166, 141],
        [3290, 279, 196, 14], [3550, 210, 186, 86], [3802, 228, 200, 159]],
      herd: [378, 654], nest: [2986, 3158], roost: 3990
    },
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
    art: "art/ice/pass.webp",
    collision: "maps/ice_block.png?3",     // from tools/build_ice_world.py, which sets out the shape of the level
    music: "sound/Ice world.m4a",
    standOffset: 14,                       // keeps her hooves on the ice as she speeds down a slope
    // Two snowy run-ups, then the amber beacon above the launch bay.
    checkpoints: [[3300, 3340, 430], [6640, 6680, 210], [10334, 10334, 180]],
    glacier: { falls: "art/ice/falls.webp", bay: "art/ice/bay.webp", spruce: "art/ice/spruce.webp" },
    alive: ["snow", ["snow", { count: 12, size: [2.6, 4.4], front: true }],
      ["glints", { colors: ["#ffffff", "#dff0ff"] }], ["glints", { on: "ice", per: 2.2, colors: ["#ffffff"] }], "icewater",
      // Warm air escaping from the grotto below the ski jump.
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
    // Sleepers above the glacier. Each hears her within `hears` of him: trotting makes 1 noise a
    // tick, a jump or a landing wakes him at once, and gliding with the keys let go makes none. Noise he has
    // heard drains away at half that while it is quiet, and he wakes when it reaches `wakeAt`.
    // The glacier specialists can outrun a trot. They need fresh sound to change course.
    sleeper: { speed: 8.5, drop: 9, grip: 0.36, hears: 440, wakeAt: 30, windup: 8, coast: 30, sleepAfter: 90 },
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
      ["rookie", 9200, 489, 9130, 9270],
      // The Warden calls the entrance and pad patrols in from both sides.
      ["caveWarden", 11078, 452, 126],
      ["rookie", 10770, 460, 10710, 10800], ["rookie", 11266, 460, 11246, 11286]
    ].concat(spots("sleeper", [[4850, 90], [5330, 145], [5740, 200]])),
    pit: MODALS.chilly,
    secretWin: { ...MODALS.win, bar: "grotto", title: "Secret Exit Found!", action: "Explore the Lava Cave" },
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
    art: "art/ruby.png?27",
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
    parkedCarts: [1260, 2075],
    rubblePits: [
      { left: 1060, right: 1168, period: 235, offset: 45 },
      { left: 1880, right: 1996, period: 224, offset: 135 }
    ],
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
    pit: { ...MODALS.dizzy, title: "Whoops! Momo took a tumble", action: "Try Again" },
    zapped: MODALS.zapped,
    checkpoints: [[2348, 2305, 559], [3610, 3520, 560], [4230, 4212, 560], [4450, 4420, 560], [5440, 5415, 560], [5800, 5720, 230], [6900, 6780, 230], [9540, 9480, 316],
      [11000, 10900, 518, [390, 558]], [10820, 10720, 136, [0, 220]]],
    enemies: [
      // The dig entrance is staffed. The shrine itself begins beyond the cargo lift.
      ["caveWarden", 480, 539, 245],
      ["rookie", 255, 550, 225, 315], ["rookie", 840, 550, 780, 910],
      ["rookie", 1400, 540, 1320, 1470], ["rookie", 2020, 540, 2000, 2030],
      // Two jet-pack sentries sweep the approaches while the gate elites hold the exits.
      ["gateWarden", 8660, 512, 8520, 8875, "earth", 440, 544],
      ["gateWarden", 8950, 221, 8790, 9270, "solar", 154, 245],
      // The elite guards intercept at the stair approaches to the two gates.
      ["gateWarden", 10570, 155, 10280, 10650, "solar", 65, 169],
      ["gateWarden", 10550, 474, 10360, 10760, "earth", 430, 507]
    ],
    netted: { ...MODALS.netted, action: "Try Again" },
    inspected: { ...MODALS.spotted, title: "The lookout saw you above the ore!", action: "Try Again" },
    sorted: { ...MODALS.spotted, title: "Jump over the ore rake at the amber arrow!", action: "Try Again" },
    scanned: { ...MODALS.spotted, title: "Hold ↓ in the ore cart to fool the scanner!", action: "Try Again" },
    next: "beach",
    blueNext: "sun"
  },
  sun: {
    name: "Sun",
    art: "art/sun.png?3",
    collision: "sun_block_map_675_9817.png",
    music: "sound/sunlevel_music.mp3",
    // Crust and belly rides build heat. Cool off on higher ground or atop a sun whale.
    heat: { max: 200, burn: 1, coolAir: 1.3, coolHigh: 2.8, coolRide: 3.5, bellyBurn: 2.05, crust: 500, lose: "caught" },
    sunIntro: true,
    alive: [["sunFlames", { line: [50, 9200, 524], every: 38, height: [24, 74] }], "sparks",
      ["beacon", { spots: [[9400, 260, 220]], color: "#7ec8ff", alpha: 0.35, every: 140 }],
      ["beacon", { spots: [[9600, 240, 300]], color: "#ffffff", alpha: 0.2 }]],
    air: "animate",
    idle: "animate",
    dust: "#fff0a3",
    player: { x: 180, y: 80, outfit: "shades", jump: -10 },
    // From unhurried boarding, through hunting grounds, into the rift's flare belt.
    sunPerches: [[2445, 2710, 446], [4810, 5160, 436], [7540, 7850, 443]],
    sunHeatFields: [[625, 1170], [1630, 2230], [2940, 4650], [5380, 7440], [8030, 9095]],
    sunFlares: [[6380, 217, 57, 137, 280], [6770, 224, 0, 128, 345],
      [7160, 199, 80, 120, 303], [7480, 219, 9, 120, 298],
      [8100, 234, 59, 139, 326], [8550, 210, 71, 129, 361], [8850, 198, 8, 115, 292]],
    sunTornado: { x: 4510, height: 415 },
    sunFlareSea: [[6250, 7630], [7960, 9000]],
    checkpoints: [[2445, 2510, 406, [350, 412]], [4810, 4890, 396, [330, 413]],
      [7540, 7660, 403, [340, 418]]],
    enemies: [
      ["sunFerry", 300, 424, 1210, 353, 0, 3.5],
      ["sunFerry", 1450, 402, 2410, 351, 0, 3.9],
      ["sunFerry", 2730, 397, 3720, 302, 1, 4.0],
      ["sunFerry", 3955, 347, 4680, 306, 1, 4.1],
      ["sunFerry", 5165, 393, 6200, 283, 2, 4.5],
      ["sunFerry", 6440, 327, 7450, 313, 2, 4.6],
      ["sunFerry", 7850, 390, 9230, 366, 2, 4.6],
      ["sunGnat", 3080, 269, 3150], ["sunGnat", 3140, 297, 3150], ["sunGnat", 3200, 253, 3150],
      ["sunGnat", 4070, 231, 4160], ["sunGnat", 4135, 273, 4160], ["sunGnat", 4200, 246, 4160],
      ["sunGnat", 5580, 258, 5720], ["sunGnat", 5650, 290, 5720],
      ["sunGnat", 5720, 238, 5720], ["sunGnat", 5790, 271, 5720],
      ["sunMigrant", 180, 39, 2350, 0, 662, 0],
      ["sunMigrant", 875, 97, 3150, 0, 773, 80],
      ["sunMigrant", 2840, 56, 5010, 0, 835, 125],
      ["sunMigrant", 3740, 100, 5740, 3860, 687, 130],
      ["sunMigrant", 5750, 53, 7550, 6800, 633, 35],
      ["sunMigrant", 6380, 95, 7740, 7165, 551, 205],
      ["sunMigrant", 7650, 53, 9070, 8520, 621, 117],
      ["sunMigrant", 7920, 86, 9210, 8750, 644, 265],
      ["sunGuard", 9000, 270], ["sunGuard3", 9000, 270]
    ],
    whiteHeat: { ...MODALS.toasted, title: "White-hot plasma! Stay airborne", action: "Try Again" },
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
    name: "Hidden Jungle",
    art: "art/jungle/grove.webp?1",
    collision: "maps/hidden_jungle.png?1",
    music: "sound/momosadventures_nightjunglemusic - 1_14_23, 7.43 PM.mp3",
    air: "animate", dust: null, jumpSound: null,
    player: { x: 192, y: 2000, w: 56, h: 56, speed: 4.5, jump: -7, jumpLimit: 1.81 },
    sanctuary: {
      water: 1190, bank: 1320, cliff: 4130,
      // Centre, depth, sway and phase of each pass through the kelp.
      currents: [[625, 1775, 123, 0], [395, 1480, 117, 2]],
      lotus: 1090, greeting: 1790, watch: [2470, 3330],
      // Left, surface, width. Flowering branches above the forest are one-way.
      boughs: [[3890,1050,235], [4160,910,212], [4410,770,205], [4660,630,210],
        [4910,490,410], [5640,455,260], [6210,495,400], [6950,420,255]],
      memories: [4, 6], hiddenBough: 7,
      shrine: 7545, dais: 510, altar: 7850, doorway: 8880
    },
    win: { ...MODALS.win, title: "Welcome home, Momo", action: "Step into Leaf Day" },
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
    art: "art/sea/bed.png?1",
    collision: "maps/sea_block.png?1",
    music: "sound/sealevelmusic.mp3",
    gravity: 1,
    air: "animate",
    jumpSound: "sound/swim_fx.m4a",
    dust: null,
    water: true,
    alive: ["plankton", "bubbles"],
    player: { x: 120, y: 175, outfit: "scuba", speed: 3.5, jump: -3.5, swim: true },
    rescue: {
      capture: 1920, surface: 9230,
      // The hatchling can reach the release through a pipe from the kelp.
      winches: [{ x: 4060, ringY: 326, kelp: 3790 }, { x: 7040, ringY: 264, travel: 68, kelp: 6770 }],
      kelp: [690, 1480, 2690, 3180, 4770, 5450, 6200, 7970, 8780],
      stings: [[1110,145], [1680,120], [2880,134], [3410,106], [4590,112], [5150,131],
        [5760,125], [6460,130], [7720,142], [8350,152], [9030,128]],
      nets: [[2740,196], [4630,172], [6040,244], [8480,184]]
    },
    checkpoints: [[2140,2210,320], [3500,3540,366], [4350,4380,312], [5380,5400,401],
      [6510,6530,358], [7330,7370,282], [8610,8640,270]],
    enemies: [
      ["reefShark", 1210, 276, 745, 1590], ["reefCrab", 1550, 490, 1530, 1630],
      ["reefShark", 3050, 303, 2740, 3350], ["reefCrab", 4490, 490, 4380, 4540],
      ["reefShark", 5350, 373, 4890, 5660], ["reefShark", 6280, 318, 5920, 6420],
      ["reefShark", 8060, 302, 7640, 8260], ["reefShark", 8900, 271, 8510, 9130]
    ],
    pit: MODALS.stung,
    caught: { ...MODALS.pinched, action: "Swim above the claws" },
    bitten: { ...MODALS.soggy, title: "A close shave!", action: "Dive into the kelp or dodge the charge" },
    netted: { ...MODALS.netted, action: "Swim below the net" },
    spotted: { ...MODALS.spotted, action: "Hold ↓ in kelp to hide" },
    win: { ...MODALS.win, title: "Together again!", action: "Surface in the Hidden Jungle" },
    next: "jungle",
    blueNext: "jungle"
  },
  beach: {
    name: "Beach",
    art: "art/beach.png?13",
    collision: "maps/beach_block.png?9",
    music: "sound/beachlvl_music.mp3",
    dust: "#fbe9b4",
    beachIntro: true,
    beachPhases: { castle: 1370, tide: 4330 },
    heat: { mode: "beach", max: 162, burn: 1.05, coolAir: 0.32, coolShade: 3, lose: "toasted" },
    cliff: { start: 5990, edge: 6420, top: 400, water: 514 },
    tide: {
      period: 414, high: 233, rise: 55,
      pools: [[4570, 5030, 648, 560], [5300, 5860, 648, 560]]
    },
    // [center, ground, canopy width, sprite]. The lit edges of each shadow are the hide limits.
    shelters: [
      [224, 560, 222, "palm"], [536, 560, 206, "red"], [1000, 560, 196, "aqua"],
      [1526, 516, 172, "palm"], [2066, 516, 176, "aqua"], [2350, 428, 168, "red"],
      [3255, 318, 142, "aqua"], [4036, 424, 170, "aqua"],
      [4450, 560, 190, "palm"], [5160, 560, 195, "red"]
    ],
    drawbridge: { x0: 1620, x1: 1916, y: 516, down: 162, raised: 90, swing: 26 },
    checkpoints: [
      [300, 242, 520], [1400, 1450, 476], [2790, 2802, 238], [3190, 3235, 278],
      [4340, 4420, 520], [5040, 5110, 520]
    ],
    player: { x: 220, y: 200, outfit: "shades", jump: -9, jumpLimit: 2.25 },
    enemies: [
      ["seagull", 770, 260, 380, 1250], ["beachCrab", 811, 517, 704, 1110],
      ["beachCrab", 1680, 603, 1625, 1910],
      ["sandDrop", 2630, 350, 20],
      // A disguised tower wakes when Momo reaches its rampart. [x, floor, left, right, move]
      ["towerCrab", 3030, 278, 2790, 3180, "dash"],
      ["towerCrab", 3580, 278, 3330, 3700, "leap"],
      ["sandDrop", 3810, 346, 88], ["seagull", 4140, 133, 3710, 4330],
      ["urchin", 4620, 606], ["urchin", 4750, 606], ["urchin", 4900, 606],
      ["urchin", 5340, 606], ["urchin", 5472, 606], ["urchin", 5610, 606], ["urchin", 5750, 606],
      ["seagull", 5540, 272, 5280, 5870], ["beachCrab", 5905, 517, 5860, 5988]
    ],
    caught: { ...MODALS.pinched, action: "Try again" },
    pecked: { ...MODALS.pecked, action: "Try again" },
    stung: { ...MODALS.stung, action: "Wait for high tide" },
    sanded: { bar: "yellow", title: "Sand shower!", face: "art/faces/momo_face_dizzy.png?v=2", action: "Watch the buckets" },
    pinched: { ...MODALS.pinched, action: "Bounce on top or run under a leap" },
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
  const end = 6290;
  const galleryDepth = 2240;
  const shaftLeft = 8400, shaftRight = 8500, extra = shaftLeft - end;
  const shaftTop = 1700, galleryLanding = galleryDepth + 270;
  const districts = [
    { left: 2340, right: 4050, depth: 0, district: 0, color: "#eeb478",
      pit: [2580, 3890], floor: 600, exitFloor: 600, title: "TIMBER", mark: "rake" },
    { left: 4050, right: 6270, depth: 320, district: 1, color: "#d2a3fa",
      pit: [4450, 6100], floor: 920, exitFloor: 920, title: "AMETHYST", mark: "beam" },
    { left: 6270, right: shaftLeft, depth: 640, district: 2, color: "#a9dadb",
      pit: [6540, 8200], floor: 1240, exitFloor: shaftTop, title: "BOTTOM WORKS", mark: "descent" }
  ];
  const sections = [{ left: 0, right: districts[0].left, source: 0, depth: 0 }, ...districts,
    { left: shaftRight, right: 12500 + extra, source: 6390, depth: galleryDepth }];
  const tracks = [
    { left: 2430, right: 3910, floor: 600, speed: 3.9 },
    { left: 4300, right: 5135, floor: 920, speed: 4.1, stops: [[4640, 64], [4860, 105]] },
    { left: 5290, right: 6130, floor: 920, speed: 4.25, stops: [[5590, 119], [5740, 67]] },
    { left: 6390, right: 7255, floor: 1240, speed: 5.15,
      ramp: [[0, 0], [120, 0], [275, 125], [610, 125], [865, 255]] },
    { left: 7390, right: 8220, floor: 1495, speed: 5.45,
      ramp: [[0, 0], [115, 0], [195, 66], [645, 66], [830, 205]] }
  ].map((track, index) => ({
    ...track, start: track.left, shuttle: true, gated: true,
    transfer: index === 1 || index === 3, receiver: index === 2 || index === 4
  }));
  const pits = [...mine.rubblePits,
    { left: 4450, right: 6100, chuteX: 4750, period: 219, offset: 22, floor: 920, mounted: true },
    { left: 4450, right: 6100, chuteX: 5670, period: 187, offset: 102, floor: 920, mounted: true }
  ];
  const scanners = [[4560, 920], [4970, 920], [5510, 920], [5840, 920], [6015, 920],
    [7170, 1465], [8150, 1680]].map(([x, floor]) => ({ x, floor }));
  const sorters = [[2860, 600], [3250, 600], [3595, 600], [6785, 1365], [7755, 1561]]
    .map(([x, floor]) => ({ x, floor }));
  const ledges = [[4050, 731, 4125, 750], [4165, 824, 4245, 843],
    [6270, 1035, 6345, 1054]];
  const checkpoints = [[2338, 2340, 560], [4060, 4190, 880], [6285, 6305, 1200],
    [8330, 8300, 1660]];
  const signs = [{ x: 154, y: 368, title: "GRABWELL" },
    ...districts.map(part => ({ x: part.left + 51, y: part.floor - 52, title: part.title, color: part.color, mark: part.mark })),
    { x: 8346, y: 1648, mark: "restricted" },
    { x: shaftRight + 94, y: galleryLanding - 52, mark: "restricted" },
    { x: 6535 + extra, y: galleryDepth + 548, mark: "restricted" },
    { x: 9340 + extra, y: 304 + galleryDepth, title: "◆ ↓    ☀ ↑" }];
  const eastBox = ([x, y, right, bottom]) => [x + extra, y + galleryDepth, right + extra, bottom + galleryDepth];
  const placed = (x, y) => x >= end
    ? [x + extra, y + galleryDepth] : [x, y];
  for (const [x, spawn, y, band] of mine.checkpoints.filter(point => point[0] >= 6390)) {
    const depth = galleryDepth;
    checkpoints.push([x + extra, spawn + extra, y + depth, band && band.map(value => value + depth)]);
  }
  checkpoints.push([8460 + extra, 8170 + extra, galleryDepth + 230]);
  const lifts = mine.lifts.filter(lift => lift.summon || lift.x >= 6390).map(lift => {
    if (lift.summon) return { ...lift, x: lift.x + extra, high: shaftTop, low: galleryLanding,
      descent: true, speed: 1.7 };
    const depth = galleryDepth;
    return { ...lift, x: lift.x + extra, high: lift.high + depth, low: lift.low + depth };
  });
  return {
    ...mine, sections, depthShaft: { left: shaftLeft, right: shaftRight, top: shaftTop, bottom: galleryLanding },
    signs, ledges, mineTracks: tracks, rubblePits: pits,
    mineScanners: scanners, oreSorters: sorters, lifts, checkpoints,
    parkedCarts: mine.parkedCarts.filter(x => x < districts[0].left).map(x => { const [worldX, floor] = placed(x, 600); return { x: worldX, floor }; }),
    rubies: mine.rubies.filter(gem => gem.box[0] < districts[0].left || gem.box[0] >= end).map(gem => gem.box[0] >= end ? { ...gem, box: eastBox(gem.box) } : gem),
    galleryMemories: [
      { x: 6665 + extra, kind: "mother", glow: "237, 161, 218" },
      { x: 7075 + extra, kind: "elder", glow: "249, 211, 141" },
      { x: 7445 + extra, kind: "siblings", glow: "149, 223, 232" },
      { x: 7745 + extra, kind: "courage", glow: "176, 165, 246" },
      { x: 8050 + extra, kind: "crossroads", glow: "158, 218, 185" }
    ],
    galleryFloor: galleryDepth + 600,
    galleryWalk: galleryLanding,
    galleryChase: { gate: 8450 + extra, low: galleryDepth + 600, high: galleryDepth + 270 },
    rubyPortals: mine.rubyPortals.map(portal => ({ ...portal, x: portal.x + extra, y: portal.y + galleryDepth })),
    lasers: mine.lasers.map(([x, y, right, bottom, ...timing]) => [...eastBox([x, y, right, bottom]), ...timing]),
    enemies: mine.enemies.filter(([, x]) => x < districts[0].left || x >= 8450).map(([kind, x, y, ...args]) => {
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
