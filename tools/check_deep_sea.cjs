// Swim the entire channel with the same four inputs as the player. Exercise
// the hazards and deliberately skip a note in separate trips from the pool.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    console.log(await page.evaluate(async()=>{
      const sea=()=>shared.deep, x=()=>player.x+20, y=()=>player.y+20;
      function expect(ok,msg) {
        if(!ok) throw Error(msg+" at "+[tickCount,x(),y(),endState]);
      }
      async function splash() {
        cameFrom="lavaRun";
        await startLevel("underwaterCave");
        expect(running && !enemies.length && !sea().notes.length,"Bad start");
      }
      function step(input="") {
        for (const key of Object.keys(keys)) keys[key]=input.includes(key);
        tick();
        if (tickCount%65===0) draw();
      }
      const goals=[
        [1010,353],[1200,453],[1475,472],[1830,222],[2030,222],[2300,265],[2670,421],
        [2990,250],[3250,137],[3380,126],[3630,187],[4160,421],[4490,361],[4890,326],
        [5050,134],[5390,150],[5830,493],[5980,498],[6450,307],[6780,291],[7050,279],
        [7350,306],[7700,415],[7970,294],[8170,130],[8390,105],[8660,193],[8840,245],
        [9050,245],[9450,286],[9880,350],[10160,369]
      ];
      // Follow a course at different depths. Wait for the light warning
      // before going dark and hold the pose until the fish is behind us.
      function route(hide=true) {
        if (anyScripted()) return "";
        if (hide && sea().anglers.some(a=>a.alert>=38 || (a.x>x()-6 &&
            (a.rest>0 || player.hidden && a.x<x()+338)))) return "rightdown";
        let last=[455,319];
        for(const next of goals) {
          if(x()<=next[0]) {
            const target=last[1]+(next[1]-last[1])*(x()-last[0])/(next[0]-last[0]);
            return y()+player.downwardForce*3>target ? "rightup" : "right";
          }
          last=next;
        }
        throw Error("Swam past the whale");
      }
      function to(right) {
        while (x()<right) {
          expect(tickCount<3000 && !endState,"Lost the course");
          step(route());
        }
      }
      await splash();
      to(1180);
      for(let i=0;i<74;i++) step("rightup");
      expect(sea().bounce && sea().grace && !endState,"No jellyfish rebound");
      await splash();
      to(1530);
      for(let i=0;i<415;i++) step("rightup");
      expect(x()>1980 && x()<2260 && !sea().notes.length,"Bypassed closed flower");
      for(let i=0;i<80;i++) step("left");
      expect(sea().notes.length===1,"Could not recover a missed note");
      for(let i=0;i<142;i++) step("right");
      expect(x()>2260 && sea().notes.length===1,"Flower stayed closed or note duplicated");

      await splash();
      to(4320);
      let gulped=false;
      for(let i=0;i<280;i++) {
        step(route(false));
        if (sea().bounce && sea().anglers[0].dash && player.speed<0) gulped=true;
      }
      expect(gulped && x()>4800 && sea().notes.length===1 && !endState,"Angler recovery");
      to(5580);
      for(let i=0;i<40;i++) step("down");
      expect(sea().eyelid===1 && player.hidden,"The watcher did not copy Momo");
      draw();
      for(let i=0;i<40;i++) step();
      expect(!sea().eyelid && !player.hidden,"The watcher stayed asleep");

      await splash();
      const dark=new Set();
      while(!endState && tickCount<4800) {
        step(route());
        expect(!sea().grace,"Unplanned collision");
        if(player.hidden && sea().dark===1) {
          if(!dark.has(sea().notes.length)) draw();
          dark.add(sea().notes.length);
        }
        if(sea().song) expect(sea().notes.length===3 && !player.hidden,"Whale missed the song");
      }
      expect(dark.has(1) && dark.has(2),"Skipped a lure");
      expect(endState==="win" && sea().song>=500 && y()<0,"Interrupted whale ride");
      const result={notes:sea().notes,win:tickCount};
      modalEl.click();
      for(let i=0;!running && i<400;i++) await new Promise(resolve=>setTimeout(resolve,25));
      expect(running && levelId==="sea" && cameFrom==="underwaterCave","Lost the reef");
      draw();
      return {...result,next:levelId};
    }));
    if(errors.length) throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
