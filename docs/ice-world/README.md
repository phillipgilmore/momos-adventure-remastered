# Ice World

Ice World keeps the skating, jump distances and two ways out from `32d87ad`. The climb takes Momo from the last glimpse of Volcano to a guarded Grabwell launch bay under the northern lights.

## Choosing a path

The first checkpoint is on snow before the glacier fork. On the high path, hoofprints become two skate marks beside the “Shhh!” sign. Let go to coast past three sleeping Grabwell Rookies. A Rookie who hears hoofbeats lifts his hat to peek. Quiet down and he goes back to sleep. Keep trotting and he gives chase.

In the tunnel, lanterns hang between the four groups of icicles. Chips fall and a spot lights up on the floor during the existing shiver before an icicle drops.

The second checkpoint is at the ski crest, giving Momo room to build speed again. Brake and double back below the jump to see where the steam comes from. The grotto lights up as Momo drops onto the lower shelf.

## A waterfall you can read at speed

| Before | Art study | In play |
| --- | --- | --- |
| ![Momo jumping across striped floating ledges](falls-current.webp) | ![The same climb against a moonlit frozen cascade](falls-study.webp) | ![Momo climbing the four shelves toward an amber beacon](falls-playable.webp) |

Mint and lilac curtains ripple over the mountains, even when Momo stops to look. The cascade runs behind the gaps. Each solid ledge has a bright lip and dark underside. Snow has a soft edge where Momo can stop quickly. Polished ice has a mint stripe where she carries speed. The camera gives her extra headroom over the glacier and the falls.

## The last way out is Grabwell’s

| Before | Art study | In play |
| --- | --- | --- |
| ![The striped rocket directly under an ice roof](launch-current.webp) | ![Open launch doors framing the Moon and a Grabwell ore cart](launch-study.webp) | ![Momo in the porthole as the doors part over the rocket](launch-playable.webp) |

The amber beacon marks a third checkpoint at the top of the falls. Below it, a Warden calls in the two Rookies guarding the approach and hatch. Jump the entrance patrol, land on the ice and jump again over the Warden to reach the rocket.

A familiar ruby cart from Volcano gives away the rocket’s purpose. Momo slips aboard the very supply line she has been running from. When the engine lights, the Rookies catch their hats in their nets. The doors slide apart and Momo sees the Moon through the porthole.

## Playtest results

The automated runs use movement keys at 60 ticks per second.

| Run | Result |
| --- | --- |
| Glacier to Moon Base | All three Rookies stayed asleep. Momo cleared the ski jump, touched all four waterfall shelves, escaped the Warden’s patrol and boarded the rocket. The doors opened before liftoff. The run took 2,274 ticks, about 38 seconds. |
| Tunnel to Lava Cave | Waiting on snow let her pass all four icicle groups. Braking, dropping onto the shelf and heading left revealed the warm exit. The run took 1,802 ticks, about 30 seconds. |
| Checkpoint recovery | Entering the tunnel too early and waking the sleepers each returned Momo to the fork. A missed landing on the waterfall returned her to the ski crest. A capture by the Warden returned her to the beacon. She reached Moon Base on the next try. |

The fork restart puts Momo’s centre at x 3360 with her feet at y 470. The ski crest restart puts her at x 6700, y 250. Starting from rest on the island after the jump gave her only nine successful takeoff ticks for the next gap in a movement test. The crest keeps both exits available.

These scripted runs verify the timing and routes. First-time players still need to try discovering the glide and judging the ski jump.

With the local preview running, use `node tools/check_ice_world.cjs` to replay all three runs. Pass the remaster URL as the first argument if needed. Set `CHROMIUM_PATH` for a system browser.

See the [level tuning](../../js/levels.js), [landscape and launch doors](../../js/ice.js), [slide, hearing and launch logic](../../js/game.js) and [collision geometry](../../tools/build_ice_world.py).
