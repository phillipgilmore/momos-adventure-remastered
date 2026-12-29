# Momo's Adventure remaster

Principles for anyone changing this game. The original lives in the sibling folder `../momos_adventure/` and is read-only. This folder is the remaster.

## How the game is put together

- `index.html` loads `js/levels.js`, `js/cues.js`, `js/stride.js`, the Volcano, Meadow, Ice, Lava Cave, Lava Run, Deep Sea, Beach, Sea, Jungle, Sun, Cloud, Falling, Lunar, Ruby and Home scripts, `js/game.js`, `js/display.js`, `js/scenery.js`, and `js/extras.js`. Bump the `?v=` on those tags whenever the scripts change, or the browser keeps the old file.
- `js/levels.js` is what the game actually plays: art path, collision path, player start, enemies, rubies, lifts, heat, intros. Paths starting with `art/` or `maps/` load from this folder. Everything else loads from the original game next door.
- `js/game.js` is the engine: movement, collision, enemies, lifts, rubies, heat, intros. Enemy pictures live on `e.left` and `e.right`. Never store anything else in those fields.
- A level's shape is built in `tools/build_*.py` as a collision PNG (`maps/`). `tools/paint_*.py` paints `art/<level>.png` from that map. After either script, bump the art and collision query strings in `levels.js` (`ruby.png?10`, `ruby_block.png?5`).
- Floating rubies and elevator floors are not pixels in the map. They are listed in the build script and copied into `levels.js`. The game treats them as soft solids.
- `js/display.js` fits the canvas to the browser or fullscreen. Draw scenery across `VIEW_W` (1080–1440) by `VIEW_H` (675) in logical units. Use `BASE_W` for fixed gameplay distances. Wider cameras reveal more of the level. Beyond the painted range a soft extension of the live scene fills the margins. Keep props that touch the ground in the same coordinate system as their terrain.
- Run `node tools/check_display.cjs` to verify changing window sizes, Meadow tree anchors and paused end screens.
- Local preview is a static server on port 8765. Leave it running.

### Momo's artwork

- Run `node tools/build_momo.cjs` with Inkscape on the path to rebuild the seven playable outfits and their editable SVGs. Pass an outfit name such as `winter` to rebuild just one. Bump the version in `momoSheetPath` after replacing the sheets.
- In row five each pillow pose is followed by the markings that stay visible while she fades. The three pairs show her at rest, on impact and on the rebound. The pose changes only the drawing. Keep her hooves at the same anchor and leave cover detection to the game.
- Only the winter outfit has three extra rows for gliding, rising and descending with a windswept grin. The ice under her hooves at takeoff determines which jump to show.
- `tools/make_faces.py` builds the nine result portraits. The portrait renderer accepts `CHROMIUM_PATH` or uses Edge on Windows. Run `python3 tools/make_faces.py --layers` to regenerate just the transparent hazard layers. `Crown.portrait` composites them onto the leaves with `source-atop` so translucent effects like ice tint the face only once.
- Run `node tools/check_momo.cjs` and `node tools/check_hidden_jungle.cjs` with Playwright against the preview. The second test follows both entrances through the change of clothes and the spirit trials.

### Grabwell animation

`js/stride.js` uses horizontal travel to plant one boot while the other swings forward. Call `Stride.advance` after the character moves and before a lift carries them. A scripted scene that skips the regular enemy tick updates travel itself. The masks retain the painted upper bodies, coats and equipment. Adjust the hip and mask together when replacing a sprite. The original poses still handle takeoff, throwing, sleep and recovery.

Run `node tools/check_strides.cjs` to verify foot contact in both directions on the patrol, dash, Warden, Sleeper and lunar sprites.

## Telling the story without reading

