// Navigate by the actual pipe and moving ring. Later levels should never
// need to draw an input prompt, even during a first visit or a retry.
const {chromium}=require("playwright");

async function check(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:568,height:320}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    await page.evaluate(async()=>{
      const show=PictureCue.show;
      PictureCue.show=()=>{throw Error("Late-game tutorial in "+levelId);};
      await startLevel("sea");
      const s=shared.sea;
      for(const [index,w] of level.rescue.winches.entries()){
        s.captured=true;
        tickCount=2000;
        s.scene=null;
        player.x=w.kelp-player.w/2;
        player.y=400;
        player.downwardForce=0;
        s.child.x=w.kelp-55;
        s.child.y=437;
        let previous,readyTicks=0;
        for(let i=0;i<520 && !s.scene && !endState;i++){
          const dx=w.x-(player.x+player.w/2);
          const dy=w.ringY+(w.travel||0)*Math.sin(tickCount*.032)-(player.y+player.h/2);
          // Linger in the kelp through the light pulse. Only touching the
          // exposed ring should release this rope.
          if(s.pipe===1) readyTicks++;
          const press=readyTicks<=80?"down":Math.abs(dx)>30?(dx>0?"right":"left"):(dy<0?"up":"down");
          if(previous!==press || readyTicks===16 || readyTicks===51) draw();
          previous=press;
          for(const key in keys) keys[key]=press===key;
          tick();
        }
        if(readyTicks<=80 || s.freed!==index+1) throw Error("Missed ring or early release at winch "+index);
      }
      if(s.scene!=="hug") throw Error("No turtle reunion");

      await startLevel("ruby");
      function ride(track,x){
        const cart=shared.mineCarts[track];
        cart.x=x;
        player.x=x+CART_WIDTH/2-player.w/2;
        player.y=cart.floor-CART_HEIGHT-player.h;
        player.downwardForce=0;
        draw();
      }
      ride(0,level.oreSorters[0].x-CART_WIDTH/2-75);
      ride(1,shared.mineInspections[0].stop);
      PictureCue.show=show;
      // Isolate the final Earth patrol with the shrine shield already spent.
      Object.assign(shared.geode,{scene:null,spent:true});
      const guard=enemies.findLast(e=>e.kind.sprite==="gateWarden" && !e.solar);
      Object.assign(guard,{x:12660,y:2706,netCooldown:0,packHeat:246,thrusting:true});
      Object.assign(player,{x:12560,y:2758});
      tickGateWarden(guard);
      if(guard.burnout || !guard.windup) throw Error("Early recharge or missed approach");
      guard.packHeat=405;
      for(let t=0;t<18;t++) tickGateWarden(guard);
      if(!guard.burnout || Math.abs(guard.y+guard.h+guard.pad.bottom-2798)>1)
        throw Error("Boots missed the stone floor");
      player.x=guard.x;
      tickGateWarden(guard);
      if(endState!=="caught") throw Error("Walked through the charging Warden");
      if(getComputedStyle(modalEl.querySelector(".retry")).display==="none")
        throw Error("No retry icon");
    });
    await page.locator("#modal-button").press("Enter");
    await page.waitForFunction(()=>running && levelId==="ruby",null,{polling:50});
    await page.evaluate(async()=>{
      await startLevel("ice");
      const crew=shared.glacier.crew;
      if(crew.length!==3)throw Error("Missing launch patrol");
      await Promise.all(crew.flatMap(e=>[...e.left,...e.right].map(frame=>frame.decode())));
      for(const e of crew) for(const speed of [0,3]){
        const cx=e.x+e.w/2,ground=e.y+e.h;
        Stride.advance(e,speed);
        // Both poses are inside the old broad box. Only the second
        // overlaps a hat or coat, even with a full crown.
        Object.assign(player,{action:"stand",col:0,x:cx+47*e.facing-player.w/2,
          y:ground-player.h-(e.kind===ENEMIES.rookie?79:91)});
        if(IceRun.contact(e)) throw Error("Caught the empty corner of "+e.kind.sprite);
        Object.assign(player,{x:cx-player.w/2,y:ground-player.h});
        if(!IceRun.contact(e))throw Error("Missed the coat of "+e.kind.sprite);
      }
      // Isolate the boot timing from the ceiling lasers and ducts.
      for(const [home,px,py] of [[5540,5448,216],[9455,9455,92]]){
        await startLevel("moonBase");
        const s=shared.lunar, e=s.staff.find(p=>p.home===home);
        const m=e.magnet;
        Object.assign(s,{scene:null,fade:0,zoom:1,camera:px-388});
        Pneumatics.begin(s,px);
        for(const lock of s.locks)if(lock.gate<px)lock.charge=36;
        for(const key in keys)keys[key]=key==="down" && py===92;
        function sample(age,y) {
          Object.assign(player,{x:px-player.w/2,y,downwardForce:0,lifted:true,roll:1});
          s.time=m.period+age-e.phase-1;
          tick();draw();
        }
        sample(m.period-6,py);
        if(endState || m.live || m.charge<.8)throw Error("Unsafe warning at "+home);
        if(py>92){
          sample(5,92);
          if(endState || !m.live)throw Error("Field reached the safe ceiling");
        }
        sample(8,py);
        if(!m.live || endState!=="zapped")throw Error("Missed boot strike at "+home+" ("+endState+")");
      }
    });
    if(errors.length) throw Error(errors.join("\n"));
    console.log("Both winches, the ore rake, the lookout, Earth Warden, retry, launch guards and both boot discharges passed.");
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
