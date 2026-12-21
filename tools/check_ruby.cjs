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
        const s=shared.geode,scenes=new Set();
        let wait=140,transfers=0,hops=0,protectedOnce=false;
        for(let t=0;t<5900 && !endState;t++) {
          const px=x(),feet=player.y+40,c=riddenShuttle(),ground=onGround(player);
          let input="right";
          if(anyScripted()) input="";
          else if(px<2300) {
            const early=px<163 || px>2110;
            const edge=px>=1450&&px<1551 || px>1680&&px<1771 || px>1900&&px<1971;
            if(ground && !keys.up && !early && !edge) input="rightup";
            if(!ground && player.downwardForce>=0 && level.rubies.some(g=>
              Math.abs(px-g.box[0]-39)<=4 && feet<g.box[1])) input="";
          } else if(c) {
            input="";
            if(c.x>=c.right-8 && !c.transfer && c.departed) input="right";
            else if(c.transfer && c.right-c.x<44 && !keys.up) input="up";
            else if(!miss && level.oreSorters.some(o=>o.x-px<=96 && o.x>px)) input="up";
            else if(c.left>=4300) input="down";
          } else if(s.flight) input="";
          else if(ground && (px>=2315&&px<2430 || px>4190&&px<4300&&feet>900 ||
            px>6310&&px<6390&&feet>1220)) input="rightup";
          else if(!ground && shared.mineCarts.some(a=>a.shuttle && !a.departed && Math.abs(a.x+46-px)<5)) input="";
          else if(px>8425 && px<8500) input="";
          else if(px>=8900 && s.songs===0) input="down";
          else if(px>=9450 && s.songs===1) input="up";
          else if(px>=10036 && s.songs===2) input=s.phrase?"up":"down";
          else if(!sun && px>11280 && px<11450 && s.quiet<12) input="down";
          else if(sun && ground) {
            if(px>=12274 && px<12320 && wait>0) {input="down";wait--;}
            else if([10390,11788,11970,12276,12516,12730].some(k=>px>=k && px<=k+40)) input="rightup";
          }
          step(input);
          if(s.flight?.age===1) {
            if(s.flight.transfer) transfers++;
            else hops++;
          }
          if(s.ward) protectedOnce=true;
          if(shared.rubyStory) scenes.add("discovery");
          if(s.scene) scenes.add(s.scene);
          if(t%233===0 || s.scene==="gate" && s.age===51 || s.scene==="promise" && s.age===145) draw();
        }
        if(miss) {
          expect(endState==="sorted","rake did not catch Momo");
          await proceed("ruby");
          expect(x()===2360 && !anyScripted() && onGround(player),"bad rail retry");
          return;
        }
        expect(endState===(sun?"blue":"win"),"failed route");
        expect(hops===5 && transfers===2 && s.songs===3,"skipped a rail or a prism");
        expect(["freight","discovery","promise","gate"].every(name=>scenes.has(name)),"missing film");
        expect(sun?protectedOnce:s.quiet===12,"missed the foal or the lower scanner");
        const ticks=tickCount;
        await proceed(sun?"sun":"beach");
        draw();
        return {destination:levelId,ticks,transfers,hops,songs:s.songs};
      }
      await cross(false,true);
      return [await cross(false),await cross(true)];
    });
    if(errors.length) throw Error(errors.join("\n"));
    console.log(result);
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
