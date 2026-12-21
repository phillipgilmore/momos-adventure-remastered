# Ruby Mine

Ice World’s rocket leads through Moonrise and Moon Base. The ore lift below the lab drops Momo into Ruby Mine. To try this stage on its own, select **Ruby Mine** from the level picker in dev mode.

## The working mine

| The rails | The last transfer |
| --- | --- |
| ![Momo on the ore cart above the mine floor](rails.webp) | ![The last scanner and the next waiting cart](transfer.webp) |

Jump between the loose rubies above the patrol. Hold **Down** on a ruby to settle it. Let go and the cracking starts again.

Land on the ore in the first cart and let it carry Momo. Jump when the amber chevrons approach. The cart keeps moving under her as she clears each rake. Stop pressing sideways and hold **Down** to disappear under the ore at scanners and inspection stops.

At broken rails, press **Jump** when the next cart is within reach. The last pair of carts runs downhill and gives Momo less time to transfer. Walk off at the dock and board the cage.

## The crystal geode

| The carving | An answer |
| --- | --- |
| ![The ancestor in the geode](ancestor.webp) | ![The little echo demonstrating the first response](echo.webp) |

The scientists in Moon Base found a match between Momo and her mother. The carving at the bottom of the shaft shows how far back the connection goes. Watch the foal with the golden leaf. Answer each gesture on the catwalk. Hold still and flatten, leap, then do both in sequence. Momo will see the beginning of the promise that the guardian remembers in Hidden Jungle.

A grateful foal follows her into the chase. It can turn aside a Warden or a net once. Rest flat on the last loose ruby to call it back.

## Two ways home

- Follow the falling leaves down to **Earth**. Stay flat in the moving light until it turns green. The lower passage takes Momo to the Beach.
- Jump over the lift toward **Sun**. Cross the upper stairs and use the loose ruby to reach the far side. Time the last jumps between the Warden’s shots and the cycling beams.

Run `node tools/check_ruby.cjs` with the remaster served at `http://127.0.0.1:8765/remaster/` or pass its URL as the first argument. Set `CHROMIUM_PATH` for a system Chromium. The test drives both routes with normal controls and checks the unstable platforms, an ore rake failure, the rail checkpoint, transfers, gestures, films and destinations.
