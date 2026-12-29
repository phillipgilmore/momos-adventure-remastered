// Run against a served remaster with Playwright. The two full crossings
// use only the movement keys, with the animation clock advanced by hand.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if (r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const results=await page.evaluate(async()=>{
      const report=[], ledges=new Set(), startled=new Set();
      const original=PictureCue.show;
      PictureCue.show=()=>{throw Error("A tutorial cue survived in Volcano");};
      let wishes=0, memories=0;
      const x=()=>player.x+player.w/2, y=()=>player.y+player.h;
      const standing=()=>player.downwardForce>=0 && onGround(player);
      const expect=(ok,msg)=>{
        if (!ok) throw Error(msg+" at tick "+tickCount+" ("+x()+", "+y()+") "+(endState || ""));
      };
      async function start(retry=false) {
        await startLevel("volcano",retry);
        expect(running && level.caldera,"Level failed to load");
        wishes=memories=0;
        draw();
      }
      function step(input="") {
        for (const k of Object.keys(keys)) keys[k]=input.includes(k);
        const s=shared.volcano, previous=s.scene;
        tick();
        if (previous!==s.scene) {
          if (s.scene==="wish") wishes++;
          if (s.scene==="memory") memories++;
          draw();
        }
        if (tickCount%49===0) draw();
        if (shared.volcano.trip) {
          expect(player.hidden && player.action==="hide","Passenger lost the pillow pose");
          if (shared.volcano.trip==="herd") {
            enemies.slice(0,2).forEach(e=>{if (e.phase==="recover" && e.y<400) startled.add(e);});
          }
        } else if (standing()) {
          const floors=level.caldera.clouds.concat(level.caldera.crowns);
          floors.forEach(([l,r,h])=>{
            if (x()>=l && x()<r && Math.abs(y()-h)<=5) ledges.add(l);
          });
        }
      }
      function wait(n,input="") {
        for (let i=0;i<n && !endState;i++) step(input);
      }
      function until(test,input="") {
        for (let i=0;i<600 && !endState && !test();i++) step(input);
        expect(test(),"Could not complete movement");
      }
      const go=target=>until(()=>x()>=target,"right");
      function jump(target) {
        until(standing,"right");
        step("rightup");
        expect(player.downwardForce<0,"No lift");
        for(let i=0;i<155 && !standing() && !endState;i++) step(x()<target?"right":"");
        expect(standing() && !endState,"Missed landing");
      }
      function board(which) {
        until(()=>shared.volcano.trip===which,"down");
        draw();
        until(()=>!Volcano.carrying()); // Release Down immediately after pickup.
        expect(standing(),"Unsafe dismount");
        if (which==="herd") {
          expect(x()===level.caldera.herd.landing && shared.volcano.scene==="memory","Missing recognition on the far bank");
          expect(enemies.slice(0,2).every(e=>e.gone),"The stampede missed a patrol");
          expect(savedSpot.spot===level.checkpoints[0],"No safe landing checkpoint");
          until(()=>!shared.volcano.scene);
          expect(memories===1 && wishes===1,"Wrong number of revelations");
        }
      }
      function afterSplash(index) {
        const {offset,period}=shared.volcano.vents[index];
        until(()=>(tickCount+offset)%period===85);
      }

      await start();
      const meadow=LEVELS.meadow;
      for (const e of enemies.filter(e=>e.kind.sprite==="rookie")) {
        const scale=player.h/meadow.player.h;
        expect(Math.abs(e.w+2*e.pad.side-meadow.rookieFrame.w*scale)<1 &&
          Math.abs(e.h+e.pad.top-meadow.rookieFrame.h*scale)<1,"Rookie scale drifted from Meadow");
        expect(e.pad.bottom===0 && e.w===40 && e.h===40,"Moved the boots or changed the catch box");
      }
      expect(enemies.every(e=>e.x>VIEW_W),"Patrol visible from start");
      until(()=>shared.volcano.scene==="jostle","right");
      expect(wishes===1 && !memories,"Missing guess or premature memory");
      until(()=>!shared.volcano.scene);
      expect(standing() && x()<level.caldera.herd.gate && !endState,"Walking got through the herd");
      step("rightup");
      until(()=>shared.volcano.scene==="buck","right");
      until(()=>!shared.volcano.scene,"right");
      expect(x()<170 && standing() && !endState && !savedSpot,"Jump should bounce back safely");
      go(450);
      expect(wishes===1 && !memories,"Replayed the guess on a second approach");
      board("herd");
      report.push("Walking rebuffed, jumping bounced, one wish and one memory");
      await start();
      go(194);
      step("rightup");
      until(()=>shared.volcano.scene==="wish","right");
      expect(x()>level.caldera.herd.shelter && x()<=level.caldera.herd.gate && standing(),
        "An early jump stopped in midair");
      until(()=>!shared.volcano.scene);
      wait(12,"down");
      step();
      expect(!Volcano.carrying() && !shared.volcano.wait,"A brief hide started the ride");
      board("herd");
      go(2490);
      until(()=>tickCount%shared.volcano.vents[0].period===177);
      step("rightup");
      wait(60,"right");
      expect(endState==="pit" && y()<330,"Missed a direct hit from a rising glob");
      await start(true);
      wait(15);
      expect(standing() && x()===level.caldera.herd.landing && !wishes && !memories && shared.volcano.herdDone,"Lost the checkpoint");
      afterSplash(0);
      wait(80,"right");
      expect(endState==="pit" && y()>=548,"Could walk on lava");
      report.push("Interrupted hide, glob, lava and checkpoint passed");

      for (const friends of [true,false]) {
        await start();
        startled.clear();
        ledges.clear();
        wait(35);
        go(friends?508:392);
        wait(17);
        board("herd");
        expect(startled.size===2,"The herd missed a Catcher");
        wait(18);
        go(2490);
        afterSplash(0);
        jump(2760);
        go(2760);
        jump(3016);
        go(3132);
        jump(3340);
        wait(16);
        go(3370);
        jump(3610);
        wait(9);
        if (friends) {
          go(level.caldera.nest[0]);
          wait(17);
          board("flight");
          expect(x()===level.caldera.roost,"Missed the chick's nest");
          wait(60);
          // Walk off the left branch, land below the nest, then get back up.
          until(()=>x()<=4770,"left");
          until(()=>y()>330);
          go(4850);
          until(standing);
          expect(y()>450,"Did not reach the forest floor");
          jump(level.caldera.roost);
          expect(y()<=level.caldera.crowns[0][2],"Could not jump back to the first tree");
        } else {
          go(4060);
          afterSplash(3);
          jump(4310);
          go(4358);
          jump(4580);
          go(4610);
          jump(4860);
          expect(!shared.volcano.flown && shared.volcano.herdDone,"Unwanted flight");
        }
        go(4930);
        jump(5198);
        go(5280);
        jump(5530);
        go(5586);
        jump(5748);
        expect(ledges.size===(friends?5:6),"Missed a cloud or treetop");
        until(()=>player.ride==="slide","right");
        expect(Crown.count()===1,"Leaf collected before sliding down the neck");
        until(()=>player.ride==="flung");
        expect(Crown.count()===2,"Tail launched Momo without the leaf");
        until(()=>endState==="win");
        expect(level.next==="ice" && savedSpot.spot===level.checkpoints.at(-1),"Lost the exit");
        report.push((friends?"Herd then pterosaur":"Herd then on foot")+" to the tail in "+tickCount+" ticks");
      }
      PictureCue.show=original;
      return report;
    });
    await page.evaluate(()=>modalEl.click());
    await page.waitForFunction(()=>levelId==="ice" && cameFrom==="volcano" && running,null,{polling:50,timeout:12000});
    await page.evaluate(()=>{tick(); draw();});
    if (errors.length) throw Error(errors.join("\n"));
    console.log(results.concat("Ice World loaded.").join("\n"));
  } finally {
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
