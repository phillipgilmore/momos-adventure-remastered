// The cave below Ice World. One route table supplies the rock artwork,
// permanent collision, moving floors and the light left by the moths.
const Cavern = (() => {
  const {sin,cos,PI}=Math;
  const state=()=>shared.cavern;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const mix=(a,b,f)=>a+(b-a)*f;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const progress=(t,start,end)=>ease((t-start)/(end-start));
  const inside=([l,r],x)=>l<=x && x<r;
  const nearView=([l,r],v)=>r>v.x-100 && l<v.x+v.w+100;
  const width=15420;
  const heatLine=x=>x>=4600 && x<7340?647:582;
  // Left, right, walking height. Leave the camp behind at the broken bridge.
  const basalt=[
    [0,990,492],[1110,1370,402],[1510,2140,485],[2290,2660,429],
    [4090,4600,465],[5610,6100,495],[7340,7920,444],
    [8080,8270,384],[8440,8920,460],[9060,9380,392],[9520,9640,340],
    [9790,10680,522],[10820,11000,442],[11130,11680,243],
    [13070,13600,457],[13750,13870,407],[14000,14130,320],[14280,14850,390]
  ];
  const roosts=[
    {x:4450,y:465,caps:[[4730,4880,384],[5010,5140,308],[5310,5460,414]]},
    // Both pairs of stacked caps are a standing jump apart (140, 142).
    {x:5830,y:495,caps:[[6210,6370,410],[6480,6640,378],[6800,6915,454],[7050,7190,392],
      [6000,6120,370],[6250,6360,270],[6500,6690,236]]}
  ];
  const baby=[6595,236];
  // A jump rises 168px. Leave a whole foal of daylight above a vertical
  // jump from either bank, and a broad lip to catch the jump back left.
  const spire=[[10570,10758,294],[10830,10980,222]];
  const crust=[[11840,11990,281],[12160,12300,392],[12450,12610,310],[12760,12900,386]];
  const splitAt=50, resetAt=195;
  const opening={pan:121,wave:179,wide:251,play:313};
  const teeth=[3150,3640];
  const ferry={start:2825,stop:3930,top:525,duration:258};
  const bridge={bank:429,wait:2500,throw:52,burst:94,wish:185,trust:24,gust:41,farewell:100};
  const duration={wish:231,memory:282};
  // Each waterfall drips before the leading edge descends. The same
  // moving edges are used for the hot part of the drawing and the test.
  const falls=[[7770,444,0],[9230,392,64],[11460,243,105],[14460,390,125]];
  function stream(offset) {
    const t=(tickCount+offset)%202;
    return {warning:t>=154,top:clamp((t-71)/19,0,1),bottom:clamp(t/19,0,1)};
  }
  const vents=[[1440,0],[8360,47],[9450,75],[9720,0],[13672,90],[14200,36]];
  function eruption(offset) {
    const t=(tickCount+offset)%166;
    return {warning:t>122, y:t<86?620-388*sin(t*PI/86):620};
  }

  function map() {
    const height=675, cells=new Uint8Array(width*height);
    for(let x=0;x<width;x++) {
      for(let y=heatLine(x);y<height;y++) cells[y*width+x]=PIT;
    }
    for(const [l,r,top] of basalt) {
      for(let y=top;y<height;y++) cells.fill(SOLID,y*width+l,y*width+r);
    }
    return {width,height,cells};
  }

  function load() {
    return Promise.all(["art/cave/basalt.webp","art/cave/wildlife.webp",
      "art/"+momoSheetPath("winter"),Magma.sheet,"art/run/boulder.webp",
      "art/leaf/mother.webp","art/meadow/lost.webp","art/cave/expressions.svg",
      "art/meadow/meadowsky.webp"].map(loadImage));
  }

  function begin([stone,wild,cold,egg,boulder,mum,lost,faces,valley],retry) {
    if(retry && !savedSpot) {player.x=390;player.y=452;}
    const shade=document.createElement("canvas");
    shade.width=Math.ceil(VIEW_W/2);shade.height=338;
    // Keep the two local performances separate from the regular Rookie AI.
    const [scout,catcher]=enemies;
    const stranded={...ENEMIES.rookie,tick:crewTick,paint:crewPaint,draw:null};
    scout.kind=catcher.kind=stranded;
    if(savedSpot) catcher.gone=true;
    // Walking back off the bridge can cost a life, but never earns a ride.
    const waiting=savedSpot?.spot===level.checkpoints[0] && !savedSpot.welcomed;
    shared.cavern={stone,wild,cold,egg,boulder,shade,mask:shade.getContext("2d"),
      art:{...Meadow.revelations.family(mum,lost),faces,valley},scene:null,age:0,puzzled:null,
      heads:[jaw(wild,561),jaw(wild,1333)],
      scout,catcher,pleaAt:retry?-150:null,noticed:null,meeting:waiting?encounter(true):null,
      welcomed:!!savedSpot && !waiting,
      intro:!retry,ride:null,landed:cx()>4000,swamAt:-100,exit:null,cracks:[],
      bloom:roosts.map(r=>cx()>r.x+600?-200:null),spores:{},still:0,found:!!savedSpot?.moth,
      flag:savedSpot,flagAt:-200,groundAt:-10,jumpAt:-10};
  }

  function scripted() {
    const s=state();
    return !!(s && (s.intro || s.scene || (s.meeting && !s.meeting.listening) || s.ride || s.exit));
  }
  const winter=()=>state().intro && tickCount<76;
  function capSize(i,j) {
    const at=state().bloom[i];
    return at===null?0:ease((tickCount-at-12*j)/16);
  }
  function broken(i) {
    const at=state().cracks[i];
    return at!==undefined && tickCount-at>=splitAt;
  }
  function floor(x,y) {
    const s=state();
    const top=p=>inside(p,x) && y>=p[2] && y<p[2]+4;
    if(s.welcomed && !s.landed && Math.abs(x-ferry.start)<88 && y>=ferry.top && y<ferry.top+4) return true;
    return spire.some(top) || crust.some((p,i)=>!broken(i) && top(p)) ||
      roosts.some((r,i)=>r.caps.some((p,j)=>capSize(i,j)===1 && top(p)));
  }

  function pose(x,y,action,col,roll=0) {
    player.x=x-player.w/2;player.y=y-player.h;
    player.action=action;player.col=col;player.roll=roll;player.squash=0;
    player.hidden=action==="hide" && !state().intro;player.actionTicks=0;
    player.speed=player.downwardForce=player.jumpHeight=0;
  }

  // An ice plug follows Momo. A mushroom bounces her clear and an
  // abandoned lamp lands on her head just as the last ice melts.
  function arrival(t) {
    if(t<40) {
      const f=t/40;
      pose(210+24*f,-50+493*f*f,"down",Math.floor(t/6)%4,-.45*(1-f));
    } else if(t<50) {
      pose(234,443+13*sin((t-40)*PI/10),"hide",t<45?2:4);
      if(t===40) playEffect("art/cave/bounce.mp3");
    } else if(t<100) {
      const f=(t-50)/50;
      pose(234+176*f,443+49*f-172*4*f*(1-f),f<.51?"up":"down",Math.floor(t/5)%4,-.12*sin(f*PI));
    } else {
      pose(410,492,"stand",t<109?3:0);
      player.squash=Math.max(0,1-(t-100)/11);
      if(t===100) kickDust([-2,-1,1,2]);
      if(t===opening.wave) state().pleaAt=t;
      if(t>=opening.wave) {
        const e=state().scout;
        e.facing=t<opening.wave+13?1:-1;
        e.pose=t<opening.wave+80?6:0;
      }
      if(t>=opening.play) state().intro=false;
    }
  }

  function crewTick(e) {
    const s=state();
    if((s.meeting && e===s.catcher) || e.gone) return;
    if(e===s.catcher && !s.welcomed) {
      if(s.noticed===null) {
        e.pose=6;
        if(player.hidden || cx()<e.x-485) return;
        s.noticed=tickCount;
        e.facing=-1;
      }
      if(tickCount-s.noticed<13) {e.pose=7;return;}
      if(!player.hidden && e.phase==="patrol" && cx()<e.x-110) {
        e.facing=-1;e.speed=-2.35;e.pose=4+Math.floor(tickCount/6)%2;
        walkGrabwell(e);
        return;
      }
    }
    if(e===s.catcher && cx()>2140 && !s.welcomed) {
      // Keep the real pursuer in shot even if she slipped past him hiding.
      pursue(e);
      return;
    }
    tickRookie(e);
  }

  function pursue(e) {
    e.facing=1;
    e.speed=Math.min(5,2108-e.x);
    e.pose=e.speed>0?4+Math.floor(tickCount/5)%2:7;
    walkGrabwell(e);
  }

  const sinceWelcome=a=>a.reply===null?-1:tickCount-a.reply;
  function encounter(retry=false) {
    return {at:retry?-bridge.wish:tickCount,from:cx(),cover:0,reply:null,listening:retry,gust:null};
  }

  function scene(name) {
    const s=state();
    s.scene=name;s.age=0;s.puzzled=null;
    player.facing=name==="wish"?1:-1;
    pose(cx(),feet(),"stand",0);
  }
  function recall(s) {
    const t=++s.age, wish=s.scene==="wish";
    if(t===40) playEffect(wish?"art/cloud/twinkle.mp3":"art/cave/chime.mp3");
    if(!wish && t===207) playEffect("art/meadow/answer.mp3");
    if(t>=duration[s.scene]) {
      if(wish) s.meeting.listening=true;
      s.scene=null;
      player.facing=1;
    }
  }

  // Let the usual movement and hiding rules answer the question. The
  // animal shields the moth with a sneeze if Momo tries to rush past it.
  function listen(a) {
    if(cx()>=2540) {
      a.gust={at:tickCount,x:cx(),y:feet()};
      a.listening=false;
      state().groundAt=state().jumpAt=-10;
      playEffect("art/cave/bounce.mp3");
      return;
    }
    a.cover=player.hidden && at(bridge.wait,bridge.bank,202)?a.cover+1:0;
    if(a.cover===bridge.trust) {
      a.reply=tickCount;
      a.listening=false;
      state().puzzled=null;
      playEffect("art/cave/chime.mp3");
    }
  }

  // The cast passes over Momo, aimed at the light. The salamander melts
  // the net. Only the player can offer the terrified moth a hiding place.
  function meeting(a) {
    const s=state(),e=s.catcher,t=tickCount-a.at;
    if(a.gust) {
      const u=clamp((tickCount-a.gust.at)/bridge.gust,0,1);
      pose(mix(a.gust.x,2415,1-(1-u)**2),mix(a.gust.y,bridge.bank,u)-77*sin(u*PI),
        u<.45?"up":"down",Math.floor(t/5)%4,-.22*sin(u*PI));
      if(u===1) {
        pose(2415,bridge.bank,"stand",0);
        kickDust([-2,-1,1,2]);
        s.puzzled=tickCount;
        a.gust=null;a.listening=true;
      }
      return;
    }
    const hit=t-bridge.burst;
    if(t<bridge.throw-12) pursue(e);
    else if(hit<0) {
      e.speed=0;
      e.pose=t<bridge.throw?2:3;
    } else if(hit<22) {
      if(!hit) a.edge=e.x;
      e.x=a.edge-67*hit/22;e.y=445-44*sin(PI*hit/22);
      e.pose=6;
    } else if(!e.gone) {
      e.y=445;e.facing=-1;e.speed=-6;e.x+=e.speed;
      e.pose=4+Math.floor(t/4)%2;
      if(e.x<1770) e.gone=true;
    }
    if(t===bridge.burst-19) playEffect("art/cave/flare.mp3");
    if(t<38) {
      pose(mix(a.from,bridge.wait,t/38),bridge.bank,"run",Math.floor(t/4)%6);
      player.facing=a.from>bridge.wait?-1:1;
      return;
    }
    player.facing=t<bridge.throw+12?-1:1;
    const reply=sinceWelcome(a);
    if(reply>=0) {
      pose(cx(),bridge.bank,reply<48?"hide":"stand",0);
    } else {
      pose(bridge.wait,bridge.bank,"stand",Math.floor(t/20)%3);
      player.squash=Math.max(0,1-Math.abs(hit-5)/7);
      if(t===bridge.wish) scene("wish");
    }
    if(reply>=bridge.farewell) {
      s.welcomed=true;s.meeting=null;e.gone=true;
      if(savedSpot) savedSpot.welcomed=true;
    }
  }

  // A warm back is the only way across the lake. Momo may flatten
  // herself while riding. The salamander noses her onto the far shore.
  function crossing(a) {
    const s=state(), t=tickCount-a.at;
    const f=clamp((t-25)/ferry.duration,0,1);
    const leap=t-25-ferry.duration;
    const x=mix(ferry.start,ferry.stop,f);
    a.x=x;
    if(leap<=0) {
      const h=keys.down;
      a.low=h?a.low+1:0;
      pose(x+(a.from-ferry.start)*(1-ease(t/22)),ferry.top+3*sin(t*.08),
        h?"hide":"stand",h?(a.low<4?2:a.low<9?4:0):Math.floor(t/24)%3);
      if(!h && teeth.some(px=>Math.abs(px-x)<33)) finish("clipped");
    } else {
      const u=leap/42;
      pose(mix(ferry.stop,4220,u),525-60*u-126*sin(u*PI),u<.48?"up":"down",Math.floor(t/6)%4);
      if(leap===42) {
        s.ride=null;s.landed=true;s.swamAt=tickCount;
        kickDust([-1.5,-.5,.5,1.5]);
        saveSpot();
        scene("memory");
      }
    }
  }

  // The moths sense the tremor before the ledge gives way. The egg
  // follows her through the same shaft a beat later.
  const overlook={x:14800,y:390};
  function escape(a) {
    const t=tickCount-a.at;
    player.facing=t>=43 && t<89?-1:1;
    if(t<32) {
      const h=mix(a.height,overlook.y,ease(t/26));
      pose(mix(a.from,overlook.x,ease(t/32)),h,h<390?"down":"run",Math.floor(t/4)%(h<390?4:6));
    }
    else if(t<99) {
      pose(overlook.x+10*ease((t-72)/27),overlook.y,"stand",t>=81 && t<89?3:0);
      player.squash=.55*Math.max(0,sin((t-72)*.3));
    } else {
      const f=clamp((t-99)/57,0,1);
      pose(14810+189*(1-(1-f)**2),390-113*f+510*f*f,"down",Math.floor(t/5)%4,.27*sin(f*PI));
    }
    Crown.touch(overlook.x,overlook.y-15);
    if(t===12) playEffect("art/run/alarm.mp3");
    if(t===71) {music.pause();playEffect("art/cave/rumble.mp3");}
    if(t===210) finish("win");
  }

  function story() {
    const s=state();
    if(!scripted()) return false;
    jumpHeld=keys.up;
    if(s.scene) recall(s);
    else if(s.intro) arrival(tickCount);
    else if(s.meeting) {
      const before=s.catcher.x;
      meeting(s.meeting);
      Stride.advance(s.catcher,s.catcher.x-before);
    }
    else if(s.ride) crossing(s.ride);
    else escape(s.exit);
    tickEffects();
    return true;
  }

  const at=(x,y,r)=>Math.abs(cx()-x)<=r && feet()===y && player.downwardForce===0;
  // The little moth goes ahead of her and holds a canopy under the
  // waterfall. Both the collision and the end of the stream use it.
  const cover=x=>state().found?ease((392-Math.abs(cx()-x))/244):0;
  function lavafall(x,offset) {
    const f=stream(offset);
    if(cover(x)===1) {f.top=0;f.bottom=.29;f.warning=false;}
    return f;
  }
  function step() {
    const s=state();
    if(savedSpot!==s.flag) {s.flag=savedSpot;s.flagAt=tickCount;}
    if(s.found && savedSpot) savedSpot.moth=true;
    if(s.meeting && cx()>2140) return listen(s.meeting);
    if(!s.welcomed && at(bridge.wait,bridge.bank,190)) {
      s.meeting=encounter();
      s.groundAt=s.jumpAt=-10;
      return;
    }
    if(s.welcomed && !s.landed && at(ferry.start,ferry.top,103)) {
      s.ride={at:tickCount,from:cx(),x:ferry.start,low:0};
      player.facing=1;
      return;
    }
    if(cx()>=14695 && cx()<14900) {
      s.exit={at:tickCount,from:cx()};
      s.exit.height=feet();
      player.facing=1;
      return;
    }
    const roost=roosts.findIndex((r,i)=>s.bloom[i]===null && at(r.x,r.y,174));
    const little=!s.found && at(...baby,105);
    s.still=(roost>=0 || little) && player.hidden?s.still+1:0;
    if(s.still===bridge.trust) {
      if(little) {s.found=true;s.friendAt=tickCount;}
      else s.bloom[roost]=tickCount;
      playEffect("art/cave/chime.mp3");
    }
    // Each mushroom answers a landing once. Read the flight time before
    // animateMomo clears it. The glow never displaces the solid cap.
    if(cx()>4700 && cx()<7210 && !player.downwardForce && player.airTicks>5) {
      for(const [i,{caps}] of roosts.entries()) {
        const j=caps.findIndex(([l,r,h])=>at((l+r)/2,h,(r-l)/2+14));
        if(j>=0 && capSize(i,j)===1) {
          s.spores[caps[j][0]]=tickCount;
          playEffect("art/cloud/bell"+j+".mp3");
          break;
        }
      }
    }
    for(const [x,y,offset] of falls) {
      const f=lavafall(x,offset);
      if(cover(x)<1 && Math.abs(cx()-x)<41 && feet()-5>y*f.top && player.y+6<y*f.bottom) return finish("scalded");
    }
    for(const [x,offset] of vents) {
      const cy=eruption(offset).y;
      const dy=cy-clamp(cy,player.y+6,feet()-4);
      if((cx()-x)**2+dy*dy<29**2) return finish("scalded");
    }
    crust.forEach(([l,r,y],i)=>{
      if(s.cracks[i]!==undefined && tickCount-s.cracks[i]>=resetAt) delete s.cracks[i];
      if(s.cracks[i]===undefined && at((l+r)/2,y,(r-l)/2+14)) s.cracks[i]=tickCount;
    });
  }

  const closeUp=t=>progress(t,bridge.burst+24,bridge.wish);
  const focus=s=>s.scene?progress(s.age,0,45)*(1-progress(s.age,duration[s.scene]-46,duration[s.scene])):0;
  const attention=a=>progress(tickCount-a.at,0,38)*(1-progress(sinceWelcome(a),43,bridge.farewell))*
    progress(cx(),2150,2340);
  // Pull back gently for the two vertical routes. The camera follows
  // the rock profile instead of bobbing with every jump.
  const ridges=[...basalt,...spire,...crust,...roosts.flatMap(r=>r.caps)].filter(p=>p[2]<370);
  function highRoute(x) {
    let height=0;
    for(const [l,r,y] of ridges) {
      // Keep that framing through a full jump beyond either edge.
      const distance=Math.max(l-x,x-r,0);
      height=Math.max(height,Math.min(1,(370-y)/120)*(1-progress(distance,156,635)));
    }
    return height;
  }
  function zoom() {
    const s=state(),normal=1.21-.18*highRoute(cx());
    if(s.intro) return mix(1+1.03*ease(tickCount/92),normal,progress(tickCount,opening.wide,opening.play));
    if(s.meeting) {
      const t=tickCount-s.meeting.at;
      return mix(normal,1.25+.64*closeUp(t),attention(s.meeting))+.36*focus(s);
    }
    if(s.exit) return mix(normal,1.42,ease((tickCount-s.exit.at)/51));
    return normal+.95*focus(s);
  }
  function camera(v) {
    const s=state();
    v.y=675-v.h;
    if(s.intro) {
      const pan=ease((tickCount-opening.pan)/(opening.wave-opening.pan));
      const out=ease((tickCount-opening.wide)/(opening.play-opening.wide));
      v.x=mix(Math.max(0,mix(cx(),838,pan)-v.w/2),v.x,out);
      const focus=mix(feet()-45,365,pan);
      v.y=mix(clamp(focus-v.h*.57,0,675-v.h),675-v.h,out);
    }
    if(s.meeting) {
      const t=tickCount-s.meeting.at;
      const weight=attention(s.meeting),close=closeUp(t);
      v.x=mix(v.x,mix(2440,cx()+86,close)-v.w/2,weight);
      v.y=mix(v.y,mix(365,385,close)-v.h/2,weight);
      if(s.meeting.listening || s.meeting.gust) v.y=Math.min(v.y,feet()-83);
      const hit=t-bridge.burst;
      if(hit>=0 && hit<12) v.y+=4*cos(hit*1.6)*(1-hit/12);
    }
    if(s.scene) {
      v.x=mix(v.x,cx()-v.w*(s.scene==="wish"?.24:.76),focus(s));
      v.y=mix(v.y,feet()-v.h*.85,focus(s));
    }
    if(s.exit) {
      const t=tickCount-s.exit.at;
      v.x=mix(v.x,14790-v.w/2,ease(t/49))+110*ease((t-94)/58);
      v.y=mix(675-v.h,47,ease(t/47))+95*ease((t-100)/57);
      const shake=ease((t-68)/27)*(1-ease((t-140)/49));
      v.x+=(8*sin(t*1.7)+4*cos(t*.68))*shake;
      v.y+=7*sin(t*2.4)*shake;
    }
    // Leave room for the helmet and leaves even at the apex above the
    // last shelf. Keep the lava in view on the floor of the same chamber.
    v.y=clamp(v.y,0,675-v.h)-43*highRoute(cx())*progress(270-feet(),0,163);
  }

  // Back, middle and foreground are drawn at different depths. Light
  // sources punch through one shared night layer after the actors draw.
  let g;
  const lights=[];
  const stone=[
    [8,65,756,214],[895,54,513,264],[27,316,683,365],[777,350,750,306],
    [6,743,758,264],[788,707,716,291]
  ];
  const wild=[
    [16,40,734,174],[780,40,742,174],[108,259,536,348],
    [838,235,595,371],[92,623,558,360],[850,684,550,310]
  ];
  function sprite(i,x,y,w,h) {
    const rock=i<6, crop=rock?stone[i]:wild[i-6];
    g.drawImage(rock?state().stone:state().wild,...crop,x,y,w,h??w*crop[3]/crop[2]);
  }
  function local(x,y,draw,angle=0) {
    g.save();g.translate(x,y);if(angle) g.rotate(angle);draw();g.restore();
  }
  function paint(d,fill,edge,w=2) {
    const p=typeof d==="string"?new Path2D(d):d;
    if(fill) {g.fillStyle=fill;g.fill(p);}
    if(edge) {g.strokeStyle=edge;g.lineWidth=w;g.stroke(p);}
  }
  function oval(x,y,w,h,color) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fill();
  }
  function grad(y,h,...colors) {
    const result=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>result.addColorStop(i/(colors.length-1),c));
    return result;
  }
  function glow(x,y,r,power=.5,c="255,122,17") {
    g.save();halo(x,y,r,c,power);g.restore();
  }
  function lit(x,y,r,amount=1) {
    lights.push([x,y,r,amount]);
  }
  function wings(x,y,w,flip=false) {
    const down=(tickCount+Math.floor(w))%13>=7;
    local(x,y,()=>{
      g.scale(flip?-1:1,1);
      glow(0,0,w*1.18,.52*g.globalAlpha);
      sprite(down?11:10,-w*.56,-w*(down?.23:.34),w);
    });
  }
  function moth(x,y,w,flip=false) {
    wings(x,y,w,flip);
    lit(x,y,3*w);
  }

  function vault(v) {
    const a=ease((v.x-3010)/1100), b=ease((v.x-6600)/1100);
    const strip=(y,f,offset)=>{
      if(!f) return;
      g.globalAlpha=f;
      g.drawImage(artImage,0,y,1536,333,-Math.min(offset,3114-v.w),0,3114,675);
    };
    strip(2,1,clamp(v.x*.45,0,1970));
    strip(343,a,clamp((v.x-3100)*.45,0,1990));
    strip(686,b,clamp((v.x-6460)*.25,0,2010));
    g.globalAlpha=1;
    g.fillStyle=grad(0,675,"#0b041676","#270e2508","#390e226e");
    g.fillRect(0,0,v.w,675);
    const clearance=1-.63*highRoute(cx());
    for(let i=0;i<7;i++) {
      const x=i*490-v.x*.11-235;
      if(x>v.w || x<-520) continue;
      g.globalAlpha=.76;
      sprite(4,x,-13,500,(78+74*chance(i*5+1))*clearance);
    }
    g.globalAlpha=1;
  }

  function rock([l,r,y]) {
    const w=r-l;
    // The middle cut preserves the scale of the strata on narrow pillars.
    const n=Math.ceil(w/570);
    g.save();
    g.fillStyle="#211125";g.fillRect(l,y+9,w,675-y);
    for(let i=0;i<n;i++) {
      const x=l+i*w/n, dx=w/n;
      const h=Math.min(676-y,Math.max(146,dx*.45));
      // Use the unbroken basalt columns below the rim on tall banks.
      if(y+h<675) g.drawImage(state().stone,107,141,442,132,x,y+h-36,dx,712-y-h);
      sprite(0,x-2,y-9,dx+4,h+10);
    }
    g.fillStyle=grad(y,675-y,"#100c2600","#170d1d80","#100920ce");
    g.fillRect(l,y+15,w,675-y);
    for(const x of [l,r]) {
      const sign=x===l?1:-1;
      const edge=g.createLinearGradient(x,0,x+22*sign,0);
      edge.addColorStop(0,"#ff6f36d4");edge.addColorStop(1,"#ef431800");
      g.fillStyle=edge;g.fillRect(x,y+8,22*sign,674-y);
    }
    // Warm rims remain visible just beyond the reach of the headlamp.
    g.restore();
    const line=new Path2D();
    for(let x=l+3;x<r-4;x+=8) line.lineTo(x,y+1+2.6*chance(x));
    paint(line,null,"#ffd794c4",2.6);
    for(let x=l+24;x<r+48;x+=144) lit(x,y+6,115,.61);
  }

  function pool(l,r,y) {
    const t=tickCount;
    const dark=y>600;
    const hot=dark?.33:.86;
    local(l,y,()=>{
      const w=r-l;
      g.beginPath();g.rect(0,-88,w,200);g.clip();
      g.fillStyle=grad(-2,675-y,"#fff59b","#ff9b12","#ef3510","#a41c32","#55142b");
      g.fillRect(0,0,w,675-y+2);
      for(let j=0;j<8;j++) {
        const d=new Path2D();
        for(let x=0;x<=w+6;x+=5) {
          const i=x+l;
          d.lineTo(x,j*(j+4)+2.7*sin(i*.053-t*.079+j)+2*sin(i*.13+t*.104)+j*sin(i*.023+t*.05+j));
        }
        paint(d,null,j<2?"#fffbad":j%2?"#ffb314":"#fa620a",j?3:7);
      }
      for(let k=0;k<w/24;k++) {
        const id=k+l, f=frac(t/(59+36*chance(id))+chance(id+41));
        const x=chance(id+27)*w;
        const rad=(7+12*chance(id+167));
        if(f<.68) {
          const b=rad*(.24+f);
          oval(x,3,b,b,grad(-b,2*b,"#ffffb3","#ff9411","#ff4915"));
          oval(x-b*.26,3-b*.48,b*.35,b*.17,"#fffde9");
        } else {
          const u=(f-.68)/.32;
          for(let i=-1;i<=1;i++) oval(x+i*rad*u,4-rad*2.5*sin(u*PI)*(1-i*.25),2,3,"#ffe881");
        }
        oval(x,13+52*chance(id+43),15+9*sin(t*.05+id),3,"#9b1a2082");
      }
    });
    for(let x=l+14;x<r+15;x+=98) {
      lit(x,y,175,hot);
      glow(x,y,137,hot*.52,"255,80,8");
      const u=frac(t/131+chance(x));
      g.save();puff(x+18*sin(x+u*8),y-85*u,16+u*36,"255,190,128",.42*sin(u*PI));g.restore();
    }
  }

  function curtain([x,y,offset]) {
    const {warning,top,bottom}=lavafall(x,offset);
    const t=tickCount;
    local(x,0,()=>{
      if(bottom>top) {
        g.save();g.beginPath();g.rect(-50,top*y,100,(bottom-top)*y);g.clip();
        for(let i=0;i<9;i++) {
          const d=new Path2D();
          for(let h=-10;h<y+12;h+=6)
            d.lineTo(-24+6*i+2.5*sin(h*.058-t*.3+i)+2*sin(h*.12-t*.52),h);
          paint(d,null,["#d02812","#ff7903","#fff178","#ffb300","#ff5b05"][i%5],10);
        }
        for(let i=0;i<26;i++) {
          const h=frac(t/31+chance(i))*y;
          oval(-24+chance(i+28)*48,h,1.7,12,"#ffffa3c4");
        }
        g.restore();
        for(let h=top*y+12;h<bottom*y;h+=75) {lit(x,h,168);glow(x,h,104,.58);}
        if(bottom===1) {
          for(let i=0;i<23;i++) {
            const u=frac(t/27+chance(i));
            oval((chance(17+i)-.5)*125*u,y-u*(1-u)*(44+92*chance(i)),3,4,"#ffdd56");
          }
          glow(0,y,98,.89);
        }
      }
      sprite(4,-74,-55,148,110);
      if(cover(x)===1) {
        const h=y*.29;
        glow(0,h,133,.58,"255,200,45");lit(x,h,178);
        local(0,h,()=>{
          for(const side of [-1,1]) local(0,0,()=>{
            g.scale(side,1);
            paint("M0 3Q19 31 80 28Q48 25 5 6Z","#ffc1456e","#ffeb8996",1.5);
            paint("M5 15Q33 42 60 29Q29 22 12 12Z","#ffb9415d","#ffe080a6",1.3);
            paint("M7 20Q43 23 61 11",null,"#fff0a9",1.2);
          });
        });
        paint("M-82 "+(h+28)+"q82 -56 164 0",null,"#d35528",10);
        paint("M-82 "+(h+28)+"q82 -56 164 0",null,"#fff7a4",4);
        for(let i=0;i<36;i++) {
          const u=frac(chance(i+17)+t/31);
          const spread=(i%2?-1:1)*(13+u*(60+chance(i)*41));
          oval(spread,h+u*u*41-(11+28*chance(i+5))*sin(u*PI),5-4*u,5-3*u,i%3?"#ffc124":"#fff9a1");
        }
      }
      if(warning) {
        glow(0,46,103,.89);
        lit(x,76,152);
        for(let i=0;i<4;i++) {
          const u=frac((t+offset-154)/43+i*.25);
          oval((i-1.5)*8,44+(y-47)*u*u,3,8,"#ffbd31");
        }
      }
    });
  }

  function jet([x,offset]) {
    const {warning,y}=eruption(offset);
    if(warning) {
      lit(x,555,175);glow(x,560,78,.8);
      for(let i=0;i<6;i++){
        const u=frac(tickCount/28+i/6);
        oval(x+20*sin(i*9),575-u*72,6*(1-u),6*(1-u),"#fff799");
      }
    }
    if(y>605) return;
    lit(x,y,132);glow(x,y,78,.86);
    local(x,y,()=>{
      g.drawImage(state().boulder,-21,-21,42,42);
      oval(-6,-8,5,3,"#fff991");
      for(let i=0;i<6;i++) {
        const u=frac(i/6+tickCount/23);
        oval(13*sin(i*4+u),u*53,4*(1-u),6*(1-u),"#ffb316");
      }
    },tickCount*.06);
  }

  // The cracks are also the cuts for the falling pieces, in a 150px cell.
  const leftCut="M37 -7L61 17 46 28 72 52 69 98";
  const rightCut="M111 -7L94 17 100 29 72 52";
  const shards=[
    [29,28,-1,new Path2D(leftCut+"H-8V-7Z")],
    [74,16,0,new Path2D(rightCut+"L46 28 61 17 37 -7Z")],
    [117,28,1,new Path2D(rightCut+"L69 98H158V-7Z")]
  ];
  function crumble([l,r,y],age) {
    const width=r-l,water=heatLine(l),depth=water-y;
    if(age>84) return;
    for(const [pivot,h,side,cut] of shards) {
      const lift=side===0?2.7:1.2, gravity=.33;
      const hit=(lift+Math.sqrt(lift*lift+4*gravity*(depth-h)))/(2*gravity);
      const vx=side*1.65;
      const center=l+pivot*width/150;
      const drop=gravity*age*age-lift*age;
      if(drop<depth+70) {
        g.save();
        g.beginPath();g.rect(l-100,y-60,width+200,depth+60);g.clip();
        local(center+vx*age,y+h+drop,()=>{
          g.scale(width/150,1);g.translate(-pivot,-h);g.clip(cut);
          sprite(1,-5,-6,160,width*.56);
          g.beginPath();g.rect(0,2,150,width*.49-6);g.clip();
          paint(leftCut+rightCut,null,"#ffb23b",4);
        },age*(side*.048-.017));
        g.restore();
      }
      // Each impact has its own flare, spray and slower curl of steam.
      const t=age-hit, x=center+vx*hit;
      if(t<0 || t>53) continue;
      const u=t/53;
      glow(x,water,100,(1-u)**3);
      lit(x,water,147,1-u);
      oval(x,water,12+58*u,7*(1-u),"#fff193");
      for(let k=0;k<10;k++) {
        const f=t/(19+chance(k+pivot)*17);
        if(f<1) oval(x+(k-4.5)*19*f,water-(205+136*chance(k+2))*f*(1-f),
          4-2*f,7-4*f,k%2?"#fff685":"#ff8718");
      }
      g.save();puff(x+side*23*u,water-107*u,15+29*u,"255,204,138",.65*sin(PI*u));g.restore();
    }
  }

  function shelf(p,i) {
    const [l,r,y]=p;
    const a=state().cracks[i];
    const t=a===undefined?0:tickCount-a;
    const w=r-l;
    if(broken(i)) {
      crumble(p,t-splitAt);
      return;
    }
    local(l+(t>0?sin(t*1.8)*t*.055:0),y,()=>{
      sprite(1,-5,-6,w+10,w*.56);
      if(i!==undefined) {
        g.scale(w/150,1);
        g.save();g.beginPath();g.rect(0,2,150,w*.5-5);g.clip();
        paint(leftCut+rightCut,null,t?"#ffed78":"#541529",t?2+t*.04:2);
        g.restore();
        for(let j=0;j<6;j++) {
          const f=frac(j/6+tickCount/45);
          oval(20+110*chance(j+i*35),40+95*f*f,2,3,t?"#ffa135":"#ac674b");
        }
      }
    });
    lit((l+r)/2,y,136,.92);
  }

  function panic(x,y,dir) {
    local(x,y,()=>{
      g.scale(dir,1);
      for(let i=0;i<3;i++) {
        const f=frac(tickCount/21+i/3);
        local(-12-20*f,-7+(i-1)*12*f-12*sin(f*PI),()=>{
          g.globalAlpha=sin(PI*f);
          paint("M0 -6Q-7 4 0 5Q6 4 0 -6","#adf5ff","#473650",1.5);
        },1.9-i*.47);
      }
    });
  }

  // Pivot the free arm at the shoulder. His other hand holds his hat on.
  function panicPose(e,t,casting) {
    const running=casting && t>=22;
    const hop=casting || t<14?0:Math.max(0,sin((t-14)*PI/16));
    const wave=casting && t<0?.8:sin((t-14)*.31);
    const img=e.right[6];
    const scale=(e.h+e.pad.top)/168;
    g.scale(e.facing*scale,scale);
    if(!img?.naturalWidth) return;
    if(running) Stride.draw("search",null,19,0,207,168,1,e.travel/scale,true);
    local(-84,-161-hop*35,()=>{
      g.save();
      if(running) g.clip(new Path2D("M0 0H132V115H0Z"));
      g.clip(new Path2D("M0 0H132V84H98V111L90 114L105 129H130V168H0Z"));
      g.drawImage(img,0,0);
      g.restore();
      oval(100,66,3.7,4+2*hop,"#5c241e");
      local(90,87,()=>{
        paint("M-5 -9L12 -11V9H-6Z","#636336","#211215",4);
        paint("M10 -11L21 -10V10L10 10Z","#ffedd1","#211215",4);
        paint("M20 -7L40 -5Q46 -16 50 -13Q54 -11 50 -5L61 -8Q69 -8 65 -2L70 -1Q73 4 64 6Q67 12 57 12L42 9L20 7Z",
          "#ffc484","#211215",4);
      },t<14?-.9:-.65+.69*wave);
    },.05*wave);
    if(casting) return;
    // The net lies forgotten at his boots until he reaches for it.
    local(2,-20,()=>{
      paint("M-14 0H52",null,"#27151e",10);
      paint("M-14 0H52",null,"#d18842",5);
      g.drawImage(img,126,122,48,45,42,-12,48,45);
    },-.28);
  }

  function crewPaint(e,v) {
    const s=state(),a=s.meeting;
    const x=e.x+e.w/2,y=e.y+e.h;
    if(x<v.x-65 || x>v.x+v.w+65) return;
    const t=s.pleaAt===null?-1:tickCount-s.pleaAt;
    const pleading=e===s.scout && t>=0 && t<80;
    const casting=a && e===s.catcher && tickCount-a.at>=bridge.throw;
    const hit=casting?tickCount-a.at-bridge.burst:-1;
    if(e===s.catcher && s.noticed===null && !a) {
      // The distracted Rookie rubs his temple, then leans over the gap.
      const peek=ease((sin(tickCount*.045)-.29)*1.55);
      local(x-v.x,y-v.y,()=>{
        const scale=(e.h+e.pad.top)/56;
        g.scale(scale,scale);
        if(peek>.64) g.drawImage(e.right[7],-32,-55,69,56);
        else {
          g.drawImage(e.right[6],-29,-55,69,56);
          for(let i=0;i<2;i++) {
            const f=frac(tickCount/19+i/2);
            local(-18-7*f,-35+5*f,()=>{
              g.globalAlpha=sin(PI*f);
              paint("M0 0q-3 -4 2 -8",null,"#ffda81",1.7);
            });
          }
        }
      },.14*peek+.035*sin(tickCount*.45));
      lit(x,y-14,127);
    } else if(pleading || casting) {
      local(x-v.x,y-v.y,()=>{
        g.lineCap=g.lineJoin="round";
        panicPose(e,casting?hit:t,casting);
      },hit>=0 && hit<22?-.85*sin(PI*hit/22):0);
    } else drawBody(e,v);
    if(pleading || hit>=0 || e.phase==="windup") {
      panic(x-v.x,y-v.y-(e.h+e.pad.top)*.74,e.facing);
      lit(x,y-30,120);
    }
  }

  function camp() {
    const t=tickCount;
    // Cold shards catch the light high in the breach.
    local(210,0,()=>{
      paint("M-42 0H49L148 490H-158Z",grad(0,480,"#bddeff99","#71adf623","#95baff00"));
      for(let i=0;i<8;i++) {
        const x=i*14-48;
        local(x,0,()=>paint("M-8 0H9L-3 61Z","#bcf4ff","#6096db",2),.24*sin(i*37));
      }
    });
    lit(210,85,264,.82);
    const h=state().intro && t>=40 && t<=50?13*sin(PI*(t-40)/10):0;
    sprite(5,140,437+h,178,68-h);
    glow(230,461,114,.44);lit(230,440,160);
    sprite(2,574,315,355,187);
    drawGrabwellPlate(849,457,1.22);
    glow(775,390,128,.69);lit(775,393,235);
    for(let i=0;i<2;i++) {
      local(1180+i*74,402,()=>{
        paint("M-8 0V-146H8V0","#834940","#211328",3);
        paint("M-3 -142V-362",null,"#231627",5);
        paint("M3 -142V-362",null,"#bd8052",1);
        paint("M-19 -65H20V-53H-19Z","#cb8947","#3a2732");
      });
    }
    // Grabwell hauls its ore up, leaving the crew behind.
    const depart=state().pleaAt===null?0:ease((t-state().pleaAt-23)/74);
    const deck=284-389*depart;
    local(895,deck,()=>{
      paint("M-76 0V-318 M76 0V-318",null,"#241325",6);
      paint("M-75 0V-318 M77 0V-318",null,"#daa45e",1.6);
      paintMineCart(-46,-55,0);
      paint("M-89 0H89L78 16H-78Z","#a06841","#251628");
      drawGrabwellPlate(0,5,1.45);
      local(0,13,()=>paint("M44 0L43 39 53 49 50 64 M-39 0L-45 24 -42 40",null,"#cca874",3),.21*sin(t*.11));
    });
    lit(895,deck-24,157);
    sprite(2,1722,352,247,138);
    drawGrabwellPlate(1919,458,.91);
    glow(1861,405,101,.57);lit(1861,405,217);
    local(1605,484,()=>paintMineCart(-46,-55,0),-.2);
    // A few loose planks identify the broken crossing from either bank.
    local(2134,482,()=>{
      paint("M0 0Q35 30 38 95L46 100M-4 0Q14 49 12 81L17 109",null,"#d59760",3);
      for(let i=0;i<3;i++) local(13+6*i,14+25*i,()=>{
        paint("M-17 -5H18V5H-17Z","#9b5736","#3b1a26",2);
        paint("M-13 -4H14",null,"#ffbe64",1.5);
      },.47*sin(t*.06+i));
    });
    // The ends of a snapped bridge hang separately from the two banks.
    const a=state().meeting;
    const snapped=a?ease((t-a.at-bridge.burst)/14):+state().welcomed;
    local(2615,426+23*snapped,()=>{
      g.drawImage(state().stone,777,351,366,302,-49,-91,188,165);
    },.62+.39*snapped);
    local(4140,461,()=>{
      g.drawImage(state().stone,1165,351,361,302,-142,-92,190,164);
    },-.72);
  }

  // Trace the jaw above the far forefoot, fading the painted cheek into
  // the neck. Cache both expressions so the blink uses the same pivot.
  function jaw(wild,x) {
    const c=document.createElement("canvas");
    c.width=186;c.height=130;
    const p=c.getContext("2d");
    p.translate(186,0);p.scale(-1,1);
    p.drawImage(wild,x,32,186,130,0,0,186,130);
    p.resetTransform();
    p.globalCompositeOperation="destination-in";
    const fade=p.createLinearGradient(128,0,179,0);
    fade.addColorStop(0,"black");fade.addColorStop(1,"transparent");
    p.fillStyle=fade;
    p.fill(new Path2D("M0 0H186V81Q167 94 166 111L147 127Q99 128 62 112Q29 102 0 85Z"));
    return c;
  }

  // The same animal as the swimmer, seen from the bank. The throat and
  // gills fan open independently so the nose can dip to Momo's height.
  function guardian(a) {
    const t=tickCount-a.at,hit=t-bridge.burst,reply=sinceWelcome(a);
    const rise=ease((hit+30)/24)*(1-ease((reply-40)/28));
    if(!rise) return;
    const peer=ease((hit-5)/28),bow=ease(reply/23);
    const sneeze=a.gust?tickCount-a.gust.at:-1;
    const dip=sin(PI*progress(sneeze,0,22));
    const listen=a.cover/bridge.trust;
    const x=mix(2740,2598-35*peer-34*bow+19*dip,rise);
    const y=mix(661,311+54*peer+11*listen+28*bow-8*dip+3*sin(t*.11),rise);
    const flare=(1-.52*listen)*(1-ease((reply+1)/17));
    const breath=ease((hit+12)/9)*(1-ease((hit-1)/10));
    const blink=(reply>=10 && reply<48) || (sneeze>=0 && sneeze<13) ||
      (a.listening && t%154<13);
    const edge="#2b1027";
    lit(x+90,y,258);
    g.save();g.beginPath();g.rect(2410,120,630,470);g.clip();
    local(x,y,()=>{
      // A column of molten spots dims in sequence as she folds her gills.
      const skin=g.createLinearGradient(90,120,227,67);
      ["#38142d","#531d37","#7c3340","#542037","#30102a"].forEach((c,i)=>skin.addColorStop(i/4,c));
      const neck=new Path2D("M68 -39Q197 -42 219 159Q229 228 346 310H78Q122 236 110 144Q106 79 49 26Z");
      paint(neck,skin,edge,3);
      g.save();g.clip(neck);
      paint("M84 -28Q182 -15 200 114Q167 14 100 9Z","#cb63574a");
      paint("M149 -11Q181 11 191 30M197 47Q200 50 202 61",null,"#ef995b91",3);
      paint("M38 20Q139 20 148 134Q152 227 226 311H75Q87 212 90 125Q91 70 38 28Z",
        grad(20,201,"#a33b20","#ff9320","#b0381a","#702022"),edge,2);
      for(let i=0;i<6;i++) local(94+i*3,58+i*22,()=>{
        paint("M0 0Q10 2 31 -10Q22 3 0 0","#ffd15399");
        oval(14,3,5,1,"#ffb940ad");
      });
      for(let i=0;i<68;i++) {
        const py=chance(i)*203;
        oval(142+py*.27+47*chance(i+33),py,1+chance(i+6),2,i%2?"#260d293d":"#ff9c5d4f");
      }
      for(let i=0;i<6;i++) {
        const px=152+i*11,py=20+i*39+2*sin(t*.1+i);
        const r=12+4*sin(t*.13-i);
          const pulse=sin(PI*progress(reply,4+i*5,25+i*5));
          glow(px,py,51+27*pulse,.37+.4*flare+.5*pulse);
        local(px,py,()=>{
          oval(0,0,r+3,r,"#ce4017");oval(-1,-1,r,r*.8,"#ffab16");
          oval(-3,-3,r*.65,r*.52,"#ffdf31");oval(-6,-3,r*.3,r*.32,"#ffffa6");
          oval(1,-6,3,1.5,"#fff398");
        },i*.65);
      }
      g.restore();
      if(flare) local(117,-6,()=>{
        for(let i=0;i<5;i++) local(0,0,()=>{
          const k=flare*(.89+.1*sin(i+t*.3));
          g.scale(k,k);
          paint("M-2 11Q9 -27 40 -16Q71 -8 103 -26Q68 18 30 20Z",
            grad(-22,46,"#fff690","#ff8711","#c52919","#5c1930"),edge,3);
          paint("M13 2Q32 -7 61 -5",null,"#ffdd52",4);
          glow(83,-11,48,.48);
        },-1.55+.42*i+.09*sin(t*.2+i));
      });
      local(0,0,()=>{
        g.drawImage(state().heads[+blink],-3.36,-53.76,156.24,109.2);
        if(flare>.02) {
          g.save();g.globalAlpha=flare;
          paint("M45 -19Q65 -25 85 -40Q73 -41 50 -29Q39 -25 45 -19Z","#471428",edge,1.5);
          paint("M49 -26Q61 -32 78 -38",null,"#ff9650",1.5);
          paint("M6 9Q41 12 83 7Q46 19 6 9Z","#5d1424");
          g.restore();
        }
        if(breath>0 || dip>0) {
          paint("M4 6Q36 12 82 9Q35 40 5 21Z","#651128",edge);
          glow(15,11,92,breath+.54*dip);
        }
      },.12*(1-peer)-.08*bow);
      // The outstretched forepaw relaxes with the slow blink.
      local(158,77,()=>{
        g.rotate(.7*flare+.2+.09*sin(t*.08));
        g.scale(-1.02,1.02);
        g.translate(-31,-30);
        g.clip(new Path2D("M5 31C5 -3 60 -6 63 34Q75 46 87 52L94 59Q107 65 102 76L91 77Q95 91 81 91L70 84Q66 98 55 89L50 79Q44 77 41 70Q8 59 5 31Z"));
        g.drawImage(state().wild,517,111,108,102,0,0,108,102);
      });
    });
    g.restore();
    for(let i=0;i<19;i++) {
      const u=frac(i/19+t/32),r=(1-u)*7;
      const px=2720+chance(i)*205;
      oval(px,584+sin(i+t*.24)*5,16+8*u,3,"#ffdb50");
      oval(px+35*u,585-4*u*(1-u)*(18+102*chance(i+1)*(1-rise)),r,r*1.3,"#ffe170");
    }
    if(breath) {
      const reach=ease((hit+11)/10);
      glow(2445,240,128,.71*breath);
      for(let layer=0;layer<3;layer++) {
        for(let i=0;i<32;i++) {
          const u=i/32*reach,r=breath*(7+25*u)*(1-.27*layer);
          const px=mix(x+9,2427,u),py=mix(y+12,224,u)+sin(15*u+t*.7)*r*.34;
          oval(px,py,r*1.4,r,["#ff6a13","#ffbf17","#fffbc3"][layer]);
        }
      }
    }
    if(sneeze>=0) {
      // A warm huff, with a few little smoke rings following Momo.
      for(let i=0;i<9;i++) {
        const f=clamp((sneeze-i)/28,0,1);
        local(mix(x,cx()-26,f),mix(y+12,feet()-30,f)+sin(PI*f)*((i%3)*20-40),()=>{
          g.globalAlpha=.75*sin(f*PI);
          g.scale(.45+f,1);
          g.beginPath();g.ellipse(0,0,4+f*9,6+f*18,0,0,PI*2);
          g.strokeStyle=i%2?"#ffcd8a":"#fff4d1";g.lineWidth=3;g.stroke();
        },-.2);
      }
    }
    if(reply>=13 && reply<52) kindness(x-7,y-47,reply-13);
  }

  function castNet(a) {
    const t=tickCount-a.at,hit=t-bridge.burst;
    if(t<bridge.throw || hit>35) return;
    if(hit<0) {
      const u=(t-bridge.throw)/(bridge.burst-bridge.throw);
      const start=state().catcher.x+46;
      const x=mix(start,2445,u),y=mix(436,239,u)-104*sin(PI*u);
      lit(x,y,140);
      const cord=new Path2D();
      cord.moveTo(start,442);cord.quadraticCurveTo(x-85*u,452,x,y);
      paint(cord,null,"#281528",4);paint(cord,null,"#ed9c52",1.6);
      local(x,y,()=>{
        g.scale(.38+.62*u,.38+.62*u);
        paint("M-63 0Q-5 -58 19 -38V38Q-5 58 -63 0Z","#ffe4ac64","#351626",3);
        paint("M-41 -14L-19 28M-25 -26L8 40M-8 -35L18 15M-41 14L-19 -28M-25 26L8 -40M-8 35L18 -15",null,"#ffedbe",2);
        oval(17,0,11,40,"#41172a");
        oval(17,0,8,37,"#ff9d35");
        oval(17,0,5,34,"#6b3342");
        drawGrabwellPlate(-23,0,.87);
      },mix(-1.1,.56,u));
    } else {
      const f=hit/35;
      glow(2445,239,186,1-f);lit(2445,239,218,1-f);
      for(let i=0;i<32;i++) {
        const d=chance(i)*2*PI,r=f*(40+chance(i+21)*132);
        local(2445+r*cos(d),239+r*sin(d)+f*f*87,()=>{
          g.globalAlpha=1-f;
          paint("M-7 0L0 -4 5 0 -1 3Z",i%3?"#ffca39":"#5c2331","#ff7922",1);
        },i+t*.24);
      }
    }
  }

  function kindness(x,y,t) {
    local(x,y-t*.67,()=>{
      const k=ease(t/7)*(1-ease((t-22)/17));
      g.scale(k,k);
      glow(0,0,41,.71);
      paint("M0 -5C-13 -21 -27 -3 0 14C27 -3 13 -21 0 -5Z","#ff9562","#fff3ac",2);
    });
  }

  // One tentative dip, two heartbeats of light, then retreat. The same
  // little dance plays out beside Momo and in each unlit grove.
  function seeking(x,y,w,trust) {
    const u=tickCount%154, dip=sin(PI*progress(u,31,131));
    const f=trust+(1-trust)*.73*dip;
    const px=mix(x,cx()-11*player.facing,f);
    const py=mix(y,feet()-27,f)-17*sin(f*PI);
    const beat=sin(PI*progress(u,69,84))+sin(PI*progress(u,84,110));
    glow(px,py,55+38*beat,.34+.34*beat,"255,204,75");
    moth(px,py,w+4*beat,px>cx());
  }

  // A single light leads from the broken bridge to the first roost.
  function fugitive() {
    const s=state(),a=s.meeting;
    if(s.landed || cx()<1750) return;
    const t=tickCount;
    let x=2533+22*sin(t*.057),y=295+12*sin(t*.09);
    if(a) {
      const hit=t-a.at-bridge.burst,reply=sinceWelcome(a);
      const flee=ease((hit+30)/19);
      if(a.listening && at(bridge.wait,bridge.bank,202))
        return seeking(cx()-73+10*sin(t*.11),360+8*sin(t*.14),37,ease(a.cover/bridge.trust));
      const depart=ease((reply-29)/56);
      x=mix(mix(x,2430+sin(t*.13)*16,flee),ferry.start,depart);
      y=mix(mix(y,355+7*cos(t*.19),flee),455,depart)-116*sin(depart*PI);
      if(reply>=0) {
        x=mix(cx()-11,ferry.start,depart);
        y=mix(402,455,depart)-136*sin(depart*PI);
      }
    } else if(s.welcomed) {
      const f=s.ride?ease((t-s.ride.at)/64):0;
      x=mix(ferry.start,(s.ride?.x??0)+336,f)+12*sin(t*.07);
      y=455+10*sin(t*.12)-58*f;
      if(s.ride) {
        // The moth, a little ahead of its friends, has to squeeze
        // through the same narrow spaces between stone and lava.
        for(const px of teeth) y=mix(517,y,progress(Math.abs(x-px),22,108));
        const arrive=ease((t-s.ride.at-ferry.duration)/64);
        x=mix(x,roosts[0].x+9+43*cos(t*.039),arrive);
        y=mix(y,roosts[0].y-115+12*sin(t*.072),arrive);
      }
    }
    moth(x,y,36,!a || a.reply===null);
  }

  function swimmer() {
    const s=state(),a=s.ride,t=tickCount;
    if(s.meeting) {
      guardian(s.meeting);
      castNet(s.meeting);
    }
    const x=a?a.x:s.landed?ferry.stop:ferry.start;
    const y=ferry.top+(a?3*sin((t-a.at)*.08):0);
    const blink=t%161<14 || !s.welcomed;
    // Dip out of sight after the toss. Only a back that can still
    // carry her should look like a landing on the return trip.
    const dive=s.landed?ease((t-s.swamAt)/57):
      s.welcomed?0:s.meeting?1-ease((sinceWelcome(s.meeting)-61)/25):1;
    if(dive<1) glow(x+12,y+16,211,.46*(1-dive));
    g.save();
    g.beginPath();g.rect(x-260,y-35,490,107-15*dive);g.clip();
    if(dive<1) local(x-56*dive,y+83*dive,()=>{
      sprite(blink?7:6,-181,-21,410,104);
      for(let i=0;i<5;i++) {
        const f=frac(t/55+i/5);
        oval(-121-93*f,54+sin(i*1.5+f*6)*5,(1-f)*25,1.7,"#fff7ab");
      }
    },.24*dive);
    g.restore();
    if(dive<1) lit(x,y,240,1-dive);
    // Little bow waves overlap the feet to seat the animal in the river.
    if(dive<1) local(x,y+56,()=>{
      for(let i=0;i<12;i++) {
        const u=frac(t/41+i/12);
        oval(164-u*260,14+3*sin(t*.08+i),21,3,"#ffbd26");
        oval(132-u*260,4+4*sin(t*.09+i),12,2,"#ffed97");
      }
    });
    for(const px of teeth) local(px,0,()=>{
      // Narrow down to one low tooth. Its amber tip is the duck cue.
      paint("M-118 0H116L60 195 43 235 50 312 27 448 0 499 -32 433 -31 345 -67 247Z",
        grad(0,497,"#130b1e","#291331","#4b2247","#ff9243"),"#130d23",4);
      paint("M-63 63L-11 332 0 493 -30 426 -33 333Z","#281532");
      paint("M40 203L17 348 1 491 29 422Z","#7e3746");
      sprite(4,-161,-10,315,285);
      paint("M-12 466L0 499 7 473Z","#ffd588");
      glow(0,474,52,.46);
      lit(px,466,127);
    });
  }

  function grove(v) {
    const s=state(),t=tickCount;
    roosts.forEach(({x,y,caps},i)=>{
      if(x<v.x+v.w+140 && x>v.x-175) {
        sprite(8,x-95,y-110,177,113);lit(x,y-57,215);
        glow(x-18,y-65,114,.52+.1*sin(t*.11));
        if(s.bloom[i]===null && (i || s.landed)) {
          const mx=x+9+43*cos(t*.039),my=y-115+12*sin(t*.072);
          if(at(x,y,174)) seeking(mx,my,44,ease(s.still/bridge.trust));
          else moth(mx,my,47,true);
        }
      }
      // Paint the stems first. The tall stems used to cut right through
      // the landing surfaces of the two lower caps.
      caps.forEach(([l,r,h],j)=>{
        const open=capSize(i,j);
        if(!open || !nearView([l,r],v)) return;
        local((l+r)/2,h+(1-open)*37,()=>{
          g.scale(open,open);
          paint("M-12 32Q-43 99 -9 164T-18 512H28Q60 273 10 156T12 32Z",grad(25,210,"#a14355","#562249","#21102e"));
          paint("M-8 40Q-37 100 -5 162T-5 462",null,grad(48,176,"#ffbd56","#ba4b55","#2e1333"),3);
        });
      });
      caps.forEach(([l,r,h],j)=>{
        if(!nearView([l,r],v)) return;
        const width=r-l,c=(l+r)/2,open=capSize(i,j);
        if(!open) {
          for(let k=0;k<4;k++) {
            const u=frac(k/4+t/144);
            oval(c+18*sin(k+u*5),h+10-32*u,1.4,2.1,"#f7b15e");
          }
          return;
        }
        local(c,h+(1-open)*37,()=>{
          g.scale(open,open);
          glow(0,14,width*.77,.54);
          sprite(5,-width*.56,-5,width*1.12,65);
          if(open===1) {
            const landed=at(c,h,width/2+14);
            const rim=new Path2D();
            rim.moveTo(-width/2,11);rim.quadraticCurveTo(0,-9,width/2,11);
            paint(rim,null,landed?"#fffac8":"#ffd76abf",landed?4:2);
            if(landed) glow(0,2,width*.55,.67);
          }
          lit(c,h,151,.92);
          const age=t-(s.spores[l]??-52);
          if(age<52) {
            const f=age/52;
            glow(0,-5,167,.5*(1-f),"255,212,69");
            lit(c,h-41,236,1-f);
            for(let k=0;k<16;k++) {
              const dir=k%2?1:-1;
              const dx=dir*(19+chance(l+k)*52+f*56);
              const dy=6-f*(136+chance(k)*132)+119*f*f;
              g.save();
              glint(dx,dy,3+3*chance(k+7),k%3?"#ffed89":"#ffd1e4",1-f);
              g.restore();
            }
          }
          for(let k=0;k<6;k++) {
            const f=frac(t/85+k/6);
            oval(-width*.5+width*chance(k+l),20+62*f,1.4,2.3,"#ffcf67");
          }
        });
      });
    });
    if(!s.found && capSize(1,6)===1) {
      const [x,y]=baby;
      if(at(x,y,105)) seeking(x+36,y-78,34,ease(s.still/bridge.trust));
      else moth(x,y-44+6*sin(t*.08),34,true);
      glow(x,y-35,64,.8,"250,64,100");
    }
  }

  function companions(s,t) {
    const age=s.exit?t-s.exit.at:0;
    for(let i=0;i<(s.found?2:1);i++) {
      let x=cx()-(45+i*33)*player.facing+14*cos(t*.06+i);
      let y=feet()-78+i*24+9*sin(t*.09+i);
      let facing=player.facing<0;
      if(s.exit) {
        const u=age+10*i,warn=ease(age/18),flee=ease((u-56)/38);
        x=mix(x,14800+90*sin(u*.195),warn)-621*flee;
        y=mix(y,290+34*sin(u*.39),warn)-229*flee;
        facing=flee>0 || cos(u*.195)<0;
        if(flee===1) continue;
        glow(x,y,75,.48,"255,71,15");
        local(x,y,()=>{
          for(let j=0;j<3;j++) local((j-1)*13,-24+3*sin(t*.43),()=>{
            paint("M0 0V-10",null,"#fff5a5",2.4);
          },(j-1)*.6);
        });
      } else if(i) {
        const target=falls.find(([px])=>cover(px)>0);
        if(target) {
          const [px,h]=target,u=cover(px);
          x=mix(x,px+7*sin(t*.11),u);
          y=mix(y,h*.29+24+4*cos(t*.17),u);
          facing=x>cx();
          glow(x,y,60,.67,"255,131,41");
        }
      }
      moth(x,y,i?35:38,facing);
    }
  }

  function nest() {
    const a=state().exit,t=a?tickCount-a.at:0;
    const tilt=ease((t-83)/44),drop=clamp((t-127)/60,0,1);
    const x=14685+244*tilt+65*drop;
    const y=157+21*tilt+619*drop*drop;
    local(14850,0,()=>{
      g.fillStyle=grad(349,310,"#170c1900","#180a1fea","#070615");
      g.fillRect(0,349,580,330);
      paint("M278 469L332 398 398 405 421 356 572 372V690H291Z",
        grad(352,315,"#77353b","#241127","#0c0617"),"#211129",4);
      sprite(9,309,296,175);
      for(let i=0;i<17;i++) {
        const f=frac(tickCount/160+chance(i));
        g.save();puff(25+219*chance(i+1),640-239*f,14+f*29,"255,158,92",.19*sin(PI*f));g.restore();
      }
    });
    // The shell rests in a basalt cradle in the back wall, beyond reach.
    local(14679,242,()=>{
      sprite(1,-154,-11,297,113);
      sprite(9,-165,-114,178);
      sprite(9,17,-89,151);
    },.32*tilt);
    glow(x,y,187,.56+.12*sin(tickCount*.13));lit(x,y,232);
    local(x,y,()=>Magma.shell(state().egg,89),.16+.055*sin(t*1.4)*ease((t-69)/18)+2.74*tilt+drop);
    local(14679,243,()=>{
      for(let i=0;i<12;i++) local(-121+21*i,4*sin(i)+Math.abs(6-i)*-1.8,()=>{
        paint("M-20 4L-12 -10 0 -16 19 -6 16 7 5 13Z","#582f40","#2e162d",2);
        paint("M-12 -10L0 -16 13 -9",null,"#ff9c45",2);
      },.23*sin(i*7));
    },.32*tilt);
    if(t<70) return;
    for(let i=0;i<59;i++) {
      const u=t-70-45*chance(i+70);
      if(u<=0 || u>98) continue;
      const high=i%2===0;
      const px=(high?14695:14838)+(chance(i)-.45)*(80+u*4);
      const py=(high?221:390)-u*(1.8+chance(i+42)*3)+.145*u*u;
      local(px,py,()=>{
        const k=.4+chance(i+6);
        g.scale(k,k);
        paint("M-10 0L-4 -11 12 -2 5 10Z","#642b39","#ff9943",1.6);
      },u*.1+i);
    }
  }

  function landscape(v) {
    g=ctx;lights.length=0;
    g.save();
    g.lineJoin=g.lineCap="round";
    g.translate(0,-Math.max(0,v.y));
    vault(v);
    g.translate(-v.x,-Math.min(0,v.y));
    if(v.x<4170) camp();
    // One river under all the banks. Only draw the exposed stretches.
    basalt.forEach((p,i)=>{
      const [l,r]=[p[1],basalt[i+1]?.[0]??p[1]+130];
      if(nearView([l,r],v)) pool(l,r,heatLine(l));
    });
    for(const p of basalt) if(nearView(p,v)) rock(p);
    for(const [x,y,w] of [[54,492,161],[1188,402,97],[2290,429,92],[4075,465,124],
      [7342,444,107],[8776,460,145],[9790,522,109],[10347,522,171],[11125,243,81],
      [13270,457,147],[14599,390,102]]) {
      if(nearView([x,x+w],v)) sprite(9,x,y-w*.62,w);
    }
    if(v.x+v.w>2450 && v.x<4250) swimmer();
    if(v.x+v.w>4210 && v.x<7450) grove(v);
    for(const p of spire) if(nearView(p,v)) shelf(p);
    crust.forEach((p,i)=>{if(nearView(p,v)) shelf(p,i);});
    for(const p of falls) if(nearView([p[0],p[0]],v)) curtain(p);
    for(const p of vents) if(nearView([p[0],p[0]],v)) jet(p);
    if(v.x+v.w>14500) {
      nest();
      Crown.resting(overlook.x,overlook.y,-.83);
      if(Crown.eligible()) lit(overlook.x,overlook.y-20,70);
    }
    for(const [x,,y] of level.checkpoints) {
      if(!nearView([x,x],v)) continue;
      const h=y+40;
      local(x,h,()=>{
        paint("M-26 0L-19 -13 -12 -16 -8 -28 9 -28 14 -15 26 -2Z","#65506b","#281533");
        paint("M-10 -22L-15 -8 14 -8 M-13 -18H12",null,"#ec9980",2);
        const active=state().flag?.spot[0]>=x;
        glow(0,-42,active?84:41,.59);
        g.save();glint(0,-40,active?15:9,"#ffdb63",.8+.2*sin(tickCount*.09));g.restore();
      });
      lit(x,h-28,105);
    }
    for(let i=0;i<52;i++) {
      const u=frac(tickCount/211+chance(i+838));
      const x=v.x+frac(chance(i+90)-v.x*.00074)*1160+13*sin(u*5+i);
      const y=639-576*u;
      oval(x,y,1+chance(i),1.7,"#ffb75e91");
    }
    g.restore();
  }

  function drawWinter(v) {
    const t=tickCount;
    local(cx()-v.x,feet()-20-v.y,()=>{
      g.rotate(player.roll*PI);
      const scale=40/MOMO.box;
      const size=MOMO.frame*scale;
      const src=state().cold;
      const cell=i=>g.drawImage(src,i*MOMO.frame,MOMO.rows[player.action]*MOMO.frame,
        MOMO.frame,MOMO.frame,-size/2,20-MOMO.ground*scale,size,size);
      cell(player.col);
      if(player.action==="hide") cell(player.col+1);
      g.translate(0,20);
      Crown.sprite(src,player.action,player.col,size);
    });
    const f=clamp((t-40)/36,0,1);
    const hx=425-87*f, hy=491-232*f-112*sin(PI*f);
    lit(hx,hy-9,90);
    local(hx-v.x,hy-v.y,()=>{
      paint("M-17 1Q-17 -18 0 -19Q17 -18 17 1Z","#ffb526","#381c30");
      paint("M-21 1H22",null,"#ffd775",5);
      oval(10,-7,7,7,"#3e2441");oval(10,-7,4,4,"#fffaa4");
      glow(12,-7,43,.7);
    },2*PI*f);
  }

  function foreground(v) {
    const s=state(),t=tickCount;
    g.save();g.translate(-v.x,-v.y);
    if(s.intro) {
      for(let i=0;i<22;i++) {
        const u=t-6*chance(i);
        if(u<0 || u>76) continue;
        const scatter=Math.max(0,u-40);
        const y=u<40?-49+u*u*.30:440+scatter*(.22*scatter-7*chance(i*4));
        if(y>493) continue;
        local(210+(i%2?1:-1)*(36+chance(i+11)*(44+5*scatter)),y,()=>{
          paint("M-5 -3L0 -7 4 2 -1 7Z","#ddf9ff","#8bc0ed",1.3);
        },u*.22);
      }
    }
    if(!winter()) {
      const x=cx()+player.facing*9,y=feet()-(player.hidden?19:41);
      const n=s.bloom.filter(at=>at!==null).length;
      const glowSize=150+28*n+(s.found?55:0);
      lit(x,y,glowSize);
      lit(x+player.facing*93,y+10,glowSize*.88,.83);
      glow(x+player.facing*5,y,24,.33,"255,211,85");
      local(x,y,()=>{
        g.scale(player.facing,1);
        if(player.hidden) g.globalAlpha=.03;
        else if(s.meeting) g.globalAlpha=.24;
        const beam=g.createLinearGradient(0,0,197,0);
        beam.addColorStop(0,"#fff19646");beam.addColorStop(1,"#ffd44400");
        paint("M0 -3L198 -44V81L0 4Z",beam);
      },0);
      if(n) companions(s,t);
    } else lit(cx(),feet()-21,140);
    fugitive();
    celebration();
    g.restore();
    // Permanent lava light, the moving helmet, moths and weak rock rims
    // all contribute before applying the falloff once at half resolution.
    const p=s.mask;
    const w=Math.ceil(VIEW_W/2);
    if(s.shade.width!==w) s.shade.width=w;
    const deep=ease((cx()-3940)/690)*ease((7650-cx())/640);
    p.globalCompositeOperation="source-over";
    p.clearRect(0,0,w,338);
    p.fillStyle="rgba(10,3,19,"+(.49+.37*deep+.25*ease((3000-cx())/2100))+")";
    p.fillRect(0,0,w,338);
    p.globalCompositeOperation="destination-out";
    for(const [x,y,r,amount] of lights) {
      const l=(x-v.x)/2,h=(y-v.y)/2;
      const light=p.createRadialGradient(l,h,0,l,h,r*.5);
      light.addColorStop(0,"rgba(0,0,0,"+amount+")");
      light.addColorStop(.45,"rgba(0,0,0,"+amount*.72+")");
      light.addColorStop(1,"transparent");
      p.fillStyle=light;p.fillRect(l-r/2,h-r/2,r,r);
    }
    g.drawImage(s.shade,0,0,w*2,676);
    if(s.exit) {
      g.fillStyle="rgba(10,3,17,"+ease((t-s.exit.at-166)/39)+")";
      g.fillRect(0,0,v.w,v.h);
    }
  }

  function celebration() {
    const s=state(),x=cx(),t=tickCount;
    if(s.friendAt && t-s.friendAt<39) kindness(x,feet()-68,t-s.friendAt);
    if(t-s.flagAt<65) {
      const f=(t-s.flagAt)/65;
      const [px,,py]=s.flag.spot;
      local(px,py,()=>{
        for(let i=0;i<8;i++) glint(43*f*sin(i*PI/4),43*f*cos(i*PI/4),9*(1-f),"#fff6b3",1-f);
      });
    }
  }

  function face(s,i,x,y,size,dir=1) {
    local(x,y,()=>{
      g.scale(dir,1);
      g.drawImage(s.art.faces,i*448,0,448,448,-size/2,-size*MOMO.ground/MOMO.frame,size,size);
      Crown.frame(CROWN_POSES["cave/expressions"][i],0,0,size,1,"miner");
    });
  }
  function puzzled(s) {
    return s.puzzled!==null && tickCount-s.puzzled<64 && !player.hidden && !s.meeting?.gust;
  }
  function reacting() {
    const s=state(),a=s.meeting;
    return s.scene || a?.gust || (puzzled(s) && player.action==="stand") ||
      (a && tickCount-a.at>=bridge.burst && player.action==="stand" && !player.hidden);
  }
  function reaction(v) {
    const s=state(),a=s.meeting,t=s.age;
    const x=cx()-v.x,y=feet()-v.y,size=player.h*MOMO.frame/MOMO.box;
    g=ctx;
    if(s.scene==="wish") face(s,t<23?2:t<175?0:4,x,y-7*sin(PI*progress(t,12,40)),size);
    else if(s.scene==="memory") {
      const hop=sin(PI*progress(t,206,247));
      face(s,t<31?2:t<205?3:4,x,y-hop*21,size,-1);
      if(hop) PictureCue.rays(x+23,y-51-21*hop,-.66,.67*hop);
      if(t>219) PictureCue.heart(x-28,y-74-12*hop,10*sin(PI*(t-219)/63));
    } else if(a.gust) {
      local(x,y-20,()=>face(s,1,0,20,size),player.roll*PI);
    } else {
      const look=tickCount-a.at<bridge.burst+47?1:puzzled(s)?2:sinceWelcome(a)>46?4:3;
      face(s,look,x,y,size,player.facing);
    }
  }

  // Momo remembers the herd's springy backs. Surely she can just
  // vault onto this big one's nose and ride away in triumph?
  function wish(s,t) {
    const leap=progress(t,83,145),dip=sin(PI*progress(t,140,170)),swim=progress(t,160,217);
    const x=mix(-204,116,leap)+94*swim, y=78-38*leap-103*sin(PI*leap)+14*dip;
    sprite(0,-516,70,404,118);
    for(let i=0;i<8;i++) {
      const u=frac(t/42+i*.139);
      oval(244-u*440,112+i*6,18,.9,"#fff5c0");
    }
    local(56+94*swim,44+14*dip,()=>{
      g.scale(1,1-.15*dip);
      sprite(leap===1?7:6,-184,-14,385,91);
    });
    if(t<82) face(s,0,x,y,137);
    else if(leap<1) PictureCue.actor(leap<.5?"up":"down",Math.floor(t/6)%4,x,y,135);
    else {
      face(s,4,x,y,137);
      PictureCue.heart(x+50,y-96,20*progress(t,145,162));
    }
  }

  function dream(s,t) {
    g.save();g.globalAlpha*=.36;
    g.drawImage(artImage,0,2,1536,333,-501,-203,1100,434);
    g.restore();
    g.fillStyle=grad(91,109,"#fff795","#ff8c28","#bd465c");g.fillRect(-360,91,720,109);
    glow(66,90,151,.38*g.globalAlpha);
  }

  // In the rain at home, Mom once made herself small enough for
  // another little light to feel safe. Repeat the moth's two pulses.
  function rain(s,t) {
    const dark=1-progress(t,139,188);
    g.fillStyle=grad(-210,366,"#181448","#243771","#32879b","#b1fff1");
    g.fillRect(-370,-209,740,418);
    g.save();
    g.globalAlpha*=.81-.54*dark;
    g.drawImage(s.art.valley,-544+t*.17,-205,1020,408);
    g.restore();
    for(let i=0;i<90;i++) {
      const u=frac(t/31+chance(i)),y=-192+u*300;
      local(-358+chance(i+228)*758-58*u,y,()=>{
        g.globalAlpha*=.51*dark;
        paint("M0 0L-4 18",null,"#b4f3ff",1.5);
      });
    }
    oval(0,151,387,86,grad(63,130,"#79cca2bd","#227870c0","#164361c9"));
    for(let i=0;i<56;i++) {
      const x=320*cos(i*4.27),y=82+chance(i)*63;
      oval(x,y,7,2,"#b9fdd468");
    }
  }
  function memory(s,t) {
    const {foot}=Meadow.revelations;
    const bow=progress(t,80,113),nest=progress(t,112,160),rise=progress(t,177,233);
    const kid=progress(t,119,163);
    const px=mix(-178,-121,kid),x=mix(-31+27*sin(t*.12),-24,nest)+33*rise;
    const y=mix(-53+15*cos(t*.18),67,nest)-125*rise;
    oval(89,96,132,11,"#091e457a");oval(px,105,57,6,"#091e457a");
    if(bow<.7) local(92,96,()=>{
      g.scale(1+bow*.24,1-bow*.55);
      foot(s.art.mum[0],0,0,155,1,-.11*bow);
    });
    else foot(s.art.mum[1],97,96,225-12*sin(PI*bow),1,.02*sin(t/11));
    foot(s.art.foal[t<126?3:0],px,105-16*sin(PI*kid),101);
    const beat=sin(PI*progress(t,145,164))+sin(PI*progress(t,164,185));
    glow(x,y,71+34*beat,.53*g.globalAlpha,"255,195,62");
    wings(x,y,64+9*beat,rise>.35);
    for(let i=0;i<30;i++) {
      const u=progress(t,149+i,218+i);
      if(!u) continue;
      const px=-24+u*(chance(i)*560-245),py=53-u*(29+chance(i+50)*199);
      glow(px,py,18,u*.7*g.globalAlpha,"255,201,54");
      oval(px,py,3*u,3*u,"#fff693");
    }
    if(t>182) PictureCue.heart(-104,-16,21*progress(t,182,205));
  }

  function revelation(view) {
    const s=state(),z=VIEW_W/view.w,x=(cx()-view.x)*z;
    g=ctx;g.save();g.lineCap=g.lineJoin="round";
    if(s.scene==="wish") Meadow.revelations.thought(s,wish,37,189,
      {kind:"wish",x:569,y:211,tail:x+53,size:.92,backdrop:dream});
    else if(s.scene==="memory") Meadow.revelations.thought(s,memory,39,225,
      {kind:"memory",x:510,y:216,tail:x-58,dir:-1,size:.94,backdrop:rain});
    else if(puzzled(s)) {
      const t=tickCount-s.puzzled;
      local(x+40,(feet()-view.y-72)*z+5*sin(t*.14),()=>{
        g.globalAlpha=1-progress(t,40,64);
        const q="M-11 -9C-12 -30 22 -24 9 -7Q0 -2 0 4M0 15V16";
        paint(q,null,"#431433",12);paint(q,null,"#ffdf63",6);
      },.1*sin(t*.21));
    }
    g.restore();
  }
  return {map,load,begin,scripted,floor,story,step,zoom,camera,landscape,winter,drawWinter,foreground,
    reacting,reaction,revelation};
})();
