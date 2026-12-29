// The spirits of Hidden Jungle. Keep the seed, the tiger's mark and the
// doorway in the same visual language. A rebuff never costs a life.
const Jungle = (() => {
  const {sin, cos, PI} = Math;
  const mix = (a,b,t) => a+(b-a)*t;
  function ease(t) {
    t=clamp(t,0,1);
    return t*t*(3-2*t);
  }
  const cx = () => player.x+player.w/2;
  const feet = () => player.y+player.h;
  const route = () => level.sanctuary;
  const state = () => shared.jungle;
  const inPool = () => ["fall","swim"].includes(state().phase);
  const boughX = i => route().boughs[i][0]+route().boughs[i][2]/2;
  const still = () => !keys.up && !keys.right && !keys.left;

  async function load() {
    const paths = {
      kelp:"jungle/kelp.webp", dawn:"jungle/dawn.webp", plants:"jungle/plants.webp",
      tiger:"jungle/tiger.webp", giant:"jungle/guardian.webp", door:"jungle/arch.webp",
      village:"leaf/village.webp", mum:"leaf/mother.webp",
      turtles:"beach/turtles.webp", weed:"sea/reef.webp", scuba:momoSheetPath("scuba")
    };
    paths.skimmer="fall/momo.webp";
    for (let i=1;i<=8;i++) paths["rookie"+i]="sprites/rookie_r."+i+".png";
    const entries=await Promise.all(Object.entries(paths).map(async ([key,path])=>[key,await loadImage("art/"+path)]));
    return Object.fromEntries(entries);
  }

  function begin(art,retry) {
    const save=retry && savedSpot?.jungle;
    const fall=cameFrom==="falling" && !retry;
    const s=shared.jungle={
      art, plain:momoSheet, phase:save ? "walk" : fall ? "fall" : "swim",
      age:0, leaves:0, bow:0, pulse:0, slipped:false, waveMet:false, greeted:false,
      guardPassed:false, memories:0, revealed:false, rest:-1, flight:false, echo:0,
      path:false, release:0, x:0, y:0, grace:0, jumpBuffer:0, ...save
    };
    if (fall) {
      s.pads=[320,695,route().lotus];
      skip(s);
    }
    if (s.phase==="swim" && cameFrom==="sea") momoSheet=art.scuba;
    level.water=s.phase==="swim";
    jumpHeld=false;
    if (level.water) burst(cx(),feet()-40);
    camera(true);
  }

  // Save narrative progress as well as the last sure footing. A missed jump
  // uses the same perch, with the spirit carrying Momo back in view.
  function remember(x,y,rest=-1) {
    const s=state();
    s.rest=rest;
    const {leaves,greeted,guardPassed,memories,revealed,path}=s;
    savedSpot={level:levelId,spot:[x,x-player.w/2,y-player.h],
      jungle:{leaves,greeted,guardPassed,memories,revealed,path,rest}};
  }
  function floor(x,y) {
    return route().boughs.some(([left,top,w],i)=>x>=left && x<left+w &&
      y>=top && y<top+2 && (i!==route().hiddenBough || state().path));
  }
  function place(x,y) {
    player.x=x-player.w/2;
    player.y=y-player.h;
    player.downwardForce=player.jumpHeight=player.speed=0;
  }
  function phase(name) {
    const s=state();
    s.phase=name;
    s.startX=cx();
    s.startY=feet();
    s.age=s.bow=s.grace=s.jumpBuffer=0;
    player.hidden=false;
    player.speed=player.jumpHeight=player.downwardForce=0;
    jumpHeld=keys.up;
  }
  function burst(x,y,color="#fff4a8") {
    for(let i=0;i<22;i++) {
      const a=i*2.4, speed=1.2+i%6*.46;
      addEffect(level.water && i%2 ? "bubble" : "sparkle",x,y,cos(a)*speed,sin(a)*speed-1,3+i%5,color);
    }
  }

  // The same three little notes travel from the water to the giant's crown.
  let chimes;
  const melody=[523.25,659.25,783.99,1046.5,1318.5];
  function sing(...notes) {
    if (!window.AudioContext) return;
    chimes ||= new AudioContext();
    if (chimes.state==="suspended") chimes.resume().catch(()=>{});
    notes.forEach((note,i)=>{
      const start=chimes.currentTime+i*.145;
      const voice=chimes.createOscillator(), volume=chimes.createGain();
      voice.frequency.value=melody[note];
      volume.gain.setValueAtTime(0,start);
      volume.gain.linearRampToValueAtTime(.072,start+.016);
      volume.gain.exponentialRampToValueAtTime(.0001,start+1.18);
      voice.connect(volume).connect(chimes.destination);
      voice.start(start); voice.stop(start+1.2);
    });
  }

  // Two ribbons of kelp. Use exactly the opening shown between the fronds.
  function opening([x,y,sway,offset]) {
    return x+sway*sin(tickCount*.023+offset);
  }
  // The sky route plays the three notes from above. One pillow, two
  // skips, then the same shore leap as the swimmers.
  const impacts=[66,132,190];
  function skip(s) {
    const y=route().water, t=s.age;
    const i=impacts.indexOf(t);
    if (i>=0) {
      s.leaves++;
      burst(s.pads[i],y-23,"#bcfffa");
      if (i===2) sing(2,3);
      else sing(i);
    }
    if (!s.leaves) {
      const p=t/impacts[0];
      place(mix(126,s.pads[0],p),y-20-657*(1-p*p));
    } else {
      const j=s.leaves-1, dt=t-impacts[j];
      if (j===2 || dt<17) {
        place(s.pads[j],y-20+17*sin(PI*Math.min(1,dt/17)));
        if (dt===24) phase("shore");
      } else {
        const p=(dt-17)/(impacts[j+1]-impacts[j]-17);
        place(mix(s.pads[j],s.pads[j+1],p),y-20-(j?137:199)*sin(PI*p));
      }
    }
  }
  function swim() {
    const s=state(), r=route();
    const dir=Number(keys.right)-Number(keys.left);
    const y=feet()-28;
    const next=r.currents[s.leaves];
    const flow=next ? .83*sin(tickCount*.027)*ease((220-Math.abs(next[1]-y))/130) : 0;
    player.speed=dir*4.1+flow;
    if (dir) player.facing=dir;
    player.x=clamp(player.x+player.speed,12,r.bank-player.w);
    player.downwardForce=keys.up ? -3.8 : keys.down ? 3.8 : .65;
    let ny=y+player.downwardForce;
    if (next && ny<next[1]+28) {
      if (Math.abs(cx()-opening(next))>96) {
        ny=next[1]+28;
        player.downwardForce=0;
      } else {
        sing(s.leaves++);
        burst(cx(),next[1]);
      }
    }
    const bottom=s.leaves ? r.currents[s.leaves-1][1]+28 : collision.height-74;
    ny=clamp(ny,r.water+32,bottom);
    player.y=ny-player.h/2;
    if (s.leaves===2 && ny<r.water+92 && Math.abs(cx()-r.lotus)<100) {
      s.leaves=3;
      phase("shore");
      burst(cx(),r.water+10);
      sing(2,3);
    }
  }

  // The watcher's call ripples out from its paws. Bow through the light.
  const waveX = () => route().watch[1]-Math.max(0,state().pulse-47)*7.6;
  function turnBack(x) {
    const s=state();
    phase("wind");
    s.back=x;
    s.pulse=0;
    burst(cx(),feet()-28,"#96fffc");
    sing(2,0);
  }
  function clearing() {
    const r=route(), s=state(), x=cx();
    if (!s.greeted) {
      if (x>r.greeting+109) return turnBack(r.greeting-80);
      s.bow=player.hidden && Math.abs(x-r.greeting)<86 ? s.bow+1 : 0;
      if (s.bow>=46) {
        phase("greet");
        burst(x,feet()-25);
        sing(0,1,2);
      }
      return;
    }
    if (s.guardPassed) return;
    const [left,right]=r.watch;
    if (x<left) { s.pulse=0; s.slipped=false; return; }
    if (++s.pulse>178) { s.pulse=1; s.slipped=false; }
    if (!s.slipped && s.pulse>47 && Math.abs(x-waveX())<54) {
      if (!player.hidden) return turnBack(Math.max(left-42,x-210));
      s.slipped=s.waveMet=true;
      burst(x,feet()-12,"#b6fffe");
      sing(1,2);
    }
    if (x>=right-48) {
      if (!s.waveMet) return turnBack(right-274);
      if (onGround(player)) {
        phase("escort");
        sing(0,1,2,3);
      } else player.x=Math.min(player.x,right-player.w);
    }
  }

  function memoryAt(i) {
    return route().memories.indexOf(i);
  }
  function crossing(grounded) {
    const r=route(), s=state();
    if (grounded) {
      const step=r.boughs.findIndex(([left,top,w])=>
        feet()===top && cx()>=left-player.w/2 && cx()<=left+w+player.w/2);
      if (step!==-1 && step!==s.rest) remember(boughX(step),feet(),step);
      if (step===-1 && feet()===r.water && (s.rest>=0 || cx()>3820 && savedSpot.spot[0]<3820))
        remember(3820,r.water);
      if (step===-1 && feet()===r.dais && s.rest!==r.boughs.length) {
        remember(r.altar-120,r.dais,r.boughs.length);
      }
    }
    const next=r.memories[s.memories];
    if (next!==undefined && s.rest===next) {
      const x=boughX(next);
      s.bow=player.hidden && Math.abs(cx()-x)<92 ? s.bow+1 : 0;
      if (s.bow>=31) {
        phase("vision");
        sing(0,1,2);
        return;
      }
    }
    // A sleeping bough has a bloom on its edge. The vision wakes it.
    if (next!==undefined) {
      const [left,,w]=r.boughs[next];
      player.x=Math.min(player.x,left+w-player.w);
    }
    const base=restHeight();
    if (!grounded && feet()>base+153) {
      phase("catch");
      sing(2,1);
      return;
    }
    if (cx()<r.shrine) return;
    if (s.revealed) {
      if (touchesKind(player,EXIT)) phase("home");
      return;
    }
    player.x=Math.min(player.x,r.altar+80-player.w/2);
    if (Math.abs(cx()-r.altar)<91 && player.hidden) {
      if (++s.bow>=50) {
        phase("known");
        sing(0,1,2);
      }
    } else s.bow=0;
  }

  function walkForest() {
    const s=state(), r=route();
    const jump=keys.up && !jumpHeld;
    const ground=onGround(player) && player.downwardForce>=0;
    if (ground) { s.flight=false; s.grace=6; }
    else if (s.grace) s.grace--;
    controlMomo();
    // Accept a tap a few frames either side of landing or leaving a limb.
    if (s.jumpBuffer>0) s.jumpBuffer--;
    if (jump && !ground && (!s.memories || s.flight)) s.jumpBuffer=7;
    if ((jump && s.grace>0) || (ground && s.jumpBuffer>0)) {
      s.grace=s.jumpBuffer=0;
      landLeap();
    } else if (!ground && jump && s.memories && !s.flight) {
      // A second tap calls the spirit under Momo's hooves once per jump.
      landLeap(140,21);
      player.squash=-.85;
      s.flight=true;
      s.echo=38;
      if (s.memories===r.memories.length && !s.path && cx()>boughX(r.memories.at(-1))) {
        s.path=true;
        burst(boughX(r.hiddenBough),r.boughs[r.hiddenBough][1],"#ffeca1");
      }
      s.pawX=cx(); s.pawY=feet();
      burst(cx(),feet(),"#95fff5");
      sing(3);
    }
    walk(player);
    if (player.y<12) { player.y=12; player.downwardForce=0; }
    const landed=onGround(player) && player.downwardForce>=0;
    if (landed) {
      player.y=Math.floor(player.y)+groundGap(player);
      player.downwardForce=0;
    }
    player.hidden=landed && keys.down && still();
    if (!s.guardPassed) clearing();
    else crossing(landed);
    if (cx()<r.bank+35) player.x=r.bank+35-player.w/2;
  }

  // Story beats have no active hazards. On the last lotus the player must
  // reverse the hiding gesture, and stand in full view of the great tiger.
  function story() {
    const s=state(), r=route(), t=s.age;
    const arc=(x,y,d,h)=>{
      const p=clamp(t/d,0,1);
      place(mix(s.startX,x,ease(p)),mix(s.startY,y,ease(p))-h*sin(PI*p));
      player.downwardForce=t<d/2 ? -1 : 1;
    };
    switch(s.phase) {
      case "shore":
        arc(1460,r.water,91,181);
        if (t===15) { level.water=false; momoSheet=s.plain; player.facing=1; }
        if (t===91) phase("warning");
        break;
      case "warning":
        if (t===93) { burst(1830,r.water-70); sing(2,0); }
        if (t===161) burst(1220,r.water,"#93eeff");
        if (t===224) { phase("recall"); sing(0,1); }
        break;
      case "recall":
        if(t===115) sing(2);
        if(t===195) {phase("walk");remember(1460,r.water);}
        break;
      case "greet":
        if (t>=83) {
          s.greeted=true;
          phase("walk");
          remember(r.greeting,r.water);
        }
        break;
      case "wind":
        arc(s.back,r.water,51,68);
        if (t>=51) {
          phase("walk");
        }
        break;
      case "escort":
        if (t>=81) {
          s.guardPassed=true;
          phase("walk");
          remember(cx(),r.water);
        }
        break;
      case "catch": {
        const [x,y]=savedSpot.spot.slice(1);
        arc(x+player.w/2,y+player.h,54,99);
        if (t===54) {
          phase("walk");
          s.flight=false;
        }
        break;
      }
      case "vision":
        if (t===91) sing(2,3);
        if (t>=249) {
          s.memories++;
          phase("walk");
          remember(boughX(s.rest),feet(),s.rest);
          burst(cx(),feet()-36);
          sing(1,2,3,4);
        }
        break;
      case "known":
        player.hidden=keys.down;
        if (t>88) s.release=!keys.down && still() ? s.release+1 : 0;
        if (s.release===88) { phase("bless"); sing(0,1,2,3,4); }
        break;
      case "bless":
        if (t===66) burst(cx(),feet()-44);
        if (t>=270) {
          s.revealed=true;
          phase("walk");
          remember(r.altar,r.dais,r.boughs.length);
        }
        break;
      case "home": {
        // Settle a jump through the arch onto the leaf at its threshold.
        const y=shared.crown.lower ? mix(s.startY,r.dais,ease(t/38)) : s.startY;
        place(mix(s.startX,r.doorway,ease(t/52)),y);
        Crown.touch(r.doorway,r.dais-18);
        if (t===93) finish("win");
        break;
      }
    }
  }

  function restHeight() {
    const r=route(), i=state().rest;
    return i<0 ? r.water : (r.boughs[i]?.[1] ?? r.dais);
  }

  function camera(initial) {
    const s=state();
    if (s.phase==="fall") {
      s.x=Math.max(0,cx()-436);
      s.y=route().water-476-207*(1-ease(s.age/70));
      return;
    }
    const water=inPool();
    const look=s.phase==="bless" ? ease((s.age-64)/81)*ease((266-s.age)/59) : 0;
    const left=["warning","recall"].includes(s.phase) ? 1100 : mix(cx()-(water ? 500 : 346),route().doorway-860,look);
    const top=water ? feet()-370 : restHeight()-505;
    const toX=clamp(left,0,collision.width-VIEW_W);
    const toY=clamp(top,0,collision.height-VIEW_H);
    s.x=initial ? toX : mix(s.x,toX,.13);
    s.y=initial ? toY : mix(s.y,toY,.1);
  }
  function tick() {
    const s=state();
    s.age++;
    if (s.echo>0) s.echo--;
    if (s.phase==="fall") skip(s);
    else if (s.phase==="swim") swim();
    else if (s.phase==="walk") walkForest();
    else story();
    camera(false);
    animateMomo();
    tickEffects();
  }

  // Drawing helpers use world positions. In the forest the moon stays behind
  // the trunks. Above the crowns the camera pans all the way to sunrise.
  const teal="77,255,237", gold="255,200,87", lilac="210,141,255";
  function light(x,y,r,rgb=gold,a=.62) {
    ctx.save(); halo(x,y,r,rgb,a*ctx.globalAlpha); ctx.restore();
  }
  function star(x,y,r,ink="#ffffce",a=1) {
    ctx.save(); glint(x,y,r,ink,a*ctx.globalAlpha); ctx.restore();
  }
  function oval(x,y,rx,ry,fill,rim,width=2) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,PI*2);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (rim) { ctx.strokeStyle=rim; ctx.lineWidth=width; ctx.stroke(); }
  }
  function path(color,width,points) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath(); ctx.moveTo(points[0],points[1]);
    if (points.length===4) ctx.lineTo(points[2],points[3]);
    else ctx.bezierCurveTo(...points.slice(2));
    ctx.stroke();
  }
  function sprite(image,frame,x,y,w,h,flip=false,tilt=0) {
    ctx.save();
    ctx.translate(x,y);
    if (flip) ctx.scale(-1,1);
    ctx.rotate(tilt);
    ctx.drawImage(image,...frame,-w/2,-h/2,w,h);
    ctx.restore();
  }
  const plants={
    limb:[1,140,614,400], crown:[637,125,617,429],
    orchid:[3,670,610,525], lotus:[636,705,600,482]
  };
  function plant(type,x,base,w,flip=false) {
    const frame=plants[type], h=w*frame[3]/frame[2];
    sprite(state().art.plants,frame,x,base-h/2,w,h,flip);
  }
  function crest(x,y,scale=1,count=3) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(scale,scale);
    ctx.lineCap="round";
    if(!shared.crown.lower) {
      light(0,0,56,lilac,.57);
      for(let i=0;i<3;i++) Crown.prism(ctx,(i-1)*14,i===1?-5:5,i===1?17:12,(i-1)*.72,i!==1 || i>=count);
      ctx.restore();return;
    }
    light(0,0,56,gold,.45);
    path("#ffe799",2,[0,19,0,-1]);
    for (let i=0;i<3;i++) {
      ctx.save();
      ctx.translate(0,i===1 ? -1 : 9);
      ctx.rotate((i-1)*.91);
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.bezierCurveTo(-8,-6,-5,-14,0,-20);
      ctx.bezierCurveTo(5,-14,8,-6,0,0);
      ctx.fillStyle=i<count ? "#ffcf50" : "#275567";
      ctx.fill(); ctx.strokeStyle=i<count ? "#fffbcb" : "#a5e4cf";
      ctx.lineWidth=1.7; ctx.stroke();
      if (i<count) path("#fff8b2",1.6,[0,0,0,-12]);
      ctx.restore();
    }
    ctx.restore();
  }
  function sky(v) {
    const s=state();
    const height=ease((620-v.y)/584);
    ctx.drawImage(artImage,(2172-v.w)*clamp((v.x-480)/3460,0,1),0,v.w,724,0,0,v.w,675);
    if (height>0) {
      ctx.globalAlpha=height;
      ctx.drawImage(s.art.dawn,(2172-v.w)*clamp((v.x-4390)/3830,0,1),0,v.w,724,0,0,v.w,675);
      ctx.globalAlpha=1;
    }
    // Trails of fireflies and slowly falling Leaf Day petals.
    for (let i=0;i<63;i++) {
      const d=i%2 ? .47 : .79;
      const x=wrap(i*497-v.x*d+sin(i+tickCount*.021)*19,v.w+80)-40;
      const y=wrap(i*301-v.y*d+tickCount*(i%4===1 ? .36 : -.16),760)-40;
      const a=.52+.43*sin(i*7+tickCount*.043);
      if (i%4===1) {
        ctx.save(); ctx.translate(x,y); ctx.rotate(i+tickCount*.035);
        oval(0,0,5,1.2+1.1*cos(i+tickCount*.057),height>.5 ? "#ffcf97df" : "#acf790d6");
        ctx.restore();
      } else {
        light(x,y,18,i%3 ? gold : teal,a*.7);
        star(x,y,i%4+2,i%3 ? "#fffeba" : "#befffc",a);
      }
    }
  }

  function ribbon(row,index) {
    const s=state(), x=opening(row), y=row[1], done=index<s.leaves;
    const phase=tickCount*.044+index;
    // Two live kelp stems frame the gap. The glints run towards its centre.
    for (const side of [-1,1]) {
      const end=x+side*119, start=side<0 ? -10 : route().bank+10;
      const bob=i=>y+12*sin(i*.018+phase);
      const control=[start,bob(start),mix(start,end,.33),y-45,mix(start,end,.7),y+33,end,y];
      path("#071f4e",15,control); path("#017369",11,control); path("#8ce293",3,control);
      for (let i=0;i<Math.abs(start-end);i+=30) {
        const ax=end+side*i;
        ctx.save();
        const u=(ax-start)/(end-start), a=1-u;
        const ay=a*a*a*bob(start)+3*a*a*u*(y-45)+3*a*u*u*(y+33)+u*u*u*y;
        ctx.translate(ax,ay);
        ctx.rotate((side<0 ? -.84 : .84)+.17*sin(i+phase)+((i/30)%2 ? PI : 0));
        ctx.beginPath(); ctx.moveTo(0,0);
        ctx.bezierCurveTo(-23,-15,2,-40,1,-58);
        ctx.bezierCurveTo(9,-34,18,-22,0,0);
        ctx.fillStyle=i%4 ? "#067479" : "#109786";
        ctx.fill(); ctx.strokeStyle="#003e5e"; ctx.lineWidth=3; ctx.stroke();
        path("#8dda92",1.8,[0,-4,0,-35]);
        ctx.restore();
      }
      light(end,y,54,teal);
      plant("lotus",end,y+21,76,side>0);
      for (let k=0;k<4;k++) {
        const p=wrap(tickCount*1.65+k*41,164);
        star(end+side*(164-p),y+sin(p*.045)*9,6,"#ffffbc",sin(PI*p/164));
      }
    }
    if (!done) {
      light(x,y,83,gold,.45);
      oval(x,y,31,31,"#093d5aaf","#fff3a2",2.5);
      crest(x,y,.98,index+1);
      star(x+20,y-22,8+sin(tickCount*.12)*3);
    }
  }

  function pool(v) {
    const s=state(), r=route(), y=r.water;
    const h=collision.height-y;
    ctx.drawImage(s.art.kelp,52,0,1460,724,0,y,r.bank,h);
    for (let i=0;i<70;i++) {
      const x=wrap(i*306+sin(tickCount*.026+i)*18,r.bank);
      const by=y+wrap(i*179-tickCount*(.72+i%4*.35),h);
      const size=i%6+1;
      oval(x,by,size,size,"#c9ffff25","#cfffff88",1);
      star(x-2,by-2,size*.4);
    }
    for (const [i,row] of r.currents.entries()) {
      if (Math.abs(row[1]-v.y-338)<430) ribbon(row,i);
    }
    for (const [x,base,size] of [[42,2140,342],[171,2207,250],[1160,2223,340],[1300,2150,510],[1280,1810,312]]) {
      sprite(s.art.weed,[20,9,480,593],x,base-size/2,size*.8,size,x>700,.07*sin(tickCount*.034+x));
    }
    if (cameFrom==="sea" && !s.greeted) {
      const mom=[33,696,573,390], kid=[676,700,560,445];
      const rise=30*sin(tickCount*.021);
      sprite(s.art.turtles,mom,420+rise,2010+rise,121,83,true,-.17);
      sprite(s.art.turtles,kid,531+rise,1994-rise,62,49,true,-.2);
    }
    for(let i=0;i<19;i++) {
      const x=i*74+sin(i+tickCount*.04)*12;
      oval(x,y,61,4+3*cos(i+tickCount*.07),"#ffffff6e","#a5fff7",1.7);
    }
    if (s.pads) {
      s.pads.forEach((x,i)=>{
        const t=tickCount-impacts[i], u=t/36;
        const dip=17*sin(PI*clamp(t/17,0,1));
        light(x,y,128,t<0 ? teal : gold,.76);
        plant("lotus",x,y+52+dip,150,i===1);
        if (u<0 || u>1) return;
        oval(x,y,50+110*u,6+9*u,null,"#c4ffff",4*(1-u));
        for (let k=-7;k<=7;k++) {
          const h=44+60*cos(k*8)**2;
          oval(x+k*(6+18*u),y-h*4*u*(1-u),3,5,"#ceffff");
        }
      });
    } else {
      light(r.lotus,y-11,128,gold,.8);
      plant("lotus",r.lotus,y+26,169);
      if (s.leaves===2) crest(r.lotus,y+58,1.3);
    }
    for(let i=0;i<8;i++) {
      const a=tickCount*.024+i*.9;
      star(r.lotus+cos(a)*78,y-40+sin(a)*36,5);
    }
  }

  function bank(left,right,top,v,canopy) {
    const start=Math.max(left,v.x-1);
    const g=ctx.createLinearGradient(0,top,0,top+247);
    g.addColorStop(0,"#0e433d"); g.addColorStop(.6,"#092742"); g.addColorStop(1,"#101b35");
    ctx.fillStyle=g;
    ctx.fillRect(start,top,right-start,collision.height-top);
    // The wider camera sees the submerged edge of the bank. Continue
    // the kelp down its face, leaving the waterline and currents clear.
    if(!canopy && v.x<left+380 && v.y+v.h>top+190) {
      const wall=ctx.createLinearGradient(left,0,left+350,0);
      wall.addColorStop(0,"#126375");wall.addColorStop(1,"#101b3500");
      ctx.fillStyle=wall;
      ctx.fillRect(left,top+190,350,collision.height-top-190);
      for(let i=0;i<5;i++) {
        const y=collision.height-i*155;
        if(y<v.y || y-380>v.y+v.h) continue;
        sprite(state().art.weed,[20,9,480,593],left+55+(i%2)*72,y-112,284,350,i%2===1,.1*sin(tickCount*.022+i));
      }
    }
    const n=Math.ceil((right-left)/353), w=(right-left)/n;
    for (let i=0;i<n;i++) {
      const x=left+(i+.5)*w;
      if (x<v.x-280 || x>v.x+v.w+280) continue;
      const h=110+94*(.5+.5*cos(22*i));
      plant("orchid",x+36*sin(i*63),top+20,h,i%2===0);
      const frame=plants[canopy || i%3===1 ? "crown" : "limb"];
      const width=w+35, height=width*frame[3]/frame[2];
      sprite(state().art.plants,frame,x,top+height/2-(canopy || i%3===1 ? 69 : 60)*width/frame[2],width,height,i%2===1);
    }
    for(let i=0;i<34;i++) {
      const x=left+(right-left)*i/34;
      if (x<v.x-90 || x>v.x+v.w+100) continue;
      plant("orchid",x,top+215+i%4*23,84+56*cos(i*23),i%3===0);
    }
  }

  function blossom(x,y,progress=0,ready=false) {
    light(x,y-18,98,ready ? teal : gold,.65);
    plant("lotus",x,y+30,116);
    oval(x,y+1,80,11,"#ffec8650","#ffef98",2);
    if (ready) return;
    const cy=y-122+5*sin(tickCount*.06);
    light(x,cy,48);
    oval(x,cy,26,26,"#153351dd","#fff5b1");
    path("#fff9c7",3,[x,cy-10,x,cy+10]);
    path("#fff9c7",3,[x-10,cy,x,cy+10]);
    path("#fff9c7",3,[x+10,cy,x,cy+10]);
    if (progress>0) {
      ctx.beginPath(); ctx.arc(x,cy,32,-PI/2,PI*2*progress-PI/2);
      ctx.strokeStyle="#72fff2"; ctx.lineWidth=6; ctx.stroke();
    }
  }

  function branches(v) {
    const s=state(), r=route();
    for (const [i,[left,y,w]] of r.boughs.entries()) {
      if (left>v.x+1150 || left+w<v.x-70) continue;
      const x=left+w/2;
      const hidden=i===r.hiddenBough && !s.path;
      const frame=plants[i%2 ? "crown" : "limb"];
      const width=w*1.07, h=width*frame[3]/frame[2];
      ctx.save();
      if (hidden) ctx.globalAlpha=.23;
      sprite(s.art.plants,frame,x,y+h/2-width*(i%2 ? 72 : 60)/frame[2],width,h,i%3===1);
      ctx.restore();
      if (hidden) {
        for (let j=0;j<13;j++) star(left+w*j/12,y,4+sin(j+tickCount*.08)*3);
      }
      const m=memoryAt(i);
      if (m!==-1) {
        const awake=m<s.memories || s.phase==="vision" && i===s.rest;
        blossom(x,y,i===s.rest ? s.bow/31 : 0,awake);
      }
      if (i>=4 && (m<0 || s.memories>m)) {
        for(let j=1;j<10;j++) {
          const t=j/10;
          const nx=r.boughs[i+1]?.[0] ?? r.shrine;
          const ny=r.boughs[i+1]?.[1] ?? r.dais;
          const ax=mix(left+w,nx,t), ay=mix(y,ny,t)-125*sin(t*PI);
          star(ax,ay,5+sin(tickCount*.06-j*.61)*3,"#fff6a3");
        }
      }
    }
  }

  // The guardians have distinct silhouettes at rest, bowing, leaping and
  // welcoming. Wisps drift off their tails even while their paws are still.
  const poses=[[30,56,556,500],[632,30,611,532],[4,700,616,410],[633,698,615,491]];
  function spirit(x,base,w,pose=0,flip=false,alpha=1) {
    const frame=poses[pose], h=w*frame[3]/frame[2];
    const bob=sin(tickCount*.058+x*.012)*4;
    const y=base-h/2-8+bob;
    ctx.save();
    ctx.globalAlpha*=alpha;
    light(x,y,w*.83,teal,.54);
    oval(x,base,w*.42,9,"#64fff537","#85fff794",1.7);
    const tx=x+(flip ? -.4 : .4)*w;
    for (let i=0;i<14;i++) {
      const t=wrap(tickCount+i*7,98)/98;
      const ax=tx+sin(t*5+i)*w*.1, ay=y-h*.35-h*.53*t;
      star(ax,ay,2+i%4,"#b6fffa",(1-t)*alpha);
    }
    sprite(state().art.tiger,frame,x,y,w,h,flip);
    ctx.restore();
  }
  function intruder(t) {
    const s=state(), r=route();
    if (t>162) return;
    const slide=ease((t-93)/69);
    const x=1585+Math.min(t,93)*2.64-616*slide;
    const y=r.water-66-205*sin(PI*slide)+92*slide;
    ctx.save();
    ctx.translate(x,y); ctx.rotate(-slide*1.77*PI);
    if (t<93) Stride.draw("rookie",s.art.rookie2,-4,67,163,132,1,t*2.64);
    else ctx.drawImage(s.art.rookie1,-85,-64,163,132);
    drawGrabwellPlate(-23,4,.94);
    ctx.restore();
    if (t>90 && t<124) star(x-8,y-89,18,"#fff2af");
  }
  function callWave(x,y,alpha) {
    ctx.save();
    ctx.globalAlpha=alpha;
    light(x,y-132,180,teal,.68);
    const g=ctx.createLinearGradient(x-12,y,x+100,y);
    g.addColorStop(0,"#bcfff996"); g.addColorStop(1,"#13f9f700");
    ctx.beginPath(); ctx.moveTo(x+60,y-360);
    ctx.bezierCurveTo(x-65,y-234,x-60,y-116,x+4,y);
    ctx.lineTo(x+114,y); ctx.lineTo(x+114,y-355); ctx.closePath();
    ctx.fillStyle=g;ctx.fill();
    for (let i=0;i<4;i++) {
      const a=x+i*12;
      path(i ? "#bdfff48a" : "#e6fff7",i ? 2 : 5,[a+60,y-360,a-65,y-234,a-60,y-116,a+4,y]);
    }
    for(let i=0;i<19;i++) {
      const t=wrap(tickCount*2+i*20,368)/368;
      star(x+30+sin(PI*t)*-58+16*sin(i*6),y-348*t,i%5+4,"#e1ffea",alpha);
    }
    ctx.restore();
  }
  function watch(v) {
    const s=state(), r=route(), y=r.water, t=s.age;
    if (v.x<2300) {
      const warn=s.phase==="warning", greet=s.phase==="greet";
      const lunge=warn ? ease((t-63)/35)*(1-ease((t-110)/64)) : s.phase==="wind" && !s.greeted ? sin(t/51*PI) : 0;
      const leave=greet ? ease((t-35)/48) : s.greeted ? 1 : 0;
      if (warn) intruder(t);
      if (warn && t>92 && t<154) callWave(1820-9*(t-92),y,1-ease((t-120)/34));
      const pose=lunge>0 || leave>0 ? 2 : greet || warn && t>180 || s.phase==="recall" && t>110 || s.bow>15 ? 1 : 0;
      spirit(2020-112*lunge+251*leave,y-75*lunge-225*leave,222,pose,leave>0,1-leave);
      if (s.phase==="walk" && s.leaves===3 || greet) blossom(r.greeting,y,s.bow/46,s.greeted || greet);
    }
    const right=r.watch[1];
    if (v.x+v.w<right-240 || v.x>right+840) return;
    const escort=s.phase==="escort";
    const leap=escort ? ease(t/81) : s.guardPassed ? 1 : 0;
    const bow=s.slipped && s.pulse>47;
    const pose=leap ? 2 : bow ? 1 : s.pulse>0 && s.pulse<48 ? 3 : 0;
    spirit(right+80+475*leap,y-138*leap-163*sin(leap*PI),242,pose,leap>0,1-ease((leap-.81)/.19));
    if (s.guardPassed || escort) return;
    if (s.pulse>0 && s.pulse<=47) {
      const p=s.pulse/47;
      light(right,y-120,165*p,teal);
      oval(right,y-120,92*p,92*p,null,"#d4fff3",3);
      crest(right,y-120,1.4*p);
    }
    if (s.pulse>47) callWave(waveX(),y,(s.slipped ? .32 : 1)*(1-ease((s.pulse-159)/19)));
  }

  // The second jump leaves the companion visible just long enough to show
  // whose back she pushed off. The same tiger brings her up after a miss.
  function companion() {
    const s=state();
    if (s.phase==="catch") {
      spirit(cx()+6,feet()+112,191,2,false,ease(s.age/9)*(1-ease((s.age-41)/13)));
    } else if (s.echo>0) {
      const p=1-s.echo/38, dir=player.facing;
      spirit(s.pawX+dir*p*117,s.pawY+119-p*50,200,2,dir>0,.86*(1-ease(p)));
    }
  }

  function threshold(v) {
    const s=state(), r=route(), t=s.age;
    if (v.x<r.shrine-1120) return;
    const x=r.altar, y=r.dais;
    const lift=s.phase==="bless" ? ease(t/77) : s.revealed ? 1 : 0;
    const breathe=sin(tickCount*.031)*5;
    const gx=x+34+96*lift, gy=y-437+breathe-22*lift;
    const markX=gx+137, markY=gy+123;
    light(gx+290,gy+216,412,lilac,.67);
    for(let i=0;i<40;i++) {
      const p=tickCount*.003+i*2.4;
      star(gx+315+cos(p)*344,gy+240+sin(p)*222,i%5+2,"#fffbce",.58+.4*sin(i+tickCount*.046));
    }
    light(gx+186,y-14,194,gold,.32);
    ctx.drawImage(s.art.giant,gx,gy,651,434);
    light(markX,markY,69,gold,.4+.22*sin(tickCount*.041));
    star(markX,markY,8+3*sin(tickCount*.1));
    if (!s.revealed) blossom(x,y,s.bow/50,s.phase==="known" || s.phase==="bless");
    if (s.phase==="known" || s.phase==="bless") {
      const a=s.phase==="known" ? s.release/88 : 1;
      const target=feet()-93;
      for(let i=0;i<3;i++) {
        const p=clamp(a*3-i,0,1);
        const lx=mix(x,markX,p), ly=mix(target,markY,p)-sin(p*PI)*52;
        light(lx,ly,49,gold,.64);
        star(lx,ly,13);
      }
      crest(x,target,.98,Math.floor(a*3));
      if (lift) {
        const rise=ease((t-40)/87);
        light(x,y-30,130,gold,sin(rise*PI));
        for (let i=0;i<65;i++) {
          const u=clamp((t-i*.93)/96,0,1);
          star(mix(markX,r.doorway,u),mix(markY,96,u)-44*sin(u*PI)+sin(i*35)*30,
            (3+i%6)*sin(PI*u),"#fff0ae");
        }
      }
    }
    const open=s.phase==="bless" ? ease((t-99)/84) : s.revealed ? 1 : 0;
    if (open>0) {
      const door=r.doorway, w=314, h=471;
      ctx.save();
      ctx.globalAlpha=open;
      ctx.translate(door,y);
      ctx.scale(open,open);
      light(0,-219,301,gold,.87);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-105,0); ctx.lineTo(-105,-237);
      ctx.bezierCurveTo(-108,-404,108,-404,105,-237); ctx.lineTo(105,0); ctx.closePath(); ctx.clip();
      ctx.drawImage(s.art.village,734,21,508,866,-108,-364,216,378);
      ctx.fillStyle="#ffda7a4d"; ctx.fillRect(-108,-370,216,370);
      for (let i=0;i<18;i++) star(sin(i*64)*95,-wrap(i*39-tickCount*.67,373),i%4+3);
      ctx.restore();
      ctx.drawImage(s.art.door,-w/2,-h,w,h);
      if (Crown.eligible()) Crown.resting(0,0,-.79,24);
      else star(0,-55,14);
      ctx.restore();
    }
    if (s.revealed) {
      spirit(8540,y,166,1);
      spirit(9180,y,166,1);
    }
  }

  function vision() {
    const s=state(), t=s.age, second=s.memories===1;
    const fade=ease(t/39)*(1-ease((t-205)/44));
    const x=VIEW_W/2,y=286;
    ctx.save();
    ctx.fillStyle="rgba(22,7,55,"+fade*.68+")";
    ctx.fillRect(0,0,VIEW_W,VIEW_H);
    light(x,y,343,lilac,fade*.48);
    ctx.globalAlpha=fade;
    for(let i=0;i<70;i++) {
      const a=i*2.4+t*.004;
      const px=x+cos(a)*(380+sin(i*79)*27);
      const py=y+sin(a)*(196+sin(i*58)*14);
      star(px,py,2+i%6,"#ffd9fe",.58+.4*sin(i+t*.076));
    }
    const older=s.art.mum;
    const p=ease((t-28)/70);
    const shift=sin(t*.032)*6;
    ctx.save();
    ctx.globalAlpha*=.82;
    if (second) {
      ctx.translate(x-186,y-54+shift);
      ctx.scale(-1,1);
      ctx.drawImage(older,89,0,482,612,-103,-127,201,255);
    } else {
      Constellation.zebra(x-193,y+99+shift,231,{bow:.63*sin(PI*ease((t-67)/102))});
    }
    ctx.restore();
    // In the old promise the foal takes a ride. In Momo's own memory the
    // guardian is still a cub, wearing the same mark as the giant ahead.
    const ride=second ? 0 : ease((t-106)/52);
    const lift=second ? 0 : ease((t-158)/79);
    const catX=x+173+58*(1-p)-91*ride-146*lift;
    const catY=y+105-63*lift;
    const babyX=mix(x-68+42*p,catX+15,ride);
    const babyY=mix(y+43+shift,catY-145,ride)-60*sin(PI*ride);
    spirit(catX,catY,second ? 158 : 224,ride===1 ? 2 : p>.78 ? 1 : 3,false,fade);
    light(babyX,babyY,120,lilac,fade*p);
    if(second) {
      // An actual memory here at home. The same child stands up to be seen.
      const down=t<106, w=down?144:107;
      const box=down?[41,797,547,262]:[104,114,416,436];
      const h=w*box[3]/box[2];
      sprite(s.art.skimmer,box,babyX,babyY+51-h/2,w,h);
      if(t>108) PictureCue.heart(babyX+62,babyY-65,14,ease((t-108)/24));
    } else {
      const spring=ease((t-160)/61);
      Constellation.zebra(babyX+183*spring,babyY+48-104*sin(spring*PI),123-18*ride,
        {young:true,leap:sin(PI*ride)+sin(PI*spring),alpha:p});
    }
    const thread=ease((t-87)/69);
    if (thread>0) {
      path("#ffeec9",2.6,[x-196,y+75,x-64,y+189,x+7,y+20,x+128,y+70]);
      for(let j=0;j<19;j++) {
        const f=wrap(j/19+t*.005,1);
        star(x-196+324*f,y+75+sin(f*PI*2)*22,4,"#fffce3",thread);
      }
      const a=ease((t-152)/55);
      crest(mix(x-44,cx()-s.x,a),mix(y-124,feet()-s.y-84,a),1.6-.6*a,3);
    }
    ctx.restore();
  }

  // This time Momo already knows. The first image is a true memory,
  // and the living tiger echoes its last pose before control returns.
  function recall(s) {
    Meadow.revelations.thought(s,(_,t)=>{
      const bow=ease((t-42)/34), answer=ease((t-83)/32);
      const low=bow>.74;
      const w=low?222:175,box=low?[625,866,621,287]:[706,50,504,563];
      const h=w*box[3]/box[2];
      sprite(s.art.mum,box,-132,108-h/2,w,h,true,low?0:.14*bow);
      spirit(137,115,207,answer>.5?1:0);
      if(answer>0) {
        light(0,-10,69,teal,.59*answer);
        PictureCue.heart(0,-13-43*answer,17,answer);
      }
    },13,162,{kind:"memory",x:VIEW_W/2,y:243,tail:365,size:1.04,
      backdrop:()=>{
        ctx.save();ctx.globalAlpha*=.54;
        ctx.drawImage(s.art.dawn,-385,-211,768,412);
        ctx.restore();
        oval(0,110,309,18,"#1d456390","#89fff6",2);
      }});
  }
  function openingTitle() {
    if(tickCount>=123) return;
    ctx.save();
    ctx.globalAlpha=ease(tickCount/24)*(1-ease((tickCount-90)/33));
    ctx.font="bold 45px Georgia";ctx.textAlign="center";
    ctx.shadowColor="#061338"; ctx.shadowOffsetY=3; ctx.shadowBlur=9;
    ctx.fillStyle="#fff6d4";ctx.fillText(level.name,VIEW_W/2,105);
    ctx.restore();
  }

  function draw() {
    const s=state(), r=route();
    const v={x:Math.round(Math.min(s.x,collision.width-VIEW_W)),y:Math.round(s.y),w:VIEW_W,h:VIEW_H};
    ctx.save();
    ctx.lineCap="round"; ctx.lineJoin="round";
    sky(v);
    ctx.save(); ctx.translate(-v.x,-v.y);
    if (v.x<r.bank+140) pool(v);
    if (v.x<r.cliff+150 && v.x+v.w>r.bank-90) {
      bank(r.bank,r.cliff,r.water,v,false);
      watch(v);
    }
    if (v.x+v.w>r.shrine-70) {
      bank(r.shrine,collision.width,r.dais,v,true);
      threshold(v);
    }
    branches(v);
    Trails.gate();
    companion();
    if (s.memories || s.revealed) {
      light(cx(),feet()-31,66,s.revealed ? gold : lilac,.51);
      if (s.revealed && s.phase!=="home") crest(cx(),feet()-94+sin(tickCount*.062)*3,.6);
      for (let i=0;i<6;i++) {
        const a=i*1.7+tickCount*.043;
        star(cx()+cos(a)*43,feet()-39+sin(a*2)*35,2+i%3,"#fff9ac",.87);
      }
    }
    ctx.restore();
    drawEffects(v);
    if (s.phase==="fall") {
      const t=s.age, dt=t-impacts[s.leaves-1];
      const flat=t>46 && (!s.leaves || dt<17 || s.leaves===3);
      const frame=flat ? [41,797,547,262] : s.leaves ? [682,111,486,454] : [104,114,416,436];
      const h=flat ? 48-15*sin(PI*clamp((dt||0)/17,0,1)) : 85;
      const angle=flat ? 0 : s.leaves ? -.29*cos((dt-17)/15) : .23*sin(t/8);
      const x=cx()-v.x,y=feet()-v.y-h/2,w=flat?124:86;
      sprite(s.art.skimmer,frame,x,y,w,h,false,angle);
      Crown.painted("airborne",flat?2:s.leaves?1:0,x,y,w,h,angle);
    } else drawMomo(v);
    if (s.phase==="vision") vision();
    if (s.phase==="recall") recall(s);
    if (s.phase==="known" && s.age>65 && player.hidden) {
      // The giant waits for her to rise. Her upright reflection already
      // reaches the mark, then dissolves when the real Momo stands.
      ctx.save();
      ctx.globalAlpha=.47*ease((s.age-65)/37);
      ctx.globalCompositeOperation="lighter";
      PictureCue.actor("stand",0,cx()-v.x,feet()-v.y,131,player.facing);
      ctx.restore();
    }
    if (s.phase==="home") {
      ctx.fillStyle="rgba(255,249,199,"+ease(s.age/92)+")";
      ctx.fillRect(0,0,VIEW_W,VIEW_H);
    }
    openingTitle();
    ctx.restore();
  }
  return {load,begin,tick,draw,floor};
})();