- A child should be able to follow the story and finish the game without knowing English. Show what a character wants through poses, glances, objects and reactions. The golden leaf and the family portrait connect the opening with the reunion.
- Only Meadow's first log uses an animated button prompt. It appears if the player stalls. Later encounters rely on the characters' actions, Momo's memories where they belong, or the environment.
- Keep the faces and brief encouragement on the result cards. Use icons for actions and give each button an accessible name.
- Run `node tools/check_cues.cjs` to reach both winch rings without prompts, check the carts and test the Earth Warden's recharge, contact and retry.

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
- Rideable things are safe to stand on (sun rays, lifts, gem tops until they fall). Hazards are a different creature or a different surface, and they look it.
- Let the player see a new move before they need it. The little sun ray flattens out and dives a beat before Momo needs to do the same.
- Catchers are part of the scene. Put them where they change how you cross a stage. Do not sprinkle them on a path the player is not meant to walk.
- Ice's secret shaft leads to Lava Cave, then Lava Run. The rocket in the ice hideout leads to Moonrise, then Moon Base and Ruby Mine.
- The exit should make the next level feel like the answer. Ruby's Earth stair leads to the beach. The Sun stair is the harder climb and leads to the Sun.

## Story

Momo follows a golden leaf too far from home. When Grabwell cages a hatchling and orders the Catchers to follow her to the herd, she decides to warn the village. She stops to bring the hatchling home first.

- The mine is Corp's dig. They broke into an older site while they were mining the moon. The gallery under the works is older than Corp: crystalline carvings of something like a proto-zebra. That is why the Catchers are zebra-mad. A service lift takes her down to a catwalk above the sculptures. The ancestral foal demonstrates gestures that wake three prisms. When Momo answers, she sees the promise that binds her family to the tiger spirits.
- The site ends in ruby stairs cut before the mine. Down is the Earth gate, and it opens on the beach. Up is the Sun gate, which Corp tried to secure (a gap, cycling beams, a warden). The Sun gate leads to the Sun level. There is no locked door and no missing key.
- The beach leads to Under the Sea, which surfaces in Hidden Jungle. The beach is sun, tide, and animals. Clouds and umbrellas are the shade. Gulls, crabs, and urchins are the trouble.
- Hidden Jungle protects the village. Both routes lead to the kelp forest. Momo swims in from the sea or drops in from Falling. The first spirit sends a Grabwell Catcher back to shore and accepts Momo's bow. The next tests her timing. The canopy visions recall the promise made to the foal from the Ruby Mine and the day Mum brought Momo to meet a tiger cub. That cub grew into the great guardian. To be recognized, she must come out of hiding.
- In Under the Sea, Momo hides in kelp while the hatchling slips into each winch. A pulse climbs from the hatchling to the brass button once the pipe is clear. Momo must touch that button to release each rope. Hold Down and swim right in their wake to slip past the last patrol. The checkpoints remember opened latches and freed ropes. A fresh visit resets the family.
- The Sun echoes the promise in Ruby Mine. Momo frees a young ray. Its mother carries her across the Sun, and the constellation at the eclipse reflects the bond Momo shares with Mum.

## Character scale and land jumps

In `js/game.js`, `fitUniform` scales the patrol frames against the Meadow foal. A ground guard's feet sit on the floor. A flying Warden pivots around the pack. The mine uses the padded art for contact and the original smaller body to navigate tunnels. The Moon crew use `Lunar.uniforms` in both contact tests and drawing.

`landLeap` gives an ordinary jump 28 ticks to peak and 56 ticks back to the same height. `player.leap` sets the rise in world units, normally 172. `descend` checks each floor crossed on the way down. Keep scripted launches, ski momentum, low gravity, flight and swimming separate from that arc.

## Stage notes already in the game

The First Leaf keeps the original `meadow` level ID. In `js/meadow.js`, the same banks, logs, crates and release plate define the painted route and the collision surfaces. Running and jumping lead to the first Rookie. Stop and hold Down to hide. Landing on the gold plate frees Tyla, who demonstrates hiding at the searchlight. The last Rookie accepts a jump or a hide. Hold Down in the nest for the flight to Volcano.

