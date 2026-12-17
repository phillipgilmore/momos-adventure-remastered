// Replay the chase with ordinary inputs, then miss each type of hazard.
// Pass the local remaster URL as argv[2] and CHROMIUM_PATH for a system browser.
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
    for(const retry of [false,true]) {
      console.log(await page.evaluate(async retry=>{
        await startLevel("lavaRun");
        const x=()=>player.x+player.w/2;
        const run=()=>shared.run;
        const b=()=>run().b;
        const failures=[];
        function expect(ok,message) {
          if(!ok) throw Error(message+" at "+[tickCount,x(),player.y,endState].join(", "));
        }
        function press(input="") {
          for(const k of Object.keys(keys)) keys[k]=input.includes(k);
          tick();
          if(tickCount%39===0) draw();
        }
        function until(test,input="right") {
          const start=tickCount;
          while(!test()) {
            expect(!endState && tickCount-start<420,"Stuck moving "+input);
            press(input);
          }
        }
        function go(goal) {until(()=>x()>=goal);}
        function jump(goal) {
          go(goal);
          press("rightup");
          expect(player.downwardForce<0,"Missed jump");
          until(()=>player.downwardForce===0);
        }
        function slide(first,last=first) {
          go(first-90);
          const input=retry?"down":"rightdown";
          until(()=>x()>first,input);
          expect(!player.hidden && player.action==="hide" && player.speed>0,"No pillow slide");
          draw();
          until(()=>x()>=last+62,input);
        }
        async function loaded() {
          for(let i=0;i<300 && !running;i++) await new Promise(resolve=>setTimeout(resolve,25));
          expect(running,"Level did not load");
        }
        async function lose(why,checkpoint,input) {
          until(()=>endState,input);
          expect(endState===why && (savedSpot?.spot[0] || 0)===checkpoint,"Wrong loss or checkpoint");
          failures.push(why);
          modalEl.click();
          await loaded();
          expect(tickCount===0 && !tubeScripted() && onGround(player),"Bad restart");
          expect(player.x===(savedSpot?.spot[1]??590),"Wrong respawn");
          for(let i=0;i<75;i++) press();
          expect(!endState && run().rollAt===null,"Stone moved before first input");
        }
        expect(tubeScripted(),"Missing arrival");
        until(()=>tickCount===38,"leftup");
        expect(player.action==="hide" && !player.hidden,"Missed landing squash");
        until(()=>!tubeScripted(),"leftup");
        expect(x()===610 && onGround(player) && b().x===330,"Unsafe handoff");
        if(retry) {
          go(780);
          await lose("caught",0,"");
          await lose("pit",0,"right");
          jump(1085);
          await lose("clipped",0,"right");
          jump(1085);slide(1680);
          await lose("scorched",0,"right");
        }
        jump(1085);slide(1680);jump(2046);
        expect(run().split[0] && run().fall[0],"Skipped shattering crystal or rockfall");
        if(retry) await lose("pit",2350,"right");
        jump(2685);slide(3160,3310);jump(3586);
        expect(x()-b().x<340 && x()-b().x>150,"Boulder fell out of the chase");
        if(retry) await lose("pit",3880,"right");
        jump(4185);slide(4660);jump(4925);jump(5335);
        go(5620);
        until(()=>b().melt>0,"");
        for(let i=0;i<34;i++) press();
        expect(!endState && b().melt>33,"Boulder crossed the pool");
        draw();
        if(retry) await lose("pit",5560,"left");
        jump(5660);jump(5820);
        if(retry) {go(6040);press("rightup");}
        until(()=>run().exit);
        const wet=run().exit.at;
        until(()=>tickCount-wet>=53,"leftdown");
        expect(momoSheet===run().scuba && player.y<390,"Missing flipper breach");
        draw();
        until(()=>endState,"leftdown");
        expect(endState==="win" && tickCount-wet===138,"Interrupted dive");
        modalEl.click();
        await loaded();
        expect(levelId==="underwaterCave" && cameFrom==="lavaRun","Lost spring exit");
        draw();
        return {retry,failures,next:levelId};
      },retry));
    }
    if(errors.length) throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
