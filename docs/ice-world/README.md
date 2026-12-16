# Ice World

Ice World keeps the skating, jump distances and two ways out from `32d87ad`. The climb takes Momo from the last glimpse of Volcano to a guarded Grabwell launch bay under the northern lights.

## Choosing a path

The first checkpoint is on snow before the glacier fork. On the high path, hoofprints become two skate marks beside the “Shhh!” sign. Let go to coast past three Grabwell Sleepers.

In the tunnel, lanterns hang between the four groups of icicles. Chips fall and a spot lights up on the floor during the existing shiver before an icicle drops.

The second checkpoint is at the ski crest, giving Momo room to build speed again. To find the other way out, brake on the slope, drop onto the shelf under the jump and walk left toward the steam.

## The secret exit

The glow brightens as Momo lands. She can still turn around until she steps onto the thin ice under the overhang. The music cuts out, cracks race under her hooves and the shelf tips toward the shaft. Momo tries to run, flops flat and slides in nose first. The empty shaft stays on screen for a full second before the victory chime and “Secret Exit Found!” appear. Click to enter Lava Cave.

## Grabwell’s glacier specialists

Between Rookie and Warden, Grabwell trains specialists for a particular environment. The Sleeper conserves energy in the cold by napping inside a thick parka. At the first hoofbeat he opens one eye and cups a mitten to his hood.

| Resting | Listening | Startled | In pursuit |
| --- | --- | --- | --- |
| ![Asleep in his scarf](../../art/sprites/sleeper_l.1.png) | ![One eye open](../../art/sprites/sleeper_l.2.png) | ![Net at the ready](../../art/sprites/sleeper_l.3.png) | ![Charging across the ice](../../art/sprites/sleeper_l.4.png) |

Half a second of trotting, a jump or a hard landing wakes him. After a brief startle he can outrun Momo’s trot. He aims for the last sound he heard. Release the direction keys to glide away, or hold Down to brake and hide once Momo stops. After a second and a half of quiet he tucks back into his scarf right where he stopped.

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
| Glacier to Moon Base | All three Sleepers stayed asleep. Momo cleared the ski jump, touched all four waterfall shelves, escaped the Warden’s patrol and boarded the rocket. The doors opened before liftoff. The run took 2,274 ticks, about 38 seconds. |
| Tunnel to Lava Cave | Momo passed all four icicle groups, then triggered the collapse. Steering, jumping and braking during the slide left the secret victory intact. The run took 1,911 ticks, about 32 seconds. |
| Sound and pursuit | One hoofbeat drew a peek. Sustained noise woke all three Sleepers and Momo was caught. On the next try she woke one, glided away and left him asleep at his new spot. |
| Checkpoint recovery | Entering the tunnel too early and getting caught on the glacier each returned Momo to the fork. A missed landing on the waterfall returned her to the ski crest. A capture by the Warden returned her to the beacon. She reached Moon Base on the next try. |

The fork restart puts Momo’s centre at x 3360 with her feet at y 470. The ski crest restart puts her at x 6700, y 250. Starting from rest on the island after the jump gave her only nine successful takeoff ticks for the next gap in a movement test. The crest keeps both exits available.

These scripted runs verify the timing and routes. First-time players still need to try discovering the glide and judging the ski jump.

With the local preview running, use `node tools/check_ice_world.cjs` to replay all three runs. Pass the remaster URL as the first argument if needed. Set `CHROMIUM_PATH` for a system browser.

See the [level tuning](../../js/levels.js), [landscape and launch doors](../../js/ice.js), [slide, hearing and launch logic](../../js/game.js) and [collision geometry](../../tools/build_ice_world.py).
