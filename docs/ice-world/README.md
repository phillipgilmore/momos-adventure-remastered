# Ice World

Momo lands in a drift above the last glimpse of Volcano. She shakes snow out of her scarf before the player takes over. There’s open water under the cornice on the left.

| Landing in the drift | First snow zebra | Practice jump |
| --- | --- | --- |
| ![Momo shaking off snow near the trees](landing-playable.webp) | ![Momo approaching the first snow zebra](powder-playable.webp) | ![Taking off over the soft hollow](leap-playable.webp) |

## Six downhill runs

Hold Right on the long ice slopes to build speed. Release to coast. Down brakes and, once Momo stops, hides her. Jump near the upward lip of each run.

1. Momo imagines sliding under one snow zebra. If she brakes into it or lands in the hollow, the snow bounces her back to the lip with a puzzled look. The zebra reforms. Burst through the powder and jump to the far bank to see Mom’s memory.
2. The long rolling slope has three powder zebras and a real water gap. A slow collision costs most of Momo’s momentum. A powered one sends twigs and a carrot flying.
3. A purple scarf and exposed rock mark the first solid statue on the steep pitch. Jump it and hold Right through the powder on the landing.
4. Clear the rock early enough to build speed through the pair of snow zebras before the next jump.
5. Time a leap over the rock in the bowl, then accelerate up the other side.
6. The statue with the moving eyes, boots and net is a Grabwell scout. Jump the charge or flatten before he reaches her. Two powder zebras guard the takeoff into the glacier fork.

## Crossing the glacier

A lost penguin chick joins Momo on either path. Each route has a different thought cloud, and a retry skips guesses the player has already seen.

On the high path, Momo imagines tiptoeing past a Sleeper. Real jumps and noisy hoofbeats wake the patrol. Amber rings mark noise, while two luminous skate tracks follow a quiet glide. The chick teeters on its heels at the lip and gathers courage as Momo coasts.

In the tunnel, Momo imagines icicles bouncing off her pillow pose. The chick catches a ride on her back. Lanterns hang between four groups of icicles. Chips fall and a spot lights up on the floor before each drop. The close-up pauses this cycle so the player keeps the same opening.

On the far bank, the chick nuzzles its parent. Momo remembers her first skate with Mom under the northern lights. In the tunnel version, Mom waits for the last icicle to fall before they set off. The two crossings rejoin before the ski crest, with both exits still available.

Another checkpoint is at the ski crest, giving Momo room to build speed again. To find the other way out, brake on the slope, drop onto the shelf under the jump and walk left toward the steam.

## The secret exit

The glow brightens as Momo lands. She can still turn around until she steps onto the thin ice under the overhang. The music cuts out, cracks race under her hooves and the shelf tips toward the shaft. Momo tries to run, flops flat and slides in nose first. The empty shaft stays on screen for a full second before the victory chime and “Secret Exit Found!” appear. Click to enter Lava Cave.

## Grabwell’s glacier specialists

Between Rookie and Warden, Grabwell trains specialists for a particular environment. The Sleeper conserves energy in the cold by napping inside a thick parka. At the first hoofbeat he opens one eye and cups a mitten to his hood.

| Resting | Listening | Startled | In pursuit |
| --- | --- | --- | --- |
| ![Asleep in his scarf](../../art/sprites/sleeper_l.1.png) | ![One eye open](../../art/sprites/sleeper_l.2.png) | ![Net at the ready](../../art/sprites/sleeper_l.3.png) | ![Charging across the ice](../../art/sprites/sleeper_l.4.png) |

Repeated tiptoeing, half a second of trotting, a jump or a hard landing in earshot wakes him. Accelerating to a sprint wakes all three and they can outrun even that burst of speed. They aim for the last sound they heard. Release the direction keys to glide away, or hold Down to brake and hide once Momo stops. After a second and a half of quiet each Sleeper tucks back into his scarf right where he stopped.

## The loop and the waterfall

Keep up speed across the first ski jump to ride the loop under the aurora. Jump from the rising bank beyond it. A deep snowdrift catches Momo, stops her momentum and gives her time to spot the first ledge.

Nineteen shelves lead up 2,410 pixels through the frozen falls. Three amber beacons save progress during the climb. A Warden guards the top.

| Glacier loop | Frozen falls |
| --- | --- |
| ![Upside down under the aurora](loop-playable.webp) | ![Crossing the ledges inside the falls](ascent-playable.webp) |

The [first climb](falls-current.webp), [art study](falls-study.webp) and [earlier four-shelf version](falls-playable.webp) show how the ascent changed.

Mint and lilac curtains ripple over the mountains, even when Momo stops to look. The cascade runs behind the gaps. Each solid ledge has a bright lip and dark underside. Snow has a soft edge where Momo can stop quickly. Polished ice has a mint stripe where she carries speed. The camera gives her extra headroom over the glacier and the falls.

## The last way out is Grabwell’s

| Before | Art study | In play |
| --- | --- | --- |
| ![The striped rocket directly under an ice roof](launch-current.webp) | ![Open launch doors framing the Moon and a Grabwell ore cart](launch-study.webp) | ![Momo in the porthole as the doors part over the rocket](launch-playable.webp) |

The beacon beyond the summit Warden saves a final checkpoint. A second Warden calls both Rookies as Momo enters the launch bay. Hiding fools the Rookies. After 2.4 seconds the Warden gives chase himself, even if Momo is still hiding. Physical contact with a Grabwell guard ends the attempt. Jump the entrance patrol, land on the ice and jump again to reach the rocket.

A familiar ruby cart from Volcano gives away the rocket’s purpose. Momo slips aboard the very supply line she has been running from. When the engine lights, the Rookies catch their hats in their nets. The doors slide apart and Momo sees the Moon through the porthole.

## Playtesting

The [eight loss portraits](loss-portraits.webp) show the two-leaf Ice crown behind the frozen facets and an eight-leaf crown under the other effects. The net folds the leaves down under its knot.

The automated runs use movement keys at 60 ticks per second. One takes the quiet glide, the loop, the waterfall and the guarded shuttle to Moonrise. Another passes the icicles, brakes into the grotto and reaches Lava Cave with the extra crown leaf. The retry run tests the cliff, braking in powder, stone collisions, the disguised scout, the glacier alarm, the summit, the launch patrol and lost keyboard focus.

With the local preview running, use `node tools/check_ice_world.cjs` to replay all three runs. Pass the remaster URL as the first argument if needed. Set `CHROMIUM_PATH` for a system browser.

See the [level tuning](../../js/levels.js), [landscape and launch doors](../../js/ice.js), [runs and patrols](../../js/ice-run.js), [slide, hearing and launch logic](../../js/game.js) and [collision geometry](../../tools/build_ice_world.py).
