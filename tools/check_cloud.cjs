// Exercise both handoffs and fly Cloud with ordinary directional input.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage(), errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    console.log(await page.evaluate(async()=>{
      const x=()=>player.x+player.w/2, y=()=>player.y+player.h/2;
      const sky=()=>shared.sky;
      const count=list=>list.filter(Boolean).length;
      function expect(ok,msg) {
        if(!ok) throw Error(msg+" at "+[levelId,tickCount,x(),y(),endState]);
      }
      async function next(id) {
        const previous=levelId;
        modalEl.click();
        for(let i=0;!running && i<400;i++) await new Promise(resolve=>setTimeout(resolve,25));
        expect(running && levelId===id && cameFrom===previous,"Lost handoff to "+id);
        draw();
      }
      function step(input="") {
        expect(!endState && tickCount<6500,"Flight stalled");
        for(const key of Object.keys(keys)) keys[key]=input.includes(key);
        tick();
        if(tickCount%60===0) draw();
      }
      const steer=height=>y()+3*player.downwardForce>height ? "rightup" : "right";

      await startLevel("sun");
      finish("win");
      await next("cloud");
      expect(sky().scene==="lesson" && !enemies.length,"Bad opening");
      while(anyScripted()) step();
      step("rightdown");
      expect(player.hidden && player.action==="hide","No pillow dive");
      while(!sky().rebound) step("rightdown");
      expect(player.downwardForce<0,"Cloud bank failed to catch Momo");
      while(!sky().strikes) step("rightup");
      expect(!sky().free && player.speed<0 && sky().bumps>0,"Missed the storm or flew past the bird");
      const bumps=sky().bumps;
      expect(bumps===count(sky().discharged),"Same storm hit twice");
      while(!sky().free) step(anyScripted()?"":steer(sky().lead.v));
      while(!endState) step(anyScripted()?"":steer(512));
      expect(endState==="win" && count(sky().found)<6 && count(sky().sung)<7,"Pickups required");

      // Try for the full melody on a fresh flight. Follow the bird inside
      // the gust, then follow the rising and falling line of feathers.
      await startLevel("cloud");
      const s=sky();
      expect(!s.free && !s.struck && !s.bumps && !s.found.length && !s.sung.length,"Stale flight");
      const goals=[[820,327],[1510,204],[2530,428],[3590,195],[4620,404],[5650,186],[6610,389],
        [7450,452],[8150,210],[8690,394],[9050,435],[9500,362],[10200,312],[10550,306],
        [10796,228],[11042,181],[11288,195],[11534,275],[11780,375],[12026,411],[12336,426],[12592,353],[12848,232],[13104,159],
        [13360,200],[13616,316],[13872,393],[14110,351]];
      function fly() {
        if(anyScripted()) return "";
        if(s.struck && !s.free && x()>9050) return steer(s.lead.v);
        let [u,v]=[675,327];
        for(const [a,b] of goals) {
          if(x()<=a) return steer(v+(b-v)*(x()-u)/(a-u));
          u=a;v=b;
        }
        throw Error("Missed the farewell");
      }
      let peak=0;
      const scenes=[];
      while(!endState) {
        if(scenes.at(-1)!==s.scene) scenes.push(s.scene);
        step(fly());
        peak=Math.max(peak,player.speed);
      }
      expect(scenes.join()==="lesson,fly,gust,fly,catch,fly,goodbye","Missing scene");
      expect(s.joined && peak>5 && !s.bumps && !s.strikes,"Lost the flock");
      expect(count(s.found)===6 && count(s.sung)===14,"Incomplete melody");
      expect(s.free && endState==="win" && y()>675,"Interrupted the fall");
      const win=tickCount;
      await next("falling");
      step();
      draw();
      return {bumps,scenes,friends:count(s.found),feathers:count(s.sung),peak,win,next:levelId};
    }));
    if(errors.length) throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