Momo follows a butterfly into the trees. In `lost`, the herd hears the drill and hides before the beam arrives. The truck, Rookie and herd share the first bank's ground height. The escape poses in `art/meadow/escape.webp` show each zebra reacting and galloping away. Mom stops to leave a leaf. It stays in place through the camera pan until Momo returns and the wind carries it away.

At the first log, `wish` shows what Momo expects the butterfly to do. The only key prompt in the meadow appears after seven seconds of control at that log. Landing on it retires the prompt and triggers `jumpMemory` once. Young Momo watches Mom make the same leap. The poses for the jump and Tyla's appeal at the nest are in `art/meadow/kin.webp`. `node tools/build_momo.cjs plain` also builds the close-ups and worried run in `art/meadow/expressions.svg` from Momo's normal rig.

The first Rookie appears before Tyla's capture. The `imagine` scene plays once when Momo reaches his bank. A catch returns her to that spot with a puzzled expression. Only hiding until the Rookie passes unlocks `remember`, where Mom does the same thing while a younger Momo plays with a butterfly. Use pink clouds for guesses and warm gold clouds for conversation. Mom’s memories use the faceted blue crystal and leaf crest.

Between Tyla's capture and release Momo uses the concerned poses in `expressions.svg` with her normal running and jumping cadence. Her circlet follows the head in each pose and flattens with her when she hides. `node tools/build_momo.cjs --poses` regenerates the anchors in `js/crown-poses.js` from the same transforms as the sprites. The painted cutscenes use their own crop coordinates in `js/crown.js`.

Tyla gives Momo the leaf when she frees him. In `directions`, her remembered clearing gives way to the mine. Tyla suggests his mother, flies ahead and repeats Momo's picture of home at the nest. The Rookie after the piers stops at the same bank edge used for collision. Both levels draw the drifting ash with `Volcano.plume`. The leaf sits above the berry on Momo’s crown through takeoff, the flight into Volcano and Volcano retries.

`shared.crown` carries the set of earned leaves through checkpoints and win cards. Tyla gives the first leaf and the long-neck ride adds the second. The secret slide in Ice continues the trail through Lava Cave, Lava Run, Deep Sea, Under the Sea and Hidden Jungle. The ninth settles into place in Mom’s arms on Leaf Day. Taking the rocket preserves the first two gifts in the ledger and replaces the visible leaves with blue crystals. The geode adds the central ruby leaf (`shared.crown.ruby`) when the tiger accepts the foal. That crown follows either portal all the way to the family portrait. Selecting a level directly previews the crown from its preceding stages. Shared destinations preview the lower path.

`Crown.resting` draws a leaf on each exit landmark, from the long-neck’s sloping neck to the village threshold. The turtles carry theirs in a bubble. Each exit checks for contact with `Crown.touch` or, on the one-way slides, calls `Crown.collect` when Momo crosses the stem. The win portrait replays the new leaf settling into the same slot on the crown. It runs on the browser’s animation clock while the game clock is stopped. Players can continue immediately. Leaf Day brings the camera closer during the hug instead. Reduced motion skips the added camera moves. Run `node tools/check_crown.cjs` to check both forks, the portrait zoom, early dismissal, retries, replay and a fresh start.

Water returns Momo to the last ledge. A capture repeats the current patrol. Both preserve the rescue. `node tools/check_meadow.cjs` plays both routes from the title, checks the order of the memories, Tyla's lead, the Rookie's footing and the foreground grass height, and follows the win screen through the landing in Volcano. The soundtrack menu keeps the original intro alongside the new score.

Volcano uses `js/volcano.js` and `LEVELS.volcano.caldera`. The game paints each bank from the collision map over the panorama in `art/volcano/`. Run `python3 tools/build_volcano_dino.py` to rebuild the ground, lava and long-neck. The gold cloud rims and leafy crowns use the same one-way floors for drawing and landing. Each vent has one clock for its warning, flight, contact and splash.

A **revelation** follows Imagination → Reality → Discovery → Recognition. Show Momo’s mistaken guess in a pink cloud. Let the player test it and find a solution through observation or trial and error. Once they succeed, Momo recognizes what Mom taught her in a blue crystal memory. Keep these moments sparse and wordless. `Meadow.revelations` supplies the shared illustrations, frames and expressions.

