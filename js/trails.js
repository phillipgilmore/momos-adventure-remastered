// The places between the familiar paths. A trail owns a separate clock
// and body, so a visit cannot advance a patrol, consume a jump or move
// a checkpoint in the parent level.
const Trails=(()=>{
  const {sin,cos,PI,abs,hypot}=Math, tau=2*PI;
  const routes={};
  const add=(id,route)=>{routes[id]=route;};
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=(t,a=0,b=1)=>{const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f);};
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  const x=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const completed=()=>shared.crown.trails.has(levelId);
  function local(x,y,paint,angle=0,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);paint();ctx.restore();
  }
  function path(d,fill,edge,width=2) {
    const p=new Path2D(d);
    if(fill){ctx.fillStyle=fill;ctx.fill(p);}
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke(p);}
  }
  function oval(x,y,w,h,color) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.fillStyle=color;ctx.fill();
  }
  function shade(y,h,...stops) {
    const g=ctx.createLinearGradient(0,y,0,y+h);
    stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g;
  }
  function glow(x,y,r,c,a=.54) {
    ctx.save();halo(x,y,r,c,a*ctx.globalAlpha);ctx.restore();
  }
  function star(x,y,r,c="#fffbcb",a=1) {
    ctx.save();glint(x,y,r,c,a*ctx.globalAlpha);ctx.restore();
  }
  function stamp(pic,box,x,y,w,h=w*box[3]/box[2]) {
    ctx.drawImage(pic,...box,x-w/2,y-h,w,h);
  }
  function crop(pic,pan,box=[0,0,pic.width,pic.height]) {
    const w=Math.max(VIEW_W,675*box[2]/box[3]);
    ctx.drawImage(pic,...box,-Math.min(w-VIEW_W,pan*.36),0,w,675);
  }
  function wash(color) {
    ctx.fillStyle=color;ctx.fillRect(0,0,VIEW_W,675);
  }
  // Lanterns close their wings at a low doorway. There are no control labels.
  function lantern(x,y,r,t,blue=false,fold=0) {
    const color=blue?"#73ffff":"#ffe473";
    local(x,y,()=>{
      glow(0,0,46,blue?"60,211,255":"255,151,39",.86);
      for(const d of [-1,1]) local(0,0,()=>{
        ctx.scale(d,1);
        ctx.rotate(.36*sin(t*.24)+fold*1.12);
        path("M1 3Q0 -17 20 -17Q20 -1 1 3",blue?"#94faffba":"#fff8acde","#fffef0",1.6);
        path("M1 3L14 -12",null,color,2);
      });
      oval(0,1,5,9,"#5e3042");oval(0,3,4,6,color);oval(0,4,2,3,"#fff");
    },.09*sin(t/13),r/20);
  }
  function arch(x,y,t,blue,open=0,small=false) {
    const trim=blue?"#79f8ff":"#ffe478",rim=blue?"#7656ca":"#b66835";
    local(x,y,()=>{
      const door="M-52 0V-42Q-52 -88 0 -113Q52 -88 52 -42V0Z";
      path(door,shade(-106,109,"#120d35","#311f54",blue?"#4899bb":"#bb664f"),"#251831",13);
      path(door,null,rim,8);path(door,null,trim,2);
      for(let i=0;i<16;i++){
        const f=frac(chance(i+213)+t/139);
        star(72*chance(i)-36,-7-f*65,2+3*chance(i+41),trim,sin(f*PI));
      }
      for(const d of [-1,1]) local(0,0,()=>{
        ctx.scale(d,1);
        for(let i=0;i<6;i++) local(54-Math.max(0,i-2)**2*3,-7-i*17,()=>{
          path("M0 8Q-12 -5 9 -19Q14 1 0 8",blue?"#42399a":"#126864",trim,1.6);
          path("M0 7L6 -10",null,trim,1.6);
        },i*.15+.05*sin(i+t*.03));
        path("M30 1Q45 -30 79 -17Q67 1 30 1",blue?"#6255c5":"#2ca879","#243047");
      });
      oval(0,-110,13,13,rim);oval(0,-110,10,10,trim);oval(0,-110,7,7,"#341548");
      if(blue) {oval(0,-110,6,6,"#c3fcff");oval(3,-113,5,5,"#341548");}
      else star(0,-110,9);
      if(open) glow(0,-44,102,blue?"58,216,255":"255,181,56",open);
      const f=ease((1+sin(t*.055))*.5);
      lantern(15*sin(t*.042),-74+8*sin(t*.09)+f*47,16,t,blue,f);
    },0,small?.79:1);
  }
  async function load(id) {
    const route=routes[id];
    if(!route) return null;
    const art={};
    await Promise.all(Object.entries(route.files||{}).map(async ([name,file])=>{
      art[name]=await loadImage("art/"+file+".webp");
    }));
    return {route,art,hold:0,locked:false,room:null};
  }
  function gate(v={x:0,y:0}) {
    const a=shared.trail;
    if(!a || !a.route.ready()) return;
    const [u,h]=a.route.gate;
    if(v.w && (u<v.x-(a.route.guardian?310:110)||u>v.x+v.w+110)) return;
    ctx.save();ctx.lineJoin=ctx.lineCap="round";
    if(completed()) {
      for(let d=-1;d<=1;d++) star(u-v.x+24*d,h-v.y-27+13*abs(d),9+3*sin(tickCount/16+d));
    } else arch(u-v.x,h-v.y,tickCount,a.route.moon,a.hold/26,true);
    a.route.guardian?.(u-v.x,h-v.y);
    ctx.restore();
  }
  function enter(a) {
    const {art,route:r}=a;
    const decks=(r.decks||[]).map(([x,y,w,type,range=0,period=170],i)=>
      ({x,y,w,type,range,period,i,base:x,top:y,dx:0,dy:0}));
    const s=a.room={art,r,decks,t:0,x:120,y:r.swim?335:decks[0].y,vx:0,vy:0,dir:1,
      floor:r.swim?null:decks[0],last:0,buffer:0,grace:0,up:keys.up,low:0,
      camera:0,marks:new Set(),spark:[],bumps:0,back:0,boost:r.boost,landing:0,
      end:r.end ?? decks.at(-1).x+52};
    r.start?.(s);
    playEffect("art/cloud/twinkle.mp3");
  }
  function leave() {
    const a=shared.trail;
    if(!a?.room || a.room.won) return false;
    a.room=null;a.hold=0;a.locked=true;jumpHeld=keys.up;
    return true;
  }
  function burst(s,x,y,color="#fff6b4",count=16) {
    for(let i=0;i<count;i++) {
      const a=i*2.4, speed=1.1+(i%6)*.79;
      s.spark.push({x,y,vx:cos(a)*speed,vy:sin(a)*speed-2,t:0,color});
    }
  }
  function win(s) {
    if(s.won) return;
    shared.crown.trails.add(levelId);
    s.won=s.t;s.duration=105;s.low=0;s.vx=s.vy=0;
    burst(s,s.x,s.y-43,s.r.moon?"#85fdff":"#ffed65",33);
    playEffect("art/cloud/chorus.mp3");
    s.r.reward?.(s);
  }
  function bump(s) {
    if(s.bump || s.won) return;
    s.bumps++;s.bump=s.t;s.low=0;
    burst(s,s.x,s.y-15,"#ffb7bd");playEffect("art/cloud/poof.mp3");
    s.r.miss?.(s);
  }
  function restore(s) {
    s.bump=0;s.vx=s.vy=s.low=s.buffer=s.grace=0;s.dir=1;s.boost=s.r.boost;
    if(s.r.swim) [s.x,s.y]=s.safe;
    else {
      s.floor=s.decks[s.last];s.x=s.floor.x;s.y=s.floor.y;
    }
    s.r.restore?.(s);
  }
  const direction=()=>Number(keys.right)-Number(keys.left);
  function walk(s,jump) {
    const r=s.r;
    for(const b of s.decks) {
      const x=b.x,y=b.y;
      if(b.type==="swing") b.x=b.base+b.range*sin(s.t*tau/b.period+b.i);
      if(b.type==="lift") b.y=b.top+b.range*sin(s.t*tau/b.period+b.i);
      r.move?.(s,b);
      b.dx=b.x-x;b.dy=b.y-y;
    }
    if(s.floor) {
      s.x+=s.floor.dx;s.y=s.floor.y;
      if(s.floor.off) s.floor=null;
    }
    s.grace=s.floor?6:Math.max(0,s.grace-1);
    s.buffer=jump?7:Math.max(0,s.buffer-1);
    const dir=direction();
    if(dir) s.dir=dir;
    s.low=keys.down && !dir && s.floor?s.low+1:0;
    const target=dir*(r.speed||5.65);
    s.vx=toward(s.vx,target,r.glide?(s.low?1.4:dir?.32:.065):s.floor?1.4:.77);
    if(s.buffer && (s.grace || s.boost)) {
      const second=!s.grace;
      if(second) s.boost=false;
      s.vy=-(r.jump||13.5);
      if(s.floor?.type==="spring") s.vy-=3;
      s.floor=null;s.buffer=s.grace=s.low=0;
      if(second) burst(s,s.x,s.y,"#8ff6ff");
      playEffect(second?"art/lunar/charge.mp3":"art/cloud/poof.mp3");
    }
    s.x=clamp(s.x+s.vx,28,s.end+80);
    if(s.floor && abs(s.x-s.floor.x)>s.floor.w/2+11) s.floor=null;
    if(!s.floor) {
      const prev=s.y;
      s.vy+=r.gravity||.54;
      s.y+=s.vy;
      if(s.y<77) {s.y=77;s.vy=Math.max(0,s.vy);}
      for(const b of s.decks) {
        if(b.off || prev>b.y-b.dy+.1 || s.y<b.y || s.vy<b.dy || abs(s.x-b.x)>b.w/2+11) continue;
        s.floor=b;s.y=b.y;s.vy=0;s.landing=s.t;s.boost=r.boost;
        if(b.type==="rest") s.last=b.i;
        r.land?.(s,b);
        break;
      }
    }
    if(s.y>(s.r.limit||671)) bump(s);
  }
  function advance(s) {
    s.t++;
    s.r.guide?.(s);
    const jump=keys.up && !s.up;
    s.up=keys.up;
    s.spark=s.spark.filter(p=>++p.t<45);
    for(const p of s.spark){p.x+=p.vx;p.y+=p.vy;p.vy+=.11;}
    if(s.won) {
      if(s.t-s.won>=s.duration) {
        shared.trail.room=null;shared.trail.hold=0;jumpHeld=keys.up;
      }
      return;
    }
    if(s.scene) {s.r.story(s);return;}
    if(s.bump) {
      if(s.t-s.bump>=35) restore(s);
      return;
    }
    if(s.t<19) return;
    if(s.r.swim) s.r.swim(s,jump);
    else walk(s,jump);
    s.back=s.x<60 && keys.left?s.back+1:0;
    if(s.back>12) {leave();return;}
    if(!s.bump) s.r.step?.(s);
    const atExit=s.r.swim?abs(s.y-(s.r.exitY-25))<=64:s.floor===s.decks.at(-1);
    if(!s.bump && !s.scene && s.x>=s.end && atExit) win(s);
    const goal=clamp(s.x-362,0,s.end-VIEW_W+320);
    s.camera+=clamp((goal-s.camera)*.16,-48,48);
  }
  function tick() {
    const a=shared.trail;
    if(!a || (!a.room && completed())) return false;
    if(a.room){advance(a.room);return true;}
    if(!keys.down) a.locked=false;
    const [u,h]=a.route.gate;
    const near=abs(x()-u)<55 && abs(feet()-h)<(a.route.swim?105:14);
    const wait=keys.down && !keys.left && !keys.right && !keys.up;
    const open=near && wait && !a.locked && a.route.ready() && (!a.route.open || a.route.open());
    a.hold=open?a.hold+1:0;
    if(a.hold<26) return false;
    enter(a);
    return true;
  }
  function actor(s) {
    const t=s.t, m=s.r.swim, flat=s.low>0;
    const action=flat?"hide":s.won?"stand":!m && !s.floor?(s.vy<0?"up":"down"):abs(s.vx)>.2 || m?"run":"stand";
    const col=flat?(s.low<4?2:s.low<9?4:0):Math.floor(t/(action==="stand"?15:5))%(action==="run"?6:action==="stand"?3:4);
    const lift=s.won?28*Math.max(0,sin(PI*(t-s.won)/24)):0;
    const f=s.bump?(t-s.bump)/35:0;
    local(s.x,s.y-lift-24-60*sin(PI*f),()=>{
      if(s.bump) ctx.globalAlpha=1-ease(f,.45,1);
      PictureCue.actor(action,col,0,24,109,s.dir);
    },m?s.vy*.042*s.dir:-.38*sin(PI*f));
    if(s.won) PictureCue.heart(s.x+34,s.y-107-lift,17*ease(t-s.won,0,17));
  }
  function draw() {
    const s=shared.trail?.room;
    if(!s) return false;
    const {t,r}=s;
    ctx.save();ctx.lineCap=ctx.lineJoin="round";ctx.imageSmoothingQuality="high";
    r.background(s);
    ctx.save();ctx.translate(-s.camera,0);
    for(const b of s.decks) if(!b.off && abs(b.x-s.camera-VIEW_W/2)<VIEW_W/2+240) r.paint(s,b);
    r.world?.(s);
    arch(59,r.swim?399:s.decks[0].top,t,r.moon,0,true);
    const y=r.swim?s.r.exitY:s.decks.at(-1).y;
    arch(s.end+32,y,t,r.moon,1);
    for(const p of s.spark) star(p.x,p.y,7-p.t*.13,p.color,1-p.t/45);
    if(s.floor) oval(s.x,s.y+2,30,4,"#170d392e");
    actor(s);
    r.front?.(s);
    ctx.restore();
    for(let i=0;i<37;i++) {
      const u=frac(chance(i*8)-s.camera*.00061+.017*sin(i+t/38));
      const v=frac(chance(i*23+1)-t/(240+i*4));
      star(u*VIEW_W,v*675,1+i%5,r.moon?"#a7ffff":"#fff4ba",.32+.23*sin(t/15+i));
    }
    if(s.scene) r.vision(s);
    r.finale?.(s);
    if(!quiet.matches) {
      ctx.globalAlpha=1-ease(t,0,18)+ (s.won?ease(t-s.won,s.duration-21,s.duration):0);
      wash("#161030");
    }
    ctx.restore();return true;
  }
  return {add,load,tick,gate,draw,leave,local,path,shade,glow,star,oval,lantern,stamp,crop,wash,
    ease,lerp,burst,bump,win,direction};
})();
