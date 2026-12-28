// The heart of the Sun. Distances in the garden and on the rays are pixels.
// On the little eclipsed world they are angles clockwise from twelve o'clock.
const Sun = (() => {
  const {PI,sin,cos,abs,min,max,hypot}=Math, tau=2*PI;
  const mix=(a,b,p)=>a+(b-a)*p;
  const ease=(t,a,b)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
  const arc=a=>Math.atan2(sin(a),cos(a));
  const x=()=>player.x+player.w/2, feet=()=>player.y+player.h;
  const put=(u,v)=>{player.x=u-player.w/2;player.y=v-player.h;};
  const direction=()=>Number(keys.right)-Number(keys.left);
  const sound=name=>playEffect("art/"+name+".mp3");
  const map=()=>({width:4000,height:675});
  const load=()=>Promise.all(["garden","ray","pup","moon","dawn"].map(id=>loadImage("art/sun/"+id+".webp")));
  const scripted=()=>!["garden","ride","orbit","dawn"].includes(shared.sun?.scene);
  const grounded=()=>shared.sun?.floor!=null;
  const gold="#ffd064",ice="#82fffa",flame="#ff5471",cream="#fff4ad";
  const origin={x:0,y:0};
  const pads=[
    // centre, landing height, usable width, kind, vertical excursion
    [300,455,404,"stone"],[670,403,222,"spring"],[1080,307,265,"stone"],
    [1400,380,195,"sun",48],[1740,456,324,"stone"],[2080,382,194,"sun",42],
    [2400,450,222,"spring"],[2807,299,284,"stone"],[3140,378,215,"sun",54],
    [3500,448,482,"stone"]
  ];
  const padY=i=>pads[i][1]+(pads[i][4]||0)*sin(tickCount/47+i);
  const seal=3470, nest=3636;
  function scene(s,name) {
    s.scene=name;s.t=0;s.hold=0;
    player.hidden=false;
    player.downwardForce=player.speed=player.roll=0;
    player.facing=1;
    jumpHeld=keys.up;
  }
  function save(s,part,at) {
    savedSpot={level:levelId,spot:[0,player.x,player.y],sun:{part,at,opened:s.opened.slice(),shield:s.shield}};
  }
  function begin([garden,ray,pup,moon,dawn],retry) {
    const cp=retry && savedSpot?.sun;
    const s=shared.sun={garden,ray,pup,moon,dawn,pan:0,heat:0,boost:0,opened:cp?cp.opened:[],
      last:0,pace:0,dip:0,alt:226,angle:0,lift:0,floor:null,bloom:[],
      shield:!!cp?.shield,petals:[],spent:null};
    const part=cp?.part||"garden", at=cp?.at||0;
    scene(s,retry?part:"arrival");
    if(part==="garden") {
      s.floor=s.last=at;
      put(pads[at][0],padY(at));
      s.pan=max(0,x()-344);
      if(!retry) {put(148,155);s.floor=null;}
    } else if(part==="ride") {
      s.pace=at;put(seat,s.alt);
    } else if(part==="orbit") {
      s.angle=at;s.floor=0;
      s.opened.forEach((lit,i)=>{if(lit)s.bloom[i]=-80;});
      orbitPosition(s);
    }
  }
  function burst(u,v,color,n=17) {
    for(let j=0;j<n;j++) {
      const a=j*2.4,r=1.5+3.8*chance(tickCount+j);
      addEffect("sparkle",u,v,r*cos(a),r*sin(a)-1,3+6*chance(j+11),j%3?color:"#fff5d3");
    }
  }
  function squish(s) {
    player.hidden=keys.down && grounded();
    player.speed=player.hidden?0:direction()*level.player.speed;
    if(player.speed) player.facing=Math.sign(player.speed);
    if(player.hidden && !s.wasDown) sound("cloud/poof");
    s.wasDown=player.hidden;
  }

  // Two hot-foot skips, then the relief of the first cool slab.
  function arrival(s) {
    const t=s.t,f=ease(t,7,54),g=clamp((t-54)/29,0,1),h=clamp((t-83)/53,0,1);
    put(148-80*f+44*g+188*h,155+422*f-105*sin(PI*f)-91*sin(PI*g)-122*h-214*sin(PI*h));
    player.downwardForce=t>=136?0:t>=54 && (t<69 || t>=83&&t<111)?-2:3;
    if(t===7) sound("lunar/whoosh");
    if(t===54 || t===83) {
      sound(t===54?"lunar/burn":"cave/bounce");burst(x(),578,gold,25);
    }
    if(t===136) {player.squash=1;burst(x(),feet(),ice);sound("cloud/poof");}
    if(t===166) {scene(s,"garden");s.floor=0;}
  }
  function burr() {
    const f=(tickCount%254)/254;
    // Skim the low slab. Keep both moving blossoms outside the attack
    // so the player can wait for a pass before committing to the jump.
    return {u:1995-495*f,v:385+13*sin(tickCount*.072),alpha:ease(f,0,.09)*(1-ease(f,.9,1))};
  }
  function land(s,i) {
    player.squash=.85;player.downwardForce=0;
    s.floor=s.last=i;s.boost=0;s.hold=0;
    put(x(),padY(i));burst(x(),feet(),i===1||i===6?ice:cream,8);
    if((i===4||i===7) && i>(savedSpot?.sun?.at||0)) {
      save(s,"garden",i);sound("cloud/bell3");
    }
  }
  function garden(s,tap) {
    const m=player;
    squish(s);
    if(grounded()) {
      const i=s.floor, [u,,w,type]=pads[i];
      s.heat=max(0,s.heat-1.1);
      if(type==="spring" && m.hidden) {
        // The flower pulls her into the cup before it releases.
        put(toward(x(),u,6),padY(i)+20*ease(++s.hold,0,25));
        if(s.hold===1) sound("lunar/charge");
        if(s.hold>=26) {
          s.boost=1;s.floor=null;s.hold=0;
          m.hidden=false;m.facing=1;m.downwardForce=-16.1;
          burst(u,feet(),ice,29);sound("deep/boing");
        }
      } else if(i===9 && m.hidden && abs(x()-seal)<91) {
        put(toward(x(),seal,5),padY(i));
        if(++s.hold>=30) {scene(s,"wake");m.hidden=true;return;}
      } else {
        s.hold=0;
        put(x(),padY(i));
        if(tap && !m.hidden) {
          m.downwardForce=level.player.jump;s.floor=null;
          playEffect(level.jumpSound);
        } else if(abs(x()+m.speed-u)>w/2+13) s.floor=null;
      }
    }
    if(s.boost) m.speed=7.1+(keys.left?-5:0);
    const prev=feet(),u=clamp(x()+m.speed,107,3700);
    if(!grounded()) {
      m.downwardForce=min(15,m.downwardForce+.48);
      put(u,prev+m.downwardForce);
      if(m.downwardForce>=0) {
        for(let i=0;i<pads.length;i++) {
          const top=padY(i);
          if(abs(u-pads[i][0])<pads[i][2]/2+13 && prev<=top+2 && feet()>=top) {
            land(s,i);break;
          }
        }
        if(feet()>=578 && Starbound.catchFoal(s)) {
          m.downwardForce=-17;s.boost=0;
          burst(u,578,ice,32);
        } else if(feet()>=578) {
          burst(u,578,gold,32);s.heat+=68;s.boost=0;
          if(s.heat>=100) return finish("caught");
          sound("lunar/burn");s.from=u;
          scene(s,"scald");
        }
      }
    } else put(u,feet());
    const b=burr();
    if(b.alpha>.65 && abs(b.u-u)<50 && b.v+28>feet()-(m.hidden?28:63) && b.v-22<feet()-4)
      return finish("caught");
    // A soft landing after the first vault. The second one clears thorns.
    if(abs(u-2603)<60 && feet()>412) return finish("caught");
    s.pan=clamp(u-344,0,3025);
  }
  function scald(s) {
    const f=s.t/61;
    put(mix(s.from,pads[s.last][0],ease(f,0,1)),mix(578,padY(s.last),f)-219*sin(PI*f));
    player.downwardForce=f<.53?-4:4;
    s.pan=clamp(x()-344,0,3025);
    if(s.t===61) {scene(s,"garden");land(s,s.last);}
  }

  // A nervous pup copies the pillow flop. The larger shadow is her mum.
  const seat=343;
  function wake(s) {
    const t=s.t;
    if(t===1) {sound("meadow/answer");burst(nest,370,gold,30);}
    if(t===61) {sound("cloud/poof");burst(seal,410,cream);}
    if(t===95) sound("cloud/join");
    if(t===138) sound("lunar/reveal");
    if(t===202) sound("cloud/swoosh");
    player.hidden=t<33 || t>=59&&t<92;
    const f=ease(t,192,244);
    player.downwardForce=f>0? -5:0;
    put(seal+518*f,448-209*f-195*sin(f*PI));
    if(t===247) {s.floor=null;scene(s,"ride");save(s,"ride",0);put(seat,s.alt);}
  }

  // The pup flies one beat ahead. Each entry gives a distance, whether
  // to dive, and what occupies the other lane.
  const reefs=[[940,1,"crystal"],[1650,0,"jet"],[2320,1,"swarm"],[2930,0,"crystal"],
    [3510,1,"swarm"],[4550,0,"jet"],[5150,1,"crystal"],[5640,0,"swarm"],
    [6070,1,"swarm"],[6460,1,"crystal"],[6960,0,"jet"],[7440,1,"swarm"],[7890,0,"crystal"]];
  // The first flower is along the pup's track. The second takes a
  // deliberate early climb out of the low lane before the checkpoint.
  const petals=[[1370,192],[3985,198]];
  const horizon=8730, midway=3840;
  function swarm(at,low,d) {
    const dx=seat+at-d;
    return [-1,0,1].map(i=>{
      const a=(at+d)/57+i*1.27;
      return {u:dx+i*71+sin(a)*20,v:(low?182:447)+i*61+cos(a)*39,w:i===0?117:87};
    });
  }
  function jet(at,d) {
    // Each prominence boils over as the shoal passes it.
    return 587-287*ease(d,at-451,at-80)*(1-ease(d,at+87,at+403));
  }
  function lane(d) {
    let prev=0;
    for(const [at,low] of reefs) {
      if(d<at-320) return prev;
      if(d<at-98) return mix(prev,low,ease(d,at-320,at-98));
      prev=low;
    }
    return prev;
  }
  function ride(s) {
    const m=player;
    s.pace+=s.pace<midway?5:5.8;
    if(s.pace>=midway && savedSpot?.sun?.at!==midway) {
      save(s,"ride",midway);sound("cloud/bell5");burst(seat,feet(),ice);
    }
    if(keys.down!==m.hidden) sound(keys.down?"lunar/vent":"cloud/swoosh");
    m.hidden=keys.down;
    const aim=m.hidden?484:226;
    s.dip=toward(s.dip,clamp((aim-s.alt)/9,-6.8,6.8),.86);
    s.alt+=s.dip;
    put(seat,s.alt+5*sin(tickCount/11));
    for(const [i,[at,v]] of petals.entries()) {
      if(!s.shield && !s.petals[i] && hypot(at-s.pace,feet()-38-v)<67) {
        s.shield=true;s.petals[i]=true;
        burst(seat,feet()-38,ice);sound("deep/answer");
      }
    }
    for(const [at,low,kind] of reefs) {
      const dx=abs(s.pace-at);
      if(dx>201 || s.spent===at) continue;
      const head=feet()-(m.hidden?22:57);
      const hit=kind==="swarm" ? swarm(at,low,s.pace).some(({u,v,w})=>
        abs(u-seat)<w*.34+41 && v+w*.26>head && v-w*.26<feet()+30)
        : kind==="jet" ? dx<99 && feet()+34>jet(at,s.pace)+dx*.34
        : dx<82 && (low ? head<353-dx*.58 : feet()+36>351+dx*.58);
      if(!hit) continue;
      if(!s.shield) return finish("caught");
      s.spent=at;s.shield=false;
      burst(seat,feet()-16,ice,35);sound("cloud/break");
    }
    if(s.pace>=horizon) {scene(s,"landfall");s.alt=feet();s.shield=false;}
  }
  const radius=182, cx=540,cy=337;
  const nodes=[0,tau/3,-tau/3];
  function orbitPosition(s) {
    const r=radius+s.lift;
    put(cx+r*sin(s.angle),cy-r*cos(s.angle));
  }
  function landfall(s) {
    const t=s.t,p=ease(t,36,115);
    if(t===34) sound("cave/bounce");
    put(seat+(cx-seat)*p,s.alt+(cy-radius-s.alt)*p-74*sin(PI*p));
    player.downwardForce=t<36 || t>=115?0:p<.6?-4:5;
    if(t===115) {burst(cx,cy-radius,ice);sound("cloud/poof");}
    if(t===142) {
      scene(s,"orbit");s.floor=0;
      save(s,"orbit",0);
    }
  }
  // Tangential motion stays continuous across twelve o'clock. Jumps are
  // radial, so the far side of the moon works exactly like its crown.
  function bristle(i) {
    return nodes[i]+PI/3+(i===0?0:i===1?.13:.22)*sin(tickCount/35+i*2);
  }
  function orbit(s,tap) {
    squish(s);
    const m=player;
    const near=nodes.findIndex(a=>abs(arc(a-s.angle))<.34);
    if(near>=0 && m.hidden && !s.opened[near]) {
      s.angle+=clamp(arc(nodes[near]-s.angle),-.03,.03);
      if(!s.hold) sound("lunar/charge");
      if(++s.hold===25) {
        s.opened[near]=true;s.bloom[near]=tickCount;s.hold=0;
        const count=s.opened.filter(Boolean).length;
        sound("cloud/bell"+(count*2));burst(x(),feet(),gold,24);
        if(count===3) {scene(s,"eclipse");m.hidden=true;return;}
        save(s,"orbit",nodes[near]);
      }
    } else s.hold=0;
    if(tap && grounded() && !m.hidden) {
      m.downwardForce=-7.2;s.floor=null;playEffect(level.jumpSound);
    }
    if(!grounded()) {
      m.downwardForce+=.38;
      s.lift-=m.downwardForce;
      if(s.lift<=0) {s.floor=0;s.lift=m.downwardForce=0;m.squash=.65;}
    }
    s.angle=arc(s.angle+m.speed*.00565);
    orbitPosition(s);
    for(let i=0;i<3;i++) {
      if(abs(arc(s.angle-bristle(i)))<.206 && s.lift<37) return finish("caught");
    }
  }
  function eclipse(s) {
    if(s.t===1) sound("lunar/reveal");
    if(s.t===70) sound("meadow/answer");
    if(s.t===126) sound("cloud/chorus");
    player.hidden=s.t<45;
    if(s.t===165) {
      scene(s,"dawn");s.floor=0;s.pan=0;s.last=0;s.hops=0;
      put(190,perch(0));
    }
  }
  // The family makes a rising staircase. A cloud catches a missed leap.
  const flock=[[190,460,434],[532,366,288],[858,431,284],[1180,349,282],[1525,380,412]];
  const perch=i=>flock[i][1]+sin(tickCount/34+i*2)*21;
  function dawn(s,tap) {
    const m=player;
    squish(s);
    const u=clamp(x()+m.speed,108,1595);
    if(grounded()) {
      const i=s.floor,[a,,w]=flock[i];
      put(x(),perch(i));
      if(tap && !m.hidden) {s.floor=null;m.downwardForce=-14.3;sound("cave/bounce");}
      else if(abs(u-a)>w*.26) s.floor=null;
      if(i===4 && x()>=1480) {
        scene(s,"sendoff");s.from=x();s.alt=feet();return;
      }
    }
    const prev=feet();
    if(!grounded()) {
      m.downwardForce+=.45;put(u,feet()+m.downwardForce);
      if(m.downwardForce>=0) {
        for(let i=0;i<flock.length;i++) {
          const [a,,w]=flock[i];
          if(abs(u-a)<=w*.26 && prev<=perch(i)+2 && feet()>=perch(i)) {
            s.last=s.floor=i;m.downwardForce=0;m.squash=.74;put(u,perch(i));
            burst(u,feet(),gold);sound("cloud/bell"+(i+1));break;
          }
        }
        if(feet()>570) {
          s.hops++;m.downwardForce=-17;sound("cloud/poof");burst(u,572,cream);
        }
      }
    } else put(u,feet());
    s.pan=clamp(u-348,0,1084);
  }
  function sendoff(s) {
    const t=s.t;
    player.hidden=t>=44 && t<95;
    const f=ease(t,97,183);
    if(t===44) {sound("cloud/poof");burst(1525,s.alt,cream);}
    if(t===90) sound("lunar/charge");
    if(t===109) sound("cloud/swoosh");
    put(mix(s.from,1525,ease(t,0,40))+437*f,
      mix(s.alt+44*ease(t,46,94),309,f)-224*sin(f*PI));
    player.downwardForce=t>97?-6:0;
    if(t>=200) finish("win");
  }
  function tick() {
    const s=shared.sun,tap=keys.up&&!jumpHeld;
    jumpHeld=keys.up;
    tickEffects();s.t++;
    switch(s.scene) {
      case "arrival":arrival(s);break;
      case "garden":garden(s,tap);break;
      case "scald":scald(s);break;
      case "wake":wake(s);break;
      case "ride":ride(s);break;
      case "landfall":landfall(s);break;
      case "orbit":orbit(s,tap);break;
      case "eclipse":eclipse(s);break;
      case "dawn":dawn(s,tap);break;
      case "sendoff":sendoff(s);break;
    }
    animateMomo();
    if(s.scene==="ride") player.roll=s.dip*.009;
    if(s.scene==="arrival") player.roll=-.32*(1-ease(s.t,8,52));
    if(s.scene==="sendoff") player.roll=-.23*ease(s.t,98,130);
  }


  // Light and sprites. Keep the wing strokes registered at the shoulder:
  // a passenger's landing point never depends on which fin is raised.
  function circle(u,v,r,c) {
    ctx.beginPath();ctx.arc(u,v,r,0,tau);ctx.fillStyle=c;ctx.fill();
  }
  function ring(u,v,r,c,w=2,from=0,to=tau) {
    ctx.beginPath();ctx.arc(u,v,r,from,to);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
  }
  function light(u,v,r,c,a) {
    if(a<=0||r<1) return;
    const g=ctx.createRadialGradient(u,v,0,u,v,r);
    g.addColorStop(0,c);g.addColorStop(1,c+"00");
    ctx.save();ctx.globalAlpha*=a;ctx.globalCompositeOperation="lighter";
    circle(u,v,r,g);ctx.restore();
  }
  function star(u,v,r,color,a=1) {
    if(r<.3 || a<=0) return;
    ctx.save();ctx.translate(u,v);ctx.globalAlpha*=a;ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(0,-r);
    for(let j=0;j<4;j++) {
      ctx.quadraticCurveTo(0,0,r,0);ctx.rotate(PI/2);
    }
    ctx.fill();ctx.restore();
  }
  function wash(c,a) {
    if(a<=0) return;
    ctx.save();ctx.globalAlpha*=a;ctx.fillStyle=c;ctx.fillRect(0,0,VIEW_W,675);ctx.restore();
  }
  function art(image,[sx,sy,w,h],u,v,width,anchor=.5,height=width*h/w) {
    ctx.drawImage(image,sx,sy,w,h,u-width/2,v-height*anchor,width,height);
  }
  const slab=[17,70,734,228],blue=[789,11,731,285],flower=[7,320,757,321],
    pod=[979,315,336,330],thorns=[15,651,744,345],coal=[913,650,528,355];
  function ray(u,v,w,{dir=1,bank=0,closed=false,phase=0}={}) {
    const t=tickCount+phase;
    const frame=closed?3:[0,1,2,1][Math.floor(t/9)%4];
    ctx.save();ctx.translate(u,v);ctx.rotate(bank);ctx.scale(dir,1);
    light(-w*.1,w*.06,w*.56,"#ff8a38",.24);
    const sx=768*(frame%2),sy=frame>1?512:0;
    const shoulder=[246,257,194,194][frame];
    ctx.drawImage(shared.sun.ray,sx,sy,768,512,-.531*w,-shoulder*w/768,w,w*2/3);
    for(let j=0;j<9;j++) {
      const f=(t/31+j*.37)%1;
      star(-w*(.33+.49*f),w*(.08+.06*sin(5*j+f*4)),w*.014,cream,1-f);
    }
    ctx.restore();
  }
  function pup(u,v,w,pose=null,dir=1,angle=0) {
    const n=pose??(Math.floor(tickCount/10)%2);
    ctx.save();ctx.translate(u,v);ctx.rotate(angle);ctx.scale(dir,1);
    light(0,0,w*.76,"#ef812f",.36);
    const box=[[94,86,640,370],[811,190,654,274],[96,605,595,344],[772,630,726,265]][n];
    art(shared.sun.pup,box,0,0,w,n===0?.56:.5);
    ctx.restore();
  }
  function enemy(u,v,w,flip=1) {
    ctx.save();ctx.translate(u,v);ctx.scale(flip,1);
    const a=tickCount*.26+u*.03;
    ctx.rotate(.07*sin(a));
    light(0,0,w*.76,"#ff174d",.62);
    for(let i=0;i<12;i++) {
      const f=(i/12+tickCount*.04)%1;
      star(w*(.23+f*.67),w*(.21*cos(i*2)-f*.14),5*(1-f),flame);
    }
    art(shared.sun.garden,coal,5,0,w);
    star(-w*.33,-w*.02,4+sin(a)*2,"#fffad5");
    ctx.restore();
  }
  function blossom(u,v,w,cold,depth=0) {
    const box=cold?blue:flower,c=cold?ice:gold;
    const h=w*(cold?.39:.42)-depth;
    light(u,v,w*.61,c,.18);
    art(shared.sun.garden,box,u,v+depth,w,cold?.49:.46,h);
    for(let j=0;j<10;j++) {
      const n=(tickCount/88+j*.33)%1;
      star(u+sin(5*j+n)*w*.35,v+depth-6-h*n*.64,2+3*sin(PI*n),j%2?cream:c,1-n);
    }
  }
  function sealLight(u,v,w,p) {
    ctx.save();ctx.translate(u,v);ctx.scale(1,.19);
    circle(0,0,w*.45,"#139fbf");
    ring(0,0,w*.45,ice,5);
    ring(0,0,w*.36,"#f8ffff",3);
    circle(0,0,w*.45*p,"#e7ffff");ctx.restore();
    light(u,v,60+45*p,ice,.17+.6*p);
    if(p>0) ring(u,v-31,53,cream,4,-PI/2,-PI/2+tau*p);
  }

  // A surface of incandescent cells with three differently timed wave
  // fronts, fountains that fall back to the photosphere, and drifting ash.
  function magma(pan) {
    const t=tickCount;
    const edge=(u,k)=>578+18*k+sin((u+pan*.61+t*1.4)/42+k)*6+sin(u/18-t*.068+k)*3;
    for(let k=0;k<3;k++) {
      ctx.save();ctx.beginPath();
      for(let u=-10;u<=VIEW_W+10;u+=6) ctx.lineTo(u,edge(u,k));
      ctx.lineTo(VIEW_W+10,685);ctx.lineTo(-10,685);ctx.closePath();
      ctx.strokeStyle=["#fffcd5","#ffd537","#ff9524"][k];ctx.lineWidth=7-k;ctx.stroke();ctx.clip();
      ctx.drawImage(artImage,64+29*sin(t/129+k),497+5*sin(t/50),1118,125,0,555+12*k,VIEW_W,148);
      wash("#ed2907",.11*k);ctx.restore();
    }
    for(let j=0;j<35;j++) {
      const a=j*5.84,f=(t/(37+j%7)+j*.67)%1;
      const u=wrap(j*451-pan*.6,VIEW_W+120)-60+41*f;
      const v=edge(u,0)-sin(f*PI)*(16+26*cos(a)**2);
      circle(u,v,2+2*sin(f*PI),j%2?"#ffefa1":"#ff9527");
      if(j%3===0) light(u,v,46,gold,.4);
    }
  }
  function prominence(u,v,w,h,phase) {
    const t=tickCount, f=sin(t/96+phase);
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(let j=0;j<18;j++) {
      const a=sin(j*3.7+t/34)*.17;
      const top=h*(.89+.13*sin(j*1.4)+.08*f);
      ctx.beginPath();ctx.moveTo(u-w*.5,v);
      ctx.bezierCurveTo(u-w*(.4+a),v-top*1.6,u+w*(.92+a),v-top,u+w*.5,v);
      ctx.lineWidth=j%5?1.4:9;ctx.strokeStyle=j%5?"#ff813430":"#ff471018";ctx.stroke();
    }
    for(let j=0;j<36;j++) {
      const q=(j*.48+t*.006)%1;
      star(u+w*(q-.5+.26*sin(q*PI)),v-h*sin(q*PI)*(.9+.11*sin(j)),4,cream,.73);
    }
    ctx.restore();
  }
  function sky(s,distance,night) {
    const t=tickCount;
    for(const dark of [false,true]) {
      if(dark?!night:night>=1) continue;
      const offset=Math.min(1430-VIEW_W,distance*(dark?.016:.028)+12*sin(t/337));
      ctx.save();ctx.globalAlpha=dark?night:1;
      ctx.drawImage(artImage,0,dark?628:1,1254,624,-30-offset,-10,1460,719);
      ctx.restore();
    }
    if(night<1) {
      ctx.save();ctx.globalAlpha=1-night;
      prominence(186-distance*.024,520,267,314,.2);
      prominence(1190-distance*.04,540,343,221,3);
      wash("#311139",.12);
      ctx.restore();
    }
    if(night>0) {
      ctx.save();ctx.globalAlpha=night;
      for(let j=0;j<VIEW_W/180+1;j++) {
        const u=j*180-(distance*.1)%180;
        light(u,110+78*sin(j+t/92),163,"#427ffd",.11+.06*cos(j+t/55));
      }
      ctx.restore();
    }
    for(let j=0;j<115;j++) {
      const q=(j*.437+t/(401+j%36))%1;
      const u=(j*1177-distance*(.17+.15*(j%4))+12100+26*sin(q*5+j))%(VIEW_W+110)-50;
      const v=644-q*685;
      const a=sin(q*PI)**2*(.66+.28*sin(j+t/19));
      if(j%5)circle(u,v,1.6*a,j%2?gold:cream);
      else star(u,v,3+3*a,j%2?ice:cream,a);
    }
  }
  // The same sunburst opens at the mine end and the cloud end.
  function rift(u,v,r,alpha,clouds=false) {
    if(alpha<.01) return;
    const t=tickCount*.012;
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(u,v);
    light(0,0,r*1.64,gold,.79);
    ctx.save();ctx.scale(.82,1);
    circle(0,0,r,clouds?"#a1ecff":"#60245d");
    for(let j=0;j<3;j++) {
      ctx.save();ctx.rotate(t*(j%2?-1:1));
      ring(0,0,r*(.88+j*.1),j===1?cream:gold,j===1?6:2);
      for(let i=0;i<16;i++) {
        ctx.rotate(PI/8);
        star(r*(.88+j*.1),0,(i%2?.033:.083)*r,cream);
      }
      ctx.restore();
    }
    light(0,0,r,clouds?cream:"#ff7073",.9);
    for(let j=0;j<24;j++) {
      const a=j*2.4+t,rho=r*(.29+.54*sin(j*.42));
      star(cos(a)*rho,sin(a)*rho,4+4*sin(t*6+j),cream);
    }
    ctx.restore();ctx.restore();
  }
  function shoot(u,v,h) {
    ctx.save();
    // Paired curving stems behind the blue cups.
    const wave=30*sin(u+tickCount*.024);
    for(const [w,c] of [[22,"#30173a"],[15,"#702449"],[4,"#fc903f"]]) {
      ctx.beginPath();ctx.moveTo(u,v+20);
      ctx.bezierCurveTo(u+wave,v+129,u-125,h-78,u-79,h+12);
      ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
    }
    ctx.restore();
  }
  function cradle(s) {
    const waking=s.scene==="wake", t=waking?s.t:0;
    const f=ease(t,1,28),q=ease(t,21,62),n=ease(t,93,130);
    const bob=6*sin(tickCount*.1);
    blossom(nest,452,235,false);
    pup(nest-166*q+221*n-170*ease(t,147,218),302-115*sin(PI*q)+75*q-105*n+bob,
      118,t<15?2:t>=58&&t<96?3:null,t<123?-1:1,.11*sin(tickCount/14));
    if(f<1) {
      ctx.save();ctx.globalAlpha*=1-f;
      art(s.garden,pod,nest,432,152+f*56,1,119-69*f);ctx.restore();
      if(tickCount%135<56) PictureCue.rays(nest-34,259+bob,-2.1,.87);
    }
    if(t>85 && t<163) PictureCue.heart(3527,330-(t-85)*.75,18,sin((t-85)*PI/78));
    sealLight(seal,446,140,waking?1-ease(t,0,33):s.hold/30);
  }
  function paintGarden(s) {
    const t=s.t,waking=s.scene==="wake",intro=s.scene==="arrival";
    const pan=s.pan+(waking?351*ease(t,155,245):0);
    const z=intro?1+.21*(1-ease(t,71,151)):waking?1+.18*ease(t,0,45)*(1-ease(t,100,199)):1;
    sky(s,pan,0);
    const pivot=intro?90:395,base=intro?470:338;
    ctx.save();ctx.translate(pivot,base);ctx.scale(z,z);ctx.translate(-pivot-pan,-base);
    if(intro) rift(148,144,103,1-ease(t,31,87));
    for(let i=0;i<pads.length;i++) {
      const [u,,w,kind]=pads[i],v=padY(i);
      if(u-pan< -310||u-pan>1400) continue;
      if(kind==="stone") {
        art(s.garden,slab,u,v,w*1.03,.07);
        light(u,v+65,71,ice,.2+.1*sin(tickCount/24));
      } else {
        const cold=kind==="spring", p=s.floor===i?s.hold/26:0;
        if(cold) shoot(u,v,600);
        blossom(u,v,w*1.28,cold,p*20);
        if(cold) {
          sealLight(u,v+20*p,w*.61,p);
          for(let k=0;k<4;k++) {
            const a=(tickCount/85+k*.25)%1;
            star(u+a*132,v-24-181*a,5,ice,sin(PI*a));
          }
        }
      }
    }
    art(s.garden,thorns,2603,581,201,1,191);
    const b=burr();
    ctx.save();ctx.globalAlpha=b.alpha;enemy(b.u,b.v,91);ctx.restore();
    Trails.gate();
    Starbound.companion(s,x(),feet()+18);
    if(pan>2100) cradle(s);
    if(waking) {
      const f=ease(t,120,206);
      ray(4380-510*f,211+40*f+14*sin(t/9),498,{dir:t<213?-1:1,closed:t<200&&t>182});
    }
    if(grounded()) {
      ctx.fillStyle="#28123572";ctx.beginPath();ctx.ellipse(x(),feet()+2,42,6,0,0,tau);ctx.fill();
    }
    drawEffects(origin);drawMomo(origin);
    if(intro && (t>51&&t<72||t>83&&t<109)) PictureCue.rays(x()+29,feet()-71,-.85,.94);
    if(s.heat>0) {
      const a=clamp(s.heat/100,0,1);
      ring(x(),feet()-110,15,"#39142a",9);
      ring(x(),feet()-110,15,gold,5,-PI/2,-PI/2+a*tau);
      star(x(),feet()-110,10,flame);
    }
    ctx.translate(pan,0);
    magma(pan);ctx.restore();
    if(intro)wash("#fff2bf",1-ease(t,1,26));
    if(waking)wash("#fff1ad",ease(t,216,247));
    if(s.scene==="garden") {
      if(s.floor===1 || s.floor===6 || s.floor===9 && abs(x()-seal)<92)
        PictureCue.show("hide",{progress:s.hold/(s.floor===9?30:26)});
      else if(s.floor===0 && x()>315 && t>95) PictureCue.show("leap");
      else if(s.floor===4 && b.u-x()>0 && b.u-x()<220 && !player.hidden) PictureCue.show("hide");
    }
  }


  // Hard white rim, streaming corona and prominences spinning at different
  // speeds. The eclipse the player sees in the distance is the next floor.
  function corona(u,v,r,awake=0) {
    const t=tickCount;
    ctx.save();ctx.translate(u,v);ctx.scale(r/180,r/180);
    light(0,0,341,"#ff6922",.88);light(0,0,239,"#ffc65a",.95);
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(let j=0;j<142;j++) {
      ctx.rotate(tau/142);
      const wave=sin(j*1.35+t*.016)*.4+.6;
      const len=21+wave*wave*(17+45*(.5+.5*sin(j*7+t/37)));
      ctx.beginPath();ctx.moveTo(-7,-172);
      ctx.quadraticCurveTo(-6,-202,14*sin(t*.022+j)-6,-178-len);
      ctx.lineTo(8,-171);
      ctx.fillStyle=j%5?"#ff79202b":"#fff8874a";ctx.fill();
    }
    for(let j=0;j<9;j++) {
      ctx.rotate(tau/9);
      const f=sin(t*.03+j*7.3);
      ctx.beginPath();ctx.moveTo(-52,-164);
      ctx.bezierCurveTo(-96,-237-33*f,14,-231-23*f,36,-173);
      ctx.lineWidth=5;ctx.strokeStyle="#ff4b126b";ctx.stroke();
      ctx.lineWidth=1.7;ctx.strokeStyle="#ffca62d3";ctx.stroke();
    }
    ctx.restore();
    circle(0,0,180,"#130d2c");
    ring(0,0,181,"#ff7929",14);ring(0,0,181,"#fff5b8",6);
    if(awake>0) {
      ctx.save();ctx.globalAlpha*=awake;
      ctx.drawImage(shared.sun.moon,-185,-185,370,370);ctx.restore();
    }
    const a=t*.009;
    light(181*cos(a),181*sin(a),71,cream,.76);
    star(181*cos(a),181*sin(a),37,cream);
    ctx.restore();
  }
  function fountain(u,v) {
    const t=tickCount;
    light(u,592,163,"#ff6c15",.76);
    for(let i=0;i<5;i++) {
      const dir=i%2?-1:1;
      const base=u+dir*i*19,top=v+i*23;
      const g=ctx.createLinearGradient(0,top,0,690);
      g.addColorStop(0,"#ff4e48");g.addColorStop(.34,"#ff7c18");
      g.addColorStop(1,"#b9185300");
      ctx.beginPath();ctx.moveTo(u-91,690);
      ctx.bezierCurveTo(u+52*sin(t*.11+i),510,base-39,top+56,base,top);
      ctx.quadraticCurveTo(base+28,top+123,u+104,690);
      ctx.fillStyle=g;ctx.fill();
      ctx.beginPath();
      for(let j=0;j<36;j++) {
        const y=top+(690-top)*j/35;
        ctx.lineTo(base+sin(j*.31+i+t*.15)*19*j/35,y);
      }
      ctx.strokeStyle=i%2?"#fff499":"#ffb52f";ctx.lineWidth=5;ctx.stroke();
    }
    for(let i=0;i<42;i++) {
      const f=(t/51+i*.44)%1;
      const y=647-(647-v)*sin(f*PI);
      const a=u+sin(i*5)*f*176;
      light(a,y,41,gold,.7);
      circle(a,y,2+i%5,cream);
    }
  }
  function reef(at,low,kind,d) {
    const u=seat+at-d;
    if(u< -220||u>1300) return;
    if(kind==="jet") return fountain(u,jet(at,d));
    if(kind==="swarm") {
      for(const b of swarm(at,low,d)) enemy(b.u,b.v,b.w);
      return;
    }
    ctx.save();ctx.translate(u,low?0:675);ctx.scale(1,low?-1:1);
    const h=low?353:324;
    light(0,25-h,144,"#f01551",.41);
    art(shared.sun.garden,thorns,0,14,288,1,h+26);
    for(let j=0;j<19;j++) {
      const f=(tickCount/96+j*.383)%1;
      star(130*sin(j*7)+16*sin(j+f*7),-h*f*.9,2+f*6,j%3?flame:cream,1-f);
    }
    ctx.restore();
  }
  function paintRide(s) {
    const d=s.pace,t=s.t,landing=s.scene==="landfall";
    const dusk=ease(d,1200,4500);
    sky(s,3100+d,dusk);
    const f=landing?ease(t,0,102):0;
    const close=ease(d,6600,horizon);
    const u=mix(1097-ease(d,2350,6400)*420,cx,close);
    const v=mix(164+48*close,cy,f),r=mix(57+65*close,radius,f);
    if(dusk>0) {
      ctx.save();ctx.globalAlpha=dusk;corona(u,v,r,.16*f);ctx.restore();
    }
    if(dusk<1) {
      ctx.save();ctx.globalAlpha=1-dusk;magma(d);ctx.restore();
    }
    for(let j=0;j<28;j++) {
      const q=(j*.346+d*.0016)%1;
      const h=86+((j*1357)%527);
      ctx.fillStyle="#fff4cd55";ctx.fillRect(1120-1200*q,h,45*(1-q),1);
    }
    // A distant shoal turns with the changing light.
    for(let j=0;j<5;j++) {
      ctx.save();ctx.globalAlpha=.39;
      ray(1140-(d*.27+j*136)%1390,107+(j%3)*175+54*sin(j+d/199),87+j*8,{phase:7*j,dir:-1});
      ctx.restore();
    }
    for(const [at,low,kind] of reefs) {
      if(s.spent!==at) reef(at,low,kind,d);
    }
    if(!s.shield) petals.forEach(([at,y],i)=>{
      const x=seat+at-d;
      if(s.petals[i] || x< -70 || x>1150) return;
      light(x,y,90,ice,.5);blossom(x,y,101,true);ring(x,y,50,ice);
    });
    const takeoff=landing?ease(t,32,116):0;
    const head=landing?ease(t,0,46):0;
    const settle=landing?ease(t,71,142):0;
    const py=mix(200,462,lane(d+258))+sin(tickCount*.08)*10;
    for(let j=0;j<12;j++) {
      const a=(tickCount*.023+j/12)%1;
      star(seat+247-155*a,py+11*cos(2*j+a*5),5,ice,1-a);
    }
    const q=tickCount/55;
    pup(mix(seat+258+271*head,cx+391+22*sin(q+1),settle),
      mix(py-41*head,338+72*cos(q+1),settle),109+50*settle,
      !landing&&lane(d+258)>.6?3:null,settle>.25?-1:1,-.06);
    const top=landing?s.alt:feet();
    ray(seat+takeoff*1057,top+takeoff*301+17*sin(takeoff*PI),
      376,{bank:landing?.31*sin(PI*takeoff):player.roll*PI,closed:player.hidden});
    if(settle>0) ray(mix(-186,cx-391+22*sin(q-1),settle),338+72*cos(q-1),266,{bank:.14*cos(q-1)});
    if(s.shield && !landing) {
      ctx.save();ctx.translate(seat,feet()-15);ctx.scale(1.42,1);
      const g=ctx.createRadialGradient(0,0,70,0,0,114);
      g.addColorStop(0,"#44fff700");g.addColorStop(1,"#61ffec5c");
      circle(0,0,114,g);ring(0,0,114,"#98fff495");
      const phase=tickCount*.037;
      for(let i=0;i<3;i++) {
        const a=phase+i*tau/3;
        ring(0,0,114,ice,3,a-.32,a);
        star(cos(a)*114,sin(a)*114,10,cream);
      }
      ctx.restore();
    }
    drawEffects(origin);drawMomo(origin);
    if(!landing) {
      if(d>330 && d<941 && !keys.down) PictureCue.show("hide",{x:220});
      if(d>1100 && d<1610 && keys.down) PictureCue.show("release",{x:220});
      wash("#fff1ad",1-ease(t,0,23));
    }
  }
  function paintMoon(s) {
    const awake=s.scene==="eclipse",t=awake?s.t:0;
    const count=s.opened.filter(Boolean).length;
    const flare=ease(t,42,120);
    sky(s,3100+horizon,1);
    // Haloes in the sky echo the cradles, and turn to follow the traveller.
    for(const dir of [-1,1]) {
      const q=tickCount/55+dir;
      const u=cx+391*dir+22*sin(q),v=338+72*cos(q);
      if(dir<0) ray(u,v,266,{closed:player.hidden,bank:.14*cos(q)});
      else pup(u,v,159,player.hidden?3:null,-1,.1*sin(q));
      if(awake) PictureCue.heart(u,v-89,23,ease(t,10,61));
    }
    const zoom=1+flare*.49-.0012*s.lift;
    ctx.save();ctx.translate(cx,cy);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    corona(cx,cy,radius,.16+count*.19+.27*flare);
    for(const [i,a] of nodes.entries()) {
      ctx.save();ctx.translate(cx,cy);ctx.rotate(a);
      const lit=s.opened[i],p=lit?ease(tickCount-s.bloom[i],0,25):0;
      if(!lit) {
        const h=abs(arc(a-s.angle))<.34?s.hold/25:0;
        blossom(0,-radius+3,118,true);
        sealLight(0,-radius,111,h);
        if(!h)star(0,-radius-19,10+4*sin(tickCount*.08),ice);
      } else blossom(0,-radius+4,118*p,false);
      ctx.restore();
      ctx.save();ctx.translate(cx,cy);ctx.rotate(bristle(i));
      if(awake) ctx.globalAlpha=1-ease(t,0,27);
      if(i===0) art(s.garden,thorns,0,-radius,92,1,49);
      else enemy(0,-radius-25,74,cos(tickCount/35+i*2)>0?-1:1);
      ctx.restore();
    }
    drawEffects(origin);
    ctx.save();ctx.translate(x(),feet());ctx.rotate(s.angle);ctx.translate(-x(),-feet());
    drawMomo(origin);ctx.restore();
    ctx.restore();
    if(awake) {
      const q=ease(t,38,95);
      light(cx-10,cy+30,137*q,gold,q*.52);
      star(cx-10,cy+30,52*q,cream,q);
      wash("#fffbdf",ease(t,111,165));
    } else {
      const nearby=nodes.some((a,i)=>!s.opened[i]&&abs(arc(s.angle-a))<.34);
      if(nearby && grounded()) PictureCue.show("hide",{x:178,y:75,progress:s.hold/25});
      else if(count===1 && abs(s.angle)<.72) PictureCue.show("leap",{x:178,y:75});
    }
  }
  function paintDawn(s) {
    const t=s.scene==="sendoff"?s.t:0;
    const k=ease(t,67,169),pan=s.pan+161*k;
    const offset=-Math.min(1800-VIEW_W,pan*.62);
    ctx.drawImage(s.dawn,offset,0,1800,720);
    // Golden threads pour from the ancient arch into the clouds.
    const arch=offset+1490;
    for(let i=0;i<88;i++) {
      const f=(i*.42+tickCount*.008)%1;
      star(arch+sin(5*i)*172,405+f*202,5,cream,.95*sin(PI*f));
    }
    light(arch,167,138,gold,.4+.26*sin(tickCount/23));
    star(arch,167,43,cream);
    for(let j=0;j<49;j++) {
      const f=(j*.73+tickCount*.002)%1;
      ctx.save();ctx.translate((j*887+sin(f*6+j)*39+2254-pan*.38)%1152-40,695*f);
      ctx.rotate(j+f*12);ctx.scale(1,.36);
      circle(0,0,3+j%8,j%2?"#fff0af":"#fd8d85");ctx.restore();
    }
    ctx.save();ctx.translate(-pan,0);
    rift(arch+pan,309,84,ease(pan,796,1084),true);
    for(const [i,[u,,w]] of flock.entries()) {
      const v=i===4&&t?s.alt+44*ease(t,46,94)-57*ease(t,96,130):perch(i);
      ray(u,v,w,{closed:(s.floor===i && player.hidden)||t>92,phase:8*i});
      if(t===0 && i!==s.floor) {
        ctx.beginPath();ctx.ellipse(u,v-5,w*.241,7,0,0,tau);
        ctx.strokeStyle="#fff5b0";ctx.lineWidth=2;ctx.stroke();
        star(u,v-7,8+sin(tickCount*.12)*3,cream);
      }
    }
    const a=ease(t,0,46),b=ease(t,94,140);
    pup(mix(x()+157,1525,a)+139*b,
      mix(max(72,feet()-122+13*sin(tickCount*.07)),s.alt-72,a)+44*ease(t,46,94)-135*b,122,
      t>=42&&t<99?3:null,t>108?1:-1);
    if(t>0)PictureCue.heart(1578,s.alt-100,20,sin(PI*clamp((t-38)/78,0,1)));
    drawEffects(origin);drawMomo(origin);
    ctx.restore();
    // Cloud tops always give her another bounce.
    for(let j=0;j<Math.ceil((VIEW_W+270)/75);j++) {
      const u=VIEW_W+100-(j*75+pan*.3+tickCount*.19)%(VIEW_W+270);
      const v=613+21*cos(j*9);
      const g=ctx.createRadialGradient(u,v,4,u,v,115);
      g.addColorStop(0,"#fffeda");g.addColorStop(.49,"#ffd9c2db");g.addColorStop(1,"#ffc2eb00");
      circle(u,v,115,g);
    }
    if(s.scene==="sendoff")wash("#fff4c4",ease(t,169,198));
    else {
      wash("#fffbdf",1-ease(s.t,0,39));
      if(!s.last && s.t>67 && grounded()) PictureCue.show("leap",{x:202});
    }
  }
  function draw() {
    const s=shared.sun;
    ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
    ctx.imageSmoothingQuality="medium";
    switch(s.scene) {
      case "ride":case "landfall":paintRide(s);break;
      case "orbit":case "eclipse":paintMoon(s);break;
      case "dawn":case "sendoff":paintDawn(s);break;
      default:paintGarden(s);
    }
    ctx.restore();
  }
  return {map,load,begin,scripted,grounded,tick,draw};
})();
