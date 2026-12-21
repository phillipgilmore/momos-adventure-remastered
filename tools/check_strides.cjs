// Paint individual patrols over a transparent floor. During a step, the
// planted sole must stay put in world space while the other boot swings past.
const {chromium} = require("playwright");

async function check() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {window.requestAnimationFrame=()=>0;});
    await page.goto(process.argv[2] || "http://127.0.0.1:8765/remaster/");
    const report = await page.evaluate(async () => {
      await startLevel("moonBase");
      const crew=shared.lunar.art.crew;
      await startLevel("moon");
      const explorer=shared.lunar.art.explorer;
      await startLevel("ice");
      const walkers=["rookie","caveWarden","sleeper"].map(name=>enemies.find(e=>e.kind.sprite===name));
      await Promise.all(walkers.flatMap(b=>b.right.map(pic=>pic.decode())));
      const results=[];
      function test(name,length,paint) {
        for (const dir of [1,-1]) {
          // Sample both supporting feet well away from heel strike.
          const sole = f => {
            const travel=f*length;
            ctx.clearRect(0,0,1080,675);
            paint(dir,500+dir*travel,travel);
            const band=ctx.getImageData(0,397,1080,3).data;
            let min=1080, max=0;
            for (let i=3;i<band.length;i+=4) {
              if (band[i]<110) continue;
              const x=(i>>2)%1080;
              min=Math.min(min,x);
              max=Math.max(max,x);
            }
            if (max-min<5) throw Error(name+" has no planted boot at "+f);
            return (min+max)/2;
          };
          const a=sole(.18), b=sole(.32), c=sole(.68), d=sole(.82);
          if (Math.abs(a-b)>1 || Math.abs(c-d)>1 || dir*(c-a)<length*.25)
            throw Error(name+" slides or misses a step "+[dir,a,b,c,d].join(" "));
        }
        results.push(name);
      }
      for (const [name,actor,pose,run] of [
        ["patrol",walkers[0],1,false],["dash",walkers[0],4,true],
        ["warden",walkers[1],3,false],["sleeper",walkers[2],3,true]
      ]) {
        const b={...actor,pose,downwardForce:0,stepSpeed:2};
        const w=b.w+2*b.pad.side;
        const image=b.right[name==="warden"?0:pose];
        const length=w*(run ? .84 : .59)*image.naturalHeight/image.naturalWidth;
        test(name,length,(dir,cx,travel)=>{
          b.facing=dir;
          b.travel=travel;
          b.x=cx-b.w/2;
          b.y=400-b.h;
          drawBody(b,{x:0,y:0,w:1080,h:675});
        });
      }
      for (const [name,w,crop] of [
        ["lunar",242,[555,43,437,452]],["scientist",256,[1045,23,485,474]],
        ["lunge",264,[532,518,462,438]],["alarm",232,[1038,529,456,492]]
      ]) {
        const run=name==="lunge" || name==="alarm";
        test(name,250*(run ? .84 : .59),(dir,cx,travel)=>{
          Stride.draw(name,crew,cx,400,w,250,dir,travel,run,crop);
        });
      }
      test("explorer",250*.84,(dir,cx,travel)=>{
        Stride.draw("explorer",explorer,cx,400,219,250,dir,travel,true,[1060,535,420,480]);
      });
      return results;
    });
    console.log("Planted steps in both directions",report);
  } finally {await browser.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
