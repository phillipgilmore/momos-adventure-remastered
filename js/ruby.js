// From the pressure hull to the first promise. All positions in this file
// are world positions, including the rails the player jumps between.
const Ruby = (() => {
  const {sin,cos,PI}=Math, tau=2*PI;
  const ease=f=>{const u=clamp(f,0,1);return u*u*(3-2*u);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const center=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const state=()=>shared.geode;
  const sound=name=>playEffect("art/"+name+".mp3");
  const mint="92,245,240",rose="255,68,119",gold="255,184,67",violet="188,109,255";
  const stations=[
    {x:8970,steps:["hide"],light:rose},
    {x:9530,steps:["jump"],light:mint},
    {x:10115,steps:["left","hide"],light:gold}
  ];
  const fence=1110, chargeTime=18;
  const files={
    rig:"ruby_mine/headframe.png", lantern:"ruby_mine/supply-crates.png",
    ore:"ruby_mine/vein.png", chute:"ruby_mine/rubble-chute.png", cluster:"ruby_mine/geode-floor.png",
    mine:"ruby_mine/extraction.webp", shrine:"ruby_mine/embrace.webp", sky:"ruby_mine/orrery.webp",
    drill:"ruby_mine/breach.webp", ruby:"ruby_mine/ruby.png", cart:"ruby_mine/ore-cart.png",
    motor:"ruby_mine/borer.webp", skip:"ruby_mine/skip.webp",
    sun:"cloud/sunset.webp", earth:"beach/lagoon.webp",
    cub:"jungle/tiger.webp", child:"fall/momo.webp",
    family:"leaf/reunion.webp", gear:"lunar/gear.webp"
  };
  async function load() {
    const art={};
    await Promise.all(Object.entries(files).map(async ([name,path])=>{
      art[name]=await loadImage("art/"+path);
    }));
    return art;
  }

  function begin(art,retry) {
    shared.geode={art,scene:retry?null:"freight",age:0,flight:null,phrase:0,held:0,
      camera:null,ward:0,exposure:0,quiet:0,charge:0,opened:center()>fence? -100:null,
      broken:center()>level.bore.trigger,breakAt:null,impact:null,drillStart:null,
      songs:retry?rubyStorySeen.songs||0:0};
    if(!retry) player.y=-100;
    jumpHeld=keys.up;
  }
  const scripted=()=>!!state()?.scene || !!shared.rubyStory;
  function start(scene) {
    const s=state();
    s.scene=scene;s.age=0;s.px=center();s.py=feet();
    player.speed=player.downwardForce=0;
    player.hidden=false;
  }
  function portal(result) {
    start("gate");
    const s=state();
    s.result=result;
    s.gate=level.rubyPortals[result==="blue"?0:1];
  }
  function film() {
    const s=state();
    if(!s.scene) return false;
    const t=++s.age;
    const f=(a,d)=>ease((t-a)/d);
    jumpHeld=keys.up;
    if(s.scene==="freight") {
      if(t===1) sound("lunar/cart");
      const bounce=f(43,43);
      player.y=-100+480*f(0,43)-99*sin(bounce*PI);
      player.x=60+43*bounce;
      player.roll=2*bounce;
      if(t===43) {sound("cave/rumble");spray(77,420,"#ffbf78");}
      if(t===86) {player.roll=0;player.squash=1;sound("cave/chime");}
      if(t>=122) s.scene=null;
    } else if(s.scene==="promise") {
      if(t===1) sound("lunar/reveal");
      if(t===117) sound("meadow/answer");
      if(t>=224) s.scene=null;
    } else if(s.scene==="gate") {
      if(t===1) sound("lunar/echo");
      if(t===63) sound("lunar/whoosh");
      if(t>=146) finish(s.result);
    }
    animateMomo();
    tickEffects();
    return true;
  }
  function spray(x,y,color) {
    for(let i=0;i<15;i++) addEffect("sparkle",x,y,cos(2.4*i)*(2+i%5),sin(2.4*i)*3-1,3+i%5,color);
  }

  // Use the same arc for the hook, the landing strip and the rider. The
  // sling below the hook keeps a level rim as the cable changes angle.
  function sling(l,time) {
    const theta=Math.asin(l.reach/l.chain)*sin(tau*(time+l.phase)/l.period);
    const x=l.pivot+l.chain*sin(theta);
    const y=l.low-l.chain*(1-cos(theta));
    return {x0:x-l.w/2,x1:x+l.w/2,y};
  }
  function carryCargo() {
    if(player.downwardForce!==0 || center()<2900 || center()>6100) return;
    for(const l of level.lifts) {
      if(!l.crane && !l.basket) continue;
      const prev=liftFloor(l,tickCount-1);
      if(Math.abs(feet()-prev.y)>1 || player.x+player.w<=prev.x0+4 || player.x>=prev.x1-4) continue;
      const cur=liftFloor(l);
      player.x+=cur.x0-prev.x0;
      player.y=cur.y-player.h;
      return;
    }
  }

  // A full turn includes a long clear interval. The motor first breaks
  // the rail, then returns to the same hole on every stroke.
  function drillStroke() {
    const s=state(),d=level.bore;
    const age=s.drillStart===null?0:tickCount-s.drillStart;
    const phase=age%244;
    const low=ease((phase-35)/35)*(1-ease((phase-107)/34));
    const tip=d.floor-348+low*469;
    return {phase,tip,low,warning:phase<56 || phase>224,open:phase>=140 && phase<=224};
  }
  function boreHazard(s) {
    const d=level.bore;
    if(s.drillStart===null) {
      if(center()<d.trigger || center()>d.x+190) return;
      s.drillStart=tickCount;
    }
    if(Math.abs(center()-d.x)>570 || s.sinking) return;
    const {phase,tip}=drillStroke();
    if(phase===1 || phase===225) sound("lunar/scan");
    if(phase===109) sound("lunar/vent");
    if(tip>=d.floor && (s.impact===null || tickCount-s.impact>150)) {
      s.impact=tickCount;
      if(!s.broken) s.breakAt=tickCount;
      s.broken=true;
      sound("cave/rumble");
      for(const k of [-1,1]) spray(d.x+k*40,d.floor,"#ffd282");
    }
    // The hit width is the radius of the cone at Momo's head, with a
    // small margin around her ears. The wide housing never reaches ground.
    const reach=tip-player.y-6;
    if(reach>0 && Math.abs(center()-d.x)<14+Math.min(105,reach*.51)) finish("drilled");
  }

  // A short hop keeps the car's momentum, including over changes of slope.
  // At the broken rail a longer leap follows the receiving car as it rocks.
  function takeoff(cart) {
    const s=state(),x=center();
    const receiver=cart.transfer && cart.right-cart.x<100 &&
      shared.mineCarts.find(next=>next.receiver && next.left>cart.right &&
        next.left-cart.right<200 && !next.departed);
    const rake=level.oreSorters.find(o=>o.x>x-12 && o.x<x+158 && o.x<cart.right);
    if(!receiver && (!rake || cart.speed<=0)) return false;
    if(receiver && keys.left) return false;
    s.flight={target:receiver||cart,x,y:feet(),offset:x-cart.x-CART_WIDTH/2,age:0,
      transfer:!!receiver,duration:receiver?48:42};
    player.squash=-.8;
    sound(receiver?"lunar/whoosh":"cave/bounce");
    return true;
  }
  function vault() {
    const a=state().flight;
    const f=++a.age/a.duration, c=a.target;
    const target=c.x+CART_WIDTH/2;
    const x=a.transfer?mix(a.x,target,f):target+a.offset*(1-ease(f*3));
    player.x=x-player.w/2;
    player.y=mix(a.y,c.floor-CART_HEIGHT,a.transfer?f:1)-player.h-(a.transfer?138:111)*4*f*(1-f);
    player.downwardForce=f<.5?-1:1;
    player.speed=0;
    if(f>=1) {
      state().flight=null;
      player.downwardForce=0;
      player.squash=.85;
      spray(center(),feet(),"#ffb46f");
      if(a.transfer) sound("lunar/lock");
    }
  }
  function ring(gem,st,i) {
    if(!st.stood) {
      st.rang=tickCount;
      sound(i%2?"cave/chime":"lunar/charge");
      spray(center(),feet(),"#ff9bb6");
    }
    // A motionless pillow spreads her weight. The light turns steady and
    // the gem settles. She can wait here and watch the patrol beneath.
    st.quiet=player.hidden;
    if(st.quiet) {
      st.stood=0;
      if(gem.box[0]>level.galleryChase.gate && state().spent && !state().ward) {
        state().spent=false;
        spray(center(),feet(), "#9efffe");
        sound("lunar/charge");
      }
    }
  }
  // The security curtain samples ore from the fifth crystal. Redirect its
  // light by settling that ruby. A missed landing on the patrol floor still
  // has a second, much riskier option at the return terminal.
  function atRelay() {
    const [x,y,right]=level.rubies.find(g=>g.relay).box;
    return (center()>x-17 && center()<right+17 && Math.abs(feet()-y)<5) ||
      (center()>975 && center()<1060 && Math.abs(feet()-600)<5);
  }
  function security(s) {
    if(s.opened!==null) return;
    if(Math.abs(center()-fence)<player.w/2+4) return finish("zapped");
    s.charge=atRelay() && player.hidden ? s.charge+1 : 0;
    if(s.charge===1) sound("lunar/charge");
    if(s.charge===chargeTime) {
      s.opened=tickCount;
      sound("lunar/lock");
      spray(fence,102,"#a3fffa");
      spray(center(),feet(),"#fff4ae");
    }
  }
  // The lower gallery has one last Grabwell lamp. It scans the underside
  // of the staircase only. Rest in the beam and it accepts her as ore.
  const lamp={x:11412,y:2652,floor:2840};
  function beamX() {
    return lamp.x+144*sin(tickCount/45);
  }
  function inspect(s) {
    if(s.quiet===12 || feet()<lamp.y+10) return;
    const u=clamp((feet()-20-lamp.y)/(lamp.floor-lamp.y),0,1);
    const lit=Math.abs(center()-mix(lamp.x,beamX(),u))<20+u*42;
    if(lit && player.hidden) {
      if(++s.quiet===12) {sound("lunar/lock");spray(center(),feet(),"#8fffea");}
    } else s.quiet=0;
    if(lit && !player.hidden && !s.exposure) sound("lunar/scan");
    s.exposure=clamp(s.exposure+(lit && !player.hidden?1:-3),0,15);
    if(s.exposure===15) finish("spotted");
  }
  function drive() {
    const s=state();
    if(s.scene || shared.rubyStory) return;
    if(s.ward) s.ward--;
    security(s);
    boreHazard(s);
    if(endState) return;
    inspect(s);
    player.jumpLimit=center()<2370?2.25:3;
    // Settle her into the descending cage on boarding. Hold the descent
    // through the narrow rock throat even if Right is still held.
    const shaft=center()>level.forkLift.x ? level.forkLift : level.lifts.find(l=>l.descent && !l.fork);
    const cage=shared.service?.[shaft.x];
    if(cage?.phase==="depart" && feet()>=shaft.high-10 && center()>shaft.x-20 && center()<shaft.x+shaft.w+20) {
      player.x=toward(player.x,shaft.x+(shaft.w-player.w)/2,6);
      player.y=cage.y-player.h;
      player.downwardForce=player.speed=0;
      player.hidden=false;
      if(shaft.fork) {
        if(!s.descending) {s.descending=true;sound("cave/chime");}
      } else if(!s.sinking) {s.sinking=true;sound("lunar/cart");}
    }
    if(!rubyStorySeen.arrival || s.songs===stations.length) return;
    const next=stations[s.songs], dx=next.x-center();
    // In the last memory the smaller foal gets left behind. Go back for
    // her and flatten beside her, just as Mum did for Momo.
    const lost=s.songs===2;
    if(lost && Math.abs(dx-210)<39 && player.hidden) {
      // A player who notices her straight away needn't walk past first.
      s.waiting=true;
      s.phrase=1;
    }
    if(lost && dx<=100) s.waiting=true;
    if(dx>178 && !s.waiting) {s.held=0;return;}
    // A vertical crystal spans the catwalk until the pair agree. There
    // is no penalty for taking a moment or making a different gesture.
    if(dx<49) {player.x=next.x-49-player.w/2;player.speed=0;}
    const action=next.steps[s.phrase];
    const bow=player.hidden && onGround(player);
    const leap=player.downwardForce<0 && feet()<level.galleryWalk-28;
    const comfort=!lost || Math.abs(dx-210)<76;
    const answer=action==="left" ? s.waiting && keys.left && dx>=152 :
      action==="hide" ? bow && comfort : leap;
    s.held=answer ? s.held+1 : 0;
    if(s.held<(action==="hide"?20:2)) return;
    s.held=0;s.phrase++;
    sound("cave/chime");
    spray(next.x,level.galleryWalk-55,"#ffefac");
    if(s.phrase===next.steps.length) {
      s.phrase=0;
      s.rang=tickCount;
      s.waiting=false;
      rubyStorySeen.songs=++s.songs;
      if(s.songs===stations.length) s.ready=true;
    }
  }
  function settle() {
    if(state().ready && onGround(player)) {
      state().ready=false;
      start("promise");
      rubyStorySeen.promise=true;
      return true;
    }
    return false;
  }

  // The foal takes the first net for Momo. It melts into the same gold
  // leaf the player saw in the village, then the Wardens are live again.
  function deflect(e) {
    const s=state();
    if(!rubyStorySeen.promise || e.homeX<level.galleryChase.gate || (s.spent && !s.ward)) return false;
    if(!s.spent) {
      s.spent=true;s.ward=98;
      spray(center(),feet()-23,"#ffe079");
      sound("lunar/echo");
    }
    e.net=null;
    e.windup=0;e.netCooldown=100;
    return true;
  }
  function reveal() {
    if(!shared.rubyStory) return 0;
    const age=tickCount-shared.rubyStory.start;
    return ease((age-35)/87)*(1-ease((age-198)/80));
  }
  function atFork() {
    return ease((center()-10120)/270)*(1-ease((center()-10610)/355));
  }
  function zoom() {
    const s=state();
    if(s.scene==="gate") return 1+.52*ease((s.age-10)/103);
    if(s.scene==="freight") return 1+.23*(1-ease((s.age-60)/62));
    return 1-.16*reveal()-.24*atFork();
  }
  function camera(view) {
    const s=state();
    if(s.scene==="freight") view.y=Math.max(0,feet()-view.h*.77);
    else if(center()<2325) view.y=clamp((feet()-270)*.94,-195,267);
    else if(center()<8270) {
      const cart=riddenShuttle() || s.flight?.target;
      if(center()>=7680) view.y=level.bore.floor-368;
      else if(cart) view.y=cart.floor-view.h*.76;
      else if(center()>2990 && center()<3900) view.y=clamp(feet()-288,118,246);
      else if(center()>5200 && center()<6100) view.y=clamp(feet()-300,398,575);
    } else if(shared.rubyStory || center()>8570 && center()<10450) {
      view.x+=view.w*.23*reveal();
      view.y=level.galleryWalk-view.h*.76;
    }
    view.y=mix(view.y,level.galleryWalk-186,atFork());
    if(s.scene==="gate") {
      const p=ease(s.age/79);
      view.x=mix(view.x,s.gate.x-view.w/2,p);
      view.y=mix(view.y,s.gate.y-view.h/2,p);
    }
    const dt=tickCount-s.lastDraw;
    s.camera=s.camera==null ? view.y : mix(s.camera,view.y,1-.885**dt);
    s.lastDraw=tickCount;
    view.y=clamp(s.camera,-195,collision.height-view.h);
    if(s.impact!==null && center()<8300) {
      const shock=1-ease((tickCount-s.impact)/24);
      view.x+=shock*sin(tickCount*1.93)*4;
      view.y+=shock*cos(tickCount*1.1)*6;
    }
  }


  function light(x,y,r,rgb,p) {
    ctx.save();halo(x,y,r,rgb,p);ctx.restore();
  }
  function star(x,y,r,color,p) {
    ctx.save();glint(x,y,r,color,p);ctx.restore();
  }
  function stroke(x,y,u,v,w,c) {
    ctx.lineWidth=w;ctx.strokeStyle=c;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function loop(x,y,w,h,c,weight=2,angle=0) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,tau);
    ctx.lineWidth=weight;ctx.strokeStyle=c;ctx.stroke();
  }
  function dot(x,y,r,c) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill();
  }
  function image(pic,x,bottom,w) {
    const h=w*pic.height/pic.width;
    ctx.drawImage(pic,x-w/2,bottom-h,w,h);
  }
  function frame(pic,crop,x,y,w,dir=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
    const h=w*crop[3]/crop[2];
    ctx.drawImage(pic,...crop,-w/2,-h,w,h);
    ctx.restore();
  }
  function leaf(x,y,size,angle) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
    ctx.beginPath();ctx.moveTo(-13,0);ctx.quadraticCurveTo(-4,-13,14,-2);
    ctx.quadraticCurveTo(2,11,-13,0);ctx.fillStyle="#ffe38b";ctx.fill();
    stroke(-15,2,9,-2,1.6,"#c87230");ctx.restore();
  }
  function shimmer(x,y,r,c,t=tickCount) {
    light(x,y,r,c,.52+.08*sin(t/12));
    for(let j=0;j<18;j++) {
      const f=((t+13*j)%101)/101;
      star(x+sin(71*j+f)*r*.59,y+(1-2*f)*r*.53,2+j%5,"#fffddc",sin(f*PI)*.8);
    }
  }

  function wash(view,color) {
    ctx.fillStyle=color;
    ctx.fillRect(0,0,view.w,view.h);
  }

  // The winch drums turn as the hoist takes up cable. These run both
  // on the distant painted booms and on the live payloads.
  function drum(x,y,r,turn) {
    ctx.save();ctx.translate(x,y);ctx.rotate(turn);
    dot(0,0,r,"#2c1428");loop(0,0,r*.86,r*.86,"#d47a30",r*.13);
    for(let i=0;i<6;i++) {
      ctx.rotate(PI/3);
      stroke(0,0,r*.78,0,r*.13,"#a94926");
      stroke(0,0,r*.72,0,r*.055,"#ffd36d");
      dot(r*.79,0,r*.062,"#ffda70");
    }
    dot(0,0,r*.35,"#873a2f");dot(0,0,r*.21,"#ffce6d");
    ctx.restore();
  }

  function cable(x,y,u,v,w) {
    stroke(x,y,u,v,w,"#25142a");
    stroke(x-1,y,u-1,v,w*.28,"#ca8551");
  }

  function crane(l,view,cab) {
    const t=tickCount,px=l.pivot-view.x,py=l.low-l.chain-60-view.y;
    const x=(cab.x0+cab.x1)/2-view.x,y=cab.y-view.y,w=l.w;
    // The spreader hangs vertically under the moving point of the cable.
    for(const d of [-1,1]) {
      cable(px+d*12,py,x+d*4,y-63,5);
      cable(x,y-60,x+d*w*.44,y+1,4.5);
    }
    const phase=(x-px)*.043;
    drum(px,py,22,phase);
    drum(x,y-60,11,-phase);
    image(state().art.skip,x,y+w*.327,w*1.03);
    light(x,y+6,59,gold,.27);
    for(const d of [-1,1]) {
      light(x+w*.29*d,y+13,20,gold,.65);
      dot(x+w*.29*d,y+13,2.7,"#fff3aa");
    }
    star(x-13,y-7,7,"#fff5ca",.6+.4*sin(t*.11+l.phase));
    drawGrabwellPlate(x,y+20,.93);
  }

  function gantry(view) {
    if(view.x+view.w<2990 || view.x>4020) return;
    for(const l of level.lifts) {
      if(!l.crane) continue;
      const x=l.pivot,y=l.low-l.chain-60;
      for(const v of [y,y-22]) {
        stroke(x-119,v,x+119,v,7,"#36182b");
        stroke(x-119,v-2,x+119,v-2,2,"#b86745");
      }
      for(let j=-112;j<112;j+=28) {
        stroke(x+j,y,x+j+14,y-21,5,"#7c3e41");
        stroke(x+j+14,y-21,x+j+28,y,5,"#7c3e41");
      }
      for(const d of [-1,1]) {
        cable(x+104*d,y-22,x+104*d,y-440,9);
        dot(x+104*d,y,6,"#ed9f3e");
        light(x+104*d,y,30,gold,.58);
      }
    }
  }

  // A tapered steel core with a turning helical cutting edge. The outer
  // flights and the darker return faces pass around the same spindle.
  function auger(x,y,length,radius,angle,turn) {
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);
    const steel=ctx.createLinearGradient(-radius,0,radius,0);
    for(const [p,c] of [[0,"#301e39"],[.15,"#8b4840"],[.31,"#ffc27d"],[.43,"#975742"],
      [.55,"#663442"],[.78,"#211328"],[.94,"#367586"],[1,"#c1fdff"]]) steel.addColorStop(p,c);
    const brass=ctx.createLinearGradient(-radius,0,radius,0);
    for(const [p,c] of [[0,"#a15036"],[.18,"#ffbd45"],[.32,"#fff4bd"],[.48,"#f7a434"],
      [.75,"#81352d"],[.92,"#3b404c"],[1,"#72e4e7"]]) brass.addColorStop(p,c);
    const pitch=length/5;
    paintMineFacet([[-radius,0],[radius,0],[0,length]],steel,"#261733",2);
    ctx.beginPath();ctx.moveTo(-radius,0);ctx.lineTo(radius,0);ctx.lineTo(0,length);
    ctx.closePath();ctx.clip();
    for(let j=-1;j<6;j++) {
      const start=(j+(turn/tau%1))*pitch;
      const points=[];
      for(let i=0;i<=20;i++) {
        const a=PI*i/20,v=start+i*pitch/40;
        const f=1-v/length;
        points.push([-cos(a)*radius*f,v+sin(a)*radius*f*.13]);
      }
      const lip=points.map(([u,v])=>[u*.92,v+.28*pitch]);
      paintMineFacet([...points,...lip.reverse()],brass,"#532534",1.7);
      ctx.beginPath();
      for(const [u,v] of points) ctx.lineTo(u,v);
      ctx.lineWidth=Math.max(1,radius*.025);ctx.strokeStyle="#ffe7ab";ctx.stroke();
      // Three studs per revolution, visible only on the facing side.
      for(let i=0;i<3;i++) {
        const a=turn+i*tau/3;
        if(sin(a)<0) continue;
        const u=cos(a)*radius*(1-j/5),v=j*pitch+pitch*.52;
        dot(u,v,radius*.032,"#481d31");dot(u-1,v-1,radius*.014,"#ffc179");
      }
    }
    ctx.restore();
  }

  function vapor(x,y,w,dir,phase) {
    for(let i=0;i<8;i++) {
      const u=(phase+i/8)%1;
      light(x+dir*w*(u+sin(i*7+u*4)*.16),y-w*(u*u+.19*u),
        8+w*(.2+.48*u),"209,234,255",.28*(1-u));
    }
  }

  function powerHouse(view) {
    const s=state(),t=tickCount,d=level.bore;
    if(view.x+view.w<d.x-190 || view.x>d.x+230 || view.y>d.floor+120) return;
    const {phase,tip,low,warning,open}=drillStroke();
    const quiet=s.drillStart===null || s.sinking;
    const pulse=.6+.4*sin(t*.32), hue=quiet?gold:warning?rose:open?mint:gold;
    const x=d.x,y=d.floor,r=d.radius;
    if(!s.broken) {
      for(const h of [1,13]) {
        stroke(x-r,y+h,x+r,y+h,9,"#301b30");
        stroke(x-r,y+h,x+r,y+h,4,"#f1b763");
      }
      for(let j=-3;j<=3;j++) stroke(x+j*23,y+6,x+j*23,y+23,8,"#93483d");
    } else {
      const crack=t-s.breakAt;
      if(s.breakAt!==null && crack<45) {
        for(let j=-3;j<=3;j++) {
          ctx.save();ctx.translate(x+j*(19+crack*.51),y+crack*(.24*crack-2+sin(j*2)*2.3));
          ctx.rotate(j*crack*.079);
          paintMineFacet([[-14,0],[14,0],[9,23],[-11,30]],"#582d4f","#db8278",2);
          stroke(-13,0,13,0,5,"#fac068");ctx.restore();
        }
      }
      const g=ctx.createLinearGradient(0,y-29,0,y+164);
      g.addColorStop(0,"#92faff00");g.addColorStop(.36,"#428fdc44");g.addColorStop(1,"#7efaff99");
      ctx.fillStyle=g;ctx.fillRect(x-r,y,r*2,200);
      light(x,y+65,184,mint,.67);
      for(let i=0;i<24;i++) {
        const u=(t/141+i*.417)%1;
        star(x+r*.91*sin(i*13.1+u),y+98-192*u,2+i%5,"#c1ffff",.9*sin(PI*u));
      }
    }
    const top=tip-202;
    if(!quiet && warning) {
      const g=ctx.createLinearGradient(x-r,0,x+r,0);
      g.addColorStop(0,"#ff174047");g.addColorStop(.5,"#ff144112");g.addColorStop(1,"#ff174047");
      ctx.fillStyle=g;ctx.fillRect(x-r,top,r*2,Math.max(0,y-top));
      for(const dir of [-1,1]) stroke(x+r*dir,top,x+r*dir,y,2,"#ff656090");
    }
    for(const dir of [-1,1]) {
      const u=x+dir*(r+8);
      drawMineLiftDeck(u-17,y,34,18);
      dot(u,y-7,7,"#2c1831");
      dot(u,y-7,4.8,quiet?"#ffc363":open?"#69ffe8":"#ff474a");
      light(u,y-7,39,quiet?gold:open?mint:rose,.6+.37*pulse);
      if(open || low>.8) vapor(x+dir*r,y+9,46,dir,t*.021);
    }
    ctx.save();
    ctx.translate(x+low*1.5*sin(t*1.5),top);
    for(const dir of [-1,1]) {
      const u=67*dir-19;
      const steel=ctx.createLinearGradient(u,0,u+38,0);
      for(const [k,c] of [[0,"#190f25"],[.1,"#934e36"],[.21,"#ffcb77"],[.35,"#985033"],
          [.52,"#462636"],[.8,"#201222"],[.92,"#78423a"],[1,"#1c1025"]]) steel.addColorStop(k,c);
      ctx.fillStyle=steel;
      ctx.fillRect(u,-540,38,394);
    }
    auger(0,0,202,105,0,t*.39);
    drawMineLiftDeck(-112,-15,224,28);
    image(s.art.motor,0,-4,225);
    light(0,-112,96,hue,.38+pulse*.36);
    star(0,-112,16,"#fff5bb",pulse);
    drawGrabwellPlate(0,-46,1.36);
    if(phase>=107 && phase<150)
      for(const dir of [-1,1]) vapor(91*dir,-70,112,dir,t*.031);
    ctx.restore();
    if(low>.73) {
      light(x,y,155,gold,.88);
      for(let j=0;j<47;j++) {
        const u=(t*.049+j*.33)%1,dir=j%2?1:-1;
        const v=y-11-u*(135+58*sin(j*4))+153*u*u;
        const z=x+dir*(34+u*(70+60*cos(j)));
        stroke(z,v,z+dir*9,v-5+u*13,2,"#ffb15a");
        star(z,v,j%4+2,"#fff6c9",1-u);
      }
    }
  }


  function animateWorks(pic,x,y,w,h,alpha,deep) {
    const t=tickCount;
    ctx.save();ctx.translate(x,y);ctx.scale(w/910,h/(deep?455:364));
    ctx.globalAlpha=alpha;
    const cranes=deep?[[515,118,182,26]]:[[380,80,170,33],[775,43,107,31]];
    for(const [px,py,base,r] of cranes) {
      const angle=t*.025+px;
      const u=px+3*sin(angle),v=base+2.5*cos(1.27*angle);
      // A taut hoist and a short pair of slings under the block.
      for(const dir of [-1,1]) {
        stroke(px+dir*2,py,u+dir*1.6,v-25,1.4,"#491e32");
        stroke(u,v-25,u+dir*r*.79,v-6,1.6,"#522038");
      }
      drum(px,py,9,angle*.56);
      drum(u,v-25,5,-angle);
      image(pic,u,v+r*.61,r*2.17);
      light(u,v-7,23,rose,.28+.17*cos(t*.063));
      star(u-4,v-8,3.2,"#ffddad",.5+.45*sin(t*.046));
    }
    if(deep) {
      drum(582,218,17,t*.019);
      vapor(637,79,74,-1,t*.0068);
      vapor(617,103,45,-1,t*.008);
      ctx.save();
      ctx.globalAlpha*=.36;
      auger(746,207,113,46,-PI/2,t*.205);
      ctx.restore();
      for(let j=0;j<6;j++) {
        const a=t*.07+j*.93;
        light(859+12*cos(a),209+29*sin(a),36,mint,.42);
      }
    } else {
      drum(296,146,14,t*.023);
      vapor(156,68,52,-1,t*.008);
      vapor(542,136,38,-1,t*.01);
      ctx.globalAlpha*=.42;
      auger(574,158,39,11,-1.74,t*.22);
    }
    ctx.restore();
  }

  // An ancient disc replaces the industrial lift. Stepping on it carries
  // Momo to the sea route. A running leap reaches the solar gallery.
  function portalLift(x,y,w) {
    const t=tickCount;
    ctx.save();ctx.translate(x+w/2,y);
    for(const d of [-1,1]) {
      const u=d*w*.38;
      light(u,17,40,mint,.53);
      for(let i=0;i<8;i++) {
        const f=(t*.014+i*.125)%1;
        star(u+sin(i+f*5)*11,21+71*f,4,"#a4fffc",1-f);
      }
    }
    const rim=ctx.createLinearGradient(0,0,0,39);
    for(const [n,c] of [[0,"#fff8cb"],[.08,"#efaa62"],[.21,"#402443"],[.64,"#241638"],[.72,"#e29250"],[1,"#5d283b"]]) rim.addColorStop(n,c);
    paintMineFacet([[-w/2,0],[w/2,0],[w*.37,29],[0,42],[-w*.37,29]],rim,"#e7ac6a",2);
    for(let i=-3;i<=3;i++) {
      const v=23*i;
      paintMineFacet([[v,9],[v+5,16],[v,23],[v-5,16]],i===0?"#ffbb74":"#7dfdf0","#ffe198",1);
    }
    ctx.restore();
  }

  function fork(view) {
    const {x,w,low,high}=level.forkLift,t=tickCount;
    if(view.x>x+w+135 || view.x+view.w<x-4) return;
    // A carved, solid end wall on the lower side of the bridge.
    const pier=ctx.createLinearGradient(x-98,0,x,0);
    for(const [u,c] of [[0,"#25113300"],[.27,"#251230"],[.8,"#56334e"],[1,"#211733"]]) pier.addColorStop(u,c);
    ctx.fillStyle=pier;ctx.fillRect(x-98,high+30,98,low-high-29);
    stroke(x-6,high+23,x-6,low,8,"#432039");
    stroke(x-4,high+23,x-4,low,2,"#e0a05b");
    for(let j=0;j<5;j++) {
      const v=high+56+j*57;
      paintMineFacet([[x-23,v-17],[x-13,v],[x-23,v+17],[x-33,v]],"#341531","#ae6a49",2);
      star(x-23,v,7,"#ffde84",.65);
    }
    const u=x+w+26;
    if(!rubyStorySeen.promise) return;
    for(const sun of [true,false]) {
      const y=(sun?high:low)-90+sin(t*.04)*5,c=sun?gold:mint;
      light(u,y,56,c,.58);
      dot(u,y,19,"#230f34");loop(u,y,20,20,sun?"#ffd46b":"#a9fff1");
      if(sun) {
        dot(u,y,9,"#ffdb78");
        for(let i=0;i<8;i++) {
          const a=i*PI/4+t*.013;
          stroke(u+11*cos(a),y+11*sin(a),u+15*cos(a),y+15*sin(a),2.7,"#fff4b7");
        }
      } else {
        for(const dy of [-6,1,8]) {
          ctx.beginPath();ctx.moveTo(u-12,y+dy);
          ctx.bezierCurveTo(u-4,y+dy-8,u+4,y+dy+8,u+12,y+dy);
          ctx.strokeStyle="#8affee";ctx.lineWidth=2.5;ctx.stroke();
        }
      }
    }
  }


  function works(view) {
    const {art}=state(),t=tickCount;
    const lower=ease((view.x-3820)/1110);
    const h=600,w=h*art.mine.width/art.mine.height;
    const x=(view.w-w)*ease((view.x+750)/4240),y=-clamp((view.y+195)*.087,0,h-view.h);
    const width=h*art.drill.width/art.drill.height;
    // Bring the distant head out of frame as the crossing takes over.
    const u=(view.w-width)*ease((view.x-3990)/3710)*(1-.65*ease((view.x-7130)/490));
    if(lower<1) ctx.drawImage(art.mine,x,y,w,h);
    if(lower>0) {
      ctx.save();ctx.globalAlpha=lower;
      ctx.drawImage(art.drill,u,y,width,h);
      ctx.restore();
    }
    if(lower<1) animateWorks(art.skip,x,y,w,h,1-lower,false);
    if(lower>0) animateWorks(art.skip,u,y,width,h,lower,true);
    const drill=mix(x+w*.668,u+width*.946,lower),bore=y+h*mix(.42,.46,lower);
    const heat=Math.max(0,sin(t/17))*Math.abs(1-2*lower);
    light(drill,bore,104,gold,heat*.55);
    for(let i=0;i<17;i++) {
      const p=(t*.042+i*.37)%1;
      star(drill-52*p,bore-43*p*sin(i*7)+57*p*p,2+i%4,"#fff4a4",heat*(1-p));
    }
    wash(view,"rgba(24,9,47,"+(.32+ease(view.y/1500)*.08)+")");
    const shade=ctx.createLinearGradient(0,0,0,view.h);
    shade.addColorStop(0,"#160d3300");shade.addColorStop(.68,"#12082864");shade.addColorStop(1,"#10062299");
    wash(view,shade);
    for(let i=0;i<45;i++) {
      const f=(t*.004+i*.173)%1;
      const u=((i*481+5000-view.x*.47)%870)-33;
      star(u+sin(i+f*6)*13,view.h*(1-f),1+i%3,"#ffc5aa",sin(f*PI)*.68);
    }
  }

  function basket(x,y,w) {
    ctx.save();ctx.translate(x,y);
    for(const u of [10,w-10]) {
      stroke(u,-570,u,9,6,"#251529");
      stroke(u-1,-570,u-1,9,1.5,"#d79966");
      for(let j=0;j<7;j++) {
        const v=-24-j*63;
        stroke(u-3,v,u+3,v,5,"#73334a");
        stroke(u-3,v-2,u+3,v-2,1.4,"#ffd290");
      }
    }
    ctx.save();ctx.scale(w/92,1);
    drawCartOre(0,-6);ctx.restore();
    // Reuse the reinforced Grabwell wagon tub without the wheels.
    frame(state().art.gear,[42,673,461,177],w/2,52,w+6);
    stroke(1,2,w-1,2,3,"#fff3ad");
    drawGrabwellPlate(w/2,32,1.1);
    light(w/2,1,54,gold,.28);
    for(const u of [5,w-5]) {
      dot(u,3,5,"#743949");dot(u,3,2.5,"#fff2b6");
    }
    ctx.restore();
  }

  function sanctuary(view) {
    const s=state(),story=shared.rubyStory,t=tickCount;
    const age=story?t-story.start:rubyStorySeen.arrival?500:0;
    const open=ease((age-42)/80);
    const stars=ease((view.x-9580)/590);
    const h=view.h*1.06,w=h*s.art.shrine.width/s.art.shrine.height;
    const x=(view.w-w)*ease((view.x-8240)/1700),y=-h*.017;
    const kiss=x+w*.447, brow=y+h*.36;
    wash(view,"#110924");
    if(stars<1) {
      ctx.save();
      ctx.globalAlpha=(.045+.955*open)*(1-stars);
      ctx.drawImage(s.art.shrine,x,y,w,h);
      ctx.restore();
      const pulse=.5+.5*sin(t*.09);
      const goldLight=ease((age-27)/46)*(1-stars);
      light(kiss,brow,108+26*pulse,gold,goldLight*.67);
      star(kiss,brow,(13+11*pulse),"#fffcc9",goldLight);
      for(const [u,v] of [[.404,.65],[.564,.61],[.504,.068]]) {
        const a=goldLight*ease((age-87)/43);
        light(x+w*u,y+h*v,63,gold,.65*a);
        star(x+w*u,y+h*v,13+10*pulse,"#fffcd4",a);
      }
      if(story && age>105) {
        const f=ease((age-105)/67);
        ctx.save();ctx.globalAlpha=1-ease((age-210)/55);
        cord(kiss,brow,center()-view.x,feet()-view.y-33,f);
        const u=mix(kiss,center()-view.x,f);
        const v=mix(brow,feet()-view.y-33,f)+36*sin(f*PI);
        light(u,v,63,gold,.74);leaf(u,v,1.2,-f*7);
        ctx.restore();
      }
    }
    if(stars>0) {
      const height=view.h*1.07,width=height*s.art.sky.width/s.art.sky.height;
      const u=(view.w-width)*ease((view.x-9860)/3200),v=-.06*(view.y-1980);
      ctx.save();ctx.globalAlpha=stars;
      ctx.drawImage(s.art.sky,u,v,width,height);
      const a=u+width*.507,b=v+height*.134;
      for(let j=0;j<4;j++) {
        const r=78+j*61,theta=j*9+t*.003*(5-j);
        loop(a,b,r,.33*r,"#ffd58673",.85);
        const px=a+cos(theta)*r,py=b+sin(theta)*r*.33;
        dot(px,py,3+j,"#ffdea2");light(px,py,23,gold,.97);
      }
      star(a,b,27+6*sin(t*.07),"#fffacd",1);
      ctx.restore();
    }
    const g=ctx.createLinearGradient(0,0,0,view.h);
    const dark=.32*open*(1-reveal())+.12*stars;
    g.addColorStop(0,"rgba(17,9,40,"+dark+")");
    g.addColorStop(.46,"rgba(18,6,44,"+dark+")");
    g.addColorStop(.75,"rgba(24,8,44,"+(.71-reveal()*.33)+")");
    g.addColorStop(1,"#100b25ed");
    wash(view,g);
    for(let j=0;j<64;j++) {
      const f=(t/280+j*.141)%1;
      const u=(j*134.8-view.x*.39+5600)%(view.w+19);
      star(u+12*sin(f*tau),view.h*(1-f),2+j%5,"#ffebb5",(.1+.73*open)*sin(f*PI));
    }
  }

  // The thin inlaid viaduct replaces the mine's steel decking here.
  function bridge(view) {
    const t=tickCount,y=level.galleryWalk;
    const left=level.depthShaft.right,right=level.forkLift.x;
    if(view.x>right || view.x+view.w<left) return;
    ctx.save();ctx.translate(left,y);
    const w=right-left;
    ctx.beginPath();ctx.rect(0,-11,w,370);ctx.clip();
    const inlay=ctx.createLinearGradient(0,0,0,44);
    for(const [stop,c] of [[0,"#ffe9ab"],[.07,"#d19264"],[.11,"#644055"],[.4,"#322346"],[.53,"#9c6262"],[.62,"#341d3d"],[1,"#160b2c"]]) inlay.addColorStop(stop,c);
    ctx.fillStyle=inlay;ctx.fillRect(0,0,w,33);
    for(let x=0;x<w+1;x+=150) {
      if(x+left<view.x-165 || x+left>view.x+view.w+46) continue;
      for(const d of [-1,1]) {
        ctx.beginPath();ctx.moveTo(x+d*76,28);ctx.quadraticCurveTo(x+d*6,46,x+d*6,131);
        ctx.lineTo(x+d*6,290);ctx.lineWidth=13;ctx.strokeStyle="#231631";ctx.stroke();
        ctx.lineWidth=1.8;ctx.strokeStyle="#966054";ctx.stroke();
        stroke(x,19,x+d*29,5,2,"#d99a63");
        stroke(x,19,x+d*29,27,2,"#d99a63");
      }
      const lit=rubyStorySeen.arrival || shared.rubyStory && t-shared.rubyStory.start>144;
      paintMineFacet([[x-13,17],[x,3],[x+13,17],[x,36]],"#472644","#f6b767",2);
      paintMineFacet([[x-6,18],[x,9],[x+6,18],[x,27]],lit?"#ff6477":"#922852");
      if(lit) {
        light(x,16,36,gold,.55+.2*sin(x+t/13));
        star(x,13,5,"#fff6c6",.9);
      }
    }
    ctx.restore();
    if(view.x<8570) {
      // The lift header is solid down to just over Momo's head.
      const bottom=y-82;
      const shade=ctx.createLinearGradient(left,0,left+70,0);
      shade.addColorStop(0,"#301a33");shade.addColorStop(.59,"#4c2a44");shade.addColorStop(1,"#25142d");
      for(let v=bottom;v>bottom-800;v-=56) {
        const w=61+8*sin(v);
        paintMineFacet([[left,v],[left,v-56],[left+w,v-56],[left+65,v]],shade,"#250f29",2);
        stroke(left+w-3,v-56,left+62,v,2,"#b97c59");
        stroke(left+9,v,left+9,v-55,2,"#d68a56");
      }
      drawMineLiftDeck(left-3,bottom-18,75,18);
      light(left+35,bottom,53,gold,.41);
    }
  }

  function landscape(view) {
    const s=state(),{art}=s,t=tickCount;
    const depth=ease((view.y-1530)/312);
    if(depth<1) {
      works(view);
      wash(view,"rgba(14,5,28,"+depth+")");
    } else sanctuary(view);
    ctx.save();ctx.translate(-view.x,-view.y);
    if(view.x<2260) {
      for(const [x,w] of [[490,315],[916,175],[1570,368],[2173,245]]) {
        image(art.ore,x,602,w);
        light(x,519,210,rose,.39);
        if(w<200) continue;
        const u=x-w*.42;
        image(art.lantern,u,601,77);
        light(u,524,70,gold,.65+.12*sin(x+t/9));
      }
      if(view.x<300) image(art.rig,85,102,192);
    }
    for(const pit of level.rubblePits) {
      const x=pit.chuteX ?? (pit.left+pit.right)/2,y=(pit.floor??600)-357;
      if(x<view.x-80 || x>view.x+view.w+80) continue;
      for(const u of [x-42,x+42]) {
        stroke(u,y-650,u,y-91,6,"#2b1127");
        stroke(u-1,y-650,u-1,y-91,1.4,"#d48c67");
      }
      image(art.chute,x,y,115);
      drawGrabwellPlate(x,y-37,.85);
    }
    if(view.x<8560 && view.x+view.w>7900) {
      for(let i=0;i<5;i++) {
        const x=8448+(i%2?1:-1)*140,y=1735+i*127;
        if(i<2) image(art.ore,x,y,105);
        light(8446,y,72,i<2?gold:violet,.3+.18*sin(t/12+i));
      }
    }
    bridge(view);
    gantry(view);
    fork(view);
    ctx.restore();
  }

  // Exposed edges of the carved flight, with the interrupted lower step
  // following the same tunnel cut as the collision map.
  const terraces=[
    [10610,2510,10990],[10890,2540,11250],[11250,2596,11570],[11570,2652,11750],
    [11750,2710,12090],[12090,2580,12330],[12330,2520,12570],
    [12570,2460,12810],[12810,2416,13270],[12410,2798,13810]
  ];
  function frieze(view) {
    if(view.x+view.w<10610) return;
    ctx.save();ctx.translate(-view.x,-view.y);
    for(const [x,y,end] of terraces) {
      if(x>view.x+view.w || end<view.x || y>view.y+view.h || y+40<view.y) continue;
      const goldEdge=y<2652;
      const rim=goldEdge?"#ffd493":"#99f9eb";
      const ink=goldEdge?"#d59463":"#62baba";
      const g=ctx.createLinearGradient(0,y,0,y+36);
      g.addColorStop(0,rim);g.addColorStop(.11,ink);
      g.addColorStop(.18,"#372040");g.addColorStop(.82,"#572e58");g.addColorStop(1,"#29182f");
      ctx.fillStyle=g;ctx.fillRect(x,y,end-x,35);
      stroke(x,y+30,end,y+30,1.6,ink);
      const n=Math.round((end-x)/74);
      for(let j=0;j<n;j++) {
        const u=x+(end-x)*(j+.5)/n,v=y+18;
        for(const d of [-1,1]) {
          stroke(u+9*d,v,u+26*d,v,1,ink);
          dot(u+26*d,v,1.8,rim);
        }
        paintMineFacet([[u-10,v],[u,v-11],[u+10,v],[u,v+11]],"#2a1b3b",ink,1.6);
        dot(u,v,3.3,rim);
        star(u,v,7,rim,Math.max(0,sin(tickCount*.04+u*.014)));
      }
    }
    ctx.restore();
  }

  // A moving sliver of the other side remains visible within each gate.
  function windows(view) {
    for(const [cx,floor,width] of [[11660,2840,218],[13100,2798,228],[13690,2798,243]]) {
      const x=cx-view.x,y=floor-view.y;
      if(x< -145 || x>view.w+145 || y>view.h+100) continue;
      image(state().art.cluster,x,y,width);
      crystalGlint(x+19,y-56,x*.003,8,"#fffad1",mint);
    }
    frieze(view);
    for(const g of level.rubyPortals) {
      const x=g.x-view.x,y=g.y-view.y,t=tickCount;
      if(x<-160 || x>view.w+160) continue;
      const sun=g.turn>0,r=g.rx;
      const {art}=state();
      ctx.save();ctx.translate(x,y);
      light(0,0,r*2.7,g.color,.45);
      ctx.save();
      ctx.beginPath();ctx.ellipse(0,0,r,g.ry,0,0,tau);ctx.clip();
      const dx=sin(t/142);
      if(sun) ctx.drawImage(art.sun,52+32*dx,103,397,397,-r,-r,2*r,2*r);
      else ctx.drawImage(art.earth,790+248*dx,0,724,724,-r,-r,2*r,2*r);
      for(let j=0;j<6;j++) {
        const f=(j*.167+t*.005)%1;
        loop(0,0,r*f,g.ry*f,"rgba(255,255,201,"+f*.72+")",1.5);
      }
      ctx.restore();
      runes(0,0,r/101,g.color,.91);
      for(let i=0;i<3;i++) {
        const a=i*tau/3+t*.014*g.turn;
        const u=cos(a)*(r+26),v=sin(a)*(r+26);
        light(u,v,24,g.color,.79);star(u,v,10,"#ffface",1);
      }
      ctx.restore();
    }
  }

  function curtain() {
    const s=state(),t=tickCount,off=s.opened!==null;
    const [x,y,right]=level.rubies.find(g=>g.relay).box;
    const cx=(x+right)/2,g=s.charge/chargeTime;
    const power=off?1-ease((t-s.opened)/26):1;
    const c=off?mint:rose;
    const cable=(a,b,u,v)=>{
      stroke(a,b,u,v,7,"#21132e");stroke(a,b,u,v,2.2,off?"#5bdad8":"#ffc159");
      for(let j=0;j<5;j++) {
        const p=(j*.2+t*.014)%1;
        dot(mix(a,u,p),mix(b,v,p),3,"#fff6bf");
      }
    };
    cable(cx,y+26,fence,y+26);
    cable(1017,600,fence,600);
    stroke(974,599,1060,599,5,"#ffe37d");
    for(const [u,v] of [[cx,y+18],[1017,599]]) {
      light(u,v,67,gold,.48);
      loop(u,v,54,21,off?"#52ffe4":"#ffcf6c",2.5);
      if(!off) {
        for(const d of [-1,1]) {
          const z=v-55+6*sin(t/9);
          stroke(u,z,u+9*d,z-8,4,"#ffe58d");
        }
      }
      if(g>0 && power>0) {
        const a=mix(u,fence,g),b=mix(v,99,g);
        stroke(u,v,a,b,6,"rgba(96,255,249,"+power*.64+")");
        stroke(u,v,a,b,2,"rgba(255,255,219,"+power+")");
        light(a,b,48,mint,.85*power);
      }
    }
    stroke(fence,0,fence,95,12,"#2a102c");
    drawMineLiftDeck(fence-29,73,58,30);
    drawGrabwellPlate(fence,86,1.1);
    if(!off) {
      stroke(fence,101,fence,600,17,"#fe144674");
      stroke(fence,101,fence,600,8,"#ff1745");
      stroke(fence,101,fence,600,2,"#fff4b0");
      for(let i=0;i<7;i++) {
        const v=107+((t*2+71*i)%485);
        loop(fence,v,10,4,"#ffae7d");
        light(fence,v,64,rose,.48);
      }
    }
    for(const v of [103,599]) {
      light(fence,v,65,c,.86);dot(fence,v,7,off?"#9bffef":"#ffecad");
    }
    if(off && power>0) loop(fence,107,69*(1-power),69*(1-power),"rgba(154,255,236,"+power+")",3);
  }

  function crystal(x,y,w,st) {
    const cx=x+w/2, t=tickCount, age=t-st.rang;
    const color=st.quiet?mint:rose;
    light(cx,y+12,w*.82,color,st.quiet?.86:.48+.12*sin(t/12+x*.03));
    stroke(x+13,y+6,x+w-12,y+6,3,st.quiet?"#affffb":"#ffe4c6");
    if(age<32 || st.quiet) {
      const a=st.quiet?.34:age/32;
      loop(cx,y,21+52*a,9+12*a,"rgba("+color+","+(1-a)+")",2.5);
    }
    if(!st.fallenAt && !st.quiet && st.stood>15) {
      for(let i=0;i<3;i++) {
        const u=x+22+i*17;
        stroke(u,y+7,u-5,y+15,2.4,"#550b42");stroke(u-5,y+15,u+2,y+22,2.4,"#550b42");
      }
    }
  }

  function wagon(x,y,angle,cover=false) {
    const pic=state().art.cart;
    // Separate the painted hubs so their rotation follows real travel,
    // including stops, backwards motion and the rocking receiver.
    ctx.drawImage(pic,0,0,285,110,x+2,y-5,88,21);
    if(cover) return;
    ctx.drawImage(pic,0,110,285,131,x,y+15,92,29);
    drawGrabwellPlate(x+46,y+31,1.12);
    for(const u of [76,208]) {
      ctx.save();ctx.translate(x+46+(u-142)*.335,y+45);
      ctx.rotate(angle);
      ctx.drawImage(pic,u-46,241,92,92,-11,-11,22,22);
      ctx.restore();
    }
  }


  // The young echo is drawn from Momo's own poses, through a blue crystal
  // silhouette. The leaf on its forehead survives the change of shape.
  function foal(x,y,w,pose,dir=-1,alpha=.88) {
    const frameBox=[[104,114,416,436],[682,111,486,454],[41,797,547,262]][pose];
    const h=w*frameBox[3]/frameBox[2];
    ctx.save();ctx.globalAlpha=alpha;
    light(x,y-h*.43,w,mint,.54*alpha);
    ctx.globalCompositeOperation="source-over";
    frame(state().art.child,frameBox,x,y,w,dir);
    light(x,y-h*.4,w*.6,mint,.22*alpha);
    leaf(x+dir*w*.16,y-h*.84,w/222,-dir*.65);
    ctx.restore();
  }
  function runes(x,y,size,color,p) {
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.rotate(tickCount*.004);
    const c="rgba("+color+","+p+")";
    loop(0,0,104,104,c,2);
    loop(0,0,109,109,c,1);
    for(let i=0;i<24;i++) {
      ctx.rotate(tau/24);
      stroke(0,88,0,99,i%3?1.4:4,c);
      if(i%3===0) {
        stroke(-6,108,0,117,2,c);stroke(6,108,0,117,2,c);
        star(0,117,6,"#fff4c2",p);
      }
    }
    ctx.restore();
  }
  function choir(view) {
    const s=state(),t=tickCount,y=level.galleryWalk;
    for(const [i,b] of stations.entries()) {
      const x=b.x;
      if(x<view.x-135 || x>view.x+view.w+110 || !rubyStorySeen.arrival) continue;
      const open=i<s.songs, singing=i===s.songs && rubyStorySeen.arrival;
      const a=singing?1:open?.68:.23;
      stroke(x,y+16,x,y+221,2,"rgba("+b.light+","+.43*a+")");
      for(let j=0;j<9;j++) {
        const f=((t+j*27)%223)/223;
        star(x+12*sin(f*tau),y+223-215*f,5,"#fffbd7",sin(f*PI)*a);
      }
      light(x,y-63,140,b.light,.53*a);
      const pulse=i===s.songs-1?1-ease((t-s.rang)/57):0;
      if(pulse>0) {
        loop(x,y-65,123-90*pulse,123-90*pulse,"rgba("+b.light+","+pulse+")",4);
        for(let j=0;j<13;j++) {
          const u=(1-pulse)*154;
          leaf(x+u*cos(2.4*j),y-85+u*sin(2.4*j),pulse*.56,t*.1+j);
        }
      }
      if(open) {
        leaf(x,y-31+4*sin(t/12),1.23,-.58);
        if(i===s.songs-1 && i<2 && t-s.rang<107) {
          // Mum demonstrates the same lesson in a brief living memory.
          const f=(t-s.rang)/107,a=ease(f*6)*ease((1-f)*4);
          const u=x+62+f*195,v=y-142-29*f;
          ctx.save();ctx.globalAlpha=a;
          light(u,v-66,140,gold,.7);
          frame(s.art.family,i===0?[15,145,611,382]:[639,28,615,521],u,v,178);
          PictureCue.heart(u,v-127-f*28,13,a);
          ctx.restore();
        }
        continue;
      }
      // A prism of cold light cut through the whole height of the walkway.
      const h=level.galleryWalk-2240;
      const g=ctx.createLinearGradient(x-34,0,x+34,0);
      for(const [at,c] of [[0,.1],[.3,.75],[.48,.18],[.74,.56],[1,.12]]) g.addColorStop(at,"rgba("+b.light+","+c*a+")");
      paintMineFacet([[x,2240],[x+26,2284],[x+22,y-23],[x,y],[x-22,y-23],[x-26,2284]],g,"rgba("+b.light+","+a+")",2);
      loop(x,y,37,9,"rgba("+b.light+",.9)",3);
      runes(x,y-h/2,.52,b.light,a);
      if(!singing) continue;
      const action=b.steps[s.phrase], phase=t%108;
      const leap=action==="jump"?sin(PI*clamp((phase-13)/63,0,1)):0;
      const flat=action==="hide" && phase>29 && phase<96;
      if(i===2) {
        const u=x-210;
        const fret=s.waiting?2*sin(t*.63):0;
        foal(u+fret,y-3,73,2,1);
        if(s.waiting) {
          const h=1-s.held/20;
          light(u,y-23,66,gold,.38);
          for(const d of [-1,1]) stroke(u+24*d,y-44,u+33*d,y-53-3*sin(t*.3),2,"#fff4a4");
          PictureCue.heart(u,y-64-19*(1-h),11,1-h);
        }
      } else foal(x+47,y-11-107*leap,flat?92:69,flat?2:leap>0?1:0);
      for(let j=0;j<b.steps.length;j++) {
        const xx=x+(j-(b.steps.length-1)/2)*33, yy=y-135;
        dot(xx,yy,15,"#2c143b");loop(xx,yy,15,15,"#ffe198",2);
        if(j<s.phrase) leaf(xx,yy,.73,-.64);
        else {
          const dy=b.steps[j]==="jump"?-6:6;
          const color=j===s.phrase?"#fffcd8":"#b88fa6";
          for(const d of [-1,1]) {
            if(b.steps[j]==="left") stroke(xx-6,yy,xx+6,yy+d*7,3,color);
            else stroke(xx,yy+dy,xx+d*7,yy-dy,3,color);
          }
        }
      }
    }
  }
  function foreground(view) {
    const s=state(),t=tickCount;
    ctx.save();ctx.translate(-view.x,-view.y);
    if(s.scene==="freight") {
      const y=-60+480*ease(s.age/43)+195*ease((s.age-45)/46);
      for(const x of [33,124]) stroke(x,-140,x,y,4,"#694559");
      drawMineLiftDeck(23,y,115,25);drawGrabwellPlate(81,y+12,1.2);
      light(78,y-21,108,gold,.4);
    }
    if(view.x+view.w>880 && view.x<1190) curtain();
    powerHouse(view);
    if(view.x<8430) {
      for(const part of level.sections) if(part.pit && part.left<view.x+view.w && part.right>view.x) {
        const [lo,hi]=part.pit,c=[gold,violet,mint][part.district];
        for(let j=0;j<46;j++) {
          const x=lo+(hi-lo)*((j*.618)%1);
          const y=mix(part.floor,part.exitFloor,(x-lo)/(hi-lo));
          const a=((t+35*j)%180)/180;
          star(x+sin(a*5+j)*14,y+137-236*a,2+j%4,"#fff4c2",.77*sin(a*PI));
          if(j%6===0)light(x,y+109,187,c,.23);
        }
      }
      for(const cart of shared.mineCarts) {
        if(!cart.shuttle || cart.x+110<view.x || cart.x>view.x+view.w) continue;
        if(!cart.departed) {
          const x=cart.x+46,y=cart.floor-57;
          light(x,y-7,88,gold,.42);
          loop(x,y-2,45,11,"#ffe38eb0",2);
          for(let i=0;i<3;i++) {
            const v=y-52-i*11+5*sin(t/11);
            for(const d of [-1,1]) stroke(x,v,x+8*d,v-6,3,"#fff1a6");
          }
        } else if(!cart.wait) {
          const x=cart.x+23,y=cart.floor;
          light(x,y,34,gold,.52);
          for(let j=0;j<5;j++) {
            const a=((t+3*j)%16)/16;
            star(x-a*52,y+8*a-12*sin(a*PI),2+j%3,"#ffdb82",1-a);
          }
        }
      }
      for(const o of level.oreSorters) {
        const x=o.x,y=o.floor-CART_HEIGHT-34;
        if(x<view.x-40 || x>view.x+view.w+40) continue;
        light(x,y,46,gold,.7);
        for(let i=0;i<3;i++) {
          const u=y-18-i*12-4*sin(t*.1);
          for(const d of [-1,1]) stroke(x,u,x+d*10,u+9,4,i===Math.floor(t/7)%3?"#fffcbd":"#ec8b36");
        }
      }
      for(const b of level.mineScanners) {
        if(b.x<view.x-40 || b.x>view.x+view.w+40) continue;
        const c=coveredByOre()?mint:rose;
        const y=b.floor-139+77*sin(t*.08);
        light(b.x,y,76,c,.75);
        for(let j=0;j<3;j++)loop(b.x,y+13*j,14,5,"rgba("+c+",.88)",1.8);
      }
    }
    if(shared.rubyStory) {
      const age=t-shared.rubyStory.start;
      const p=ease((age-169)/43),q=ease((age-221)/50);
      if(p && q<1) {
        const x=center()+69+122*(1-p),y=feet()-63*sin(p*PI);
        foal(x,y,68,p<1?1:2,-1,p*(1-q));
        PictureCue.heart(x-34,y-61-26*q,11,p*(1-q));
      }
    }
    if(view.x+view.w>8630 && view.x<10280) choir(view);
    if(view.x<lamp.x+230 && view.x+view.w>lamp.x-230) {
      const {x,y,floor}=lamp, v=beamX(),off=s.quiet===12;
      const c=off || player.hidden?mint:s.exposure?rose:gold;
      if(!off) {
        const g=ctx.createLinearGradient(0,y,0,floor);
        g.addColorStop(0,"rgba("+c+",.55)");g.addColorStop(1,"rgba("+c+",.13)");
        paintMineFacet([[x-7,y+9],[x+7,y+9],[v+47,floor],[v-47,floor]],g,"rgba("+c+",.48)",1.4);
        loop(v,floor,48,6,"rgba("+c+",.94)",2);
        light(v,floor-12,83,c,.6);
      }
      frame(s.art.gear,[1048,547,442,417],x,y+31,61);
      light(x,y+22,44,c,.79);
      if(s.exposure) {
        const u=s.exposure/15;
        ctx.beginPath();ctx.arc(center(),feet()-24,42,-PI/2,tau*u-PI/2);
        ctx.strokeStyle="#ff7050";ctx.lineWidth=5;ctx.stroke();
      }
    }
    if(s.spent && !s.ward && view.x>10600 && view.x<12030) {
      const i=level.rubies.length-1;
      const [left,top,right]=level.rubies[i].box;
      if(!shared.ruby[i].fallenAt) {
        const x=(left+right)/2,y=top-33+sin(t/12)*5;
        light(x,y,53,gold,.63);
        leaf(x,y,1.25,-.66+.21*sin(t/13));
        loop(x,top,48,10,"#ffdd85",1.7);
      }
    }
    if(rubyStorySeen.promise && !s.scene && (!s.spent || s.ward)) {
      const x=center()-66*player.facing,y=feet()-13+6*sin(t/13);
      foal(x,y,53,1,player.facing,s.ward?s.ward/98:.9);
      if(s.ward) {
        light(center(),feet()-20,107,gold,.7);
        runes(center(),feet()-20,.58,gold,s.ward/98);
      }
    }
    ctx.restore();
  }
  function cues() {
    const s=state(), b=stations[s.songs];
    if(scripted()) return;
    if(center()>level.bore.x-168 && center()<level.bore.x-71 && onGround(player) && drillStroke().open) PictureCue.show("leap");
    else if(s.opened===null && atRelay()) PictureCue.show("hide",{progress:s.charge/chargeTime});
    else if(s.spent && !s.ward && shared.ruby.at(-1).stood) PictureCue.show("hide");
    else if(s.waiting) {
      const dx=b.x-210-center();
      PictureCue.show(!s.phrase || dx < -75?"left":dx>75?"run":"hide",{progress:s.held/20});
    }
    else if(b && s.songs<2 && center()>=b.x-178) PictureCue.show(b.steps[s.phrase],{progress:s.held/20});
    else if(feet()>lamp.y+40 && Math.abs(center()-lamp.x)<222 && s.quiet<12) PictureCue.show("hide",{progress:s.quiet/12});
    else if(center()<2300 && shared.ruby.some(a=>a.stood>14)) PictureCue.show("hide");
  }


  function cord(x,y,u,v,p) {
    const t=tickCount*.04;
    for(let j=0;j<45;j++) {
      const f=(j/45+t*.053)%1;
      if(f>p) continue;
      const a=mix(x,u,f),b=mix(y,v,f)+sin(f*PI)*(36+11*sin(f*tau+t));
      light(a,b,15,gold,.39);
      star(a,b,3+j%5,"#fff7c9",.85);
    }
  }
  // The lab saw two matching signatures. In the geode the same two
  // silhouettes resolve into family, and the cub accepts the little one.
  function vision() {
    const s=state(),a=s.art;
    const t=s.age;
    const f=(start,duration)=>ease((t-start)/duration);
    if(s.scene==="gate") {
      ctx.fillStyle=s.result==="blue"?"#fff6b8":"#bcfff5";
      ctx.save();ctx.globalAlpha=f(100,40);ctx.fillRect(0,0,VIEW_W,675);ctx.restore();
      return;
    }
    if(s.scene!=="promise") return;
    const alpha=f(0,26)*(1-f(185,39));
    const y=323+sin(t/24)*6;
    ctx.save();
    ctx.fillStyle="rgba(13,6,42,"+alpha*.88+")";ctx.fillRect(0,0,VIEW_W,675);
    light(540,y,465,gold,.39*alpha);
    runes(540,y,2.39,gold,.6*alpha);
    for(let i=0;i<76;i++) {
      const theta=i*2.4+t*.006;
      const radius=1+.13*cos(i*77);
      star(540+345*radius*cos(theta),y+208*radius*sin(theta),2+i%6,"#fff8d4",alpha*(.6+.36*sin(t/12+i)));
    }
    // The foal remembers being held and carried to safety. The guardian
    // recognises the family, and takes the same leaf into Hidden Jungle.
    const memory=f(45,35);
    if(memory<1) {
      ctx.save();ctx.globalAlpha=alpha*(1-memory);
      frame(a.family,[638,637,610,595],540,y+187,386);
      ctx.restore();
    }
    if(memory>0) {
      ctx.globalAlpha=memory;
      const kneel=f(77,25),ride=f(102,51),run=f(154,59);
      const tiger=740-87*kneel-269*run;
      const child=mix(468,tiger+19,ride);
      ctx.globalAlpha=memory*alpha*.89;
      frame(a.family,[639,28,615,521],335,y+136,243);
      ctx.globalAlpha=memory*alpha;
      const pose=run>0?[4,700,616,410]:kneel>.3?[632,30,611,532]:[30,56,556,500];
      light(tiger,y+27,229,mint,.46*alpha);
      frame(a.cub,pose,tiger,y+143-52*run,253);
      ctx.globalAlpha=1;
      foal(child,y+130-134*ride-88*sin(PI*ride)-49*run,91,ride>0&&ride<1?1:0,ride>.65?-1:1,alpha*memory);
      cord(342,y-14,tiger,y+36,f(66,47));
      if(t>88) {
        const q=f(112,88);
        const u=mix(559,376,q),v=mix(y-99,434,q);
        light(u,v,72,gold,.74*alpha);
        leaf(u,v,2.2-q,t*.03);
      }
    }
    ctx.restore();
  }
  function depart(view) {
    const s=state(),t=s.age,g=s.gate;
    const p=ease((t-38)/70),x=g.x-view.x,y=g.y-view.y;
    const c=s.result==="blue"?gold:mint;
    shimmer(x,y,153+155*p,c);
    runes(x,y,.76+p,c,.7);
    // One last bow. The echo stays on the far side of the glass.
    foal(x-103,y+61,74,t>29?2:0,1,.9*(1-p));
    if(t>18)PictureCue.heart(x-99,y-16-t*.21,12,1-p);
    const u=mix(s.px-view.x,x,p),v=mix(s.py-view.y,y,p)-71*sin(p*PI);
    if(p<1) {
      ctx.save();ctx.translate(u,v);ctx.rotate(tau*p*g.turn);
      ctx.scale(1-p,1-p);ctx.translate(-s.px+view.x,-s.py+view.y);
      drawMomo(view);ctx.restore();
    }
    for(let i=0;i<18;i++) {
      const f=((t+13*i)%86)/86,angle=f*7*g.turn+i*3;
      leaf(x+cos(angle)*131*(1-f),y+sin(angle)*97*(1-f),1-f,angle);
    }
  }
  return {begin,load,portal,scripted,film,takeoff,vault,ring,drive,settle,deflect,camera,zoom,
    sling,carryCargo,crane,drillStroke,portalLift,
    landscape,basket,windows,crystal,wagon,foreground,cues,vision,depart};
})();
