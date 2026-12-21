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
          [985,1260,1730,4400,5270,5600,6290,6445,8330,8620,10340,10540,10960,11070] :
          [813,1505,1772,9165,9635,10160,11180,11960,12400,12900,13580,14260,14670,15220];
        const pauses = base ?
          [[695,85],[1610,172],[3174,332],[6270,1],[8144,45],[10205,81]] :
          [[13500,20],[14620,115],[16110,81]];
        const stages = new Set(), points = new Set();
        let drift = false, inverted = false, inspected = false;
        let launches=0, closeup=false;
        for (let t = 0; t < 5500 && !endState; t++) {
          const px = x();
          let input = "right";
          if (s.scene) {
            stages.add(s.scene);
          } else if (pauses.length && px >= pauses[0][0]) {
            input = "down";
            if (--pauses[0][1] === 0) pauses.shift();
          } else if (base && s.rooms.some((r,i)=>!r.done && px>=r.left+[404,281,112][i])) {
            input="down";
          } else if (base && ((px > 3370 && px < 4190) || (!missCurtain && px > 9190 && px < 9640))) {
            input = "down";
          } else if (base && s.locks.some(p => p.charge < 36 && Math.abs(px-p.x)<44 && hoovesY(player) === p.y)) {
            input = "down";
          } else if (!base && px > 2660 && px < 8730) {
            input = "rightdown";
          } else if (!base && px >= 16620) {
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
          if (player.hidden && player.lifted && x()>9340 && x()<9550) inverted = true;
          if (player.hidden && !player.lifted && x()>3560 && x()<3930) inspected = true;
        }
        if (missCurtain) {
          expect(endState === "zapped" && s.locks[0].charge === 36, "missed the live curtain");
          await proceed("moonBase");
          const locks = shared.lunar.locks;
          expect(x() === 8850 && locks[0].charge === 36 && !locks[1].charge, "incorrect door state after retry");
          expect(shared.lunar.rooms.map(r=>+r.done).join("")==="110","lost tube progress after retry");
          return;
        }
        expect(endState === "win", "crossing failed");
        if (base) {
          expect(s.rooms.every(r=>r.done && r.chase>0),"skipped tubes or chase");
          expect(inspected && inverted && s.locks.every(p => p.charge === 36), "skipped security");
          expect(stages.has("resonance") && s.drop > 250, "missed ore lift");
        } else {
          expect(launches===3 && s.finds===7 && closeup, "missed crater launch, sample or close-up");
          expect(!s.collected && drift && stages.has("discovery") && stages.has("siphon") && s.reveal>=84, "missed surface beat");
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
      // Make just the first delivery. Run past the next seam, then
      // start at the crest with no run-up or speed left over from bowl one.
      const first = [813,1505,1772];
      for (let t=0;t<1400 && !endState;t++) {
        if (x()>=first[0]) {first.shift();step("rightup");}
        else step(x()>2660 && x()<4590 ? "rightdown" : "right");
      }
      expect(endState==="pursued" && shared.lunar.finds===1 && shared.lunar.explorers[1].travel>50,"no chase in second bowl");
      await proceed("moon");
      expect(x()===4700 && shared.lunar.finds===1,"lost first delivery");
      for (let t=0;t<600 && x()<8900 && !endState;t++) step("rightdown");
      expect(!endState && x()>=8900 && shared.lunar.finds===7,"could not launch from checkpoint");
      await startLevel("moon");
      opening();
      expect(!shared.lunar.finds,"old samples survived a fresh start");
      // A deliberate boost over the first crest earns a one-use save.
      // Compare with exactly the same run past intact ore at ground level.
      for (const detour of [false,true]) {
        const jumps = detour ? [813,1505,1772,2300,2490] : [813,1505,1772];
        let shielded=false;
        for(let i=0;i<950 && !endState && x()<4000;i++){
          if(x()>=jumps[0]){jumps.shift();step("rightup");}
          else step("right");
          if(shared.lunar.guard) shielded=true;
        }
        const s=shared.lunar;
        expect(!s.finds && s.explorers[0].travel>50,"no pursuit");
        if (detour) expect(!endState && shielded && s.collected===1 && !s.shields,"stone did not deflect the explorer");
        else expect(endState==="pursued" && !shielded,"walked through the explorer");
        await startLevel("moon");
        opening();
      }
      const surface = await crossing(false);
      await proceed("moonBase");
      expect(shared.lunar.finds===7 && shared.lunar.scene==="arrival","lost tube or cargo at the airlock");
      opening();
      for (let t=0; t<155 && !endState; t++) step("right");
      expect(endState === "spotted", "walked through camera");
      await proceed("moonBase");
      for (let t=0; t<445; t++) step();
      expect(x() === 590 && !endState && !anyScripted(), "unsafe checkpoint");
      await startLevel("moonBase");
      opening();
      // The wall cannot be jumped. Check the first wrong fork and the
      // loss card even while holding Down. A retry must reset the chase.
      const s=shared.lunar;
      const jumps=[985,1260,1730], waits=[[695,85],[1610,172]];
      for(let i=0; i<1100 && x()<2635 && !endState; i++) {
        if(waits.length && x()>=waits[0][0]) {
          step("down");
          if(!--waits[0][1]) waits.shift();
        } else if(x()>=jumps[0]) {jumps.shift();step("rightup");}
        else step("right");
      }
      step("rightup");
      for(let t=0;t<60;t++) step("right");
      expect(!endState && x()<s.rooms[0].gate,"bypassed partition");
      for(let t=0;t<80 && x()>2431 && !endState;t++) step("left");
      for(let t=0;t<160 && s.scene!=="vat";t++) step("down");
      expect(s.scene==="vat" && s.ride.path.exit===717,"failed specimen delivery");
      for(let t=0;t<130 && !endState;t++) step("down");
      expect(endState==="bottled" && !s.rooms[0].done && !running && !modalEl.classList.contains("hidden"),"missing vat loss");
      await proceed("moonBase");
      expect(x()===2270 && !shared.lunar.rooms[0].chase && !anyScripted(),"missed local retry");
      for(let t=0;t<350 && !endState;t++) step("down");
      expect(endState==="pursued","hiding stopped the lab pursuit");
      await proceed("moonBase");
      expect(x()===2270 && !shared.lunar.rooms[0].done,"missed pursuit retry");
      await startLevel("moonBase");
      opening();
      await crossing(true, true);
      await startLevel("moonBase");
      opening();
      expect(shared.lunar.locks.every(p => !p.charge), "fresh level retained old locks");
      const base = await crossing(true);
      expect(surface.checkpoints.length === 9 && base.checkpoints.length === 14, "missed a checkpoint");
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
