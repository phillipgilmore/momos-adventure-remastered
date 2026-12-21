# From the Moon to Ruby Mine

Ice World’s rocket lands in **Moonrise**. A hidden waste chute carries Momo through the airlock into **Moon Base**. The freight lift takes Momo down to **Ruby Mine**. Both Moon stages have their own win card and can also be played individually from the level picker in dev mode.

## Moonrise

| First leap | The dig |
| --- | --- |
| ![Momo crossing the first crater with Earth overhead](earthrise.webp) | ![A jetpack Warden searching above the Grabwell domes](outpost.webp) |

Tap Jump again in the air for a burst from the suit. Landing or touching a blue crystal refills it. Hold Down to brake and drop onto a drifting shelf. On the ground, the same button flattens Momo into her pillow pose.

| Catching a sample | The discovery |
| --- | --- |
| ![A lunar surveyor reaching for a gemstone as Momo slides underneath](survey.webp) | ![Momo recoiling at her first glimpse of the base](discovery.webp) |

At the first bank of blue arrows, hold **Right + Down**. Momo flattens out, picks up speed downhill and sails off the far rim. Keep both held to link the three craters. Release Down to steer in flight. Press it again to brake. You can also explore on foot and cross the gaps with jumps and boosts.

The surveyors are busy hunting moon rocks. Try flattening out over the pink seams. Each catch sends a pink sample into one of the three sorting rooms inside the base. The catches are optional and survive a checkpoint retry.

The red drill lights fill before the bit comes down. Wait for it to retract, then run underneath. A searchlight takes a moment to identify Momo. Hide to let it sweep past. At the barred entrance, watch where the scrap comes from. Stand under the open chute and hold **Down**. The next suction cycle takes Momo with it.

## Moon Base

| The intake | The gravity lab |
| --- | --- |
| ![Momo slipping through the clear service tube behind the cargo](inspection.webp) | ![Momo walking on the ceiling above a scientist and electrified floor](ceiling.webp) |

Stay flat under searchlights. Hold Down to ride a belt through a gap or charge a marked pressure plate. Blue arrows show which way gravity pulls. Jump still pushes away from the surface under Momo’s hooves. Watch the little lamps on the timed beams for the switch from green to amber.

| The crossover | An unexpected specimen |
| --- | --- |
| ![Momo riding over the other tubes in the second sorting room](crossover.webp) | ![A scientist examining Momo in a vat beside another experiment](specimen.webp) |

At a sealed partition, walk onto a ring and hold **Down** to enter the tube. Follow its bends to the chevrons on the far side. A pink gem from the corresponding crater travels the safe route.

- The first room shows where each of two tubes ends.
- The second has three tubes. Watch a capsule cross the other line to see where it goes.
- In the final room, the scientist switches the connections. Watch the dial and wait for the shutters to reopen. Your route locks when the ring starts to fill.

A wrong tube drops Momo into a specimen vat. Hold **Down** to squeeze back out, or wait for the pressure to push her out. Release the button before choosing again. The same tube can become safe after the scientist changes the connections.

The last experiment is worth watching all the way through. It sets up the gallery in Ruby Mine.

## Playtest

Run `node tools/check_lunar.cjs` against the remaster at `http://127.0.0.1:8765/remaster/` or pass the served URL as the first argument. Set `CHROMIUM_PATH` for a system browser. The test drives the regular inputs through both win cards, checks crater launches, cargo, retries, both vat escapes, the switching valve, scanner and laser failures, and verifies the lift arrives in Ruby Mine. Run `node tools/check_ice_world.cjs` for the incoming rocket route.
