# Momo's Adventure remaster

Principles for anyone changing this game. The original lives in the sibling folder `../momos_adventure/` and is read-only. This folder is the remaster.

## How the game is put together

- `index.html` loads `js/levels.js`, `js/game.js`, `js/scenery.js`, and `js/extras.js`. Bump the `?v=` on those tags whenever the scripts change, or the browser keeps the old file.
- `js/levels.js` is what the game actually plays: art path, collision path, player start, enemies, rubies, lifts, heat, intros. Paths starting with `art/` or `maps/` load from this folder. Everything else loads from the original game next door.
- `js/game.js` is the engine: movement, collision, enemies, lifts, rubies, heat, intros. Enemy pictures live on `e.left` and `e.right`. Never store anything else in those fields.
- A level's shape is built in `tools/build_*.py` as a collision PNG (`maps/`). `tools/paint_*.py` paints `art/<level>.png` from that map. After either script, bump the art and collision query strings in `levels.js` (`ruby.png?10`, `ruby_block.png?5`).
- Floating rubies and elevator floors are not pixels in the map. They are listed in the build script and copied into `levels.js`. The game treats them as soft solids.
- Local preview is a static server on port 8765. Leave it running.

## Style

Keep the family-drawn feel: chunky painted worlds, readable silhouettes, sprites that are pictures of creatures rather than effects standing in for them.

- A creature is a real animated sprite. A glow or an oval behind it is light, not the body. If the frames disappear, the bug is usually that something overwrote `e.left` / `e.right`.
- Gems are cut and faceted. Smooth capsules read as bubbles.
- Ancient things should look carved and older than Zebra Corp: worn stone, stripe inlay, a face. Corp branding (hard hats, carts, warning stripes, restricted signs) stays in the working mine.
- The picture and the collision have to say the same thing. A painted opening that is solid, or a solid-looking wall that is the path, both fail.
- Color can mark a stage change (Corp wine, then archive violet, then chamber gold) as long as the path stays obvious.

## Gameplay

Each level is a sequence of stages with different verbs, not one mechanic stretched until it is long. Length comes from a new stage. The player should always be able to see why they are stuck, and there should always be a way through.

- Entrances are readable. If the way on is a lift, the bay is open at floor height, the platform sits on the floor, and a sign says to step on. A full-height wall in front of a shaft is a dead end, even if the shaft is open on the far side.
- Do not softlock. Test the path a body of Momo's size can actually walk, not just the gap in the drawing.
- Rideable things are safe to stand on (sun carpets, lifts, gem tops until they fall). Hazards are a different creature or a different surface, and they look it. Touching the belly of a carpet can still hurt. Standing on its back cannot.
- Teach a new body mechanic with a short beat before the player has control. The sun opens with Momo hopping on burning feet, then hands over with a hint to ride the carpets.
- Catchers are part of the scene. Put them where they change how you cross a stage. Do not sprinkle them on a path the player is not meant to walk.
- Secrets are real routes, not decorations. Ice's blue gate leads to the lava run. The rocket in the ice hideout leads to the moon.
- The exit should make the next level feel like the answer. Ruby's open gate is the way to the Sun. The sealed Earth gate is a reveal, not a door.

## Story

Momo is going home. Zebra Corp is the obstacle, not the mystery.

- The mine is Corp's dig. The gallery under it is older than Corp: a buried army of stripe idols. That is why the Catchers are zebra-mad. Tourists do not walk through the sculptures. A service lift takes Momo up to a catwalk, and she looks down on the army the way you look down on the terracotta warriors.
- The chamber has two gates. The Earth gate is sealed (meadow light locked behind stone). The Sun portal is open and is the way out. It still leads to the Cloud level. Do not turn the Earth gate into a playable exit unless the route after it exists.
- Level order that matters: Ruby then Sun, then Cloud. Sun's sky can show a tear toward Earth. It does not go there yet.
- Heat on the Sun is the stage's rule. The crust burns, air and high ground cool her, and riding a sun carpet cools her fastest. Sparks and the guardians at the tear are the things that toast on touch.

## Stage notes already in the game

- Moon: the annex roof is open to the stars. The space above that building is sky, not an indoor black box. The vent hatch has to read as a way through.
- Ice: longer on purpose. Hops, a frozen waterfall climb, and a rocket hidden in a side cave.
- Ruby: working mine, then the restricted lift, then the gallery over the relics, then the chamber of two gates.
- Sun: hot-foot intro, rideable carpets (gold), ribbons (pink), sails (blue), sparks that burn (red), guardians around the tear.

## When you change a level

1. Change the build script, then run it so `maps/` updates.
2. Change the paint script if the picture should change, then run `python tools/paint_worlds.py <level>`.
3. Copy new rubies, lifts, guards, and checkpoints into `js/levels.js`. The game does not read the Python.
4. Bump the art and collision query strings and the `?v=` in `index.html`.
5. Walk the new path at Momo's size before calling it done. Check the jump: she rises about 240 pixels, and a step taller than about 20 pixels will not walk up.
