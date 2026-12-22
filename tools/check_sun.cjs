// Fly from the Sun Gate to Cloud with the ordinary four input buttons.
// No warping, invulnerability, forced scene changes or clock jumps.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:568,height:320}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const results=await page.evaluate(async()=>{
      const state=()=>shared.sun, x=()=>player.x+player.w/2;
      const expect=(ok,msg)=>{
        if(!ok) throw Error([msg,levelId,tickCount,state()?.scene,x(),player.y,endState].join(" "));
      };
      function step(input="") {
        expect(!endState && tickCount<4900,"stalled");
        for(const k of Object.keys(keys)) keys[k]=input.includes(k);
        tick();
        if(tickCount%100===0 || endState) draw();
      }
      async function next(id) {
        modalEl.click();
        for(let i=0;i<500 && !running;i++) await new Promise(r=>setTimeout(r,15));
        expect(running && !endState && levelId===id,"bad transition to "+id);
        draw();
      }
      async function retry(part) {
        expect(endState==="caught","missed hazard");
        await next("sun");
        expect(state().scene===part,"wrong checkpoint");
      }
      async function start() {
        await startLevel("sun");
        expect(running && !savedSpot && state().scene==="arrival","stale checkpoint");
        while(anyScripted()) step();
        expect(onGround(player) && state().floor===0,"bad landing");
      }
      function garden() {
        const {floor}=state();
        if(floor==null) return "right";
        if(floor===1 || floor===6 || floor===9 && x()>3460) return "down";
        return x()>=[396,0,1112,1447,1810,2110,0,2827,3176,4000][floor]?"rightup":"right";
      }
      function fly(shield) {
        // A clean slalom misses the flowers. For the shield test we rise
        // early, deliberately fly through the swarm, then get a second one.
        const d=state().pace;
        const dives=shield?[[620,1060],[3190,3650]]:[[620,1330],[2000,2610],[3190,4230]];
        return [...dives,[4830,5320],[5748,6640],[7120,7568]]
          .some(([a,b])=>d>=a && d<b)?"down":"";
      }
      function orbit() {
        const {angle,opened}=state(),count=opened.filter(Boolean).length;
        const a=(angle+Math.PI*2)%(Math.PI*2);
        if(!count || a>=count*2*Math.PI/3-.07) return "down";
        const offset=a-(count-1)*2*Math.PI/3;
        return offset>.5 && offset<.6?"rightup":"right";
      }
      function dawn() {
        const {floor}=state();
        return floor!=null && x()>=[255,542,918,1220,1800][floor]?"rightup":"right";
      }

      // An isolated scorch is recoverable. Repeated misses before Momo
      // has cooled should still cost her a try.
      await start();
      while(state().scene!=="scald") step("right");
      while(anyScripted()) step();
      expect(state().heat>0 && state().floor===0,"no hot-foot rebound");
      while(!endState) step("right");
      await retry("garden");
      expect(state().heat===0,"heat leaked between attempts");
      while(state().floor!==4) step(garden());
      while(!endState) step();
      await retry("garden");
      expect(state().floor===4,"lost garden checkpoint");
      for(let i=0;i<155;i++) step("down");
      expect(player.hidden && !endState,"pillow did not shelter Momo from a low ember");

      // Stay high under the first hanging reef. Then fly without any
      // pickups, fail after the midpoint, and complete the harder half.
      await start();
      while(state().scene!=="ride") step(anyScripted()?"":garden());
      while(!endState) step();
      await retry("ride");
      expect(state().pace===0,"skipped first flight");
      while(state().pace<4000) step(fly(false));
      expect(!state().shield && !state().spent,"unintended rescue");
      while(!endState) step("down");
      await retry("ride");
      expect(state().pace===3840,"lost flight midpoint");
      while(state().scene==="ride") step(fly(false));
      expect(!state().spent && !state().petals.some(Boolean),"needed a flower");
      while(anyScripted()) step();

      // Light the top flower, hit a thorn, then jump anticlockwise.
      for(let i=0;i<27;i++) step("down");
      while(!endState) step("right");
      await retry("orbit");
      expect(state().opened[0] && !state().opened[1],"forgot an open blossom");
      while(state().angle> -2) step(state().angle<=-.5 && state().angle>-.58?"leftup":"left");
      for(let i=0;i<28;i++) step("down");
      expect(state().opened[2],"cannot go the other way around the moon");
      while(!endState) step("left");
      await retry("orbit");
      expect(state().opened.filter(Boolean).length===2 && state().angle<0,"wrong side of moon");
      while(state().scene==="orbit") {
        const a=state().angle;
        step(a>0 && a<2.18?"down":a< -2.58 && a> -2.67?"leftup":"left");
      }
      while(anyScripted()) step();
      while(!state().hops) step("right");
      expect(player.downwardForce<0 && !endState,"missed the cloud rebound");
      while(!endState) step("right");
      expect(endState==="win","could not recover on final ray");

      await start();
      const seen=new Set(), pads=new Set(),rays=new Set();
      let spent=false, protectedAgain=false, inverted=false;
      while(!endState) {
        const s=state();
        seen.add(s.scene);
        if(s.floor!=null && s.scene==="garden") pads.add(s.floor);
        if(s.floor!=null && s.scene==="dawn") rays.add(s.floor);
        if(s.spent===2320) spent=true;
        if(spent && s.shield) protectedAgain=true;
        if(s.scene==="orbit" && Math.abs(s.angle)>3 && !onGround(player)) {
          expect(player.y+player.h<675,"off screen");
          inverted=true;
        }
        const action={garden,ride:()=>fly(true),orbit,dawn}[s.scene];
        step(action?.());
      }
      expect(endState==="win" && seen.has("wake") && seen.has("eclipse") && seen.has("sendoff"),"missing story");
      expect(pads.size===10 && rays.size===5 && state().opened.filter(Boolean).length===3,"missed a crossing");
      expect(spent && protectedAgain && inverted,"missed shield or gravity change");
      const duration=tickCount;
      await next("cloud");
      expect(shared.sky.scene==="lesson" && cameFrom==="sun" && journey.has("sun"),"lost the ray launch");
      return {duration,pads:pads.size,rays:rays.size,scenes:[...seen],destination:levelId};
    });
    if(errors.length)throw Error(errors.join("\n"));
    console.log(results);
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
