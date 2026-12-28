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
        const ice = () => shared.glacier;
        const grounded = () => !ice().scene && !ice().event && !player.downwardForce && onGround(player);
        function expect(ok, message) {
          if (!ok) throw Error(message + " at tick " + tickCount + ", x=" + Math.round(x()) +
            ", feet=" + Math.round(feet()) + ", result=" + endState);
        }
        expect(levelId === "ice" && running, "Could not start Ice World");
        const sleeping = () => enemies.filter(e => e.asleep).length;
        const patrol = () => shared.glacier.crew.filter(e => e.kind === ENEMIES.rookie);
        const warden = () => shared.wardens[1];
        const scout = () => enemies.find(e => e.kind === ENEMIES.snowScout);
        expect(sleeping() === 3 && !savedSpot, "Bad starting state");
        expect(shared.wardens.length === 2 && patrol().length === 2, "Missing launch guards");
        // Look at the same patch of sky twice, excluding snow and camera motion.
        function sky() {
          IceWorld.landscape({x: 10500, y: 0, w: VIEW_W, h: VIEW_H});
          return ctx.getImageData(590, 40, 360, 120).data;
        }
        let upside = false;
        const scenes = [];
        let freeze;
        let sawWindow = false, lifted = false, parting = false, warned = false, rallied = false;
        function step(input) {
          for (const key of Object.keys(keys)) keys[key] = input.includes(key);
          tick();
          const s = shared.glacier;
          if (s.scene) {
            if (!s.age) {
              scenes.push(s.lesson + "/" + s.scene);
              freeze = [x(),feet(),tickCount-s.pausedTicks];
            }
            expect(x() === freeze[0] && feet() === freeze[1] && tickCount-s.pausedTicks === freeze[2],
              "Movement or ice advanced during a close-up");
            if (s.age === 122) {
              expect(IceWorld.zoom() > 2, "Missing close-up");
              draw();
            }
          }
          if (s.event === "loop" && feet() < 190 && !upside) {
            upside = true;
            draw();
          }
          if (upper) expect(!shared.glacier.slide, "Ski jump triggered the secret exit");
          if (route !== "retry") expect(sleeping() === 3, "Woke a Sleeper on the quiet route");
          if (tickCount % 60 === 0) draw();
          if (player.boarded === null) {
            expect(IceWorld.aperture() === 0, "Opened roof on approach");
            if (x() > 13100 && feet() < 0 && !endState) {
              const view = {x: x()-378, w: VIEW_W, h: VIEW_H};
              IceWorld.camera(view);
              expect(feet()-view.y >= 60 && feet()-view.y <= VIEW_H, "Climber out of view");
            }
            if (warden().call && patrol().every(e => grabwellRally(e) === warden())) rallied = true;
            if (x() > 8200 && x() < 9800 && feet() === level.icicles.floor &&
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
        }
        function until(test, input) {
          const start = tickCount;
          while (!test() && !endState && tickCount - start < 1200) step(input);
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
        expect(ice().event === "arrival", "Missing snow landing");
        hold("", 40);
        expect(ice().puffs.length && feet() === IceRun.start.y, "Missed entrance drift");
        expect(ice().props.filter(p => p.kind === "rock").every(p =>
          cellAt(p.x,p.y) === ICE && cellAt(p.x-20,p.y) !== cellAt(p.x+20,p.y)),
          "Stone zebra off the slope");
        until(grounded, "");
        if (route === "retry") {
          for (const jumpOff of [false, true]) {
            if (jumpOff) {
              until(() => x() <= -7780, "left");
              step("leftup");
              expect(player.downwardForce < 0, "Missed cliff jump");
            }
            until(() => player.downwardForce > 0, "left");
            const peak = tickCount;
            until(() => feet() >= IceRun.water.cliff, "left");
            expect(endState === "pit" && !modalEl.classList.contains("hidden"), "Late cliff loss");
            expect(tickCount - peak <= (jumpOff ? 48 : 20), "Slow cliff fall");
            await retry(IceRun.start.x, IceRun.start.y);
          }
          go(-7070);
          for (const input of ["down","right"]) {
            until(() => ice().event === "snowback", input);
            expect(ice().props[0].broken && !endState && !savedSpot && !ice().powderDone,
              "Practice cost a life or awarded the memory early");
            if (input === "right") expect(feet() >= IceRun.practice.bed-12, "Missed the soft landing");
            until(grounded, "");
            expect(x() === IceRun.practice.reset && !ice().props[0].broken && IceWorld.reacting(),
              "Practice did not reset the zebra and return Momo to the lip");
          }
          jump(-7130);
          until(() => ice().event === "snowback", "right");
          expect(!ice().props[0].broken && scenes.length===1, "Jumping over the zebra earned the memory");
          until(grounded, "");
        }
        jump(-6635);
        until(() => ice().scene === "memory", "right");
        expect(ice().props.filter(p => p.broken).length === 1 && scenes.join() === "snow/wish,snow/memory",
          "The first landing should earn the memory after one zebra");
        jump(-3570);
        expect(player.speed > 11 && ice().props.slice(0,4).every(p => p.broken), "Lost the powder run");
        if (route === "retry") {
          until(() => ice().event === "bump", "right");
          hold("", 35);
          draw();
          until(() => endState === "bumped", "");
          await retry(-2640, -380);
          expect(ice().powderDone, "Forgot the powder memory");
          jump(-1730,-600,890,2130,3860,4770);
          until(() => endState === "caught", "right");
          expect(IceRun.contact(scout()), "Missed scout capture");
          await retry(5605,525);
          go(5850);
          hold("down", 100);
          expect(player.hidden && scout().hop && x() > scout().x, "Scout didn't overshoot");
          jump(6710);
        } else {
          jump(-1730,-600,890,2130,3860,4770,5800,6710);
        }
        go(7370);
        expect(scout().gone && ice().powderDone && scenes.join() === "snow/wish,snow/memory", "Wrong powder lesson");
        if (route === "retry") {
          go(8330);
          until(() => endState === "pit", "down");
          expect(warned && ice().passengerAt !== null, "Missed tunnel warning");
          await retry(7360,470);
          jump(7470,7730,8020);
          until(() => sleeping() === 0, "right");
          expect(ice().beats.some(b => b.thump) && ice().sleepers.every(e => e.pursuit), "Missing sprint alarm");
          until(() => endState === "caught", "right");
          expect(x() < 9000, "Outran the patrol");
          await retry(8214,120);
          expect(IceWorld.reacting() && !ice().remembered, "Missing puzzled retry");
          go(8325);
          until(() => x() >= 8460, "");
          jump(8460);
          expect(sleeping() < 3, "Silent leap");
          until(() => endState === "caught", "right");
          await retry(8214,120);
          go(8325);
          until(() => x() >= 8440, "");
          hold("down", 31);
          const first = ice().sleepers[0];
          step("right");
          expect(first.pose === 1 && first.asleep && ice().beats.length, "First hoofbeat went unheard");
          hold("", 2);
          expect(first.pose === 0 && first.asleep, "One hoofbeat woke a Sleeper");
          for (let i=0; i<3; i++) {
            step("right");
            hold("", 2);
          }
          expect(!first.asleep && sleeping() === 2 && !first.pursuit, "Tiptoeing did not alert the nearby Sleeper");
          until(() => endState === "caught", "right");
          await retry(8214,120);
          until(() => x() < 7750, "left");
          go(8330);
          expect(ice().route === "tunnel", "Retry locked the fork");
          until(() => endState === "pit", "down");
          await retry(7360,470);
        }
        if (upper) {
          jump(7470,7730,8020);
          go(8325);
          expect(feet() < 200 && ice().beats.length && player.action === "run", "Missing noisy steps");
          hold("", 14);
          expect(player.action === "glide" && ice().tracks.length, "Missing quiet glide");
          until(() => x() >= 9850, "");
        } else {
          go(8000);
          hold("", 60);
          go(9810);
          expect(feet() === level.icicles.floor, "Missed the tunnel");
          expect(warned && ice().passengerAt !== null, "Missing passenger or warnings");
        }
        expect(sleeping() === 3, "Patrol still awake");
        jump(10160,10372,10560);
        const expected = upper ? "ridge/wish,ridge/memory" : "tunnel/wish,tunnel/memory";
        const previous = route === "retry" ? "tunnel/wish," : "";
        expect(scenes.join() === "snow/wish,snow/memory," + previous + expected &&
          ice().remembered && ice().crossed, "Wrong revelations " + scenes);
        expect(player.action === "up", "Snow jump used ski pose");

        if (upper) {
          if (route === "retry") {
            go(11500);
            const drop = tickCount;
            until(() => feet() >= IceRun.water.lake, "right");
            expect(endState === "pit" && !modalEl.classList.contains("hidden"), "Late lake loss");
            expect(tickCount - drop <= 18, "Slow fall from the ski jump");
            await retry(10700,250);
          }
          go(11280);
          expect(player.speed > 9 && player.action === "glide", "Slow ski approach");
          const before = sky();
          jump(11280);
          expect(player.action === "skiUp", "Missing ski takeoff");
          until(() => player.downwardForce > 0, "right");
          expect(player.action === "skiDown", "Lost the grin at the top of the jump");
          jump(12560);
          expect(upside && ice().looped && player.speed > 13, "Missed the loop");
          const after = sky();
          expect(after.some((v,i) => Math.abs(v-before[i]) > 20), "Aurora did not move");
          until(() => ice().event === "drift", "right");
          until(grounded, "");
          expect(ice().rested && !player.speed && feet() === 530, "Missed the snowbank");
          go(13840);
          let retriedSummit = false;
          for (let i=0; i<IceRun.shelves.length; i++) {
            const [u,h,w] = IceRun.shelves[i];
            const target = u+Math.min(w/2,82);
            const sign = target > x() ? 1 : -1;
            const dir = sign > 0 ? "right" : "left";
            until(() => grounded() && (target-x())*sign <= 145, dir);
            step(dir+"up");
            until(grounded, dir);
            hold("", 7);
            expect(feet() === h, "Missed waterfall shelf " + i);
            if ([8,12,16].includes(i)) expect(savedSpot.spot[2] === h-40, "Missed climb checkpoint");
            if (i === 18 && route === "retry" && !retriedSummit) {
              until(() => endState === "caught", "");
              expect(IceRun.contact(shared.wardens[0]), "Summit Warden stayed at his post");
              await retry(13294,-1603);
              retriedSummit = true;
              i = 16;
            }
          }
          expect(530-feet() >= 3*VIEW_H && shared.wardens[0].plodding, "Missing summit challenge");
          jump(13680);
          go(14354);
          if (route === "retry") {
            until(() => endState === "caught", "right");
            expect(patrol().some(IceRun.contact), "Rookie missed contact");
            await retry(14354,-1880);
            go(14680);
            hold("", 9);
            expect(!player.hidden && player.action === "stand" && !player.speed, "Automatic hide in bay");
            hold("down", 12);
            expect(player.hidden && patrol().every(e => e.searching), "Rookies saw through pillow");
            window.dispatchEvent(new Event("blur"));
            tick();
            expect(!keys.down && !player.hidden && player.action === "stand", "Stuck brake");
            until(() => warden().plodding, "down");
            expect(warden().seenTicks === 144 && player.hidden, "Warden did not take over");
            until(() => endState === "caught", "down");
            expect(rallied && IceRun.contact(warden()) && player.hidden, "Pillow fooled the Warden");
            await retry(14354,-1880);
            expect(!warden().call && !warden().plodding, "Warden still alerted after retry");
            rallied = false;
          }
          jump(14700,14982);
          until(() => player.boarded !== null, "right");
          expect(rallied && !player.hidden, "Warden did not call both Rookies");
          until(() => endState === "win", "");
          expect(modalTitle.textContent === MODALS.win.title, "Wrong rocket victory");
          expect(Crown.count() === 2, "Rocket picked up the hidden leaf");
          expect(sawWindow && parting && lifted, "Skipped the launch sequence");
        } else {
          go(10960);
          hold("down", 1);
          expect(player.action === "hide" && !player.hidden, "Lost the braking pose");
          hold("down", 53);
          go(11390);
          until(() => grounded() && feet() === 590, "left");
          expect(!ice().slide && x() > 11340, "Missed the lower shelf");
          until(() => ice().slide, "left");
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
          expect(x() > 11050 && x() < 11110 && player.boarded === null, "Missed the shaft");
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