Volcano has no instructional arrows. Momo imagines that the herd will part. The adults close ranks around the calves, nudge her away on foot and bounce her back if she jumps onto them. A calf tucks itself under an adult. Holding Down near the calf for 24 ticks starts the stampede. The herd carries Momo past both Rookies and launches her across the first lava channel. Recognition happens on the far bank. A retry starts there without replaying the lesson. The later pterosaur ride remains optional.

Run `node tools/check_volcano.cjs` with Playwright against the preview to test the revelation, both routes beyond the checkpoint and the tail launch into Ice World.

Ice World uses `js/ice.js` for scenes and rendering and `js/ice-run.js` for the downhill runs, the loop, the climb and patrols. West of x = 0, the three high slopes share column heights for collision, trees, ice, snow sculptures and terrain painting. `IceRun.horizon` follows the descent through the jumps. Run `python3 tools/build_ice_world.py` to rebuild the remaining terrain in `maps/ice_block.png`. The map stores the launch bay in its last 1,620 columns. Both the renderer and `cellAt` place that section 2,100 pixels higher in world space using `LEVELS.ice.glacier`. The waterfall uses the same one-way shelves for drawing, collision and checkpoints. A retry reuses the painted terrain.

Ice has two revelations. The powder run contrasts braking with breaking through snow at speed. The upper glacier pairs sound with a skating penguin chick. In the tunnel the chick rides on Momo’s back. Both crossings reunite the penguins and recall Mom on the ice. `IceWorld.story` tracks paused ticks so `icicleNow` holds its place. Retry keeps the guesses already seen and completed memories. A Sleeper capture returns Momo to the upper lip while keeping the fork open. Run `node tools/build_momo.cjs winter` to rebuild the parka, winter expressions and crown anchors.

The Sleepers in `tickSleeper` pursue the last audible hoofbeat. A powered stride on the ridge wakes all three. They lose the trail after enough quiet. `LEVELS.ice.sleeper` sets hearing, grip and timing in ticks. `IceRun.contact` checks the visible bodies and nets on every patrol tick, including when Momo is hidden. At the launch pad a close encounter gets a second check. `launchContact` intersects the two animated silhouettes on a small canvas, excluding the crown and transparent margins. Only the scout can vault a hidden Momo. The launch Warden calls the Rookies and then pursues her himself. Boarding ends contact checks and starts the door and crew animations.

Run `node tools/check_ice_world.cjs` against the preview to test the two routes, patrols, retries and both destinations. See the [Ice World playtest notes](docs/ice-world/README.md).

Moonrise (`moon`) and Moon Base (`moonBase`) use `js/lunar.js` and `js/lunar-art.js`. The terrain, moving shelves, inverted corridors and scanner endpoints in `shared.lunar` drive both collision and drawing. The old `art/moon.png` and `maps/moon_block.png` are unused. The waste chute at the end of Moonrise and the intake in Moon Base share the pneumatic system. Keep both scenes in sync when changing the airlock.

Edit Moonrise’s crater profiles in `bowls`. Each entry sets the crest, ore site, takeoff velocity and terrain knots. The contour heights drive the cached rock painting, contact, tilt and slide acceleration. The first bank teaches sliding, the second needs a midair boost and the third adds a running jump over the cutter. `pursue` follows a visible approach across the crater and into the air. Breaking the seam pacifies that explorer. `finds` records one bit per sample for retries and the trip through the airlock. Rebuild Momo’s close-up in `art/lunar/startle.svg` with `node tools/build_momo.cjs space`.

On both Moon stages, `Lunar.touches` checks crew contact every playable tick, including during a slide or shield burst. Contact ends the attempt immediately. The same `s.beams` entries drive the exposure meter and the visible searchlights during play. Both gravity labs use the same `e.magnet.arcs` polylines for the scientists’ boot discharges and the collision test. Blue stones protect against the cutter, drills and light detection. Store both the pickup mask and remaining shields at each checkpoint.

