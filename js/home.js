// Leaf Day. The street runs right up to Mum's float. A missed jump means
// getting swept along by the parade until somebody can toss Momo back up.
const Home = (() => {
  const { sin,cos,PI,abs }=Math;
  const square=10120, crowdY=529;
  const map=()=>({width:square+540,height:675});
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const mix=(a,b,f)=>a+(b-a)*f;
  function ease(t,a,b) {
    const f=clamp((t-a)/(b-a),0,1);
    return f*f*(3-2*f);
  }
  const scripted=()=>shared.home.film>=0 || tickCount<64;
  const chime=name=>playEffect("art/cloud/"+name+".mp3");
  const colors=["#ffe063","#ff5277","#4fffe2","#ff994a","#fffabc","#f281fc"];

  // x, top, width, facade. The gold lip is a one-way landing.
  const roofs=[
    [-34,380,456,1],[1180,330,380,0],[1730,400,340,2],
    [2840,329,410,3],[3710,401,310,1],[4430,345,380,2],
    [5900,367,420,0],[6540,330,350,1],[7350,382,400,3]
  ];
  const floor=(x,y)=>roofs.some(([l,h,w])=>x>=l && x<=l+w && y>=h && y<h+2);

  // A jump just before the eaves reaches the middle of a balloon. A full
  // stride on a spring covers about 330px, so the chains play like scales.
  // The two old parade inflatables (caterpillar and melon) are springs too.
  const route=[
    [666,359,3],[989,311,1],[2300,354,2],[2635,326,0],
    [3500,348,4],[4256,357,1],[5040,310,0],[5380,360,2],
    [5690,314,1],[7125,338,2],[7990,338,4],
    [8310,309,0],[8630,341,1],[8950,315,2],[9270,336,1],[9610,312,5]
  ];
  const springY=(b,time=tickCount)=>b.y+7*sin(time/26+b.x);
  // Only the caterpillar has an uneven back. The antennae are decorative.
  const surface=b=>b.type===3 ? -11-clamp((cx()-b.x)*.26,-27,21) : 0;
  const springWidth=[150,150,150,242,218,218];

  // Keep the story specific to the route the player took. Entering through
  // the level picker gives a sampler from all three paths.
  function memories(trip) {
    const common=["winter","space","miner"];
    if (trip.has("falling")) return [...common,"shades","wings","swallow","hornbill","tiger"];
    if (trip.has("underwaterCave"))
      return ["winter","miner","baby","whale","scuba","kid","turtles","tiger"];
    if (trip.has("sea")) return [...common,"shades","kid","scuba","turtles","tiger"];
    return ["winter","space","baby","whale","turtles","swallow","hornbill","tiger"];
  }
  const visitors={
    tiger:["jungle/tiger",30,56,556,500], hornbill:["fall/wild",3,41,625,467],
    baby:["run/hatchling",697,84,479,460], whale:["deep/whale",0,0,1254,344],
    swallow:["cloud/swallows",10,3,495,490], turtles:["beach/turtles",33,696,573,390],
    kid:["beach/turtles",676,700,560,445]
  };
  async function load(trip,crown) {
    const album=memories(trip);
    const files={};
    for(const key of ["mother","reunion","float","houses","parade","balloons","cheers","orchard"])
      files[key]="leaf/"+key+".webp";
    files.gate="jungle/arch.webp";
    if(Crown.moons(crown)===3) files.moonrise="lunar/sky.webp";
    files.foal="fall/momo.webp";
    for(const key of album) files[key]=visitors[key] ? visitors[key][0]+".webp" : momoSheetPath(key);
    // The two turtles share a sheet.
    const cache={};
    const entries=await Promise.all(Object.entries(files).map(async ([k,path])=>{
      cache[path] ||= loadImage("art/"+path);
      return [k,await cache[path]];
    }));
    return {album,cast:await Procession.load(crop),...Object.fromEntries(entries)};
  }

  function crop(img,x,y,w,h,max) {
    const c=document.createElement("canvas"), f=Math.min(1,max/w);
    c.width=Math.round(w*f); c.height=Math.round(h*f);
    const g=c.getContext("2d");
    g.imageSmoothingQuality="high";
    g.drawImage(img,x,y,w,h,0,0,c.width,c.height);
    return c;
  }
  function atlas(img,boxes,max) {
    return boxes.map(box=>crop(img,...box,max));
  }
  function begin(art) {
    // Size the running frames once, especially for the two-deep crowd.
    const runners=atlas(art.parade,[
      [42,53,327,289],[422,56,296,313],[770,61,271,310],
      [40,394,326,284],[409,396,298,313],[764,405,266,304],
      [43,717,330,320],[416,730,296,340],[770,742,265,325],
      [37,1102,332,281],[413,1116,296,293],[761,1133,269,276]
    ],177);
    const audience=atlas(art.cheers,[
      [44,19,376,392],[487,30,362,385],[923,7,351,405],[1352,57,365,357],
      [52,448,353,420],[507,457,332,416],[943,443,323,428],[1374,491,344,381]
    ],175);
    const trees=crop(art.orchard,0,15,1774,790,980);
    const silhouette=crop(art.foal,104,114,416,436,145);
    const ink=silhouette.getContext("2d");
    ink.globalCompositeOperation="source-in";
    ink.fillStyle="#5d2648";
    ink.fillRect(0,0,silhouette.width,silhouette.height);
    const balloons=atlas(art.balloons,[
      [33,12,446,492],[545,12,446,492],[1057,12,446,492],
      [13,594,493,324],[520,627,496,303],[1056,525,449,491]
    ],320);
    const houses=atlas(art.houses,[[2,106,620,432],[630,106,623,432],
      [2,735,623,447],[630,735,623,447]],535);
    const mum=atlas(art.mother,[[89,0,482,612],[706,50,504,563],
      [76,638,475,606],[625,866,621,287]],540);
    const pair=atlas(art.reunion,[[17,144,619,385],[639,28,615,521],
      [53,649,528,585],[695,631,548,602]],618);
    const faces={};
    for (const key of art.album) {
      const box=visitors[key]?.slice(1) ?? [0,MOMO.frame*(key==="winter"?6:2),224,224];
      faces[key]=crop(art[key],...box,210);
    }
    faces.kid ||= art.turtles && crop(art.turtles,676,700,560,445,120);
    let n=0;
    const springs=route.map(([x,y,type])=>({
      x,y,type,w:springWidth[type],hit:-999,friend:type<3?art.album[n++]:null,note:n%7
    }));
    shared.home={
      parade:end+(art.moonrise?370:0),carriage:Procession.carriage(art.float,crop),
      art,runners,audience,trees,silhouette,balloons,houses,mum,pair,faces,springs,film:-1,camera:0,
      grace:0,buffer:0,toss:0,saves:0,grounded:true,trail:0,seen:new Set()
    };
    jumpHeld=false;
  }

  function sparkle(x,y,count=15) {
    for(let i=0;i<count;i++) {
      const a=i*2.4;
      addEffect("sparkle",x,y,cos(a)*(2+i%6),sin(a)*3-1,3+i%7,colors[i%6]);
    }
  }
  function launch(s,b) {
    s.film=0;
    s.launch={x:cx(),y:feet(),camera:s.camera};
    b.hit=tickCount;
    player.hidden=false;
    player.speed=player.downwardForce=0;
    sparkle(cx(),feet(),32);
    chime("join");
  }
  function bounce(s,b) {
    b.hit=tickCount;
    if (b.friend) s.seen.add(b.friend);
    sparkle(cx(),feet());
    s.trail=38;
    player.squash=1.55;
    player.downwardForce=-15.5;
    s.grounded=false;
    chime("bell"+b.note);
  }
  function run(s) {
    const dir=Number(keys.right)-Number(keys.left);
    if (keys.up && !jumpHeld) s.buffer=9;
    jumpHeld=keys.up;
    if (s.buffer) s.buffer--;
    if (s.grounded) s.grace=7;
    else if(s.grace) s.grace--;
    player.hidden=keys.down && s.grounded;
    if (s.buffer && s.grace && !player.hidden) {
      s.buffer=s.grace=0;
      player.downwardForce=level.player.jump;
      s.grounded=false;
      sparkle(cx(),feet(),5);
    }
    if (s.toss>0) {
      // The neighbours carry a little pillow overhead for one beat.
      player.hidden=true;
      player.x+=3.4;
      player.y=crowdY-player.h+8*sin(s.toss*PI/14);
      if (--s.toss===0) {
        player.hidden=false;
        player.downwardForce=-17.2;
        player.squash=1;
        s.trail=29;
        sparkle(cx(),feet(),20);
        playEffect("art/deep/boing.mp3");
      }
      return;
    }
    const last=s.springs.at(-1);
    const aim=player.hidden ? 0 : dir*level.player.speed;
    player.speed=toward(player.speed,aim,dir?1.12:1.6);
    if (dir && !player.hidden) player.facing=dir;
    player.x=clamp(player.x+player.speed,0,last.x-player.w/2);
    const y=feet();
    player.downwardForce+=.48;
    player.y+=player.downwardForce;
    s.grounded=false;
    if (player.downwardForce<0) return;

    for(const [left,top,w] of roofs) {
      if (cx()<left-22 || cx()>left+w+22 || y>top || feet()<top) continue;
      player.y=top-player.h;
      player.downwardForce=0;
      s.grounded=true;
      return;
    }
    player.hidden=false;
    for(const b of s.springs) {
      const top=springY(b)+surface(b);
      if(abs(cx()-b.x)>b.w*.43+17 || y>top+2 || feet()<top) continue;
      player.y=top-player.h;
      s.grace=s.buffer=0;
      if (b===last) launch(s,b);
      else bounce(s,b);
      return;
    }
    if (feet()>=crowdY) {
      if(Starbound.catchFoal(s)){
        player.downwardForce=-18.2;player.hidden=false;s.trail=43;
        sparkle(cx(),feet(),19);return;
      }
      s.toss=14;
      s.saves++;
      player.y=crowdY-player.h;
      player.speed=player.downwardForce=0;
      player.hidden=true;
      s.grace=s.buffer=0;
    }
  }

  // Leave a beat of quiet between recognition and the town seeing the hug.
  const impact=648, hug=934, cheer=1040, end=1280;
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  function story(s) {
    const t=++s.film;
    if (t===14) chime("swoosh");
    if (t===396) chime("twinkle");
    if (t===569) chime("call");
    if (t===impact) chime("poof");
    if (t===825) chime("bell3");
    if (t===hug) chime("join");
    if (t===cheer) chime("chorus");
    if (t===1081 && Crown.eligible()) {
      Crown.award();
      chime("twinkle");
    }
    if(s.art.moonrise) {
      if(t===end) chime("twinkle");
      if(t===end+148) chime("join");
      if(t===end+238) chime("chorus");
    }
    if(t>=s.parade) Procession.tick(s,t-s.parade);
  }
  function replay() {
    const s=shared.home;
    if (!level?.festival || endState!=="win") return;
    hideScreens();
    endState=null;
    effects=[];
    shared.crown.leaves.delete("home");
    s.film=-1;
    s.camera=s.launch.camera;
    player.x=s.launch.x-player.w/2;
    player.y=s.launch.y-player.h;
    launch(s,s.springs.at(-1));
    startLoop();
  }
  function tick() {
    const s=shared.home;
    if(s.film>=0) story(s);
    else {
      if(tickCount>=64) run(s);
      if(s.film<0) s.camera=Math.max(0,cx()-331);
      if (s.trail>0) {
        s.trail--;
        addEffect("sparkle",cx(),feet()-13,0,.7,5,colors[s.trail%6]);
      }
      animateMomo();
    }
    tickEffects();
  }

  // All sprites have a centre anchor. stage() uses a foot anchor so the
  // poses can change size while the family stays on the same floorboard.
  function stamp(pic,x,y,w,h=w*pic.height/pic.width,angle=0,flip=false) {
    ctx.save(); ctx.translate(x,y);
    if(angle) ctx.rotate(angle);
    if(flip) ctx.scale(-1,1);
    ctx.drawImage(pic,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function oval(x,y,rx,ry,color) {
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,PI*2);ctx.fill();
  }
  function line(x,y,a,b,c,d,color,width) {
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(a,b,c,d);ctx.stroke();
  }
  function leaf(x,y,r,a,color) {
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(-r,0);ctx.quadraticCurveTo(0,-r,r,0);
    ctx.quadraticCurveTo(0,r,-r,0);ctx.fill();
    line(-r,0,0,r*.08,r*.75,0,"#fff6b1",Math.max(1,r*.083));
    ctx.restore();
  }
  function pennants(camera) {
    const w=488;
    for(let n=0;n<4;n++) {
      const x=n*w-wrap(camera*.53,w);
      const y=-24, sag=114+9*sin(tickCount/55+n);
      line(x,y,x+w/2,y+sag,x+w,y,"#864143",3.5);
      line(x,y-1,x+w/2,y+sag-1,x+w,y-1,"#ffeca2",1.5);
      for(let i=0;i<14;i++) {
        const f=(i+.5)/14, wave=sin(tickCount/15+i*.62);
        ctx.save();ctx.translate(x+f*w,y+sag*2*f*(1-f));
        ctx.rotate(Math.atan(2*sag*(1-2*f)/w));
        ctx.fillStyle=colors[i%6];ctx.strokeStyle="#9a5150";ctx.lineWidth=1.25;
        ctx.beginPath();ctx.moveTo(-14,1);ctx.lineTo(14,1);
        ctx.lineTo(6+wave*6,31+wave*4);ctx.closePath();ctx.fill();ctx.stroke();
        oval(0,8,2.5,3.4,"#ffffbf");ctx.restore();
      }
    }
  }
  function sky(s) {
    // The near eaves move faster than the valley. As the sun sets, light
    // the windows and let the fireworks take over the sky.
    const t=s.film, dusk=ease(t,cheer-30,cheer+122);
    ctx.drawImage(artImage,-s.camera*(1744-VIEW_W)/(square-VIEW_W/2),-19,1744,756);
    const haze=ctx.createLinearGradient(0,0,0,590);
    haze.addColorStop(0,"rgba(37,13,104,"+dusk*.84+")");
    haze.addColorStop(.57,"rgba(136,47,149,"+dusk*.6+")");
    haze.addColorStop(1,"rgba(63,21,81,"+(.15+dusk*.31)+")");
    ctx.fillStyle=haze;ctx.fillRect(0,0,VIEW_W,675);
    ctx.save();
    for(let i=0;i<28;i++) {
      const x=wrap(i*191.1-s.camera*.25,VIEW_W+150)-75;
      const y=486-i*71%163+sin(tickCount/44+i)*9;
      halo(x,y,16+i%5,"255,177,36",.44);
      glint(x,y,3.5+sin(i+tickCount/12)*2,"#fffbd6",.91);
    }
    ctx.restore();
    pennants(s.camera);
  }
  function street(s) {
    const paving=ctx.createLinearGradient(0,549,0,675);
    paving.addColorStop(0,"#9b4747");paving.addColorStop(.17,"#ffba64");
    paving.addColorStop(1,"#ab5046");
    ctx.fillStyle=paving;ctx.fillRect(0,549,VIEW_W,126);
    for(let j=0;j<5;j++){
      const y=553+j*19+j*j*2;
      ctx.fillStyle="#692c353c";ctx.fillRect(0,y,VIEW_W,3);
      ctx.fillStyle="#ffe68880";ctx.fillRect(0,y+3,VIEW_W,2);
      for(let i=0;i<VIEW_W/146+1;i++){
        const x=i*146-wrap(s.camera+j*77,146);
        line(x,y,x+3,y+11,x+6,y+19+j*4,"#80233555",3);
        oval(x+59,y+11,28,3,"#ffe79b42");
      }
    }
    for(let i=0;i<26;i++) {
      const x=wrap(i*277-s.camera,VIEW_W+80)-40;
      leaf(x,570+i*47%108,5+i%6,i*12,colors[i%6]);
    }
    // Mango groves give way to flowering trees before the square opens up.
    for(const [left,width] of [[-239,858],[1190,700],[2570,923],[3600,785],[4710,981]]) {
      const x=left-.776*s.camera;
      if(x>VIEW_W || x+width<0) continue;
      ctx.save();
      ctx.globalAlpha=.87;
      ctx.drawImage(s.trees,x,565-width*.45,width,width*.45);
      ctx.restore();
    }
    // Little, distant groups arriving from the lanes behind the houses.
    const groups=Math.ceil((VIEW_W+220)/87);
    for (let i=0;i<groups;i++) {
      const time=s.film<0?tickCount:tickCount-s.film+Math.min(s.film,84);
      const x=wrap(i*87+time*3.5-s.camera*.84,groups*87)-110;
      runner(s,i,x,566+i%3*4,50+i%4*5,ease(s.film,30,94));
    }
  }
  function buildings(s) {
    for(const [x,y,w,n] of roofs) {
      const l=x-s.camera;
      if(l+w<-14 || l>VIEW_W+14) continue;
      ctx.drawImage(s.houses[n],l-8,y-1,w+16,599-y);
      ctx.save();
      const shine=wrap(tickCount*2+x,w+260)-130;
      if (shine>0 && shine<w) glint(l+shine,y+5,8,"#ffffbe",sin(PI*shine/w));
      ctx.restore();
    }
    if (s.camera<295) {
      ctx.save();
      halo(136-s.camera,271,174,"255,190,55",.88);
      ctx.globalAlpha=1;
      ctx.drawImage(s.art.gate,20-s.camera,50,227,333);
      halo(133-s.camera,285,108,"255,242,147",1-ease(tickCount,30,94));
      // The cub returns the bow Momo learned on the other side.
      const farewell=ease(cx(),182,268)*(1-ease(cx(),452,563));
      if (farewell>0) {
        ctx.translate(132-s.camera,379);
        ctx.scale(-1,1);
        halo(0,-52,115,"63,248,233",.8*farewell);
        ctx.globalAlpha=farewell;
        const box=cx()>322 ? [632,30,611,532] : [30,56,556,500];
        const h=116+3*sin(tickCount/12);
        ctx.drawImage(s.art.tiger,...box,-68,-h,136,h);
        for(let i=0;i<9;i++)
          glint(58*cos(i*4),-wrap(tickCount+i*23,152),5,"#fffacf",farewell);
      }
      ctx.restore();
    }
  }

  // Every row trots towards the square; at the float they face inward and
  // wait. The cheer travels from the front row to the back in a wave.
  function runner(s,i,x,y,w,settle) {
    const t=tickCount+i*23, kind=(i*7+Math.floor(i/7))%4;
    const stride=wrap(t,22)/22;
    const arrived=settle>.7, local=s.film-cheer-abs(x-VIEW_W/2)*.084;
    const joy=local>0;
    const frame=[0,1,2,1][Math.floor(stride*4)];
    const pic=arrived?s.audience[kind+(joy?4:0)]:s.runners[kind*3+frame];
    const hop=settle*(joy?42:3)*Math.max(0,sin((local+i%3*5)/9));
    const bounce=hop+(1-settle)*(6+7*cos(stride*PI*2));
    const width=w*(arrived ? .84 : [1,.91,.83][frame]);
    const h=width*pic.height/pic.width;
    oval(x,y,w*.36,4.4,"#63143258");
    stamp(pic,x,y-h/2-bounce,width,h,.032*sin(t/6),arrived && x>VIEW_W/2);
  }
  function crowd(s) {
    const settle=ease(s.film,25,121);
    for(let row=0;row<2;row++) {
      const n=Math.ceil((VIEW_W+250)/(row?133:103)), gap=(VIEW_W+250)/n;
      for(let i=0;i<n;i++) {
        const speed=row?6.29:4.32;
        const time=s.film<0?tickCount:tickCount-s.film+Math.min(s.film,95);
        const x=wrap(time*speed-s.camera+i*gap+row*62+12*sin(i*87),VIEW_W+250)-125;
        const y=605+row*54+sin(i*9)*9+settle*(12+39*(1-abs(x-VIEW_W/2)/(VIEW_W/2)));
        const w=75+row*36+17*cos(i*74+row);
        if(!settle && i%2===0) {
          oval(x-w*.42,y-6,11,6,"#ffefc673");
          oval(x-w*.64,y-15,6,5,"#ffefc68a");
        }
        runner(s,i+row*11,x,y,w,settle);
      }
    }
    // Make the save legible even if she falls between two runners.
    if (s.toss) {
      const x=cx()-s.camera;
      runner(s,1,x-29,633,100,0);
      runner(s,2,x+43,627,95,0);
    }
  }
  function memory(s,name,x,y,w,angle=0) {
    const pic=s.faces[name];
    if(name==="turtles") {
      stamp(pic,x-w*.08,y-w*.07,w*.94,undefined,angle,true);
      stamp(s.faces.kid,x+w*.28,y+w*.22,w*.52,undefined,-.17,true);
    } else stamp(pic,x,y,w,undefined,angle,name==="tiger" || name==="whale");
  }
  function balloon(s,b) {
    const away=b.type===5?ease(s.film,20,123):0;
    const x=b.x-s.camera-away*186;
    if(x<-300 || x>VIEW_W+170) return;
    const dt=tickCount-b.hit;
    const pulse=dt<33 ? sin(dt*.33)*Math.exp(-dt*.086) : 0;
    const y=springY(b)+pulse*33-away*634;
    const pic=s.balloons[b.type], w=b.w*(1+.16*pulse), h=b.w*pic.height/pic.width-pulse*27;
    const top=b.type===3?y-44:y;
    const bow=sin(tickCount/28+b.x)*32;
    line(x,top+h*.74,x+bow,y+204,x-bow*.5,579-away*634,"#854136",4);
    line(x,top+h*.74,x+bow,y+204,x-bow*.5,579-away*634,"#fff5a8",1.8);
    ctx.save();
    halo(x,top+h*.41,w*.94,"255,204,74",b.type===5 ? .89 : .38);
    ctx.globalAlpha=1;
    stamp(pic,x,top+h/2,w,h,.035*sin(b.x+tickCount/31));
    if(b.x>=8310 && b.type<3) {
      const k=Math.round((b.x-8310)/320);
      Starbound.medallion(x,top+h*.425,k,dt);
    }
    if(b.friend) {
      const size=w*(b.friend==="whale" ? .88 : visitors[b.friend] ? .6 : .73);
      const mid=top+h*.444;
      ctx.globalAlpha=dt<83 ? .2 : 1;
      memory(s,b.friend,x,mid,size,.07*sin(tickCount/15));
      // The painted friend gets one leap alongside Momo, then drifts
      // away. The same balloons come back for the last chorus.
      if(dt<100) {
        const f=ease(dt,0,64);
        const mx=mix(x,cx()-s.camera-115,f);
        const my=Math.max(104,mix(mid,feet()-75,f)-76*sin(f*PI));
        halo(mx,my,96,"255,226,89",sin(f*PI)*.63);
        ctx.globalAlpha=1-ease(dt,65,100);
        memory(s,b.friend,mx,my,size*(1+f*.13),-.28+.14*sin(dt/6));
      }
    }
    for(let k=0;k<4;k++) {
      const p=(tickCount/68+k/4)%1;
      glint(x+(k-1.5)*w*.24,y+3-24*p,7*sin(p*PI),"#fffbd7",1-p);
    }
    ctx.restore();
  }
  function shower(time,count,bright) {
    for(let i=0;i<count;i++) {
      const x=wrap(i*211+sin(i+time/49)*35+time*.49,1140)-30;
      const y=wrap(i*263+time*(1+i%7*.21),803)-96;
      const a=time*.047+i*3;
      if(i%6===1) leaf(x,y,7+i%8,a*.43,bright?"#ffca44":"#99cd45");
      else {
        ctx.save();ctx.translate(x,y);ctx.rotate(a);
        ctx.fillStyle=colors[i%6];ctx.fillRect(-4,-2,9,2+4*abs(cos(a)));
        ctx.restore();
      }
    }
  }

  function rockets(t) {
    if (t<cheer) return;
    ctx.save();
    for(let j=0;j<9;j++) {
      const u=(t-cheer-j*25)/73;
      if(u<0 || u>1) continue;
      const x=j%2?909-j*11:108+j*19, y=106+j*49%158;
      for(let k=0;k<24;k++) {
        const angle=PI*k/12;
        const r=(1-(1-u)**3)*(88+k%2*51);
        const a=cos(angle)*r, b=sin(angle)*r;
        ctx.globalAlpha=(1-u)*.91;
        line(x+a*.69,y+b*.69+54*u*u,x+a*.91,y+b*.91+61*u*u,
          x+a,y+b+82*u*u,colors[j%6],2.3);
        glint(x+a,y+b+82*u*u,6,"#fff9b0",1-u);
      }
    }
    ctx.restore();
  }
  function returnFlight(s) {
    if(s.film<cheer) return;
    const guests=s.springs.filter(b=>b.friend && s.seen.has(b.friend));
    for(const [i,b] of guests.entries()) {
      const t=s.film-cheer-12*i;
      if (t<0) continue;
      const side=i%2?1:-1;
      const row=Math.floor(i/2);
      const x=VIEW_W/2+side*[440,317,465,335][row]+sin(t/26)*12;
      const y=mix(740,140+row*61,ease(t,0,128))+13*sin(t/25+i);
      const w=76+i%3*12;
      line(x,y,x+35,y+91,x-9,y+134,"#ffdf94",1.8);
      stamp(s.balloons[b.type],x,y,w);
      memory(s,b.friend,x,y-6,w*.64);
    }
  }
  function title(text,x,y,size) {
    ctx.save();
    ctx.font="bold italic "+size+"px Georgia,serif";ctx.textAlign="center";
    ctx.lineWidth=size*.125;
    ctx.strokeStyle="#59203e";
    ctx.strokeText(text,x,y+2);
    const fill=ctx.createLinearGradient(0,y-size*.71,0,y);
    fill.addColorStop(0,"#fffef8");fill.addColorStop(.52,"#ffef9a");fill.addColorStop(1,"#ffb349");
    ctx.fillStyle=fill;ctx.fillText(text,x,y);
    ctx.restore();
  }
  // The first leaf recalls the very same nuzzle that opens the game.
  // The memory fades before she bows her head. Look up with her as the
  // star answers, then give both of them a beat to recognise each other.
  function reunion(s,t) {
    if(t>203 && t<427) {
      const a=ease(t,203,253)*(1-ease(t,362,427));
      PictureCue.memory(s.pair[1],284,174,104+8*a,1,a);
    }
    if(t>570 && t<616) {
      PictureCue.rays(466,167,-2.1,1.22*sin(PI*(t-570)/46));
    }
    const j=t-impact;
    if(j>=0 && j<32) {
      for(const d of [-1,1]) PictureCue.rays(VIEW_W/2+d*(149+j),393,d===1?-.31:PI+.31,1.5*(1-j/32));
    }
    for(const [from,x,y,r] of [[736,418,314,17],[832,470,135,23],[hug,355,183,30]]) {
      const age=t-from;
      if(age>0 && age<94) {
        const a=ease(age,0,13)*(1-ease(age,58,94));
        PictureCue.heart(x+4*sin(age/9),y-age*.43,r*(1+.1*sin(age/5)),a);
      }
    }
  }

  function stage(s) {
    const t=s.film;
    // Leaf Day has no win card. Hold the last leaf in close-up with
    // both of them before opening back out to the whole village.
    const focus=shared.crown.lower && !reducedMotion.matches
      ? ease(t,948,1066)*(1-ease(t,1094,1160)) : 0;
    const x=square-s.camera+62*focus;
    if(x>VIEW_W+350) return;
    const close=ease(t,29,110);
    const wish=ease(t,284,428)*(1-ease(t,556,600));
    const together=ease(t,813,951)*(1-ease(t,1013,1155));
    const wide=ease(t,1013,1155);
    const w=592+355*close+124*wish+199*together-148*wide+608*focus;
    const y=466-21*close+21*wish+38*together-17*wide+162*focus;
    const j=t-impact;
    const thump=j<0 ? 0 : 19*sin(j*.53)*Math.exp(-j/11);
    ctx.save();ctx.translate(x,y+thump);ctx.scale(w/1000,w/1000);
    ctx.drawImage(s.art.float,-500,-96,1000,333);
    oval(0,0,147,12,"#862c3477");
    if(t<711) {
      const shocked=t>=572;
      const pose=j>=0?3:shocked?2:t>=391?1:0;
      const mom=s.mum[pose];
      const scale=pose===3 ? 1+.12*sin(j*.29)*Math.exp(-j/12) : 1;
      const height=[329,301,333,121][pose]*scale+3*sin(tickCount/17);
      const mx=pose===3?29:55;
      const mw=pose===3?353/scale:height*mom.width/mom.height;
      const nod=pose===0 ? .04*sin(tickCount/17)+.018*sin(tickCount/5) : .011*sin(tickCount/11);
      ctx.save();ctx.translate(mx,0);ctx.rotate(nod);
      stamp(mom,0,-height/2,mw,height);
      ctx.restore();
      if(t>=391 && t<552) {
        const a=ease(t,431,498);
        ctx.save();ctx.globalAlpha=1-ease(t,492,510);
        oval(-9-a*11,-186+144*a*a,4,6,"#a2f7ff");ctx.restore();
      }
      // A pinprick of light answers her wish. The silhouette against it
      // gets bigger until the audience can recognise the incoming foal.
      if(t>547 && t<impact) {
        const u=clamp((t-568)/(impact-568),0,1);
        const flare=ease(t,547,583)*(1-ease(t,611,646));
        const x=mix(-155,12,u*u), y=-378+82*u**6;
        const size=15+121*u**3;
        ctx.save();
        halo(-155,-375,164,"255,221,71",flare);
        glint(-155,-375,79,"#fffbb9",flare*.91);
        ctx.globalAlpha=ease(t,568,581);
        ctx.translate(x,y);ctx.rotate(-.37*(1-u)+.19*sin(10*u));
        ctx.drawImage(s.art.foal,104,114,416,436,-size/2,-size*.525,size,size*1.05);
        ctx.globalAlpha*=1-ease(t,601,626);
        stamp(s.silhouette,0,0,size);
        ctx.globalAlpha=ease(t,601,626);
        Crown.painted("airborne",0,0,0,size,size*1.05);
        ctx.restore();
      }
      // Flatten onto Mum, rebound, then slide down her mane.
      if(j>=0) {
        const hop=j<32 ? 95*sin(j/32*PI) : 0;
        const slide=ease(j,32,63);
        const fx=12-168*slide;
        const fy=-height*.78-hop+slide*height*.78;
        const flat=hop<35;
        const frame=flat?[41,797,547,262]:[104,114,416,436];
        const fw=flat?194:136, fh=flat?80:144;
        ctx.save();ctx.translate(fx,fy-fh/2);ctx.rotate(.24*sin(slide*PI));
        ctx.drawImage(s.art.foal,...frame,-fw/2,-fh/2,fw,fh);
        Crown.painted("airborne",flat?2:0,0,0,fw,fh);
        ctx.restore();
      }
      if(j>=0 && j<45) {
        for(let i=0;i<16;i++) {
          const a=i*.39;
          glint(16+cos(a)*(150+j*5),-78+sin(a)*(55+j*3),12,colors[i%6],1-j/45);
        }
        ctx.globalAlpha=1;
      }
    } else {
      const pose=t<825?0:t<hug?1:t<1018?2:3;
      const duo=s.pair[pose];
      const p=t-hug;
      const lift=p>=0 ? 11*sin(p/5)*Math.exp(-p/27) : 0;
      const width=[392,386,305,305][pose];
      const height=width*duo.height/duo.width+3*sin(t/13)+lift;
      const tilt=.017*sin(t/21);
      stamp(duo,3,-height/2,width,height,tilt);
      Crown.painted("reunion",pose,3,-height/2,width,height,tilt);
      if(p>0) {
        for(let i=0;i<9;i++) {
          const a=i*2.4+tickCount*.024;
          glint(cos(a)*174,-159+sin(a)*158,6+sin(a*3)*3,"#fff6a2",.87);
        }
        ctx.globalAlpha=1;
      }
    }
    // The bump shakes the leaf loose. On the first cheer it finds its
    // place in Momo's mane, just like the one in her mother's crown.
    if (t>221 && Crown.eligible()) {
      const a=ease(t,223,272), drift=ease(t,impact,821);
      const tuck=ease(t,972,1081);
      const px=mix(mix(-131,-205,drift)+9*sin(t/33),-72+1.6*sin(t/21),tuck)-39*sin(PI*tuck);
      const py=mix(mix(-79,-10,drift)-224*sin(PI*drift)+6*sin(t/21)*(1-drift),
        -227-2*sin(t/13),tuck)-86*sin(PI*tuck);
      ctx.save();
      halo(px,py,56-22*tuck,"255,217,42",.74*a);
      ctx.globalAlpha=a;
      Crown.loose(px,py,28-16*tuck,.91+.14*sin(t/22)+PI*4*drift+6.05*tuck);
      glint(px+6,py-6,9+13*sin(PI*ease(t,1063,1101)),"#ffffdf",a);
      ctx.restore();
    } else if (shared.crown.lower && t>=1081 && t<1124) {
      const a=1-ease(t,1081,1124);
      ctx.save();
      halo(-69,-232,45,"255,208,63",.72*a);
      glint(-69,-232,21*a,"#fffdda",a);
      ctx.restore();
    }
    ctx.restore();
  }

  function flight(s) {
    // Follow her off the golden balloon, then let Mum have the frame.
    const t=s.film;
    if(t>50) return;
    const p=Math.max(0,t-11);
    const x=s.launch.x-s.camera+3.9*p;
    const y=s.launch.y+(p?-17*p:sin(t*PI/11)*20);
    const w=92+1.6*p;
    ctx.save();ctx.translate(x,y-w*.46);
    ctx.rotate(-.43*ease(p,0,27));
    if(!p) ctx.drawImage(s.art.foal,41,797,547,262,-68,-17,136,61);
    else ctx.drawImage(s.art.foal,682,111,486,454,-w/2,-w*.46,w,w*.93);
    if(!p) Crown.painted("airborne",2,0,13.5,136,61);
    else Crown.painted("airborne",1,0,0,w,w*.93);
    ctx.restore();
  }
  function draw() {
    const s=shared.home, t=s.film;
    // Reframe the reunion even when a resize happens on the final still.
    if(t>=0) s.camera=mix(s.launch.camera,square-VIEW_W/2,ease(t,19,110));
    ctx.save();
    ctx.lineCap=ctx.lineJoin="round";
    if(t>=s.parade) {
      Procession.draw(s,t-s.parade,street,crowd,pennants,title);
      ctx.restore();
      return;
    }
    sky(s);
    rockets(t);
    street(s);
    buildings(s);
    for(const b of s.springs) balloon(s,b);
    returnFlight(s);
    if(s.art.moonrise && t>=end-25) Starbound.home(s,t-end+25);
    stage(s);
    crowd(s);
    shower(tickCount,t>=cheer?109:t<0?39:15,t>=cheer);
    const v={x:s.camera,y:0};
    drawEffects(v);
    if (t<0) {
      Starbound.companion(s,cx()-s.camera,feet()+13);
      if(tickCount<64) {
        const p=tickCount/64, w=36+50*p;
        const y=feet()-83*sin(p*PI);
        ctx.drawImage(s.art.foal,682,111,486,454,cx()-w/2,y-w*.93,w,w*.93);
        Crown.painted("airborne",1,cx(),y-w*.465,w,w*.93);
      } else drawMomo(v);
      if(tickCount<172) {
        ctx.save();
        ctx.globalAlpha=ease(tickCount,14,56)*(1-ease(tickCount,103,167));
        title("Leaf Day",VIEW_W/2,135,61);
        ctx.restore();
      }
      if(tickCount<58) {
        ctx.fillStyle="rgba(255,249,199,"+(1-ease(tickCount,0,58))+")";
        ctx.fillRect(0,0,VIEW_W,675);
      }
    } else {
      flight(s);
      reunion(s,t);
      if(t>s.parade-30) {
        ctx.fillStyle="rgba(255,244,203,"+ease(t,s.parade-30,s.parade)+")";
        ctx.fillRect(0,0,VIEW_W,VIEW_H);
      }
    }
    ctx.restore();
  }
  return {map,load,begin,tick,draw,floor,scripted,replay};
})();
