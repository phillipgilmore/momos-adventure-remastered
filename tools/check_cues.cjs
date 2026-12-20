// Check the clues themselves. Start beside each pipe, then give Momo
// only the input shown on screen until she reaches the release ring.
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
      let cue;
      PictureCue.show=(action,opts)=>{cue=action;show(action,opts);};
      const inputs={swim:"up",dive:"down",run:"right",left:"left",hide:"down"};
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
          cue=undefined;
          Sea.cues();
          if(previous!==cue) draw();
          if(!inputs[cue]) throw Error("Missing cue at winch "+index+" tick "+tickCount);
          previous=cue;
          for(const key of Object.keys(keys)) keys[key]=inputs[cue]===key;
          tick();
        }
        if(s.freed!==index+1) throw Error("Missed ring at winch "+index);
      }
      if(s.scene!=="hug") throw Error("No turtle reunion");

      await startLevel("ruby");
      function ride(track,x,expected){
        const cart=shared.mineCarts[track];
        cart.x=x;
        player.x=x+CART_WIDTH/2-player.w/2;
        player.y=cart.floor-CART_HEIGHT-player.h;
        player.downwardForce=0;
        cue=undefined;
        draw();
        if(cue!==expected) throw Error("Wrong cue at cart "+track);
      }
      ride(0,level.oreSorters[0].x-CART_WIDTH/2-75,"jump");
      ride(1,shared.mineInspections[0].stop,"hide");
      PictureCue.show=show;
      finish("scanned");
      if(getComputedStyle(modalEl.querySelector(".retry")).display==="none")
        throw Error("No retry icon");
    });
    await page.locator("#modal-button").press("Enter");
    await page.waitForFunction(()=>running && levelId==="ruby",null,{polling:50});
    if(errors.length) throw Error(errors.join("\n"));
    console.log("Both winches, the ore rake, the lookout and retry passed.");
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
