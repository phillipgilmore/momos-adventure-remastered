// Start each trip through the real win screens, then play the street with
// arrow keys only. A perfect run, a few missed jumps and a complete replay.
const {chromium}=require("playwright");
async function check(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    console.log(await page.evaluate(async()=>{
      const card=document.getElementById("ending");
      const skip=document.getElementById("parade-skip");
      function expect(ok,label){
        if(!ok)throw Error(label+" at "+[levelId,tickCount,player.x,player.y,endState]);
      }
      function step(input=""){
        expect(!endState && tickCount<5600+2*Procession.length,"Lost or timed out");
        for(const key of Object.keys(keys))keys[key]=input.includes(key);
        tick();
        if(tickCount%55===0)draw();
      }
      async function win(next){
        finish("win");
        modalEl.click();
        for(let i=0;i<400 && !running;i++)await new Promise(r=>setTimeout(r,25));
        expect(running && levelId===next,"Lost handoff");
      }
      function reunion(s){
        const launch=tickCount;
        const {fillText,drawImage}=ctx;
        const worlds=new Set(Object.values(s.art.cast).filter(pic=>!Array.isArray(pic)));
        expect(worlds.size===15,"Missing a float");
        ctx.drawImage=function(pic,...args) {
          worlds.delete(pic);
          return drawImage.call(this,pic,...args);
        };
        const captions=new Set();
        ctx.fillText=function(text,...args){
          captions.add(text);
          return fillText.call(this,text,...args);
        };
        while(!endState) step("leftdownup");
        draw();
        ctx.fillText=fillText;
        ctx.drawImage=drawImage;
        expect(!worlds.size && skip.classList.contains("hidden"),"Incomplete parade");
        expect(captions.size===1 && captions.has("The End"),"Unexpected reunion captions");
        expect(card.querySelectorAll("button[aria-label] svg").length===2,"Missing ending icons");
        expect(s.film===tickCount-launch && s.film===s.parade+Procession.length,"Interrupted reunion");
        expect(endState==="win" && !running && !card.classList.contains("hidden"),"Missing end card");
      }
      await startLevel("falling");
      await win("jungle");
      await win("home");
      const sky=shared.home;
      expect(sky.art.album.includes("hornbill") && !sky.art.album.includes("kid"),"Wrong sky balloons");
      while(anyScripted()) step();
      step("down");
      expect(player.hidden && player.action==="hide","No pillow on the roof");
      while(sky.film<0){
        const x=player.x+player.w/2;
        const jump=[367,1500,2014,3190,3960,4754,6250,6830,7694].some(k=>x>=k && x<k+7);
        step(jump?"rightup":"right");
      }
      expect(sky.seen.size===8 && !sky.saves,"Unreachable memories");
      expect(sky.springs.every(b=>b.hit>=0),"Missed a spring");
      reunion(sky);
      document.getElementById("ending-replay").click();
      expect(running && !endState && sky.film===0 && card.classList.contains("hidden"),"No replay");
      reunion(sky);
      document.getElementById("ending-back").click();
      expect(!level && !journey.size && !titleEl.classList.contains("hidden"),"Stale trip");
      await startLevel("underwaterCave");
      await win("sea");
      await win("jungle");
      await win("home");
      const deep=shared.home;
      expect(deep.art.album.includes("whale") && deep.art.album.includes("baby"),"Missing deep memories");
      let lifted=false;
      while(deep.film<0){
        step("right");
        if(deep.toss && player.hidden) lifted=true;
      }
      expect(lifted && deep.saves>0 && deep.seen.size<8,"No help from the crowd");
      reunion(deep);
      document.getElementById("ending-back").click();
      await startLevel("sea");
      await win("jungle");
      await win("home");
      const sea=shared.home;
      expect(sea.art.album.includes("turtles") && !sea.art.album.includes("whale"),"Wrong sea balloons");
      Object.assign(sea,{film:sea.parade,launch:{camera:9000,x:9500,y:201}});
      step();
      draw();
      expect(!skip.classList.contains("hidden"),"No skip control");
      skip.click();
      for(let i=0;i<155 && !endState;i++) step();
      draw();
      expect(endState==="win" && !card.classList.contains("hidden") && skip.classList.contains("hidden"),"Skip missed the portrait");
      return {memories:sky.seen.size,saves:deep.saves,film:sky.film,routes:3};
    }));
    if(errors.length)throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