In `js/pneumatics.js`, each tube has one path for the glass, moving samples and Momo. The sorting rooms sit between the stealth sections. A route ending at `outlet` carries Momo past the partition. The other routes lead to specimen vats. Each bridge names the tube that passes over its neighbour. The final operator switches once on entry. The assistant rises behind the shutter and starts pursuit after 225, 198 or 180 ticks from entry. The intake latch ends pursuit. The two short ceiling beams in the inverted corridor stay live throughout. Both capture and a wrong delivery end the attempt. The entrance checkpoint restores the final wiring, and the far checkpoint marks the room complete.

Run `node tools/check_lunar.cjs` against the preview to play both stages through to Ruby Mine and check retries. See the [lunar playtest notes](docs/lunar/README.md) for controls and in-game frames.

`deepRubyMine` in `js/levels.js` places the tracks, cranes, baskets, drill and exits in world space. `js/game.js` handles carts, guards, checkpoints and lift movement. `liftFloor` samples the same arc for each crane’s hook, landing surface and rider. Basket pairs share the lift clock with a half-period offset. The drill breaks the crossing on first impact. The collision map and both banks read `shared.geode.broken` and the lamps and hazard use `Ruby.drillStroke()`.

`js/ruby.js` handles the camera, ruby relay, boarding jumps, the machinery in the four panoramas, the shrine and both gate films. The discovery, promise and completed gestures survive retries via `rubyStorySeen`. The figures in the mine are ancestral spirits. `js/constellation.js` draws the same pair for the shrine, the canopy and the parade. The current gesture resets on retry. The catwalk ends at `forkLift`. A solid wall closes off the space under the bridge. The tunnel through the Earth stairs beyond the lift uses `passage` for collision and clipping.

Gate Wardens check the painted head and boots for clearance. Earth builds heat during pursuit and committed attacks, so waiting in the shrine cannot exhaust his pack. His boots settle on the stone during recharge and body contact still costs the player a shield or a life. Solar can fire three times before stalling.

Run `node tools/check_ruby.cjs` to ride the four carts, cross the cranes and counterweighted baskets, clear the drill, answer the foal and take both gates. The [Ruby playtest notes](docs/ruby/README.md) describe the controls and the two routes.

Lava Cave uses `js/cavern.js` and the three painted sheets in `art/cave/`. Edit the ledges in `js/cavern.js`. The cave also uses `js/magma.js` and three assets in `art/run/` for the egg, the vent rocks and the moth alarm. `Cavern.map()` builds basalt and magma collision directly from the coordinates used for drawing. `Cavern.floor()` handles the moving and one-way surfaces. Each waterfall and jet shares one clock between its warning, drawing and contact test. The old cave painting and drop-in map are unused.

The opening follows Momo, pans to the stranded Rookie and returns control at the camp. Both Rookies use the Meadow proportions, including their hand-animated gestures. The camera pulls back above the tall mushroom stacks and the switchback. Run `node tools/build_momo.cjs miner` to rebuild the helmet close-ups and crown anchors.

When the salamander burns the net, Momo imagines leaping aboard. The bridge returns to normal movement during `meeting.listening`. Advancing too close earns a harmless puff back to the bank. Hiding for 24 ticks shelters the moth and earns the crossing, even on a first try. The first checkpoint remembers whether the guardian accepted Momo. A fall before acceptance resumes the puzzle. A fall after it restores the ferry. The memory of Mom comes on the far bank, once the ride is complete.

In place of control prompts, the moth repeats its approach and two beats of light at the mushroom groves. Each cap answers a landing with spores and a bell. Both lower caps in the second grove are within a standing jump of the upper route to the little moth. It flies ahead and shields Momo at the four lavafalls. A retry restores earlier blooms and the extra moth. Momo can jump 168 pixels in this level. Keep the switchback taller than that from below and reachable from the opposite side. At the overlook the moths flee, then the earthquake dislodges Momo and the egg. Run `node tools/check_lava_cave.cjs` against the local preview to exercise the rescue, all three routes, seven checkpoint retries and the handoff to the chase.

