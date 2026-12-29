// Optional smoke test. Run with Node and Playwright against the served game.
// Supply the URL of the remaster as the first argument, and CHROMIUM_PATH
// if using a system browser. The game clock advances only on input here.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{ if (r.status()>=400) errors.push(r.url()); });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    for (const entry of ["sea","falling"]) {
      const report=await page.evaluate(async entry=>{
        cameFrom=entry;
        await startLevel("jungle",false,Crown.begin(entry));
        PictureCue.show=()=>{throw Error("Button tutorial in "+shared.jungle.phase);};
        const s=shared.jungle, r=level.sanctuary;
        const x=()=>player.x+player.w/2;
        const expect=(ok,label)=>{
          if (!ok) throw Error(label+" at tick "+tickCount+", x="+Math.round(x())+", phase="+s.phase);
        };
        expect(s.phase===(entry==="sea" ? "swim" : "fall"),"Wrong arrival");
        expect(momoSheet===(entry==="sea" ? s.art.scuba : s.plain),"Wrong arrival outfit");
        let bowed=false, remembered=false;
        function step(press="") {
          for (const key of Object.keys(keys)) keys[key]=press.includes(key);
          tick();
          if (tickCount%60===0) draw();
          if (s.phase==="recall" && s.age===110) {
            expect(!s.greeted,"Bow was shown after the answer");
            remembered=true;
            draw();
          }
          if (s.phase==="walk") {
            expect(!feetInSolid(player),"Buried player");
            expect(momoSheet===s.plain,"Still wearing the diving mask");
            if (player.hidden && player.action==="hide" && player.col===0) bowed=true;
          }
        }
        // Test the consequences on the longer route, then recover and finish.
        let rebuffed=false, missed=false, returned=false, wave=false;
        const jumps=[[3855],[4075],[4320],[4560],[4811],[5272,35],[5853,34],[6559,37],[7166,34]];
        let leap=-1;
        while (!endState && tickCount<5200) {
          let press="";
          if (s.phase==="swim" && tickCount>44) {
            const gap=r.currents[s.leaves];
            const goal=gap ? gap[0]+gap[2]*Math.sin(tickCount*.023+gap[3]) : r.lotus;
            press=(x()<goal-6 ? "right" : x()>goal+6 ? "left" : "")+"up";
          } else if (s.phase==="wind") {
            if (!s.greeted) rebuffed=true;
            else wave=true;
          } else if (s.phase==="catch") {
            expect(s.rest===0,"Missed a later bough");
            returned=true;
          } else if (s.phase==="walk") {
            if (!s.greeted) {
              press=x()<1785 || (entry==="falling" && !rebuffed) ? "right" : "down";
            } else if (!s.guardPassed) {
              const gap=r.watch[1]-Math.max(0,s.pulse-47)*7.6-x();
              const hide=s.pulse>47 && gap<107 && gap>-80;
              press=hide && (entry==="sea" || wave) ? "down" : "right";
            } else if ((s.memories===0 && x()>=5112) || (s.memories===1 && x()>=6408) ||
                       (!s.revealed && x()>=7847)) {
              press="down";
            } else if (entry==="falling" && s.rest===0 && !returned) {
              missed=true;
              press="right";
            } else if (jumps.length && x()>=jumps[0][0]) {
              const [,second]=jumps.shift();
              leap=second ? tickCount+second : -1;
              press="rightup";
            } else press=tickCount===leap ? "rightup" : "right";
          } else if (s.phase==="known" && s.age<120) {
            expect(!s.revealed,"The door opened while hiding");
            press="down";
          }
          step(press);
        }
        expect(remembered && bowed && s.leaves===3 && s.guardPassed && s.waveMet,"Skipped the bow or spirits");
        expect(s.memories===2 && s.path && s.revealed,"Missing vision or recognition");
        expect(endState==="win" && level.next==="home","The village is unreachable");
        if (entry==="falling") expect(rebuffed && wave && missed && returned,"Recovery untested");
        return entry+" to the village in "+tickCount+" ticks";
      },entry);
      console.log(report);
    }
    await page.evaluate(()=>modalEl.click());
    await page.waitForFunction(()=>levelId==="home" && cameFrom==="jungle" && running,null,{polling:50,timeout:12000});
    await page.evaluate(()=>{tick();draw();});
    if (errors.length) throw Error(errors.join("\n"));
    console.log("Both jungle routes and the transition to Home passed.");
  } finally {
    await browser.close();
  }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
