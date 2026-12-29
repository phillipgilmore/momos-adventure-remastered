# The way back and the sky beyond

Momo follows her mother's example through the caves. On the Moon she finds something no one at home has ever seen. By Leaf Day, she has a story to tell her mother.

These frames come from play in the browser. The first one shows a detour with Tyla after his rescue.

![Tyla leads Momo across flowering logs in the Meadow](meadow-path.webp)

## First play

Look for a small arch with a winged light. Stop in front of it and hold **Down** alone for about half a second. Watch the light fold its wings. Momo can also swim into a doorway. A missed jump inside a passage costs a few steps. Reach the far arch to return to the same place on the main route. To leave early, walk back through the entrance or press **Escape**.

The twelve passages are optional. Most add a little story or a challenge. The completed arch turns to stars. On Leaf Day the flower medallions on the balloons show up to ten stars for the passages you finished. The three blue passages have their own rewards, described below.

Four levels grow along their main routes. Lava Run adds a shelf with successive high and low hazards, Cloud adds a second arc of seven feathers, Falling adds a flock and three moving thorn gaps, and Leaf Day adds four balloons before the launch into the square.

For a discovery run, start at Moonrise or reach it by rocket. Continue through the win screens. The crown remembers discoveries on retries and across connected levels for this playthrough. Reloading the page or selecting a new level directly starts a fresh journey.

## Playtest notes

<details>
<summary>Where to find all twelve passages</summary>

| Level | Landmark | What to watch |
| --- | --- | --- |
| Meadow | After freeing Tyla, before the next patrol | Flowers open on the swinging logs. |
| Volcano | The stampede landing | Watch for sparks before the jets reach the calf. |
| Ice | The flat shelf after the first practice jump | A narrow crack spreads across a floe before it sinks. |
| Lava Cave | The long ledge beyond the mushroom grove | A moth settles near the roost. |
| Deep Sea | The first dark stretch beyond the early jellies | The light changes as Momo folds up. |
| Under the Sea | After the mother turtle is caught, before the first net | Stop by the stern octopus on the seabed and hold **Down** to bow. Keep holding as it bows back and swims aside. |
| Hidden Jungle | After the second tiger, just before the climb | Some spirits bow and others stand tall. |
| Moonrise | Beyond the last crater, on the shelf before the floating rocks | The widest crossings take a second burst in midair. |
| Moon Base | The raised ledge before the first ceiling switch | Watch the color of each scanner and how it reacts to a pillow. |
| Ruby Mine | On the catwalk between the first two shrine encounters | Wait for the stone beneath Momo to answer her. |
| Sun | The stone in the middle of the flower garden | The cool blossoms give the strongest lift. |
| Beach | Under the last red umbrella | Jump the patrolling crabs and ride the bobbing turtle shells. A pinch returns Momo to the safe side of the island. |

</details>

<details>
<summary>Mom's route and the revelations</summary>

In the three passages through Lava Cave, Deep Sea and Under the Sea, a pink daydream gives Momo an idea. She can try it, get puzzled, try something else and recognize what Mom used to do. The crystal appears after success. Coming to the reef from the Moon keeps the turtle challenge independent of the memory.

![Momo crosses a grove of caps in Lava Cave](lavaCave-path.webp)
![A crystal memory of Mom waiting for moths to settle](lavaCave-memory.webp)
![Momo swimming through the lantern shoals](underwaterCave-path.webp)

</details>

<details>
<summary>The silver fragments and the secret Leaf Day ending</summary>

Finish the blue passages in Moonrise, Moon Base and Ruby Mine on one journey. Each adds a silver fragment to the crown. Together they reveal a leaping foal in the stars. The golden leaves stay tied to Mom's route.

![A long low-gravity jump beneath Earth](moon-path.webp)
![The observatory scanners in Moon Base](moonBase-path.webp)
![A crystal bridge forming in the geode](ruby-path.webp)

The star foal offers one rescue per attempt in each of four places. It catches a fall into the Sun garden's fire, parts the briars in Falling, cools Momo as the heat peaks at the Beach and springs her up above the Leaf Day crowd. Either exit from Ruby can lead to the special reunion.

After the hug, Momo projects the sky over the village. Look for the second, smaller foal beside the first. The ending replay includes the gift.

![Two foals in the stars over the Leaf Day parade](leaf-day.webp)

</details>

## Replay checks

Run `node tools/check_trails.cjs` against the local remaster, or pass its URL as the first argument. The check places Momo at each entrance, then uses the game inputs to enter, cross and leave. It also exercises the octopus bow, a crab pinch and retry, early departure, a missed lunar jump, checkpoint retention, all four rescues and the reunion replay. The level-specific checks cover the original routes and the four longer main paths.
