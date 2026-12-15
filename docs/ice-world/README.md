# Ice World design review

**Keep the skating. Give the climb and the launch a clearer story.** Ice World already has a trick that belongs to this place. In Volcano, Momo hides by lying still. Here she can slip past three Catchers at speed by letting go of the controls. That moment deserves the same attention as a dinosaur ride.

Reviewed the playable level at `32d87ad`. The studies below explore a direction for the art. The game still uses its original Ice World painting, sprites, collision map and controls.

## What I would change first

1. **Keep the cost of a miss local.** A fall near the crest of the waterfall sent Momo all the way back to the first snowy cliff. That was 32 seconds into a practiced run. I would give her two places to retry on snow, just before the glacier fork and on the crest of the ski slope. Leave the climb, Catchers and jump distances alone for the first pass.
2. **Make the quiet route teach itself.** The “Shhh!” sign tells us to be quiet. It leaves the control up to the player. Let a short trail of hoofprints turn into two clean skate marks beside the sign. Show “Let go to glide” on the first approach. Keep the drifting Zs and growing question marks. On the lower route, use tiny falling ice chips to call attention to the existing shiver before a drop.
3. **Connect the places.** Start with a warm volcanic plume far behind the blue foothills. Let the light drain out as Momo climbs. A single amber beacon at the summit can draw her eye toward the launch bay. Reserve the orange glow below the ski jump for players curious enough to brake and double back.

## A waterfall you can read at speed

| Current game | Art study |
| --- | --- |
| ![Momo jumping across striped floating ledges](falls-current.webp) | ![The same climb against a moonlit frozen cascade](falls-study.webp) |

The waterfall painter applies its streaks to solid pixels. Over the gaps that leaves open sky. Paint the continuous curtain farther back and keep a dark underside and bright, straight lip on each solid ledge. Preserve the distinction between frosty snow with grip and polished ice that carries speed. Check the ledges at phone size and keep the aurora away from Momo's silhouette.

## The last way out is Grabwell's

| Current game | Art study |
| --- | --- |
| ![The striped rocket directly under an ice roof](launch-current.webp) | ![Open launch doors framing the Moon and a Grabwell ore cart](launch-study.webp) |

The last Catcher is behind Momo and the hatch is open. One familiar ruby cart from Volcano could explain what this rocket is doing here. Momo slips aboard the very supply line she has been running from. Keep the stripes and her face in the porthole. Let the roof slide apart during ignition so she discovers the Moon with the player, just before liftoff. Keep the roof closed during approach so the hidden bay stays a surprise.

## What the playtests established

| Run | Observation |
| --- | --- |
| Glacier to Moon Base | Releasing Right on the downward ramp carried Momo past all three sleeping Catchers. She cleared the ski jump, touched all four waterfall shelves and boarded the rocket. The run took 2,271 ticks, about 38 seconds. |
| Tunnel to Lava Cave | Waiting before entering the tunnel let her pass all four icicle groups. Braking on the ski slope, dropping onto the lower shelf and heading left revealed the warm exit. The run took 1,802 ticks, about 30 seconds. |
| Misses | Holding Right across the glacier woke all three Catchers and ended in capture. Entering the tunnel without waiting put her under a falling icicle. A late fall at the climb reset the whole level. |

Times are for scripted inputs at 60 ticks per second. A first-time player's ability to discover the quiet route and judge the ski jump still needs observation.

I also tested possible restarts separately, placing Momo at rest and then using the controls. From centre x 3360, feet y 470, she could take the upper path and board the rocket. From x 6700, y 250, she could reach either exit. The island after the ski jump is a poor place to restart. From x 7970, y 520, a rightward run from rest gave only nine successful takeoff ticks for the next gap in a movement-only check, before accounting for the Catcher on the far side.

With the local preview running, use `node tools/check_ice_world.cjs` to replay both successful runs and follow each exit. Pass the remaster URL as the first argument if needed. Set `CHROMIUM_PATH` for a system browser.

The relevant sources are [level tuning](../../js/levels.js), [slide, hearing and launch logic](../../js/game.js), [collision geometry](../../tools/build_ice_world.py) and [the waterfall painting](../../tools/paint_worlds.py).
