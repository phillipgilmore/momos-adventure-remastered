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
  const stance=()=>player.w/2-7;
  const bottom=b=>b[4]??675;
  function present(b) {
    return !state().freed || (b!==trap && b!==plate);
  }
  const solid=(x,y)=>terrain.some(b=>x>=b[0] && x<b[1] && y>=b[2] && y<bottom(b) && present(b));

  // Keep the same faces, the pink wish and the cut crystal across
  // revelations. A visit to Volcano only loads the shared illustrations.
  async function loadRevelation() {
    const [mum,crossing,banks,grove,lost,faces]=await Promise.all([
      "leaf/mother.webp","meadow/crossing.webp","meadow/banks.webp","meadow/grove.webp",
      "meadow/lost.webp","meadow/expressions.svg?3"
    ].map(path=>loadImage("art/"+path)));
    return {mum,crossing,banks,grove,lost,faces};
  }
  async function load() {
    const files={beyond:"volcano/valley",family:"leaf/reunion",thoughts:"meadow/first-impressions"};
    for (const id of ["yard","tyla","collector","kin","escape"]) files[id]="meadow/"+id;
    const [pictures,rookie,sharedArt]=await Promise.all([
      Promise.all(Object.values(files).map(p=>loadImage("art/"+p+".webp"))),
      Promise.all(Array.from({length:8},(_,i)=>loadImage("art/sprites/rookie_r."+(i+1)+".png"))),
      loadRevelation()
    ]);
    return {...Object.fromEntries(Object.keys(files).map((k,i)=>[k,pictures[i]])),rookie,...sharedArt};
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
  function familyArt(mum,lost) {
    return {
      mum:cut(mum,[[89,0,482,612,216],[625,866,621,287,310]]),
      foal:cut(lost,[[21,48,585,460,346],[648,126,598,392,350],[95,691,479,515,305],[673,645,545,579,322]]),
    };
  }
  function revelationArt(a) {
    return {
      ...familyArt(a.mum,a.lost),
      herd:cut(a.crossing,[[51,562,396,415,184],[475,562,360,415,171],[884,624,319,353,146],
        [19,1030,405,187,207],[445,1030,396,187,202],[863,1030,379,187,189]]),
      faces:cut(a.faces,Array.from({length:24},(_,i)=>[i*448,0,448,448,224])),
      ground:cut(a.banks,[[5,162,1245,293],[10,522,1234,294,570],[0,901,1254,228,810]]),
      trees:cut(a.grove,[[0,4,630,600],[638,22,616,572],[5,744,607,467,300],[615,624,636,616]]),
    };
  }
  function begin(a) {
    const art={
      ...revelationArt(a),
      valley:a.beyond,rookie:a.rookie,
      family:cut(a.family,[[640,26,614,525]])[0],
      leap:cut(a.kin,[[124,27,406,580,171],[663,55,577,494,230],[58,702,515,496,198]]),
      please:cut(a.kin,[[764,818,324,340,153]])[0],
      // The scarf, flower, sunhat and Mom each have a reaction,
      // a full extension and a gathered gallop.
      escape:cut(a.escape,[
        [25,20,317,333,176],[343,59,389,251,228],[738,38,348,292,203],
        [24,377,318,336,173],[343,413,389,257,216],[738,398,348,293,194],
        [28,752,293,314,143],[365,779,355,247,177],[763,775,316,260,159],
        [11,1149,331,285,268],[345,1106,395,298,301],[741,1106,345,308,270]
      ]),
      concerned:cut(a.mum,[[72,630,485,613,219],[698,42,512,575,240]]),
      truck:cut(a.crossing,[[0,0,1254,550,850]])[0],
      thoughts:cut(a.thoughts,[[55,55,525,544,267],[755,98,386,484,188],
        [116,705,402,489,160],[739,661,396,556,165]]),
      ship:cut(a.collector,[[16,12,1504,973,704]])[0],
      field:cut(a.yard,[[39,7,554,608,336],[672,3,547,591,198],[37,656,558,562,220],[620,610,637,603,424]]),
      tyla:cut(a.tyla,[[87,147,324,308,167],[549,117,396,344,201],
        [30,578,451,355,240],[535,646,444,325,238],[31,1219,439,200,203],[536,1176,456,238,204]])
    };
    shared.meadow={art,scene:"lost",age:0,camera:0,ground:true,grace:0,buffer:0,
      met:false,freed:false,hasLeaf:false,reunited:false,clear:0,threat:null,tucked:0,misses:0,
      logWait:null,clearedLog:false,charmAt:null,wet:0,flowers:new Set(),tylaX:0,tylaY:0,pose:0,face:-1};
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
    const half=stance(), old=cx(), y=feet();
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
    } else if(landing===logs[0] && !s.clearedLog) {
      s.clearedLog=true;
      player.facing=1;
      scene("jumpMemory");
      collect(s,0);
      burst(cx(),next-9,17);
      sound("answer");
    } else if(landing===plate) {
      player.facing=1;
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
  const bootClearance=40;
  function patrol(s) {
    const i=s.clear, l=lessons[i];
    s.threat={x:i?cx()+505:post,home:cx(),y:l.top,age:0,alarm:0,passed:false};
    if(i===2) {
      const bank=banks.find(([left,right])=>l.start>=left && l.start<right);
      s.threat.shore=bank[0]+bootClearance;
      s.threat.y=bank[2];
      s.threat.x=Math.min(s.threat.x,crates.find(b=>b[0]>l.start)[0]-46);
    }
    if(i) sound(i===1?"hush":"tyla");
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
    // Both the search and the run-out need the same support under his
    // boots. Only the airship is free to keep going over open water.
    const limit=e.shore??-Infinity;
    if (e.passed) {
      e.x=Math.max(limit,e.x-6);
      if(e.age>84 || cx()-e.x>470) {s.threat=null;s.clear++;}
      return;
    }
    const dx=e.x-cx(), reach=i===1?130:97, close=abs(dx)<reach;
    // At the last Rookie a well timed jump over his low sweep also works.
    const over=i===2 && feet()<e.y-81;
    const onBank=cx()>=limit-bootClearance;
    if (close && !player.hidden && !over && onBank) {
      if(!e.alarm) sound("hush");
      e.alarm++;
      if(e.alarm>=(i===2?16:42)) {
        return snag(s);
      }
      e.x=Math.max(limit,e.x+clamp(cx()-e.x,-5,5));
    } else {
      e.alarm=0;
      e.x=Math.max(limit,e.x-(dx>555?7:l.pace));
      if(dx< -reach-4 || (e.x===limit && onBank && player.hidden)) {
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
      sound("tyla");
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
      s.reunited=true;scene("family");sound("tyla");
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
    if(!s.ground || s.threat || s.scene!=="run") return;
    for(let i=0;i<blooms.length;i++) collect(s,i);
  }
  const blooms=[867,1510,2010,3257,3811,5355,6451,7280,7710,8120,9450,10370];
  // Touching a flower earns its bell once, even on a landing that
  // starts a memory. Keep the close-up clear of the floating charm.
  function collect(s,i) {
    if(abs(cx()-blooms[i])>=(i===0?49:34) || s.flowers.has(i)) return;
    s.flowers.add(i);
    if(i===0 && s.scene==="run") s.charmAt=tickCount;
    burst(cx(),feet()-14,13);
    playEffect("art/cloud/bell"+i%7+".mp3");
  }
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
        if(at(362)) playEffect("art/cave/rumble.mp3");
        if(at(426)) sound("hush");
        if(at(515)) wind("rotors");
        if(at(761)) wind("rustle");
        if(at(842)) playEffect("art/cloud/bell3.mp3");
        if(at(890)) wind("rustle");
        if(at(1067)) sound("tyla");
        if(at(1128)) playEffect("art/cloud/twinkle.mp3");
        if(at(1206)) wind("gale");
        if(t>=1320) scene("run");
        break;
      case "wish":
        if(at(40)) playEffect("art/cloud/twinkle.mp3");
        if(at(136)) playEffect("art/cloud/bell5.mp3");
        if(at(222)) sound("tyla");
        if(at(263)) wind("rustle");
        if(t>=350) {s.logWait=0;scene("run");}
        break;
      case "jumpMemory":
        if(at(30)) playEffect("art/cloud/twinkle.mp3");
        if(at(135)) playEffect("art/cloud/bell4.mp3");
        if(t>=208) scene("run");
        break;
      case "imagine":
        if(at(98)) sound("tyla");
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
        if(at(283)) sound("tyla");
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
        if(at(70)) sound("tyla");
        if(at(159)) {s.hasLeaf=true;Crown.award();playEffect("art/cloud/bell5.mp3");}
        if(at(176)) {s.tylaX=cx()+126;s.tylaY=536;scene("directions");}
        break;
      case "directions":
        if(at(28)) playEffect("art/cloud/twinkle.mp3");
        if(at(112)) playEffect("art/cave/rumble.mp3");
        if(at(198)) sound("tyla");
        if(at(250)) wind("caw");
        if(at(324)) scene("run");
        break;
      case "family":
        if(at(68)) wind("caw");
        if(at(113)) sound("tyla");
        if(at(248)) {sound("answer");burst(roost+7,384);}
        if(at(348)) scene("run");
        break;
      case "flight": {
        const p=flight(s);
        player.hidden=true;
        place(p.x,p.y);
        if(at(71)) sound("tyla");
        if(at(89)) {burst(cx(),feet());wind("gale");}
        if(at(186)) wind("wake");
        if(t>=265) finish("win");
        break;
      }
    }
  }

  function companion(s) {
    if(!s.freed || s.scene==="unlock" || s.reunited) return;
    if(s.scene==="directions") {
      const t=s.age,up=ease(t,262,324);
      s.tylaX=cx()+126+95*up;
      s.tylaY=536-98*up-13*sin(PI*ease(t,190,214));
      s.pose=t<262?1:2;
      s.face=t<273?-1:1;
      return;
    }
    const h=s.threat;
    // Tyla leads by air, waiting over the next ledge. Only come down
    // beside Momo if there's actually a place to fold those wings.
    const hide=h && !h.passed && h.x-cx()<339 && s.clear===1;
    const perch=s.ground && (player.hidden || hide) &&
      [86,-86].find(dx=>solid(cx()+dx,feet()) && !solid(cx()+dx,feet()-1));
    const cover=!!perch;
    const x=cover?cx()+perch:Math.min(roost-185,cx()+225);
    const surface=terrain.filter(b=>present(b) && x>=b[0]-46 && x<=b[1]+46)
      .reduce((top,b)=>Math.min(top,b[2]),506);
    const y=cover?feet():surface-83+13*sin(tickCount/14);
    s.tylaX=mix(s.tylaX,x,cover ? .16:.082);s.tylaY=mix(s.tylaY,y,cover ? .18:.094);
    s.face=cover?(perch>0?-1:1):x-s.tylaX>19?1:-1;
    s.pose=cover ? (player.hidden?4:5) : 2;
  }
  function tick() {
    const s=state();
    // The opening and first log have their own timing. Ease the older
    // film beats without slowing controls, patrols or water recovery.
    const previous=s.age;
    const live=s.scene==="run" || s.scene==="splash" || s.scene==="wish";
    const pauseForMum=s.scene==="lost" && ((previous>=771 && previous<910) ||
      (previous>=1055 && previous<1235));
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
    if(s.scene==="family") target+=144*ease(t,0,90)*(1-ease(t,290,348));
    if(s.scene==="flight") target-=ease(t,174,250)*960;
    s.camera=mix(s.camera,target,.13);
    animateMomo();
    tickEffects();
  }

  // The camera tracks the wind through the valley, past the collecting
  // station and out into the same painted sky that opens Volcano.
  const ink="#402036",cream="#fff9d6";
  const visible=(x,r=0)=>x+r>=state().camera && x-r<=state().camera+VIEW_W;
  function sprite(pic,x,y,w,h=w*pic.height/pic.width,tilt=0,dir=1) {
    ctx.save();
    ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(dir,1);
    ctx.drawImage(pic,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function foot(pic,x,y,w,dir=1,tilt=0) {
    const h=w*pic.height/pic.width;
    sprite(pic,x,y-h/2,w,h,tilt,dir);
    if(!state()) return;
    const {foal,thoughts}=state().art;
    if(foal.includes(pic)) Crown.painted("lost",foal.indexOf(pic),x,y-h/2,w,h,tilt,dir);
    if(pic===thoughts[1] || pic===thoughts[3])
      Crown.painted("thoughts",thoughts.indexOf(pic),x,y-h/2,w,h,tilt,dir);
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
  function leaf(x,y,r,angle,outline=false) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const g=ctx.createLinearGradient(0,-r*.58,0,r*.58);
    g.addColorStop(0,"#fffa77");g.addColorStop(.49,"#ffbd25");g.addColorStop(1,"#ef5c1c");
    ctx.beginPath();ctx.moveTo(-r,0);
    ctx.quadraticCurveTo(-r*.4,-r,r,0);
    ctx.quadraticCurveTo(-r*.19,r,-r,0);
    if(outline) {ctx.strokeStyle="#833622";ctx.lineWidth=r*.28;ctx.stroke();}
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
    ctx.drawImage(artImage,-clamp(x/12040,0,1)*(1730-VIEW_W),0,1730,681);
    const caldera=ease(x,6880,10760);
    if(caldera) {
      ctx.save();ctx.globalAlpha=caldera;
      const left=-mix(160,616,ease(x,6760,11960));
      ctx.drawImage(s.art.valley,left,0,2100,700);
      Volcano.plume(left+1001,278);
      ctx.restore();
    }
    // The airborne shadow reaches the grass before the ship.
    const shade=s.scene==="capture"?ease(s.age,57,119)*(1-ease(s.age,291,378)):
      .45*ease(x,3050,3820)*(1-ease(x,6500,7570));
    ctx.fillStyle="rgba(78,30,85,"+.29*shade+")";
    ctx.fillRect(0,0,VIEW_W,675);
    for(let i=0;i<57;i++) {
      const u=wrap(i*149+t*.42+.31*x+13*sin(t/38+i),VIEW_W+70)-32;
      const v=wrap(i*83+t*(.15+i%5*.085),667)-24;
      if(i%8===0) leaf(u,v,6+i%4,t/40+i);
      else star(u,v,2+i%5,.62+.36*sin(t/23+i));
    }
  }

  // Trunks and the bank under them share one world transform, including
  // during the opening pan and every close-up. Only the crown sways.
  const grove=[
    // Bank index, position between its edges, canopy width, sprite.
    [0,.08,518,0],[0,.82,462,1],[1,.52,316,1],
    [2,.066,465,0],[2,.225,314,1],[2,.4,397,1],
    [3,.55,418,0],[4,.21,332,0],[4,.83,320,1],
    [5,.11,469,3],[5,.66,315,3],[6,.56,380,3],[7,.26,481,3]
  ];
  function treesOnBanks(s) {
    for(const [bank,f,w,n] of grove) {
      const [left,right,y]=banks[bank];
      const x=mix(left,right,f);
      if(s.scene!=="lost" && !visible(x,w*.6)) continue;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(.009*sin(tickCount/80+x));
      // Bury the broad sides of the root fan as well as the centre.
      foot(s.art.trees[n],0,6+w*(n===3 ? .11 : .085),w);
      ctx.restore();
    }
  }
  function river(s) {
    const g=ctx.createLinearGradient(0,water,0,675);
    g.addColorStop(0,"#b1fff2");g.addColorStop(.16,"#36cde5");g.addColorStop(1,"#0965a0");
    ctx.fillStyle=g;ctx.fillRect(s.camera,water,VIEW_W,100);
    for(let j=0;j<VIEW_W/34+3;j++) {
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
      foot(art.field[3],x,y+12,324);
      rect(x-140,y-196,280,49,7,"#69303a","#351d36",4);
      rect(x-136,y-192,272,41,5,"#803044","#e6a44b");
      drawGrabwellPlate(x-101,y-171,1.68);
      text("GRABWELL CORP.",x+27,y-169,20,"#ffe499");
      glow(x-56,y-97,55,.38+.13*sin(tickCount/14));
    }
    // A shipment of rubies heading back to the volcano operation.
    if(s.camera<2310 || s.camera>6900) return;
    for(const x of [3440,4800,6430,6720]) if(visible(x,60)) {
      rect(x-9,168,18,375,4,"#6e3c3d",ink);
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
  // The first dense line of turf is row 48. Keep its height fixed even
  // on the tallest cliffs, with two pixels of overlap under the hooves.
  function bankFace(pic,x,y,width) {
    ctx.drawImage(pic,x,y-50,width,Math.max(pic.height,VIEW_H-y+50));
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
        ctx.save();
        if(s.scene==="lost") ctx.globalAlpha=ease(s.age,960,1050);
        if(i)foot(trees[2],x,y+23,146,i%2?-1:1);
        if(span>365)foot(trees[2],x+86,y+24,163,-1);
        ctx.restore();
        bankFace(ground[0],x-2-overlap,y,span+4+overlap);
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
      const h=(b-y+3)/.7;
      ctx.drawImage(ground[1],l-6,y-.27*h,r-l+12,h);
    }
    for(const [l,r,y,,b] of crates) if(visible(l,140)) {
      // Trim the crate's clear rim so stacked brass rails meet.
      const side=r-l;
      for(let top=y;top<b;top+=side) {
        ctx.drawImage(field[2],l-3,top-5,side+6,side+9);
        drawGrabwellPlate((l+r)/2,top+side/2,1.67);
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
    for(let i=-1;i<Math.ceil(VIEW_W/562)+1;i++) {
      ctx.drawImage(s.art.ground[2],i*562-offset-15,621,604,105);
    }
  }
  function tyla(s,x,y,pose,size=1,dir=1) {
    const t=tickCount;
    const flap=pose===2;
    if(flap && sin(t*.38)<0) pose=3;
    const pic=s.art.tyla[pose];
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
    if(occupied) tyla(s,x,y-w*.18,0,w/153,-1);
    foot(s.art.field[0],x,y,w);
    // A few narrow bars in front let Tyla's eyes show through.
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
    if(t<191) tyla(s,x,536,t<103?1:t<169?5:4,1.21,-1);
    // The leaf that blew away has snagged by Tyla's beak.
    if(t<188) token(x-32,481-12*sin(t/20),16);
    if(t>=119) {
      wire(u,v-10,u,y-195,ink,6);
      cargo(s,u,y,186,t>=191);
    }
    // Once Tyla is aboard, the ship turns its lamp on Momo. The same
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
      if(t<49) tyla(s,cage,497,t<18?0:1,1.22,-1);
      cargo(s,cage,bottom,214,false);
      const top=trap[2]-575*lift;
      rect(trap[0],top,trap[1]-trap[0],13,5,"#bd7830",ink,3);
      wire(trap[0]+5,top+3,trap[1]-5,top+3,"#ffdd78",3);
    }
    if(s.scene==="unlock" && t>=49) {
      const f=ease(t,49,103);
      const x=mix(cage,s.start+126,f);
      const base=mix(496,536,f)-126*sin(PI*f);
      tyla(s,x,base,f===1?1:2,1,-1);
      const give=ease(t,106,159);
      if(!s.hasLeaf) token(mix(x-35,cx()+17,give),mix(base-51,465,give)-65*sin(PI*give),15-6*give);
      if(t>136) heart(x-41,435,t-136);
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
    const {w,h}=level.rookieFrame;
    if(!s.clear && !e && visible(post,90)) foot(s.art.rookie[0],post+10,538,w,-1);
    if(s.scene==="remember" && s.age<43) {
      const run=s.age*4;
      ctx.save();ctx.globalAlpha=1-ease(s.age,21,43);
      Stride.draw("rookie",s.art.rookie[1],cx()-67-run,536,w,h,-1,run,false);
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
      if(x===e.shore && !snag && !alarm) {
        foot(s.art.rookie[7],x+10,y+2,w,-1);
      } else if (snag || alarm || !e.stepSpeed) {
        foot(s.art.rookie[snag?3:alarm?2:0],x+10,y+2,w,-1);
      } else {
        const running=passed || s.clear===2;
        const dir=!s.clear && !e.searching ? 1:-1;
        Stride.draw(running?"dash":"rookie",s.art.rookie[running?4:1],x+10,y,w,h,dir,e.travel,running);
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
    const t=s.age, family=s.scene==="family", flying=s.scene==="flight";
    Volcano.cradle(roost,474,front);
    if(front || !s.reunited) return;
    const approach=family?ease(t,0,92):1;
    const landing=flying?ease(t,57,91):0;
    // Tyla looks back at Momo, then folds both wings together to ask.
    // His mother bows to the little one and reaches towards the nest.
    const appeal=family?ease(t,94,133)*(1-ease(t,235,279)):0;
    const x=mix(s.tylaX,roost+57,approach)-85*appeal;
    const hop=family?sin(PI*ease(t,92,134))+sin(PI*ease(t,235,286)):
      flying?sin(PI*ease(t,73,106)):0;
    const y=mix(s.tylaY,452,approach)-126*sin(PI*approach)-39*hop;
    const nod=family?sin(PI*ease(t,226,263))+sin(PI*ease(t,266,300)):0;
    const offer=family?ease(t,232,302):1;
    const wingX=roost+161+18*sin(tickCount/26)-91*offer;
    const wingY=291+11*sin(tickCount/13)+34*nod+51*appeal;
    const parentX=mix(wingX+660*(1-approach),cx(),landing);
    ctx.save();
    ctx.translate(parentX,0);
    if(!flying || t<66)ctx.scale(-1,1);
    Volcano.visitor(0,mix(wingY,feet()-52,landing),
      flying?-.17*sin(ease(t,86,183)*PI):.05+.31*nod,landing,1.34,nod);
    ctx.restore();
    if(family && t>=146 && t<247) {
      foot(s.art.please,x,y,75,1,.07*sin(t/7));
    } else {
      const look=family && (t<94 || (t>130 && t<286));
      tyla(s,x,y,approach<1?2:1,1.06,look?1:-1);
    }
    if(family) {
      if(t>94 && t<125) PictureCue.rays(x-39,y-48,-2.55,sin(PI*(t-94)/31));
      if(t>133 && t<163) PictureCue.rays(x+36,y-63,-.8,sin(PI*(t-133)/30));
      if(t>=245 && t<317) heart(roost+12,350,t-245);
      if(t>=298) lineArrow(roost-22,393+5*sin(t/9));
    } else if(flying) {
      if(t>71) heart(roost+111,377,t-71);
    } else lineArrow(roost-23,393+6*sin(t/9));
  }
  function expression(s,pose,x,y,size=92,dir=1) {
    const dy=size*(MOMO.ground/MOMO.frame-.5);
    sprite(s.art.faces[pose],x,y-dy,size,size,0,dir);
    Crown.frame(CROWN_POSES["meadow/expressions"][pose],x,y,size,dir);
  }
  function puzzled(s,x,y,t,dir=1) {
    if(t<10 || t>77) PictureCue.actor("stand",3,x,y,92,dir);
    else expression(s,t<20 || t>67?0:1,x,y,92,dir);
  }

  // Keep the wheels, boots and hooves on one strip of grass. Paint the
  // herd last so we can see them staying very still as the light passes.
  const clearing=banks[0][2];
  function convoy(s,t) {
    if(t<488 || t>806) return;
    const x=1690-7.2*(t-488), y=clearing, truck=s.art.truck;
    if(x>-416) {
      const bounce=1.25*sin(t*.51);
      for(let i=0;i<16;i++) {
        const f=wrap(i/16+t/90,1);
        oval(x+198+f*205+43*(i%2),y-236-f*129,11+42*f,8+34*f,
          "rgba(89,54,64,"+.62*(1-f)+")");
      }
      oval(x+60,y,221,8,"#43253c69");
      // Let the cab bounce on its suspension without lifting the tyres.
      ctx.save();ctx.translate(x,y);ctx.scale(.48,.48);
      ctx.drawImage(truck,-627,-543+bounce,1254,550);
      for(const wheel of [448,1061]) {
        ctx.save();ctx.translate(wheel-627,-115);
        ctx.beginPath();ctx.arc(0,0,112,0,PI*2);ctx.clip();
        ctx.rotate(x/54);
        ctx.drawImage(truck,-wheel,-428,1254,550);
        ctx.restore();
      }
      ctx.restore();
      const lamp=x-151, sweep=x-526+51*sin(t/24);
      ctx.save();ctx.globalCompositeOperation="lighter";
      const g=ctx.createLinearGradient(lamp,y-191,sweep,y);
      g.addColorStop(0,"#fff09caa");g.addColorStop(1,"#ffbd3447");
      ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(lamp,y-209);ctx.lineTo(sweep-155,y);
      ctx.lineTo(sweep+94,y);ctx.lineTo(lamp,y-171);ctx.fill();
      glow(lamp,y-191,81,.9);glow(sweep,y-7,141,.66);
      ctx.restore();
    }
    const guard=x+412;
    if(guard<1230 && guard>-150) {
      oval(guard,y,46,6,"#62274755");
      Stride.draw("rookie",s.art.rookie[1],guard,y,171,139,-1,1500-guard);
    }
  }

  // Position, standing width, ears up, drop, peek, bolt. The foal
  // follows the adults into cover and is the first one out.
  const family=[
    [454,119,388,425,764,808],
    [592,109,399,436,747,789],
    [702,79,410,447,737,773],
    [289,146,378,417,780,890]
  ];
  function gallop(s,i,start,w,elapsed) {
    const run=elapsed<10?elapsed*elapsed/20:elapsed-5;
    const x=start+run*(i===3?8.8:7.5);
    const phase=wrap(run/(14+w*.052),1);
    const reach=phase>.24 && phase<.76;
    const pic=s.art.escape[3*i+(reach?1:2)];
    const width=w*(i===3?1.42:1.32)*(reach?1:.89);
    const lift=sin(phase*PI);
    const y=clearing-21*lift;
    oval(x,clearing,w*(.43-.13*lift),6,"#39162c55");
    // Tip up on push-off, then reach for the ground on descent.
    const tilt=-.09*sin(2*PI*phase);
    foot(pic,x,y,width,1,tilt);
    if(run>6) {
      for(let j=0;j<4;j++) {
        const u=wrap(phase+j/4,1);
        oval(x-width*.39-u*64,clearing-3-14*u,9*u,5*u,"rgba(255,213,106,"+(.65*(1-u))+")");
      }
    }
  }

  function herd(s,t) {
    if(t>1000) return;
    for(const [i,[x,w,alert,drop,rise,bolt]] of family.entries()) {
      const mum=i===3;
      if(t>=bolt) {
        gallop(s,i,x,w,t-bolt);
        continue;
      }
      const duck=ease(t,drop,drop+19)*(1-ease(t,rise,rise+22));
      const flat=mum?s.art.mum[1]:s.art.herd[i+3];
      const wide=w*(mum?1.37:1.19);
      oval(x,clearing,wide*.44,7,"#39162c62");
      if(duck>.74) {
        foot(flat,x,clearing,wide,mum?-1:1,.011*sin(t/13+i));
        continue;
      }
      const warned=t>=alert;
      const startle=sin(PI*ease(t,alert,alert+23));
      ctx.save();
      ctx.translate(x,clearing-10*startle);
      ctx.scale(1,1-.56*duck);
      if(!warned) {
        foot(mum?s.art.mum[0]:s.art.herd[i],0,0,w,i===1 || i===2?-1:1,.018*sin(t/18+i));
      } else if(!mum) {
        // One last worried glance back at the departing patrol.
        foot(s.art.escape[i*3],0,0,w,t>rise && t<bolt-9?-1:1,.034*sin(t/7+i));
      } else if(t<824) {
        foot(s.art.concerned[0],0,0,w,t<rise?-1:1,.022*sin(t/10));
      } else if(t<845) {
        foot(s.art.concerned[1],0,0,156);
      } else if(t<877) {
        foot(s.art.escape[9],0,0,175);
      } else {
        foot(s.art.concerned[0],0,0,w);
      }
      ctx.restore();
      if(t>alert && t<alert+23) PictureCue.rays(x+36,clearing-w-10,-.93,startle*.85);
    }
  }

  // Mom touches her clasp and leaves a marker at the edge of the wood.
  // Keep it on the same blade of grass through the pan back to Momo.
  function signal(t) {
    if(t<826) return;
    const drop=ease(t,847,868), lift=ease(t,1129,1183), gust=ease(t,1222,1314);
    const x=284-58*drop+lift*(42+12*sin(t/20))+900*gust;
    const y=459+63*ease(t,840,861)-lift*(121+8*sin(t/12))-87*sin(PI*gust);
    const r=15*ease(t,826,841)+8*lift;
    const turn=-.69+.43*drop-.4*lift+gust*PI*2;
    glow(x,y,r*2.6,.78);
    leaf(x,y,r,turn,true);
    star(x+.54*r,y-.41*r,(.31+.16*sin(t/5))*r);
    if(t>849 && t<909) heart(204,390,t-849);
    if(gust>0 && gust<1) for(let i=0;i<12;i++) {
      const progress=wrap(gust+i*.19,1);
      leaf(progress*1350-170,314+(i*97)%235+24*sin(i+t/14),5+i%5,i+t/18);
    }
  }

  function wander(s,t) {
    if(t>=334 && t<=910) return;
    const chase=ease(t,149,331), back=ease(t,910,1067);
    const f=t<334?chase:back;
    const x=195-947*chase+871*back+52*ease(t,1137,1172)+(cx()-171)*ease(t,1268,1320);
    const hop=62*sin(PI*ease(f,.27,.57));
    const face=t<125 || t>910?1:-1;
    oval(x,clearing,35,5,"#39162c55");
    if(f>0 && f<1) {
      const action=hop>1?(f<.42?"up":"down"):"run";
      PictureCue.actor(action,Math.floor(t/5)%(action==="run"?6:4),x,clearing-hop,92,face);
    } else if(t<334) {
      PictureCue.actor("stand",Math.floor(t/19)%3,x,clearing,92,face);
    } else if(t<1088) {
      expression(s,0,x,clearing);
      PictureCue.rays(x+48,475,-.51,sin(PI*ease(t,1067,1088)));
    } else if(t<1137) {
      puzzled(s,x,clearing,t-1077,t>1112?1:-1);
    } else if(t<1172) {
      PictureCue.actor("run",Math.floor(t/7)%6,x,clearing,92);
    } else if(t<1218) {
      expression(s,2,x,clearing);
    } else if(t<1246) {
      const gasp=sin(PI*ease(t,1218,1246));
      expression(s,5,x-8*gasp,clearing-10*gasp);
      PictureCue.rays(x-22,461,-2.32,.88*gasp);
    } else if(t<1268) {
      expression(s,6,x,clearing);
    } else {
      // Her first desperate strides lead directly into player control.
      expression(s,7+Math.floor((x-171)/8)%6,x,clearing);
    }
    if(t>70 && t<323) {
      const b=ease(t,130,316);
      butterfly(182-968*b-164*(1-ease(t,70,124)),426+28*sin(t/14)-35*b,1.06);
    }
    if(t>1081 && t<1143) {
      ctx.save();ctx.globalAlpha=sin(PI*(t-1081)/62);
      text("?",x+7,435,39);ctx.restore();
    }
  }

  function opening(s) {
    const t=s.age;
    const home=ease(t,1227,1320);
    const truck=ease(t,380,493)*(1-ease(t,685,788));
    const pan=335-686*ease(t,138,290)+843*ease(t,298,436)
      -213*ease(t,765,842)-509*ease(t,908,984)+432*ease(t,984,1084)+338*home;
    const zoom=1.84-.65*ease(t,86,194)+.15*ease(t,555,660)+.47*ease(t,782,840)
      -.64*ease(t,896,976)+.85*ease(t,992,1080)-1.02*home;
    const pivot=482-36*home;
    ctx.save();
    ctx.translate(VIEW_W/2+(540-pan)*.14,pivot);ctx.scale(1+.4*(1-home),1+.4*(1-home));
    ctx.translate(-VIEW_W/2,-pivot);sky(s);ctx.restore();
    ctx.fillStyle="rgba(69,36,74,"+.29*truck+")";ctx.fillRect(0,0,VIEW_W,675);
    ctx.save();
    ctx.translate(540+(VIEW_W-BASE_W)/2*(1-home),pivot+truck*(sin(t*.62)+sin(t*.39)));
    ctx.scale(zoom,zoom);ctx.translate(-pan,-pivot);
    if(t<1088) {
      for(let i=0;i<5;i++) foot(s.art.trees[i%2],-1070+i*194,541,510+80*cos(i),i%2?1:-1);
      for(let i=0;i<5;i++) foot(s.art.trees[3],-1000+i*196,556,302);
    }
    bankFace(s.art.ground[0],-1190,clearing,1200);
    treesOnBanks(s);
    ground(s);
    convoy(s,t);
    herd(s,t);
    if(t>28 && t<112) heart(263,348,t-28);
    wander(s,t);
    if(t<1060) {
      foot(s.art.trees[0],-787,600,688);
      for(let i=0;i<4;i++) foot(s.art.trees[2],-793+i*196,649,174);
    }
    signal(t);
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
    if(t<9) foot(s.art.rookie[2],man,1,level.rookieFrame.w,-1);
    else {
      ctx.save();ctx.beginPath();ctx.rect(51,-156,132,160);ctx.clip();
      foot(s.art.rookie[3],man,1,level.rookieFrame.w,-1);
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
    if(s.scene==="jumpMemory") {
      const hop=sin(PI*ease(t,137,173));
      if(t<112) expression(s,2,x,y);
      else if(t<132) PictureCue.actor("stand",t<120?3:1,x,y,92);
      else if(t<183) expression(s,4,x,y-20*hop);
      else expression(s,2,x,y);
      if(hop>0) PictureCue.rays(x-25,y-68-20*hop,-2.5,hop*.84);
      if(t>158) heart(x-42,y-64,t-158);
    } else if(s.scene==="directions") {
      if(t>=101 && t<194) {
        puzzled(s,x,y,t-101);
        ctx.save();ctx.globalAlpha=ease(t,114,129)*(1-ease(t,169,191));
        text("?",x+18,y-94,38);ctx.restore();
      } else expression(s,t>272?4:2,x,y);
      if(t>=184 && t<=213) PictureCue.rays(s.tylaX-39,s.tylaY-61,-2.3,sin(PI*(t-184)/29));
    } else if(s.scene==="imagine" && t>6 && t<161) {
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
  function worry(s) {
    const t=s.age,x=cx(),y=feet();
    if(s.scene==="capture") {
      const gasp=sin(PI*ease(t,187,218));
      const pose=t<187?13:t<217?5:t<267?13:t<312?14:6;
      expression(s,pose,x-7*gasp,y-11*gasp);
    } else if(s.scene==="unlock") {
      expression(s,t<30?14:t<58?15:t<86?2:4,x,y);
    } else {
      // Maintain the normal takeoff, landing and stride even if she
      // goes straight from the collector's beam to the rescue.
      const m=player;
      const first={run:7,up:16,down:20}[m.action];
      const pose=first?first+m.col:x>cage-575?(tickCount%136<91?14:15):13;
      ctx.save();ctx.translate(x,y);
      ctx.scale(1+.14*m.squash,1-.14*m.squash);
      expression(s,pose,0,0,m.h*MOMO.frame/MOMO.box,m.facing);
      ctx.restore();
    }
  }
  function hoofShadow(s) {
    if(s.scene==="snag" || s.scene==="flight" || s.scene==="splash") return;
    const x=cx(), y=feet();
    let support;
    for(const b of terrain) {
      if(!present(b) || x<=b[0]-stance() || x>=b[1]+stance() || b[2]<y-1 || b[2]>y+125) continue;
      if(!support || b[2]<support[2]) support=b;
    }
    if(!support) return;
    const [l,r,top]=support, f=1-ease(top-y,0,125);
    ctx.save();
    ctx.beginPath();ctx.rect(l,top-3,r-l,11);ctx.clip();
    ctx.globalAlpha=.42*f;
    oval(x,top+1,(player.hidden?39:28)*(.75+.25*f),4,"#402131");
    ctx.restore();
  }
  function friends(s) {
    hoofShadow(s);
    if(s.scene==="capture") capture(s);
    if(s.scene==="run" && !s.clearedLog && s.logWait===null) {
      butterfly(591+17*sin(tickCount/15),405+11*cos(tickCount/15),1.21);
    }
    if(!s.met && visible(hatchling,84)) {
      tyla(s,hatchling,536,1,1.2,-1);
      token(hatchling-32,481-9*sin(tickCount/20),16);
    }
    if(s.freed && !s.reunited && s.scene!=="unlock")
      tyla(s,s.tylaX,s.tylaY,s.pose,1,s.face);
    if(s.charmAt!==null && tickCount-s.charmAt<87) {
      const a=tickCount-s.charmAt;
      ctx.save();ctx.globalAlpha=1-ease(a,58,87);
      daisy(mix(blooms[0],cx(),ease(a,0,17)),feet()-60-42*ease(a,0,32),1.21);
      ctx.restore();
    }
    if(s.scene==="wish") askButterfly(s);
    else if((s.scene==="capture" && s.age>109) || (s.scene==="unlock" && s.age<106) ||
      (s.scene==="run" && s.met && !s.freed && !player.hidden)) worry(s);
    else if(["jumpMemory","directions","imagine","remember"].includes(s.scene) ||
      (s.threat && !s.clear)) reaction(s);
    else if(s.scene!=="snag") drawMomo({x:0,y:0});
    else {
      const p=ease(s.age,0,23);
      foot(s.art.foal[1],cx(),feet()-78*sin(p*PI),90,1,PI*2*p);
    }
  }
  // Momo's guesses and the friends' conversation use floating clouds.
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
    // As in the opening, the patrol passes behind them on the grass.
    if(walk>0 && walk<1) {
      Stride.draw("rookie",s.art.rookie[1],411-820*walk,y,220,178,-1,820*walk,false);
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
  // Match the log, charm and arc of the butterfly wish. This time Momo
  // sees who made the leap, then recognizes her own landing in Mum's.
  function firstLeap(s,t) {
    const jump=ease(t,66,135), joy=ease(t,136,174);
    const x=mix(-71,113,jump),y=116-68*jump-85*sin(PI*jump);
    ctx.drawImage(s.art.ground[1],19,22,266,123);
    daisy(201,9+4*sin(t/8),1.45);
    oval(x,116-68*jump,50-18*sin(PI*jump),7,"#59214158");
    if(t<66 || t>151) foot(s.art.mum[0],x,y,114,jump===0?-1:1);
    else if(t<88) foot(s.art.leap[0],x,y,99);
    else if(t<133) foot(s.art.leap[1],x,y,156,1,.28*(jump-.46));
    else foot(s.art.leap[2],x,y,137);
    expression(s,joy>0?4:2,-190,116-14*sin(PI*joy),118);
    if(joy>0) PictureCue.heart(-139,-4-48*joy,20*ease(t,136,148));
  }

  // Reuse this picture at the nest so we can follow what Tyla tells his
  // mother. The one real leaf stays pinned to Momo throughout.
  function returnHome(s,t) {
    const give=ease(t,0,53);
    foot(s.art.mum[0],106,112,176,1,.03*sin(t/10));
    expression(s,give>.8?4:3,-90,111,168);
    const x=mix(-61,64,give),y=mix(8,4,give)-80*sin(give*PI);
    glow(x,y,44,.46);
    leaf(x,y,23,-.67+.21*sin(t/11),true);
    star(x+13,y-11,6+3*sin(t/4));
    PictureCue.heart(-1,-101,25*ease(t,37,57));
  }
  function changedValley(s,t) {
    const mine=ease(t,88,126);
    // The flowering tree is a landmark. Leave just its stump as the
    // drill from the opening rolls through the same clearing.
    ctx.save();ctx.globalAlpha*=1-mine;
    foot(s.art.trees[0],-220,119,240,1,-.85*mine);
    returnHome(s,t-27);
    ctx.restore();
    if(mine===0) return;
    ctx.save();ctx.globalAlpha*=mine;
    ctx.fillStyle="#62264368";ctx.fillRect(-350,-200,700,400);
    foot(s.art.field[3],169,105,278);
    rect(-249,67,58,44,6,"#964830",ink,4);
    for(const i of [-2,-1,0,1,2]) wire(-220+i*11,75,-220+i*15,108,"#662943",4);
    oval(-220,65,32,10,"#ffbd62",ink,4);
    for(const r of [9,21]) oval(-220,65,r,r*.28,null,"#c06431",2);
    for(let i=0;i<6;i++) {
      const p=wrap(t/52+i/6,1);
      oval(-165+68*p,102-24*p,12+21*p,6+12*p,"rgba(255,181,86,"+.52*(1-p)+")");
    }
    ctx.save();
    for(let i=0;i<7;i++) {
      const p=wrap(t/72+i/7,1);
      puff(11+74*p,-65-96*p,14+p*47,"93,51,62",.54*mine*sin(PI*p));
    }
    ctx.restore();
    foot(s.art.truck,179-150*ease(t,87,187),113,362);
    ctx.restore();
  }
  function askMum(s,t) {
    Volcano.cradle(0,114,false);
    tyla(s,-33,103,1,1.44,1);
    Volcano.cradle(0,114,true);
    ctx.save();ctx.scale(-1,1);
    Volcano.visitor(-89,-34+9*sin(t/12),.24,0,1.28);
    ctx.restore();
    if(t>225) PictureCue.heart(-76,-38,26*ease(t,225,241));
  }
  // The two lessons resolve into the same cut stone. Its rim catches
  // the light, while the scene inside stays steady enough to study.
  const cutStone=[
    [-224,-153],[-86,-177],[86,-177],[224,-153],[315,-67],[328,34],
    [262,125],[148,169],[0,182],[-148,169],[-262,125],[-328,34],[-315,-67]
  ];
  function polygon(points) {
    const path=new Path2D();
    for(const [x,y] of points) path.lineTo(x,y);
    path.closePath();
    return path;
  }
  const stone=polygon(cutStone);
  const rim=cutStone.map(([x,y])=>[x*1.085,y*1.13]);
  const outside=polygon(rim);
  const facets=rim.map((v,i)=>{
    const j=(i+1)%rim.length;
    return [polygon([v,rim[j],cutStone[i]]),polygon([rim[j],cutStone[j],cutStone[i]])];
  });
  function crystal(t) {
    ctx.save();
    ctx.shadowColor="#42ecff";ctx.shadowBlur=26;
    ctx.fillStyle="#245894";ctx.fill(outside);
    ctx.restore();
    ctx.save();
    ctx.lineWidth=1.5;ctx.strokeStyle="#e3ffffb0";
    for(const [i,pair] of facets.entries()) {
      const light=sin(t*.066+i*2.23);
      for(const [j,face] of pair.entries()) {
        ctx.fillStyle="hsl("+(194+34*sin(i+2*j))+" 89% "+(70+16*light+(j?8:-8))+"%)";
        ctx.fill(face);ctx.stroke(face);
      }
    }
    ctx.lineWidth=3;ctx.strokeStyle="#dcffff";ctx.stroke(outside);
    ctx.strokeStyle="#28689c";ctx.lineWidth=6;ctx.stroke(stone);
    ctx.restore();
  }
  function memoryGlint(t) {
    // Sweep a reflection up the facets, clear of the faces in the middle.
    ctx.save();ctx.clip(outside);
    const x=wrap(10*t+166,1180)-590;
    const g=ctx.createLinearGradient(x-65,-21,x+65,21);
    g.addColorStop(0,"#efffff00");g.addColorStop(.5,"#efffff83");g.addColorStop(1,"#efffff00");
    ctx.fillStyle=g;
    ctx.fill(polygonRing,"evenodd");
    ctx.restore();
    ctx.strokeStyle="#e7ffff";ctx.lineWidth=3;ctx.stroke(stone);
    for(const [i,[x,y]] of rim.entries()) {
      const pulse=Math.max(0,sin(t*.07+i*3.9));
      star(x,y,5+17*pulse**5);
    }
    // A leaf in the crown ties both moments back to Mom.
    ctx.save();ctx.translate(0,-188);
    ctx.fillStyle="#175c79";ctx.strokeStyle="#ffed96";ctx.lineWidth=3;
    const crest=polygon([[-44,0],[0,-20],[44,0],[0,20]]);
    ctx.fill(crest);ctx.stroke(crest);
    if(shared.crown.lower) leaf(0,0,19,-.32);
    else Crown.prism(ctx,0,0,18,-.32);
    star(13,-7,5+4*sin(t*.09));
    ctx.restore();
  }
  const polygonRing=new Path2D(outside);
  polygonRing.addPath(stone);
  function thought(s,picture,from,end,{kind="message",x=592,y=223,tail=294,dir=1,size=1,backdrop}={}) {
    const t=s.age;
    const memory=kind==="memory",wish=kind==="wish";
    const open=ease(t,from,from+21),close=ease(t,end,end+18);
    const a=open-close, tint=wish?"#ff84b2":"#ffbf47";
    ctx.save();
    ctx.globalAlpha=(memory ? .43 : .28)*(ease(t,from-19,from+6)-close);
    ctx.fillStyle=memory?"#141345":"#34163c";ctx.fillRect(0,0,VIEW_W,675);
    for(let i=0;i<3;i++) {
      const f=ease(t,from-13+i*5,from+i*5)*(1-close);
      if(!f) continue;
      ctx.globalAlpha=f;
      const u=tail+dir*31*i, v=y+227-33*i, r=(8+6*i)*size;
      if(memory) {
        ctx.save();ctx.translate(u,v);ctx.rotate(PI/4);
        glow(0,0,r*2.6,.78,"104,242,255");
        ctx.fillStyle="#69cbff";ctx.strokeStyle="#ecffff";ctx.lineWidth=3;
        ctx.fillRect(-r*.73,-r*.73,r*1.46,r*1.46);
        ctx.strokeRect(-r*.73,-r*.73,r*1.46,r*1.46);
        ctx.restore();
        star(u,v,r*.9);
      } else {
        const bob=4*sin(t/9+i);
        oval(u,v+bob,r,r,"#fffaca",tint,4);
        oval(u-2,v+bob-2,r-2,r-2,"#fff1dc",cream,3);
      }
    }
    if(!a) {ctx.restore();return;}
    ctx.globalAlpha=a;
    if(memory) {
      ctx.translate(x,y);
      ctx.scale(size*(.44+.56*a),size*(.18+.82*a));
      crystal(t);
    } else {
      const k=(.63+.37*a+.035*sin(open*PI))*size;
      ctx.translate(x-dir*135*(1-a),y+4*sin(t/14)+83*(1-a));ctx.scale(k,k);
      ctx.save();
      ctx.shadowColor="#46153e9e";ctx.shadowBlur=26;ctx.shadowOffsetY=9;
      ctx.strokeStyle=tint;ctx.lineWidth=21;ctx.stroke(cloud);
      ctx.restore();
      ctx.strokeStyle=cream;ctx.lineWidth=14;ctx.stroke(cloud);
    }
    ctx.save();ctx.clip(memory?stone:cloud);
    const g=ctx.createLinearGradient(0,-184,0,170);
    g.addColorStop(0,memory?"#283381":wish?"#f383ac":"#674086");
    g.addColorStop(.68,memory?"#94fafa":wish?"#ffe49d":"#ffb55a");
    g.addColorStop(1,memory?"#91a3f9":"#ffc34b");
    ctx.fillStyle=g;ctx.fillRect(-350,-212,700,424);
    if (backdrop) backdrop(s,t);
    else {
      ctx.save();ctx.globalAlpha*=memory ? .28 : .44;
      ctx.drawImage(artImage,-395+(memory?0:t*.27),-195,1050,408);
      for(const d of [-1,1]) foot(s.art.trees[wish?1:0],320*d,144,294,d);
      ctx.restore();
      if(memory) glow(0,16,226,.5,"215,255,250");
      else glow(-28,16,277,.63);
      ctx.drawImage(s.art.ground[0],-356,80,712,174);
    }
    for(let i=0;i<36;i++) {
      const x=sin(i*42)*320, y=wrap(i*61-t*.51,345)-181;
      star(x,y,3+i%8,.56+.39*sin(t/11+i));
    }
    picture(s,t);
    if(!backdrop) for(const d of [-1,1]) foot(s.art.trees[2],287*d,180,164,d);
    ctx.restore();
    if(memory) memoryGlint(t);
    else {
      ctx.lineWidth=4;ctx.strokeStyle="#fff7b3";ctx.stroke(cloud);
      for(const [x,y] of [[-230,-142],[-327,39],[278,-103],[221,158]]) {
        star(x,y,15+9*sin(t/11+x));
      }
    }
    ctx.restore();
  }
  function cues(s) {
    const x=cx(), t=s.age, px=x-s.camera;
    if(s.scene==="wish") thought(s,flowerWish,35,175,{kind:"wish",x:521,tail:357,size:.92});
    if(s.scene==="jumpMemory") thought(s,firstLeap,28,170,{kind:"memory",x:548,y:179,tail:359,size:.79});
    if(s.scene==="imagine") thought(s,greeting,26,146,{kind:"wish"});
    if(s.scene==="remember") thought(s,lesson,65,225,{kind:"memory"});
    if(s.scene==="directions") {
      thought(s,changedValley,14,165,{x:514,tail:366,size:.88});
      thought(s,askMum,199,287,{x:654,tail:525,size:.78});
    }
    if(s.scene==="family") {
      thought(s,(s,t)=>returnHome(s,t-148),122,214,{x:402,y:158,tail:576,dir:-1,size:.68});
    }
    if(!s.clear && ((s.scene==="snag" && t>31) ||
        (s.scene==="run" && s.threat?.retry && s.threat.age<14))) {
      // A flurry of leaves covers the cut back to the point of choice.
      const f=s.scene==="run"?s.threat.age+14:t-31;
      ctx.globalAlpha=sin(PI*f/28);
      ctx.fillStyle="#fff4c4";ctx.fillRect(0,0,VIEW_W,675);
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
      s.scene==="capture"?ease(t,0,51)*(1-ease(t,67,96))+
        .58*ease(t,145,194)*(1-ease(t,222,266)):
      s.scene==="unlock" ? .86*ease(t,0,47):
      s.scene==="directions" ? .86*(1-ease(t,270,324)):
      s.scene==="jumpMemory"?1.07*ease(t,0,40)*(1-ease(t,164,208)):
      s.scene==="flight" ? .54*ease(t,0,26)*(1-ease(t,81,129)) :
      s.scene==="wish" ? .66*ease(t,0,52)*(1-ease(t,296,350)):0;
    const focus=s.scene==="imagine"?640:498;
    const pivot=s.scene==="jumpMemory"?282:446;
    ctx.translate(focus,pivot);ctx.scale(1+.56*close,1+.56*close);
    ctx.translate(-focus-s.camera,-pivot);
    river(s);
    treesOnBanks(s);
    works(s);
    ground(s);
    station(s);
    Trails.gate();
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
  const revelations={load:loadRevelation,art:revelationArt,family:familyArt,thought,expression,foot};
  return {map,solid,load,begin,scripted,tick,draw,revelations};
})();
