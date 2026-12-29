// The full-level input tests cover platforming. Here we start just before
// each handoff and take the actual win cards through both sides of the fork.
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
      let pending;
      window.requestAnimationFrame=fn=>{
        if(endState) pending=fn;
        return 1;
      };
      window.cancelAnimationFrame=()=>{pending=null;};
      function expect(ok,why) {
        if(!ok) throw Error(why+" at "+levelId+" tick "+tickCount+", leaves "+Crown.count());
      }
      function advance(n,input="") {
        for(const key in keys) keys[key]=input.includes(key);
        for(let i=0;i<n && !endState;i++) {
          tick();
          if(i%15===0 || endState) draw();
        }
      }
      async function next(id,leaves,result="win") {
        expect(Crown.count()===leaves && endState===result,"Wrong exit "+endState+" at "+[player.x,player.y]);
        const earned=shared.crown.leaves.has(levelId);
        expect(modalEl.classList.contains("leaf-award")===earned,"Wrong win portrait");
        if(earned) {
          await modalFace.decode();
          const card=document.getElementById("modal-crown");
          function widthAt(t) {
            const frame=pending;
            pending=null;
            frame(t);
            const row=card.getContext("2d").getImageData(0,card.height*.64,card.width,1).data;
            let width=0;
            for(let i=3;i<row.length;i+=4) if(row[i]>200) width++;
            return width;
          }
          const before=widthAt(0);
          expect(before>0 && widthAt(1600)>before*1.25,"No close-up");
          // Dismiss Ice mid-flight. All other reveals should settle once.
          if(levelId!=="ice") expect(widthAt(2750)>0 && !pending,"Portrait never settled");
          expect(Crown.count()===leaves,"Portrait awarded a second leaf");
        }
        modalEl.click();
        expect(!pending,"Animation survived dismissal");
        for(let i=0;i<500 && !running;i++) await new Promise(r=>setTimeout(r,25));
        expect(running && levelId===id && Crown.count()===leaves && shared.crown.pickedAt===null,"Bad handoff");
      }
      function approachGate() {
        Object.assign(shared.jungle,{phase:"walk",age:80,rest:8,x:8000,y:5,memories:2,
          greeted:true,guardPassed:true,revealed:true});
        level.water=false;
        momoSheet=shared.jungle.plain;
        player.x=8350-player.w/2;player.y=510-player.h;
        advance(250,"right");
      }
      function reunion(leaves) {
        Object.assign(shared.home,{film:970,launch:{camera:0,x:7000,y:470}});
        advance(110);
        expect(Crown.count()===leaves,"Changed before the embrace");
        advance(210+Procession.length);
        expect(endState==="win","Missing ending");
      }
      await startLevel("volcano");
      const neck=level.dinoRide.back.x0+5;
      let y=240;
      while(y<400 && !solidAt(neck,y)) y++;
      player.x=neck-player.w/2;player.y=y-player.h;
      advance(5);
      expect(player.ride==="slide" && Crown.count()===1,"Leaf collected before reaching the neck");
      advance(10);
      expect(player.ride==="slide" && Crown.count()===2,"Missing pickup on the neck");
      advance(185);
      await next("ice",2);
      // All loss cards use this same dynamic garland. Only the crown
      // should get an extra copy of the foreground, never the whole face.
      const canvas=document.getElementById("modal-crown");
      const pixels=()=>canvas.getContext("2d").getImageData(0,0,400,400).data;
      const faces=new Set(Object.values(MODALS).map(m=>m.face).filter(f=>!f.includes("grin")));
      for (const face of faces) {
        await Crown.portrait(face,false);
        const image=pixels();
        expect(image[3]===0 && image.some((v,i)=>i%4===3 && v===255),"Missing transparent crown on "+face);
        if (face.includes("chilly")) {
          // The centre leaf sits behind the ice's translucent upper facet.
          const offset=4*(200+80*400);
          expect(image[offset+2]>100 && image[offset+3]>220,"Crown outside ice");
        }
      }
      const late=Crown.portrait(MODALS.netted.face,false);
      Crown.portrait(MODALS.captured.face,false);
      const bare=pixels();
      await late;
      expect(pixels().every((v,i)=>v===bare[i]),"A late net covered the next portrait");
      advance(135); // Let her land in the snow and shake it off.
      player.x=11240-player.w/2;player.y=590-player.h;
      advance(45);
      expect(Crown.count()===2,"Leaf collected before sliding");
      advance(45);
      expect(Crown.count()===3,"Missed the leaf on the ice");
      advance(90);
      await next("lavaCave",3,"blue");
      Object.assign(shared.cavern,{intro:false,landed:true,welcomed:true,found:true,
        exit:{at:tickCount,from:14745,height:390}});
      advance(35);
      expect(Crown.count()===4,"Missed the overlook before the quake");
      advance(195);
      await next("lavaRun",4);
      shared.run.intro=false;
      shared.run.egg.x=6900;
      shared.run.exit={at:tickCount,x:7240};
      advance(35);
      expect(Crown.count()===5,"Missed the bank before the egg hatched");
      advance(365);
      await next("underwaterCave",5);
      tickCount=3500;
      Object.assign(shared.deep,{song:217,notes:[100,200,300],startX:10175,startY:310});
      advance(20);
      expect(Crown.count()===6,"Missed the leaf on the whale's back");
      advance(300);
      await next("sea",6);
      for(const retry of [false,true]) {
        Object.assign(shared.sea,{freed:2,captured:true,ship:5900});
        player.x=8765;player.y=231;
        if(!retry) {
          advance(110,"down");
          expect(shared.sea.riding && Crown.count()===6,"Waiting beside the wake collected the leaf");
        }
        advance(85,"rightdown");
        expect(Crown.count()===7,"Missing reef leaf or duplicate after a retry");
        if(!retry) await startLevel("sea",true);
      }
      advance(130,"rightup");
      await next("jungle",7);
      approachGate();
      await next("home",8);
      reunion(8);
      expect(Crown.count()===9,"Missing last leaf");
      document.getElementById("ending-replay").click();
      advance(1290+Procession.length);
      expect(Crown.count()===9 && endState==="win","Replaying changed the crown");

      // Skip the upper levels' platforming but exercise every transition,
      // including both ways back into the lower path's shared scenery.
      for(const sky of [false,true]) {
        showTitle();
        await startLevel("ice");
        for(const id of ["moon","moonBase","ruby",...(sky ? ["sun","cloud","falling"] : ["beach","sea"]),"jungle"]) {
          const exit=sky && id==="sun" ? "blue" : "win";
          if(levelId==="ruby") {
            Object.assign(shared.geode,{scene:"promise",age:202});
            advance(4);
            expect(shared.crown.ruby,"No crystal at the shrine");
          }
          finish(exit);
          await next(id,2,exit);
          expect(!Crown.eligible(),"Upper route resumed collecting");
          expect(shared.crown.ruby===!["moon","moonBase","ruby"].includes(id),"Unexpected crystal status");
        }
        approachGate();
        await next("home",2);
        reunion(2);
        expect(Crown.count()===2 && shared.crown.ruby && !shared.crown.lower,"Moon trip changed in the finale");
      }
      showTitle();
      await startLevel("meadow");
      expect(!Crown.count(),"A new game inherited the old crown");
      return "Nine leaves, retry and reunion replay passed. Both Moon routes kept the ruby to the portrait.";
    }));
    if(errors.length) throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
