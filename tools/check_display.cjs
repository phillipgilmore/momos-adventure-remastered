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

    // Check the real alpha of the cropped artwork against the collision map.
    await page.evaluate(()=>{
      const s=shared.meadow, {trees,ground,field}=s.art, {drawImage}=ctx;
      const roots=new Set();
      // One probe per bank, log and crate, including the double stack.
      const probes=new Set([470,1550,2080,5267,6175,8578,10590,11266,
        1030,7390,7700,8164,3255,3710,3812,6451,9331,9450]);
      ctx.drawImage=function(pic,...args) {
        if(pic===ground[0] || pic===ground[1] || pic===field[2]) {
          const [x,y,w,h]=args;
          for(const p of probes) {
            if(p<x || p>=x+w) continue;
            const row=Math.floor((surfaceAt(p)+2-y)*pic.height/h);
            if(row<0 || row>=pic.height) continue;
            const col=Math.floor((p-x)*pic.width/w);
            if(pic.getContext("2d").getImageData(col,row,1,1).data[3]>128) probes.delete(p);
          }
        }
        if(trees.includes(pic) && pic!==trees[2]) {
          const [x,y,w,h]=args;
          const foot=this.getTransform().transformPoint({x:x+w/2,y:y+h});
          const worldX=foot.x*VIEW_W/canvas.width+s.camera;
          // A log or crate can sit between the canopy and bare soil.
          const bankY=surfaceAt(worldX>=744 && worldX<1140 ? 700 : worldX);
          if(!solidAt(worldX,bankY)) throw Error("Tree outside bank at "+worldX);
          const depth=foot.y*VIEW_H/canvas.height-bankY;
          const row=Math.floor(pic.height*(1-depth/h));
          if(row<0 || row>=pic.height) throw Error("Unanchored tree at "+worldX);
          const pixels=pic.getContext("2d").getImageData(0,row,pic.width,1).data;
          let covered=0;
          for(let i=3;i<pixels.length;i+=4) if(pixels[i]>128) covered++;
          if(covered<pic.width*.35) throw Error("Exposed roots at "+worldX);
          roots.add(Math.round(worldX));
        }
        return drawImage.call(this,pic,...args);
      };
      try {
        for(const x of [0,1290,1350,1490,1600,2600,3800,5000,6200,7400,8600,9800,10900]) {
          s.camera=x;
          draw();
        }
      } finally {ctx.drawImage=drawImage;}
      if(roots.size!==13) throw Error("Missing or drifting trees "+[...roots]);
      if(probes.size) throw Error("Air below hooves at "+[...probes]);
      finish("caught");
    });
    await resize(1024,768);
    assert.equal((await state()).at(-1),"caught");
    await page.evaluate(async()=>{
      await startLevel("beach");
      while(beachScripted() && tickCount<300) tick();
      if(beachScripted() || !onGround(player)) throw Error("Beach landing");
      const start=player.y;
      for(let frame=1;frame<=56;frame++) {
        keys.up=frame===1;
        tick();
        if(frame===28 && Math.abs(start-player.y-172)>.01) throw Error("Jump apex");
      }
      if(player.y!==start || player.downwardForce!==0) throw Error("Jump landing");
      draw();
    });
    await page.evaluate(async()=>{
      await startLevel("home");
      const s=shared.home;
      s.launch={x:9560,y:180,camera:9229};
      s.film=s.parade+Procession.length-1;
      tick();
      draw();
    });
    await resize(1920,900);
    assert.equal((await state()).at(-1),"win");
    assert.ok(await page.evaluate(()=>shared.home.camera===10120-VIEW_W/2));
    assert.deepEqual(errors,[]);
    console.log("Checked resizing, Meadow roots and footholds, a paused loss, the Beach jump and the Leaf Day ending.");
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
