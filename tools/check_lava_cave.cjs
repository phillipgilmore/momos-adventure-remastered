// Play through both mushroom paths using only the movement keys. Try a
// first-time solve, walking away, and a failed leap at the guardian.
const { chromium } = require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    // The wave is a plea, not a truce. A visible, grounded Momo still
    // gets caught. Hiding during the windup still makes the Rookie miss.
    for(const hide of [false,true]) {
      await page.evaluate(async hide=>{
        await startLevel("lavaCave");
        const scout=enemies[0];
        for(let i=0;i<520 && !endState;i++) {
          keys.down=hide && (keys.down || scout.phase==="windup");
          keys.right=!keys.down;
          tick();
          if(i===147 && (shared.cavern.pleaAt!==null || !Cavern.scripted()))
            throw Error("Rookie started before the pan");
          if(i===211) {
            if(shared.cavern.pleaAt===null || scout.facing!==-1 || scout.speed!==0 || player.x!==390)
              throw Error("Missing distress wave");
            draw();
          }
          if(hide && scout.phase==="recover") break;
        }
        keys.down=keys.right=false;
        if(hide ? endState || !player.hidden || scout.phase!=="recover" : endState!=="caught")
          throw Error("Incorrect catch after distress wave");
      },hide);
    }
    for(const route of ["low","climb","high"]) {
      const result=await page.evaluate(async route=>{
        const high=route==="high";
        await startLevel("lavaCave");
        const x=()=>player.x+player.w/2;
        const feet=()=>player.y+player.h;
        const cave=()=>shared.cavern;
        const grounded=()=>onGround(player) && player.downwardForce>=0;
        const retries=[];
        const scenes=[];
        let prompts=0;
        const show=PictureCue.show;
        PictureCue.show=()=>{prompts++;};
        let total=0;
        function expect(ok,message) {
          if(!ok) throw Error(message+" at "+[tickCount,x(),feet(),endState].join(", "));
        }
        function press(input="") {
          expect(!endState,"Unexpected result");
          for(const key of Object.keys(keys)) keys[key]=input.includes(key);
          tick();
          total++;
          if(cave().scene && cave().age===0) scenes.push(cave().scene);
          if(cave().scene && cave().age===135) {
            expect(Cavern.zoom()>2,"Missing close-up");
            draw();
          }
          if(tickCount%90===0) draw();
          if(!Cavern.scripted()) {
            const zoom=Cavern.zoom(),view={x:0,w:VIEW_W/zoom,h:VIEW_H/zoom};
            Cavern.camera(view);
            expect(feet()-view.y>=70 && feet()-view.y<=view.h,"Jump or crown out of view");
          }
        }
        function hold(n,input) {while(n-->0) press(input);}
        function until(test,input) {
          const at=tickCount;
          while(!test()) {
            expect(tickCount-at<550,"Blocked moving "+input);
            press(input);
          }
        }
        function go(target) {until(()=>x()>=target,"right");}
        function standingJump(expected) {
          press("up");
          until(()=>player.downwardForce===0);
          expect(feet()===expected,"Wrong standing jump landing");
        }
        function jump(from,to) {
          const way=to<from?"left":"right";
          if(x()<from) go(from);
          else until(()=>x()<=from,"left");
          expect(grounded(),"No takeoff");
          press(way+"up");
          until(()=>way==="left"?x()<=to:x()>=to,way);
          until(()=>grounded()||Cavern.scripted());
          press();
        }
        // Cross in the quiet interval after a jet or waterfall.
        function vent(offset) {until(()=>[82,83,84].includes((tickCount+offset)%166));}
        function falls(at,offset) {
          go(at-94);
          until(()=>((tickCount+offset)%202)>=91 && ((tickCount+offset)%202)<125);
        }
        async function retry(result,spot,input) {
          until(()=>endState,input);
          expect(endState===result && savedSpot.spot[0]===spot,"Wrong loss or checkpoint");
          modalEl.click();
          for(let i=0;i<260&&!running;i++) await new Promise(resolve=>setTimeout(resolve,25));
          expect(running && tickCount===0 && !Cavern.scripted() && grounded(),"Unsafe retry");
          expect(player.x===savedSpot.spot[1] && player.y===savedSpot.spot[2],"Wrong restart");
          retries.push(spot);
          draw();
        }
        expect(Cavern.winter() && player.y<0,"Missing arrival");
        hold(42);draw();
        expect(player.action==="hide" && !player.hidden,"Missed mushroom bounce");
        hold(35);draw();
        expect(!Cavern.winter() && player.downwardForce===0 && feet()<350,"Missed helmet");
        until(()=>!cave().intro);
        expect(grounded() && enemies.length===2,"Bad landing or stranded crew");
        const frame=LEVELS.meadow.rookieFrame;
        const ratio=level.player.h/LEVELS.meadow.player.h;
        expect(enemies.every(e=>e.h+e.pad.top===frame.h*ratio && e.w+2*e.pad.side===frame.w*ratio),
          "Wrong Rookie size");
        jump(674,880);jump(981,1124);go(1360);vent(0);jump(1360,1556);
        expect(cave().noticed===null && enemies[1].x===2090 && enemies[1].pose===6,"Left the bridge early");
        go(1650);
        expect(cave().noticed!==null && enemies[1].facing===-1,"Missed the bridge pursuit");
        jump(1810,2010);jump(2127,2326);
        until(()=>cave().meeting,"right");
        let meeting=cave().meeting;
        hold(81,"right");draw();
        expect(enemies[1].facing===1 && enemies[1].x<2140,"Missed cast from the bank");
        until(()=>enemies[1].y<445);hold(7);draw();
        expect(enemies[1].y<445 && !Cavern.floor(2825,525),"No recoil or early ferry");
        until(()=>cave().scene==="wish");
        hold(143,"rightup");
        expect(x()===2500 && feet()===429 && !meeting.cover,"Moved during the wish");
        until(()=>!Cavern.scripted());
        expect(meeting.listening && !cave().welcomed && !Cavern.floor(2825,525),"Free ferry");
        if(route==="climb") {
          await retry("pit",2340,"left");
          meeting=cave().meeting;
          expect(meeting?.listening && !cave().welcomed && !Cavern.floor(2825,525),"Skipped the moth on retry");
          until(()=>meeting.gust,"right");
          until(()=>meeting.listening);
        }
        if(high) {
          press("rightup");
          until(()=>meeting.gust,"right");
          hold(13);draw();
          until(()=>meeting.listening);
          expect(cave().puzzled===tickCount && x()<2500 && grounded(),"Missed gentle rebuff");
          hold(9);draw();
          hold(18,"down");hold(2);
          expect(!meeting.cover && meeting.reply===null && !player.hidden,"False welcome");
        }
        hold(24,"down");draw();
        expect(meeting.reply!==null && player.hidden,"Moth could not take shelter");
        until(()=>!cave().meeting);
        expect(cave().welcomed && enemies[1].gone && Cavern.floor(2825,525),"No safe ferry");
        jump(2630,2824);
        expect(cave().ride,"Missed salamander");
        if(high) {
          await retry("clipped",2340);
          expect(cave().welcomed && enemies[1].gone && Cavern.floor(2825,525),"Lost welcome on retry");
          jump(2630,2824);
        }
        until(()=>cave().landed,"down");
        expect(grounded() && !player.hidden,"Missed dismount");
        expect(cave().scene==="memory" && savedSpot.spot[0]===4170,"Missing recognition");
        hold(120,"rightup");
        expect(x()===4220 && feet()===465,"Moved during memory");
        until(()=>!Cavern.scripted());
        if(high) await retry("pit",4170,"right");
        go(4450);hold(15,"down");hold(2);
        expect(cave().bloom[0]===null && !Cavern.floor(4770,384),"False bloom");
        hold(48,"down");draw();
        expect(Cavern.floor(4770,384),"Mushroom did not open");
        jump(4588,4742);jump(4872,5022);jump(5130,5340);
        expect(Object.keys(cave().spores).length===3,"A mushroom missed a landing");
        draw();
        jump(5450,5635);
        if(high) await retry("pit",5670,"right");
        go(5825);hold(72,"down");
        if(high) {
          jump(5922,6050);jump(6117,6264);jump(6350,6542);go(6595);hold(33,"down");
          expect(cave().found,"Missed little moth");draw();
          jump(6672,6840);
        } else if(route==="climb") {
          // Change paths halfway through the grove. Climb both stacks
          // from directly below, dropping back onto the wider first cap.
          jump(6085,6280);standingJump(270);
          until(()=>x()<=6222,"left");until(()=>player.downwardForce===0);
          expect(feet()===410,"Lost the lower cap");
          jump(6360,6580);standingJump(236);
          hold(30,"down");
          expect(cave().found,"Could not reach the moth from below");
          jump(6672,6840);
        } else {
          jump(6085,6259);jump(6360,6540);jump(6630,6822);
        }
        jump(6906,7072);jump(7180,7368);
        if(cave().found) {
          go(7770);
          hold(210);draw();
          expect(!endState && savedSpot.moth,"Little moth failed to hold back the fall");
        } else {
          go(7676);
          until(()=>tickCount%202===0);
          await retry("scalded",7390,"right");
        }
        falls(7770,0);jump(7915,8092);go(8250);vent(47);jump(8256,8464);
        jump(8915,9072);falls(9230,64);
        go(9370);vent(75);jump(9372,9535);go(9632);vent(0);jump(9632,9810);
        if(high) {
          await retry("pit",9870,"right");
          expect(cave().found,"Lost little moth on retry");
        }
        go(10614);standingJump(522);
        jump(10674,10856);standingJump(442);
        jump(10831,10709);expect(feet()===294,"Missed the switchback");
        jump(10714,10842);expect(feet()===222,"Missed the top shelf");
        jump(10967,11148);
        falls(11460,105);jump(11665,11865);
        if(high) {
          hold(52);draw();
          expect(!Cavern.floor(11865,281),"Crust stayed solid");
          hold(29);draw();
          await retry("pit",11190);
          falls(11460,105);jump(11665,11865);
        }
        jump(11980,12190);jump(12299,12465);jump(12594,12787);jump(12892,13099);
        if(high) {
          // Cross behind the jet so this run tests the gap itself.
          go(13576);vent(90);
          await retry("pit",13130,"right");
        }
        go(13576);vent(90);jump(13590,13770);jump(13864,14009);
        go(14113);vent(36);jump(14118,14308);falls(14460,125);go(14695);
        expect(cave().exit && cave().found===(route!=="low"),"Missed overlook or wrong moth");
        hold(50,"leftup");draw();
        expect(feet()===390 && x()===14800,"No warning before earthquake");
        hold(118,"leftup");draw();
        expect(!endState && feet()>VIEW_H && x()>14850,"Did not fall down the shaft");
        until(()=>endState);
        expect(endState==="win" && modalTitle.textContent===level.win.title,"No victory");
        expect(scenes.join()==="wish,memory" && !prompts,"Repeated revelation or key prompt");
        PictureCue.show=show;
        return {route,total,retries,scenes};
      },route);
      await page.evaluate(()=>modalEl.click());
      await page.waitForFunction(()=>levelId==="lavaRun" && running,null,{polling:50,timeout:15000});
      await page.evaluate(()=>{
        if(cameFrom!=="lavaCave" || !tubeScripted()) throw Error("Missing Lava Run intro");
        for(let i=0;i<400 && tubeScripted();i++) {tick();if(i%60===0) draw();}
        if(tubeScripted() || endState) throw Error("Lava Run handoff failed");
      });
      console.log(result);
    }
    if(errors.length) throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(err=>{console.error(err);process.exitCode=1;});
