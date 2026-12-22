# Ruby Mine

Choose **Ruby Mine** in the dev level picker, or ride down in the ore lift at the end of Moon Base. Watch for the two matching silhouettes in the lab before you leave.

## Grabwell’s dig

| The security curtain | The ore train |
| --- | --- |
| ![Momo settles a ruby wired to the security curtain](relay.webp) | ![Momo jumps the rake while the cart rolls beneath her](rails.webp) |

Stay above the floor patrol. A loose ruby cracks under Momo’s hooves. Stop moving and hold **Down** to flatten her out and settle the stone. Try it on the ruby with the gold loop. Its light travels back along the wire and shuts off the red curtain. If you fall, the return contact on the floor can do the same thing.

Land on the ore and let the cart carry you. Jump over the striped rake as its amber chevrons light up. At the end of the track, jump right onto the first load of rubies. Momo can stand still and swing with the crane. When two loads swing together, leap from the right edge.

| The swinging loads | The counterweights |
| --- | --- |
| ![Momo crosses the three cargo cranes](cranes.webp) | ![Two pairs of ore baskets moving in opposite directions](baskets.webp) |

On the second cart, release the direction buttons and hold **Down** to hide under the gems at the scanners and during the Warden’s inspection. At the broken track, jump right onto the first basket. Neighbouring baskets rise and fall in opposite directions. Ride one up before jumping to the next.

| The last transfer | The drill |
| --- | --- |
| ![Momo jumps the broken downhill track toward a second cart](transfer.webp) | ![The drill strikes the crossing ahead of Momo](drill.webp) |

On the downhill run, clear one more rake, tuck in for the scanner, then jump to the waiting cart when the rails break. Walk off at the last dock. The red lights mark the drill’s next strike. Wait a step back from the edge until the head retracts and both lamps turn turquoise. Jump right over the breach and ride the service lift down. If you miss the crossing, you can retry from the dock.

## The sacred geode

| The carved pair | The lost foal |
| --- | --- |
| ![Gold light connects the mother and foal to Momo](ancestor.webp) | ![Momo turns back for the little echo](echo.webp) |

Three memories cross the bridge. Get low with the little foal, leap with her, then turn back and lie beside her when she’s frightened. You can also stop to comfort her the first time you see her curled up. Watch who carries her to safety.

The foal will follow Momo and turn aside a Warden or an incoming shot. The gold leaf on the loose ruby marks a chance to bring her back.

## Two ways home

![The sun and waves at the end of the catwalk](fork.webp)

- Walk onto the disc at the end of the catwalk. It descends toward the waves and the **Earth** gate. Stay flat in the moving light until it turns green. Take the lower passage to the Beach.
- Jump across the disc toward the **Sun** symbol. Use the loose ruby to cross the gap. Rest on it to call the foal back, then time the last jumps between the Warden’s shots and the cycling beams.

## Verification

Run `node tools/check_ruby.cjs` with the remaster served at `http://127.0.0.1:8765/remaster/` or pass the URL as the first argument. Set `CHROMIUM_PATH` to use a system Chromium. The test drives normal controls through both exits. It also checks the unstable gems, live curtain, rake, full crane swing, scanner, basket gap, drill strike and retry, memories, backtracking at the fork and shield recharge.
