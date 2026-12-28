// Falling — The wind knows the way. World coordinates increase downwards.
// All apertures, nets and hornbills are drawn where the encounter is tested.
const Falling = (() => {
  const {PI, sin, cos, abs, hypot}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(t,a=0,b=1) {
    const f=clamp((t-a)/(b-a),0,1);
    return f*f*(3-2*f);
  }
  const x=()=>player.x+34, y=()=>player.y+34;
  const place=(u,v)=>{player.x=u-34;player.y=v-34;};
  // Leave the engine's effect channel free for warnings. In particular,
  // opening the pillow to dodge a shot must not cut off the cannon.
  const replies={};
  function sound(name) {
    const path="art/fall/"+name+".mp3";
    if(name!=="inflate" && name!=="peal")return playEffect(path);
    const clip=replies[name] ||= new Audio(asset(path));
    clip.currentTime=0;
    clip.play().catch(()=>{});
  }
  const scripted=()=>shared.drop?.scene!=="fall";
  const map=()=>({width:1080,height:19800});
  const ambush=6740, canopy=18000;
  // Depth, gap centre, clearance, sway, ticks per radian, and
  // crosswind. The last seven boughs need both steering and a timed release.
  const nets=[
    [1540,291,382,0,1],[2310,780,340,38,55],[3020,305,302,62,57],
    [4850,757,286,76,48],[6230,345,280,68,51]
  ];
  const briars=[
    [8650,749,315,44,65,1],[10080,300,288,60,55,-1],[11490,740,273,68,50,1],
    [12470,342,269,98,55,-1],[13180,727,254,86,50,1],
    [13910,320,251,120,56,-1],[14580,682,235,134,61,1],
    [15540,431,301,102,72,-1],[16300,742,263,120,60,1],[17080,373,238,138,58,-1]
  ];
  const patrols=[[4100,1],[5540,-1]];
  const nests=[[7940,-1],[9400,1],[10790,-1],[15920,1]];
  const rests=[[655,540],[3440,365],[7340,520],[11850,697],[15010,602]];
  const rows=[...nets,...briars];
  function gap([v,u,w,a,p,wind=0]) {
    const mid=u+a*sin(tickCount/p+v);
    return {v,mid,l:mid-w/2,r:mid+w/2,wind};
  }
  const sign=()=>540+255*sin(tickCount/106);
  const load=()=>Promise.all(["fall/gorge","fall/patrol","fall/wild","fall/momo",
    "fall/canopy","cloud/soaked","cloud/islands","jungle/tiger","cloud/weather"]
    .map(name=>loadImage("art/"+name+".webp")));
  function begin(images,retry) {
    const saved=retry && savedSpot?.drop;
    const index=saved?.index||0;
    const [v,u]=rests[index];
    shared.drop={...art(...images),scene:retry?"retry":"opening",age:0,index,
      camera:retry?v-183:0,zoom:1,open:0,learned:false,drift:0,charge:0,
      patrols:patrols.map(([v,d])=>({v,d,aim:null,locked:false})),
      flocks:nests.map(([v,d])=>({v,d,met:false})),
      cleared:new Set(),air:0,since:-60,rebuffs:0,seal:0,spin:0,
      lights:saved?.lights||0};
    place(u,retry?v:34);
    player.downwardForce=player.speed=0;
  }
  function scene(s,name) {
    s.scene=name;s.age=0;
    s.from={u:x(),v:y(),camera:s.camera,open:s.open,tilt:player.roll};
    player.speed=player.downwardForce=0;
    player.hidden=false;
    s.spin=0;
  }
  function handoff(s) {
    scene(s,"fall");
    player.roll=0;player.downwardForce=3;
    s.open=0;s.air=0;
  }
  function save(s,index) {
    const [v,u]=rests[index];
    s.index=index;
    savedSpot={level:levelId,spot:[v,u-34,v-34],drop:{index,lights:s.lights}};
    stars(x(),y(),22);
    sound("peal");
  }
  function stars(u,v,n,color="#ffe488") {
    for(let i=0;i<n;i++) {
      const a=i*2.4, r=1.7+chance(237+i)*4;
      addEffect("sparkle",u,v,cos(a)*r,sin(a)*r+1.2,3+chance(i)*8,i%2?color:"#fffcea");
    }
  }

  // Match the drenched last frame of Cloud, then shake the water off.
  // The first gust opens her parachute by accident before she gets to steer.
  function opening(s) {
    const t=s.age, f=ease(t,58,107);
    const v=52+6.16*Math.min(t,91)+54*ease(t,91,178)-46*sin(f*PI);
    place(540+67*sin(t/19)*sin(PI*clamp(t/160,0,1)),v);
    s.camera=Math.max(0,v-304)+121*ease(t,123,198);
    s.zoom=1+.58*ease(t,12,60)*(1-ease(t,127,194));
    player.roll=2*PI*ease(t,32,89)+.14*sin(t/10);
    s.open=ease(t,88,98)-ease(t,162,182);
    if(t===3) sound("gale");
    if(t===47) stars(x(),v,26,"#b9efff");
    if(t===93) {stars(x(),v+15,27);sound("inflate");}
    if(t===198) handoff(s);
  }
  function snag(s,kind) {
    s.loss=kind;
    scene(s,"snag");
    sound(kind==="caught"?"snare":"rustle");
    stars(x(),y(),17,kind==="caught"?"#ff9840":"#fb6c8d");
  }
  function caught(s) {
    const t=s.age,a=s.from;
    const f=ease(t,0,42);
    place(a.u,a.v-68*f-39*sin(PI*f));
    s.open=a.open*(1-f);
    player.roll=a.tilt*(1-f)+.24*sin(t/4);
    s.zoom=1+.22*f;
    if(t===54)finish(s.loss);
  }

  // Once the patrol has committed to a position the player can jink away.
  // A flat zebra looks like laundry. They lower their cannons and lose aim.
  function patrol(s,p) {
    const left=p.v-y();
    if(left>527 || left< -160)return;
    if(!p.locked) {
      p.aim=player.hidden ? null : x();
      if(left<326) {
        p.locked=true;
        p.fired=tickCount;
        if(p.aim!==null) sound("cast");
        else {stars(x(),y()+17,10);sound("inflate");}
      }
    }
    if(p.locked && p.aim!==null && hypot(p.aim-x(),p.v-y())<105+s.open*13)
      snag(s,"caught");
  }
  function flight(f,i) {
    const age=tickCount-f.go-i*12;
    return {u:540+f.d*(age*8.6-651),v:f.v+30*sin(age/15)+i*14};
  }
  function flock(s,f) {
    const left=f.v-y();
    if(left< -150 || left>514) return;
    if(!f.go) {f.go=tickCount;sound("caw");}
    // They fly over a pillow. Startle one and its back flips her upwards,
    // buying time to find the next gap but throwing off her line.
    if(f.met)return;
    for(let i=0;i<3;i++) {
      const b=flight(f,i);
      if(hypot(b.u+17*f.d-x(),b.v-y())>73)continue;
      f.met=true;
      f.friendly=player.hidden;
      if(f.friendly) {sound("peal");stars(x(),y(),16);}
      else {
        sound("scramble");s.spin=34;
        player.downwardForce=-6.7;player.speed=f.d*9;
        stars(x(),y(),12,"#ff9256");
      }
      break;
    }
  }

  // A column of rising petals arrests a spread pillow at its upper edge.
  // Fold up to punch through. A little crosswind moves an open pillow.
  function air(s) {
    for(const b of briars) {
      const depth=b[0]-y();
      if(depth<83 || depth>302)continue;
      const gust=ease(depth,83,145)*(1-ease(depth,224,302));
      s.drift=gust*b[5]*(1.08+.42*cos(tickCount/24));
      return gust;
    }
    s.drift=0;
    return 0;
  }
  function steer(s) {
    const m=player;
    m.hidden=keys.down;
    if(m.hidden && !s.learned)s.learned=true;
    if(m.hidden && s.open===0 && tickCount-s.since>54){
      s.since=tickCount;sound("inflate");
    }
    s.open=toward(s.open,m.hidden?1:0,.146);
    const dir=Number(keys.right)-Number(keys.left);
    const gust=air(s);
    m.speed=toward(m.speed,dir*(level.player.speed+.75*s.open),.63);
    if(dir)m.facing=dir;
    const terminal=m.hidden?2.03-3.96*gust:7.15;
    m.downwardForce=toward(m.downwardForce,terminal,m.hidden?.56:.395);
    s.air=gust>.24 && m.hidden ? s.air+1 : 0;
    if(s.air===28)sound("gale");
    const u=clamp(x()+m.speed+s.drift*s.open,52,1028);
    if(u===52||u===1028) m.speed=0;
    place(u,y()+m.downwardForce);
    if(s.spin)s.spin--;
    animateMomo();
    m.roll=m.speed*.024+.055*sin(tickCount/10)+2*PI*ease(s.spin,0,34);
    s.camera=y()-183;
    if(s.open>.6 && tickCount%4===0)
      addEffect("sparkle",x()+(tickCount%8?1:-1)*46,y(),0,-1.2,4,"#fffbe2");
  }
  function pass(s,row) {
    const {mid,l,r,v,wind}=gap(row);
    if(abs(v-y())>120)return;
    const radius=22+22*s.open, height=26-15*s.open;
    if(abs(v-y())<(wind?40:32)+height && (x()<l+radius || x()>r-radius)) {
      if(wind && (s.parted===v || Starbound.catchFoal(s))) s.parted=v;
      else {
        snag(s,wind?"bramble":"caught");
        return;
      }
    }
    if(y()>=v && !s.cleared.has(v)) {
      s.cleared.add(v);
      if(abs(x()-mid)<65) {
        stars(mid,v,19,wind?"#78ffec":"#ffd55d");
        sound("peal");s.lights++;
      }
    }
  }
  // The canopy catches anyone dropping straight down. Follow the moving
  // paw in pillow form long enough for the cub to answer.
  function listen(s) {
    const distance=canopy-y();
    if(distance>452)return;
    if(distance<298 && distance>96 && player.hidden)
      player.downwardForce=clamp((distance-182)*.073,-2.6,2);
    if(distance<84 && player.downwardForce>0) {
      player.downwardForce=-12;
      s.rebuffs++;s.spin=31;sound("rustle");
      stars(x(),y()+12,15,"#87ffa8");
    }
    const near=abs(x()-sign())<93 && abs(distance-182)<71 && player.hidden;
    s.charge=clamp(s.charge+(near?1:-.63),0,52);
    if(s.charge>=52) {
      s.seal=sign();
      scene(s,"welcome");sound("wake");
    }
  }
  function fall(s) {
    steer(s);
    for(const row of rows) {
      pass(s,row);
      if(s.scene!=="fall")return;
    }
    for(const p of s.patrols) {
      patrol(s,p);
      if(s.scene!=="fall")return;
    }
    for(const f of s.flocks)flock(s,f);
    if(s.index===1 && y()>=ambush) {scene(s,"chase");return;}
    if(s.index+1<rests.length && y()>=rests[s.index+1][0])save(s,s.index+1);
    listen(s);
  }
  // A patrolman diving after Momo learns who owns this airspace.
  function chase(s) {
    const a=s.from,t=s.age, f=ease(t,0,222);
    const u=mix(a.u,520,ease(t,0,83))+124*sin(PI*f);
    const v=mix(a.v,rests[2][0],f);
    place(u,v);
    s.camera=v-183-213*sin(PI*f);
    s.open=mix(a.open,1,ease(t,0,26))*(1-ease(t,180,217));
    player.roll=.12*sin(t/15);
    if(t===1)sound("rotors");
    if(t===63)sound("caw");
    if(t===110) {sound("scramble");stars(327,s.camera+258,26);}
    if(t===172) sound("peal");
    if(t===222) {save(s,2);handoff(s);}
  }
  function welcome(s) {
    const t=s.age,a=s.from,u=s.seal;
    const drop=clamp((t-235)/81,0,1);
    const v=canopy-182;
    place(mix(a.u,u,ease(t,0,41))+33*sin(PI*drop),
      mix(a.v,v,ease(t,0,40))+16*sin(t/23)-51*ease(t,183,234)+935*drop*drop);
    s.open=1-ease(t,214,235);
    player.roll=.066*sin(t/13)+2*PI*ease(t,245,304);
    s.camera=mix(a.camera,v-299,ease(t,0,53))+442*drop*drop;
    s.zoom=1+.22*ease(t,0,52)*(1-ease(t,144,204));
    if(t===87)sound("peal");
    if(t===144)sound("scramble");
    if(t===193) {sound("rustle");stars(u,v+45,42,"#74ffda");}
    if(t===238) sound("gale");
    if(t===331)finish("win");
  }
  function tick() {
    const s=shared.drop;
    tickEffects();
    s.age++;
    switch(s.scene) {
      case "opening": opening(s); break;
      case "retry": if(s.age===37)handoff(s); break;
      case "fall": fall(s); break;
      case "snag": caught(s); break;
      case "chase": chase(s); break;
      case "welcome": welcome(s); break;
    }
  }

  // Slice and resample once when entering the level. Keep the hornbill's
  // beak and the Catcher's rotor axle anchored between poses.
  function crop(sheet,u,v,w,h,k=.5) {
    const c=document.createElement("canvas");
    c.width=Math.round(w*k);c.height=Math.round(h*k);
    const g=c.getContext("2d");
    g.imageSmoothingQuality="high";
    g.drawImage(sheet,u,v,w,h,0,0,c.width,c.height);
    return c;
  }
  function art(gorge,p,b,m,canopy,wet,cloud,tiger,sky) {
    return {gorge,leaves:canopy,
      sun:crop(sky,134,518,1192,497,1),
      wet:crop(wet,635,685,579,475),
      foal:[crop(m,104,114,416,436),crop(m,682,111,486,454),
        crop(m,41,797,547,262),crop(m,670,797,529,262)],
      clouds:[crop(cloud,0,585,521,398,1),crop(cloud,1030,568,506,420,1)],
      balloon:crop(p,22,678,606,540,.87),net:crop(p,640,628,592,614),
      pilots:[crop(p,31,90,624,536),crop(p,652,90,600,536)],
      blade:crop(p,81,12,403,80),
      birds:[crop(b,3,41,625,467),crop(b,628,41,625,571)],
      thorns:crop(b,0,798,652,351,.86),flower:crop(b,659,673,589,574),
      spirits:[crop(tiger,30,56,556,500),crop(tiger,632,30,611,532),
        crop(tiger,4,700,616,410),crop(tiger,633,698,615,491)]};
  }
  function stamp(pic,u,v,w,h=w*pic.height/pic.width,a=1,tilt=0,dir=1) {
    if(a<=0||w<=0||h<=0)return;
    ctx.save();
    ctx.translate(u,v);ctx.rotate(tilt);ctx.scale(dir,1);
    ctx.globalAlpha=a;
    ctx.drawImage(pic,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function stroke(points,col,size,a=1) {
    ctx.strokeStyle=col;ctx.lineWidth=size;ctx.globalAlpha=a;
    ctx.beginPath();
    for(const [u,v] of points)ctx.lineTo(u,v);
    ctx.stroke();
  }
  function ring(u,v,r,col,w,a=1,f=1) {
    if(!r||a<=0)return;
    ctx.beginPath();ctx.arc(u,v,r,-PI/2,PI*(2*f-.5));
    ctx.lineWidth=w;ctx.globalAlpha=a;ctx.strokeStyle=col;ctx.stroke();
  }
  function wash(col,a) {
    ctx.save();ctx.globalAlpha=a;ctx.fillStyle=col;
    ctx.fillRect(0,0,VIEW_W,675);ctx.restore();
  }
  function petal(u,v,r,angle,col,a) {
    ctx.globalAlpha=a;ctx.fillStyle=col;
    ctx.beginPath();ctx.ellipse(u,v,r,r*.4,angle,0,2*PI);ctx.fill();
  }
  function key(u,v,a,release=false) {
    if(!a || !shared.crown.revisiting)return;
    ctx.save();
    ctx.translate(u,v);
    ctx.globalAlpha=a;
    ctx.beginPath();ctx.roundRect(-22,-22,44,44,10);
    ctx.fillStyle="#25183cd2";ctx.fill();
    ctx.lineWidth=2;ctx.strokeStyle="#fff3b4";ctx.stroke();
    stroke([[0,-11],[0,10]],"#fff8c6",4,a);
    stroke([[-9,2],[0,11],[9,2]],"#fff8c6",4,a);
    if(release)stroke([[-18,18],[18,-18]],"#ff735c",5,a);
    ctx.restore();
  }
  // Rainbows of spray and silver threads on the distant falls. Anchor to
  // the gorge painting, so they keep moving when Momo rides in place.
  function waterfalls(offset,alpha) {
    ctx.save();ctx.translate(-8,-offset);ctx.scale(1096/887,2192/1774);
    for(const [u,v,w,h] of [[705,375,61,264],[457,406,12,110],[187,750,18,123],
        [565,733,26,118],[678,761,18,117],[332,1134,43,196],[259,1326,15,139]]){
      if((v+h+63)*1.236<offset || v*1.236>offset+700)continue;
      for(let i=0;i<26;i++) {
        const f=(tickCount*(.007+chance(i)*.01)+chance(i+55))%1;
        const px=u+chance(i+173)*w+sin(5*f+i)*2;
        const py=v+h*f*f;
        stroke([[px,py],[px-1,py+5+22*f]],"#d8ffff",.65+chance(i+94),
          .46*sin(PI*f)*alpha);
      }
      for(let i=0;i<6;i++) {
        const f=(tickCount/128+chance(i))%1;
        puff(u+w*.45+f*74*cos(i),v+h-43*f,31+f*58,"183,242,255",.19*sin(PI*f)*alpha);
      }
    }
    ctx.restore();
  }
  function backdrop(s) {
    const t=tickCount,c=s.camera;
    const jungle=ease(c,6270,8390),high=1-ease(c,36,646);
    // Two deep vertical paintings glide past at a different speed to the
    // mist. Carry the pink light of the last Cloud frame through the tumble.
    ctx.globalAlpha=1;
    if(jungle<1)ctx.drawImage(artImage,-8,-1517*clamp(c/7510,0,1),1096,2192);
    if(high) {
      ctx.globalAlpha=high;ctx.drawImage(s.sun,-214,-27,1576,728);
    }
    if(jungle) {
      ctx.globalAlpha=jungle;
      const offset=1517*clamp((c-7520)/8070,0,1);
      ctx.drawImage(s.gorge,-8,-offset,1096,2192);
      waterfalls(offset,jungle);
    }
    if(c<7330)halo(857,1398-c*.202,206,"215,230,255",.23+.05*sin(t/28));
    for(let i=0;i<109;i++) {
      const f=chance(i+502);
      const u=chance(i+235)*1120-20+14*sin(i+t/64);
      const v=((f*838-c*(.19+.27*chance(i))-t*.27)%838+838)%838-75;
      const a=.51+.46*sin(t/24+3*i);
      if(jungle>.15 && i%4===1) {
        halo(u,v,16,"255,195,48",jungle*a*.6);
        disc(u,v,2.4,"#ffffb6",a*jungle);
      } else if(i%5===0)glint(u,v,4+6*f,"#fffbe3",a);
      else disc(u,v,.6+1.4*f,"#fffcd8",a*.84);
    }
    for(let i=0;i<7;i++) {
      const v=((i*245-c*.66)%1715+1715)%1715-415;
      const u=(i%2?1125:-18)+95*sin(t/202+i*12)+100*cos(i*4);
      const w=533+131*sin(7*i);
      stamp(s.clouds[0],u,v,w,w*.53,.76*(1-ease(c,2210,4180)));
      stamp(s.clouds[1],u,v,w,w*.52,ease(c,2470,4220)*(1-jungle)*.8);
      if(jungle) {
        puff(u,v+12,247,"173,237,255",jungle*.23);
        stamp(s.flower,u,v,w*.47,w*.5,.95*ease(c,9000,11000),.5*sin(i),i%2?1:-1);
      }
    }
    // Streak length follows relative airspeed. A flurry of petals sweeps
    // upward through the bottom half as the valley comes into view.
    const speed=s.scene==="fall"?player.downwardForce:5;
    for(let i=0;i<44;i++) {
      const u=1080*chance(641+i)+27*sin(i+t/60);
      const v=((chance(i+67)*880-c*(1+chance(i+344)*.38)-t*1.8)%880+880)%880-110;
      const r=chance(i+65);
      if(jungle && i%2)petal(u,v,3+7*r,t/19+i,i%3?"#ffe484":"#ff9f6c",jungle*.75);
      else stroke([[u,v],[u+player.speed*.57,v+5+abs(speed)*(4+r*9)]],"#effcff",1+2*r,.09+.14*r);
    }
  }
  function balloon(s,u,v,w,d) {
    ctx.save();ctx.translate(u,v);ctx.scale(d*w/600,w/600);
    ctx.rotate(.04*sin(tickCount/37));
    const g=ctx.createLinearGradient(230,188,660,400);
    g.addColorStop(0,"#fffab7ad");g.addColorStop(1,"#ffe18300");
    ctx.fillStyle=g;ctx.globalAlpha=.62;
    ctx.beginPath();ctx.moveTo(218,188);ctx.lineTo(719,296);ctx.lineTo(549,595);ctx.fill();
    stamp(s.balloon,0,0,600);
    ctx.globalAlpha=1;
    disc(27,-146,83,"#3d2624",1);
    disc(27,-146,75,"#dfa047",1);
    disc(27,-146,68,"#51594b",1);
    drawGrabwellPlate(27,-146,3.6);
    halo(209,196,95,"255,199,39",.78);
    ctx.restore();
  }
  function pilot(s,u,v,w,d,panic=false,tilt=0,rotor=true) {
    ctx.save();ctx.translate(u,v);ctx.rotate(tilt);ctx.scale(d*w/610,w/610);
    const hub=panic?-54:-60;
    if(rotor) {
      const beat=cos(tickCount*.78);
      petal(hub,-252,208,0,"#ffefb8",.28);
      stamp(s.blade,hub,-259,65+338*abs(beat),69);
    }
    stamp(s.pilots[panic?1:0],0,24,610,526);
    ctx.globalAlpha=1;
    drawGrabwellPlate(panic?-54:-91,-18,1.82);
    ctx.restore();
  }
  function bird(s,u,v,w,d,phase=0,tilt=0) {
    const flap=sin(tickCount/5+phase);
    const pic=s.birds[flap<0?1:0];
    const h=w*pic.height/pic.width;
    stamp(pic,u,v+(flap<0?.054:-.034)*w,w,h,1,tilt+.038*cos(tickCount/7+phase),d);
  }
  function wingTraffic(s) {
    const c=s.camera,t=tickCount;
    for(const [u,v,w,d] of [[831,1119,304,-1],[180,2701,195,1],[875,3630,281,-1],
      [150,5161,224,1]]) {
      const py=v-c*.79-223;
      if(py> -259 && py<991)balloon(s,u+66*cos(t/175+v),py+22*sin(t/58),w,d);
    }
    // Airships turn back at the edge of the rainforest.
    if(c>6060 && c<7620) {
      const fade=ease(c,6060,6410)*(1-ease(c,6820,7620));
      for(let i=0;i<4;i++){
        const u=806+i*95+(c-6530)*.12;
        stamp(s.balloon,u,942-i*28-c*.098,92-i*14,73-i*11,.51*fade,-.16);
      }
    }
  }

  // Braided nets with a flashing brass end-stop. Every mesh is clipped to
  // its end, so side-to-side winch motion never changes the visible gap.
  function trawl(u,v,d) {
    const width=(d===1?BASE_W-u:u)+46+(VIEW_W-BASE_W)/2;
    ctx.save();ctx.translate(u,v);ctx.scale(d,1);
    ctx.beginPath();ctx.rect(0,-38,width,76);ctx.clip();
    ctx.fillStyle="#4519349c";ctx.globalAlpha=1;ctx.fillRect(0,-37,width,74);
    for(let j=-54;j<width+61;j+=38) {
      for(const sign of [-1,1]) {
        const line=[[j-28,35*sign],[j+28,-35*sign]];
        stroke(line,"#552434",5);
        stroke(line,"#ffcd7f",2.6);
      }
    }
    for(const side of [-1,1]){
      const path=[[0,side*34],[width,side*34]];
      stroke(path,"#3d1934",11);stroke(path,"#ef7332",6);stroke(path,"#ffdd94",2);
    }
    ctx.restore();
    stroke([[u,v-36],[u,v+36]],"#3d2635",14);
    stroke([[u,v-36],[u,v+36]],"#deb252",9);
    for(const h of [-36,36]) {
      disc(u,v+h,14,"#442732",1);disc(u,v+h,11,"#f0ba48",1);
      disc(u,v+h,8,"#ff4535",1);disc(u-2,v+h-2,3.5,"#fff4c1",1);
      halo(u,v+h,43,"255,75,29",.52+.29*sin(tickCount/9));
    }
  }
  function briar(s,u,v,d) {
    // End with a whole tuft at the opening. Extend the root offscreen.
    const width=(d===1?BASE_W-u:u)+(VIEW_W-BASE_W)/2;
    for(let j=Math.floor(width/300);j>=0;j--) {
      const k=j*300;
      stamp(s.thorns,u+d*(161+k),v,332,120+7*sin(tickCount/22+j),1,0,d);
      if(j>0 && j%2===0)stamp(s.flower,u+d*(k+51),v+31,118,102,1,.27,d);
    }
    halo(u+d*36,v-27,62,"255,50,54",.41+.15*cos(tickCount/12));
  }
  function lift(g) {
    const {v,l,r,wind}=g;
    for(let i=0;i<55;i++) {
      const f=(tickCount*(.005+chance(i)*.007)+chance(i+12))%1;
      const u=mix(l-163,r+163,chance(47+i))+wind*61*(f-.5)+25*sin(i+7*f);
      const h=v-55-f*277;
      if(i%3===0) {
        const path=[];
        for(let k=0;k<=7;k++)path.push([u+k*wind*2+10*sin(k/4+i),h-10*k]);
        stroke(path,"#f0ffff",1.3,.46*sin(PI*f));
      } else petal(u,h,3+6*chance(48+i),tickCount/16+i,
        i%2?"#8effe3":"#ffed7b",.96*sin(PI*f));
    }
  }
  function openingLight(u,v,wild) {
    const t=tickCount;
    const c=wild?"#baffed":"#fff4b9";
    halo(u,v,82,wild?"52,255,216":"255,186,19",.62);
    glint(u,v,20+4*cos(t/9),c,.96);
    for(let i=0;i<10;i++) {
      const f=(t/114+chance(i))%1;
      glint(u+31*sin(i+f*4),v-15-131*f,4+4*sin(i)**2,c,1-f);
    }
  }
  function obstacles(s) {
    for(const row of rows) {
      const g=gap(row);
      if(g.v-s.camera< -127||g.v-s.camera>1000)continue;
      if(g.wind) {
        lift(g);
        const part=g.v===s.parted?ease(tickCount-s.starlight,0,10)*1070:0;
        briar(s,g.l-part,g.v,-1);briar(s,g.r+part,g.v,1);
      } else {
        trawl(g.l,g.v,-1);trawl(g.r,g.v,1);
        const d=g.mid>540?1:-1;
        const u=d>0?g.l-94:g.r+94;
        stroke([[u,g.v-105],[u,g.v-38]],"#432842",6);
        stroke([[u,g.v-105],[u,g.v-38]],"#eabc68",3);
        pilot(s,u,g.v-111+6*sin(tickCount/12),109,d);
        ctx.globalAlpha=1;drawGrabwellPlate(u,g.v,2);
      }
      if(!s.cleared.has(g.v))openingLight(g.mid,g.v,g.wind);
      if(g.wind && s.air>49 && abs(y()-g.v+260)<68)
        key(g.mid,g.v-55,(.8+.17*sin(tickCount/9))*ease(s.air,49,75),true);
    }
  }
  function hunter(s,p) {
    const {v,d,aim,locked}=p;
    if(v-s.camera< -168 || v-s.camera>832)return;
    const u=d===1?103:977, h=v-5+9*sin(tickCount/11);
    if(aim!==null) {
      if(!locked) {
        const r=clamp(53+(v-y()-326)*.48,55,139);
        const line=[[u+60*d,h],[aim,v]];
        stroke(line,"#ff5a37",3,.85);
        ring(aim,v,r,"#70212d",6);
        ring(aim,v,r,"#ffaf4c",3.6);
        for(const side of [-1,1]) {
          stroke([[aim+r*side,v],[aim+(r-22)*side,v]],"#fff7b9",4);
          stroke([[aim,v+r*side],[aim,v+(r-22)*side]],"#fff7b9",4);
        }
      } else {
        const a=ease(tickCount-p.fired,0,19);
        const end=mix(u+57*d,aim,a);
        const arc=v-45*sin(PI*a);
        stroke([[u+64*d,h],[end,arc]],"#492337",6,.83);
        stroke([[u+64*d,h],[end,arc]],"#ffde88",2);
        const w=26+153*a;
        halo(end,arc,130,"255,44,19",.57);
        stamp(s.net,end,arc,w,w,1,2*PI*a);
      }
    } else {
      const off=ease(y(),v-360,v-112);
      for(let j=0;j<3;j++)ring(u+d*79,h,12+12*j,"#fff396",3,
        (1-off)*(.4+.3*sin(tickCount/7-j)),.35);
    }
    pilot(s,u,h,163,d,aim===null && locked,.08*sin(tickCount/12));
  }
  function covey(s,f) {
    if(!f.go||f.v-s.camera< -229)return;
    for(let i=0;i<3;i++){
      const b=flight(f,i);
      if(b.u< -115 || b.u>1195)continue;
      const nod=f.friendly?29*ease(y(),f.v-74,f.v+18):0;
      bird(s,b.u,b.v+nod,160-i*14,f.d,i*2,-.13*f.d);
      if(f.friendly && i===0)glint(b.u,b.v-42,15,"#ffe277",.94);
    }
  }
  // The hornbill steals the rotor, leaving the pilot in his own net.
  function theft(s) {
    const t=s.age,v=s.camera;
    const enter=ease(t,0,65),tug=ease(t,102,126),fall=ease(t,118,175);
    const u=mix(-114,319,enter)-71*tug+111*fall;
    const h=v+306+37*sin(t/15)-75*tug+457*fall;
    pilot(s,u,h,172,1,t>=100,-.18*tug+fall*4.7,t<106);
    if(t>108)stamp(s.net,u,h+57-33*tug,207*tug,202*tug,.87,fall*5);
    const swoop=ease(t,41,109),go=ease(t,112,183);
    const bx=mix(1240,391,swoop)-603*go;
    const by=v+210-119*sin(swoop*PI)+26*cos(t/13)-82*go;
    bird(s,bx,by,190,-1,0,.15*sin(t/18));
    if(t>=106)stamp(s.blade,bx-81,by-4,127,23,1,-.24+sin(t/11)*.28);
    for(let i=0;i<3;i++) {
      const k=ease(t,77+i*14,185+i*14);
      bird(s,mix(1267,-124,k),v+482+52*i-380*k+63*sin(i+7*k),118,-1,2*i,.25);
    }
  }

  function paw(u,v,k,a) {
    ctx.save();ctx.translate(u,v);ctx.scale(k,k);
    halo(0,0,72,"0,245,198",a*.66);
    for(const [px,py,r] of [[-22,-4,6],[-10,-17,7],[8,-18,7],[22,-6,6],
      [-8,11,9],[8,11,9],[0,6,12]]) {
      disc(px,py,r,"#fff6ac",a);
    }
    ctx.restore();
  }
  function cub(s,u,v,w,pose,d,a=1) {
    halo(u,v,w*.78,"0,219,198",.42*a);
    stamp(s.spirits[pose],u,v,w,undefined,a,0,d);
    for(let i=0;i<18;i++){
      const f=(tickCount/83+chance(i))%1;
      glint(u+d*w*(.22+.26*chance(i+12))+.11*w*sin(i+6*f),
        v+w*(.27-.89*f),3+i%6,"#acfff8",a*(1-f));
    }
  }
  function threshold(s) {
    if(s.camera<canopy-905)return;
    const welcome=s.scene==="welcome",t=welcome?s.age:0;
    const u=welcome?s.seal:sign(),v=canopy-182;
    const part=ease(t,192,254),d=u<540?1:-1;
    const placement=1-ease(t,230,280);
    for(let i=0;i<2;i++) {
      const side=i?1:-1;
      const end=(welcome?mix(540,u,ease(t,152,193)):540)+side*381*part;
      stamp(s.leaves,end+side*486,canopy+182+9*cos(tickCount/44+i),982,579,1,
        side*.16*part,-side);
      stamp(s.flower,end+side*42,canopy+29+9*sin(tickCount/25+i),211,178,1,-.4*side);
    }
    const k=1-ease(t,0,54);
    if(k) {
      const a=s.open*.61+.39;
      halo(u,v,166,"50,253,213",a*k*.57);
      for(let j=0;j<3;j++) {
        const f=(tickCount/101+j/3)%1;
        ring(u,v+17*f,68+62*f,"#b0fff1",3,(1-f)*a*k);
      }
      paw(u,v,1.24+.1*sin(tickCount/10),k);
      ring(u,v,71,"#4f2867",7,.58*k);
      if(s.charge) ring(u,v,71,"#fff193",7,k,s.charge/52);
      if(!welcome && !player.hidden)key(u,v-98,.92*k);
    }
    for(let i=0;i<54;i++) {
      const f=(chance(i+68)+tickCount/143)%1;
      const px=u+sin(i*4+f*4)*mix(319,43,f),py=canopy-62-359*f;
      glint(px,py,4+8*chance(i),"#feffab",sin(PI*f)*placement);
    }
    if(!welcome)return;
    // A familiar cub noses the pillow. It swats the pursuing scout back
    // above the canopy and parts the leaves for just one little zebra.
    const greet=ease(t,4,72),leap=ease(t,109,181),bow=ease(t,173,218);
    const px=u+d*(375-261*greet+107*sin(PI*leap)+107*bow);
    const py=v+63-52*greet-119*sin(PI*leap)+84*bow;
    const rush=ease(t,39,107),blown=ease(t,144,187);
    pilot(s,u+d*(421-59*rush+184*blown),v-401+260*rush-328*blown,151,-d,t>=143,-7*blown);
    cub(s,px,py,206+24*sin(leap*PI),t<57?3:t<109?1:t<181?2:1,t>96&&t<174?-d:d,
      ease(t,0,33)*placement);
    if(t>=144 && t<189) {
      const f=(t-144)/45;
      glint(u+d*312,v-128,78*(1-f),"#fffacc",1-f);
      for(let i=0;i<3;i++)ring(u+d*312,v-128,7+f*316+i*12,"#adffff",4,(1-f)*.65);
    }
    if(t>68 && t<110)glint(u+d*52,v-29,26,"#ffde7e",sin(PI*(t-68)/42));
    if(part>0)halo(u,v+270,475,"92,255,236",.81*part);
  }

  function drawFoal(s) {
    const u=x(),v=y(),t=s.age,o=s.open;
    if(s.scene==="opening" && t<47) {
      stamp(s.wet,u,v,126,undefined,1,player.roll);
      Crown.painted("wet",3,u,v,126,126*s.wet.height/s.wet.width,player.roll);
      for(let i=0;i<12;i++) {
        const f=(t/22+chance(i))%1;
        disc(u+sin(i*33)*58,v-26-f*139,3,"#8aedff",1-f);
      }
      return;
    }
    // The pillow flutters and the wind turns up its corners.
    for(let i=0;i<s.lights;i++) {
      const f=(tickCount/64+i*.173)%1;
      const a=sin(PI*f)*(1-ease(s.age,32,100)*Number(s.scene==="welcome"));
      glint(u+sin(i*17+f*4)*(27+47*f),v-25-121*f,4+4*chance(i),"#fff095",a*.84);
    }
    if(o) {
      for(let i=0;i<3;i++){
        const f=(tickCount/31+i/3)%1;
        const w=32+57*f;
        ctx.strokeStyle="#edffff";ctx.lineWidth=3.6-2*f;ctx.globalAlpha=.81*o*(1-f);
        ctx.beginPath();ctx.moveTo(u-w,v-25*f);
        ctx.quadraticCurveTo(u,v+50+43*f,u+w,v-25*f);ctx.stroke();
      }
    }
    const happy=s.lights>0 && !s.spin && s.scene!=="snag";
    const pose=o>.39 ? ((s.air>0 || tickCount%92<21)?3:2) : happy?1:0;
    const w=mix(82,126,o)+2.5*sin(tickCount/6);
    const h=mix(79,54,o)+2*sin(tickCount/5);
    ctx.globalAlpha=1;
    stamp(s.foal[pose],u,v,w,h,1,player.roll,player.facing);
    Crown.painted("airborne",pose,u,v,w,h,player.roll,player.facing);
    if(s.scene==="snag" && s.loss==="caught")
      stamp(s.net,u,v,143,143,ease(t,0,13),player.roll);
    if(s.scene==="opening" && t>83)
      key(u,v-78,ease(t,83,108)*(1-ease(t,149,181)));
    if(s.scene==="fall" && !s.learned && y()<1170)
      key(u,v-80,(1-ease(y(),1040,1170))*(.77+.21*sin(tickCount/11)));
  }
  function draw() {
    const s=shared.drop;
    ctx.save();ctx.lineJoin=ctx.lineCap="round";
    ctx.translate(VIEW_W/2,337);ctx.scale(s.zoom,s.zoom);ctx.translate(-VIEW_W/2,-337);
    // Keep the flight corridor centred. The extra width is forest on
    // both sides, outside the nets, so larger screens offer no bypass.
    ctx.save();
    ctx.translate(0,337);ctx.scale(VIEW_W/BASE_W,VIEW_W/BASE_W);ctx.translate(0,-337);
    backdrop(s);
    ctx.restore();
    ctx.translate((VIEW_W-BASE_W)/2,0);
    wingTraffic(s);
    ctx.translate(0,-s.camera);
    obstacles(s);
    for(const p of s.patrols)hunter(s,p);
    for(const f of s.flocks)covey(s,f);
    if(s.scene==="chase")theft(s);
    threshold(s);
    drawEffects({x:0,y:0});
    Starbound.companion(s,x(),y()+45);
    drawFoal(s);
    ctx.restore();
    if(s.scene==="opening"||s.scene==="retry")wash("#e3f8ff",1-ease(s.age,0,19));
    if(s.scene==="welcome")wash("#b4fff5",ease(s.age,291,329));
  }

  return {load,map,begin,scripted,tick,draw};
})();
