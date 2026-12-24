// Play from the title with the game clock under test control. Both runs
// reach Volcano through the win screen without repositioning either hero.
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
    const results=[];
    for(const practice of [false,true]) {
      await page.evaluate(()=>{if(level) showTitle();playButton.click();});
      await page.waitForFunction(()=>running && levelId==="meadow",null,{polling:50});
      results.push(await page.evaluate(practice=>{
        const s=shared.meadow;
        const x=()=>player.x+player.w/2;
        const expect=(ok,msg)=>{
          if(!ok)throw Error(msg+" at "+s.scene+" tick "+tickCount+" x="+x());
        };
        // Watch the real foreground strips through multiple wraps and
        // camera zooms, and catch text panels creeping back into the story.
        const offsets=new Set(), heights=new Set();
        const {drawImage,fillText}=ctx;
        const show=PictureCue.show, beats=[], pictures=new Set();
        let choice, questions=0;
        PictureCue.show=(action,opts)=>{
          expect(!s.threat && s.scene==="run","Prompt during an encounter");
          show(action,opts);
        };
        ctx.drawImage=function(sheet,...args) {
          if(sheet===s.art.thoughts[0]) pictures.add("gift");
          if(sheet===s.art.thoughts[3]) pictures.add("cheer");
          if(sheet===s.art.mum[1]) {
            expect(s.scene==="remember" && s.clear===1,"Gave away the memory");
            pictures.add("mum");
          }
          if(sheet===s.art.ground[2]) {
            offsets.add(args[0]);
            heights.add(args[1]);
          }
          return drawImage.call(this,sheet,...args);
        };
        ctx.fillText=function(text,...args) {
          if(text==="?" && !s.clear && s.threat?.retry) questions++;
          expect(text==="GRABWELL CORP." || !/[a-z]/i.test(text),"Caption: "+text);
          return fillText.call(this,text,...args);
        };
        function step(input="") {
          for(const k in keys)keys[k]=input.includes(k);
          const before=s.scene, wasHidden=player.hidden;
          tick();
          if(s.scene!==before) {
            if(s.scene==="imagine") choice=x();
            if(s.scene==="remember") expect(wasHidden && !s.met,"Unearned memory");
            if(["imagine","remember","capture"].includes(s.scene)) beats.push(s.scene);
            if(before==="snag" && !s.clear) {
              expect(x()===choice && s.ground && s.threat.retry,"Wrong retry position");
              beats.push("retry");
            }
          }
          if(s.scene!==before || tickCount%96===0 ||
              (!s.met && [24,42,105,130,186].includes(s.age))) draw();
        }
        expect(s.scene==="lost" && !s.met && !s.freed && !s.flowers.size,"Stale meadow");
        draw();
        while(tickCount<425) step();
        expect(s.scene==="run" && s.ground && !s.met,"Opening did not release Momo");
        const start=x();
        step("down");
        expect(player.action==="hide","Pillow pose");
        step();
        expect(x()===start && !player.hidden,"Idle drift");
        let paired=false,peek=false,leapt=false;
        const seen=new Set(), failures=new Set();
        const hops=[636,1108,1704,3080,3533,4010,4869,5485,6280,6930,7370,7800,8210,9150,9370,9983,10546];
        while(tickCount<6500 && !endState) {
          seen.add(s.scene);
          if(s.scene==="snag") failures.add(s.clear);
          if(s.scene!=="run") {step();continue;}
          if(s.reunited && x()>=11440) {step("down");continue;}
          const h=s.threat;
          if(h && !h.passed) {
            const d=h.x-x();
            if(!s.clear) {
              // Solve at once, or trust him, try jumping, and only then
              // try cover. Let Momo stop and think after both catches.
              if(!practice) {step("down");continue;}
              if(h.retry && h.age<92) {
                expect(x()===choice && !h.searching,"Unsafe pause");
                step();continue;
              }
              if(s.misses===1) {
                step(d<220 && s.ground?"rightup":"right");
                continue;
              }
            }
            if(practice && !failures.has(s.clear)) {step("right");continue;}
            if(!practice && s.clear===2) {
              const jump=d<200 && s.ground;
              step(jump?"rightup":"right");
              if(!s.ground && Math.abs(d)<10)leapt=true;
              continue;
            }
            if(s.clear===1 && s.pose===5) peek=true;
            if(d<280) {
              step("down");
              if(s.clear===1 && player.hidden && s.pose===4) paired=true;
              continue;
            }
          }
          // On the practice run, deliberately walk off the first bank
          // and the first pier. The rescue must survive the second miss.
          if(practice && ((!s.wet && x()>1050) || (s.wet===1 && x()>7200))) {
            if(s.wet===1) expect(s.freed,"Lost Pip on the way to the piers");
            step("right");continue;
          }
          const jump=s.ground && hops.some(a=>x()>=a && x()<a+6);
          step(jump?"rightup":"right");
        }
        expect(s.freed && s.reunited && s.clear===3,"Rescue or patrol bypassed");
        const order=practice?"imagine,retry,retry,remember,capture":"imagine,remember,capture";
        expect(beats.join()===order,"Unexpected order: "+beats);
        expect(pictures.size===3 && !!questions===practice,"Missing encounter art or reaction");
        expect(peek && paired,"Pip did not demonstrate and share cover");
        expect(["capture","unlock","family","flight"].every(id=>seen.has(id)),"Missing story beat");
        expect(practice ? failures.size===3 && s.wet===2 && s.misses===4 :
          leapt && !s.wet && !s.misses,"Unexpected crossing result");
        expect(endState==="win" && modalEl.textContent.includes("Pip"),"Lost win screen");
        ctx.drawImage=drawImage;
        ctx.fillText=fillText;
        PictureCue.show=show;
        expect(offsets.size>20 && heights.size===1,"Foreground grass drift");
        // The card starts its entrance animation at scale zero. Check the
        // SVG itself before the next animation frame, in local coordinates.
        const arrow=modalEl.querySelector(".continue");
        expect(getComputedStyle(arrow).display!=="none" && arrow.getBBox().width>0 &&
          getComputedStyle(modalEl.querySelector(".retry")).display==="none","Wrong advance icon");
        document.getElementById("modal-button").click();
        return {practice,beats,leapt,patrolRetries:s.misses,splashes:s.wet};
      },practice));
      await page.waitForFunction(()=>running && levelId==="volcano",null,{polling:50});
      await page.evaluate(async()=>{
        if(shared.volcano.trip!=="arrival")throw Error("Missing flight into Volcano");
        for(let i=0;i<155;i++) {
          if(Volcano.carrying() && !player.hidden)throw Error("Lost passenger");
          tick();
          if(i%20===0)draw();
        }
        if(endState || player.hidden || !onGround(player) || !shared.volcano.arrived)
          throw Error("Unsafe dismount");
        await startLevel("volcano",true);
        if(Volcano.carrying())throw Error("Retry repeated the entrance");
      });
    }
    if(errors.length)throw Error(errors.join("\n"));
    console.log(results);
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
