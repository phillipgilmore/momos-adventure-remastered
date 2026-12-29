// The egg dislodged in Lava Cave follows Momo down to its hatching pool.
const LavaRun = (() => {
  const {sin,cos,PI}=Math;
  const state=()=>shared.run;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const width=8000, spring=7380, water=493;
  const impact=152, handoff=211;
  const pools=[[1140,1238],[2740,2850],[4240,4344],[5820,5924],[6555,6640],[6970,7134]];
  const teeth=[1680,3160,3310,4590,4710,6240];
  const rocks=[2150,3690,4970];
  const steps=[[7134,spring,482]];
  const lip=pools.at(-1)[0];
  // A shelf in the middle of the descent. Keep the hatch pool at the
  // original height, and change grade at the seams in the basalt.
  const floor=x=>Math.round(260+Math.max(0,x-550-clamp((x-4344)*1580/1476,0,1580))*.052);
  const heat=x=>floor(x)+30;
  const near=(x,v,pad=120)=>x>=v.x-pad && x<=v.x+v.w+pad;

  function map() {
    const cells=new Uint8Array(width*675);
    for(let x=0;x<spring;x++) {
      const hot=pools.some(([l,r])=>x>=l && x<r);
      const step=steps.find(([l,r])=>x>=l && x<r);
      const top=hot?heat(x):step?step[2]:floor(x);
      for(let y=top;y<675;y++) cells[y*width+x]=hot?PIT:SOLID;
    }
    return {cells,width,height:675};
  }
  function load() {
    return Promise.all(["art/cave/basalt.webp","art/cave/wildlife.webp","art/run/boulder.webp",
      Magma.sheet,"art/"+momoSheetPath("scuba")].map(loadImage));
  }
  function begin([stone,wild,rock,atlas,scuba],retry) {
    if(retry && !savedSpot) {
      player.x=590;
      player.y=floor(cx()-14)-player.h;
    }
    const x=retry?cx()-295:330;
    shared.run={stone,wild,rock,atlas,scuba,intro:!retry,exit:null,groundAt:-10,jumpAt:-10,
      rollAt:null,fall:[],crushed:[],split:[],dives:[],
      egg:{x,r:89,y:retry?floor(x)-99:-320,angle:0,speed:retry?level.player.speed:0,fallAt:null}};
  }
  const scripted=()=>!!(state()?.intro || state()?.exit);
  // Down alone carries a pillow downhill. Let go to stand, or jump out of it.
  const sliding=()=>!scripted() && keys.down && !keys.left && player.downwardForce===0 &&
    cx()>680 && cx()<lip;
  function pose(x,y,action,col=0,roll=0) {
    Object.assign(player,{x:x-player.w/2,y:y-player.h,action,col,roll,hidden:false,
      squash:0,speed:0,downwardForce:0,jumpHeight:0,actionTicks:0});
  }

  function arrival(t) {
    const s=state(), b=s.egg;
    if(t<33) pose(330,-50+310*(t/33)**2,"down",Math.floor(t/5)%4,-.34*(1-t/33));
    else if(t<58) pose(330,260,"hide",t<37?2:t<43?4:0);
    else if(t<119) {
      // Blink, check both ways, hear the rattle from above.
      player.facing=t>=75 && t<106?-1:1;
      pose(330,260,"stand",t<65 || t>=99 && t<105?3:0,t>=105?-.055:0);
    } else if(t<166) {
      const u=(t-119)/47;
      pose(mix(330,550,u),260-126*4*u*(1-u),u<.5?"up":"down",Math.floor(t/5)%4);
    } else if(t<185) {
      player.facing=-1;
      pose(550,260,"stand",0,-.055);
    } else {
      // A startled scramble ends at the usual starting spot, at running pace.
      player.facing=1;
      const x=550+60*((t-185)/(handoff-185))**2;
      pose(x,floor(x-14),"run",Math.floor((t-185)/4)%6);
    }
    if(t<=impact) {
      const drop=clamp((t-92)/(impact-92),0,1);
      b.y=mix(-320,161,drop*drop);
      b.angle=-.84*(1-drop);
      if(t===impact) {
        s.rollAt=t;
        b.speed=.32;
        playEffect("art/cave/rumble.mp3");
      }
    } else {
      // Keep turning through the rebound, then carry that speed into play.
      rollEgg(b);
      const bounce=clamp((t-impact)/25,0,1);
      b.y-=23*sin(PI*bounce);
    }
    if(t===33) playEffect("art/cave/bounce.mp3");
    if(t===handoff) {
      s.intro=false;
      player.buried=false;
    }
  }

  const finale={x:7280,y:482,pour:103,burst:202,launch:215,splash:311,win:384};
  function hatching(a) {
    const s=state(), t=tickCount-a.at;
    if(s.egg.fallAt===null) rollEgg(s.egg);
    const fly=t-finale.launch,wet=t-finale.splash;
    if(t<32) pose(mix(a.x,finale.x,ease(t/32)),finale.y,"run",Math.floor(t/4)%6);
    else if(fly<0) {
      player.facing=-1;
      const blink=[36,57,97,148,200].some(at=>t>=at && t<at+6);
      pose(finale.x,finale.y,"stand",blink?3:0,t>=finale.pour?.026:0);
      player.squash=(.5+.48*sin(t*.33))*ease((159-t)/51);
    } else if(wet<0) {
      player.facing=1;
      const u=fly/(finale.splash-finale.launch);
      pose(mix(finale.x,7615,u),finale.y+11*u-246*4*u*(1-u),"down",Math.floor(t/6)%4,4.29*u);
    } else {
      if(wet===12) momoSheet=s.scuba;
      const u=clamp((wet-12)/44,0,1);
      pose(7615+wet*2.3,water+98*ease(wet/12)-149*4*u*(1-u)+4*Math.max(0,wet-56),
        u<.5?"up":"down",Math.floor(t/6)%4,.27+.22*sin(u*PI));
    }
    Crown.touch(finale.x,finale.y-15);
    if(t===finale.pour) {music.pause();playEffect("art/run/deluge.mp3");}
    if(t===finale.burst) playEffect("art/run/hatch.mp3");
    if(!wet) playEffect("art/run/plunge.mp3");
    if(t===finale.win) finish("win");
  }
  function story() {
    if(!scripted()) return false;
    jumpHeld=keys.up;
    if(state().intro) arrival(tickCount);
    else hatching(state().exit);
    tickEffects();
    return true;
  }

  function rollEgg(b) {
    const target=level.player.speed*clamp(1+(cx()-b.x-262)*.001,.9,1.12);
    b.speed=Math.min(target,b.speed+.025);
    b.x+=b.speed;
    b.r=89+8*ease(b.x/lip);
    b.angle+=b.speed/b.r;
    // The rocking shell bridges narrow fissures. Only the wide pool
    // at the bottom can take it, where it settles upright in the lava.
    const gap=pools.find(([l,r])=>b.x>=l && b.x<r);
    const inset=gap?Math.min(b.x-gap[0],gap[1]-b.x):0;
    const height=Magma.extent(b.r,b.angle);
    b.y=floor(b.x)-Math.sqrt(height*height-inset*inset)+4;
    if(b.x>=lip) {
      b.fallAt=tickCount;
      b.angle=Math.atan2(sin(b.angle),cos(b.angle));
      playEffect("art/cave/rumble.mp3");
    }
  }
  function chase(s) {
    const b=s.egg;
    if(b.fallAt!==null) return;
    // Only retries skip the falling egg and need a safe moment to get ready.
    if(s.rollAt===null && (keys.right || keys.left || keys.up || sliding())) s.rollAt=tickCount+18;
    if(s.rollAt===null || tickCount<s.rollAt) return;
    rollEgg(b);
    const dx=b.x-clamp(b.x,player.x+4,player.x+player.w-4);
    const dy=b.y-clamp(b.y,player.y+3,feet()-3);
    const u=dx*cos(b.angle)+dy*sin(b.angle),v=dy*cos(b.angle)-dx*sin(b.angle);
    if((u/(b.r*.81))**2+(v/(b.r*1.06))**2<1) finish("caught");
  }

  // The glow turns red as the egg approaches. Each guard commits to
  // one height and flies straight through, even if Momo changes course.
  const guards=[[1460,40],[2505,15],[4050,40],[5240,15],[5630,40],[6800,40]];
  function dive(i) {
    const [mark,h]=guards[i], start=state().dives[i];
    const age=start===undefined?-1:tickCount-start;
    const ready=ease((cx()-mark+380)/204);
    const x=mark+145-4.1*Math.max(0,age);
    const y=floor(x)-h-(1-ready)*(131+14*sin(tickCount*.13+i))-102*ease((age-46)/26);
    return {age,x,y,ready};
  }
  function defend(s) {
    guards.forEach(([mark],i)=>{
      if(cx()<mark-162 || cx()>mark+155) return;
      if(s.dives[i]===undefined) {
        s.dives[i]=tickCount;
        playEffect("art/run/wings.mp3");
      }
      const {age,x,y}=dive(i);
      if(age>68) return;
      const dx=x-clamp(x,player.x+6,player.x+player.w-6);
      const dy=y-clamp(y,sliding()?feet()-18:player.y+3,feet()-3);
      if(dx*dx+dy*dy<16**2) finish("flared");
    });
  }

  // Deterministic rockfalls. Each shadow is exactly under its impact.
  function meteor(i) {
    const t=tickCount-state().fall[i], x=rocks[i];
    return floor(x)-23-600*(1-clamp(t/42,0,1)**2)-18*sin(PI*clamp((t-42)/15,0,1));
  }
  function step() {
    const s=state();
    if(cx()>lip && feet()===482 && player.downwardForce===0) {
      s.exit={at:tickCount,x:cx()};player.facing=1;
      return;
    }
    chase(s);
    if(s.rollAt!==null) defend(s);
    const front=s.egg.x+s.egg.r;
    teeth.forEach((x,i)=>{
      if(s.split[i]!==undefined) return;
      if(front>=x) {
        s.split[i]=tickCount;
        if(front-x<12) playEffect("art/run/shatter.mp3");
      }
      else if(Math.abs(cx()-x)<31 && !sliding()) finish("clipped");
    });
    rocks.forEach((x,i)=>{
      if(s.crushed[i]!==undefined) return;
      if(front>x-24) {s.crushed[i]=tickCount;return;}
      if(s.fall[i]===undefined && cx()>=x-370) s.fall[i]=tickCount;
      if(s.fall[i]===undefined) return;
      const y=meteor(i);
      const dx=x-clamp(x,player.x+6,player.x+player.w-6);
      const dy=y-clamp(y,player.y+4,feet()-3);
      if(dx*dx+dy*dy<21*21) finish("scorched");
    });
  }
  function zoom() {
    const s=state();
    const run=.13*ease((tickCount-176)/56);
    if(s.intro) return 1+run+.8*ease((tickCount-10)/40)*ease((176-tickCount)/62);
    if(!s.exit) return 1+run;
    const t=tickCount-s.exit.at;
    return 1+run*(1-ease(t/75))+1.06*ease(t/75)-.71*ease((t-179)/64)-.14*ease((t-270)/68);
  }
  function camera(v) {
    const s=state();
    v.x=clamp(cx()-v.w*.39,0,width-v.w);
    v.y=(675-v.h)*.8;
    if(s.intro && tickCount>=impact) v.y=-sin(tickCount*1.85)*7*ease((impact+25-tickCount)/25);
    if(s.exit) {
      const a=s.exit,t=tickCount-a.at;
      const pan=ease((t-216)/85);
      const center=7180+pan*169+28*ease((t-302)/75);
      v.x=mix(a.x-v.w*.39,center-v.w/2,ease(t/67));
      v.y=mix(62,clamp(mix(411,370,ease((t-175)/65))-v.h/2,0,675-v.h),ease(t/67));
      const shake=1-ease((t-finale.burst)/26);
      if(t>=finale.burst) {
        v.x+=8*sin(t*2.12)*shake;
        v.y+=5*cos(t*1.43)*shake;
      }
    }
  }

  // Paint in world coordinates until the foreground pass.
  const local=(x,y,f,angle=0)=>{
    ctx.save();ctx.translate(x,y);if(angle)ctx.rotate(angle);f();ctx.restore();
  };
  function path(d,fill,edge,w=2) {
    const p=typeof d==="string"?new Path2D(d):d;
    if(fill) {ctx.fillStyle=fill;ctx.fill(p);}
    if(edge) {ctx.strokeStyle=edge;ctx.lineWidth=w;ctx.stroke(p);}
  }
  function oval(x,y,w,h,c) {
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*PI);ctx.fill();
  }
  function grad(y,h,...stops) {
    const p=ctx.createLinearGradient(0,y,0,y+h);
    stops.forEach((c,i)=>p.addColorStop(i/(stops.length-1),c));
    return p;
  }
  function glow(x,y,r,c,a) {
    ctx.save();halo(x,y,r,c,a);ctx.restore();
  }
  function mist(x,y,r,a) {
    ctx.save();puff(x,y,r,"255,219,178",a);ctx.restore();
  }
  const orange="255,112,24", gold="255,201,67", blue="71,234,255";
  function gallery(v) {
    const t=tickCount;
    const cool=ease((v.x-3570)/1000);
    ctx.drawImage(artImage,0,3,1536,500,-Math.min(v.x*.203,2090-v.w),0,2090,679);
    if(cool) {
      ctx.globalAlpha=cool;
      ctx.drawImage(artImage,0,521,1536,501,-clamp((v.x-3680)*.54,0,2090-v.w),0,2090,679);
      ctx.globalAlpha=1;
    }
    ctx.fillStyle=grad(0,675,"#0b061974","#29102788","#40132645","#1705189c");
    ctx.fillRect(0,0,v.w,675);
    // Silhouettes of distant spires and the hot haze in the shaft below.
    for(let i=0;i<25;i++) {
      const x=i*175-v.x*.53;
      if(x < -230 || x>v.w+120) continue;
      const y=476-chance(i+5)*178+140*cool;
      path(`M${x-90} 675 l68 ${y-675} 34 -24 29 38 55 ${661-y}Z`,
        grad(y,245,"#210e2b62","#180d29d1"));
    }
    for(let i=0;i<14;i++) {
      const x=i*387-v.x*.69-110;
      if(x < -464 || x>v.w) continue;
      ctx.globalAlpha=.86;
      ctx.drawImage(state().stone,6,743,758,264,x,-33,450,86+chance(i+13)*70);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<58;i++) {
      const u=frac(t/(129+chance(i)*110)+chance(i+11));
      const x=frac(chance(i+3)-v.x*.00048)*1160+18*sin(i+u*6)-45;
      const y=690-708*u;
      oval(x,y,1+chance(i),1+2*chance(i+18),cool>.7?"#bbfff3b0":"#ffcb79ad");
    }
  }

  function bank(l,r,h,grade) {
    // A continuous line along the playable edge. The sides taper into
    // shadow under the shelf, leaving open space to see the valley below.
    const w=r-l;
    local(l,h,()=>{
      ctx.transform(1,grade,0,1,0,0);
      const base=new Path2D(`M0 1L${w} 1V57L${w-18} 116 ${w-6} 206 ${w-24} 419 ${w} 690H0L15 221 5 123Z`);
      path(base,grad(0,448,"#703232","#2a142d","#110e20","#10081b"));
      ctx.save();ctx.clip(base);
      const n=Math.ceil(w/458), span=w/n;
      for(let i=0;i<n;i++) {
        const x=i*span;
        // Stretch just the vertical grain beneath the cap, with the
        // rubble below the bottom of the view. No horizontal tile edge.
        const stone=state().stone;
        ctx.drawImage(stone,21,65,718,70,x-1,-6,span+2,47);
        ctx.drawImage(stone,21,135,718,134,x-1,41,span+2,Math.max(201,649-h));
      }
      ctx.fillStyle=grad(49,321,"#230d2400","#230d2499","#110b22e5","#130a1e");
      ctx.fillRect(0,49,w,645);
      for(let x=47;x<w;x+=132) {
        const j=Math.floor(l+x);
        const size=27+chance(j)*56;
        const stretch=90+chance(j+8)*228;
        local(x,172+chance(j+43)*100,()=>{
          path(`M0 -48 L${size} 0 12 ${stretch} -12 108Z`,grad(-30,stretch,"#2b183466","#140e22","#0a0914"));
          path(`M0 -48 L-12 108 12 ${stretch} 9 9Z`,"#43203a88");
          if(chance(j+2)<.55) {
            path("M-1 -44L4 -13 -2 5 1 36",null,"#ee572788",2);
            glow(0,0,39,orange,.28);
          }
        });
      }
      if(r<=lip) for(const edge of [0,w]) glow(edge,90,147,orange,.67);
      ctx.restore();
      const line=new Path2D();
      for(let x=0;x<w;x+=7) line.lineTo(x,1+2.2*chance(l+x));
      path(line,null,"#ffdf98",3);
    });
  }
  function lava(l,r) {
    const t=tickCount, w=r-l, y=heat(l);
    local(l,y,()=>{
      glow(w/2,20,201,orange,.86);
      ctx.save();ctx.beginPath();ctx.rect(-12,-6,w+24,680-y);ctx.clip();
      ctx.fillStyle=grad(0,206,"#fff9a6","#ff9a12","#fc3809","#9d1637","#470e30");
      ctx.fillRect(-10,1,w+20,670-y+12);
      for(let j=0;j<12;j++) {
        const p=new Path2D();
        for(let x=-10;x<w+14;x+=4) {
          p.lineTo(x,j*(3+j)+sin(x*.14+t*.13+j)*2+(3+j*.4)*sin(x*.04-t*.14+j)+x*.052);
        }
        path(p,null,["#fffdaf","#ffab14","#ff6821","#fc4419"][Math.min(j,3)],j?3:8);
      }
      ctx.restore();
      for(let i=0;i<9;i++) {
        const u=frac(t/(39+27*chance(i))+chance(l+i)), x=w*(.09+.8*chance(i+35));
        if(u<.63) {
          const a=u*17+3;
          oval(x,5,a,a,"#ffb218");oval(x-a*.24,4-a*.54,a*.6,a*.32,"#fffca1");
        } else {
          const f=(u-.63)/.37;
          for(let k=-1;k<=1;k++) oval(x+k*21*f,4-(28+9*k)*4*f*(1-f),2.3,4,"#fff792");
        }
      }
      for(let i=0;i<5;i++) {
        const u=frac(t/87+i*.2);
        mist(chance(i)*w+19*sin(t*.04+i),-u*122,13+u*36,.35*sin(u*PI));
      }
    });
  }
  function spray(x,y,t,cold=false) {
    if(t<0 || t>64) return;
    local(x,y,()=>{
      const u=t/64;
      glow(0,0,152,cold?blue:orange,(1-u)**2);
      for(let i=0;i<34;i++) {
        const f=t/(29+29*chance(i+9));
        if(f>1) continue;
        const dx=(i%2?1:-1)*(22+chance(i)*117);
        oval(dx*f,-4*f*(1-f)*(30+113*chance(i+7)),6-4*f,11-8*f,
          cold?(i%3?"#94f4ff":"#ffffff"):(i%3?"#ffab1a":"#fffe95"));
      }
      for(const side of [-1,1]) mist(side*54*u,-u*129,26+u*51,.65*sin(u*PI));
    });
  }

  function burst(x,y,t) {
    if(t<0 || t>36) return;
    for(let i=0;i<17;i++) {
      const dx=(chance(i+3)-.44)*6;
      const h=t*(chance(i+56)*5+2)-.235*t*t;
      if(h<-18) continue;
      local(x+dx*t,y-h,()=>{
        path("M-8 3L-2 -8 7 -3 5 4 -1 6Z","#49213b","#ff9c3c",1.7);
      },t*dx*.064);
    }
    mist(x,y-t*1.8,28+t,.67*(1-t/36));
  }
  function tooth(x,i) {
    const h=floor(x)-32, t=tickCount-state().split[i];
    const gone=state().split[i]!==undefined;
    const tip=gone?h-219*ease(t/11):h;
    local(x,tip,()=>{
      path(`M-94 -550H97L57 -188 62 -153 34 -65 0 0 -31 -77 -39 -146Z`,
        grad(-270,268,"#1b0b1d","#562356","#a54d67","#ffc653"),"#190e2c",4);
      path("M-50 -253L3 -106 0 -3 -29 -81Z","#2e1539");
      path("M0 -5L3 -106 52 -197 38 -81Z","#692d56");
      // Clusters of smaller facets crown a single amber point.
      ctx.drawImage(state().stone,6,743,758,264,-105,-h-17,218,Math.max(150,h-112));
      local(0,-237,()=>{
        ctx.drawImage(state().wild,838,235,595,371,-78,-198,156,198);
      },PI);
      path("M-15 -43L0 0 8 -34Z","#ffd475");
      path("M-15 -43L0 0",null,"#fff6aa",2);
      glow(0,-28,68,gold,.6);
    });
    if(gone) {
      burst(x,h-49,t);
      if(t<33) for(let n=0;n<8;n++) {
        const dx=chance(n+65)*8-3;
        const y=h-55-14*n+(.24*t-4*chance(n+1))*t;
        if(y>floor(x)) continue;
        local(x+dx*t,y,()=>{
          path("M-11 -12L3 -21 10 -4 4 24Z",grad(-21,46,"#ffc058","#a34c72","#300e39"),"#2f112e");
        },n+dx*t*.065);
      }
    }
    else {
      const u=frac(tickCount/61);
      oval(x,floor(x),47,4,"#44102d95");
      glow(x,floor(x),76,gold,.28+.25*u);
    }
  }
  function fireRock(x,i) {
    const s=state(), t=tickCount-s.fall[i], y=floor(x);
    if(s.crushed[i]!==undefined) {burst(x,y-14,tickCount-s.crushed[i]);return;}
    if(s.fall[i]===undefined) return;
    oval(x,y,42,6,"#681533b2");
    glow(x,y,72,orange,.66);
    if(t<42) {
      const u=frac(t/16);
      for(const side of [-1,1]) path(`M${side*(42-17*u)} ${y-6}l${-side*9} -9`,null,"#fff6ac",4);
    }
    const top=meteor(i);
    glow(x,top,73,orange,.76);
    local(x,top,()=>{
      ctx.drawImage(s.rock,-24,-24,48,48);
    },Math.min(t,57)*.085);
    burst(x,y,t-42);
  }
  function moth(x,y,size,facing,fire=0) {
    local(x,y,()=>{
      ctx.scale(facing*size/70,size/70);
      const up=tickCount%10<5;
      glow(0,0,70,gold,.4);
      if(fire) {
        glow(0,0,85,"255,57,14",.87*fire);
        for(let j=0;j<10;j++) {
          const u=frac(tickCount/18+j*.1);
          const tail=(up?1:-1)*(j%2?1:-1);
          const py=tail*(6+9*(1-u))+4*sin(j+tickCount*.21);
          local(-11-72*u*fire,py,()=>{
            ctx.globalAlpha=fire*(1-u);
            path("M6 -6Q-4 -11 -31 1Q-17 -3 -10 5Q4 12 6 -6",j%2?"#ff5220":"#ffbf0d");
          },.22*tail);
        }
      }
      ctx.save();
      if(fire) ctx.filter="saturate(2) hue-rotate("+(-27*fire)+"deg)";
      ctx.drawImage(state().wild,up?92:850,up?623:684,up?558:550,up?360:310,-35,up?-23:-14,70,up?45:36);
      ctx.restore();
    });
  }
  function patrol(v) {
    guards.forEach(([mark],i)=>{
      if(!near(mark,v,235) || (mark<cx()-184 && state().dives[i]===undefined)) return;
      const {age,x,y,ready}=dive(i);
      if(age>76 || !near(x,v)) return;
      const fire=ready*(1-ease((age-42)/34));
      if(fire) {
        const length=fire*(age<0?230:Math.max(0,230-age*5));
        const streak=ctx.createLinearGradient(x-length-1,0,x,0);
        streak.addColorStop(0,"#ff551300");streak.addColorStop(1,"#ff862cce");
        ctx.fillStyle=streak;ctx.fillRect(x-length,y-2,length,4);
        glow(x,floor(x),63,"255,64,10",.56*fire);
      }
      moth(x,y,51+15*fire,-1,fire);
    });
  }

  // The column comes down behind the shell. At impact, smaller streams
  // fan over the curved sides and scatter into the pool in front of it.
  function cascade(x,t) {
    const age=t-finale.pour, flow=ease(age/28)*(1-ease((age-88)/14));
    if(!flow) return;
    const bottom=Math.min(540,age*age*.68);
    local(x,0,()=>{
      glow(0,bottom,264,orange,.8);
      const w=96*flow;
      for(let i=-9;i<=9;i++) {
        const p=new Path2D();
        for(let y=-15;y<bottom+10;y+=8) {
          const wave=4*sin(y*.048-t*.22+i)+2*cos(y*.12-t*.66);
          p.lineTo(wave+w*i/9*(1-.22*y/540),y);
        }
        path(p,null,["#ff6908","#ffac0a","#fff2a2","#ffbd13","#ff6a09"][Math.abs(i)%5],17*flow);
      }
      for(let i=0;i<68;i++) {
        const y=frac(t/21+chance(i))*bottom;
        oval((chance(i+13)-.5)*w*1.55,y,flow*(1+3*chance(i+39)),6+24*chance(i+7),"#fffbd281");
      }
      for(let j=0;j<5;j++) glow(0,j*110,170,orange,.46*flow);
      for(let i=0;i<14;i++) {
        const u=frac(t/42+chance(i));
        mist((i%2?-1:1)*(61+u*73),471-263*u,16+59*u,flow*.4*sin(u*PI));
      }
    });
  }

  function moltenShell(x,y,t) {
    const f=ease((t-finale.pour-24)/15);
    if(!f) return;
    local(x,y,()=>{
      for(let i=0;i<14;i++) {
        const u=frac(i/14+t/27), angle=(i%2?-1:1)*u*1.94;
        const px=85*sin(angle),py=-110*cos(angle);
        glow(px,py,33,gold,.64*f);
        oval(px,py,7,9,"#ff9614");oval(px-2,py-4,3,5,"#fff0a4");
      }
      for(let i=0;i<36;i++) {
        const u=frac(t/36+chance(i));
        const dx=(chance(i+3)-.5)*275;
        oval(dx*u,-103-(221*chance(i+16)-260*u)*u,5-3*u,7-4*u,i%2?"#ffc124":"#fff69b");
      }
      const crack=ease((t-finale.pour-45)/46);
      glow(0,-20,204,gold,.83*crack);
      for(let i=0;i<7;i++) local(0,-14,()=>{
        const p=new Path2D("M0 0L14 -26 3 -34 24 -50 20 -67 29 -82");
        ctx.scale(crack,crack);
        path(p,null,"#ff7336",9);path(p,null,"#fffcd2",4);
      },2*PI*i/7);
    });
  }

  function hatch(x,y,age) {
    const s=state();
    // Fragments carry the actual spots from the shell as they fly apart.
    if(age<80) for(let i=0;i<13;i++) {
      const d=2*PI*i/13,dx=sin(d)*(3+chance(i)*5);
      const dy=cos(d)*4-8-4*chance(i+1);
      const py=y+dy*age+.14*age*age;
      if(py>heat(lip)+56) continue;
      local(x+dx*age,py,()=>{
        const k=1-.66*ease(age/52);
        ctx.scale(k,k);
        ctx.rotate(d+age*.055*(i%2?1:-1));
        const cut=new Path2D("M0 0L-16 -41 -12 -53 -26 -111H29L12 -52 6 -40Z");
        ctx.clip(cut);
        ctx.rotate(-d);Magma.shell(s.atlas,97);ctx.rotate(d);
        path("M-17 -44L-12 -53 -23 -77 M19 -79L12 -52 6 -40",null,"#ffdb7a",4);
      });
    }
    if(age<53) {
      const fade=1-age/53;
      for(let i=0;i<55;i++) {
        const d=chance(i+3)*PI*2,r=age*(4+9*chance(i+7));
        const px=x+cos(d)*r,py=y+sin(d)*r-3*age+.068*age*age;
        glow(px,py,46*fade,orange,.82*fade);
        oval(px,py,7*fade,10*fade,i%3?"#ffaa09":"#ffffcb");
      }
      glow(x,y,490,gold,fade);
      for(let i=0;i<2;i++) {
        const r=Math.max(0,age-i*4)*17.5;
        ctx.save();
        ctx.globalAlpha=fade*fade;
        ctx.beginPath();ctx.ellipse(x,y,r,r*.69,0,0,2*PI);
        ctx.lineWidth=20*fade;ctx.strokeStyle="#ffad3d";ctx.stroke();
        ctx.lineWidth=6*fade;ctx.strokeStyle="#fffdd0";ctx.stroke();
        ctx.restore();
      }
    }

    // A pair of quiet eyes just above the rim, then a wave to Momo.
    const pop=ease((age-9)/33);
    const base=heat(lip)+164*(1-pop)-17*sin(PI*pop)+3*cos(age*.11);
    const frame=age<49?0:age<73 || age>101?1:2;
    ctx.save();ctx.beginPath();ctx.rect(x-130,130,260,heat(lip)-126);ctx.clip();
    local(x,base,()=>{
      glow(0,-83,181,gold,.51);
      Magma.baby(s.atlas,frame,176);
    },.036*sin(age*.12));
    // The lower cup of shell stays afloat as the hatchling peeks out.
    local(x,heat(lip)-29+3*cos(age*.11),()=>{
      const rim="M-81 -25L-61 -12 -48 -21 -26 0 -17 -12 1 10 19 -9 32 -1 51 -25 61 -13 80 -30";
      ctx.clip(new Path2D(rim+"V41H-81Z"));
      local(0,-42,()=>Magma.shell(s.atlas,94));
      path(rim,null,"#fff098",4);
    },.04*sin(age*.065));
    ctx.restore();
    for(let j=0;j<7;j++) {
      const px=x-75+25*j;
      oval(px,heat(lip)+3*sin(j+age*.2),19,4,"#ffdc43");
    }
    if(age>44) {
      const fly=ease((age-44)/64);
      for(let i=0;i<2;i++) {
        moth(x+(i?1:-1)*(585-485*fly),304+28*sin(i+age*.08),39,i?-1:1);
      }
    }
  }

  function drawEgg() {
    const s=state(), b=s.egg,t=tickCount;
    const age=s.exit?t-s.exit.at:0, blast=age-finale.burst;
    const f=b.fallAt===null?0:t-b.fallAt;
    const sink=ease(f/30);
    const x=mix(b.x,7052,sink);
    const y=mix(b.y,488,sink)+sin(PI*sink)*17+3*sin(f*.17)*sink;
    if(blast>=0) {hatch(x,y,blast);return;}
    if(s.exit) cascade(x,age);
    const tremor=ease((age-finale.pour-33)/62);
    glow(x,y,b.r*2.4,orange,.68);
    ctx.save();
    if(f) {
      ctx.beginPath();ctx.rect(x-182,0,364,heat(lip)+2);ctx.clip();
    }
    local(x+4*tremor*sin(t*1.7),y,()=>{
      Magma.shell(s.atlas,b.r);
    },b.angle*(1-sink)+.04*sin(f*.14)*sink);
    if(s.exit) moltenShell(x,y,age);
    ctx.restore();
    if(f) {
      spray(7052,heat(lip),f-16);
      for(let j=0;j<8;j++) oval(6980+j*20,heat(lip)+4*cos(j+t*.24),16,4,"#ffda46");
    } else if(s.rollAt!==null && t>=s.rollAt) {
      for(let i=0;i<26;i++) {
        const u=frac(t/26+chance(i));
        oval(x+(chance(i+20)-.6)*(63+138*u),floor(x)-9-51*u*(1-u)*4*chance(i+9),
          3*(1-u),4*(1-u),"#ffe370");
      }
    }
    if(s.intro) {
      burst(330,260,t-impact);
      if(t>106) {
        // A pulse from the impact rouses the sentries and sends them
        // toward the downhill track before Momo takes her first step.
        const alert=ease((t-impact)/19);
        for(let i=0;i<2;i++) {
          const flight=ease((t-166-i*9)/36);
          const px=mix(210+230*i+28*cos(t*.1+i),1190,flight);
          const py=97+28*sin(t*.075+i)+35*flight;
          moth(px,py,44+19*alert,alert<.5 && i?-1:1,alert);
        }
      }
    }
  }

  function scene(v) {
    const s=state(),t=tickCount;
    if(v.x<550) bank(0,550,floor(0),0);
    let l=550;
    for(const [left,right] of pools) {
      if(left>v.x-50 && l<v.x+v.w+50) bank(l,left,floor(l),(floor(left)-floor(l))/(left-l));
      if(near(left,v,300)) lava(left,right);
      l=right;
    }
    for(const [x,end,h] of steps) if(near(x,v,320)) bank(x,end,h,0);
    for(const x of [117,820,1377,2410,3552,3955,4460,5070,5400,6092,6830,7367]) {
      if(!near(x,v)) continue;
      const y=steps.find(([l,r])=>x>=l && x<r)?.[2]??floor(x);
      ctx.drawImage(s.wild,838,235,595,371,x-32,y-35,67,40);
    }
    level.checkpoints.forEach(([x])=>{
      if(!near(x,v)) return;
      const y=floor(x);
      path(`M${x-24} ${y}l11 -17 7 -4 6 -13 8 14 7 3 9 17Z`,"#583c5a","#260d2d",3);
      ctx.save();glint(x,y-47,14,savedSpot?.spot[0]>=x?"#9ffaff":"#ffcc44",1);ctx.restore();
      glow(x,y-44,60,savedSpot?.spot[0]>=x?blue:gold,.65);
    });
    teeth.forEach((x,i)=>{
      if(!near(x,v)) return;
      tooth(x,i);
    });
    rocks.forEach((x,i)=>{
      if(!near(x,v)) return;
      fireRock(x,i);
    });
    patrol(v);
    drawEgg();
    if(near(finale.x,v)) Crown.resting(finale.x,finale.y,-.85);
    if(sliding()) {
      for(let i=0;i<11;i++) {
        const f=frac(i*.34+t/21);
        oval(cx()-21-65*f,feet()-8-16*sin(f*PI)*chance(i),6*(1-f),2,"#ffdb6b");
      }
    }
  }

  function landscape(v) {
    ctx.save();
    ctx.lineJoin=ctx.lineCap="round";
    ctx.fillStyle="#170d20";ctx.fillRect(0,0,v.w,v.h);
    ctx.translate(0,-v.y);
    gallery(v);
    ctx.translate(-v.x,0);
    scene(v);
    ctx.restore();
  }

  function springWater() {
    const t=tickCount,a=state().exit;
    local(spring,water,()=>{
      ctx.fillStyle=grad(0,182,"#65fff7c9","#118dcba3","#0a4188e8","#041736");
      ctx.fillRect(0,0,width-spring,198);
      for(let i=0;i<56;i++) {
        const f=frac(chance(i)+t*.003);
        const x=chance(i+18)*(width-spring);
        if(i<34) oval(x+8*sin(t*.04+i),178*(1-f),1+chance(i)*3,2+chance(i)*3,"#adfff6a0");
        else oval(x,8+128*chance(i),16+12*sin(i+t*.05),1.6,"#cbffff55");
      }
      for(let j=0;j<5;j++) {
        const p=new Path2D();
        for(let x=0;x<width-spring+3;x+=4)
          p.lineTo(x,j*6+3*sin(x*.044+t*.077+j)+1.5*sin(x*.13-t*.14));
        path(p,null,j?"#4ce1ecae":"#daffff",j?2:6);
      }
      for(let i=0;i<10;i++) {
        const u=frac(t/139+chance(i));
        mist(chance(i+1)*490+10*sin(i+u*3),-u*95,14+35*u,.35*sin(PI*u));
      }
      if(a) {
        const time=t-a.at-finale.splash;
        spray(7615-spring,0,time,true);
        spray(7730-spring,0,time-49,true);
        for(const [delay,dx] of [[0,0],[49,115]]) {
          const f=clamp((time-delay)/51,0,1);
          if(f>0 && f<1) {
            ctx.globalAlpha=1-f;
            ctx.beginPath();ctx.ellipse(7615+dx-spring,6,123*f,13*f,0,0,2*PI);
            ctx.strokeStyle="white";ctx.lineWidth=4;ctx.stroke();ctx.globalAlpha=1;
          }
        }
      }
    });
  }

  function foreground(v) {
    const s=state(),t=tickCount;
    const x=cx()-v.x,y=feet()-v.y;
    ctx.save();
    if(v.x+v.w>spring) local(-v.x,-v.y,springWater);
    const age=s.exit?t-s.exit.at:0;
    if(s.intro && t>60 && t<126) {
      for(let i=0;i<13;i++) {
        const f=frac((t-60)/52+chance(i));
        local(x+90*sin(i),f*248,()=>{
          path("M-4 0L-3 -6 5 -1 3 4Z","#743f44","#f7a34d",1);
        },i+t*.14);
      }
    }
    // Small puffs leave her muzzle on each exhale.
    if(s.exit && age>33 && age<126) {
      for(let i=0;i<5;i++) {
        const u=frac((age-i*1.8)/20);
        mist(x-24-42*u,y-26-22*u*u+4*sin(i),5+15*u,.46*sin(u*PI));
      }
    }
    if(!s.exit) {
      const dy=player.action==="hide"?19:41;
      glow(x+player.facing*9,y-dy,62,gold,.37);
      local(x+player.facing*9,y-dy,()=>{
        ctx.scale(player.facing,1);
        const beam=ctx.createLinearGradient(0,0,175,0);
        beam.addColorStop(0,"#ffe07462");beam.addColorStop(1,"#ffc04d00");
        path("M0 -4L175 -49V59L0 4Z",beam);
      });
    }
    const dim=s.exit ? .035 : s.intro ? .84-.68*ease((t-39)/71) : .16;
    const shade=ctx.createRadialGradient(x,y-22,38,x,y-22,675);
    shade.addColorStop(0,"#0a061000");
    shade.addColorStop(.56,`rgba(10,3,22,${dim*.75})`);
    shade.addColorStop(1,`rgba(10,3,22,${dim+.14})`);
    ctx.fillStyle=shade;ctx.fillRect(0,0,v.w,v.h);
    if(s.intro) {
      ctx.fillStyle=`rgba(6,3,15,${1-ease(t/20)})`;ctx.fillRect(0,0,v.w,v.h);
    }
    if(s.exit) {
      const blast=age-finale.burst;
      if(blast>=0 && blast<18) {
        ctx.globalAlpha=.79*(1-ease(blast/18));
        ctx.fillStyle="#fff8c2";ctx.fillRect(0,0,v.w,v.h);
        ctx.globalAlpha=1;
      }
      ctx.fillStyle="rgba(3,30,69,"+ease((age-finale.win+29)/29)+")";ctx.fillRect(0,0,v.w,v.h);
    }
    ctx.restore();
  }


  return {load,map,begin,scripted,sliding,story,step,zoom,camera,landscape,foreground};
})();
