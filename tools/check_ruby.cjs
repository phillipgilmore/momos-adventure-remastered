// Run both forks through the actual controls. No clock jumps or warps.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const result=await page.evaluate(async()=>{
      const expect=(ok,msg)=>{
        if(!ok) throw Error([msg,tickCount,player.x,player.y,endState].join(" "));
      };
      const x=()=>player.x+player.w/2;
      function step(input="") {
        for(const k of Object.keys(keys)) keys[k]=input.includes(k);
        tick();
      }
      async function enter() {
        await startLevel("ruby");
        expect(!shared.crown.lower && !shared.crown.ruby,"premature crystal");
        PictureCue.show=()=>{throw Error("Button tutorial in Ruby Mine");};
        await Promise.all(enemies.flatMap(e=>e.right.map(pic=>pic.decode())));
        expect(!shared.geode.songs && !rubyStorySeen.arrival,"uncleared echoes");
      }
      async function proceed(id) {
        modalEl.click();
        for(let i=0;i<500 && !running;i++) await new Promise(r=>setTimeout(r,10));
        expect(running && levelId===id && !endState,"bad transition to "+id);
      }

      // Let a ruby settle, then stand and watch it fall. Start a fresh
      // run to prove a missed rake leads to a safe, usable checkpoint.
      await enter();
      for(let t=0;t<122;t++) step();
      for(let t=0;t<10;t++) step("right");
      step("rightup");
      for(let t=0;t<38;t++) step("right");
      for(let t=0;t<90;t++) step("down");
      expect(shared.ruby[0].quiet && !shared.ruby[0].fallenAt,"pillow did not calm first gem");
      for(let t=0;t<43;t++) step();
      expect(shared.ruby[0].fallenAt,"unstable gem did not drop");

      async function cross(sun,miss=false) {
        await enter();
        const s=shared.geode,scenes=new Set(),baskets=new Set(),slings=new Set();
        let wait=164,transfers=0,hops=0,shields=0,turned=false;
        for(let t=0;t<5900 && !endState;t++) {
          const px=x(),feet=player.y+40,c=riddenShuttle(),ground=onGround(player);
          let input="right";
          if(anyScripted()) input="";
          else if(px<2300) {
            const early=px<163 || px>2110;
            const edge=px>=1450&&px<1551 || px>1680&&px<1771 || px>1900&&px<1971;
            if(miss!=="relay" && s.opened===null && ground && px>=925 && px<1034 && feet<228) input="down";
            else if(ground && !keys.up && !early && !edge) input="rightup";
            if(!ground && player.downwardForce>=0 && level.rubies.some(g=>
              Math.abs(px-g.box[0]-39)<=4 && feet<g.box[1])) input="";
          } else if(c) {
            input="";
            if(c.x>=c.right-8 && !c.transfer && c.departed) input=c.basketDock && miss!=="pit"?"rightup":"right";
            else if(c.transfer && c.right-c.x<44 && !keys.up) input="up";
            else if(miss!=="rake" && level.oreSorters.some(o=>o.x-px<=96 && o.x>px)) input="up";
            else if(miss==="scan" && px>4410) input="";
            else input="down";
          } else if(s.flight) input="";
          else if(px>=3010 && px<3900) {
            const loads=level.lifts.filter(l=>l.crane);
            const cab=loads.find(l=>Math.abs(liftFloor(l).y-feet)<2 && Math.abs((liftFloor(l).x0+l.w/2)-px)<l.w/2+18);
            if(ground && cab) {
              slings.add(cab.pivot);
              const x0=liftFloor(cab).x0;
              if(miss==="ride") {
                const offset=px-x0;
                let lo=px,hi=px;
                for(let k=0;k<cab.period;k++) {
                  step();
                  const deck=liftFloor(cab);
                  lo=Math.min(lo,x());hi=Math.max(hi,x());
                  expect(Math.abs(x()-deck.x0-offset)<.1 &&
                    Math.abs(player.y+player.h-deck.y)<1,"slipped off swinging load");
                }
                expect(hi-lo>120 && !endState,"load did not swing");
                return;
              }
              if(px<x0+cab.w*.62) input="right";
              else if(x0+cab.w/2>cab.pivot+38 || cab===loads.at(-1)) input="rightup";
              else input="";
            } else {
              const next=loads[slings.size];
              if(next && px>=liftFloor(next).x0+next.w/2 && player.downwardForce>=0) input="";
            }
          }
          else if(px>=5150 && px<6100) {
            const cab=level.lifts.find(l=>l.basket && px>l.x-20 && px<l.x+l.w+20);
            if(ground && cab) baskets.add(cab.x);
            if(ground && !keys.up && miss!=="pit") input="rightup";
            if(!ground && player.downwardForce>=0 && level.lifts.some(l=>l.basket &&
              Math.abs(l.x+l.w/2-px)<4 && liftFloor(l).y>feet)) input="";
          }
          else if(ground && (px>=2315&&px<2430 || px>4190&&px<4300&&feet>900 ||
            px>6310&&px<6390&&feet>1220)) input="rightup";
          else if(!ground && shared.mineCarts.some(a=>a.shuttle && !a.departed && Math.abs(a.x+46-px)<5)) input="";
          else if(px>=7915 && px<7964 && ground && miss!=="drill") input=Ruby.drillStroke().open?"rightup":"";
          else if(px>8425 && px<8500) input="";
          else if(px>=8900 && s.songs===0) input="down";
          else if(px>=9450 && s.songs===1) input="up";
          else if(s.waiting) {
            turned=true;
            input=px>9921?"left":"down";
          }
          else if(miss==="backtrack" && px>=level.forkLift.x && ground && feet>=level.forkLift.low-1) {
            for(let k=0;k<95;k++) {
              step("left");
              const h=level.viewHeight/Ruby.zoom();
              const view={x:x(),y:player.y-level.lookUp,w:h*VIEW_W/VIEW_H,h};
              Ruby.camera(view);
              expect(footXs(player)[0]>=level.forkLift.x,"walked under the shrine");
              expect(player.y>=view.y && player.y+player.h<=view.y+h,"lost Momo at fork");
            }
            expect(!endState && footXs(player)[0]<level.forkLift.x+5,"missed left edge");
            draw();
            return;
          }
          else if(!sun && ground && px>=12610 && px<12628) input="rightup";
          else if(!sun && px>11280 && px<11450 && s.quiet<12) input="down";
          else if(sun && px>=11970 && px<11995 && s.spent) input="down";
          else if(sun && ground) {
            if(px>=12274 && px<12320 && wait>0) {input="down";wait--;}
            else if([10390,11788,11970,12276,12516,12730].some(k=>px>=k && px<=k+40)) input="rightup";
          }
          step(input);
          if(s.flight?.age===1) {
            if(s.flight.transfer) transfers++;
            else hops++;
          }
          if(s.ward===98) shields++;
          if(shared.rubyStory) {
            scenes.add("discovery");
            const guards=enemies.filter(e=>e.kind.sprite==="gateWarden" && !e.solar && e.homeX>=level.galleryChase.gate);
            expect(guards.length && guards.every(e=>!e.packHeat && !e.burnout),"Earth pack drained before pursuit");
          }
          if(s.scene) scenes.add(s.scene);
          if(t%233===0 || s.scene==="gate" && s.age===51 || s.scene==="promise" && s.age===145) draw();
        }
        if(miss) {
          const failure={relay:"zapped",rake:"sorted",scan:"scanned",pit:"pit",drill:"drilled"}[miss];
          expect(endState===failure,"missed hazard "+miss);
          if(miss==="relay") return;
          await proceed("ruby");
          const spawn=miss==="drill"?7760:miss==="scan"?4210:2360;
          expect(x()===spawn && !anyScripted() && onGround(player),"bad rail retry");
          expect(shared.geode.opened!==null,"cleared curtain returned");
          if(miss==="drill") {
            expect(shared.geode.broken,"track repaired on retry");
            for(let k=0;k<300 && !endState && x()<8200;k++) {
              const launch=x()>=7915 && x()<7964 && onGround(player);
              step(launch ? (Ruby.drillStroke().open?"rightup":"") : "right");
            }
            expect(!endState && x()>=8200 && onGround(player),"cannot clear drill on retry");
          }
          draw();
          return;
        }
        expect(endState===(sun?"blue":"win"),"failed route");
        expect(s.opened>0 && baskets.size===4,"skipped the relay or a basket");
        expect(slings.size===3 && s.broken,"skipped a crane or the drill");
        expect(hops===2 && transfers===1 && s.songs===3 && turned,"skipped a rail or a prism");
        expect(["freight","discovery","promise","gate"].every(name=>scenes.has(name)),"missing film");
        expect(sun?shields===2:s.quiet===12,"missed the foal recharge or the lower scanner");
        const ticks=tickCount;
        expect(shared.crown.ruby && !shared.crown.lower,"missing crystal leaf");
        await proceed(sun?"sun":"beach");
        expect(shared.crown.ruby && !shared.crown.lower,"lost crystal at portal");
        draw();
        return {destination:levelId,ticks,transfers,hops,cranes:slings.size,baskets:baskets.size,songs:s.songs,shields};
      }
      for(const miss of ["relay","rake","scan","pit","drill","ride","backtrack"]) await cross(false,miss);
      return [await cross(false),await cross(true)];
    });
    if(errors.length) throw Error(errors.join("\n"));
    console.log(result);
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
