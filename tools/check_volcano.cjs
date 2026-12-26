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
      const x=()=>player.x+player.w/2, y=()=>player.y+player.h;
      const standing=()=>player.downwardForce>=0 && onGround(player);
      const expect=(ok,msg)=>{
        if (!ok) throw Error(msg+" at tick "+tickCount+" ("+x()+", "+y()+") "+(endState || ""));
      };
      async function start(retry=false) {
        await startLevel("volcano",retry);
        expect(running && level.caldera,"Level failed to load");
        draw();
      }
      function step(input="") {
        for (const k of Object.keys(keys)) keys[k]=input.includes(k);
        tick();
        if (tickCount%60===0) draw();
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
        for (let i=0;i<360 && !endState && !test();i++) step(input);
        expect(test(),"Could not complete movement");
      }
      const go=target=>until(()=>x()>=target,"right");
      function jump(target) {
        until(standing,"right");
        step("rightup");
        expect(player.downwardForce<0,"No lift");
        while (!standing() && !endState && tickCount<2400) step(x()<target?"right":"");
        expect(standing() && !endState,"Missed landing");
      }
      function board(which) {
        until(()=>shared.volcano.trip===which,"down");
        draw();
        until(()=>!Volcano.carrying()); // Release Down immediately after pickup.
        expect(standing(),"Unsafe dismount");
      }
      function afterSplash(index) {
        const {offset,period}=shared.volcano.vents[index];
        until(()=>(tickCount+offset)%period===85);
      }

      await start();
      wait(260,"right");
      expect(endState==="caught","Walked through a patrol");
      await start();
      go(500);
      wait(12,"down");
      step();
      expect(!Volcano.carrying() && !shared.volcano.wait,"A brief hide started the ride");
      board("herd");
      go(1590);
      until(()=>tickCount%shared.volcano.vents[0].period===0);
      step("rightup");
      wait(60,"right");
      expect(endState==="pit" && y()<330,"Missed a direct hit from a rising glob");
      await start(true);
      wait(15);
      expect(standing() && x()>1450 && x()<1560 && shared.volcano.herdDone,"Lost the checkpoint");
      wait(80,"right");
      expect(endState==="pit" && y()>=548,"Could walk on lava");
      report.push("Patrol, interrupted hide, glob, lava and checkpoint passed");

      for (const friends of [true,false]) {
        await start();
        startled.clear();
        ledges.clear();
        wait(35);
        if (friends) {
          go(508);
          wait(17);
          board("herd");
          expect(startled.size===2,"The herd missed a Catcher");
          wait(18);
        } else {
          go(708);
          jump(990);
          jump(1270);
        }
        go(1590);
        afterSplash(0);
        jump(1860);
        jump(2116);
        go(2232);
        jump(2440);
        wait(16);
        go(2470);
        jump(2710);
        wait(9);
        if (friends) {
          go(level.caldera.nest[0]);
          wait(17);
          board("flight");
          expect(x()===level.caldera.roost,"Missed the chick's nest");
          wait(60);
          // Walk off the left branch, land below the nest, then get back up.
          until(()=>x()<=3870,"left");
          until(()=>y()>330);
          go(3950);
          until(standing);
          expect(y()>450,"Did not reach the forest floor");
          jump(level.caldera.roost);
          expect(y()<=level.caldera.crowns[0][2],"Could not jump back to the first tree");
        } else {
          go(3160);
          afterSplash(3);
          jump(3410);
          go(3458);
          jump(3680);
          go(3710);
          jump(3960);
          expect(!shared.volcano.flown && !shared.volcano.herdDone,"Unwanted ride");
        }
        go(4030);
        jump(4298);
        go(4380);
        jump(4630);
        go(4686);
        jump(4848);
        expect(ledges.size===(friends?5:6),"Missed a cloud or treetop");
        until(()=>player.ride==="slide","right");
        expect(Crown.count()===1,"Leaf collected before sliding down the neck");
        until(()=>player.ride==="flung");
        expect(Crown.count()===2,"Tail launched Momo without the leaf");
        until(()=>endState==="win");
        expect(level.next==="ice" && savedSpot.spot===level.checkpoints.at(-1),"Lost the exit");
        report.push((friends?"With the herd and pterosaur":"On foot")+" to the tail in "+tickCount+" ticks");
      }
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
