# From the Moon to Ruby Mine

Ice World’s rocket lands in **Moonrise**. The ore cart crosses the airlock into **Moon Base**. The freight lift takes Momo down to **Ruby Mine**. Both Moon stages have their own win card and can also be played individually from the level picker in dev mode.

## Moonrise

| First leap | The dig |
| --- | --- |
| ![Momo crossing the first crater with Earth overhead](earthrise.webp) | ![A jetpack Warden searching above the Grabwell domes](outpost.webp) |

Tap Jump again in the air for a burst from the suit. Landing or touching a blue crystal refills it. Hold Down to brake and drop onto a drifting shelf. On the ground, the same button flattens Momo into her pillow pose.

| Catching a sample | The discovery |
| --- | --- |
| ![A lunar surveyor reaching for a gemstone as Momo slides underneath](survey.webp) | ![Momo recoiling at her first glimpse of the base](discovery.webp) |

At the first bank of blue arrows, hold **Right + Down**. Momo flattens out, picks up speed downhill and sails off the far rim. Keep both held to link the three craters. Release Down to steer in flight. Press it again to brake. You can also explore on foot and cross the gaps with jumps and boosts.

The surveyors are busy hunting moon rocks. Try flattening out over the pink seams. Each catch adds a gem to the cart, all the way through the airlock. The catches are optional and survive a checkpoint retry.

The red drill lights fill before the bit comes down. Wait for it to retract, then run underneath. A searchlight takes a moment to identify Momo. Hide to let it sweep past. At the ore intake, hold Down beside the cart.

## Moon Base

| Security check | The gravity lab |
| --- | --- |
| ![The scanner checking a suspiciously striped load of ore](inspection.webp) | ![Momo walking on the ceiling above a scientist and electrified floor](ceiling.webp) |

Watch the scanner in the opening. Carry that trick onto the moving belts. Hold Down to ride flat through a gap or charge a marked pressure plate. Blue arrows show which way gravity pulls. Jump still pushes away from the surface under Momo’s hooves. Watch the little lamps on the timed beams for the switch from green to amber.

The last experiment is worth watching all the way through. It sets up the gallery in Ruby Mine.

## Playtest

Run `node tools/check_lunar.cjs` against the remaster at `http://127.0.0.1:8765/remaster/` or pass the served URL as the first argument. Set `CHROMIUM_PATH` for a system browser. The test drives the regular inputs through both win cards, checks crater launches, cargo, retries, air braking, recharging, scanner and laser failures, and verifies the lift arrives in Ruby Mine. Run `node tools/check_ice_world.cjs` for the incoming rocket route.
