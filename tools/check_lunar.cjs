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
      function captured(reason) {
        expect(endState===reason && !running && !modalEl.classList.contains("hidden"), "missing capture card");
      }
      // Two taps while sliding. Boost in midair over the fault, then
      // somersault off the flat stretch before the rotary cutter.
      function rampInputs(taps=[6070,7660]) {
        return () => {
          if (x()<taps[0] || !taps.length) return "rightdown";
          taps.shift();
          return "rightdownup";
        };
      }
      async function crossing(base, missCurtain = false) {
        const s = shared.lunar;
        // Release jump between takeoff and boost. Wait under an approaching
        // light, then travel flat on the X-ray belt, even when upside down.
        const taps = base ?
          [985,1185,1530,4400,5270,5600,6290,6445,8330,8620,10340,10540,10960,11070] :
          [813,1505,1772,9165,9635,10160,11180,11960,12400,12900,13580,14070,14670,15220];
        const pauses = base ?
          [[695,85],[1420,172],[3174,332],[6270,1],[8144,45],[10205,81]] :
          [[11850,92],[13500,20],[14620,115]];
        const ride=rampInputs();
        const stages = new Set(), points = new Set(), leaps=new Set();
        let drift = false, inverted = false, inspected = false;
        let launches=0, boosted=false, vaulted=false, closeup=false;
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
            input = ride();
          } else if (!base && px >= 16620) {
            input = "down";
          } else if (px >= taps[0]) {
            taps.shift();
            input = "rightup";
          }
          const flying=s.coast;
          step(input);
          if (!flying && s.coast && !s.flip) launches++;
          if (s.coast && s.plume && px>5690 && px<6660) boosted=true;
          if (s.flip && Math.abs(px-Lunar.cutter.x)<10) vaulted=true;
          if (s.scene==="discovery" && s.look>.95) closeup=true;
          if (savedSpot) points.add(savedSpot.spot[0]);
          if (s.support?.tide) drift = true;
          if(base) for(const l of s.lasers) {
            if(l.left!==5370 && l.left!==5720) continue;
            expect(l.on && !l.warning,"ceiling beam cycled off");
            if(Math.abs(x()-l.left)<3) {
              expect(player.lifted && player.y>l.bottom,"walked through the ceiling laser");
              leaps.add(l.left);
            }
          }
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
          expect(leaps.size===2,"missed an inverted leap");
          expect(inspected && inverted && s.locks.every(p => p.charge === 36), "skipped security");
          expect(stages.has("resonance") && s.drop > 250, "missed ore lift");
        } else {
          expect(launches===3 && boosted && vaulted && s.finds===7 && closeup, "missed ramp challenge, sample or close-up");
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
      // Make just the first delivery. Walk into the next explorer, then
      // start at the crest with no run-up or speed left over from bowl one.
      const first = [813,1505,1772];
      for (let t=0;t<1400 && !endState;t++) {
        if (x()>=first[0]) {first.shift();step("rightup");}
        else step(x()>2660 && x()<4590 ? "rightdown" : "right");
      }
      expect(endState==="pursued" && shared.lunar.finds===1 && shared.lunar.explorers[1].travel>50,"no chase in second bowl");
      await proceed("moon");
      expect(x()===4700 && shared.lunar.finds===1,"lost first delivery");
      for (let t=0;t<600 && !endState && x()<7000;t++) step("rightdown");
      captured("pit");
      expect(shared.lunar.finds===3,"missed second sample before short jump");
      await proceed("moon");
      expect(x()===4700 && shared.lunar.finds===3,"fault retry lost the second seam");
      const noVault=rampInputs([6070]);
      for (let t=0;t<600 && !endState && x()<8400;t++) step(noVault());
      captured("clipped");
      await proceed("moon");
      expect(x()===7000 && shared.lunar.finds===7,"cutter retry lost third seam");
      const vault=rampInputs([7660]);
      for (let t=0;t<600 && x()<8900 && !endState;t++) step(vault());
      expect(!endState && x()>=8900 && shared.lunar.finds===7,"could not launch from checkpoint");
      await startLevel("moon");
      opening();
      expect(!shared.lunar.finds,"old samples survived a fresh start");
      // A walker is spotted before reaching the seam. Even a blue stone
      // cannot turn contact with an angry surveyor into a free pass.
      for (const detour of [false,true]) {
        const jumps = detour ? [813,1505,1772,2300,2490] : [813,1505,1772];
        const s=shared.lunar, e=s.explorers[0];
        let notice;
        for(let i=0;i<950 && !endState && x()<4000;i++){
          if(x()>=jumps[0]){jumps.shift();step("rightup");}
          else step("right");
          if(e.chase===1) notice=x();
        }
        captured("pursued");
        expect(notice<e.site-180 && e.x<e.site && x()<e.x && !s.finds && !s.alarm,"explorer stopped at ore");
        expect(s.shields===Number(detour) && !s.guard,"shield blocked explorer contact");
        await startLevel("moon");
        opening();
      }
      // An alerted explorer overtakes a retreating runner, follows a
      // jump into the air, and keeps closing when Momo flattens too soon.
      for (const escape of ["left","rightup","down"]) {
        const taps=[813,1505,1772];
        const e=shared.lunar.explorers[0];
        for (let i=0;i<900 && !endState;i++) {
          if (e.chase) step(escape);
          else if (x()>=taps[0]) {taps.shift();step("rightup");}
          else step("right");
        }
        captured("pursued");
        expect(e.chase>0 && !e.found,"evaded active explorer");
        if (escape==="left") expect(e.x<e.p.crest && e.stepSpeed>level.player.speed,"failed to run uphill");
        if (escape==="rightup") expect(e.lift>55 && !onGround(player),"missed aerial interception");
        await startLevel("moon");
        opening();
      }
      // An immediate slide at first sight can still save the day.
      const late=[813,1505,1772], explorer=shared.lunar.explorers[0];
      for(let i=0;i<950 && !endState && x()<3650;i++) {
        if(x()>=late[0]) {late.shift();step("rightup");}
        else step(explorer.chase || explorer.found ? "rightdown" : "right");
      }
      expect(!endState && explorer.travel>50 && explorer.found && !explorer.chase && x()>explorer.x,"late slide failed");
      await startLevel("moon");
      opening();
      // Take a high detour, then time a direct hit from the drill. The
      // resulting shield must still allow capture by the first patrol.
      const boost=[813,1505,1772,2300,2490,9165,9635,10160,11180,11960];
      const ride=rampInputs();
      let wait=54, deflected=false;
      for(let i=0;i<2700 && !endState;i++) {
        if(!shared.lunar.scene && x()>=10900 && wait>0) {wait--;step("down");}
        else if(x()>=boost[0]) {boost.shift();step("rightup");}
        else step(x()>2660 && x()<8730 ? ride() : "right");
        if(shared.lunar.guard && Math.abs(x()-11745)<45) deflected=true;
      }
      captured("netted");
      expect(deflected && shared.lunar.guard && !shared.lunar.shields,"drill shield or contact override failed");
      await startLevel("moon");
      opening();
      const surface = await crossing(false);
      await proceed("moonBase");
      expect(shared.lunar.finds===7 && shared.lunar.scene==="arrival","lost tube or cargo at the airlock");
      opening();
      for (let t=0; t<155 && !endState; t++) step("right");
      expect(endState === "spotted", "walked through camera");
      await proceed("moonBase");
      for (let t=0; t<445; t++) step();
      expect(x() === 590 && !endState && !anyScripted(), "unsafe checkpoint");
      // Stay below the catwalk to meet the rookie outside both beams.
      // Neither walking nor hiding buys an extra tick of contact.
      for (const hide of [false,true]) {
        await startLevel("moonBase");
        opening();
        const rookie=shared.lunar.staff[0], jumps=[985,1260];
        let pause=85;
        for(let t=0;t<500 && !endState;t++) {
          if(x()>=695 && pause>0) {pause--;step("down");}
          else if(x()>=jumps[0]) {jumps.shift();step("rightup");}
          else step(hide && x()>1420 ? "down" : "right");
          if(x()>1300) expect(!shared.lunar.alarm,"rookie started the scanner meter");
          if(Lunar.touches(rookie.role,rookie.x,rookie.y)) captured("netted");
        }
        captured("netted");
        expect(player.hidden===hide && x()<rookie.x,"walked through a rookie");
      }
      await startLevel("moonBase");
      opening();
      // The wall cannot be jumped. Check the first wrong fork and the
      // loss card even while holding Down. A retry must reset the chase.
      const s=shared.lunar;
      const jumps=[985,1185,1530], waits=[[695,85],[1420,172]];
      for(let i=0; i<1100 && x()<2635 && !endState; i++) {
        if(waits.length && x()>=waits[0][0]) {
          step("down");
          if(!--waits[0][1]) waits.shift();
        } else if(x()>=jumps[0]) {jumps.shift();step("rightup");}
        else step("right");
      }
      step("rightup");
      for(let t=0;t<32;t++) step("right");
      expect(!endState && x()<s.rooms[0].gate,"bypassed partition");
      for(let t=0;t<80 && x()>2431 && !endState;t++) step("left");
      for(let t=0;t<160 && s.scene!=="vat";t++) step("down");
      expect(s.scene==="vat" && s.ride.path.exit===717,"failed specimen delivery");
      for(let t=0;t<130 && !endState;t++) step("down");
      expect(endState==="bottled" && !s.rooms[0].done && !running && !modalEl.classList.contains("hidden"),"missing vat loss");
      await proceed("moonBase");
      expect(x()===2270 && !shared.lunar.rooms[0].chase && !anyScripted(),"missed local retry");
      const retry=shared.lunar.rooms[0];
      for(let t=0;t<180;t++) {
        step("down");
        expect(!endState && !retry.scientist.travel,"assistant released too early");
        if(t===65) {
          const u=retry.left+retry.scientist.x-shared.lunar.camera;
          expect(u>=55 && u<VIEW_W-55,"assistant outside camera");
          draw();
        }
      }
      for(let t=0;t<170 && !endState;t++) step("down");
      captured("pursued");
      expect(retry.scientist.travel>0,"captured through the shutter");
      expect(!shared.lunar.alarm,"assistant started the scanner meter");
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
