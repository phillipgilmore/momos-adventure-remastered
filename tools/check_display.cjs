// Exercise the real ResizeObserver while the simulation clock is stopped.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:1080,height:675}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const state=()=>page.evaluate(()=>[levelId,tickCount,player.x,player.y,endState]);
    async function resize(width,height) {
      const before=await state();
      const scale=Math.min(width/1080,height/675);
      const w=Math.round(Math.min(width,1440*scale)),h=Math.round(675*scale);
      await page.setViewportSize({width,height});
      await page.waitForFunction(([w,h])=>{
        const r=canvas.getBoundingClientRect();
        return r.width===w && r.height===h && Math.abs(r.x*2+w-innerWidth)<1 &&
          Math.abs(r.y*2+h-innerHeight)<1;
      },[w,h],{polling:30,timeout:3000});
      const result=await page.evaluate(()=>{
        const edge=document.getElementById("surround");
        const painted=c=>c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255;
        return [VIEW_W,painted(canvas),edge.hidden,edge.hidden || painted(edge)];
      });
      assert.deepEqual(result,[Math.max(1080,Math.min(1440,Math.round(675*width/height))),
        true,width===w && height===h,true],width+"x"+height);
      assert.deepEqual(await state(),before);
    }
    await page.evaluate(async()=>{
      await startLevel("meadow");
      while(shared.meadow.scene==="lost" && tickCount<2000) tick();
      if(shared.meadow.scene!=="run") throw Error("No control after the opening");
      draw();
    });
    for(const size of [[1920,1080],[1365,768],[1280,1024],[390,844],[844,390],[2560,1080],[1440,675]])
      await resize(...size);

    // Compare actual painted root positions in world space on both sides of the river.
    await page.evaluate(()=>{
      const s=shared.meadow, {trees}=s.art, {drawImage}=ctx;
      const roots=new Set();
      ctx.drawImage=function(pic,...args) {
        if(trees.includes(pic) && pic!==trees[2]) {
          const [x,y,w,h]=args;
          const foot=this.getTransform().transformPoint({x:x+w/2,y:y+h});
          const worldX=foot.x*VIEW_W/canvas.width+s.camera;
          const bankY=foot.y*VIEW_H/canvas.height-18;
          if(!Meadow.solid(worldX,bankY+.01) || Meadow.solid(worldX,bankY-1))
            throw Error("Unanchored tree at "+[worldX,bankY]);
          roots.add(Math.round(worldX));
        }
        return drawImage.call(this,pic,...args);
      };
      try {
        for(const x of [1290,1350,1490,1600]) {
          s.camera=x;
          draw();
        }
      } finally {ctx.drawImage=drawImage;}
      if(roots.size!==4) throw Error("Drifting river trees "+[...roots]);
      finish("caught");
    });
    await resize(1024,768);
    assert.equal((await state()).at(-1),"caught");
    await page.evaluate(async()=>{
      await startLevel("home");
      const s=shared.home;
      s.launch={x:9560,y:180,camera:9229};
      s.film=1279;
      tick();
      draw();
    });
    await resize(1920,900);
    assert.equal((await state()).at(-1),"win");
    assert.ok(await page.evaluate(()=>shared.home.camera===10120-VIEW_W/2));
    assert.deepEqual(errors,[]);
    console.log("Resized Meadow, both riverbanks, a paused loss and the Leaf Day ending.");
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
