// The festival's last procession. The landscape changes behind the
// floats while the crowd and the two zebras keep walking the same street.
const Procession=(()=>{
  const {sin,cos,PI}=Math;
  const worlds=[
    ["meadow","meadow/meadowsky"],["volcano","volcano/valley"],
    ["ice","ice/pass"],["lavaCave","cave/vaults",2,3],["lavaRun","run/gallery",0,2],
    ["underwaterCave","deep/ocean",1,2],["beach","beach/lagoon"],["sea","sea/lagoon"],
    ["moon","lunar/sky"],["moonBase","lunar/walls"],["ruby","ruby_mine/embrace"],
    ["sun","sun/dawn"],["cloud","cloud/weather",1,2],["falling","fall/sky"],
    ["jungle","jungle/dawn"]
  ];
  const cast={
    tyla:["meadow/tyla",[30,578,451,355],[535,646,444,325]],
    herd:["meadow/escape",[25,20,317,333],[24,377,318,336]],
    neck:["sprites/long_neck.png",...Array.from({length:9},(_,i)=>[570*i,0,570,320])],
    rookie:["sprites/rookie_r.1.png"],sleeper:["sprites/sleeper_l.1.png"],
    gecko:["cave/wildlife",[16,40,734,174],[780,40,742,174],[92,623,558,360],[850,684,550,310]],
    egg:["run/hatchling",[134,54,412,497],[697,84,479,460],[69,610,511,486],[687,641,504,445]],
    whale:["deep/whale",[0,0,1254,344]],jelly:["deep/lanterns",[12,23,474,416],[494,120,510,328],[12,1035,494,345],[568,931,363,582]],
    fort:["beach/keep"],crab:["beach/wildlife",[0,506,419,280],[421,460,427,330],[869,457,355,340]],
    turtles:["beach/turtles",[33,696,573,390],[676,700,560,445]],
    explorer:["lunar/explorer",[512,512,512,512],[1024,512,512,512]],
    rocket:["sprites/rocket.png",[360,0,360,760]],lunar:["lunar/crew",[555,43,437,452],[1045,23,485,474],[1038,529,456,492],[0,9,548,461]],
    earth:["sprites/earth_warden_r.1.png"],solar:["sprites/solar_warden_l.1.png"],
    ray:["sun/ray",[0,0,768,512],[768,0,768,512],[0,512,768,512]],
    pup:["sun/pup",[94,86,640,370],[811,190,654,274]],
    birds:["cloud/swallows",...Array.from({length:6},(_,i)=>[i%2*512,Math.floor(i/2)*512,512,512])],
    bunny:["cloud/friends",[512,0,512,512]],
    hornbill:["fall/wild",[3,41,625,467],[628,41,625,571]],
    pilot:["fall/patrol",[31,90,624,536],[81,12,403,80]],
    tiger:["jungle/tiger",[30,56,556,500],[632,30,611,532]],guardian:["jungle/guardian"]
  };
  const interval=134, close=worlds.length*interval;
  const length=close+130;
  const button=document.getElementById("parade-skip");
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  function ease(x) {
    const t=clamp(x,0,1);
    return t*t*(3-2*t);
  }
  // Keep a postcard-sized copy of each panorama. Release the source
  // sheets as they are cropped, especially on small phones.
  async function load(crop) {
    const art={};
    const jobs=worlds.map(([key,path,row=0,rows=1])=>async()=>{
      const p=await loadImage("art/"+path+".webp");
      const h=p.height/rows;
      const y=row*h,w=Math.min(p.width,2.45*h);
      const dh=Math.min(h,w*.6);
      art[key]=crop(p,(p.width-w)*.5,y+(h-dh)*.5,w,dh,1280);
    });
    for(const [key,[path,...boxes]] of Object.entries(cast)) jobs.push(async()=>{
      const p=await loadImage("art/"+path+(path.endsWith(".png")?"":".webp"));
      if(!boxes.length) boxes.push([0,0,p.width,p.height]);
      art[key]=boxes.map(box=>crop(p,...box,key==="neck"?355:key==="guardian"?484:315));
    });
    async function worker() {
      while(jobs.length) await jobs.shift()();
    }
    await Promise.all([worker(),worker(),worker()]);
    return art;
  }

  function tick(s,t) {
    if(t===1) button.classList.remove("hidden");
    if(t>=close) button.classList.add("hidden");
    if(t===close) {
      playEffect("art/cloud/join.mp3");
    }
    if(t===close+54) playEffect("art/cloud/twinkle.mp3");
    if(t>=length) finish("win");
  }
  button.addEventListener("click",()=>{
    if(!level?.festival || !running) return;
    const s=shared.home;
    if(s.film>=s.parade && s.film<s.parade+close) s.film=s.parade+close-1;
  });
  function pose(pic,x,y,w,angle=0,flip=false) {
    const h=w*pic.height/pic.width;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(flip)ctx.scale(-1,1);
    ctx.drawImage(pic,-w/2,-h,w,h);ctx.restore();
  }
  function shine(x,y,r,color="#fff7c1") {
    ctx.save();glint(x,y,r,color,ctx.globalAlpha);ctx.restore();
  }
  function disk(x,y,r,fill,rim,w=2) {
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fillStyle=fill;ctx.fill();
    if(rim){ctx.strokeStyle=rim;ctx.lineWidth=w;ctx.stroke();}
  }
  function scene(s,id,t) {
    const art=s.art.cast;
    const step=still.matches?0:t;
    const wave=sin(step*.074), hop=Math.max(0,sin(step*.095));
    const wing=Math.floor(step/9)%2;
    const actor=(name,x,y,w,n=0,angle=0,flip=false)=>pose(art[name][n],x,y,w,angle,flip);
    const fly=(name,x,y,w,n=0,flip=false)=>actor(name,x,y+15*wave,w,n,.09*wave,flip);
    ctx.save();
    switch(id) {
      case "meadow":
        actor("herd",-131,0,147,0,-.04*wave);
        actor("herd",125,0,158,1,.06*wave,true);
        fly("tyla",23*wave,-149,128,wing);
        break;
      case "volcano":
        actor("neck",49,0,375,4+Math.round(wave*4));
        ctx.save();ctx.translate(-127,3);ctx.scale(-.92,.92);Volcano.calf(0,0,step,1);ctx.restore();
        fly("tyla",148,-175,110,wing,true);
        break;
      case "ice":
        actor("sleeper",127,2,221,0,.034*wave);
        ctx.save();ctx.translate(-135,-3);ctx.scale(1.85,1.85);
        IceWorld.family(0,0,step);ctx.restore();
        break;
      case "lavaCave":
        actor("gecko",-45,0,378,wing,.025*wave);
        actor("rookie",168,0,166,0,-.11*hop,true);
        fly("gecko",-80-72*wave,-117,133,2+wing);
        break;
      case "lavaRun":
        actor("egg",-129,0,144,0,.17*wave);
        actor("egg",81,-36*hop,186,1+Math.floor(step/26)%3,.07*wave,true);
        if(hop>.36)PictureCue.heart(2,-168-20*hop,15,hop);
        break;
      case "underwaterCave":
        fly("whale",3,-42,478,0,true);
        fly("jelly",-145,-211,82,wing);
        fly("jelly",108,-184,62,2+wing);
        break;
      case "beach":
        actor("fort",4,-9,381);
        actor("crab",-151,2,116,wing,-.06*wave);
        actor("crab",136,-77*hop,75,2,step*.07);
        break;
      case "sea":
        fly("turtles",66,-27,289);
        actor("turtles",-148,-25-44*hop,132,1,-.21*hop,true);
        if(hop>.24) PictureCue.heart(-89,-192-hop*31,18,hop);
        break;
      case "moon":
        actor("rocket",-118,1,132,0,.035*wave);
        actor("explorer",99,-48*hop,203,hop>.1?1:0,.07*wave);
        break;
      case "moonBase":
        actor("lunar",-164,0,160,0,.04*wave);
        actor("lunar",144,-24-16*wave,184,3,0,true);
        actor("lunar",3,-14*hop,186,hop>.22?2:1,-.04*wave);
        break;
      case "ruby":
        actor("earth",-180,-23-18*wave,191);
        actor("solar",180,-23+18*wave,191);
        Constellation.zebra(-3,0,164,{bow:hop*.68,time:step});
        break;
      case "sun":
        fly("ray",-56,-28,326,[0,1,2,1][Math.floor(step/11)%4]);
        actor("pup",132,-106-59*hop,149,wing,.17*wave,true);
        break;
      case "cloud":
        actor("bunny",0,-6-18*hop,225,0,.07*wave);
        for(let i=0;i<3;i++) fly("birds",-167+165*i,i===1?-202:-86,105,i*2+wing,i===2);
        break;
      case "falling":
        fly("hornbill",-104,-46,254,wing);
        const y=-86-17*wave;
        actor("pilot",141,y,173,0,0,true);
        actor("pilot",141,y-143,70+64*Math.abs(cos(step*.54)),1);
        break;
      case "jungle":
        actor("guardian",-28,3,388,0,.015*wave);
        actor("tiger",145,-2,157,Number(hop>.5),.04*wave);
    }
    ctx.restore();
  }
  function background(pic,p) {
    const w=Math.max(VIEW_W,592*pic.width/pic.height),h=w*pic.height/pic.width;
    ctx.drawImage(pic,(VIEW_W-w)*(.5+.24*p),(563-h)*.5,w,h);
  }
  // Cut out just the spokes below the velvet drape. That way the
  // villagers on the far side show through the turning wheels.
  function carriage(pic,crop) {
    const c=crop(pic,0,0,pic.width,pic.height,1568);
    const g=c.getContext("2d");
    g.scale(c.width/900,c.height/300);
    g.globalCompositeOperation="destination-out";
    for(const x of [185.5,715]) {
      g.save();g.translate(x,214);
      if(x>450) g.scale(-1,1);
      g.beginPath();g.moveTo(-50,-35);g.quadraticCurveTo(-8,-1,50,-27);
      g.lineTo(50,52);g.lineTo(-50,52);g.clip();
      g.beginPath();g.arc(0,0,49,0,2*PI);g.arc(0,0,18,0,2*PI,true);g.fill();
      g.restore();
    }
    const f=pic.width/900;
    return {frame:c,spoke:crop(pic,177*f,231*f,17*f,34*f,34)};
  }
  function roll(s,x) {
    ctx.save();ctx.translate(-392,-75);ctx.scale(784/900,784/900);
    for(const hub of [185.5,715]) {
      ctx.save();ctx.translate(hub,214);ctx.rotate(x/59);
      for(let i=0;i<8;i++) {
        ctx.drawImage(s.carriage.spoke,-8.5,17,17,34);
        ctx.rotate(PI/4);
      }
      ctx.restore();
    }
    ctx.drawImage(s.carriage.frame,0,0,900,300);
    ctx.restore();
  }
  function parade(s,t,street,crowd,pennants) {
    const i=Math.min(worlds.length-1,Math.floor(t/interval));
    const progress=t/interval-i, quiet=still.matches;
    const pan=quiet?0:progress-.5;
    const pic=j=>s.art.cast[worlds[j][0]];
    background(pic(i),pan);
    if(i+1<worlds.length && progress>.7) {
      ctx.save();ctx.globalAlpha=ease((progress-.7)/.3);
      background(pic(i+1),quiet?0:pan-1);ctx.restore();
    }
    const dusk=ctx.createLinearGradient(0,0,0,566);
    dusk.addColorStop(0,"#29134e38");dusk.addColorStop(.5,"#37145805");dusk.addColorStop(1,"#351340ef");
    ctx.fillStyle=dusk;ctx.fillRect(0,0,VIEW_W,560);
    street(s);pennants(quiet?0:t*2);
    for(let j=0;j<47;j++) {
      const x=wrap(j*137.8+(quiet?0:t*.61),VIEW_W+22)-11;
      shine(x,wrap(217*j-(quiet?0:t*.62),514),3+j%5);
    }
    for(let k=Math.max(0,i-1);k<=Math.min(worlds.length-1,i+1);k++) {
      if(quiet && k!==i) continue;
      const d=k-i-pan;
      const x=VIEW_W/2+896*(d-.108*sin(2*PI*d));
      if(x< -430 || x>VIEW_W+430) continue;
      ctx.save();ctx.translate(x,430+(quiet?0:3*sin(t/11)));
      roll(s,x);
      scene(s,worlds[k][0],t);
      ctx.restore();
    }
    crowd(s);
  }
  function portrait(s,t,title) {
    const x=VIEW_W/2,f=ease(t/100),z=still.matches?.97:.91+.06*f;
    ctx.drawImage(artImage,0,0,VIEW_W,675);
    const shade=ctx.createRadialGradient(x,322,120,x,322,VIEW_W*.59);
    shade.addColorStop(0,"#fff3ba52");shade.addColorStop(.5,"#4c155f68");shade.addColorStop(1,"#150c3bf5");
    ctx.fillStyle=shade;ctx.fillRect(0,0,VIEW_W,675);
    ctx.save();ctx.translate(x,337);ctx.scale(z,z);
    for(let i=0;i<48;i++) {
      const a=2*PI*i/48;
      shine(371*cos(a),245*sin(a),i%3===0?8:3);
    }
    disk(0,0,240,"#342047","#391238",10);
    disk(0,0,234,"#512255","#ffda71",4);
    ctx.save();ctx.beginPath();ctx.arc(0,0,224,0,2*PI);ctx.clip();
    ctx.drawImage(artImage,-551,-224,1102,484);
    ctx.fillStyle="#ffba5066";ctx.fillRect(-240,-240,480,480);
    halo(0,5,230,"255,243,197",.9);ctx.restore();
    disk(0,0,225,"transparent","#fff6bc",3);
    for(const d of [-1,1]) {
      for(let k=0;k<12;k++) {
        const a=.37+k*.187,u=236*sin(a)*d,v=236*cos(a);
        ctx.save();ctx.translate(u,v);ctx.rotate(-d*(a+.77));ctx.scale(d,1);
        const blade=new Path2D("M0 0 Q-3 -34 47 -36 Q46 3 0 0");
        ctx.strokeStyle="#332345";ctx.lineWidth=6;ctx.stroke(blade);
        const green=ctx.createLinearGradient(6,-32,32,0);
        green.addColorStop(0,k%2?"#ffdf64":"#87d178");
        green.addColorStop(.4,"#46934a");green.addColorStop(.46,"#175456");
        green.addColorStop(1,"#21623c");
        ctx.fillStyle=green;ctx.fill(blade);
        ctx.strokeStyle="#ffe68c";ctx.lineWidth=1.7;
        ctx.stroke(new Path2D("M1 -1 Q26 -18 45 -35 M15 -11 L15 -20 M19 -14 L29 -14 M28 -21 L29 -29"));
        ctx.restore();
      }
      // Repeat the same hibiscus the villagers tied to the float.
      for(let k=0;k<3;k++){
        const size=k===1?1.12:.83;
        ctx.save();ctx.translate(d*(164+32*k),184-31*k);
        ctx.scale(d*size,size);ctx.rotate(.46*k);
        const bloom=new Path2D("M-17 -10 C-22 -31 3 -36 7 -19 C23 -32 38 -9 24 -3 C41 8 18 31 12 18 C8 40 -16 29 -14 14 C-34 20 -39 -12 -17 -10");
        ctx.lineWidth=4;ctx.strokeStyle="#7c2440";ctx.stroke(bloom);ctx.clip(bloom);
        ctx.drawImage(s.art.float,-99,-91,900,300);
        ctx.restore();
      }
    }
    const w=343,h=w*s.pair[3].height/s.pair[3].width;
    ctx.save();ctx.scale(1,.094);
    const shadow=ctx.createRadialGradient(0,1870,0,0,1870,157);
    shadow.addColorStop(0,"#6b204dc7");shadow.addColorStop(1,"#7c142d00");
    disk(0,1870,157,shadow);ctx.restore();
    pose(s.pair[3],0,190,w);
    Crown.painted("reunion",3,0,190-h/2,w,h);
    for(let i=0;i<7;i++) {
      const a=-.8+i*.38;
      shine(192*cos(a),184*sin(a),i%2?4:10);
    }
    ctx.restore();
    title("The End",x,84,78);
  }
  function draw(s,t,street,crowd,pennants,title) {
    const p=t-close;
    if(p<0) parade(s,t,street,crowd,pennants);
    else portrait(s,p,title);
    const veil=1-ease(Math.min(t,Math.abs(p))/25);
    if(veil>0) {
      ctx.fillStyle="rgba(255,244,203,"+veil+")";
      ctx.fillRect(0,0,VIEW_W,VIEW_H);
    }
  }
  return {load,carriage,tick,draw,length};
})();
