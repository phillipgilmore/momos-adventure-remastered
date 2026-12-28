// Fly the whole descent using arrow inputs. Hit the patrol, miss the paw
// and retry each checkpoint using the real modal and a fresh game clock.
const {chromium}=require("playwright");

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    console.log(await page.evaluate(async()=>{
      const sky=()=>shared.drop, x=()=>player.x+34, y=()=>player.y+34;
      function expect(ok,msg) {
        if(!ok) throw Error(msg+" at "+[levelId,tickCount,x(),y(),endState]);
      }
      async function start() {
        cameFrom="cloud";
        await startLevel("falling");
        expect(running && !savedSpot && sky().scene==="opening","Lost the opening");
      }
      async function click() {
        modalEl.click();
        for(let i=0;!running && i<400;i++) await new Promise(resolve=>setTimeout(resolve,25));
        expect(running && !endState,"Stalled modal");
        draw();
      }
      function step(input="") {
        expect(!endState && tickCount<6000,"Stalled descent");
        for(const k in keys)keys[k]=input.includes(k);
        tick();
        if(tickCount%84===0)draw();
      }
      // Track the gap between each pair of end-stops. Deploy the pillow
      // for a long crossing and fold up before a column of rising petals.
      const points=[
        [1540,291,0,1],[2310,780,38,55],[3020,305,62,57],[4850,757,76,48],[6230,345,68,51],
        [8650,749,44,65],[10080,300,60,55],[11490,740,68,50],[12470,342,98,55],
        [13180,727,86,50],[13910,320,120,56],[14580,682,134,61],
        [15540,431,102,72],[16300,742,120,60],[17080,373,138,58]
      ];
      function route(dodge=false) {
        if(anyScripted())return "";
        const h=y();
        let goal=540,spread=false;
        if(h>17210) {
          goal=540+255*Math.sin(tickCount/106);
          spread=h>17600;
        } else {
          const row=points.find(([v])=>h<v+82);
          if(row) {
            const [v,u,amplitude,rate]=row,dist=v-h;
            goal=dist>670?515:u+amplitude*Math.sin(tickCount/rate+v);
            spread=dist>310 && dist<664 && Math.abs(goal-x())>123;
            if(v<6500 && dist>180 && dist<492 && Math.abs(x()-goal)>38)spread=true;
            if(v>=8650 && dist<315)spread=false;
          }
          if(h>3660 && h<4030 || h>5080 && h<5480)spread=true;
          if(sky().flocks.some(f=>h>f.v-160 && h<f.v+43))spread=true;
          if(dodge && h>4951 && h<5665) {
            goal=h<5224?712:312;
            spread=h>5238 && h<5385;
          }
        }
        const delta=goal-x()-player.speed*4;
        return (delta>6?"right":delta< -6?"left":"")+(spread?"down":"");
      }
      async function miss(index,cause) {
        while(!endState)step();
        expect(endState===cause && sky().index===index,"Wrong loss");
        const depth=savedSpot?.spot[0]||655;
        draw();
        await click();
        expect(sky().index===index && y()===depth && sky().scene==="retry","Bad retry");
      }

      await start();
      await miss(0,"caught");
      while(sky().index<1)step(route());
      await miss(1,"caught");
      while(sky().index<2)step(route());
      expect(sky().patrols.every(p=>p.aim===null),"Patrol saw the pillow");
      while(!sky().spin && y()<8380)step();
      expect(sky().spin && player.downwardForce<0,"Missed hornbill bump");
      await miss(2,"bramble");
      while(y()<8235)step(route());
      while(sky().air<85)step(route().replace("down","")+"down");
      expect(player.hidden && Math.abs(player.downwardForce)<1 && y()<8500,"Updraft failed");
      while(sky().index<3)step(route());
      await miss(3,"bramble");
      while(y()<17300)step(route());
      while(!sky().rebuffs)step();
      expect(player.downwardForce<0 && sky().scene==="fall","Canopy should return a fast fall");
      while(!endState)step(route());
      expect(endState==="win","Failed to recover the paw");

      await start();
      const s=sky(),scenes=[];
      while(!endState) {
        if(scenes.at(-1)!==s.scene)scenes.push(s.scene);
        step(route(true));
      }
      expect(scenes.join()==="opening,fall,chase,fall,welcome","Repeated or missing scene");
      expect(s.patrols[0].aim===null && s.patrols[1].aim!==null,"Did not dodge the second shot");
      expect(s.flocks.every(f=>f.friendly),"Missed a flock");
      expect(s.cleared.size===15 && !s.rebuffs && endState==="win","Missed the entrance");
      const win=tickCount;
      await click();
      expect(levelId==="jungle" && cameFrom==="falling" && shared.jungle.phase==="fall","Bad landing");
      const leaves=new Set();
      for(let i=0;i<220 && shared.jungle.phase==="fall";i++){
        step();
        expect(!level.water,"Falling arrival went underwater");
        leaves.add(shared.jungle.leaves);
      }
      draw();
      expect([...leaves].join()==="0,1,2,3" && shared.jungle.phase==="shore","Missed a lotus");
      return {scenes,openings:s.cleared.size,win,next:levelId,arrival:shared.jungle.phase};
    }));
    if(errors.length)throw Error(errors.join("\n"));
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
