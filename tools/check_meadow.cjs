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
        const {drawImage,fillText,createLinearGradient,clip}=ctx;
        // Both lessons use the same pair of silhouettes. Conversations
        // are never presented as an earned memory.
        const frames=new Map();
        let frame;
        ctx.clip=function(...args) {
          frame=args[0];
          return clip.apply(this,args);
        };
        const show=PictureCue.show, beats=[], pictures=new Set();
        let choice, questions=0, hints=0, pipLed=false, stoppedAtWater=false;
        // Observe the actual opening draw calls. The first lamp beam
        // must follow a frame with all four zebras on the ground.
        const stride=Stride.draw, clearing=player.y+player.h;
        const pillows=[s.art.mum[1],...s.art.herd.slice(3)], flat=new Set();
        let hiddenAt, lightAt;
        ctx.createLinearGradient=function(x,y,u,v) {
          if(s.scene==="lost" && ctx.globalCompositeOperation==="lighter" && lightAt===undefined) {
            lightAt=s.age;
            expect(v===clearing && hiddenAt<lightAt,"Searchlight before cover or above the ground");
          }
          return createLinearGradient.call(this,x,y,u,v);
        };
        Stride.draw=(name,img,x,y,...args)=>{
          if(s.scene==="lost" && name==="rookie") {
            expect(y===clearing,"Floating Rookie in the convoy");
            pictures.add("escort");
          }
          return stride(name,img,x,y,...args);
        };
        PictureCue.show=(action,opts)=>{
          expect(action==="leap" && s.scene==="run" && !s.clearedLog && s.logWait>=420,
            "Unexpected or premature key prompt");
          hints++;
          show(action,opts);
        };
        ctx.drawImage=function(sheet,...args) {
          // Match the sky inside the thought. The patrol also clips its
          // walking sprites before the memory opens.
          if(sheet===artImage && args[1]===-195 && frame instanceof Path2D) frames.set(s.scene,frame);
          if(s.scene==="lost") {
            if(sheet===s.art.ground[0]) expect(args[1]===clearing-40,"Second bank under convoy");
            if(pillows.includes(sheet)) flat.add(sheet);
            if(sheet===s.art.escape[9]) pictures.add("signal");
            if(sheet===s.art.faces[5]) pictures.add("gasp");
            if(sheet===s.art.faces[6]) pictures.add("reach");
            if(s.art.faces.indexOf(sheet)>=7) pictures.add("chase");
          }
          if(sheet===s.art.thoughts[0]) pictures.add("gift");
          if(sheet===s.art.thoughts[3]) pictures.add("cheer");
          if(sheet===s.art.truck && s.scene==="lost") pictures.add("truck");
          if(sheet===s.art.truck && s.scene==="directions") pictures.add("mining");
          if(sheet===s.art.leap[1] && s.scene==="jumpMemory") pictures.add("jump");
          if(sheet===s.art.faces[4] && s.scene==="jumpMemory") pictures.add("recognition");
          if(sheet===s.art.please && s.scene==="family") pictures.add("appeal");
          if(s.scene==="capture" && s.age>=191 && sheet===s.art.faces[5]) pictures.add("shock");
          if(s.scene==="capture" && sheet===s.art.faces[14]) pictures.add("concern");
          if(s.scene==="run" && x()>3800 && !s.freed && s.art.faces.indexOf(sheet)>=7)
            pictures.add("pursuit");
          if(s.scene==="unlock" && sheet===s.art.faces[14]) pictures.add("empathy");
          if(sheet===s.art.herd[3]) pictures.add("herd");
          if(sheet===s.art.faces[4] && s.scene==="wish") pictures.add("call");
          if(sheet===s.art.faces[1] && s.threat?.retry) pictures.add("puzzle");
          if(sheet===s.art.mum[1] && s.scene!=="lost") {
            expect(s.scene==="remember" && s.clear===1,"Early memory");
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
          if(s.freed && s.scene!=="unlock") {
            expect(s.hasLeaf,"Lost the leaf after the rescue");
            if(s.scene==="run" && x()>7000 && x()<8300 && s.pipX>x()+130) pipLed=true;
          }
          if(s.clear===2 && s.threat) {
            const e=s.threat;
            for(const foot of [e.x-36,e.x+36]) {
              expect(Meadow.solid(foot,e.y) && !Meadow.solid(foot,e.y-1),"Rookie left the bank");
            }
            if(e.passed && e.x===e.shore && !e.stepSpeed) stoppedAtWater=true;
          }
          if(s.scene!==before) {
            if(s.scene==="imagine") choice=x();
            if(s.scene==="jumpMemory") expect(s.clearedLog && s.ground,"Premature memory");
            if(s.scene==="remember") expect(wasHidden && !s.met,"Unearned memory");
            if(["wish","jumpMemory","imagine","remember","capture","directions","family","flight"]
                .includes(s.scene)) beats.push(s.scene);
            if(before==="snag" && !s.clear) {
              expect(x()===choice && s.ground && s.threat.retry,"Wrong retry position");
              beats.push("retry");
            }
          }
          if(s.scene==="lost" && Math.floor(s.age)%15===0) {
            flat.clear();
            draw();
            if(flat.size===pillows.length && hiddenAt===undefined) hiddenAt=s.age;
          } else if(s.scene!==before || tickCount%96===0 || (s.scene!=="run" && s.age%30===0)) draw();
        }
        expect(s.scene==="lost" && !s.met && !s.freed && !s.flowers.size,"Stale meadow");
        draw();
        while(s.scene==="lost" && tickCount<1500) step();
        expect(s.scene==="run" && s.ground && !s.met,"Opening did not release Momo");
        expect(hiddenAt<lightAt && ["escort","signal","gasp","reach","chase"].every(id=>pictures.has(id)),
          "Missing opening action: "+[...pictures]);
        Stride.draw=stride;
        ctx.createLinearGradient=createLinearGradient;
        const start=x();
        step("down");
        expect(player.action==="hide","Pillow pose");
        step();
        expect(x()===start && !player.hidden,"Idle drift");
        let paired=false,peek=false,leapt=false;
        const seen=new Set(), failures=new Set();
        const hops=[636,1108,1704,3080,3533,4010,4869,5485,6280,6930,7370,7800,8210,9150,9370,9983,10546];
        while(tickCount<10000 && !endState) {
          seen.add(s.scene);
          if(s.scene==="snag") failures.add(s.clear);
          if(s.scene!=="run") {step();continue;}
          if(practice && !s.clearedLog && s.logWait!==null && s.logWait<421) {
            step("right");
            if(s.logWait>=418) draw();
            continue;
          }
          if(practice && !s.clearedLog && s.logWait===421) {
            // Follow the hint against the end of the log. Releasing
            // Right just before landing should still catch the large ring.
            step("rightup");
            for(let i=0;i<34;i++) step("right");
            for(let i=0;i<24;i++) step();
            expect(s.clearedLog && s.flowers.has(0),"Missed the charm from the foot of the log");
            continue;
          }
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
            // Hide immediately on the far bank. The old run-out took
            // this Rookie past the edge long after he had missed Momo.
            if(practice && s.clear===2 && h.retry) {step("down");continue;}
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
        const order="wish,jumpMemory,imagine,"+(practice?"retry,retry,":"")+
          "remember,capture,directions,family,flight";
        expect(beats.join()===order,"Unexpected order: "+beats);
        expect(s.clearedLog && s.flowers.has(0) && !!hints===practice,"First jump or delayed hint");
        expect(["truck","herd","call","gift","cheer","mum","jump","recognition","mining","appeal",
          "shock","concern","pursuit","empathy"]
          .every(id=>pictures.has(id)) &&
          pictures.has("puzzle")===practice && !!questions===practice,"Missing art: "+[...pictures]);
        expect(peek && paired && pipLed,"Pip did not lead and share cover");
        if(practice) expect(stoppedAtWater,"Rookie did not stop at the water");
        expect(["capture","unlock","family","flight"].every(id=>seen.has(id)),"Missing story beat");
        expect(practice ? failures.size===3 && s.wet===2 && s.misses===4 :
          leapt && !s.wet && !s.misses,"Unexpected crossing result");
        expect(endState==="win" && modalEl.textContent.includes("Pip"),"Lost win screen");
        expect(frames.has("wish") && frames.has("remember") &&
          frames.get("wish")!==frames.get("remember") && frames.get("imagine")===frames.get("wish") &&
          frames.get("jumpMemory")===frames.get("remember") && frames.get("directions")===frames.get("wish"),
          "Imagination and memories need distinct frames");
        ctx.clip=clip;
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
        return {practice,beats,delayedHint:!!hints,leapt,patrolRetries:s.misses,splashes:s.wet};
      },practice));
      await page.waitForFunction(()=>running && levelId==="volcano",null,{polling:50});
      await page.evaluate(async()=>{
        if(shared.volcano.trip!=="arrival")throw Error("Missing flight into Volcano");
        const pin=Meadow.keepsake;
        let pinned=false;
        Meadow.keepsake=()=>{pinned=true;pin();};
        for(let i=0;i<155;i++) {
          if(Volcano.carrying() && !player.hidden)throw Error("Lost passenger");
          tick();
          if(i%20===0) {
            pinned=false;
            draw();
            if(!pinned) throw Error("Missing leaf during arrival");
          }
        }
        if(endState || player.hidden || !onGround(player) || !shared.volcano.arrived)
          throw Error("Unsafe dismount");
        await startLevel("volcano",true);
        if(Volcano.carrying())throw Error("Retry repeated the entrance");
        pinned=false;
        draw();
        if(!pinned) throw Error("Lost the leaf on a Volcano retry");
        await startLevel("volcano",false);
        pinned=false;
        draw();
        if(pinned) throw Error("Unexpected leaf on a standalone start");
        Meadow.keepsake=pin;
      });
    }
    if(errors.length)throw Error(errors.join("\n"));
    console.log(results);
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
