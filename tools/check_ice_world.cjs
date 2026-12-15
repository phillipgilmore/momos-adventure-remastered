// Replay Ice World against a served remaster with Playwright. Only the clock
// is manual. Both routes start at the snowy cliff and use ordinary inputs.
const {chromium} = require("playwright");

async function check() {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("response", res => { if (res.status() >= 400) errors.push(res.url()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");

    for (const destination of ["lavaCave", "moon"]) {
      const result = await page.evaluate(async destination => {
        const upper = destination === "moon";
        await startLevel("ice");
        const x = () => player.x + player.w / 2;
        const feet = () => player.y + player.h;
        const grounded = () => player.downwardForce >= 0 && onGround(player);
        function expect(ok, message) {
          if (!ok) throw Error(message + " at tick " + tickCount + ", x=" + Math.round(x()) +
            ", feet=" + Math.round(feet()) + ", result=" + endState);
        }
        expect(levelId === "ice" && running, "Could not start Ice World");
        const sleepers = enemies.filter(e => e.asleep);
        expect(sleepers.length === 3, "Missing glacier patrol");
        const landings = new Set();
        let sawWindow = false, lifted = false;
        function step(input) {
          for (const key of Object.keys(keys)) keys[key] = input.includes(key);
          tick();
          if (tickCount % 60 === 0) draw();
          if (player.boarded !== null) {
            if (tickCount - player.boarded === LAUNCH.face) {
              draw();
              sawWindow = true;
            }
            if (rocketRise() > 40) lifted = true;
          }
          if (grounded() && x() > 9440 && x() < 10240) {
            for (const h of [480, 410, 340, 270]) {
              if (feet() <= h && h - feet() <= level.standOffset) landings.add(h);
            }
          }
        }
        function until(test, input) {
          const start = tickCount;
          while (!test() && !endState && tickCount - start < 550) step(input);
          expect(test(), "Failed movement with " + input);
        }
        function hold(input, ticks) {
          for (let i = 0; i < ticks && !endState; i++) step(input);
          expect(!endState, "Unexpected end");
        }
        const go = target => until(() => x() >= target, "right");
        function jump(...points) {
          for (const start of points) {
            until(() => x() >= start && grounded(), "right");
            step("rightup");
            expect(player.downwardForce < 0, "Jump failed");
          }
        }
        jump(1580, 2640, 3120); // First gap, Catcher in the bowl, second gap.
        if (upper) {
          jump(3470, 3730, 4020);
          go(4380);
          expect(feet() < 200, "Missed the upper ramp");
          hold("", 271);
          expect(x() > 5850 && feet() < 600, "Lost momentum on the glide");
        } else {
          go(4000);
          hold("", 94); // Wait on snow before entering the falling icicles.
          go(5810);
          expect(feet() === level.icicles.floor, "Missed the tunnel");
        }
        expect(sleepers.every(e => e.asleep), "Woke a sleeper");
        jump(6160, 6372, 6560);

        if (upper) {
          go(7300);
          expect(player.speed > 9, "Too slow for the ski jump");
          jump(7300, 8140, 8760, 9415);
          go(9480);
          hold("left", 20); // Check her speed in midair to land on the first shelf.
          jump(9560, 9780, 9990, 10190, 10700);
          until(() => player.boarded !== null, "right");
          until(() => endState === "win", "");
          expect(landings.size === 4, "Skipped a waterfall ledge");
          expect(sawWindow && lifted, "Skipped the launch sequence");
        } else {
          go(6960);
          hold("down", 54);
          go(7390);
          until(() => endState === "blue", "left");
          expect(x() > 7030 && x() < 7130 && player.boarded === null, "Missed the grotto");
        }
        return (upper ? "Glide and waterfall" : "Icicles and grotto") + " in " + tickCount + " ticks";
      }, destination);
      await page.evaluate(() => modalEl.click());
      await page.waitForFunction(id => levelId === id && cameFrom === "ice" && running,
        destination, {polling: 50, timeout: 15000});
      await page.evaluate(() => { tick(); draw(); });
      console.log(result + ". Loaded " + destination + ".");
    }
    if (errors.length) throw Error(errors.join("\n"));
  } finally {
    await browser.close();
  }
}
check().catch(err => { console.error(err); process.exitCode = 1; });
