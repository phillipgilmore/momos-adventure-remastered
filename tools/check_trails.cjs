// Jump to each entrance, then navigate with the normal inputs and clock.
const {chromium}=require("playwright");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage(), errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2]||"http://127.0.0.1:8765/remaster/");
    const ids=process.argv.length>3?process.argv.slice(3):["meadow","volcano","ice","lavaCave","underwaterCave","sea","jungle","sun","beach","moon","moonBase","ruby"];
    for(const id of ids) {
      const result=await page.evaluate(async id=>{
        const set=input=>{for(const k in keys)keys[k]=input.includes(k);};
        const expect=(ok,msg)=>{if(!ok)throw Error(id+" "+msg);};
        const prev=(id==="moonBase" || id==="ruby")?shared.crown:null;
        set("");
        await startLevel(id,false,prev);
        const a=shared.trail, [u,v]=a.route.gate;
        const stages={
          meadow:()=>Object.assign(shared.meadow,{scene:"run",clear:1,met:true,freed:true,clearedLog:true}),
          volcano:()=>Object.assign(shared.volcano,{herdDone:true,trip:null,scene:null}),
          ice:()=>Object.assign(shared.glacier,{event:null,crest:true,remembered:true,powderDone:true}),
          lavaCave:()=>Object.assign(shared.cavern,{intro:false,landed:true,scene:null,welcomed:true}),
          underwaterCave:()=>{tickCount=402;},
          sea:()=>Object.assign(shared.sea,{captured:true}),
          jungle:()=>{level.water=false;Object.assign(shared.jungle,{guardPassed:true,phase:"walk",greeted:true,leaves:3});},
          sun:()=>Object.assign(shared.sun,{scene:"garden",floor:4}),
          ruby:()=>Object.assign(shared.geode,{scene:null}),
          moon:()=>{shared.lunar.scene=null;},
          moonBase:()=>{shared.lunar.scene=null;Pneumatics.begin(shared.lunar,u);},
          beach:()=>{shared.beachIntro=null;}
        };
        stages[id]?.();
        Object.assign(player,{x:u-player.w/2,y:v-player.h,speed:0,downwardForce:0,jumpHeight:0});
        expect(a.route.ready(),"not ready");
        if(id==="sea"){
          const k=shared.sea.keeper;
          expect(v===shared.sea.bed[u],"gate off the floor");
          player.x=k.perch-player.w/2;
          player.y=v-209;
          set("downright");
          for(let i=0;i<15;i++) tick();
          expect(!k.bow && !k.age,"swimming triggered a bow");
          set("down");
          for(let i=0;i<12;i++)tick();
          set("");tick();
          expect(!k.bow && !k.age,"interrupted bow");
          set("down");
          for(let i=0;i<190 && !a.room;i++){
            tick();
            if(i%18===0)draw();
            if(k.age<62)expect(!a.hold,"arch opened before the keeper moved");
          }
          expect(k.age && player.hidden,"missed the bow");
        } else {
          set("down");
          for(let i=0;i<26;i++) tick();
        }
        let s=a.room;
        expect(s,"gate at "+[u,v]+" held for "+a.hold+" ticks, player "+[player.x,player.y,endState]);
        if(id==="volcano"){
          if(!Trails.leave() || a.room) throw Error("could not leave");
          set("");tick();set("down");
          for(let i=0;i<26;i++)tick();
          s=a.room;
          expect(s,"could not re-enter");
        }
        if(id==="moon"){
          set("rightup");for(let i=0;i<20;i++)tick();
          set("right");for(let i=0;i<95 && !s.bump;i++)tick();
          expect(s.bump,"expected a missed landing");set("");
          for(let i=0;i<36;i++)tick();
          expect(s.floor===s.decks[0] && s.boost,"miss did not recharge boost");
        }
        let pinched=false;
        const frozen=tickCount;
        const pos=[player.x,player.y];
        let jump=0,aim=0,aimX=null,memories=0;
        const wait=()=>s.scene||s.bump||s.won;
        function walk() {
          if(!s.floor){
            if(aimX!==null)return s.x>=aimX?"":"right";
            const target=s.decks[aim];
            if(s.boost && s.t-jump===49)return "rightup";
            return target && s.x>target.x+14?"":"right";
          }
          const b=s.floor,next=s.decks[b.i+1];
          aimX=null;
          if(id==="beach" && b.type==="rest"){
            const crab=s.crabs.find(c=>c.i===b.i);
            if(!s.bumps || s.x<crab.den-116)return "right";
            if(s.x<crab.den){
              aimX=crab.den+(b.i?95:71);
              return "rightup";
            }
          }
          if(!next)return "right";
          if(b.type==="bow"&&!s.marks.has(b.i))return "down";
          if((b.type==="rise"||id==="ruby")&&!s.marks.has(b.i))return "";
          if(id==="lavaCave"&&b.type==="rest"&&!b.wake)return "down";
          const width=id==="moon"?508:id==="ice"?320:b.type==="spring"?295:238;
          if(id==="volcano" && [2,5,7].includes(b.i)){
            const offset={2:0,5:104,7:32}[b.i];
            const phase=(s.t+offset+35)%176;
            if(phase<99||phase>146)return "";
          }
          if(id==="moonBase"){
            if(b.type==="scan"&&!s.marks.has(b.i))return "down";
            const pulse=t=>(t/210+next.i*.24)%1;
            if(next.type==="scan" && (pulse(s.t+54)>.54||pulse(s.t+35)>.54))return "down";
          }
          if(s.x<Math.min(next.base-width,b.x+b.w/2-18))return "right";
          if(id==="beach" && next.type==="rest")aimX=s.crabs.find(c=>c.i===next.i).spawn-16;
          jump=s.t;aim=next.i;return "upright";
        }
        const hoops=[[538,356,84],[989,195,91],[1435,427,81],[1830,244,108],[2278,392,116],[2750,288,125]];
        function swim() {
          const h=(s.r.deep?[[641,335],[1230,189],[1687,460],[2150,246],[2660,415]]:hoops)[s.marks.size];
          if(!h)return "right"+(s.y>s.r.exitY-20?"up":"");
          const [x,y,r=0]=h,goal=y+r*Math.sin((s.t+1)/63+x);
          if(s.r.deep && x-s.x<85) return "rightdown";
          const d=goal-(s.y+s.vy*4);
          if(s.r.deep && d>25 && x-s.x<249)return "";
          return "right"+(d< -8?"up":!s.r.deep && d>8?"down":"");
        }
        const visits=new Set();
        for(let i=0;i<3450 && a.room;i++) {
          if(s.scene)visits.add(s.scene);
          if(s.scene==="memory" && s.age===100) memories++;
          set(wait()?"":s.r.swim?swim():walk());
          const previous=s.child && {x:s.child.x,y:s.child.y,marks:s.marks.size};
          tick();
          if(id==="sea"){
            const c=s.child;
            expect(Math.hypot(c.x-previous.x,c.y-previous.y)<11,"turtle skipped a stroke at tick "+s.t);
            if(s.marks.size>previous.marks){
              const [x,y,r]=hoops[previous.marks];
              expect(Math.abs(c.y-(y+r*Math.sin(s.t/63+x)))<60,"turtle missed lane "+x);
              draw();
            }
          }
          if(i%143===0 || s.won && (s.t-s.won)%36===0)draw();
          if(id==="beach" && s.bump && !pinched){
            const c=s.crabs[0];
            expect(s.last===0 && Math.abs(s.x-c.x)<49 && !endState,"missed the crab");
            pinched=true;
          }
          if(s.bumps>3)break;
        }
        if(id==="sea")expect(s.marks.size===hoops.length,"missed a bubble ring");
        if(id==="beach")expect(pinched && s.bumps===1,"expected just the first pinch, got "+s.bumps);
        expect(s.won && !a.room && shared.crown.trails.has(id),"stalled at "+[s.t,s.x,s.y,s.floor?.i,s.last,s.bumps,...s.marks]);
        expect(tickCount===frozen && player.x===pos[0] && player.y===pos[1],"parent changed");
        if(["underwaterCave","sea","lavaCave"].includes(id)) expect(visits.has("wish")&&memories===1,"missing revelation");
        draw();set("");tick();
        expect(!a.room && !endState,"return");
        if(id==="moon"){
          await startLevel("moon",true);
          expect(Crown.moons()===1 && shared.crown.trails.has(id),"retry lost fragment");
        }
        return {ticks:s.t,bumps:s.bumps,memories,moons:Crown.moons()};
      },id).catch(e=>{errors.push(e.message);return e.message.split("\n")[0];});
      console.log(id,result);
    }
    if(ids.includes("moon")&&ids.at(-1)==="ruby"){
      await page.evaluate(async()=>{
        if(Crown.moons()!==3)throw Error("incomplete sky");
        const crown=shared.crown;
        for(const id of ["sun","falling","beach","home"]){
          await startLevel(id,false,crown);
          const world=shared[id==="falling"?"drop":id];
          const place=(x,y)=>Object.assign(player,{x:x-player.w/2,y:y-player.h,downwardForce:4,speed:0});
          tickCount=356;
          if(id==="sun"){
            Object.assign(world,{scene:"garden",floor:null});
            place(540,577);tick();
            if(player.downwardForce>=0 || world.heat)throw Error("missed starlight spring");
          } else if(id==="falling"){
            Object.assign(world,{scene:"fall",index:2});
            place(132,8672);tick();
            if(world.parted!==8650 || world.scene!=="fall")throw Error("briars stayed closed");
          } else if(id==="beach"){
            shared.beachIntro=null;
            const x=380;place(x,surfaceAt(x));shared.heat=level.heat.max;
            Beach.heat();
            if(shared.heat || endState)throw Error("no shade");
          } else {
            place(534,528);tick();
            if(player.downwardForce>=0 || world.toss)throw Error("missed parade jump");
          }
          draw();
          if(world.starlight==null || Starbound.catchFoal(world))throw Error("wrong rescue count in "+id);
        }
        const s=shared.home;
        if(!s.art.moonrise)throw Error("missing projection");
        Object.assign(s,{film:1235,launch:{camera:9100,x:9610,y:302}});
        while(!endState && s.film<1700+Procession.length){tick();if(s.film%19===0)draw();}
        if(endState!=="win"||s.film!==1650+Procession.length)throw Error("bad timing");
        Home.replay();
        if(!s.art.moonrise || s.film!==0)throw Error("missing replay");
      }).catch(e=>errors.push(e.message));
    }
    if(errors.length)throw Error(errors.join("\n"));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
