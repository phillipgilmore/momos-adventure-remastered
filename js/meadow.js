// The First Leaf. The things Momo learns for herself in the meadow are
// the things she can teach a frightened hatchling in the freight yard.
const Meadow=(()=>{
  const {sin,cos,PI,abs}=Math;
  const mix=(a,b,f)=>a+(b-a)*f;
  function ease(t,a,b) {
    const f=clamp((t-a)/(b-a),0,1);
    return f*f*(3-2*f);
  }
  const state=()=>shared.meadow;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const scripted=()=>state().scene!=="run";
  const sound=name=>playEffect("art/meadow/"+name+".mp3");
  const wind=name=>playEffect("art/fall/"+name+".mp3");
  const roost=11480, latch=4177, cage=4390, water=583;
  const width=13750;
  const map=()=>({width,height:675});

  // Left, right, top, kind and (for props) bottom. The bank, log and crate
  // edges used by the renderer are also the stops and landing surfaces.
  const banks=[
    [0,1230,536],[1320,1780,472],[1900,4950,536],[5080,5570,454],
    [5690,7000,525],[8400,10050,538],[10180,10640,430],[10770,11860,474]
  ];
  const logs=[
    [744,1140,422,"log",546],
    [7125,7430,445,"raft",518],[7550,7860,368,"raft",445],[7980,8290,435,"raft",512]
  ];
  const crates=[
    [3200,3314,422,"box",536],[3650,3758,428,"box",536],
    [3758,3866,428,"box",536],[6390,6512,403,"box",525],
    [9270,9392,416,"box",538],[9392,9514,294,"box",538]
  ];
  const plate=[latch-90,latch+90,468,"button",536];
  const trap=[cage-102,cage+102,304,"trap",536];
  const terrain=[...banks,...logs,...crates,plate,trap];
  const bottom=b=>b[4]??675;
  function present(b) {
    return !state().freed || (b!==trap && b!==plate);
  }
  const solid=(x,y)=>terrain.some(b=>x>=b[0] && x<b[1] && y>=b[2] && y<bottom(b) && present(b));

  async function load() {
    const files={beyond:"volcano/valley",family:"leaf/reunion"};
    for (const id of ["grove","banks","yard","pip","lost","collector"]) files[id]="meadow/"+id;
    const imgs=await Promise.all(Object.values(files).map(p=>loadImage("art/"+p+".webp")));
    const rookie=await Promise.all(Array.from({length:8},(_,i)=>loadImage("art/sprites/rookie_l."+(i+1)+".png")));
    return {...Object.fromEntries(Object.keys(files).map((k,i)=>[k,imgs[i]])),rookie};
  }
  function cut(img,boxes) {
    return boxes.map(([x,y,w,h,max=w])=>{
      const c=document.createElement("canvas");
      c.width=max;c.height=Math.round(max*h/w);
      const g=c.getContext("2d");
      g.imageSmoothingQuality="high";
      g.drawImage(img,x,y,w,h,0,0,c.width,c.height);
      return c;
    });
  }
  function begin(a) {
    const art={
      valley:a.beyond,rookie:a.rookie,
      family:cut(a.family,[[640,26,614,525]])[0],
      ship:cut(a.collector,[[16,12,1504,973,704]])[0],
      ground:cut(a.banks,[[5,162,1245,293],[10,522,1234,294,570],[0,901,1254,228,810]]),
      trees:cut(a.grove,[[0,4,630,600],[638,22,616,572],[5,744,607,467,300],[615,624,636,616]]),
      field:cut(a.yard,[[39,7,554,608,336],[672,3,547,591,198],[37,656,558,562,220],[620,610,637,603,424]]),
      foal:cut(a.lost,[[21,48,585,460,346],[648,126,598,392,350],[95,691,479,515,305],[673,645,545,579,322]]),
      pip:cut(a.pip,[[87,147,324,308,167],[549,117,396,344,201],
        [30,578,451,355,240],[535,646,444,325,238],[31,1219,439,200,203],[536,1176,456,238,204]])
    };
    shared.meadow={art,scene:"lost",age:0,camera:0,ground:true,grace:0,buffer:0,
      met:false,freed:false,reunited:false,clear:0,threat:null,tucked:0,misses:0,
      hint:"",until:0,wet:0,flowers:new Set(),pipX:0,pipY:0,pose:0,face:-1};
    jumpHeld=false;
  }
  function place(x,y) {
    player.x=x-player.w/2;player.y=y-player.h;
    player.speed=player.downwardForce=0;
  }
  function scene(name) {
    const s=state();
    s.start=cx();s.base=feet();s.scene=name;s.age=s.buffer=s.grace=s.until=0;
    player.hidden=false;
    player.speed=player.downwardForce=0;
    jumpHeld=keys.up;
  }
  function burst(x,y,n=18,color="#ffdb50") {
    for(let i=0;i<n;i++) {
      const a=i*2.4;
      addEffect("sparkle",x,y,cos(a)*(2+i%5),sin(a)*3-1,3+i%6,color);
    }
  }
  function hint(text,duration=105) {
    const s=state();
    s.hint=text;s.until=tickCount+duration;
  }

  // Each missed stream jump has its own nearby bank. Only reaching
  // water costs the jump, so she can still steer to a late landing.
  function move(s) {
    const dir=Number(keys.right)-Number(keys.left);
    if (keys.up && !jumpHeld) s.buffer=9;
    jumpHeld=keys.up;
    s.grace=s.ground?7:Math.max(0,s.grace-1);
    if(s.buffer && s.grace) {
      player.downwardForce=level.player.jump;
      s.buffer=s.grace=0;
      s.ground=false;
      player.squash=-1;
      kickDust([-1,1]);
    }
    if(s.buffer) s.buffer--;
    player.speed=dir*level.player.speed;
    if(dir) player.facing=dir;
    const half=player.w/2-7, old=cx(), y=feet();
    let x=clamp(old+player.speed,32,11821);
    // There is room to walk under the suspended logs only in the water.
    for(const b of terrain) {
      if (!present(b) || y<=b[2] || player.y>=bottom(b)) continue;
      if(old<=b[0]-half && x>b[0]-half) x=b[0]-half;
      if(old>=b[1]+half && x<b[1]+half) x=b[1]+half;
    }
    player.x=x-player.w/2;
    player.downwardForce+=.46;
    let next=y+player.downwardForce, landing=null;
    for(const b of terrain) {
      if (!present(b) || x<=b[0]-half || x>=b[1]+half) continue;
      if (y<=b[2] && next>=b[2]) {
        next=b[2];landing=b;
      }
    }
    s.ground=!!landing;
    if(landing) player.downwardForce=0;
    player.y=next-player.h;
    player.hidden=!!landing && keys.down && !dir;
    if (next>=water) {
      // The first log sits on top of the bank. Return to its crown so
      // she has room for a running start without spawning inside it.
      const bank=[...banks,...logs].filter(b=>b[1]<=x).sort((a,b)=>b[1]-a[1])[0];
      const ledge=bank===banks[0]?logs[0]:bank;
      s.back=ledge[1]-98;s.height=ledge[2];s.wet++;
      scene("splash");
      burst(cx(),water,27,"#a4ffff");
      sound("paddle");
    } else if(landing===plate) {
      scene("unlock");
      burst(cx(),next);
      sound("trap");
    }
  }

  // The Rookie searches *through* the hiding place. A player who gets
  // up while his net is still over her can drop back down before it shuts.
  const lessons=[
    {start:2390,top:536,pace:3.4},
    {start:5890,top:525,pace:4.2},
    {start:8600,top:538,pace:3.6}
  ];
  function patrol(s) {
    const i=s.clear, l=lessons[i];
    s.threat={x:cx()+505,home:cx(),y:l.top,age:0,alarm:0,passed:false};
    sound(i===1?"hush":"pip");
  }
  function guard(s) {
    const e=s.threat,i=s.clear,l=lessons[i];
    if(!e) return;
    e.age++;
    if (e.passed) {
      e.x-=6;
      if(e.age>84 || cx()-e.x>470) {s.threat=null;s.clear++;}
      return;
    }
    const dx=e.x-cx(), reach=i===1?130:97, close=abs(dx)<reach;
    // The first Rookie needs to lose sight of Momo. At the last one a
    // well timed jump over his low sweep also works.
    const over=i===2 && feet()<e.y-81;
    if (close && !player.hidden && !over) {
      if(!e.alarm) sound("hush");
      e.alarm++;
      if(e.alarm>=(i===2?16:42)) {
        scene("snag");
        s.misses++;
        sound("trap");
        return;
      }
      e.x+=clamp(cx()-e.x,-5,5);
    } else {
      e.alarm=0;
      // Give a new player a beat to read the first hide prompt.
      if(i!==0 || e.age>52) e.x-=dx>555?7:l.pace;
      if(dx< -reach-4) {
        e.passed=true;e.age=0;
        burst(cx(),feet()-39,15,"#84ffcc");
        sound("answer");
        hint(["I have to get home and warn the village!","We did it, Pip!","Almost there!"][i],i===0?145:81);
      }
    }
  }
  function check(s) {
    if(!s.met && cx()>=lessons[0].start && s.ground) {
      s.met=true;
      player.facing=1;
      scene("capture");
      sound("pip");
      return;
    }
    if(!s.threat && s.clear>0 && s.clear<3 && cx()>=lessons[s.clear].start && s.ground)
      patrol(s);
    if(s.threat) guard(s);
    if(cx()>=11005 && !s.reunited && s.ground) {
      s.reunited=true;scene("family");sound("pip");
    }
    if(s.reunited && s.scene==="run") {
      s.tucked=abs(cx()-roost)<87 && player.hidden ? s.tucked+1 : 0;
      if(s.tucked>=29) {
        scene("flight");
        wind("caw");
        player.facing=1;
        player.hidden=true;
      }
    }
    // Little bells reward landing on a new flower, once per visit.
    if(!s.ground || s.threat || s.scene!=="run") return;
    for(const [i,x] of blooms.entries()) if(abs(cx()-x)<34 && !s.flowers.has(i)) {
      s.flowers.add(i);
      burst(cx(),feet()-14,13);
      playEffect("art/cloud/bell"+i%7+".mp3");
    }
  }
  const blooms=[990,1510,2010,3257,3811,5355,6451,7280,7710,8120,9450,10370];
  function flight(s) {
    const t=s.age, u=ease(t,107,259);
    const x=s.start+1690*u;
    const y=474-228*ease(t,88,185)+15*sin(t/13)*u;
    return {x,y};
  }
  function story(s) {
    const t=s.age;
    switch(s.scene) {
      case "lost":
        if(t===16) sound("answer");
        if(t===158) wind("gale");
        if(t===225) wind("scramble");
        if(t===353) scene("run");
        break;
      case "capture":
        if(t===80) sound("fog");
        if(t===191) {sound("trap");burst(s.start+280,524);}
        if(t===283) sound("pip");
        if(t===379) {scene("run");patrol(s);}
        break;
      case "snag": {
        const e=s.threat;
        if(t===19) {wind("rustle");burst(cx(),feet()-31);}
        if(t===57) {
          place(e.home,e.y);
          s.ground=true;
          scene("run");
          patrol(s);
        }
        break;
      }
      case "splash": {
        const p=ease(t,9,55);
        place(mix(s.start,s.back,p),mix(water,s.height,p)-135*sin(p*PI));
        if(t>=55) {
          scene("run");s.ground=true;
          hint("Run to the edge, then jump!",98);
        }
        break;
      }
      case "unlock":
        place(s.start,mix(468,536,ease(t,0,18)));
        if(t===19) {s.freed=true;sound("answer");burst(cage,451);}
        if(t===70) sound("pip");
        if(t===138) {s.pipX=s.start+92;s.pipY=536;scene("run");hint("Let’s find your mom, too.",126);}
        break;
      case "family":
        if(t===68) wind("caw");
        if(t===137) {sound("answer");burst(roost,359);}
        if(t===208) scene("run");
        break;
      case "flight": {
        const p=flight(s);
        player.hidden=true;
        place(p.x,p.y);
        if(t===71) sound("pip");
        if(t===89) {burst(cx(),feet());wind("gale");}
        if(t===186) wind("wake");
        if(t>=265) finish("win");
        break;
      }
    }
  }

  function companion(s) {
    if(!s.freed || s.scene==="unlock" || s.reunited) return;
    const h=s.threat;
    const hide=h && !h.passed && h.x-cx()<339;
    // Pip makes the first move at the airship, then copies Momo when
    // she hides from the final patrol.
    const cover=player.hidden || (hide && s.clear===1);
    const x=cx()-player.facing*(cover?90:82);
    const y=feet()-(cover?0:73+11*sin(tickCount/10));
    s.pipX=mix(s.pipX,x,.135);s.pipY=mix(s.pipY,y,.15);
    s.face=cx()>s.pipX?1:-1;
    s.pose=cover ? (player.hidden?4:5) : 2;
  }
  function tick() {
    const s=state();
    s.age++;
    if(scripted()) story(s);
    else {
      move(s);
      if(!scripted()) check(s);
    }
    companion(s);
    const t=s.age;
    let target=Math.max(0,cx()-357);
    if(s.scene==="capture") target+=116*ease(t,50,130)*(1-ease(t,280,370));
    if(s.scene==="family") target+=111*ease(t,0,82)*(1-ease(t,160,206));
    if(s.scene==="flight") target-=ease(t,174,250)*960;
    s.camera=mix(s.camera,target,.13);
    animateMomo();
    tickEffects();
  }

  // The camera tracks the wind through the valley, past the collecting
  // station and out into the same painted sky that opens Volcano.
  const ink="#402036",cream="#fff9d6";
  const visible=(x,r=0)=>x+r>=state().camera && x-r<=state().camera+1080;
  function sprite(pic,x,y,w,h=w*pic.height/pic.width,tilt=0,dir=1) {
    ctx.save();
    ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(dir,1);
    ctx.drawImage(pic,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function foot(pic,x,y,w,dir=1,tilt=0) {
    const h=w*pic.height/pic.width;
    sprite(pic,x,y-h/2,w,h,tilt,dir);
  }
  function oval(x,y,rx,ry,fill,line,width=2) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*PI);
    if(fill) {ctx.fillStyle=fill;ctx.fill();}
    if(line) {ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
  }
  function rect(x,y,w,h,r,fill,line,width=2) {
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    ctx.fillStyle=fill;ctx.fill();
    if(line) {ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
  }
  function wire(x,y,u,v,c,w=3) {
    ctx.strokeStyle=c;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function glow(x,y,r,a=.63,color="255,190,47") {
    ctx.save();halo(x,y,r,color,a*ctx.globalAlpha);ctx.restore();
  }
  function star(x,y,size,a=1) {
    ctx.save();glint(x,y,size,"#fffbb6",a*ctx.globalAlpha);ctx.restore();
  }
  function text(str,x,y,size,fill=cream,line=ink,font="DejaVu Sans, sans-serif") {
    ctx.save();ctx.font="bold "+size+"px "+font;
    ctx.textAlign="center";ctx.textBaseline="middle";
    if(line) {ctx.lineWidth=size*.17;ctx.strokeStyle=line;ctx.strokeText(str,x,y);}
    ctx.fillStyle=fill;ctx.fillText(str,x,y);ctx.restore();
  }
  function leaf(x,y,r,angle) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const g=ctx.createLinearGradient(0,-r*.58,0,r*.58);
    g.addColorStop(0,"#fffa77");g.addColorStop(.49,"#ffbd25");g.addColorStop(1,"#ef5c1c");
    ctx.beginPath();ctx.moveTo(-r,0);
    ctx.quadraticCurveTo(-r*.4,-r,r,0);
    ctx.quadraticCurveTo(-r*.19,r,-r,0);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=r*.086;ctx.strokeStyle="#fff9a7";ctx.stroke();
    wire(-r*1.27,r*.06,r*.69,0,"#874129",Math.max(1,r*.08));
    for(const d of [-1,1]) wire(-r*.34,0,r*.1,d*r*.33,"#fff1a3",r*.054);
    ctx.restore();
  }
  function token(x,y,r) {
    const t=tickCount;
    glow(x,y,r*2.4,.76);
    leaf(x,y,r,-.6+.2*sin(t/18));
    for(let i=0;i<7;i++) {
      const a=i*2.4+t*.038;
      star(x+cos(a)*r*1.52,y+sin(a)*r,3+2*sin(a*3));
    }
  }
  function sky(s) {
    const x=s.camera,t=tickCount;
    ctx.drawImage(artImage,-x*.054,0,1730,681);
    const caldera=ease(x,6880,10760);
    if(caldera) {
      ctx.save();ctx.globalAlpha=caldera;
      ctx.drawImage(s.art.valley,-mix(160,616,ease(x,6760,11960)),0,2100,700);
      ctx.restore();
    }
    // The airborne shadow reaches the grass before the ship.
    const shade=s.scene==="capture"?ease(s.age,57,119)*(1-ease(s.age,291,378)):
      .45*ease(x,3050,3820)*(1-ease(x,6500,7570));
    ctx.fillStyle="rgba(78,30,85,"+.29*shade+")";
    ctx.fillRect(0,0,1080,675);
    for(let i=0;i<57;i++) {
      const u=wrap(i*149+t*.42+.31*x+13*sin(t/38+i),1150)-32;
      const v=wrap(i*83+t*(.15+i%5*.085),667)-24;
      if(i%8===0) leaf(u,v,6+i%4,t/40+i);
      else star(u,v,2+i%5,.62+.36*sin(t/23+i));
    }
    for(const [u,w,n] of [[-56,518,0],[967,462,1],[1790,465,0],[2171,314,1],
        [2711,397,1],[4750,418,0],[5347,332,0],[5903,320,1],
        [6550,469,3],[6810,315,3],[7529,442,3],[8310,481,3]]) {
      const px=u-x*.78;
      if(px>w/-2 && px<1080+w/2) foot(s.art.trees[n],px,558,w,1,.009*sin(t/80+u));
    }
  }
  function river(s) {
    const g=ctx.createLinearGradient(0,water,0,675);
    g.addColorStop(0,"#b1fff2");g.addColorStop(.16,"#36cde5");g.addColorStop(1,"#0965a0");
    ctx.fillStyle=g;ctx.fillRect(s.camera,water,1080,100);
    for(let j=0;j<36;j++) {
      const x=Math.floor(s.camera/34)*34+j*34;
      const a=tickCount/16+x*.012;
      oval(x,water+1,36,6+3*sin(a),"#cafff3","#fcffef",1.6);
      oval(x+20*sin(a),water+16+(x*7)%69,5+8*abs(cos(a)),1.4,"#b9fffbb2");
    }
  }
  function works(s) {
    const art=s.art;
    for(const x of [3510,4694]) {
      if(!visible(x,270)) continue;
      const y=536;
      for(let j=0;j<9;j++) {
        const u=wrap(tickCount*.008+j/9,1);
        oval(x+86+107*u,y-285-128*u,18+28*u,15+20*u,"rgba(111,66,74,"+.34*(1-u)+")");
      }
      foot(art.field[3],x,y+3,324);
      rect(x-140,y-196,280,49,7,"#69303a","#351d36",4);
      rect(x-136,y-192,272,41,5,"#803044","#e6a44b");
      drawGrabwellPlate(x-101,y-171,1.68);
      text("GRABWELL CORP.",x+27,y-169,20,"#ffe499");
      glow(x-56,y-97,55,.38+.13*sin(tickCount/14));
    }
    // A shipment of rubies heading back to the volcano operation.
    if(s.camera<2310 || s.camera>6900) return;
    for(const x of [3440,4800,6430,6720]) if(visible(x,60)) {
      rect(x-9,168,18,361,4,"#6e3c3d",ink);
      rect(x-43,149,86,21,5,"#ce7836",ink,3);
      for(const d of [-1,1]) {
        oval(x+24*d,142,16,16,"#e8a545",ink,4);
        oval(x+24*d,142,7,7,ink);
      }
    }
    for(const y of [118,126]) wire(3416,y,6744,y,ink,4);
    for(let i=0;i<9;i++) {
      const x=3440+wrap(i*365+tickCount*1.33,3280);
      if(!visible(x,89)) continue;
      wire(x,123,x-29,183,ink);wire(x,123,x+30,183,ink);
      oval(x,123,7,7,"#f3b849",ink);
      ctx.save();ctx.translate(x-43,174);paintMineCart(0,0,tickCount/14);ctx.restore();
    }
  }
  function ground(s) {
    const {ground,field,trees}=s.art;
    for(const [left,right,y] of banks) {
      if(!visible((left+right)/2,(right-left)/2)) continue;
      const n=Math.ceil((right-left)/897), span=(right-left)/n;
      for(let i=0;i<n;i++) {
        const x=left+span*i;
        if(!visible(x+span/2,span/2)) continue;
        const overlap=i?40:0;
        ctx.drawImage(ground[0],x-2-overlap,y-40,span+4+overlap,Math.max(249,722-y));
        if(i)foot(trees[2],x,y+14,146,i%2?-1:1);
        if(span>365)foot(trees[2],x+53,y+8,163,-1);
      }
    }
    for(const [l,r,y,kind,b] of logs) {
      if(!visible(l,r-l)) continue;
      if(kind==="raft") {
        for(const x of [l+32,r-32]) {
          wire(x,y+38,x,675,"#622e2e",21);
          for(let i=0;i<4;i++) wire(x-13,y+61+i*5,x+13,y+67+i*5,"#e1a34f",4);
        }
      }
      const h=(b-y)*1.35;
      ctx.drawImage(ground[1],l-6,y-.27*h,r-l+12,h);
    }
    for(const [l,r,y,,b] of crates) if(visible(l,140)) {
      for(let h=y;h<b;h+=r-l) {
        ctx.drawImage(field[2],l-2,h-1,r-l+4,r-l+3);
        drawGrabwellPlate((l+r)/2,h+(r-l)*.515,1.67);
      }
    }
    for(const [i,x] of blooms.entries()) {
      if(s.flowers.has(i) || !visible(x,38)) continue;
      const top=Math.min(...terrain.filter(b=>x>b[0] && x<b[1]).map(b=>b[2]));
      const y=top-28+5*sin(tickCount/17+x);
      glow(x,y,36);
      for(let k=0;k<5;k++) oval(x+cos(k*1.257)*8,y+sin(k*1.257)*8,6,6,"#fffcde","#d77721",1.3);
      oval(x,y,6,6,"#ffba24","#883625",1.2);
      star(x+9,y-7,5+2*sin(tickCount/9));
    }
  }
  function front(s) {
    for(let i=0;i<4;i++) {
      const u=i*562-wrap(s.camera*1.16,562);
      ctx.drawImage(s.art.ground[2],u-15,621+26*sin(i+s.camera/630),604,105);
    }
  }
  function pip(s,x,y,pose,size=1,dir=1) {
    const t=tickCount;
    const flap=pose===2;
    if(flap && sin(t*.38)<0) pose=3;
    const pic=s.art.pip[pose];
    const w=[70,81,107,107,98,94][pose]*size;
    const wobble=sin(t/11)*.046;
    if(flap) sprite(pic,x,y-(pose===2?45:28)*size,w,undefined,wobble,dir);
    else foot(pic,x,y+1.5*sin(t/13),w,dir,wobble);
  }
  function ship(s,x,y,w) {
    const t=tickCount;
    const h=w*.647;
    ctx.save();ctx.translate(x,y);
    sprite(s.art.ship,w*.046,-h*.47,w,h);
    // The lantern and the brass horn flash in the shadow of the envelope.
    glow(-w*.28,-h*.117,38,.63+.24*sin(t/12));
    glow(w*.35,-h*.306,24,.54);
    for(let j=0;j<3;j++) {
      const f=wrap(t/17+j/3,1);
      wire(w*.52+f*66,-h*.72+j*18,w*.52+f*66+32,-h*.72+j*18,
        "rgba(255,244,225,"+.66*(1-f)+")",2);
    }
    ctx.restore();
  }
  function cargo(s,x,y,w,occupied) {
    if(occupied) pip(s,x,y-w*.18,0,w/153,-1);
    foot(s.art.field[0],x,y,w);
    // A few narrow bars in front let Pip's eyes show through.
    for(const d of [-1,1]) {
      wire(x+d*w*.194,y-w*.68,x+d*w*.194,y-w*.16,ink,5);
      wire(x+d*w*.194,y-w*.68,x+d*w*.194,y-w*.16,"#ffc95d",2);
    }
    drawGrabwellPlate(x,y-w*.83,w/96);
  }
  function capture(s) {
    const t=s.age,x=s.start+280;
    const down=ease(t,121,191), up=ease(t,199,244), away=ease(t,234,367);
    const u=x+934*(1-ease(t,57,131))+1370*away;
    const v=206+8*sin(t/19)-116*away;
    const y=mix(-11,536,down)-190*up-87*away;
    if(t<191) pip(s,x,536,t<103?1:t<169?5:4,1.21,-1);
    if(t<188) token(x-44,457-42*sin(t/25),22);
    if(t>=119) {
      wire(u,v-10,u,y-195,ink,6);
      cargo(s,u,y,186,t>=191);
    }
    ship(s,u,v,380);
    if(t>=191 && t<217) {
      for(let i=0;i<10;i++) star(x+sin(i*8)*151,536-(t-191)*3,9,1-ease(t,191,217));
    }
  }
  function station(s) {
    if(!visible(cage,516)) return;
    const t=s.scene==="unlock"?s.age:s.freed?200:0;
    const push=ease(t,0,18);
    const y=mix(468,530,push);
    wire(latch,527,cage,527,ink,13);
    wire(latch,527,cage,527,push?"#73ffc2":"#f0b150",5);
    for(const d of [-1,1]) {
      const x=latch+d*54;
      rect(x-16,y,32,536-y,3,"#784046",ink,4);
      for(let u=y+23;u<528;u+=11) wire(x-17,u+5,x+17,u,"#dd8b48",6);
    }
    rect(latch-85,523,170,15,6,"#805043",ink,4);
    rect(latch-92,y,184,22,9,push?"#138675":"#cf5a1c",ink,4);
    rect(latch-90,y+1,180,12,6,push?"#83ffc4":"#ffc330");
    wire(latch-79,y+3,latch+79,y+3,cream,3);
    for(const dx of [-76,-60,60,76]) oval(latch+dx,y+14,3,3,cream,ink,1.5);
    if(!s.freed) {
      const dy=sin(tickCount/8)*7;
      glow(latch,y-23,67);
      lineArrow(latch,y-51+dy);
    }
    rect(cage-11,193,22,342,5,"#925133",ink,3);
    rect(cage-96,171,192,27,6,"#ef9749",ink,3);
    const lift=ease(t,18,83);
    const bottom=536-lift*575;
    if(lift<1) {
      wire(cage,0,cage,bottom-219,ink,5);
      if(t<49) pip(s,cage,497,t<18?0:1,1.22,-1);
      cargo(s,cage,bottom,214,false);
    }
    if(s.scene==="unlock" && t>=49) {
      const f=ease(t,49,103);
      const x=mix(cage,s.start+92,f);
      const base=mix(496,536,f)-126*sin(PI*f);
      pip(s,x,base,f===1?1:2,1,-1);
      token(x-28,base-66,15);
      if(f===1) heart(x-47,436,t-103);
    }
  }
  function lineArrow(x,y) {
    for(const [c,w] of [[ink,13],[cream,7]]) {
      wire(x-16,y,x,y+16,c,w);wire(x,y+16,x+16,y,c,w);
    }
  }
  function heart(x,y,t) {
    ctx.save();ctx.translate(x,y-t*.61);
    ctx.scale(1+.16*sin(t/4),1+.16*sin(t/4));
    ctx.globalAlpha=1-ease(t,39,74);
    const p=new Path2D("M0 15 C-42 -9 -10 -30 0 -11 C10 -30 42 -9 0 15Z");
    ctx.fillStyle="#f64d6b";ctx.strokeStyle="#fff0ac";ctx.lineWidth=2.5;
    ctx.fill(p);ctx.stroke(p);ctx.restore();
  }

  function threat(s) {
    const e=s.threat;
    if(!e) return;
    const {x,y,alarm,passed}=e;
    const scanning=s.clear===1, snag=s.scene==="snag";
    const a=passed ? 1-ease(e.age,41,83) : 1;
    ctx.save();ctx.globalAlpha=a;
    if(scanning) {
      const bottom=229+12*sin(tickCount/24);
      const beam=ctx.createLinearGradient(x,bottom,x,y);
      const rgb=alarm?"255,62,43":player.hidden?"95,248,242":"255,200,65";
      beam.addColorStop(0,"rgba("+rgb+",.92)");
      beam.addColorStop(1,"rgba("+rgb+",.28)");
      ctx.fillStyle=beam;
      ctx.beginPath();ctx.moveTo(x-9,bottom-30);ctx.lineTo(x-130,y);
      ctx.lineTo(x+130,y);ctx.lineTo(x+9,bottom-30);ctx.fill();
      oval(x,y,132,9,"rgba("+rgb+",.63)",cream);
      ship(s,x,bottom,333);
      const depth=snag?ease(s.age,0,13)*(1-ease(s.age,25,56)):alarm/68;
      wire(x,bottom,x,bottom+depth*191,ink,6);
      foot(s.art.field[1],x,bottom+96+depth*191,95);
    } else {
      const k=snag?3:alarm?2:passed?7:[0,1,4,5,6,7][Math.floor(tickCount/6)%6];
      const gait=alarm?0:abs(sin(tickCount/5))*5;
      // Keep the net in front of his boots as he runs past.
      oval(x,y,44,6,"#3f163962");
      foot(s.art.rookie[k],x+10,y+2-gait,157);
      if(s.clear===2 && !passed && !alarm) {
        glow(x-47,y-27,42,.45,"255,80,31");
      }
    }
    if(!passed && (alarm || player.hidden)) {
      const mark=alarm?"!":"?";
      text(mark,x,y-(scanning?193:147),43,alarm?"#ff9662":cream);
      if(alarm && !snag) {
        rect(x-37,y-137,74,10,5,ink);
        rect(x-35,y-135,70*alarm/(s.clear===2?16:42),6,3,"#ff7956");
      }
    }
    ctx.restore();
  }
  function nest(s,front) {
    if(!visible(roost,730)) return;
    const t=s.age;
    Volcano.cradle(roost,474,front);
    if(front || !s.reunited) return;
    const rising=s.scene==="family", flying=s.scene==="flight";
    const approach=rising?ease(t,0,126):1;
    const landing=flying?ease(t,57,91):0;
    const x=mix(s.pipX,roost+57,approach);
    const hop=flying?sin(PI*ease(t,73,106)):0;
    const y=mix(s.pipY,452,approach)-173*sin(PI*approach)-19*hop;
    const wingX=roost+161+18*sin(tickCount/26);
    const wingY=292+11*sin(tickCount/13)+70*sin(PI*ease(t,65,194))*Number(rising);
    const parentX=mix(wingX+660*(1-approach),cx(),landing);
    ctx.save();
    ctx.translate(parentX,0);
    if(!flying || t<66)ctx.scale(-1,1);
    Volcano.visitor(0,mix(wingY,feet()-52,landing),
      flying?-.17*sin(ease(t,86,183)*PI):.05,landing,1.34);
    ctx.restore();
    pip(s,x,y,approach<1?2:1,1.06,-1);
    if(rising && t>=124)heart(roost+17,334,t-124);
    if(flying) {
      const drop=ease(t,4,71);
      token(mix(cx()-8,roost+23,drop),mix(feet()-32,y-40,drop)-73*sin(drop*PI),16);
      if(t>71) heart(roost+111,377,t-71);
    } else if(!rising) lineArrow(roost-23,358+6*sin(t/9));
  }
  function opening(s) {
    const t=s.age;
    if(t<157) {
      const a=1-ease(t,125,157);
      ctx.save();ctx.globalAlpha=a;
      ctx.fillStyle="#81473563";ctx.fillRect(0,0,1080,675);
      glow(540,290,470,1);
      const w=481+32*ease(t,0,157);
      foot(s.art.family,540,524,w);
      token(444,326-18*ease(t,0,118),23);
      for(let i=0;i<52;i++) {
        const f=wrap(i*41+t*.6,460)/460;
        star(540+sin(i*772)*345,526-f*445,5+3*sin(i+t/17),sin(PI*f));
      }
      ctx.restore();
    }
    if(t>=139) {
      const p=ease(t,142,224),q=ease(t,220,268),recover=ease(t,284,352);
      const x=mix(-115,211,p)+44*q;
      const y=536-26*abs(sin(p*PI*3))-84*sin(q*PI);
      const r=t<221?0:t<272?1:t<334?2:3;
      const w=mix(r===2?117:145,76,recover);
      foot(s.art.foal[r],x,y,w,1,r===1?2*PI*q:.06*sin(t/8));
      token(173+p*273+q*123,332+63*sin(t/29),26);
    }
  }
  function friends(s) {
    if(s.scene==="lost") {opening(s);return;}
    if(s.scene==="capture") capture(s);
    if(!s.met) {
      const x=Math.min(2670,cx()+320);
      const y=clamp(feet()-142,262,399)+23*sin(tickCount/21);
      if(cx()<2070) token(x,y,23);
      if(visible(2670,106)) {
        pip(s,2670,536,1,1.19,-1);
        if(cx()>=2070) token(mix(x,2622,ease(cx(),2070,2330)),mix(y,452,ease(cx(),2070,2330)),23);
      }
    }
    if(s.freed && !s.reunited && s.scene!=="unlock")
      pip(s,s.pipX,s.pipY,s.pose,1,s.face);
    if(s.freed && !["unlock","flight"].includes(s.scene)) {
      // Pip returns the leaf to Momo. Tuck it down with her in hiding.
      token(cx()-player.facing*6,feet()-(player.hidden?28:72)+sin(tickCount/9)*3,12);
    }
    if(s.scene!=="snag") drawMomo({x:0,y:0});
    else {
      const p=ease(s.age,0,23);
      foot(s.art.foal[1],cx(),feet()-78*sin(p*PI),90,1,PI*2*p);
    }
  }
  function panel(str,y,scale=1) {
    ctx.save();
    ctx.font="bold "+(25*scale)+"px DejaVu Sans, sans-serif";
    const w=ctx.measureText(str).width+58;
    rect(540-w/2,y-30,w,60,28,"#301830ea","#ffde91",2.5);
    text(str,540,y+1,25*scale,cream,null);
    ctx.restore();
  }
  // Let one control stay up until it works. A small demonstration on
  // each key cap shows the difference between a tap and a hold.
  function keysFor(caps,label,hold=false,alternate=false,y=55) {
    ctx.save();
    ctx.font="bold 23px DejaVu Sans, sans-serif";
    const textWidth=ctx.measureText(label).width;
    const widths=caps.map(key=>key.length===1?49:104);
    const width=widths.reduce((a,b)=>a+b+9,0)+textWidth+60+(alternate?35:0);
    let x=540-width/2;
    rect(x,y-35,width,70,34,"#143535ee","#fff0bd",2.6);
    x+=20;
    caps.forEach((key,i)=>{
      const w=widths[i],f=wrap(tickCount/72+(alternate?i*.5:0),1);
      const pressed=f<(hold ? .83 : .25);
      const v=y+(pressed?2:-3);
      rect(x,y-19,w,44,10,"#bc6c20");
      rect(x,v-21,w,41,10,pressed?"#ffe678":"#fff8d6","#fffaba");
      text(key,x+w/2,v+2,w===49?32:21,ink,null);
      x+=w+9;
      if(!i && alternate) {text("or",x+13,y,21,cream,null);x+=35;}
    });
    text(label,x+textWidth/2+6,y+1,23,cream,null);
    ctx.restore();
  }
  function cues(s) {
    const x=cx(),t=s.age;
    switch(s.scene) {
      case "lost":
        if(t<144) panel("Every Leaf Day, I give Mom the first golden leaf.",588);
        else if(t<270) panel("This year, I chased one a little too far.",69);
        else panel("Mom? Where am I?",69);
        return;
      case "splash": return;
      case "snag": panel("Oops! Try again.",74);return;
      case "capture":
        if(t<68)panel("Oh! You found it!",84);
        if(t>=122 && t<241)panel("“Grabwell’s rule is simple. See it? Take it!”",601);
        if(t>=241)panel("“A zebra! Follow her. I want the whole herd!”",601);
        return;
      case "unlock":
        if(t>28)panel("“Pip? Pip!”",99);
        return;
      case "family":
        if(t>=79) panel("You found your mom!",92);
        return;
      case "flight":
        if(t>=4 && t<128) panel("Here, Pip. For your mom.",571);
        if(t>=134)panel("Hang on, Mom. I’m coming home.",569);
        return;
    }
    if(s.threat && !s.threat.passed) {
      if(player.hidden) {
        keysFor(["↓"],"Stay flat until it’s clear",true,false,s.clear===1?596:55);
      } else if(s.clear===0) keysFor(["↓"],"Stand still and hold to hide",true);
      else if(s.clear===1) keysFor(["↓"],"Hide together",true,false,596);
      else keysFor(["↑","↓"],"Jump over the net or hide",false,true);
      return;
    }
    if(tickCount<s.until) {panel(s.hint,61);return;}
    if(x<465 && !s.met)keysFor(["→"],"Run after the leaf",true);
    else if(x<744 && !s.met) keysFor(["↑","Space"],"Jump onto the log",false,true);
    else if(!s.met && x<1420)keysFor(["→","↑"],"Run and jump across");
    else if(!s.met && x<2020) keysFor(["→","↑"],"Try another jump");
    else if(s.met && !s.freed) {
      if(x<3090)panel("I have to get home and warn the village!",60);
      else if(x<3730)panel("But I can’t leave that little one here.",60);
      else keysFor(["↑"],"Land on the gold button");
    } else if(s.reunited) {
      if(abs(x-roost)>87) keysFor([x<roost?"→":"←"],"Step into the nest");
      else keysFor(["↓"],"Hold to make a pillow",true);
    } else if(s.freed && x>6700 && x<7250) panel("Ready, Pip?",64);
  }
  function draw() {
    const s=state(),t=s.age;
    ctx.save();
    ctx.lineCap=ctx.lineJoin="round";
    ctx.imageSmoothingQuality="low";
    sky(s);
    ctx.save();
    const close=s.scene==="capture"?ease(t,0,51)*(1-ease(t,67,96)):
      s.scene==="unlock"?ease(t,0,39)*(1-ease(t,92,138)):
      s.scene==="flight" ? .54*ease(t,0,26)*(1-ease(t,81,129)) :
      s.scene==="lost"?ease(t,142,233)*(1-ease(t,307,351)):0;
    const focus=s.scene==="lost"?254:498;
    ctx.translate(focus,446);ctx.scale(1+.56*close,1+.56*close);
    ctx.translate(-focus-s.camera,-446);
    river(s);
    works(s);
    ground(s);
    station(s);
    threat(s);
    nest(s,false);
    if(s.scene!=="lost" || t>138) {
      ctx.imageSmoothingQuality="high";
      friends(s);
    }
    nest(s,true);
    drawEffects({x:0,y:0});
    ctx.restore();
    front(s);
    if(s.scene==="lost" && t<=138) opening(s);
    if(s.scene==="lost" && t>119 && t<171) {
      ctx.fillStyle="rgba(255,251,211,"+sin((t-119)*PI/52)+")";
      ctx.fillRect(0,0,1080,675);
    }
    cues(s);
    ctx.restore();
  }
  return {map,solid,load,begin,scripted,tick,draw};
})();