Lava Run uses `js/lavarun.js` and the paintings in `art/run/`. Both levels use `js/magma.js` for the egg and hatchling atlas. Impact starts the roll during the opening cinematic. The egg accelerates through its bounce while Momo scrambles downhill, then keeps chasing even if the player stands still. Retries skip the cinematic and wait for movement. Jump the pools, falling stones and low moth. Slide under the higher moths and crystal tips. The moths commit to a height before charging. Their positions for drawing and contact come from `dive()`.

The final leap onto the spring ledge starts the hatching sequence. `finale` sets the timing of the waterfall, shockwave, somersaults and splash. The chase has three checkpoints, including a rest before the last cluster of sentries. Run `node tools/check_lava_run.cjs` to check a clean escape, retries, the hatch and the transition to Deep Sea.

Deep Sea keeps the `underwaterCave` level ID. Its paintings, score and effects live in `art/deep/`. Edit `profile` in `js/deep.js` to shape the channel. `Deep.map()` samples the roof and bed for both movement and drawing. The map of the original cave is unused. The bell, jaw and flower opening calculations are shared by collision and animation.

Up swims toward the surface. Release to sink, or hold Down to hide and glide quietly at the same depth. Up still works in hiding. Touch the three shell notes with the light on to part the flowers and wake the whale. Jellyfish and anglers push Momo away without taking notes. Run `node tools/check_deep_sea.cjs` to exercise the missed shell, both hazards, a clean swim, the ride and the handoff to the reef.

Sun uses `js/sun.js` and the paintings in `art/sun/`. It keeps the original soundtrack and shades. The garden uses `pads` and `padY()` for the landings. During flight `pace` measures distance, `reefs` sets the safe lanes and `lane()` moves the pup ahead of Momo. On the eclipse `angle` measures radians clockwise from the top and `lift` measures height above the rim. Each activated flower saves the last safe angle and all open flowers. The final five rays use `perch()` for drawing and contact.

Run `node tools/check_sun.cjs` for the heat rebound, garden and flight retries, both shield choices, both directions around the eclipse, a missed jump at dawn and the handoff to Cloud. See the [Sun playtest notes](docs/sun/README.md).

Cloud sits between Sun and Falling. Edit `course`, `friends`, `heads` and `chimes` in `js/cloud.js` to change the flight path, animal clouds, thunderclouds and feathers. Positions use the centres of the sprites. The moving clouds share coordinates for drawing and contact. This flight uses the paintings and effects in `art/cloud/` and the original Cloud music. The old static painting and collision map are unused.

Hold Up to flap, release to glide, or press Down for a pillow dive. Flying with the flock builds a rainbow tailwind. The animals and feathers are optional. Thunderclouds push Momo away once and drift off. Reach the swallow to open the way through the storm. Missing the bird gives Momo another pass. Run `node tools/check_cloud.cjs` to check the Sun and Falling handoffs, a missed rescue, a full melody and the farewell.

Falling starts with Momo's drenched tumble out of Cloud. The paintings, sprites, effects and score live in `art/fall/`. Edit `nets`, `patrols`, `nests` and `briars` in `js/falling.js` to change the descent. Depth increases downwards. Drawing and contact share `gap()` and `flight()`. The original static map is unused.

Left and Right steer. Hold Down to flatten, slow down and escape a scout's aim. After the scout fires, move away from the marked spot. A hornbill can toss Momo up unless she's flat. Rising petals mark updrafts that hold a pillow aloft. Release Down to drop through the thorns. At the canopy, drift with the moving paw to meet the cub. A fast fall bounces back. The win screen keeps `cameFrom` set to `falling` for the three lotus bounces in Jungle. Run `node tools/check_falling.cjs` to test both patrol strategies, the descent checkpoints, the canopy and the handoff to the shore.

