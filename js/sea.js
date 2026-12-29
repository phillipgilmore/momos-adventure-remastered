// Under the Sea. Positions are in world space, with the water surface at the top.
const Sea = (() => {
  const {sin, cos, PI} = Math;
  const xMid = () => player.x + player.w/2;
  const yMid = () => player.y + player.h/2;
  const mix = (a,b,t) => a+(b-a)*t;
  function ease(t) {
    t = clamp(t,0,1);
    return t*t*(3-2*t);
  }

  async function load() {
    const [lagoon, reef, shark, trawler, turtles, wildlife] = await Promise.all([
      "sea/lagoon", "sea/reef", "sea/shark", "sea/trawler", "beach/turtles", "beach/wildlife"
    ].map(path => loadImage("art/"+path+".webp")));
    return { lagoon, reef, shark, trawler, turtles, wildlife };
  }

  function begin(art, retry) {
    const route = level.rescue;
    const saved = retry && savedSpot?.rescue;
    // Read just the top of the seabed, ignoring the overhang in the grotto.
    const bed = new Uint16Array(collision.width);
    for (let x=0; x<bed.length; x++) {
      let y=collision.height-1;
      while (y>0 && mapSolidAt(x,y)) y--;
      bed[x] = y+1;
    }
    shared.sea = {
      art, bed, captured: saved?.captured || false, freed: saved?.freed || 0,
      pipe: saved?.ready ? 1 : 0, latchAt: 0, retry, scene: null, age: 0, exposure: 0,
      cover: null, riding: false, kelp: route.kelp.concat(route.winches.map(w=>w.kelp)),
      child: {x:xMid()+115, y:yMid()+28}, mom: {x:xMid()+272, y:yMid()-2},
      // The guardian shares the arch's anchor. Only a completed visit
      // persists across a respawn, like the trail's other decorations.
      keeper: {x:route.grotto,perch:route.grotto-143,bowing:false,bow:0,age:shared.crown.trails.has("sea")?120:0},
      ship: route.capture+1045
    };
    const s=shared.sea;
    if (s.captured) s.ship = s.freed ? route.winches[1].x+232 : Math.min(xMid()+500,route.winches[0].x+232);
    if (s.freed===2) s.mom.y=wake(s.mom.x);
    if (!retry) {
      for (let i=0; i<21; i++) addEffect("bubble",player.x+sin(i)*39,player.y+i*4,sin(i)*.45,-2-i%5,2+i%6);
    }
  }

  const bedAt = x => shared.sea.bed[clamp(Math.round(x),0,collision.width-1)];
  const active = () => level.rescue.winches[shared.sea.freed];
  // The second winch bobs on its lift. The brass rim is the actual target.
  const ringRadius = 45;
  const ringY = w => w.ringY + (w.travel || 0)*sin(tickCount*.032);
  // Down dives in open water. The kelp holds Momo still and the family's
  // bubble trail carries her along a safe curve if she holds on and swims.
  function wake(x) {
    return 302+58*sin((x-7120)/159) - 222*ease((x-9040)/435);
  }

  // Keep the bubble just under the passing turtles, then let their
  // wake carry it to Momo's depth as she swims through.
  function trailLeaf() {
    const x=level.rescue.surface-150;
    const y=wake(x)+70+4*sin(tickCount*.06);
    return {x,y:mix(y,yMid(),ease((114-Math.abs(x-xMid()))/84))};
  }

  function swim() {
    const s=shared.sea, x=xMid(), y=yMid();
    const dive=keys.down && !keys.up;
    s.riding = dive && s.freed===2 && x>=level.rescue.winches[1].x-48 &&
      x<level.rescue.surface+150 && Math.abs(y-wake(x))<96;
    s.cover = dive && !s.riding ? s.kelp.find(k=>Math.abs(k-x)<85 && y>bedAt(k)-177) : null;
    const direction = Number(keys.right)-Number(keys.left);
    // Keep diving through open water. A quiet bow at the grotto settles
    // beside its guardian, then the same hold carries Momo to the door.
    const k=s.keeper,dx=x-k.x;
    k.bowing=s.captured && dive && !keys.left && !keys.right && !shared.crown.trails.has("sea") &&
      dx>=-190 && dx<=88 && y>bedAt(k.x)-156;
    if (k.bowing) {
      s.cover=k.age>40 ? k.x : k.perch;
      player.facing=1;
    }
    player.speed = direction*(s.riding ? 5.7 : level.player.speed);
    if (s.cover) player.speed = clamp(s.cover-x,-4,4);
    if (direction) player.facing=direction;
    player.jumpHeight=0;
    player.pull = dive && !s.riding && !s.cover ? 3.8 : level.gravity;
    player.downwardForce = keys.up ? level.player.jump : 0;
    if (keys.up && !jumpHeld && level.jumpSound && stinger.paused) playEffect(level.jumpSound);
    jumpHeld=keys.up;
  }

  function bowAngle() {
    const k=shared.sea.keeper;
    return k.bowing ? .46*ease(k.bow/18)*(1-ease(k.age/15)) : 0;
  }

  function remember() {
    const s=shared.sea;
    if (savedSpot) savedSpot.rescue={captured:s.captured,freed:s.freed,ready:s.pipe===1};
  }

  function scene(name) {
    const s=shared.sea;
    if (name==="hug") {
      s.mom.x=s.ship;
      s.mom.y=243;
    }
    s.scene = name;
    s.age=0;
    s.exposure=0;
    player.speed=player.downwardForce=0;
    player.hidden=false;
  }

  // Script only the grab, the recoil of the first rope and the reunion.
  // No enemy or detection clock advances into a hit while control is away.
  function story() {
    const s=shared.sea;
    if (!s.scene) return false;
    const t=++s.age;
    const [first,last]=level.rescue.winches;
    let duration;
    if (s.scene==="grab") {
      duration=207;
      const home=level.rescue.capture;
      s.ship=home+300+745*(1-ease(t/65));
      s.mom.x=toward(s.mom.x,home+300,4);
      s.mom.y=toward(s.mom.y,337-118*ease((t-124)/64),5);
      s.child.x=toward(s.child.x,home+158-101*ease((t-147)/48),4);
      s.child.y=toward(s.child.y,412-95*ease((t-123)/44),4);
      player.y=toward(player.y,340,3.5);
      if (t===115) burst(s.mom.x,s.mom.y);
      if (t===duration) {
        s.captured=true;
      }
    } else if (s.scene==="slack") {
      duration=107;
      s.ship=first.x+232+980*ease((t-25)/82);
      s.child.x=toward(s.child.x,first.x+138,4);
      s.child.y=toward(s.child.y,298,4);
      if (t===duration) {
        s.ship=last.x+232;
      }
    } else {
      duration=200;
      const x=last.x;
      s.ship=x+232+1020*ease((t-39)/119);
      s.mom.x=x+232-35*ease(t/82);
      s.mom.y=243+83*ease(t/81)+sin(t*.09)*3;
      s.child.x=toward(s.child.x,x+99,2);
      s.child.y=toward(s.child.y,s.mom.y+4,3.3);
      player.y=toward(player.y,304,2);
      if (t===87) burst(x+151,325);
    }
    if (t===duration) {
      s.scene=null;
      jumpHeld=false;
      remember();
    }
    animateMomo();
    tickEffects();
    return true;
  }

  function burst(x,y) {
    for (let i=0; i<18; i++) {
      addEffect(i%2 ? "bubble" : "sparkle", x+sin(i)*33,y+cos(i)*26,sin(i)*2.1,cos(i)*2-1.2,3+i%5,"#fff09c");
    }
  }

  function follow(turtle,x,y,speed) {
    turtle.x=toward(turtle.x,x,speed);
    turtle.y=toward(turtle.y,y,speed);
  }

  function guide() {
    const s=shared.sea, x=xMid(), y=yMid(), w=active();
    if (!s.captured) {
      // Mom takes the high route while her little one demonstrates cover.
      const high=ease((x-203)/236)*ease((1430-x)/246);
      follow(s.mom,x+278,mix(266+47*sin(x/203),124+13*sin(x/96),high),4.5);
      const hide=ease((x-302)/192)*ease((828-x)/105);
      follow(s.child,mix(x+127,710,hide),mix(329+40*sin(x/132),524,hide),5.1);
      if (x>=level.rescue.capture) scene("grab");
    } else if (w) {
      // Even Grabwell keeps its propeller clear of the guardian.
      if (!s.freed) s.ship=toward(s.ship,clamp(x+510,s.keeper.x+544,w.x+232),5.6);
      if (s.pipe>0 || x>w.kelp-420) {
        // Only the hatchling fits the clear tube under the grate.
        const advance=ease((s.pipe-.2)/.8);
        const tx=mix(w.kelp+53,w.x,advance);
        const ty=mix(458,515,ease(s.pipe/.2));
        follow(s.child,tx,ty,6);
        if (s.pipe<1 && s.cover===w.kelp && Math.hypot(s.child.x-tx,s.child.y-ty)<12) {
          s.pipe=Math.min(1,s.pipe+1/78);
          if (s.pipe===1) {
            s.latchAt=tickCount;
            burst(w.x,515);
          }
        }
      } else {
        const hiding=s.cover;
        const low=x>4520 && x<5820 ? 352 : 265;
        if (s.keeper.bowing) {
          follow(s.child,s.cover-59,bedAt(s.cover)-99,5);
        } else follow(s.child,hiding ? s.cover+48 : x+121,hiding ? bedAt(s.cover)-95 : clamp(y-26,low,462),5);
      }
      if (s.pipe===1 && Math.hypot(x-w.x,y-ringY(w))<ringRadius) {
        burst(w.x,ringY(w));
        s.freed++;
        s.pipe=0;
        scene(s.freed===1 ? "slack" : "hug");
      }
    } else {
      const leaf=trailLeaf();
      Crown.touch(leaf.x,leaf.y);
      const target=clamp(x+209,7280,9560);
      follow(s.mom,target,wake(target),6.6);
      follow(s.child,target-111,wake(target-111)+14,6.6);
    }
  }

  // The light and the exposure test share exactly the same aim.
  function lamp(w) {
    const swing=sin(tickCount*.029);
    return { x:w.kelp+67, y:125, tx:w.kelp+104*swing, ty:600, wide:105 };
  }

  function step() {
    const s=shared.sea, w=active();
    if (w && s.captured) {
      player.x=Math.min(player.x,w.x+62-player.w);
      const stern=xMid()-(s.ship-322);
      if (stern>0) player.y=Math.max(player.y,23+92*ease(stern/82));
    }
    const x=xMid();
    if (s.riding || s.cover) {
      const target=s.riding ? wake(x) : bedAt(s.cover)-64;
      player.y=toward(player.y,target-player.h/2,6);
      player.downwardForce=0;
    }
    player.hidden=!!s.cover || s.riding;
    if (s.riding && tickCount%4===0) addEffect("bubble",x-20,yMid()+5,-1,-1,4);
    const k=s.keeper;
    if (k.age) k.age++;
    else {
      k.bow=k.bowing && Math.abs(x-k.perch)<32 ? k.bow+1 : 0;
      if (k.bow===23) {
        k.age=1;
        burst(k.x-62,bedAt(k.x)-92);
        playEffect("art/cloud/twinkle.mp3");
      }
    }
    guide();
    remember();
    if (s.scene) return;

    if (w && s.pipe<1 && s.captured) {
      const l=lamp(w);
      const seen=!player.hidden && inBeam(l.x,l.y,l.tx,l.ty,l.wide,player);
      s.exposure=clamp(s.exposure+(seen ? 1 : -3),0,60);
      if (s.exposure>=60) return finish("spotted");
    } else s.exposure=0;
    for (const [nx,depth] of level.rescue.nets) {
      if (Math.abs(nx-x)<83 && player.y<depth-4) return finish("netted");
    }
    for (const [cx,h] of level.rescue.stings) {
      const dx=(x-cx)/(h*.54);
      if (Math.abs(dx)<1 && player.y+player.h>bedAt(cx)-h*(.91-.48*dx*dx)) return finish("pit");
    }
  }

  // The shark picks one point, shows its teeth, and cannot turn mid-charge.
  // Breaking sight in kelp leaves it blinking at the empty water.
  function hunt(e) {
    if (!near(e,1.15)) return;
    const dx=xMid()-e.x, dy=yMid()-e.y;
    // In the last stretch, Mom's bubbles send the patrol diving for cover.
    if (shared.sea.riding && dx>-515 && dx<138) {
      if (!e.diving) burst(e.x,e.y-15);
      e.diving=true;
      e.alert=e.dash=0;
      e.dizzy=28;
      e.y=toward(e.y,Math.min(bedAt(e.x)-90,wake(e.x)+175),5);
      return;
    }
    e.diving=false;
    if (e.alert) {
      if (player.hidden) {
        e.alert=0;
        e.dizzy=88;
      } else if (--e.alert===0) e.dash=54;
    } else if (e.dash) {
      const t=1-(--e.dash)/54;
      e.x=mix(e.startX,e.targetX,t);
      e.y=mix(e.startY,e.targetY,t);
      if (!e.dash) e.dizzy=82;
    } else if (e.dizzy) {
      e.dizzy--;
    } else {
      if (e.x<=e.min) e.facing=1;
      if (e.x>=e.max) e.facing=-1;
      e.x+=1.32*e.facing;
      e.y=toward(e.y,e.base+sin(tickCount*.025+e.homeX)*63,1.65);
      if (!player.hidden && Math.abs(dx)<338 && Math.abs(dy)<158 && clearLine(e.x,e.y,xMid(),yMid())) {
        e.facing=dx>0 ? 1 : -1;
        e.startX=e.x;
        e.startY=e.y;
        e.targetX=clamp(xMid()+e.facing*64,e.min,e.max);
        e.targetY=clamp(yMid(),e.base-105,e.base+106);
        e.alert=49;
      }
    }
    if (!player.hidden && !e.dizzy && !e.alert &&
        Math.hypot((xMid()-e.x-e.facing*15)/74,(yMid()-e.y)/42)<1) finish("bitten");
  }

  const sharkFrames=[[12,99,600,438],[635,104,619,425],[4,729,622,430],[641,666,613,503]];
  function shark(e,v) {
    if (!near(e,1)) return;
    const x=e.x-v.x, y=e.y;
    if (e.alert) {
      ctx.save();
      ctx.setLineDash([4,9]);
      line(x,y,e.targetX-v.x,e.targetY,"#ffeba1",2.5);
      ctx.restore();
      warning(x,y-76);
    }
    const pose=e.dizzy ? 3 : e.alert || e.dash ? 2 : Math.floor(tickCount/14)%2;
    const tilt=e.dash ? Math.atan2(e.targetY-e.startY,Math.abs(e.targetX-e.startX))*.62 : 0;
    sprite("shark",sharkFrames[pose],x,y-(e.dizzy ? 9 : 0),172,e.dizzy ? 123 : 106,e.facing<0,tilt);
  }

  const creatures={
    reefShark: {
      w:146,h:70,
      setup(e,spot) {
        e.min=spot[3]; e.max=spot[4]; e.base=e.y; e.facing=-1;
      },
      tick:hunt, paint:shark
    },
    reefCrab: {
      w:54,h:40,
      setup(e,spot) { e.min=spot[3]; e.max=spot[4]; },
      tick(e) {
        if (e.x<e.min || e.x>e.max) e.facing*=-1;
        e.x+=e.facing*1.2;
        e.y=bedAt(e.x)-20;
        if (!player.hidden && Math.abs(e.x-xMid())<41 && Math.abs(e.y-yMid())<34) finish("caught");
      },
      paint(e,v) {
        const arms=Math.abs(xMid()-e.x)<140;
        sprite("wildlife",arms ? [421,460,427,330] : [0,506,419,280],
          e.x-v.x,e.y-(arms ? 6 : 0),71,arms ? 54 : 45,e.facing<0,sin(tickCount*.4)*.05);
      }
    }
  };

  // All sprite anchors below are centres. The turtle frames continue the Beach poses.
  function sprite(sheet,crop,x,y,w,h,flip=false,angle=0) {
    ctx.save();
    ctx.translate(x,y);
    if (flip) ctx.scale(-1,1);
    ctx.rotate(angle);
    ctx.drawImage(shared.sea.art[sheet],...crop,-w/2,-h/2,w,h);
    ctx.restore();
  }

  function oval(x,y,rx,ry,color,stroke,width=1) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,2*PI);
    ctx.fillStyle=color; ctx.fill();
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(); }
  }
  function line(x,y,x1,y1,color,w) {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x1,y1);
    ctx.strokeStyle=color; ctx.lineWidth=w; ctx.stroke();
  }
  function panel(x,y,w,h,r,color,stroke,width=2) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(); }
  }
  function label(word,x,y,size,ink="#fff3cb") {
    ctx.fillStyle=ink; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="900 "+size+"px sans-serif"; ctx.fillText(word,x,y);
  }
  function warning(x,y) {
    const r=12+sin(tickCount*.34)*1.4;
    oval(x,y,r,r,"#b92349","#fff7bb",2);
    label("!",x,y+1,19);
  }

  function glow(x,y,r,rgb,alpha) {
    ctx.save();
    halo(x,y,r,rgb,alpha);
    ctx.restore();
  }
  function shine(x,y,r) {
    ctx.save(); glint(x,y,r,"#fffbe2",.92); ctx.restore();
  }

  const reef={kelp:[20,9,480,593],fan:[502,14,746,583],lamp:[7,662,546,550],sting:[563,624,691,600]};
  function plant(name,x,y,h,flip=false,tilt=0) {
    const frame=reef[name];
    sprite("reef",frame,x,y-h/2,h*frame[2]/frame[3],h,flip,tilt);
  }

  // Three layers of reef. The warm sandy rim alone marks the swimming boundary.
  function lagoon(v) {
    const s=shared.sea, progress=v.x/(collision.width-v.w);
    ctx.drawImage(s.art.lagoon,(2172-v.w)*progress,0,v.w,724,0,0,v.w,v.h);
    const deep=ease((xMid()-4080)/950)*ease((6670-xMid())/1020);
    const dusk=ease((xMid()-7690)/1720);
    ctx.fillStyle="rgba(13,14,76,"+(.67*deep+.47*dusk)+")";
    ctx.fillRect(0,0,v.w,v.h);
    for (let i=0;i<16;i++) {
      const x=wrap(i*351-v.x*.46,16*351)-175;
      if (x < -200 || x > v.w+200) continue;
      ctx.globalAlpha=.26;
      const h=170+sin(i*92)*83;
      plant(i%2 ? "fan" : "lamp",x,658,h,i%3===0);
    }
    ctx.globalAlpha=1;
    // Little flank flashes in the water column.
    for (let i=0;i<42;i++) {
      const x=wrap(813*i+tickCount*.45-v.x*.34,1280)-100;
      const y=98+(i*43)%250+sin(i+tickCount*.036)*8;
      const r=sin(1.7*i+tickCount*.044)*2+4;
      oval(x,y,r,r*.38,"#02529657");
      line(x-r*1.7,y-1,x-r,y,"#4dd4ec80",2);
    }
    for (let i=0; i<8; i++) {
      const x=wrap(i*372-v.x*.14+sin(i+tickCount*.01)*38,1500)-290;
      const g=ctx.createLinearGradient(0,0,0,580);
      g.addColorStop(0,"#b4ffff29"); g.addColorStop(1,"#49fff500");
      ctx.fillStyle=g;
      ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+20,0); ctx.lineTo(x-54,580);
      ctx.lineTo(x-210,580); ctx.fill();
    }
    if (dusk) glow(level.rescue.surface+211-v.x,47,540,"154,255,194",dusk*.92);
  }

  function garden(v) {
    const s=shared.sea;
    const inView=x=>x>=v.x-260 && x<v.x+v.w+260;
    for (let i=0; i<50; i++) {
      const x=78+i*196+sin(43*i)*55;
      if (!inView(x)) continue;
      const h=71+58*chance(27+i);
      const blue=x>4750 && x<6250 || i%3===1;
      if (blue) glow(x,bedAt(x)-53,122,"96,189,255",.37);
      plant(blue ? "lamp" : "fan",x,bedAt(x)+36,h,i%2===1);
    }
    // Pendants growing down from the dark ceiling and roots over the exit.
    for (let x=4820;x<=5650;x+=120) {
      if (!inView(x)) continue;
      let y=0;
      while (mapSolidAt(x,y)) y++;
      plant("lamp",x,y+77,122,x%240===20,PI);
    }
    if (v.x+v.w>8900) {
      for (const x of [9060,9150,9635,9730]) plant("kelp",x,150,185,x>9600,PI);
      for(let j=0;j<36;j++) {
        const x=9430+sin(j*37)*156, y=415-wrap(tickCount*1.8+j*79,400);
        oval(x,y,2+j%5,2+j%5,"#e5ffff33","#ffffffa6");
      }
    }
    if (inView(s.keeper.x)) for (const d of [-1,1]) {
      const x=s.keeper.x+d*93;
      plant("kelp",x,bedAt(x)+14,d<0?132:164,d>0,.07*sin(tickCount*.046+d));
    }
    for (const k of s.kelp) {
      if (!inView(k)) continue;
      const y=bedAt(k);
      plant("kelp",k-31,y+12,192,false,.05*sin(tickCount*.035+k));
      plant("kelp",k+38,y+11,167,true,.07*sin(tickCount*.034+k));
      if (s.cover===k) glow(k,y-74,110,"95,255,190",.7);
    }
    ctx.drawImage(artImage,v.x,0,v.w,v.h,v.x,0,v.w,v.h);
    for (const [x,h] of level.rescue.stings) {
      if (!inView(x)) continue;
      glow(x,bedAt(x)-50,h,"246,65,131",.58);
      plant("sting",x,bedAt(x)+15,h+sin(tickCount*.069+x)*5,false,.04*sin(tickCount*.05));
    }
    for (let i=0;i<74;i++) {
      const x=i*133;
      if (!inView(x)) continue;
      const y=bedAt(x)+30+i%3*11;
      sprite("wildlife",i%3 ? [831,844,423,385] : [415,833,411,399],x,y,29,26,false,i*.87);
    }
  }

  // Cast brass, enamel and the same grappler stencil as the Ruby Mine carts.
  const navy="#142441", brass="#ffbd52", wine="#872e41";
  function badge(x,y,scale=1) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(scale,scale);
    panel(-128,-24,256,48,10,"#541e34","#ffc56b",3);
    drawGrabwellPlate(-91,0,1.86);
    ctx.font="900 27px sans-serif";
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#fff2c2";
    ctx.fillText("GRABWELL",29,2);
    for(const a of [-119,119]) for(const b of [-15,15]) oval(a,b,2,2,brass);
    ctx.restore();
  }
  function cable(x1,y1,x2,y2) {
    line(x1,y1,x2,y2,navy,7);
    line(x1-1,y1,x2-1,y2,"#bd6740",4);
    line(x1-2,y1,x2-2,y2,"#ffcf7b",1.8);
  }
  function pulley(x,y,r) {
    oval(x,y,r,r,wine,navy,3);
    oval(x,y,r*.75,r*.75,"#374968",brass,2);
    oval(x,y,r*.33,r*.33,"#ffda73",navy,2);
  }
  function mesh(x,y,w,h,step,color) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    for(let k=-h;k<w+h;k+=step) {
      line(x+k,y,x+k+h,y+h,color,2);
      line(x+k,y,x+k-h,y+h,color,2);
    }
    ctx.restore();
  }
  function net(x,bottom) {
    const y=bottom-25;
    mesh(x-67,0,134,y,31,"#15365dcd");
    for(const dx of [-67,67]) cable(x+dx,0,x+dx,y);
    panel(x-76,y-4,152,24,8,wine,navy,3);
    for (let i=-2;i<=2;i++) {
      line(x+i*22-4,y+13,x+i*22+4,y+2,brass,8);
    }
    drawGrabwellPlate(x,y+8,1.56);
    for(const side of [-1,1]) {
      const at=x+side*65;
      glow(at,y+8,36,"255,76,31",.65);
      oval(at,y+8,6,6,"#ff6235","#ffefbd",2);
    }
  }

  const poses=[[70,150,530,369],[730,213,434,305],[33,696,573,390],[676,700,560,445]];
  function turtle(x,y,w,flip,pose) {
    const frame=poses[pose ?? (2+Math.floor(tickCount/17)%2)];
    sprite("turtles",frame,x,y+sin(tickCount*.085+x*.05)*3,w,w*frame[3]/frame[2],flip,.065*sin(tickCount*.071));
  }

  function family() {
    const s=shared.sea, t=s.age;
    const grab=s.scene==="grab", hug=s.scene==="hug";
    const snared=s.captured && s.freed<2;
    const mx=snared ? s.ship : s.mom.x;
    const slack=s.freed && !hug ? (s.scene==="slack" ? ease(t/25) : 1) : 0;
    const my=snared ? 219+24*slack+sin(tickCount*.055)*4 : s.mom.y;
    if (grab || snared || hug) {
      // The trawler enters above the family. The first rope snaps and the
      // basket lists. The second release pulls both halves apart.
      const sx=s.ship, sy=sin(tickCount*.043)*3;
      const dip=grab ? ease((t-58)/52) : 1;
      const cy=grab ? mix(-88,my,dip) : my;
      const open=grab ? 1-ease((t-108)/19) : hug ? ease(t/43) : 0;
      if (!hug || t<47) {
        ctx.save();
        ctx.translate(mx,cy);
        ctx.rotate(slack*.12);
        for(const dir of [-1,1]) {
          const dx=dir*(90+105*open);
          if (dir>0 || !s.freed) cable(dx,-49,sx-mx+dir*108,99+sy-cy);
          else if (!hug) cable(dx,-49,dx-26,-72);
          cable(dx,-49,dx,53);
          line(dx,-49,dx-dir*90,-49,navy,5);
          line(dx,53,dx-dir*90,53,navy,6);
          line(dx,50,dx-dir*90,50,brass,3);
          pulley(dx,-49,10);
        }
        ctx.restore();
      }
      ctx.drawImage(s.art.trawler,sx-322,sy-90,644,207);
      badge(sx,sy+54,.96);
      for(const side of [-1,1]) pulley(sx+side*108,sy+107,14);
    }
    const pose=grab && t>=111 && t<171 ? 1 : snared ? 0 : undefined;
    turtle(mx,my,136,hug || snared || (grab && t>=63) || (!s.freed && xMid()<480),pose);
    if (snared || (grab && t>=108) || (hug && t<43)) {
      ctx.save();
      ctx.translate(mx,my);
      ctx.rotate(slack*.12);
      const gap=hug ? 105*ease(t/43) : grab ? 105*(1-ease((t-108)/19)) : 0;
      for (const dir of [-1,1]) {
        mesh(dir*gap+(dir<0 ? -90 : 0),-47,90,96,39,"#1b294da1");
      }
      ctx.restore();
    }
    const kid=s.child;
    const tuck=(!s.captured && !grab && kid.y>498) ||
      (s.cover && s.captured && active() && s.pipe===0 && s.cover!==active().kelp);
    turtle(kid.x,kid.y,61,grab && t>148 || s.pipe===1,tuck ? 1 : undefined);
    if (grab && t>114 && t<184) warning(kid.x,kid.y-47);
    if (hug && t>76 && t<192) {
      for (const side of [-1,0,1]) {
        const k=ease((t-76-Math.abs(side)*19)/62);
        ctx.save();
        ctx.globalAlpha=k*(1-ease((t-164)/28));
        ctx.translate(mx-55+side*34,245-36*k);
        ctx.scale(side ? .74 : 1.28,side ? .74 : 1.28);
        ctx.beginPath(); ctx.moveTo(0,12);
        ctx.bezierCurveTo(-30,-6,-11,-22,0,-9); ctx.bezierCurveTo(11,-22,30,-6,0,12);
        ctx.fillStyle="#fa4471"; ctx.fill(); ctx.strokeStyle="#ffefc6"; ctx.lineWidth=2; ctx.stroke();
        ctx.restore();
      }
    }
  }

  function searchlight(w) {
    const s=shared.sea;
    const {x,y,tx,ty,wide}=lamp(w);
    if (s.pipe<1) {
      const g=ctx.createLinearGradient(x,y,tx,ty);
      const alarm=s.exposure>12;
      g.addColorStop(0,alarm ? "#ff7677d9" : "#fff7a9eb");
      g.addColorStop(1,alarm ? "#ff214c61" : "#ffe66e4d");
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(tx-wide,ty);
      ctx.lineTo(tx+wide,ty); ctx.closePath(); ctx.fillStyle=g; ctx.fill();
      oval(tx,ty,wide,10,alarm ? "#f32c58a6" : "#fff49ca6");
    }
    cable(x,0,x,y-10);
    panel(x-37,y-53,74,49,12,wine,navy,4);
    drawGrabwellPlate(x,y-31,1.65);
    panel(x-32,y-11,64,13,6,s.pipe===1 ? "#44ffcb" : "#fff6aa",navy);
    glow(x,y,60,"255,236,119",s.pipe===1 ? .12 : .79);
  }

  // A small clear pipe leads to the inside lever. Its indicator lights
  // follow the turtle, then the guard slides away from Momo's brass ring.
  function winch(w,index) {
    const s=shared.sea;
    const x=w.x, gate=x+82, y=ringY(w), entry=w.kelp+53;
    const released=s.freed>index;
    const current=w===active();
    const p=released ? 1 : current ? s.pipe : 0;
    const green="#56ffd9";
    const lifting=s.scene && index===s.freed-1;
    const depth=578*(released ? (lifting ? 1-ease(s.age/41) : 0) : 1);
    if (depth>25) net(gate+62,depth);
    if (current) searchlight(w);
    // The frame carries the load down to the foot of the winch.
    for (const dx of [-29,29]) cable(x+dx,585,x+dx,y);
    for (let i=0;i<4;i++) {
      const h=mix(y+46,466,i/4);
      line(x-28,h,x+28,h+29,navy,5);
      line(x-28,h,x+28,h+29,"#d38350",2);
    }
    panel(x-76,468,155,133,18,"#31334b",navy,5);
    panel(x-63,478,131,107,14,wine,"#c57646",3);
    badge(x,567,.44);
    for(let i=0;i<2;i++) oval(x+(i*2-1)*57,493,5,5,s.freed>i ? green : "#ff6179",navy,2);
    const left=entry-16;
    panel(left,490,x-left,51,12,"#175370",navy,4);
    panel(left,494,x-left,41,8,"#50cdda93","#96fbff",2);
    for(let i=0;i<=5;i++) {
      const at=mix(left+8,x-33,i/5);
      line(at,490,at,540,navy,7);
      line(at,490,at,540,"#bc7542",4);
      oval(at,548,4,4,p>i/6 ? green : "#783646",navy);
    }
    for (const cx of [entry,x]) {
      oval(cx,515,33,33,brass,navy,4);
      oval(cx,515,25,25,"#15344b",p===1 ? green : "#993247",3);
    }
    if (p<1) {
      for (let i=0;i<3;i++) {
        const dx=x-13+i*13;
        line(dx,495,dx,534-39*ease((p-.75)/.25),brass,4);
      }
    }
    // The latch, the swinging ring and the chain all meet at the same hub.
    pulley(x,y,47);
    if (!released && p===1) {
      // A pulse runs from the hatchling to Momo's half of the latch.
      // Follow the live height of the second ring as the winch bobs.
      const age=(tickCount-s.latchAt)%138;
      for(let i=0;i<6;i++){
        const f=(age-i*3)/34;
        if(f<0 || f>1) continue;
        const cy=mix(475,y+42,f);
        for(const side of [-1,1]){
          const cx=x+side*29;
          glow(cx,cy,20,"67,255,223",.65-i*.1);
          oval(cx,cy,5-i*.6,5-i*.6,i?green:"#ffffdb");
        }
      }
      const wave=(age-34)/39;
      if(wave>=0 && wave<1){
        ctx.save();ctx.globalAlpha=1-wave;
        const r=47+wave*32;
        oval(x,y,r,r,"transparent",green,4);
        ctx.restore();
      }
      glow(x,y,88,"255,223,92",.8);
      oval(x,y,35,35,"#1c4558",brass,10);
      oval(x,y,31,31,"#0c898480","#fff2a6",3);
      shine(x+26,y-25,10+4*sin(tickCount*.15));
      label("✦",x,y+2,28);
    } else if (!released) {
      panel(x-21,y-24,42,39,18,navy,brass,6);
      panel(x-29,y-7,58,32,7,brass,navy,3);
      oval(x,y+6,6,6,navy); line(x,y+9,x,y+17,navy,5);
    } else {
      oval(x,y,31,31,"#115c5e",green,4);
      line(x-15,y,x-4,y+13,green,6);
      line(x-5,y+12,x+17,y-14,green,6);
    }
    if (!released && current && p<1) {
      const k=w.kelp;
      const cy=bedAt(k)-208+sin(tickCount*.084)*6;
      for (let j=0;j<2;j++) {
        const z=cy+j*11;
        line(k-13,z,k,z+7,"#fff9b0",4); line(k,z+7,k+13,z,"#fff9b0",4);
      }
    }
  }

  function trail() {
    const s=shared.sea;
    const end=Math.min(s.mom.x,9470);
    for (let x=Math.max(level.rescue.winches[1].x-48,end-460); x<end; x+=13) {
      const phase=x+tickCount*.043;
      const y=wake(x);
      glow(x,y,61,"82,225,255",s.riding ? .17 : .1);
      for (let i=0;i<2;i++) {
        const dy=sin(phase*.36+i*37)*(43+i*18), r=4+sin(phase+i)*2.3;
        oval(x,y+dy,r,r,"#98ffff30","#dcffffbc",1.5);
      }
      if (cos(phase)>.9) shine(x,y+sin(phase*2)*24,5);
    }
    if (Crown.eligible()) {
      const {x,y}=trailLeaf();
      oval(x,y,24,24,"#a3ffff44","#faffff",1.8);
      Crown.marker(x,y,.7+.14*sin(tickCount*.05),18);
      shine(x-14,y-15,5);
    }
  }

  function landscape(v) {
    lagoon(v);
    ctx.save();
    ctx.translate(-v.x,0);
    ctx.lineCap="round"; ctx.lineJoin="round";
    garden(v);
    const s=shared.sea;
    for(const [x,bottom] of level.rescue.nets) if (Math.abs(x-xMid())<840) net(x,bottom);
    level.rescue.winches.forEach((w,i)=>{
      if (Math.abs(w.x-xMid())<1150) winch(w,i);
    });
    if (s.freed===2 && !s.scene) trail();
    family();
    ctx.restore();
  }

  function foreground(v) {
    ctx.save(); ctx.translate(-v.x,0);
    const s=shared.sea;
    for (const k of s.kelp) {
      if (Math.abs(k-xMid())>860) continue;
      const y=bedAt(k);
      ctx.globalAlpha=s.cover===k ? .73 : .9;
      for (const side of [-1,1]) plant("kelp",k+side*52,y+24,113,side===1,.09*sin(tickCount*.04+side));
      ctx.globalAlpha=1;
    }
    if (s.pipe>0 && active()) {
      const w=active();
      // A glass reflection passes over the passenger inside the pipe.
      line(w.kelp+68,501,w.x-24,501,"#d6ffff7a",3);
    }
    if (s.exposure>6) {
      const x=xMid(),y=player.y-26;
      warning(x,y);
      ctx.beginPath(); ctx.arc(x,y,18,-PI/2,-PI/2+2*PI*s.exposure/60);
      ctx.strokeStyle="#ff4966"; ctx.lineWidth=4; ctx.stroke();
    }
    if (s.cover || s.riding) {
      // The air pocket encloses the stripes and replaces the exposed tell.
      oval(xMid(),yMid(),32,32,"#86fff91f","#bcfff5d9",2);
      shine(xMid()-23,yMid()-21,6);
    }
    ctx.restore();
  }

  function cues() {
    const s=shared.sea;
    if (s.scene) {
      const h=26*ease(s.age/18);
      ctx.fillStyle="#101a32";
      ctx.fillRect(0,0,VIEW_W,h); ctx.fillRect(0,VIEW_H-h,VIEW_W,h);
      return;
    }
    if (!s.retry && tickCount<94) {
      ctx.save();
      ctx.globalAlpha=ease(tickCount/20)*ease((94-tickCount)/25);
      ctx.shadowColor="#083b67";ctx.shadowBlur=7;ctx.shadowOffsetY=3;
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="bold 40px Georgia";ctx.fillStyle="#fff9df";
      ctx.fillText(level.name,VIEW_W/2,93);
      ctx.restore();
    }
  }
  return {load,begin,creatures,swim,bowAngle,story,step,landscape,foreground,cues};
})();
