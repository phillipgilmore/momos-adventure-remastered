// Replay Ice World against a served remaster with Playwright. Only the clock
// is manual. Both routes and a checkpoint run use ordinary inputs.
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

    for (const route of ["lavaCave", "moon", "retry"]) {
      const destination = route === "lavaCave" ? route : "moon";
      const result = await page.evaluate(async route => {
        const upper = route !== "lavaCave";
        await startLevel("ice");
        const x = () => player.x + player.w / 2;
        const feet = () => player.y + player.h;
        const grounded = () => player.downwardForce >= 0 && onGround(player);
        function expect(ok, message) {
          if (!ok) throw Error(message + " at tick " + tickCount + ", x=" + Math.round(x()) +
            ", feet=" + Math.round(feet()) + ", result=" + endState);
        }
        expect(levelId === "ice" && running, "Could not start Ice World");
        const sleeping = () => enemies.filter(e => e.asleep).length;
        const patrol = () => shared.glacier.crew.filter(e => e.kind === ENEMIES.rookie);
        const warden = () => shared.wardens[0];
        expect(sleeping() === 3 && !savedSpot, "Bad starting state");
        expect(shared.wardens.length === 1 && patrol().length === 2, "Missing launch guards");
        // Look at the same patch of sky twice, excluding snow and camera motion.
        function sky() {
          IceWorld.landscape({x: 6500, y: 0, w: VIEW_W, h: VIEW_H});
          return ctx.getImageData(590, 40, 360, 120).data;
        }
        const landings = new Set();
        const scenes = [];
        let freeze;
        let sawWindow = false, lifted = false, parting = false, warned = false, rallied = false;
        function step(input) {
          for (const key of Object.keys(keys)) keys[key] = input.includes(key);
          tick();
          const s = shared.glacier;
          if (s.scene) {
            if (!s.age) {
              scenes.push(s.route + "/" + s.scene);
              freeze = [x(),feet(),tickCount-s.pausedTicks];
            }
            expect(x() === freeze[0] && feet() === freeze[1] && tickCount-s.pausedTicks === freeze[2],
              "Movement or ice advanced during a close-up");
            if (s.age === 122) {
              expect(IceWorld.zoom() > 2, "Missing close-up");
              draw();
            }
          }
          if (upper) expect(!shared.glacier.slide, "Ski jump triggered the secret exit");
          if (route !== "retry") expect(sleeping() === 3, "Woke a Sleeper on the quiet route");
          if (tickCount % 60 === 0) draw();
          if (player.boarded === null) {
            expect(IceWorld.aperture() === 0, "Opened roof on approach");
            expect(feet() + IceWorld.headroom() >= 60, "Jumped out of view");
            if (warden().call && patrol().every(e => grabwellRally(e) === warden())) rallied = true;
            if (x() > 4200 && x() < 5800 && feet() === level.icicles.floor &&
                level.icicles.rows.some(row => icicleNow(row).warning > 0 && Math.abs(row[0]-x()) < 180)) {
              warned = true;
            }
          } else {
            const age = tickCount - player.boarded;
            const open = IceWorld.aperture();
            if (age <= LAUNCH.light) expect(open === 0, "Showed Moon before ignition");
            if (age >= LAUNCH.lift) expect(open === 1, "Rocket hit the doors");
            if (age === LAUNCH.light + 20) {
              expect(patrol().every(e => e.pose === 3), "Missed the hat fumble");
              expect(shared.glacier.crew.every(e => Math.abs(e.x + e.w/2 - x()) > 100), "Guard in exhaust");
            }
            if (open > 0 && open < 1) parting = true;
            if (age === LAUNCH.face) {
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
          while (!test() && !endState && tickCount - start < 850) step(input);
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
        async function retry(at, height) {
          modalEl.click();
          for (let i = 0; i < 200 && !running; i++) await new Promise(resolve => setTimeout(resolve, 25));
          expect(running && tickCount === 0 && x() === at && feet() === height, "Wrong retry");
          expect(grounded() && player.speed === 0 && sleeping() === 3, "Unsafe retry");
          expect(!player.skiing && player.action === "stand", "Still skiing after retry");
          expect(!shared.glacier.scene && !shared.glacier.tracks.length && !shared.glacier.beats.length,
            "Retry kept an old scene or sound");
          draw();
        }
        jump(1580, 2640, 3120); // First gap, Catcher in the bowl, second gap.
        if (route === "retry") {
          until(() => endState === "pit", "right");
          expect(warned && x() > 4650 && x() < 4800, "Missed second icicle group");
          await retry(3360, 470);
          expect(scenes.join() === "tunnel/wish", "Tunnel failure earned a memory");
          go(4330);
          until(() => endState === "pit", "down");
          expect(player.hidden && scenes.length === 1, "Pillow protected Momo or repeated her wish");
          await retry(3360, 470);
          jump(3470, 3730, 4020);
          go(4340);
          const sleepers = enemies.filter(e => e.kind === ENEMIES.sleeper);
          const first = sleepers[0];
          await Promise.all([...first.left, ...first.right].map(image => image.decode()));
          expect(first.asleep && first.pose === 0, "Sleeper missed nap");
          until(() => first.asleep && first.pose === 1, "right");
          draw();
          hold("", 2);
          expect(first.asleep && first.pose === 0, "Sleeper stayed alert after a single hoofbeat");
          until(() => !first.asleep, "right");
          expect(first.pose === 2, "Missing startled pose");
          until(() => first.pose === 3, "right");
          draw();
          until(() => endState === "caught", "right");
          expect(sleeping() === 0, "Noise did not wake the patrol");
          for (const e of sleepers) {
            for (const side of ["left", "right"]) {
              expect(e[side].length === 6 && SPRITES.sleeper[side].every((path,i) =>
                e[side][i] === spriteImages[path] && !SPRITES.rookie[side].includes(path)), "Lost winter outfit during chase");
            }
          }
          await retry(4214, 120);
          expect(IceWorld.reacting() && !shared.glacier.remembered, "Missing puzzled retry on snow");
          jump(4460);
          expect(shared.glacier.startled === tickCount && sleeping() === 2, "Leapfrog went unheard");
          until(() => endState === "caught", "right");
          await retry(4214, 120);
          // It must also be possible to change routes after waking the patrol.
          until(() => x() < 3750, "left");
          go(4330);
          expect(shared.glacier.route === "tunnel", "Crest retry locked the fork");
          until(() => endState === "pit", "down");
          await retry(3360, 470);
        }
        if (upper) {
          jump(3470, 3730, 4020);
          go(4380);
          expect(feet() < 200, "Missed the upper ramp");
          expect(shared.glacier.beats.length && player.action === "run", "Missing noisy steps");
          if (route === "retry") {
            // Wake the first Sleeper, then slide away from the last hoofbeat.
            const first = enemies.find(e => e.kind === ENEMIES.sleeper);
            until(() => !first.asleep, "right");
            const soundX = first.soundX;
            hold("", level.sleeper.windup + 10);
            expect(Math.abs(first.speed) > level.player.speed, "Sleeper could not outrun a trot");
            expect(first.soundX === soundX && player.x > soundX, "Sleeper tracked a silent glide");
            until(() => first.asleep, "");
            expect(first.pose === 0 && !first.speed && tickCount - first.heardAt === level.sleeper.sleepAfter,
              "Sleeper did not settle after losing the trail");
            until(() => x() > 5850, "");
          } else {
            hold("", 10);
            expect(player.action === "glide" && shared.glacier.tracks.length, "Missing quiet glide past the Sleepers");
            hold("", 261);
          }
          expect(x() > 5850 && feet() < 600, "Lost momentum on the glide");
        } else {
          go(4000);
          hold("", 94); // Wait on snow before entering the falling icicles.
          go(5810);
          expect(feet() === level.icicles.floor, "Missed the tunnel");
          expect(warned && shared.glacier.passengerAt !== null, "Missing passenger or warnings");
        }
        expect(sleeping() === 3, "Sleeper still chasing at the end of the glacier");
        jump(6160, 6372, 6560);
        const expected = upper ? "ridge/wish,ridge/memory" : "tunnel/wish,tunnel/memory";
        expect(scenes.join() === (route === "retry" ? "tunnel/wish," : "") + expected &&
          shared.glacier.remembered && shared.glacier.crossed, "Wrong revelation " + scenes);
        expect(player.action === "up", "Snow jump used the ski pose");

        if (upper) {
          if (route === "retry") {
            jump(7300, 8140, 8760, 9415);
            until(() => endState === "pit", "right");
            expect(x() > 9440, "Did not reach the falls");
            await retry(6700, 250);
            landings.clear();
          }
          go(7300);
          expect(player.speed > 9, "Too slow for the ski jump");
          expect(player.action === "glide", "Lost the grin going downhill with Right held");
          const before = sky();
          jump(7300);
          expect(player.action === "skiUp", "Missing ski takeoff");
          until(() => player.downwardForce > 0, "right");
          expect(player.action === "skiDown", "Lost the grin at the top of the jump");
          until(() => player.downwardForce === 0, "right");
          expect(player.action === "glide", "Missing glide on landing");
          jump(8140, 8760, 9415);
          const after = sky();
          expect(after.some((v,i) => Math.abs(v-before[i]) > 20), "Aurora did not move");
          go(9480);
          hold("left", 20); // Check her speed in midair to land on the first shelf.
          jump(9560, 9780, 9990, 10190, 10700);
          if (route === "retry") {
            until(() => endState === "caught", "right");
            expect(rallied && warden().plodding && touching(warden(), player), "Missed the Warden");
            await retry(10354, 220);
            expect(!warden().call && !warden().plodding, "Warden still alerted after retry");
            rallied = false;
            jump(10700);
          }
          jump(11000);
          until(() => player.boarded !== null, "right");
          expect(rallied, "Warden did not call both Rookies");
          until(() => endState === "win", "");
          expect(modalTitle.textContent === MODALS.win.title, "Wrong rocket victory");
          expect(Crown.count() === 2, "Rocket picked up the hidden leaf");
          expect(landings.size === 4, "Skipped a waterfall ledge");
          expect(sawWindow && parting && lifted, "Skipped the launch sequence");
        } else {
          go(6960);
          hold("down", 1);
          expect(player.action === "hide" && !player.hidden, "Lost the braking pose");
          hold("down", 53);
          go(7390);
          until(() => grounded() && feet() === 590, "left");
          expect(!shared.glacier.slide && x() > 7340, "Missed the lower shelf");
          until(() => shared.glacier.slide, "left");
          const slide = shared.glacier.slide;
          expect(slide.angle === 0 && music.paused, "Missing pause before the break");
          // Try to turn, jump and brake against the slide.
          hold("rightup", 60);
          draw();
          expect(slide.angle > 0 && x() < slide.from && feet() > 590 && player.action === "hide",
            "Momo missed the collapsing ice");
          expect(Crown.count() === 2, "Cracks alone collected the leaf");
          until(() => player.y > VIEW_H + 20, "down");
          expect(Crown.count() === 3, "Missed the leaf on the way into the shaft");
          expect(x() > 7050 && x() < 7110 && player.boarded === null, "Missed the shaft");
          hold("right", 59);
          draw();
          expect(modalEl.classList.contains("hidden") && music.paused && stinger.paused,
            "Interrupted the silent beat after the fall");
          until(() => endState === "blue", "");
          expect(tickCount - slide.start === 162 && modalTitle.textContent === level.secretWin.title &&
            stinger.src.endsWith("/Win1.m4a"), "Missing secret victory");
        }
        if (route === "retry") return "Recovered from icicles, sleepers, a fall and the launch patrol";
        return (upper ? "Glide and waterfall" : "Icicles and grotto") + " in " + tickCount + " ticks";
      }, route);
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
