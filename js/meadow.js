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
  const roost=11480, latch=4177, cage=4390, water=583, hatchling=3100, post=2655;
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
    const files={beyond:"volcano/valley",family:"leaf/reunion",mum:"leaf/mother",
      thoughts:"meadow/first-impressions",crossing:"meadow/crossing"};
    for (const id of ["grove","banks","yard","pip","lost","collector"]) files[id]="meadow/"+id;
    const imgs=await Promise.all(Object.values(files).map(p=>loadImage("art/"+p+".webp")));
    const rookie=await Promise.all(Array.from({length:8},(_,i)=>loadImage("art/sprites/rookie_r."+(i+1)+".png")));
    const faces=await loadImage("art/meadow/expressions.svg");
    return {...Object.fromEntries(Object.keys(files).map((k,i)=>[k,imgs[i]])),rookie,faces};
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
      mum:cut(a.mum,[[89,0,482,612,216],[625,866,621,287,310]]),
      faces:cut(a.faces,Array.from({length:5},(_,i)=>[i*448,0,448,448,224])),
      truck:cut(a.crossing,[[0,0,1254,550,850]])[0],
      herd:cut(a.crossing,[[51,562,396,415,184],[475,562,360,415,171],[884,624,319,353,146],
        [19,1030,405,187,207],[445,1030,396,187,202],[863,1030,379,187,189]]),
      thoughts:cut(a.thoughts,[[55,55,525,544,267],[755,98,386,484,188],
        [116,705,402,489,160],[739,661,396,556,165]]),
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
      logWait:null,clearedLog:false,charmAt:null,wet:0,flowers:new Set(),pipX:0,pipY:0,pose:0,face:-1};
    jumpHeld=false;
  }
  function place(x,y) {
    player.x=x-player.w/2;player.y=y-player.h;
    player.speed=player.downwardForce=0;
  }
  function scene(name) {
    const s=state();
    s.start=cx();s.base=feet();s.scene=name;s.age=s.buffer=s.grace=0;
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
  // Each missed stream jump has its own nearby bank. Only reaching
  // water costs the jump, so she can still steer to a late landing.
  function move(s) {
    let dir=Number(keys.right)-Number(keys.left);
    // Don't carry a held charge straight through the rewind. A fresh
    // press (or a change of plan) takes effect immediately.
    if(s.threat?.coast) {
      if(dir===1 && s.threat.age<27) dir=0;
      else s.threat.coast=false;
    }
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
    if(landing===logs[0]) s.clearedLog=true;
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

  const lessons=[
    {start:2150,top:536,pace:3.4},
    {start:5890,top:525,pace:4.2},
    {start:8600,top:538,pace:3.6}
  ];
  function patrol(s) {
    const i=s.clear, l=lessons[i];
    s.threat={x:i?cx()+505:post,home:cx(),y:l.top,age:0,alarm:0,passed:false};
    if(i) sound(i===1?"hush":"pip");
  }
  function snag(s) {
    scene("snag");
    s.misses++;
    sound("trap");
  }
  // He minds the leaf until Momo acts. It's safe to think, even after
  // a miss. Retreating to the stream sends him back to his post.
  function firstRookie(s,e) {
    const x=cx();
    if(x<2020) e.searching=false;
    else if(player.hidden || x>e.home+32) e.searching=true;
    if(!e.searching) {
      e.x=Math.min(e.x+3,post);
      return;
    }
    e.x-=lessons[0].pace;
    const d=e.x-x;
    if(d<86 && !player.hidden) {
      snag(s);
    } else if(d< -75) {
      // Only a real pass earns the memory. No miss is required.
      s.clear=1;
      s.threat=null;
      scene("remember");
      player.facing=1;
      player.hidden=true;
    }
  }
  function guard(s) {
    const e=s.threat,i=s.clear,l=lessons[i];
    if(!e) return;
    e.age++;
    if(i===0) return firstRookie(s,e);
    if (e.passed) {
      e.x-=6;
      if(e.age>84 || cx()-e.x>470) {s.threat=null;s.clear++;}
      return;
    }
    const dx=e.x-cx(), reach=i===1?130:97, close=abs(dx)<reach;
    // At the last Rookie a well timed jump over his low sweep also works.
    const over=i===2 && feet()<e.y-81;
    if (close && !player.hidden && !over) {
      if(!e.alarm) sound("hush");
      e.alarm++;
      if(e.alarm>=(i===2?16:42)) {
        return snag(s);
      }
      e.x+=clamp(cx()-e.x,-5,5);
    } else {
      e.alarm=0;
      e.x-=dx>555?7:l.pace;
      if(dx< -reach-4) {
        e.passed=true;e.age=0;
        burst(cx(),feet()-39,15,"#84ffcc");
        sound("answer");
      }
    }
  }
  function check(s) {
    if(!s.clearedLog && s.ground && cx()>=447 && s.logWait===null) {
      player.facing=1;
      scene("wish");
      return;
    }
    if(!s.clearedLog && s.logWait!==null) s.logWait++;
    if(!s.clear && !s.threat && cx()>=lessons[0].start && s.ground) {
      player.facing=1;
      patrol(s);
      scene("imagine");
      playEffect("art/cloud/twinkle.mp3");
      return;
    }
    if(s.clear && !s.met && cx()>=hatchling-280 && s.ground) {
      s.met=true;
      player.facing=1;
      scene("capture");
      sound("pip");
      return;
    }
    if(!s.threat && s.clear>0 && s.clear<3 && cx()>=lessons[s.clear].start && s.ground)
      patrol(s);
    if(s.threat) {
      const e=s.threat, before=e.x;
      guard(s);
      Stride.advance(e,e.x-before);
    }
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
    for(const [i,x] of blooms.entries()) if(abs(cx()-x)<(i===0?49:34) && !s.flowers.has(i)) {
      s.flowers.add(i);
      if(i===0) s.charmAt=tickCount;
      burst(cx(),feet()-14,13);
      playEffect("art/cloud/bell"+i%7+".mp3");
    }
  }
  const blooms=[867,1510,2010,3257,3811,5355,6451,7280,7710,8120,9450,10370];
  function flight(s) {
    const t=s.age, u=ease(t,107,259);
    const x=s.start+1690*u;
    const y=474-228*ease(t,88,185)+15*sin(t/13)*u;
    return {x,y};
  }
  function story(s,previous) {
    const t=s.age;
    const at=n=>previous<n && t>=n;
    switch(s.scene) {
      case "lost":
        if(at(42)) sound("answer");
        if(at(135)) playEffect("art/cloud/bell3.mp3");
        if(at(227)) wind("rustle");
        if(at(346)) playEffect("art/cave/rumble.mp3");
        if(at(461)) wind("rotors");
        if(at(560)) sound("hush");
        if(at(801)) wind("rustle");
        if(at(1004)) sound("pip");
        if(at(1060)) playEffect("art/cloud/twinkle.mp3");
        if(at(1130)) wind("gale");
        if(t>=1250) scene("run");
        break;
      case "wish":
        if(at(40)) playEffect("art/cloud/twinkle.mp3");
        if(at(136)) playEffect("art/cloud/bell5.mp3");
        if(at(222)) sound("pip");
        if(at(263)) wind("rustle");
        if(t>=350) {s.logWait=0;scene("run");}
        break;
      case "imagine":
        if(at(98)) sound("pip");
        if(t>=175) scene("run");
        break;
      case "remember":
        if(at(21)) {
          player.hidden=false;
          burst(cx(),feet()-29,20,"#ffed87");
          sound("answer");
        }
        if(at(67)) playEffect("art/cloud/twinkle.mp3");
        if(t>=252) scene("run");
        break;
      case "capture":
        if(at(80)) sound("fog");
        if(at(191)) {sound("trap");burst(hatchling,524);}
        if(at(283)) sound("pip");
        if(at(379)) scene("run");
        break;
      case "snag": {
        const e=s.threat;
        if(at(19)) {
          wind("rustle");
          if(s.clear) burst(cx(),feet()-31);
          else {
            burst(cx()-43,e.y-5,6);
            burst(cx()+43,e.y-5,6);
          }
        }
        if(at(s.clear?57:45)) {
          place(e.home,e.y);
          player.facing=1;
          s.ground=true;
          s.camera=e.home-357;
          scene("run");
          patrol(s);
          s.threat.retry=true;
          s.threat.coast=!s.clear && keys.right;
        }
        break;
      }
      case "splash": {
        const p=ease(t,9,55);
        place(mix(s.start,s.back,p),mix(water,s.height,p)-135*sin(p*PI));
        if(t>=55) {
          scene("run");s.ground=true;
        }
        break;
      }
      case "unlock":
        place(s.start,mix(468,536,ease(t,0,18)));
        if(at(19)) {s.freed=true;sound("answer");burst(cage,451);}
        if(at(70)) sound("pip");
        if(at(138)) {s.pipX=s.start+92;s.pipY=536;scene("run");}
        break;
      case "family":
        if(at(68)) wind("caw");
        if(at(137)) {sound("answer");burst(roost,359);}
        if(at(208)) scene("run");
        break;
      case "flight": {
        const p=flight(s);
        player.hidden=true;
        place(p.x,p.y);
        if(at(71)) sound("pip");
        if(at(89)) {burst(cx(),feet());wind("gale");}
        if(at(186)) wind("wake");
        if(t>=265) finish("win");
        break;
      }
    }
  }

  function companion(s) {
    if(!s.freed || s.scene==="unlock" || s.reunited) return;
    const h=s.threat;
    const hide=h && !h.passed && h.x-cx()<339;
    // Pip makes the first move under the searchlight, then copies Momo when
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
    // The opening and first log have their own timing. Ease the older
    // film beats without slowing controls, patrols or water recovery.
    const previous=s.age;
    const live=s.scene==="run" || s.scene==="splash" || s.scene==="wish";
    const pauseForMum=s.scene==="lost" && ((previous>=705 && previous<915) ||
      (previous>=990 && previous<1131));
    s.age+=live || (s.scene==="lost" && !pauseForMum) ? 1:.75;
    if(scripted()) story(s,previous);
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
        if(!visible(x+span/2,span/2+140)) continue;
        const overlap=i?40:0;
        ctx.drawImage(ground[0],x-2-overlap,y-40,span+4+overlap,Math.max(249,722-y));
        ctx.save();
        if(s.scene==="lost") ctx.globalAlpha=ease(s.age,960,1050);
        if(i)foot(trees[2],x,y+14,146,i%2?-1:1);
        if(span>365)foot(trees[2],x+53,y+8,163,-1);
        ctx.restore();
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
      if(s.flowers.has(i) || !visible(x,38) || (s.scene==="lost" && s.age<1100)) continue;
      const top=Math.min(...terrain.filter(b=>x>b[0] && x<b[1]).map(b=>b[2]));
      const y=top-(i?28:48)+5*sin(tickCount/17+x);
      daisy(x,y,i?1:1.47);
    }
  }
  function daisy(x,y,k) {
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    glow(0,0,36);
    if(k>1) {
      oval(0,0,17,17,"#ffb1248c","#b35727",4);
      oval(0,0,17,17,null,"#fff4a3",2);
    }
    for(let i=0;i<5;i++) oval(cos(i*1.257)*8,sin(i*1.257)*8,6,6,"#fffcde","#d77721",1.3);
    oval(0,0,6,6,"#ffba24","#883625",1.2);
    star(9,-7,5+2*sin(tickCount/9));ctx.restore();
  }
  function front(s,camera=s.camera) {
    // Only the horizontal offset wraps. Keep the trailing overlap on
    // the left so the last blades of a strip scroll all the way offstage.
    const offset=wrap(camera*1.16,562);
    for(let i=-1;i<3;i++) {
      ctx.drawImage(s.art.ground[2],i*562-offset-15,621,604,105);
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
    const t=s.age,x=hatchling;
    const down=ease(t,121,191), up=ease(t,199,244), away=ease(t,234,367);
    const u=x+934*(1-ease(t,57,131))+1370*away;
    const v=206+8*sin(t/19)-116*away;
    const y=mix(-11,536,down)-190*up-87*away;
    if(t<191) pip(s,x,536,t<103?1:t<169?5:4,1.21,-1);
    // The leaf that blew away has snagged by Pip's beak.
    if(t<188) token(x-32,481-12*sin(t/20),16);
    if(t>=119) {
      wire(u,v-10,u,y-195,ink,6);
      cargo(s,u,y,186,t>=191);
    }
    // Once Pip is aboard, the ship turns its lamp on Momo. The same
    // faces we saw in the meadow appear in the collector's sights.
    if(t>198 && t<323) {
      const a=ease(t,198,222)*(1-ease(t,265,323));
      const target=mix(x,cx(),ease(t,198,234));
      ctx.save();ctx.globalAlpha=a;
      ctx.fillStyle="#ff603346";
      ctx.beginPath();ctx.moveTo(u-106,v-29);
      ctx.lineTo(target-61,536);ctx.lineTo(target+61,536);ctx.fill();
      oval(target,536,61,7,"#ff945779",cream);
      ctx.restore();
      if(t>227 && t<265) PictureCue.rays(cx()-26,456,-2.1,ease(t,227,236));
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
    PictureCue.heart(x,y-t*.61,19+3*sin(t/4),1-ease(t,39,74));
  }

  function threat(s) {
    const e=s.threat;
    if(!s.clear && !e && visible(post,90)) foot(s.art.rookie[0],post+10,538,157,-1);
    if(s.scene==="remember" && s.age<43) {
      const run=s.age*4;
      ctx.save();ctx.globalAlpha=1-ease(s.age,21,43);
      Stride.draw("rookie",s.art.rookie[1],cx()-67-run,536,157,127,-1,run,false);
      ctx.restore();
    }
    if(!e || (!s.clear && s.scene==="snag")) return;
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
      oval(x,y,44,6,"#3f163962");
      if (snag || alarm || !e.stepSpeed) {
        foot(s.art.rookie[snag?3:alarm?2:0],x+10,y+2,157,-1);
      } else {
        const running=passed || s.clear===2;
        const dir=!s.clear && !e.searching ? 1:-1;
        Stride.draw(running?"dash":"rookie",s.art.rookie[running?4:1],x+10,y,157,127,dir,e.travel,running);
      }
      if(s.clear===2 && !passed && !alarm) {
        glow(x-47,y-27,42,.45,"255,80,31");
      }
    }
    if(s.clear && !passed && (alarm || player.hidden)) {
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
  function expression(s,pose,x,y,size=92,dir=1) {
    const dy=size*(MOMO.ground/MOMO.frame-.5);
    sprite(s.art.faces[pose],x,y-dy,size,size,0,dir);
  }
  function puzzled(s,x,y,t,dir=1) {
    if(t<10 || t>77) PictureCue.actor("stand",3,x,y,92,dir);
    else expression(s,t<20 || t>67?0:1,x,y,92,dir);
  }

  // The truck runs along a higher bank. The Rookie on foot follows its
  // lamp through the clearing, at the same height as the later patrol.
  function convoy(s,t) {
    const x=1610-5.2*(t-350), y=427+1.3*sin(t/2);
    const truck=s.art.truck;
    ctx.save();
    ctx.globalAlpha=ease(t,333,417)*(1-ease(t,702,808));
    ctx.drawImage(s.art.ground[0],-180,384,1470,220);
    if(x>-420 && x<1550) {
      for(let i=0;i<16;i++) {
        const f=wrap(i/16+t/90,1);
        oval(x+198+f*205+43*(i%2),y-236-f*129,11+42*f,8+34*f,
          "rgba(89,54,64,"+.62*(1-f)+")");
      }
      ctx.save();ctx.translate(x,y);ctx.scale(.48,.48);ctx.translate(-627,-550);
      ctx.drawImage(truck,0,0,1254,550);
      for(const wheel of [448,1061]) {
        ctx.save();ctx.translate(wheel,428);
        ctx.beginPath();ctx.arc(0,0,109,0,PI*2);ctx.clip();
        ctx.rotate(x/53);
        ctx.drawImage(truck,-wheel,-428,1254,550);
        ctx.restore();
      }
      ctx.restore();
      const lamp=x-151, sweep=x-526+51*sin(t/24);
      ctx.save();ctx.globalCompositeOperation="lighter";
      const g=ctx.createLinearGradient(lamp,y-191,sweep,476);
      g.addColorStop(0,"#fff09caa");g.addColorStop(1,"#ffbd343b");
      ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(lamp,y-209);ctx.lineTo(sweep-155,476);
      ctx.lineTo(sweep+94,476);ctx.lineTo(lamp,y-171);ctx.fill();
      glow(lamp,y-191,81,.9);glow(sweep,479,141,.66);
      ctx.restore();
    }
    const guard=x+381;
    if(guard<1230 && guard>-120) {
      oval(guard,504,46,6,"#62274755");
      Stride.draw("rookie",s.art.rookie[1],guard,504,171,139,-1,1500-guard);
    }
    ctx.restore();
  }

  // A ripple of ears, then four pillows. Each takes a different moment
  // to look up and leave. Mum stays behind to look into the trees.
  function herd(s,t) {
    if(t>951) return;
    const cast=[
      [0,454,536,119,480,746],[1,592,536,109,492,725],
      [2,702,536,79,503,717],[3,289,536,146,468,771]
    ];
    for(const [i,start,y,w,drop,rise] of cast) {
      const mum=i===3;
      const duck=ease(t,drop,drop+19)*(1-ease(t,rise,rise+22));
      const flee=ease(t,rise+(mum?56:20),rise+(mum?178:144));
      if(flee===1) continue;
      const x=start+flee*(1240-start);
      const moving=flee>0, stride=sin((x-start)/19);
      const base=y;
      const dir=mum ? (t<429 || (t>rise && !moving)?1:-1) : t<420 && i!==0?-1:1;
      const pic=mum?s.art.mum[0]:s.art.herd[i];
      const flat=mum?s.art.mum[1]:s.art.herd[i+3];
      const wide=w*(mum?1.37:1.19);
      oval(x,base,wide*.44,7,"#39162c62");
      if(duck>.74) {
        foot(flat,x,base,wide,dir,.011*sin(t/13+i));
      } else {
        const hop=moving?12*abs(stride):0;
        ctx.save();ctx.translate(x,base-hop);ctx.scale(dir,1-.56*duck);
        const h=w*pic.height/pic.width;
        if(moving) {
          // Hooves swing in opposition below the barrel.
          const hip=-h*.22;
          for(const side of [-1,1]) {
            ctx.save();ctx.translate(0,hip);ctx.transform(1,0,side*stride*.46,1,0,0);
            ctx.beginPath();ctx.rect(side<0?-w:0,0,w,h);ctx.clip();
            foot(pic,0,-hip,w);ctx.restore();
          }
          ctx.beginPath();ctx.rect(-w,-2*h,2*w,2*h+hip+1);ctx.clip();
        }
        foot(pic,0,0,w,1,moving?.028*stride:.018*sin(t/18+i));
        ctx.restore();
      }
      if(t>417 && t<470 && i===0) PictureCue.rays(x+33,base-127,-.85,sin(PI*(t-417)/53));
    }
  }
  function opening(s) {
    const t=s.age;
    const chase=ease(t,149,331), back=ease(t,823,1006);
    const home=ease(t,1085,1240);
    const truck=ease(t,360,454)*(1-ease(t,709,808));
    const pan=335-686*ease(t,138,290)+843*ease(t,298,454)
      -113*ease(t,663,783)-430*ease(t,821,900)+345*ease(t,900,1011)+246*home;
    const zoom=1.84-.65*ease(t,86,194)+.22*ease(t,551,673)
      -.28*ease(t,728,858)+.57*ease(t,911,1005)-.70*home;
    const pivot=482-36*home;
    ctx.save();
    ctx.translate(540+(540-pan)*.14,pivot);ctx.scale(1+.4*(1-home),1+.4*(1-home));
    ctx.translate(-540,-pivot);sky(s);ctx.restore();
    ctx.fillStyle="rgba(69,36,74,"+.29*truck+")";ctx.fillRect(0,0,1080,675);
    ctx.save();
    ctx.translate(540,pivot+truck*(sin(t*.62)+sin(t*.39)));
    ctx.scale(zoom,zoom);ctx.translate(-pan,-pivot);
    if(t<1000) {
      for(let i=0;i<6;i++) foot(s.art.trees[i%2],-1070+i*194,541,510+80*cos(i),i%2?1:-1);
      for(let i=0;i<5;i++) foot(s.art.trees[3],-976+i*200,556,302);
    }
    if(t>333 && t<808) convoy(s,t);
    ctx.drawImage(s.art.ground[0],-1190,496,1200,249);
    herd(s,t);
    ground(s);
    if(t>28 && t<112) heart(263,348,t-28);
    // The butterfly leads her behind the foreground tree and out of
    // sight. Return to precisely the same patch of grass, now empty.
    if(t<334 || t>822) {
      const x=195-947*chase+947*back+60*ease(t,1082,1126);
      const f=t<334?chase:back;
      const hop=62*sin(PI*ease(f,.27,.57));
      const face=t<125 || t>822?1:-1;
      oval(x,536,35,5,"#39162c55");
      if(f>0 && f<1) {
        const action=hop>1?(f<.42?"up":"down"):"run";
        PictureCue.actor(action,Math.floor(t/5)%(action==="run"?6:4),x,536-hop,92,face);
      } else if(t>1006 && t<1027) {
        expression(s,3,x,536);
        PictureCue.rays(x+48,475,-.51,sin(PI*ease(t,1006,1027)));
      } else if(t>=1027 && t<1083) puzzled(s,x,536,t-1016,t>1055?1:-1);
      else if(t>=1083 && t<1126) PictureCue.actor("run",Math.floor(t/7)%6,x,536,92);
      else if(t>=1126 && t<1190) expression(s,t<1155?2:3,x,536);
      else PictureCue.actor("stand",Math.floor(t/19)%3,x,536,92,face);
      if(t>70 && t<323) {
        const b=ease(t,130,316);
        butterfly(182-968*b-164*(1-ease(t,70,124)),426+28*sin(t/14)-35*b,1.06);
      }
      if(t>1027 && t<1094) {
        ctx.save();ctx.globalAlpha=sin(PI*(t-1027)/67);
        text("?",x+7,435,39);ctx.restore();
      }
    }
    if(t<982) {
      foot(s.art.trees[0],-787,600,688);
      for(let i=0;i<4;i++) foot(s.art.trees[2],-793+i*196,649,174);
    }
    if(t>805) {
      const drop=ease(t,826,888), lift=ease(t,1056,1117), gust=ease(t,1138,1235);
      const x=263+85*drop+21*sin(t/21)*drop+863*gust;
      const y=448+78*drop-129*lift-95*sin(PI*gust)+9*sin(t/12);
      ctx.save();ctx.globalAlpha=ease(t,805,834);
      token(x,y,13+10*lift);ctx.restore();
      if(gust>0 && gust<1) for(let i=0;i<12;i++) {
        const progress=wrap(gust+i*.19,1);
        leaf(progress*1350-170,314+(i*97)%235+24*sin(i+t/14),5+i%5,i+t/18);
      }
    }
    ctx.restore();front(s,pan-540);
  }
  function butterfly(x,y,size) {
    ctx.save();
    ctx.translate(x,y);
    glow(0,0,33*size,.7,"87,255,246");
    ctx.rotate(.15*sin(tickCount/7));
    ctx.scale(size,size);
    for(const d of [-1,1]) {
      ctx.save();ctx.scale(d*(.66+.32*sin(tickCount*.55)),1);ctx.rotate(.59);
      oval(7,-5,8,13,"#38dafa",ink,2.3);
      oval(11,-9,3,5,"#d5fff9");
      oval(9,6,7,6,"#237cc7",ink,2.2);
      oval(10,6,3,3,"#97ffee");
      ctx.restore();
    }
    oval(0,0,2.3,7,ink);
    ctx.restore();
  }
  // The normal missed-swipe pose has his own hat in the net. Replace
  // that end of the handle with a hoop that closes over the actual foal.
  function caught(s) {
    const t=s.age,dx=s.threat.x-cx(),y=s.threat.y;
    const drop=ease(t,7,16);
    ctx.save();ctx.translate(cx(),y);ctx.scale(dx<0?-1:1,1);
    const man=mix(abs(dx)+10,87,ease(t,0,10));
    if(t<9) foot(s.art.rookie[2],man,1,157,-1);
    else {
      ctx.save();ctx.beginPath();ctx.rect(51,-156,132,160);ctx.clip();
      foot(s.art.rookie[3],man,1,157,-1);
      ctx.restore();
    }
    const base=mix(feet()-y,0,drop);
    foot(s.art.foal[2],0,base,62,1,.07*sin(t/3));
    if(t>=9) {
      const rim=mix(base-99,0,drop)-5*sin(PI*ease(t,16,26));
      wire(92,-31,36,rim-6,ink,9);
      wire(92,-31,36,rim-6,"#f4aa46",4);
      ctx.save();ctx.translate(0,rim);
      ctx.beginPath();ctx.moveTo(-42,-5);
      ctx.bezierCurveTo(-43,-102,43,-102,42,-5);
      ctx.quadraticCurveTo(0,8,-42,-5);
      ctx.fillStyle="#ffe6a42b";ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke();
      ctx.save();ctx.clip();
      for(const d of [-1,1]) for(let i=-6;i<4;i++) {
        const x=i*19*d;
        wire(x,-80,x+72*d,5,"#4c202ab0",2.7);
        wire(x,-80,x+72*d,5,"#ffeead",1);
      }
      ctx.restore();
      oval(0,-4,42,7,null,ink,9);oval(0,-4,42,7,null,"#ffb447",4);
      ctx.restore();
    }
    if(t<25) PictureCue.rays(-29,base-73,-2.33,sin(PI*t/25));
    ctx.restore();
  }
  function reaction(s) {
    const t=s.age,x=cx(),y=feet(),poses=s.art.thoughts;
    if(s.scene==="imagine" && t>6 && t<161) {
      const hop=sin(PI*ease(t,6,32));
      foot(poses[1],x,y-15*hop,60+2*sin(t/7),1,-.1*hop);
      if(t<38) PictureCue.rays(x+21,y-80,-1.05,sin(PI*ease(t,7,38))*.78);
    } else if(s.scene==="remember" && t>=21 && t<236) {
      const jump=sin(PI*ease(t,21,56));
      const pose=t<68?3:t<173?2:1;
      if(pose===2) puzzled(s,x,y,t-68);
      else foot(poses[pose],x,y-46*jump,60+2*sin(t/8),1,-.13*jump);
      if(pose===3) PictureCue.rays(x-31,y-75-46*jump,-2.32,sin(PI*ease(t,21,68)));
      if(t>185) heart(x-35,y-72,t-185);
    } else if(s.scene==="snag") {
      caught(s);
    } else if(s.threat?.retry && s.threat.age<109 && s.ground && !player.hidden) {
      const a=s.threat.age;
      if(!player.speed && a<86) puzzled(s,x,y,a,player.facing);
      else drawMomo({x:0,y:0});
      ctx.save();ctx.globalAlpha=1-ease(a,73,109);
      text("?",x+16,y-99-8*sin(a/9),33+10*sin(PI*ease(a,0,17)));
      ctx.restore();
    } else drawMomo({x:0,y:0});
  }
  function askButterfly(s) {
    const x=cx(),t=s.age;
    const away=ease(t,253,320);
    const wing=tickCount/15;
    const u=591-714*away+17*sin(wing),v=405-254*away+11*cos(wing);
    if(away<1) {
      ctx.save();ctx.globalAlpha=1-ease(t,30,56)+ease(t,173,196);
      butterfly(u,v,1.21);ctx.restore();
    }
    const call=t>=209 && t<249;
    if(t>277) {
      puzzled(s,x,536,t-277,-1);
      ctx.save();ctx.globalAlpha=ease(t,278,295)*(1-ease(t,321,350));
      text("?",x-14,437,36);ctx.restore();
    } else if(call) {
      const f=wrap(t-209,20)/20;
      expression(s,f<.23?2:f<.69?4:3,x,536-4*sin(PI*f));
      PictureCue.rays(x+52,474,-.55,.94*sin(PI*f));
    } else expression(s,t>256?0:t>37 && t<183?3:2,x,536);
  }
  function friends(s) {
    if(s.scene==="capture") capture(s);
    if(s.scene==="run" && !s.clearedLog && s.logWait===null) {
      butterfly(591+17*sin(tickCount/15),405+11*cos(tickCount/15),1.21);
    }
    if(!s.met && visible(hatchling,84)) {
      pip(s,hatchling,536,1,1.2,-1);
      token(hatchling-32,481-9*sin(tickCount/20),16);
    }
    if(s.freed && !s.reunited && s.scene!=="unlock")
      pip(s,s.pipX,s.pipY,s.pose,1,s.face);
    if(s.charmAt!==null && tickCount-s.charmAt<87) {
      const a=tickCount-s.charmAt;
      ctx.save();ctx.globalAlpha=1-ease(a,58,87);
      daisy(mix(blooms[0],cx(),ease(a,0,17)),feet()-60-42*ease(a,0,32),1.21);
      ctx.restore();
    }
    if(s.scene==="wish") askButterfly(s);
    else if(s.scene==="imagine" || s.scene==="remember" || s.threat && !s.clear) reaction(s);
    else if(s.scene!=="snag") drawMomo({x:0,y:0});
    else {
      const p=ease(s.age,0,23);
      foot(s.art.foal[1],cx(),feet()-78*sin(p*PI),90,1,PI*2*p);
    }
  }
  // Her wishes and memories share a frame but use different colors.
  const cloud=new Path2D("M-301 47 C-383 9 -346 -94 -271 -94 "+
    "C-258 -152 -192 -174 -131 -148 C-80 -207 23 -201 63 -159 "+
    "C133 -191 212 -163 227 -115 C312 -126 354 -62 321 -10 "+
    "C375 52 321 118 265 113 C246 165 182 183 117 157 "+
    "C66 203 -33 203 -79 163 C-148 198 -214 170 -234 133 "+
    "C-299 136 -333 96 -301 47Z");
  function flowerWish(s,t) {
    const up=ease(t,53,98), bring=ease(t,106,154);
    const x=mix(142,-38,bring),y=mix(-27,18,bring)-52*sin(PI*bring);
    ctx.drawImage(s.art.ground[1],18,-9,262,145);
    oval(-155,115,62,7,"#732c3f59");
    expression(s,bring>.79?4:3,-155,115-13*sin(PI*ease(t,143,166)),184);
    daisy(x,y,1.76);
    butterfly(mix(-72,x,up),mix(5,y-40,up)-54*sin(PI*up)+4*sin(t/8),1.68);
    if(t>145) PictureCue.heart(-159,-76,27*ease(t,145,158));
  }
  function greeting(s,t) {
    const trot=ease(t,41,98), gift=ease(t,38,79);
    const x=mix(-238,-75,trot), y=114;
    oval(86,y,110,11,"#66203f48");
    oval(x,y,61,8,"#66203f48");
    foot(s.art.thoughts[0],95,y,222,1,.025*sin(t/13));
    if(t<94) PictureCue.actor("run",Math.floor(t/4)%6,x,y,157);
    else foot(s.art.thoughts[1],x,y-13*sin(PI*ease(t,94,117)),109,1,.042*sin(t/7));
    token(mix(-99,4,gift)+9*sin(t/10),mix(-152,-25,gift)+6*sin(t/6),32);
    if(t>97) PictureCue.heart(-46,-84-32*ease(t,97,140),29*ease(t,97,111));
  }
  function lesson(s,t) {
    const y=117,duck=ease(t,103,114)*(1-ease(t,169,182));
    const walk=ease(t,86,183);
    const roll=ease(t,94,134), sit=ease(t,164,185);
    const x=-135-12*sin(PI*roll)+38*sit;
    // Behind the ridge the net sweeps past. In front, the foal is too
    // busy chasing wings to notice who is keeping her safe.
    if(walk>0 && walk<1) {
      Stride.draw("rookie",s.art.rookie[1],411-820*walk,53,220,178,-1,820*walk,false);
    }
    foot(s.art.trees[2],208,144,199);
    foot(s.art.trees[2],-217,159,185,-1);
    oval(49,y,118,13,"#66203f48");
    oval(x,y,63,8,"#66203f48");
    if(duck>.68) {
      foot(s.art.mum[1],49,y,295,1,-.02*sin(t/7));
    } else {
      ctx.save();ctx.translate(56,y);ctx.scale(1+.18*duck,1-.55*duck);
      foot(s.art.mum[0],0,0,185,1,.03*sin(t/9));
      ctx.restore();
    }
    if(t<104) foot(s.art.foal[0],x,y-28*abs(sin((t-64)/12)),117,-1,-.16);
    else if(t<177) foot(s.art.foal[1],x,y-26*sin(roll*PI),116,-1,2*PI*roll);
    else foot(s.art.thoughts[1],x,y,90,1,.04*sin(t/7));
    butterfly(-195+45*sit+22*sin(t/10),-21+24*sin(t/8)-35*sit,1.13);
    if(t>183) PictureCue.heart(-68,-48-25*ease(t,183,219),25*ease(t,183,196));
  }
  function thought(s,memory) {
    const wish=s.scene==="wish";
    const t=s.age,from=wish?35:memory?65:26,end=wish?175:memory?225:146;
    const open=ease(t,from,from+21),close=ease(t,end,end+18);
    const a=open-close, tint=memory?"#ffbf47":"#ff9ead";
    ctx.save();
    ctx.globalAlpha=.28*(ease(t,from-19,from+6)-close);
    ctx.fillStyle="#34163c";ctx.fillRect(0,0,1080,675);
    for(let i=0;i<3;i++) {
      const f=ease(t,from-13+i*5,from+i*5)*(1-close);
      if(!f) continue;
      ctx.globalAlpha=f;
      const x=(wish?357:294)+31*i, y=450-33*i+4*sin(t/9+i), r=8+6*i;
      oval(x,y,r,r,"#fffaca",tint,4);
      oval(x-2,y-2,r-2,r-2,"#fff1dc",cream,3);
    }
    if(!a) {ctx.restore();return;}
    ctx.globalAlpha=a;
    const k=(.63+.37*a+.035*sin(open*PI))*(wish ? .92:1);
    ctx.translate((wish?521:592)-135*(1-a),223+4*sin(t/14)+83*(1-a));ctx.scale(k,k);
    ctx.save();
    ctx.shadowColor="#46153e9e";ctx.shadowBlur=26;ctx.shadowOffsetY=9;
    ctx.strokeStyle=tint;ctx.lineWidth=21;ctx.stroke(cloud);
    ctx.restore();
    ctx.strokeStyle=cream;ctx.lineWidth=14;ctx.stroke(cloud);
    ctx.save();ctx.clip(cloud);
    const g=ctx.createLinearGradient(0,-184,0,170);
    g.addColorStop(0,memory?"#674086":"#f383ac");
    g.addColorStop(.68,memory?"#ffb55a":"#ffe49d");
    g.addColorStop(1,"#ffc34b");
    ctx.fillStyle=g;ctx.fillRect(-350,-212,700,424);
    ctx.save();ctx.globalAlpha*=.44;
    ctx.drawImage(artImage,-395+t*.27,-195,1050,408);
    for(const d of [-1,1]) foot(s.art.trees[memory?0:1],320*d,144,294,d);
    ctx.restore();
    glow(-28,16,277,.63);
    ctx.drawImage(s.art.ground[0],-356,80,712,174);
    for(let i=0;i<36;i++) {
      const x=sin(i*42)*320, y=wrap(i*61-t*.51,345)-181;
      star(x,y,3+i%8,.56+.39*sin(t/11+i));
    }
    if(wish) flowerWish(s,t);
    else if(memory) lesson(s,t);
    else greeting(s,t);
    for(const d of [-1,1]) foot(s.art.trees[2],287*d,180,164,d);
    ctx.restore();
    ctx.lineWidth=4;ctx.strokeStyle="#fff7b3";ctx.stroke(cloud);
    for(const [x,y] of [[-230,-142],[-327,39],[278,-103],[221,158]]) {
      star(x,y,15+9*sin(t/11+x));
    }
    ctx.restore();
  }
  function cues(s) {
    const x=cx(), t=s.age, px=x-s.camera;
    if(["wish","imagine","remember"].includes(s.scene)) thought(s,s.scene==="remember");
    if(!s.clear && ((s.scene==="snag" && t>31) ||
        (s.scene==="run" && s.threat?.retry && s.threat.age<14))) {
      // A flurry of leaves covers the cut back to the point of choice.
      const f=s.scene==="run"?s.threat.age+14:t-31;
      ctx.globalAlpha=sin(PI*f/28);
      ctx.fillStyle="#fff4c4";ctx.fillRect(0,0,1080,675);
      for(let i=0;i<35;i++) leaf(wrap(i*163-f*61,1300)-100,i*89%695,16+i%6*7,i-f/7);
      ctx.globalAlpha=1;
    }
    if(s.scene==="capture" && t>262) {
      const a=ease(t,262,279)*(1-ease(t,339,368));
      const u=px+116, v=276;
      PictureCue.memory(s.art.family,u,v,87,-1,a);
      ctx.save();ctx.globalAlpha=a*ease(t,278,296);
      const r=111-25*ease(t,278,314);
      oval(u,v,r,r,null,"#ce3443",3);
      for(let i=0;i<4;i++) {
        const h=i*PI/2;
        wire(u+(r-13)*cos(h),v+(r-13)*sin(h),u+(r+13)*cos(h),v+(r+13)*sin(h),"#ce3443",5);
      }
      ctx.restore();
    }
    if(s.scene==="flight" && t>117 && t<218) {
      const a=ease(t,117,139)*(1-ease(t,185,218));
      PictureCue.memory(s.art.family,px+138,137,73,-1,a);
    }
    if(s.scene!=="run") return;

    // Offer one demonstration only if she has had time to try unassisted.
    if(!s.clearedLog && s.logWait>=420 && s.ground && x>333) {
      PictureCue.show("leap",{y:59,scale:1.06});
    }
  }
  function draw() {
    const s=state(),t=s.age;
    ctx.save();
    ctx.lineCap=ctx.lineJoin="round";
    if(s.scene==="lost") {opening(s);ctx.restore();return;}
    ctx.imageSmoothingQuality="low";
    sky(s);
    ctx.save();
    const close=s.scene==="imagine"?ease(t,0,33)*(1-ease(t,147,175)):
      s.scene==="remember"?1.49*ease(t,0,44)*(1-ease(t,222,252)):
      s.scene==="snag" && !s.clear ? 1.16*ease(t,0,14):
      s.scene==="run" && !s.clear && s.threat?.retry ? .51*(1-ease(s.threat.age,14,54)):
      s.scene==="capture"?ease(t,0,51)*(1-ease(t,67,96)):
      s.scene==="unlock"?ease(t,0,39)*(1-ease(t,92,138)):
      s.scene==="flight" ? .54*ease(t,0,26)*(1-ease(t,81,129)) :
      s.scene==="wish" ? .66*ease(t,0,52)*(1-ease(t,296,350)):0;
    const focus=s.scene==="imagine"?640:498;
    ctx.translate(focus,446);ctx.scale(1+.56*close,1+.56*close);
    ctx.translate(-focus-s.camera,-446);
    river(s);
    works(s);
    ground(s);
    station(s);
    threat(s);
    nest(s,false);
    ctx.imageSmoothingQuality="high";
    friends(s);
    nest(s,true);
    drawEffects({x:0,y:0});
    ctx.restore();
    front(s);
    cues(s);
    ctx.restore();
  }
  return {map,solid,load,begin,scripted,tick,draw};
})();
