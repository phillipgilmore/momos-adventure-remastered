// The last stepping stone in Lava Cave follows Momo down the chimney.
// The same profile drives the painted rim, Momo's footing and the rolling stone.
const LavaRun = (() => {
  const {sin,cos,PI}=Math;
  const state=()=>shared.run;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const width=6600, spring=6080, water=493;
  const pools=[[1140,1238],[2740,2850],[4240,4344],[4975,5060],[5390,5510]];
  const teeth=[1680,3160,3310,4660];
  const rocks=[2150,3690];
  const steps=[[5510,5730,482],[5730,5900,397],[5900,spring,310]];
  const lip=pools.at(-1)[0];
  const floor=x=>Math.round(260+Math.max(0,x-550)*.052);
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
      "art/"+momoSheetPath("scuba")].map(loadImage));
  }
  function begin([stone,wild,ball,scuba],retry) {
    if(retry && !savedSpot) {
      player.x=590;
      player.y=floor(cx()-14)-player.h;
    }
    const x=retry?cx()-295:330;
    shared.run={stone,wild,ball,scuba,intro:!retry,exit:null,groundAt:-10,jumpAt:-10,
      flag:savedSpot,flagAt:-100,rollAt:null,fall:[],crushed:[],split:[],
      b:{x,r:90,y:retry?floor(x)-90:-320,angle:0,melt:cx()>lip?100:0}};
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
    const s=state(), b=s.b;
    if(t<33) pose(330,-50+310*(t/33)**2,"down",Math.floor(t/5)%4,-.34*(1-t/33));
    else if(t<58) pose(330,260,"hide",t<37?2:t<43?4:0);
    else if(t<78) pose(330,260,"down",2);
    else {
      const u=clamp((t-78)/47,0,1);
      const x=mix(330,610,u);
      pose(x,floor(x-14)-126*4*u*(1-u),u===1?"stand":u<.5?"up":"down",Math.floor(t/5)%4);
    }
    const drop=clamp((t-66)/42,0,1), bounce=clamp((t-108)/22,0,1);
    b.y=mix(-320,170,drop*drop)-19*sin(PI*bounce);
    b.angle=.9*drop;
    if(t===33) playEffect("art/cave/bounce.mp3");
    if(t===108) playEffect("art/cave/rumble.mp3");
    if(t===130) {
      s.intro=false;
      player.buried=false;
    }
  }
  function splash(a) {
    const t=tickCount-a.at;
    const x=mix(a.x,Math.min(width-54,a.x+185),ease(t/118));
    // The first splash hides the costume change. One excited breach
    // in her flippers, then a nose-first dive into Underwater Cave.
    if(t<22) pose(x,water+91*ease(t/22),"down",1,.33*ease(t/22));
    else {
      if(t===22) momoSheet=state().scuba;
      const arc=clamp((t-22)/68,0,1);
      pose(x,water+91-183*4*arc*(1-arc)+4*Math.max(0,t-90),
        arc<.5?"up":"down",Math.floor(t/5)%4,-.17+.53*arc);
    }
    if(t===77) playEffect("sound/swim_fx.m4a");
    if(t===138) finish("win");
  }
  function story() {
    if(!scripted()) return false;
    jumpHeld=keys.up;
    if(state().intro) arrival(tickCount);
    else splash(state().exit);
    tickEffects();
    return true;
  }

  function chase(s) {
    const b=s.b;
    if(b.melt) {
      b.melt=Math.min(100,b.melt+1);
      return;
    }
    if(s.rollAt===null && (keys.right || keys.left || keys.up)) s.rollAt=tickCount+18;
    if(s.rollAt===null || tickCount<s.rollAt) return;
    // The stone catches up on the steeper stretches. Its speed is bounded
    // so she can make a small correction without losing the chase.
    const speed=level.player.speed*clamp(1+(cx()-b.x-262)*.001,.9,1.12);
    b.x+=speed;
    b.r=90+42*ease(b.x/lip);
    b.angle+=speed/b.r;
    // The ball is wider than the fissures. Roll down around one rim
    // and up over the other until the final pool gives way.
    const gap=pools.find(([l,r])=>b.x>=l && b.x<r);
    const inset=gap?Math.min(b.x-gap[0],gap[1]-b.x):0;
    b.y=floor(b.x)-Math.sqrt(b.r*b.r-inset*inset)+4;
    if(b.x>=lip-8) {
      b.melt=1;
      playEffect("art/cave/rumble.mp3");
      return;
    }
    const dx=b.x-clamp(b.x,player.x+4,player.x+player.w-4);
    const dy=b.y-clamp(b.y,player.y+3,feet()-3);
    if(dx*dx+dy*dy<(b.r-4)**2) finish("caught");
  }
  // Deterministic rockfalls. Each shadow is exactly under its impact.
  function meteor(i) {
    const t=tickCount-state().fall[i], x=rocks[i];
    return floor(x)-23-600*(1-clamp(t/42,0,1)**2)-18*sin(PI*clamp((t-42)/15,0,1));
  }
  function step() {
    const s=state();
    if(s.flag!==savedSpot) {s.flag=savedSpot;s.flagAt=tickCount;}
    if(cx()>spring && feet()>=water) {
      s.exit={at:tickCount,x:cx()};player.facing=1;
      music.pause();playEffect("art/run/plunge.mp3");
      return;
    }
    chase(s);
    const front=s.b.x+s.b.r;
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
    if(s.intro) return 1+.58*ease((tickCount-12)/42)*ease((127-tickCount)/49);
    return s.exit?1+.55*ease((tickCount-s.exit.at)/42):1;
  }
  function camera(v) {
    const s=state();
    v.x=clamp(cx()-v.w*.39,0,width-v.w);
    v.y=s.exit?675-v.h:0;
    if(s.intro && tickCount>107) v.y=-sin(tickCount*1.85)*7*ease((130-tickCount)/22);
  }

  // Paint in world coordinates until the last layer of hints.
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
    ctx.drawImage(artImage,0,3,1536,500,-v.x*.203,0,2090,679);
    if(cool) {
      ctx.globalAlpha=cool;
      ctx.drawImage(artImage,0,521,1536,501,-clamp((v.x-3680)*.54,0,1006),0,2090,679);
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
      path("M-17 -37L0 0 20 -38 M-25 -65L0 -26 31 -74",null,"#fff0a1",4);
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
      ctx.drawImage(s.ball,-24,-24,48,48);
    },Math.min(t,57)*.085);
    burst(x,y,t-42);
  }
  function boulder() {
    const {b,ball,intro}=state(), t=tickCount, u=b.melt/100;
    if(u===1) return;
    const x=b.x+61*ease(u*3), y=b.y+.15*b.melt*b.melt, r=b.r*(1-u*.55);
    if(b.melt) {
      ctx.save();ctx.beginPath();ctx.rect(lip-245,-100,370,heat(lip)+102);ctx.clip();
    }
    glow(x,y,r*2.4,orange,.72);
    local(x,y,()=>{
      ctx.drawImage(ball,-r,-r,2*r,2*r);
    },b.angle+2.7*u);
    if(b.melt) {
      ctx.restore();
      spray(lip+58,heat(lip),b.melt-17);
    } else if(!intro || t>=108) {
      for(let i=0;i<26;i++) {
        const f=frac(t/26+chance(i));
        oval(x+(chance(i+20)-.6)*(63+138*f),y+r-9-51*f*(1-f)*4*chance(i+9),
          3*(1-f),4*(1-f),"#ffe370");
      }
    }
    if(intro) burst(x,260,t-108);
  }

  function guide(x,y,down) {
    const bob=5*sin(tickCount*.12+x);
    const tint=down?"#a2fbff":"#ffe88c";
    local(x,y+bob,()=>{
      if(down) ctx.scale(1,-1);
      glow(0,0,33,down?blue:gold,.43);
      path("M-13 4L0 -9 13 4 8 10 0 2 -8 10Z",tint,"#481a31",2.5);
    });
  }
  function scene(v) {
    const s=state(), t=tickCount;
    if(v.x<550) bank(0,550,floor(0),0);
    let l=550;
    for(const [left,right] of pools) {
      if(left>v.x-50 && l<v.x+v.w+50) bank(l,left,floor(l),(floor(left)-floor(l))/(left-l));
      if(near(left,v,300)) {
        lava(left,right);
        guide(left-43,floor(left)-63,false);
      }
      l=right;
    }
    for(const [x,end,h] of steps) if(near(x,v,320)) bank(x,end,h,0);
    for(const x of [117,820,1377,2410,3552,3955,4512,5250,5534,5930]) {
      if(!near(x,v)) continue;
      const y=steps.find(([l,r])=>x>=l && x<r)?.[2]??floor(x);
      ctx.drawImage(s.wild,838,235,595,371,x-32,y-35,67,40);
    }
    level.checkpoints.forEach(([x])=>{
      if(!near(x,v)) return;
      const y=x>lip?steps[0][2]:floor(x);
      path(`M${x-24} ${y}l11 -17 7 -4 6 -13 8 14 7 3 9 17Z`,"#583c5a","#260d2d",3);
      ctx.save();glint(x,y-47,14,s.flag?.spot[0]>=x?"#9ffaff":"#ffcc44",1);ctx.restore();
      glow(x,y-44,60,s.flag?.spot[0]>=x?blue:gold,.65);
    });
    teeth.forEach((x,i)=>{
      if(!near(x,v)) return;
      tooth(x,i);
      if(!s.split[i] && x>cx()+32) guide(x-66,floor(x)-64,true);
    });
    rocks.forEach((x,i)=>{
      if(!near(x,v)) return;
      fireRock(x,i);
      if(!s.crushed[i] && s.fall[i]!==undefined && x>cx()+32) guide(x-92,floor(x)-67,false);
    });
    boulder();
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
        const time=t-a.at;
        spray(a.x-spring,0,time,true);
        spray(a.x+139-spring,0,time-80,true);
        for(const [delay,dx] of [[0,0],[80,139]]) {
          const f=clamp((time-delay)/51,0,1);
          if(f>0 && f<1) {
            ctx.globalAlpha=1-f;
            ctx.beginPath();ctx.ellipse(a.x+dx-spring,6,123*f,13*f,0,0,2*PI);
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
    // A moth flutters to the surface as Momo changes into swimming gear.
    const age=s.exit?t-s.exit.at:0;
    if(!s.intro || t>19) {
      const mx=s.exit?s.exit.x+12+32*cos(age*.08)-v.x:x-57+9*cos(t*.069);
      const my=s.exit?water-74-94*ease(age/65)-v.y:y-92+9*sin(t*.11);
      glow(mx,my,54,gold,.58);
      const flap=t%12<6;
      ctx.drawImage(s.wild,flap?92:850,flap?623:684,flap?558:550,flap?360:310,mx-18,my-9,36,21);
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
    const dim=s.intro ? .84-.68*ease((t-39)/71) : .16;
    const shade=ctx.createRadialGradient(x,y-22,38,x,y-22,675);
    shade.addColorStop(0,"#0a061000");
    shade.addColorStop(.56,`rgba(10,3,22,${dim*.75})`);
    shade.addColorStop(1,`rgba(10,3,22,${dim+.14})`);
    ctx.fillStyle=shade;ctx.fillRect(0,0,v.w,v.h);
    if(s.intro) {
      ctx.fillStyle=`rgba(6,3,15,${1-ease(t/20)})`;ctx.fillRect(0,0,v.w,v.h);
    }
    if(s.exit) {
      ctx.fillStyle=`rgba(3,30,69,${ease((age-99)/39)})`;ctx.fillRect(0,0,v.w,v.h);
    }
    ctx.restore();
  }

  function cues() {
    const s=state(), x=cx();
    if(s.intro || s.exit) return;
    let hint;
    if(x<755 && !s.b.melt) hint="Run!  →";
    else if(x<1100) hint="Jump the lava  ↑";
    else if(teeth.some(t=>x>=t-349 && x<t+32)) hint="Hold ↓ to slide";
    else if(rocks.some(t=>x>=t-330 && x<t-42)) hint="Jump the hot rock  ↑";
    else if(tickCount-s.flagAt<70) hint="Checkpoint";
    else if(x>=5920) hint="Into the spring!";
    if(!hint) return;
    ctx.save();
    ctx.font="bold 17px DejaVu Sans,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
    const w=ctx.measureText(hint).width+34;
    ctx.beginPath();ctx.roundRect(540-w/2,25,w,37,18);
    ctx.fillStyle="#1d102bf0";ctx.fill();ctx.strokeStyle=x>lip?"#83faff":"#ffc673";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#fff5d6";ctx.fillText(hint,540,44);
    ctx.restore();
  }
  return {load,map,begin,scripted,sliding,story,step,zoom,camera,landscape,foreground,cues};
})();
