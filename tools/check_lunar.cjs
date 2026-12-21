// Run with the served remaster and Playwright. Each crossing uses the normal
// input booleans. Never set the clock, move a sprite or disarm a hazard.
const { chromium } = require("playwright");

async function check() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const results = await page.evaluate(async () => {
      const x = () => player.x + 28;
      const expect = (ok, reason) => {
        if (!ok) throw Error([levelId, reason, tickCount, x(), player.y, endState].join(" "));
      };
      const shots = new Set();
      function step(input = "") {
        const s = shared.lunar;
        for (const k of Object.keys(keys)) keys[k] = input.includes(k);
        tick();
        const frame = s.scene && s.scene + Math.floor(s.age / 50);
        if ((frame && !shots.has(frame)) || tickCount % 168 === 0) {
          draw();
          shots.add(frame);
        }
      }
      async function proceed(id) {
        modalEl.click();
        for (let n = 0; n < 400 && !running; n++) await new Promise(r => setTimeout(r, 10));
        expect(levelId === id && running && !endState, "failed transition to " + id);
      }
      function opening() {
        for (let i = 0; i < 300 && anyScripted(); i++) step();
        expect(!anyScripted() && onGround(player), "control returned away from ground");
      }
      async function crossing(base, missCurtain = false) {
        const s = shared.lunar;
        // Release jump between takeoff and boost. Wait under an approaching
        // light, then travel flat on the X-ray belt, even when upside down.
        const taps = base ?
          [985,1260,1730,3300,4170,4500,5190,5345,6130,6420,8140,8340,8760,8870] :
          [813,1505,1772,9165,9635,10160,11180,11960,12400,12900,13580,14260,14670,15030,15310];
        const pauses = base ?
          [[695,85],[1610,172],[3145,208],[5170,140],[9120,82]] :
          [[13500,20],[14620,115],[16110,81]];
        const stages = new Set(), points = new Set();
        let drift = false, charged = false, inverted = false, inspected = false;
        let launches=0, closeup=false;
        for (let t = 0; t < 4400 && !endState; t++) {
          const px = x();
          let input = "right";
          if (s.scene) stages.add(s.scene);
          else if (pauses.length && px >= pauses[0][0]) {
            input = "down";
            if (--pauses[0][1] === 0) pauses.shift();
          } else if (base && ((px > 2270 && px < 3090) || (!missCurtain && px > 6990 && px < 7440))) {
            input = "down";
          } else if (base && s.locks.some(p => p.charge < 36 && Math.abs(px-p.x)<44 && hoovesY(player) === p.y)) {
            input = "down";
          } else if (!base && px > 2660 && px < 8730) {
            input = "rightdown";
          } else if (!base && px >= 16530) {
            input = "down";
          } else if (px >= taps[0]) {
            taps.shift();
            input = "rightup";
          }
          const flying=s.coast;
          step(input);
          if (!flying && s.coast) launches++;
          if (s.scene==="discovery" && s.look>.95) closeup=true;
          if (savedSpot) points.add(savedSpot.spot[0]);
          if (s.support?.tide) drift = true;
          if (s.fired && s.stones.some(g => g.rest)) charged = true;
          if (player.hidden && player.lifted && x()>7140 && x()<7350) inverted = true;
          if (player.hidden && !player.lifted && x()>2460 && x()<2830) inspected = true;
        }
        if (missCurtain) {
          expect(endState === "zapped" && s.locks[0].charge === 36, "missed the live curtain");
          await proceed("moonBase");
          const locks = shared.lunar.locks;
          expect(x() === 6650 && locks[0].charge === 36 && !locks[1].charge, "incorrect door state after retry");
          return;
        }
        expect(endState === "win", "crossing failed");
        if (base) {
          expect(inspected && inverted && s.locks.every(p => p.charge === 36), "skipped security");
          expect(stages.has("resonance") && s.drop > 250, "missed ore lift");
        } else {
          expect(launches===3 && s.finds===7 && closeup, "missed crater launch, sample or close-up");
          expect(charged && drift && stages.has("discovery") && stages.has("dispatch"), "missed surface beat");
        }
        return {ticks:tickCount, checkpoints:[...points], scenes:[...stages]};
      }

      expect(LEVELS.ice.next === "moon", "incorrect rocket destination");
      await startLevel("moon");
      opening();
      step("rightup");
      for (let t=0; t<21; t++) step("right");
      const brakeAt = x();
      for (let t=0; t<45; t++) step("rightdown");
      expect(player.hidden && onGround(player) && x()-brakeAt < 35, "air brake missed the landing");
      for (let t=0; t<218 && !endState; t++) step("right");
      expect(endState === "pit", "walked over first crater");
      await proceed("moon");
      expect(!anyScripted() && onGround(player), "replayed landing on retry");
      await startLevel("moon");
      opening();
      // Make just the first delivery. Miss the second takeoff, then
      // start at the crest with no run-up or speed left over from bowl one.
      const first = [813,1505,1772];
      for (let t=0;t<1400 && !endState;t++) {
        if (x()>=first[0]) {first.shift();step("rightup");}
        else step(x()>2660 && x()<4590 ? "rightdown" : "right");
      }
      expect(endState==="pit" && shared.lunar.finds===1,"missed second gap");
      await proceed("moon");
      expect(x()===4700 && shared.lunar.finds===1,"lost first delivery");
      for (let t=0;t<600 && x()<8900 && !endState;t++) step("rightdown");
      expect(!endState && x()>=8900 && shared.lunar.finds===7,"could not launch from checkpoint");
      await startLevel("moon");
      opening();
      expect(!shared.lunar.finds,"old samples survived a fresh start");
      // The craters are also traversable with ordinary jumps and suit boosts.
      const leaps = [813,1505,1772,4060,5970,6270,8130,8440];
      for (let t=0;t<1850 && x()<9080 && !endState;t++) {
        if (x()>=leaps[0]) {leaps.shift();step("rightup");}
        else step("right");
      }
      expect(!endState && x()>=9080 && !shared.lunar.finds && onGround(player),"jump-only crater route failed");
      await startLevel("moon");
      opening();
      const surface = await crossing(false);
      await proceed("moonBase");
      expect(shared.lunar.finds===7,"lost cargo at the airlock");
      opening();
      for (let t=0; t<155 && !endState; t++) step("right");
      expect(endState === "spotted", "walked through camera");
      await proceed("moonBase");
      for (let t=0; t<445; t++) step();
      expect(x() === 590 && !endState && !anyScripted(), "unsafe checkpoint");
      await startLevel("moonBase");
      opening();
      await crossing(true, true);
      await startLevel("moonBase");
      opening();
      expect(shared.lunar.locks.every(p => !p.charge), "fresh level retained old locks");
      const base = await crossing(true);
      expect(surface.checkpoints.length === 9 && base.checkpoints.length === 8, "missed a checkpoint");
      await proceed("ruby");
      draw();
      expect(cameFrom === "moonBase" && level.player.outfit === "miner", "bad handoff to Ruby");
      return {surface, base, destination:levelId};
    });
    if (errors.length) throw Error(errors.join("\n"));
    console.log(results);
  } finally { await browser.close(); }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
