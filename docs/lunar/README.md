# From the Moon to Ruby Mine

Ice World’s rocket lands in **Moonrise**. A hidden waste chute carries Momo through the airlock into **Moon Base**. The freight lift takes Momo down to **Ruby Mine**. Both Moon stages have their own win card and can also be played individually from the level picker in dev mode.

## Moonrise

| First leap | The dig |
| --- | --- |
| ![Momo crossing the first crater with Earth overhead](earthrise.webp) | ![A jetpack Warden searching above the Grabwell domes](outpost.webp) |

Tap Jump again in the air for a burst from the suit. Landing refills the suit. Three blue stones hang high above the usual route. Spend a boost to reach one and it refills your jet and trails behind Momo. Each stone can absorb a drill or cutter strike, or jam a searchlight when its meter fills. The shield stays on the Moon when she enters the airlock. Hold Down to brake and drop onto a drifting shelf. On the ground, the same button flattens Momo into her pillow pose.

| Catching a sample | The discovery |
| --- | --- |
| ![A lunar surveyor reaching for a gemstone as Momo slides underneath](survey.webp) | ![Momo recoiling at her first glimpse of the base](discovery.webp) |

Hold **Right + Down** through the craters. Tap **Space** or **Up** at the rising gold arrows. Release Right while holding Down to brake in the air.

1. **First bank** — Momo flattens out, slides through the pink ore and sails off the rim automatically.
2. **Wide fault** — Ride the steeper bank. Tap Jump in midair to boost across the gap.
3. **The cutter** — Stay flat through the ore. Tap Jump on the blue strip to somersault over the spinning teeth, then slide up the far bank.

An explorer who sees Momo on foot can outrun her uphill and fire up her jets to intercept a jump. Hiding in place won’t shake her. Breaking the ore with a slide gets the explorer’s attention back on the jewel. Until then, touching her ends the attempt immediately, even with a shield. The collected samples survive retries and ride through the airlock ahead of Momo.

The red drill lights fill before the bit comes down. Wait for it to retract, then run underneath. A searchlight takes a moment to identify Momo. Hide to let it sweep past. At the barred entrance, watch where the scrap comes from. Stand under the open chute and hold **Down**. The next suction cycle takes Momo with it.

## Moon Base

| The intake | The gravity lab |
| --- | --- |
| ![Momo slipping through the clear service tube behind the cargo](inspection.webp) | ![Momo walking on the ceiling above a scientist and electrified floor](ceiling.webp) |

Only searchlights fill the warning meter. Stay flat to let them sweep past. On both Moon stages, touching a rookie, Warden or scientist means instant capture, even in pillow mode. Use the crates and catwalks to get above a patrol. Hold Down to ride a belt through a gap or charge a marked pressure plate. Blue arrows show which way gravity pulls. Jump still pushes away from the surface under Momo’s hooves. The two ceiling beams in the first lab stay live. Jump away from the ceiling to clear them.

The floor scientists wear magnetic boots. Watch the bars on the boots’ power rail and the overhead contacts fill from blue to amber. When the boots spark, the scientist gets a jolt and the bolts can shock Momo too. In the first lab she can wait on the ceiling between jumps. In the second lab the lightning reaches the belt itself. Time the ride before committing to the conveyor.

| The crossover | An unexpected specimen |
| --- | --- |
| ![Momo tracing the second set of tubes as a scientist closes in](crossover.webp) | ![A scientist examining Momo in a vat beside another experiment](specimen.webp) |

At each partition an assistant rises from a hatch behind the shutter. You have at least three seconds from lockdown before the chase starts. Trace the glass back from the green chevrons, walk onto the matching ring and hold **Down** to enter. Jumping over the assistant can buy another moment.

The first room has a single crossing. The second weaves three lines together. In the last room, watch the scientist throw the switch as the shutters open. The pipes stay put for the rest of the chase. A wrong tube seals Momo in a specimen vat and ends the attempt. Both kinds of capture restart at this room with the same connections.

The last experiment is worth watching all the way through. It sets up the gallery in Ruby Mine.

## Playtest

Run `node tools/check_lunar.cjs` against the remaster at `http://127.0.0.1:8765/remaster/` or pass the served URL as the first argument. Set `CHROMIUM_PATH` for a system browser. The test drives the regular inputs through both win cards, checks crater launches, cargo, retries, the shield, both pursuits, the sealed vat, the switching valve, scanner and laser failures, and verifies the lift arrives in Ruby Mine. Run `node tools/check_ice_world.cjs` for the incoming rocket route. Run `node tools/check_cues.cjs` for the launch patrol silhouettes and both boot discharges.