Under the Sea uses `js/sea.js` and `LEVELS.sea.rescue`. Run `python3 tools/build_sea.py` to rebuild the seafloor and its collision map together. Hazards and winches are drawn and tested in world coordinates. The turtle and shell sprites come from Beach.

Hidden Jungle uses `js/jungle.js` and `LEVELS.jungle.sanctuary`. The three panoramas and sprite sheets live in `art/jungle/`. Run `python3 tools/build_hidden_jungle.py` for the two solid banks and the village exit. The moving openings, one-way branches and hidden bough share their coordinates with the drawing code. Each landing records a safe return point. After the first spirit repels a Catcher, `recall` shows Mum bowing in the faceted memory frame. Momo remembers correctly this time. The spirit mirrors her bow, and later her upright reflection invites her to stand before the guardian.

With the game served and Playwright available, run `node tools/check_hidden_jungle.cjs http://127.0.0.1:8765/remaster/` to play both routes through to Home. Set `CHROMIUM_PATH` to use a system Chromium. The Falling route deliberately misses a bow, a wave and a jump to check recovery.

### Hidden trails

The [playtest guide](docs/trails/README.md) includes entrance locations, in-game frames and the two routes through the story. Run `node tools/check_trails.cjs` to exercise all twelve.

`js/trails.js` handles the doorways, input, physics, rest points and return to play. `js/foothills.js`, `js/undercurrents.js` and `js/starbound.js` register the courses. Door coordinates are the centre of Momo's feet. Under the Sea reads the grotto height from the seabed. `Sea.swim` holds Momo beside the guardian until the bow and the guardian’s response open the door. The secret swim updates the hatchling on the course clock, including during memories, so the next bubble ring only changes its destination. Each course has its own camera and clock. Keep the main game clock paused while it runs so a patrol, lift or hazard cannot advance underneath the player.

`shared.crown.trails` remembers the completed passages on this journey. The three silver fragments come from Moonrise, Moon Base and Ruby Mine. They unlock the star foal's rescues and a projection over Leaf Day. The ordinary win and retry paths carry the set forward. Level selection begins a fresh set. The optional fragments and the ruby earned in the shrine are independent rewards.

### Leaf Day

`js/home.js` draws the rooftops, spring balloons and parade from the same coordinates it uses for landing. Jump near the gold lip of a roof and keep running to follow a chain. The neighbours carry Momo in pillow mode and toss her up if she misses. The last leaf balloon launches her into the reunion. The end card can replay that scene on the same game clock.

After the reunion and any unlocked star projection, `js/procession.js` presents the other fifteen levels in a parade. Each float gets 134 ticks. The skip icon jumps to the family portrait, which stays on screen until the player chooses replay or home. Reduced motion keeps the floats centered.

`journey` records the levels completed on this trip until the player returns to the title or level picker. The eight memories depend on whether Momo came through Falling, Deep Sea or the turtle rescue. A direct start shows a mix. Only the memories she touched come back during the reunion. The parade includes both routes. The village and Mum in `art/leaf/` also appear in the Jungle doorway and vision.

Run `node tools/check_home.cjs` to check the three approaches, a perfect chain, crowd saves, the reunion, replay and return to title.

- Moonrise opens on a quiet stretch of rock and starlight. Keep the domes out of the landing shot. The survey team gives the first hint of Grabwell’s presence. Hold the full reveal until Momo sees the domes from the ridge.
- Ruby: working mine, then the restricted lift, then the gallery over the relics, then the chamber of two gates.
- Sun opens on a sea of fire and ends with the ray family launching Momo into Cloud.

## When you change a level

1. Change the build script, then run it so `maps/` updates.
2. Change the paint script if the picture should change, then run `python tools/paint_worlds.py <level>`.
3. Copy new rubies, lifts, guards, and checkpoints into `js/levels.js`. The game does not read the Python.
4. Bump the art and collision query strings and the `?v=` in `index.html`.
5. Walk the new path at Momo's size before calling it done. Check the jump against the level’s peak height. Steps above about 20 pixels require a jump.
