# From the Moon to Ruby Mine

Ice World’s rocket lands in **Moonrise**. A hidden waste chute carries Momo through the airlock into **Moon Base**. The freight lift takes Momo down to **Ruby Mine**. Both Moon stages have their own win card and can also be played individually from the level picker in dev mode.

## Moonrise

| First leap | The dig |
| --- | --- |
| ![Momo crossing the first crater with Earth overhead](earthrise.webp) | ![A jetpack Warden searching above the Grabwell domes](outpost.webp) |

Tap Jump again in the air for a burst from the suit. Landing refills the suit. Three blue stones hang high above the usual route. Spend a boost to reach one and it refills your jet and trails behind Momo. Each stone bursts into a shield if an explorer, drill or patrol would have caught her. The shield lasts just long enough to escape. It stays on the Moon when she enters the airlock. Hold Down to brake and drop onto a drifting shelf. On the ground, the same button flattens Momo into her pillow pose.

| Catching a sample | The discovery |
| --- | --- |
| ![A lunar surveyor reaching for a gemstone as Momo slides underneath](survey.webp) | ![Momo recoiling at her first glimpse of the base](discovery.webp) |

At the first bank of blue arrows, hold **Right + Down**. Momo flattens out, picks up speed downhill and sails off the far rim. Keep both held to link the three craters. Release Down to steer in flight. Press it again to brake. You can also explore on foot and cross the gaps with jumps and boosts.

Sliding or flattening on the pink ore breaks the rock. The explorer catches the jewel and forgets about Momo. Pass it intact and the explorer gives chase up the bank, even if Momo ducks farther along. The collected samples survive retries and ride through the airlock ahead of her.

The red drill lights fill before the bit comes down. Wait for it to retract, then run underneath. A searchlight takes a moment to identify Momo. Hide to let it sweep past. At the barred entrance, watch where the scrap comes from. Stand under the open chute and hold **Down**. The next suction cycle takes Momo with it.

## Moon Base

| The intake | The gravity lab |
| --- | --- |
| ![Momo slipping through the clear service tube behind the cargo](inspection.webp) | ![Momo walking on the ceiling above a scientist and electrified floor](ceiling.webp) |

Stay flat under searchlights. Hold Down to ride a belt through a gap or charge a marked pressure plate. Blue arrows show which way gravity pulls. Jump still pushes away from the surface under Momo’s hooves. Watch the little lamps on the timed beams for the switch from green to amber.

| The crossover | An unexpected specimen |
| --- | --- |
| ![Momo tracing the second set of tubes as a scientist closes in](crossover.webp) | ![A scientist examining Momo in a vat beside another experiment](specimen.webp) |

At each partition an assistant springs out of a hatch and chases Momo. Trace the glass back from the green chevrons, walk onto the matching ring and hold **Down** to enter. Jumping over the assistant can buy another moment.

The first room has a single crossing. The second weaves three lines together. In the last room, watch the scientist throw the switch as the shutters open. The pipes stay put for the rest of the chase. A wrong tube seals Momo in a specimen vat and ends the attempt. Both kinds of capture restart at this room with the same connections.

The last experiment is worth watching all the way through. It sets up the gallery in Ruby Mine.

## Playtest

Run `node tools/check_lunar.cjs` against the remaster at `http://127.0.0.1:8765/remaster/` or pass the served URL as the first argument. Set `CHROMIUM_PATH` for a system browser. The test drives the regular inputs through both win cards, checks crater launches, cargo, retries, the shield, both pursuits, the sealed vat, the switching valve, scanner and laser failures, and verifies the lift arrives in Ruby Mine. Run `node tools/check_ice_world.cjs` for the incoming rocket route.
