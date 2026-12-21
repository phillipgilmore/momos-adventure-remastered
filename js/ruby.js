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
    {x:10115,steps:["hide","jump"],light:gold}
  ];
  const files={
    rig:"ruby_mine/headframe.png", lantern:"ruby_mine/supply-crates.png",
    ore:"ruby_mine/vein.png", seal:"ruby_mine/ritual-obelisk.png",
    ancestor:"ruby_mine/ancestor-seated.png",
    face:"lunar/portrait.webp", cub:"jungle/tiger.webp", child:"fall/momo.webp",
    family:"leaf/reunion.webp", moon:"lunar/rock.webp", gear:"lunar/gear.webp"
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
      camera:null,ward:0,exposure:0,quiet:0,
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
    inspect(s);
    player.jumpLimit=center()<2370?2.25:3;
    // Settle her into the descending cage on boarding. Hold the descent
    // through the narrow rock throat even if Right is still held.
    const shaft=level.lifts.find(l=>l.descent);
    const cage=shared.service?.[shaft.x];
    if(cage?.phase==="depart" && feet()>=shaft.high-10 && center()>shaft.x-20 && center()<shaft.x+shaft.w+20) {
      player.x=toward(player.x,shaft.x+(shaft.w-player.w)/2,6);
      player.y=cage.y-player.h;
      player.downwardForce=player.speed=0;
      player.hidden=false;
      if(!s.sinking) {s.sinking=true;sound("lunar/cart");}
    }
    if(!rubyStorySeen.arrival || s.songs===stations.length) return;
    const next=stations[s.songs], dx=next.x-center();
    if(dx>178) {s.held=0;return;}
    // A vertical crystal spans the catwalk until the pair agree. There
    // is no penalty for taking a moment or making a different gesture.
    if(dx<49) {player.x=next.x-49-player.w/2;player.speed=0;}
    const action=next.steps[s.phrase];
    const bow=player.hidden && onGround(player);
    const leap=player.downwardForce<0 && feet()<level.galleryWalk-28;
    s.held=(action==="hide"?bow:leap) ? s.held+1 : 0;
    if(s.held<(action==="hide"?20:2)) return;
    s.held=0;s.phrase++;
    sound("cave/chime");
    spray(next.x,level.galleryWalk-55,"#ffefac");
    if(s.phrase===next.steps.length) {
      s.phrase=0;
      s.rang=tickCount;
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
  function camera(view) {
    const s=state();
    if(s.scene==="freight") view.y=0;
    else if(center()<2325) view.y=clamp((player.y-270)*.45,0,150);
    else if(center()<8270) {
      const cart=riddenShuttle() || s.flight?.target;
      if(cart) view.y=cart.floor-433;
    } else if(center()>8570 && center()<10560 && !shared.rubyStory) view.y=level.galleryWalk-323;
    const dt=tickCount-s.lastDraw;
    s.camera=s.camera==null ? view.y : mix(s.camera,view.y,1-.885**dt);
    s.lastDraw=tickCount;
    view.y=clamp(s.camera,0,collision.height-view.h);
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

  // Three distinct depths. Far cable cars drift behind the struts while
  // the hot light at the lip of the pit stays tied to the running rails.
  function works(view,d) {
    const {art}=state(),t=tickCount,i=d.district;
    const rgb=[gold,violet,mint][i];
    const x0=Math.max(view.x,d.left), x1=Math.min(view.x+view.w,d.right);
    if(x1<=x0) return;
    const floorAtX=x=>{
      const track=level.mineTracks.find(c=>x>=c.left && x<c.right+94);
      return track ? mineTrackFloor(track,x-46) : x>d.pit[1]?d.exitFloor:d.floor;
    };
    ctx.save();ctx.beginPath();ctx.rect(d.left,view.y,d.right-d.left,view.h);ctx.clip();
    const phase=view.x*.25, front=view.x*.09;
    for(let k=-1;k<=5;k++) {
      const index=Math.floor(view.x*.75/316)+k;
      const x=index*316+phase, dir=index%2?1:-1;
      const y=floorAtX(x)-130-55*cos(index*2.7);
      ctx.save();ctx.globalAlpha=.43;
      frame(art.moon,[0,667,616,309],x,y+160,460+80*sin(index*6.7),dir);
      if(index%3) frame(art.moon,[625,686,520,292],x+85,y+76,188+47*sin(index),dir);
      else image(art.ore,x+17,y+90,249);
      ctx.restore();
      light(x,y,230,rgb,.28);
    }
    const rail=d.floor-315;
    for(const h of [rail,rail+8]) stroke(x0,h,x1,h,4,"#1a112e");
    for(let k=0;k<6;k++) {
      const x=d.left+(t*(.91+.18*i)+k*449)%2680;
      if(x<x0-50 || x>x1+50) continue;
      const y=rail+65+4*sin(t*.065+k);
      for(const a of [-1,1]) stroke(x,rail,x+23*a,y-22,3,"#241332");
      frame(art.gear,[575,579,400,406],x,y,49);
      drawGrabwellPlate(x,y-21,.73);
      light(x,y+2,44,rgb,.68);dot(x,y,3,"#fff5c3");
    }
    for(let k=-1;k<5;k++) {
      const x=(Math.floor(view.x*.91/393)+k)*393+front;
      const y=floorAtX(x);
      ctx.save();ctx.globalAlpha=.8;
      for(const a of [0,49]) {
        stroke(x+a,y-650,x+a,y+46,12,"#170e26");
        stroke(x+a-4,y-650,x+a-4,y+46,2,"#875773");
      }
      for(let j=0;j<11;j++) {
        const yy=y-65*j;
        stroke(x,yy,x+48,yy-64,6,"#261935");
        stroke(x,yy-64,x+48,yy,6,"#261935");
      }
      image(art.rig,x+25,y-156,162);
      const a=sin(t/70+k)*.42;
      ctx.translate(x+25,y-145);ctx.rotate(a);
      const beam=ctx.createLinearGradient(0,0,0,228);
      beam.addColorStop(0,"rgba("+rgb+",.39)");beam.addColorStop(1,"rgba("+rgb+",0)");
      ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(-80,228);
      ctx.lineTo(80,228);ctx.lineTo(7,0);ctx.fill();
      light(0,0,54,rgb,.88);dot(0,0,6,"#ffefba");ctx.restore();
    }
    ctx.fillStyle="#150c2c42";ctx.fillRect(x0,view.y,x1-x0,view.h);
    ctx.restore();
  }
  function landscape(view) {
    const s=state(),art=s.art,t=tickCount;
    ctx.save();ctx.translate(-view.x,-view.y);
    for(const d of level.sections) if(d.pit) works(view,d);
    if(view.x<2260) {
      for(const [x,w] of [[490,315],[916,175],[1570,368],[2173,245]]) {
        ctx.save();ctx.globalAlpha=.67;image(art.ore,x,602,w);ctx.restore();
        light(x,519,210,rose,.39);
        if(w<200) continue;
        const u=x-w*.42;
        image(art.lantern,u,601,77);
        light(u,524,70,gold,.65+.12*sin(x+t/9));
      }
      if(view.x<300) image(art.rig,85,102,192);
    }
    if(view.x<8560 && view.x+view.w>7900) {
      for(let i=0;i<6;i++) {
        const x=8448+(i%2?1:-1)*140,y=1735+i*127;
        image(i<2?art.ore:art.seal,x,y,105);
        light(x,y-40,130,i<2?rose:mint,.54);
        light(8446,y,72,i<2?gold:violet,.3+.18*sin(t/12+i));
      }
    }
    if(view.x+view.w>8510) {
      // A continuous, moving curtain of crystal light behind the carvings.
      ctx.save();ctx.beginPath();ctx.rect(8500,2020,5800,1100);ctx.clip();
      ctx.globalCompositeOperation="screen";
      for(let i=0;i<25;i++) {
        const x=view.x+i*53-(view.x%53), y=2256+sin(x*.007+t*.019)*48;
        const g=ctx.createLinearGradient(0,y,0,y+655);
        const c=cos(x*.007+t*.012)>0?mint:violet;
        g.addColorStop(0,"rgba("+c+",0)");g.addColorStop(.42,"rgba("+c+",.17)");g.addColorStop(1,"rgba("+c+",0)");
        const bend=72*sin(t*.019+x*.005);
        ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+bend,y+180,x-41,y+400,x-100,y+655);
        ctx.strokeStyle=g;ctx.lineWidth=43+12*sin(t/29+i);ctx.stroke();
      }
      ctx.restore();
      for(let j=0;j<5;j++){
        const m=level.galleryMemories[j];
        if(Math.abs(m.x-view.x-540)>790) continue;
        light(m.x,2660,247,m.glow,.55);
        if(j<4) image(art.seal,m.x+173,2840,85);
      }
    }
    ctx.restore();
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
      if(x<view.x-135 || x>view.x+view.w+110) continue;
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
      if(open) {leaf(x,y-31+4*sin(t/12),1.23,-.58);continue;}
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
      foal(x+47,y-11-107*leap,flat?92:69,flat?2:leap>0?1:0);
      for(let j=0;j<b.steps.length;j++) {
        const xx=x+(j-(b.steps.length-1)/2)*33, yy=y-135;
        dot(xx,yy,15,"#2c143b");loop(xx,yy,15,15,"#ffe198",2);
        if(j<s.phrase) leaf(xx,yy,.73,-.64);
        else {
          const dy=b.steps[j]==="jump"?-6:6;
          for(const d of [-1,1])stroke(xx,yy+dy,xx+d*7,yy-dy,3,j===s.phrase?"#fffcd8":"#b88fa6");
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
    if(view.x+view.w>8630 && view.x<10280) choir(view);
    if(view.x+view.w>10400 && view.x<10660 && rubyStorySeen.promise) {
      // A gold arc over the lift and a trail of green leaves into it.
      const x=10503,y=2420;
      light(x,y,77,gold,.52);dot(x,y,17,"#ffdf6d");loop(x,y,20,20,"#ffe7a4");
      for(let j=0;j<10;j++) {
        const a=t*.013+tau*j/10;
        stroke(x+24*cos(a),y+24*sin(a),x+30*cos(a),y+30*sin(a),3,"#ffe8a8");
        const f=(t/102+j*.1)%1;
        star(x-108+218*f,y-64*sin(f*PI),5,"#fff2b8",sin(PI*f));
        if(j%2===0) {
          const v=2518+195*f;
          light(x,v,28,mint,.53*sin(PI*f));
          leaf(x+14*sin(f*tau),v,.71,f*6);
        }
      }
    }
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
    if(b && center()>=b.x-178 && !scripted()) PictureCue.show(b.steps[s.phrase],{progress:s.held/20});
    else if(feet()>lamp.y+40 && Math.abs(center()-lamp.x)<222 && s.quiet<12) PictureCue.show("hide",{progress:s.quiet/12});
    else if(!scripted() && center()<2300 && shared.ruby.some(a=>a.stood>14)) PictureCue.show("hide");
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
    const story=shared.rubyStory;
    const t=story?tickCount-story.start-63:s.age;
    const f=(start,duration)=>ease((t-start)/duration);
    if(s.scene==="gate") {
      ctx.fillStyle=s.result==="blue"?"#fff6b8":"#bcfff5";
      ctx.save();ctx.globalAlpha=f(100,40);ctx.fillRect(0,0,1080,675);ctx.restore();
      return;
    }
    if(!story && s.scene!=="promise") return;
    const alpha=f(0,33)*(1-f(story?171:182,39));
    if(!alpha) return;
    ctx.save();ctx.fillStyle="rgba(13,6,42,"+alpha*.81+")";ctx.fillRect(0,0,1080,675);
    const y=323+sin(t/24)*6;
    const col=story?violet:gold;
    light(540,y,465,col,.48*alpha);
    runes(540,y,2.28,col,.53*alpha);
    for(let i=0;i<76;i++) {
      const theta=i*2.4+t*.006;
      const radius=1+.13*cos(i*77);
      star(540+345*radius*cos(theta),y+208*radius*sin(theta),2+i%6,"#fff8d4",alpha*(.6+.36*sin(t/12+i)));
    }
    if(story) {
      // From the same chipped carving to Mum's living face.
      const change=f(82,51), arrive=f(27,49);
      const x=436+42*change;
      ctx.globalAlpha=alpha*(1-change);
      image(a.ancestor,x,y+140,304);
      ctx.globalAlpha=alpha*change;
      ctx.save();ctx.translate(x,y);ctx.scale(-1,1);
      image(a.face,0,132,238);ctx.restore();
      ctx.globalAlpha=1;
      shimmer(x-44,y-60,198,violet,t);
      const kid=771-147*arrive;
      foal(kid,y+120-61*sin(arrive*PI),124,arrive<1?1:0,-1,alpha*arrive);
      if(t>85) cord(x-31,y-36,kid,y+40,f(85,41));
      if(t>134) PictureCue.heart(636,y-52-31*f(134,35),19,alpha*f(134,17));
    } else {
      const kneel=f(49,25),ride=f(88,57),run=f(154,59);
      const tiger=740-87*kneel-269*run;
      const child=mix(468,tiger+19,ride);
      ctx.globalAlpha=alpha*.89;
      frame(a.family,[639,28,615,521],335,y+136,243);
      ctx.globalAlpha=alpha;
      const pose=run>0?[4,700,616,410]:kneel>.3?[632,30,611,532]:[30,56,556,500];
      light(tiger,y+27,229,mint,.46*alpha);
      frame(a.cub,pose,tiger,y+143-52*run,253);
      ctx.globalAlpha=1;
      foal(child,y+130-134*ride-88*sin(PI*ride)-49*run,91,ride>0&&ride<1?1:0,ride>.65?-1:1,alpha);
      cord(342,y-14,tiger,y+36,f(17,58));
      if(t>57) {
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
  return {begin,load,portal,scripted,film,takeoff,vault,ring,drive,settle,deflect,camera,
    landscape,crystal,foreground,cues,vision,depart};
})();
