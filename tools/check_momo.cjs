// Optional Playwright smoke test. Pass the URL of the served remaster, and
// set CHROMIUM_PATH if using a system browser. Advance the game by input.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",res=>{ if (res.status()>=400) errors.push(res.url()); });
    await page.addInitScript(()=>{ window.requestAnimationFrame=()=>0; });
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const report=await page.evaluate(async()=>{
      const expect=(ok,msg)=>{ if (!ok) throw Error(levelId+": "+msg); };
      const seen=new Set();
      function checkSheet(outfit) {
        if (seen.has(outfit)) return;
        seen.add(outfit);
        const side=MOMO.frame;
        const rows=outfit==="winter" ? {...MOMO.rows,...MOMO.winterRows} : MOMO.rows;
        expect(momoSheet.naturalWidth===6*side && momoSheet.naturalHeight===Object.keys(rows).length*side,"wrong sheet size");
        const cell=document.createElement("canvas");
        cell.width=cell.height=side;
        const g=cell.getContext("2d",{willReadFrequently:true});
        let pose;
        for (const [action,row] of Object.entries(rows)) {
          const count=action==="run" || action==="hide" ? 6 : 4;
          for (let col=0;col<6;col++) {
            g.clearRect(0,0,side,side);
            g.drawImage(momoSheet,-col*side,-row*side);
            const pixels=g.getImageData(0,0,side,side).data;
            const label=outfit+" "+action+" "+col;
            let filled=false;
            for (let i=3;i<pixels.length;i+=4) {
              if (!pixels[i]) continue;
              filled=true;
              const x=(i>>2)%side, y=Math.floor((i>>2)/side);
              if (x<2 || y<2 || x>=side-2 || y>=side-2) throw Error("Clipped "+label);
              if (action==="hide" && col%2 && !pose[i]) throw Error("Detached ink in "+label);
            }
            expect(filled===(col<count),"missing or extra artwork in "+label);
            if (action==="hide" && col%2===0) pose=pixels;
          }
        }
      }
      function step(input="") {
        for (const key of Object.keys(keys)) keys[key]=input.includes(key);
        tick();
      }
      const results=[];
      for (const id of Object.keys(LEVELS)) {
        cameFrom=id==="jungle" ? "sea" : null;
        await startLevel(id);
        const outfit=id==="jungle" ? "scuba" : level.player.outfit;
        expect(running && momoSheet.src===asset("art/"+momoSheetPath(outfit)),"incorrect outfit");
        checkSheet(outfit);
        draw();
        if(id==="meadow") {
          // Let the herd escape and the wind pick up the leaf first.
          for(let t=0;t<1500 && anyScripted();t++) step();
          expect(!anyScripted(),"Still watching the herd");
        }
        // check_hidden_jungle.cjs covers the swim, change of clothes and bows.
        if (id==="jungle") continue;
        if (id==="underwaterCave" || id==="cloud" || id==="falling" || id==="moonBase") {
          // The tube and the sky levels demonstrate the pillow pose during their openings.
          // Check the player's version once control has been handed over.
          for (let t=0;t<450 && (anyScripted() || !player.hidden);t++) step(anyScripted() ? "" : "down");
        } else if (id==="sea") {
          // Follow the hatchling into the first kelp bed.
          for (let t=0;t<300 && !player.hidden;t++) {
            const x=player.x+player.w/2;
            step(t<79 ? "" : x>=655 ? "down" : player.y+player.h/2>387 ? "rightup" : "right");
          }
        } else {
          for (let t=0;t<450 && !player.hidden;t++) step(anyScripted() || !onGround(player) ? "" : "down");
        }
        expect(player.hidden && player.action==="hide","no cover at the starting shelter");
        const box=[player.w,player.h];
        for (let t=0;t<27;t++) {
          if (t) step("down");
          expect(player.hidden && player.col===(t<4 ? 2 : t<9 ? 4 : 0),"pillow timing at "+t);
          expect(player.w===box[0] && player.h===box[1],"collision box changed");
          if ([0,5,10,25].includes(t)) draw();
        }
        step();
        expect(!player.hidden,"stuck in cover");
        // Leaving kelp starts a fall. Allow the normal two-tick fall delay.
        step();
        step();
        draw();
        expect(!endState && player.action!=="hide","stuck in the pillow pose");
        // Camera zoom must not change the relative size of a patrol.
        for(const e of enemies) {
          if(!["rookie","caveWarden","gateWarden"].includes(e.kind.sprite)) continue;
          const frame=e.kind.sprite==="rookie"?LEVELS.meadow.rookieFrame:wardenFrame;
          const expected=frame.h/LEVELS.meadow.player.h;
          const height=e.h+e.pad.top+e.pad.bottom;
          expect(Math.abs(height/player.h-expected)<.001,"guard scale");
          if(e.kind.sprite!=="gateWarden") expect(e.pad.bottom===0,"floating guard");
        }
        // Compare actual takeoff and landing times at the starting shelters.
        if(["meadow","volcano","ruby","lavaCave","beach","home"].includes(id)) {
          const start=player.y;
          let apex=0,peak=start,t=0;
          do {
            step(t===0?"up":"");
            t++;
            if(player.y<peak) {peak=player.y;apex=t;}
          } while(t<65 && player.y<start);
          expect(!endState && Math.abs(apex-28)<=1 && Math.abs(t-56)<=2,
            "unexpected jump timing "+apex+"/"+t);
        }
        results.push(id);
      }
      return {sheets:seen.size,hideAndRelease:results};
    });
    if (errors.length) throw Error(errors.join("\n"));
    console.log(report);
  } finally {
    await browser.close();
  }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
