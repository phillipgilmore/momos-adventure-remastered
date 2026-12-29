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
        let previous;
        for(let i=0;i<520 && !s.scene && !endState;i++){
          const dx=w.x-(player.x+player.w/2);
          const dy=w.ringY+(w.travel||0)*Math.sin(tickCount*.032)-(player.y+player.h/2);
          const press=s.pipe<1?"down":Math.abs(dx)>30?(dx>0?"right":"left"):(dy<0?"up":"down");
          if(previous!==press) draw();
          previous=press;
          for(const key in keys) keys[key]=press===key;
          tick();
        }
        if(s.freed!==index+1) throw Error("Missed ring at winch "+index);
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
    if(errors.length) throw Error(errors.join("\n"));
    console.log("Both winches, the ore rake, the lookout, Earth Warden and retry passed.");
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
