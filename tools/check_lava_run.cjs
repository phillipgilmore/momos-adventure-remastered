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
        const egg=()=>run().egg;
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
          expect(!endState && run().rollAt===null,"Retry started without a warning");
        }
        expect(tubeScripted(),"Missing arrival");
        const opening=retry?"":"right";
        until(()=>tickCount===38,opening);
        expect(player.action==="hide" && !player.hidden,"Missed landing squash");
        until(()=>tickCount===151,opening);
        expect(egg().x===330 && run().rollAt===null,"Rolled before impact");
        press(opening);
        expect(run().rollAt===tickCount,"Impact did not start the chase");
        until(()=>tickCount===175,opening);
        expect(player.facing===-1 && egg().x>330 && egg().angle>0,"No rolling rebound");
        const afterBounce=egg().x;
        until(()=>!tubeScripted(),opening);
        expect(x()===610 && onGround(player) && player.action==="run" &&
          egg().x>afterBounce && !endState,"Unsafe handoff");
        if(retry) {
          const handoff=tickCount;
          while(!endState && tickCount-handoff<90) {
            const position=egg().x;
            press();
            expect(egg().x>position,"Chase paused without input");
          }
          expect(endState==="caught" && tickCount-handoff>=36,"Missing or unfair reaction window");
          await lose("caught",0,"");
          await lose("pit",0,"right");
          jump(1085);
          await lose("flared",0,"right");
          jump(1085);slide(1460);
          await lose("clipped",0,"right");
          jump(1085);slide(1460);slide(1680);
          await lose("scorched",0,"right");
        } else {
          const position=egg().x;
          press("right");
          expect(x()>610 && egg().x>position,"Chase paused at handoff");
        }
        jump(1085);slide(1460);slide(1680);jump(2046);
        expect(run().split[0] && run().fall[0],"Skipped shattering crystal or rockfall");
        if(retry) {
          await lose("flared",2350,"rightdown");
          // Starting downhill with Down alone also wakes the sentries.
          await lose("flared",2350,"down");
        }
        jump(2410);
        jump(2685);slide(3160,3310);jump(3586);
        expect(x()-egg().x<340 && x()-egg().x>150,"Egg fell out of the chase");
        if(retry) await lose("flared",3880,"right");
        slide(4050);jump(4185);slide(4590,4710);jump(4866);jump(5145);
        slide(5630);jump(5765);slide(6240);jump(6505);slide(6800);
        if(retry) {
          await lose("pit",5460,"right");
          slide(5630);jump(5765);slide(6240);jump(6505);slide(6800);
        }
        jump(6938);
        expect(run().exit && x()>7120 && player.y===442,"Missed hatching ledge");
        const start=run().exit.at;
        until(()=>tickCount-start===80,"leftdown");
        expect(egg().fallAt && egg().x<7134 && x()===7280 && player.facing===-1,"Egg crossed the pool");
        draw();
        until(()=>tickCount-start===266,"leftdown");
        expect(player.roll>2 && player.y<240 && x()>7380,"No airborne somersault");
        draw();
        until(()=>tickCount-start===346,"leftdown");
        expect(momoSheet===run().scuba && player.y<420,"Missing flipper breach");
        draw();
        until(()=>endState,"leftdown");
        expect(endState==="win" && tickCount-start===384,"Interrupted dive");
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
