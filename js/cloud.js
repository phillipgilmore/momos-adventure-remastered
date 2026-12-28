// Friends in High Places. Follow the swallow, then return the favour.
// World positions are centres. Art, flock guidance and contact all sample
// the same moving clouds. A missed turn costs wind, never the whole flight.
const Cloud = (() => {
  const { PI, sin, cos, hypot, abs } = Math;
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = (n,a,b) => {const u=clamp((n-a)/(b-a),0,1);return u*u*(3-2*u);};
  const x = () => player.x+player.w/2;
  const y = () => player.y+player.h/2;
  const put = (u,v) => {player.x=u-player.w/2;player.y=v-player.h/2;};
  const sound = name => playEffect("art/cloud/"+name+".mp3");
  const map = () => ({width:16500,height:675});
  const launch=282, gust=8560, eye=9500, clear=10430, farewell=14110;
  const load = () => Promise.all(["weather","swallows","friends","islands","soaked"]
    .map(name=>loadImage("art/cloud/"+name+".webp")).concat(loadImage("art/"+momoSheetPath("shades"))));

  // The six 'what do you see?' clouds and a call and response over the last ridge.
  const friends = [[1510,204,1,252],[2530,428,0,332],[3590,195,2,291],
    [4620,404,5,252],[5650,186,3,310],[6610,389,4,292]];
  const chimes = [[10550,306],[10796,228],[11042,181],[11288,195],
    [11534,275],[11780,375],[12026,411],
    [12336,426],[12592,353],[12848,232],[13104,159],[13360,200],[13616,316],[13872,393]];
  // Centre, width, height, and the direction of the sheltered side.
  const heads = [[7470,89,644,408,1],[8160,576,629,405,-1],[8970,65,660,402,1]];
  const course = [[0,337],[820,327],...friends,[7450,452],[8150,210],[8690,394],
    [9050,435],[9500,362],[10200,312],...chimes,[farewell,351]];
  function route(u) {
    for(let i=1;i<course.length;i++) {
      const [left,lo]=course[i-1], [right,hi]=course[i];
      if(u<=right) return mix(lo,hi,ease(u,left,right));
    }
    return 351;
  }
  function friend(i) {
    const [u,v,id,w]=friends[i];
    return {u,v:v+17*sin(tickCount/61+i*2),id,w};
  }
  function storm(i) {
    const [u,v,w,h,side]=heads[i];
    return {u,v:v+29*sin(tickCount/60+i),w,h,side};
  }
  function chick(s) {
    const a=(tickCount-s.struck)/52;
    return {u:eye+52*sin(a),v:347+120*sin(a*1.35)};
  }
  function begin([weather,swallows,animals,islands,soaked,shades]) {
    shared.sky={weather,shades,...art(swallows,animals,islands,soaked),
      scene:"lesson", t:0, camera:0, zoom:1,
      trail:[], mist:[], found:[], sung:[], discharged:[], bumps:0, rest:0, rebound:0,
      joined:false, strikes:0, struck:null, free:false, start:null,
      lead:{u:842,v:173}};
  }
  const scripted = () => shared.sky?.scene!=="fly";
  function scene(s,name) {
    s.scene=name;
    s.t=0;
    s.start={u:x(),v:y(),camera:s.camera,lead:{...s.lead}};
    player.hidden=false;
    player.speed=player.downwardForce=player.roll=0;
    player.facing=1;
  }
  function pose(u,v,action,roll=0,col) {
    put(u,v);
    player.action=action;
    player.col=col ?? Math.floor(tickCount/(action==="run"?5:4))%(action==="run"?6:4);
    player.roll=roll;
    player.squash=0;
  }
  function puff(s,u,v,n,size=1) {
    for(let j=0;j<n;j++) {
      const a=j*2.4, r=(1+2.6*chance(j+tickCount))*size;
      s.mist.push({u,v,age:0,du:r*cos(a),dv:r*sin(a)-.4,r:(15+chance(j+71)*34)*size});
    }
  }
  function stars(u,v,n) {
    for(let j=0;j<n;j++) {
      const a=j*2.4,r=1.8+3.7*chance(j);
      addEffect("sparkle",u,v,r*cos(a),r*sin(a)-.45,4+7*chance(j+41),TRAIL[j%6]);
    }
  }

  // Momo sails out of the last Sun rift, pancaking on a puff. Her little
  // teacher demonstrates one deep swoop. The second time they do it together.
  function lesson(s) {
    const t=s.t,b=s.lead;
    s.zoom=1+.44*ease(t,34,83)*(1-ease(t,198,launch));
    s.camera=116*ease(t,36,98)+189*ease(t,185,launch);
    if(t===5) sound("swoosh");
    if(t<69) {
      const f=ease(t,10,70);
      pose(153+253*f,207-121*sin(PI*f)+236*f*f,"down",-.27+.38*f);
    } else if(t<96) {
      if(t===69) {puff(s,408,468,18);sound("poof");}
      pose(408,435+10*sin((t-69)/27*PI),"hide",0,t<74?2:t<80?4:0);
      player.hidden=true;
    } else if(t<176) {
      player.hidden=false;
      const hop=clamp((t-108)/45,0,1);
      pose(408+32*hop,435-82*4*hop*(1-hop),t<108||t>151?"stand":hop<.5?"up":"down",
        -.035*sin(hop*PI),t<108||t>151 ? (t<103||t>153&&t<160?3:0) : Math.floor(t/2)%4);
      if(t===108) {stars(410,388,22);sound("twinkle");}
      if(t===154) puff(s,441,465,9,.64);
    } else {
      const f=ease(t,176,launch);
      pose(440+235*f,435-168*sin(f*PI)-108*f,f<.62?"up":"run",-.084*cos(PI*f));
      if(t===183) {sound("join");puff(s,432,461,15);}
    }
    const dip=ease(t,79,129)-ease(t,144,204);
    b.u=842-299*ease(t,48,120)+305*ease(t,142,launch);
    b.v=173+14*sin(t/9)+179*dip+135*ease(t,210,launch);
    if(t===launch) {
      scene(s,"fly");player.wind=.22;
    }
  }

  // A squadron stays within reach. Matching its height builds speed and
  // a continuous rainbow. Off course, it banks back to invite another try.
  function fly(s) {
    const m=player;
    if(s.rest) s.rest--;
    m.hidden=keys.down && !s.rebound;
    const speed=level.player.speed+2.5*m.wind;
    if(s.rebound) {
      s.rebound--;
      m.speed*=.94; m.downwardForce*=.95;
    } else {
      const direction=Number(keys.right)-Number(keys.left);
      m.speed=toward(m.speed,direction<0?-3.4:direction*speed,.42);
      if(m.speed) m.facing=Math.sign(m.speed);
      const lift=m.hidden?5.9:keys.up?-4.18:2.96;
      m.downwardForce=toward(m.downwardForce,lift,.49);
    }
    const lo=s.free?clear-260:s.struck?gust+120:125;
    put(clamp(x()+m.speed,lo,farewell),clamp(y()+m.downwardForce,60,568));
    if(y()>=568 && !s.rebound) {
      // A deep, springy bank along the bottom catches missed beats.
      puff(s,x(),y()+23,11);
      m.downwardForce=m.hidden?-9:-7.2;
      m.squash=1;
      s.rebound=15;
      if(!s.rest) sound("poof");
    }
    if(y()<=60) m.downwardForce=Math.max(0,m.downwardForce);
    const b=s.lead;
    if(s.struck && !s.free) {
      Object.assign(b,chick(s));
    } else {
      b.u=x()+166+9*cos(tickCount/26);
      b.v=mix(b.v,route(b.u)+13*sin(tickCount/32),.09);
    }
    const aligned=abs(y()-route(x()))<110 && m.speed>0;
    m.wind=clamp(m.wind+(aligned?1/116:-1/285),0,1);
    if(m.wind>=1 && !s.joined) {
      s.joined=true;
      stars(x()-38,y(),21);sound("join");
    }
    for(let i=0;i<friends.length;i++) {
      const f=friend(i);
      if(!s.found[i] && hypot(x()-f.u,y()-f.v)<106) {
        const n=s.found.filter(Boolean).length;
        s.found[i]=tickCount;
        puff(s,f.u,f.v,22,1.32);stars(f.u,f.v,26);
        sound("bell"+n);
        m.wind=Math.min(1,m.wind+.29);
      }
    }
    for(let i=0;i<chimes.length;i++) {
      const [u,v]=chimes[i];
      if(!s.sung[i] && hypot(x()-u,y()-v)<75) {
        s.sung[i]=tickCount;
        stars(u,v,12);
        m.wind=1;
        sound("bell"+(i<7?i:13-i));
      }
    }
    for(let i=0;i<heads.length && !s.rest;i++) {
      const h=storm(i);
      if(s.discharged[i]) continue;
      if(hypot((x()-h.u)/(h.w*.46),(y()-h.v)/(h.h*.47))<1) {
        s.bumps++;
        s.rest=76; s.rebound=20; s.discharged[i]=tickCount;
        m.speed=-5.6;m.downwardForce=h.side*8.8;m.wind*=.56;
        puff(s,x(),y(),19);stars(x(),y(),19);sound("thump");
      }
    }
    if(s.struck && !s.free) {
      const d=hypot(x()-b.u,y()-b.v);
      // After a miss, let the little bird reach out to meet her halfway.
      const reach=(m.hidden?128:91)+Math.min(3,s.strikes)*17;
      if(d<reach) {
        scene(s,"catch");sound("join");
        return;
      }
      if(x()>=eye+169 && !s.rebound) {
        // The curling wind at the far bank gives her another pass at the bird.
        m.speed=-11;m.downwardForce=clamp((b.v-y())*.032,-9,9);s.rebound=28;
        s.strikes++;
        sound("swoosh");
      } else if((tickCount-s.struck)%219===73) sound("call");
    }
    animateMomo();
    m.roll=s.rest>55?.19*sin(s.rest/2):m.hidden?0:clamp(m.downwardForce*.018,-.12,.09)*m.facing;
    s.camera=Math.max(0,x()-370);
    if(!s.struck && x()>=gust) {
      scene(s,"gust");s.struck=tickCount;
      sound("gale");
    } else if(x()>=farewell && s.free) scene(s,"goodbye");
  }

  // The gust carries the guide across the screen. Give the player a clear
  // look at where the little red scarf landed before returning control.
  function swept(s) {
    const t=s.t,a=s.start,b=s.lead;
    const u=ease(t,0,105),f=ease(t,9,87);
    pose(mix(a.u,gust+221,u),mix(a.v,438,u)-67*sin(PI*u),"down",-.074*sin(t/8));
    const p=chick(s);
    b.u=mix(a.lead.u,p.u,f);
    b.v=mix(a.lead.v,p.v,f)-213*sin(f*PI);
    s.camera=mix(a.camera,x()-370,u)+103*sin(u*PI);
    if(t===18) stars(b.u,b.v,24);
    if(t===73) sound("call");
    if(t>=108) {s.rebound=0;scene(s,"fly");}
  }
  function rescue(s) {
    const t=s.t,a=s.start,b=s.lead;
    const rush=ease(t,52,172),snuggle=ease(t,0,35);
    pose(mix(a.u,clear,rush),mix(a.v,336,snuggle)-85*sin(rush*2*PI),
      t<66?"stand":"up",-.086*sin(PI*rush*2),t<66?(t>27?3:0):undefined);
    b.u=mix(a.lead.u,x()-18,snuggle)+184*ease(t,116,172);
    b.v=mix(a.lead.v,y()-72,snuggle)+32*ease(t,123,172)+7*sin(t/9);
    s.camera=mix(a.camera,x()-370,snuggle);
    s.zoom=1+.46*snuggle*(1-ease(t,56,105));
    if(t===28) stars(b.u,b.v,21);
    if(t===68) {sound("break");puff(s,x()+66,y(),36,2.7);}
    if(t===99) stars(x(),y(),50);
    player.wind=1;
    if(t===172) {
      s.free=true; s.rest=s.rebound=0;
      scene(s,"fly");
    }
  }

  const end={heart:136,rain:242,look:302,blink:344,drop:396,win:465};
  function goodbye(s) {
    const t=s.t,a=s.start,b=s.lead;
    const center=ease(t,0,64),coast=ease(t,164,end.rain+6),drop=clamp((t-end.drop)/49,0,1);
    const u=mix(a.u,farewell+224,center)+588*coast;
    const v=mix(a.v,331,center)+12*sin(t/15)-33*sin(coast*PI);
    pose(u,v+560*drop*drop,t<46?"run":"up",.08*drop,t<46?undefined:2);
    s.camera=mix(a.camera,u-VIEW_W/2,center);
    s.zoom=1+.18*center+.87*ease(t,218,318)-1.05*ease(t,397,453);
    b.u=mix(a.lead.u,u+98,center)-640*ease(t,166,232);
    b.v=mix(a.lead.v,v-49,center)+13*sin(t/9)-332*ease(t,172,239);
    player.wind=1-ease(t,0,68);
    if(t===2) sound("chorus");
    if(t===end.heart) stars(u,v,37);
    if(t===end.rain) sound("rain");
    if(t===end.drop) sound("fall");
    if(t===end.win) finish("win");
  }

  function tick() {
    const s=shared.sky;
    tickEffects();
    s.mist=s.mist.filter(p=>{
      p.u+=p.du;p.v+=p.dv;p.du*=.973;p.dv*=.973;
      return ++p.age<57;
    });
    s.t++;
    switch(s.scene) {
      case "lesson": lesson(s); break;
      case "fly": fly(s); break;
      case "gust": swept(s); break;
      case "catch": rescue(s); break;
      case "goodbye": goodbye(s); break;
    }
    s.trail.push({u:x()-player.facing*41,v:y()+5,wind:player.wind});
    if(s.trail.length>67) s.trail.shift();
  }

  // Art is sampled once at display resolution. The two wing beats are
  // aligned about the eyes so the swallow's head stays steady in flight.
  function atlas(sheet,frames,scale) {
    return frames.map(([u,v,w,h])=>{
      const canvas=document.createElement("canvas");
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      const g=canvas.getContext("2d");
      g.imageSmoothingQuality="high";
      g.drawImage(sheet,u,v,w,h,0,0,canvas.width,canvas.height);
      return canvas;
    });
  }
  function art(swallows,animals,islands,soaked) {
    return {
      birds:atlas(swallows,[[10,3,495,490],[516,91,508,433],
        [9,502,497,479],[515,596,501,416],[9,998,495,487],[514,1076,510,446]],.26),
      shapes:atlas(animals,[[1,65,511,384],[524,12,487,466],[1019,14,499,475],
        [0,588,510,366],[514,554,501,408],[1019,534,517,454]],.82),
      land:atlas(islands,[[0,0,532,560],[537,0,527,566],[1071,2,455,538],
        [0,585,521,398],[522,563,508,432],[1030,568,506,420]],1),
      wet:atlas(soaked,[[65,82,504,475],[644,81,526,482],[62,679,490,511],[635,685,579,475]],.62)
    };
  }
  function stamp(img,u,v,w,h,alpha=1,angle=0) {
    if(alpha<=0 || !w || !h) return;
    ctx.save();
    ctx.translate(u,v);ctx.rotate(angle);ctx.scale(Math.sign(w),Math.sign(h));
    ctx.globalAlpha=alpha;
    ctx.drawImage(img,-abs(w)/2,-abs(h)/2,abs(w),abs(h));
    ctx.restore();
  }
  function stroke(points,color,size,alpha) {
    ctx.lineWidth=size;ctx.strokeStyle=color;ctx.globalAlpha=clamp(alpha,0,1);
    ctx.beginPath();
    for (const [u,v] of points) ctx.lineTo(u,v);
    ctx.stroke();
  }
  function circle(u,v,r,color,size,alpha) {
    ctx.lineWidth=size;ctx.strokeStyle=color;ctx.globalAlpha=clamp(alpha,0,1);
    ctx.beginPath();ctx.arc(u,v,r,0,2*PI);ctx.stroke();
  }
  function wash(color,a) {
    ctx.globalAlpha=clamp(a,0,1);ctx.fillStyle=color;ctx.fillRect(0,0,VIEW_W,675);
  }
  function night(s) {
    return ease(s.camera,5930,6960)*(1-ease(s.camera,9160,10020));
  }

  function sky(s) {
    const t=tickCount,u=s.camera;
    const bright=ease(u,1610,2910),stormy=ease(u,5930,6960),pink=ease(u,9160,10020);
    function layer(img,row,offset,a) {
      if(!a) return;
      ctx.globalAlpha=a;
      ctx.drawImage(img,0,512*row+4,1536,504,-(2098-VIEW_W)*offset,-6,2098,687);
    }
    if(bright<1) layer(artImage,0,clamp(u/3230,0,1),1);
    if(stormy<1) layer(artImage,1,clamp((u-1470)/5640,0,1),bright);
    if(pink<1) layer(s.weather,0,clamp((u-5710)/4390,0,1),stormy);
    layer(s.weather,1,clamp((u-9110)/3745,0,1),pink);

    // The breeze carries streaks of iridescence high over the distant islands.
    const daylight=1-night(s);
    if(daylight>0) {
      const col=["#fff3bb","#fff6da","#fdd9ff","#80ecff"];
      for(let j=0;j<4;j++) {
        const points=[];
        for(let i=-18;i<VIEW_W+20;i+=15) {
          const a=i+u*.41+t*.34;
          points.push([i,100+61*sin(a/228)+28*sin(t/63+a/145)+j*(9+5*cos(i/77+t/57))]);
        }
        stroke(points,col[j],j===2?3:8,daylight*.128);
      }
      if(bright<1) halo(352-u*.315,483,288,"255,169,32",(1-bright)*(.3+.1*sin(t/29)));
    }
    // Petals drift away from the nearer blossoms. Small isolated sprays
    // of falling water carry on below the painted waterfalls.
    for(const [start,v,w,id] of [[1320,446,192,0],[2020,253,132,1],[2650,443,264,2],
      [3430,187,252,0],[3990,355,179,1],[4540,252,165,2]]) {
      const px=start-u*.68;
      if(px<-235||px>1310) continue;
      const py=v+13*sin(t/78+start);
      stamp(s.land[id],px,py,w,w,smoothLand(w)*(1-stormy));
      if(id===1) {
        for(let j=0;j<37;j++) {
          const r=(t/85+chance(j))%1;
          const k=px+w*(.09+.17*(chance(j+75)-.5))+6*r*sin(t/26+j);
          const h=py+(.18+r*.76)*w;
          stroke([[k,h],[k-1,h+11]],"#cbffff",1.6,.53*(1-r)*(1-stormy));
        }
      } else if(id===0) {
        for(let j=0;j<32;j++) {
          const f=(t/225+chance(j))%1;
          const h=py-w*.22+f*193+24*sin(j+t/49);
          ctx.fillStyle=j%2?"#ffc6cc":"#ff92b0";ctx.globalAlpha=sin(PI*f)*(1-stormy);
          ctx.beginPath();ctx.ellipse(px-74-342*f+67*sin(j),h,3.9,2,t/21+j,0,2*PI);ctx.fill();
        }
      }
    }
    for(let i=0;i<97;i++) {
      const r=chance(i),phase=t/43+i*9;
      const px=((r*1280-u*(.12+.75*chance(301+i))-t*.39)%1280+1280)%1280-95;
      const py=chance(219+i)*663+14*sin(phase);
      const a=(.52+.43*sin(phase))*(1-.8*night(s));
      if(i%4===0)glint(px,py,3+4*chance(i+46),"#fffdd6",a);
      else disc(px,py,r*1.6+.24,"#fef5e0",a*.78);
    }
    // A close, springy layer of cloud follows the lower play boundary.
    for(let i=0;i<6;i++) {
      const px=((i*311-u*.89-t*.27)%1866+1866)%1866-384;
      const py=731+13*sin(t/62+i*3);
      const w=510+67*sin(i*7);
      if(stormy<1||pink>0)stamp(s.land[3],px,py,w,334,daylight);
      if(night(s))stamp(s.land[5],px,py+51,w,372,.64*night(s));
    }
  }
  const smoothLand = w=>.37+.46*ease(w,110,289);

  // A feather is a little musical pickup. Its bright spine also ties
  // together the tips of the guide's wings and the seam in the Sun.
  function feather(u,v,r,angle,a) {
    ctx.save();ctx.translate(u,v);ctx.rotate(angle);ctx.scale(r,r);
    halo(0,0,58,"255,181,40",.43*a);
    ctx.globalAlpha=a;
    const g=ctx.createLinearGradient(0,-23,0,22);
    g.addColorStop(0,"#fffde5");g.addColorStop(.52,"#ffdb4c");g.addColorStop(1,"#ff842a");
    ctx.fillStyle=g;ctx.strokeStyle="#b54b55";ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-12,17);
    ctx.bezierCurveTo(-24,1,-6,-17,18,-23);
    ctx.quadraticCurveTo(19,-13,13,-4);
    ctx.lineTo(5,-2);ctx.lineTo(11,0);
    ctx.quadraticCurveTo(6,15,-12,17);ctx.fill();ctx.stroke();
    ctx.strokeStyle="#fffddb";ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-17,23);ctx.quadraticCurveTo(-4,3,12,-14);ctx.stroke();
    glint(12,-18,12,"#fff",a);
    ctx.restore();
  }
  function portal(s) {
    const t=tickCount;
    if(s.camera>820) return;
    const r=1-ease(t,32,100);
    if(r>0) {
      ctx.save();ctx.translate(154,205);ctx.scale(.77*r,r);
      halo(0,0,265,"255,207,72",.82);
      const g=ctx.createRadialGradient(0,0,5,0,0,132);
      g.addColorStop(0,"#aa4221");g.addColorStop(.58,"#ff8334");g.addColorStop(1,"#fff8a4");
      disc(0,0,130,g,1);
      for(let i=0;i<4;i++) {
        const p=[];
        for(let j=0;j<=120;j++) {
          const a=j*PI/60-i*2;
          const d=135+8*i+5*cos(a*17-t*.14)+3*sin(a*23+t*.19);
          p.push([d*cos(a),d*sin(a)]);
        }
        stroke(p,i%2?"#fffecf":"#ffa63c",5-i,.91);
      }
      for(let i=0;i<56;i++) {
        const a=i*1.45+t*.02,d=143+chance(i)*61;
        glint(d*cos(a),d*sin(a),2+chance(5+i)*10,"#fffdc4",.9);
      }
      ctx.restore();
    }
    const dip=t<69?0:sin(PI*clamp((t-69)/36,0,1));
    stamp(s.land[3],424,581+33*dip,543,273-46*dip);
    if(t>95 && t<172) {
      const f=ease(t,95,172);
      for(let i=0;i<7;i++){
        const a=i*2.41;
        feather(409+sin(a)*142*(1-f),397+cos(a)*116*(1-f),.49,a+f*2,sin(PI*f));
      }
    }
  }
  function playmates(s) {
    for(let i=0;i<friends.length;i++) {
      const {u,v,w,id}=friend(i);
      if(abs(u-s.camera-VIEW_W/2)>VIEW_W/2+280)continue;
      const age=tickCount-s.found[i], gone=s.found[i]?ease(age,0,50):0;
      const shine=1-ease(abs(x()-u),86,560);
      const rise=v-74*gone, size=w*(1-.57*gone);
      // Rim lights run around each silhouette toward the nose.
      halo(u,v,size*.7,"255,171,54",.21+.19*shine);
      stamp(s.shapes[id],u,rise,size,size*s.shapes[id].height/s.shapes[id].width,
        1-.54*gone,.065*sin(tickCount/43+i)+gone*.16);
      for(let j=0;j<13;j++) {
        const a=j*2.4-tickCount*.014, e=w*(.44+.14*chance(j));
        glint(u+e*cos(a),v+e*.79*sin(a),5+8*chance(j+3),"#fffde7",
          (.55+.45*sin(j+tickCount/12))*(1-gone));
      }
      if(gone && age<61) {
        circle(u,v,3.9*age,"#fff8bb",4*(1-gone)+1,1-gone);
        heart(u+61,v-69-1.9*age,1.2,1-ease(age,30,61));
      }
    }
    for(let i=0;i<chimes.length;i++) {
      const [u,v]=chimes[i];
      if(abs(u-s.camera-VIEW_W/2)>VIEW_W/2+84) continue;
      if(!s.sung[i]) {
        const a=tickCount/24+i;
        if(i>=7) {
          circle(u,v,43+5*sin(a),TRAIL[i%6],3,.64);
          for(let j=0;j<3;j++)Trails.star(u+48*cos(a+j*2.094),v+48*sin(a+j*2.094),6,"#fffbd7",.9);
        }
        feather(u,v+8*sin(a),1.06+.11*cos(a),.28*sin(a),1);
      } else {
        const f=ease(tickCount-s.sung[i],0,42);
        if(f<1)circle(u,v,94*f,TRAIL[i%6],4,1-f);
      }
    }
  }
  function ribbon(s) {
    const trail=s.trail, n=trail.length;
    if(!trail.some(p=>p.wind>.04))return;
    // Trace her own flight, including the arches she dives through. Gradual
    // width and opacity keep the ribbon tapered when the player turns around.
    for(let start=0;start<n-1;start+=11) {
      const f=clamp((start+7)/67,0,1);
      const wind=trail[start].wind;
      if(wind<.03) continue;
      for(let band=0;band<6;band++) {
        const p=[];
        for(let k=start;k<=Math.min(n-1,start+11);k++) {
          const b=trail[k],age=n-k;
          p.push([b.u-age*1.5,b.v+(band-2.5)*5.4*k/n*b.wind+5*sin(k/8+tickCount/11)]);
        }
        stroke(p,TRAIL[band],f*wind*5.6+.5,f*wind*.91);
      }
    }
  }
  function heart(u,v,scale,alpha) {
    ctx.save();ctx.translate(u,v);ctx.scale(scale,scale);
    ctx.globalAlpha=alpha;ctx.fillStyle="#ff5887";ctx.strokeStyle="#fff7dc";ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,13);
    ctx.bezierCurveTo(-31,-6,-10,-23,0,-9);
    ctx.bezierCurveTo(10,-23,31,-6,0,13);
    ctx.fill();ctx.stroke();
    disc(-6,-7,2.5,"#fff",alpha);
    ctx.restore();
  }
  function bird(s,id,u,v,w,phase,facing=1,angle=0,alpha=1) {
    const flap=sin(phase);
    const down=flap<0;
    const sprite=s.birds[id*2+(down?1:0)];
    // Each drawing has a different amount of space above the beak.
    const height=w*(down?.86:.96)*(.86+.14*abs(flap));
    stamp(sprite,u,v+(down?.18:-.065)*height,w*facing,height,alpha,angle+.055*cos(phase));
  }

  function heartPoint(u,v,a) {
    return [u+254*sin(a)**3,v-(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))*12];
  }
  function flock(s) {
    const t=s.t,b=s.lead,bye=s.scene==="goodbye",help=s.scene==="catch";
    const coming=s.scene==="lesson"?ease(t,178,277):1;
    const salute=bye?ease(t,0,55):0;
    const leave=bye?ease(t,146,225):0;
    const center=farewell+224;
    if(bye && t<226) {
      for(let side of [-1,1]) {
        const route=[];
        const progress=ease(t,18,end.heart);
        for(let k=0;k<=60;k++) route.push(heartPoint(center,326,side*k/60*PI*progress));
        stroke(route,"#ff7ab3",14,.55*salute*(1-leave));
        stroke(route,"#fff1b6",5,.97*salute*(1-leave));
        for(let j=0;j<route.length;j+=3) glint(...route[j],4+6*sin(j+t/15)**2,"#fff",salute*(1-leave));
      }
      // The silhouettes she found return in the distance for the goodbye.
      for(let i=0;i<friends.length;i++) {
        if(!s.found[i])continue;
        const u=center+(i<3?-1:1)*(i%3===1?399:333);
        const v=143+i%3*178+10*sin(t/14+i);
        const pic=s.shapes[friends[i][2]];
        stamp(pic,u,v,128,128*pic.height/pic.width,salute*(1-leave)*.86);
      }
    }
    for(let i=0;i<6 && coming>0;i++) {
      const j=Math.floor(i/2),side=i%2?-1:1;
      const home=x()-118-62*j;
      const lane=route(home);
      const dy=side*(37+37*j)+8*cos(tickCount/18+i);
      const [hu,hv]=heartPoint(center,326,side*PI*(.12+j*.32));
      const f=bye?ease(t,12+j*9,78+j*15):0;
      const u=mix(home,hu,f)-480*(1-coming)+leave*842;
      const v=mix(mix(y(),lane,.85)+dy,hv,f)+side*leave*(287+j*49);
      const scale=bye?1+.16*salute:1;
      bird(s,1+i%2,u,clamp(v,35,638),56*scale,tickCount/5+i*1.78,
        f>.5&&side>0?-1:1,-.18*leave,(1-leave)*coming);
    }
    const reverse=s.scene==="lesson" && t<151 || s.struck&&!s.free && !help || bye&&t>25 || help&&t<39;
    const distressed=s.struck&&!s.free && !help;
    const scale=distressed?84:help?65:76;
    const a=bye?1-ease(t,178,217):1;
    halo(b.u,b.v,distressed?97:62,"255,196,58",a*(distressed?.48:.27));
    bird(s,0,b.u,b.v,scale,tickCount/(distressed?2.4:5),reverse?-1:1,
      distressed?.31*cos(tickCount/8):-.04,a);
    if(distressed && s.scene==="fly"){
      const f=tickCount%73/73;
      circle(b.u,b.v,49+f*39,"#ffed94",3,.82*(1-f));
    }
    if(help&&t>27&&t<102)heart(b.u+13,b.v-54-(t-27)*.56,1.1,1-ease(t,76,102));
    if(bye&&t>end.heart&&t<193)heart(b.u,b.v-64,1.48,1-ease(t,163,193));
  }

  function rain(u,v,w,h,a,heavy=false) {
    const n=heavy?112:80;
    for(let i=0;i<n;i++) {
      const f=(tickCount*(.018+chance(i)*.021)+chance(i+271))%1;
      const px=u+w*(chance(i+51)-.5)-(heavy?3:65)*f;
      const py=v+f*h;
      const r=chance(i)*2;
      stroke([[px,py],[px-(heavy?1:4),py+8+5*r]],heavy?"#a9eaff":"#9db6ff",heavy?1.2+r:1,
        a*(heavy?.94:.62)*sin(f*PI));
      if(heavy&&i%3===0)disc(px,py+8,1.9,"#f9ffff",a*sin(f*PI));
    }
  }
  function electric(s,h,i,a) {
    const {u,v,w,h:height,side}=h;
    if(abs(u-s.camera-VIEW_W/2)>VIEW_W/2+w*.65) return;
    const t=tickCount+i*42;
    const flash=1-ease(abs(t%99-16),2,14);
    if(!a)return;
    if(side===1)rain(u,v+height*.17,w*.76,432,a);
    stamp(s.land[i%2?5:4],u,v,w,height,a);
    const start=u+sin(Math.floor(t/99)*17+i)*w*.23;
    const p=[];
    for(let j=0;j<9;j++) {
      p.push([start+47*chance(j+Math.floor(t/10)+i)-21,v+side*height*(j/12-.27)]);
    }
    halo(start,v+side*38,height*.57,"88,176,255",a*(.11+.52*flash));
    stroke(p,"#7777ff",12,(flash+.16)*a);
    stroke(p,"#c9fdff",4,(flash+.22)*a);
    if(flash)stroke(p,"#fff",2,a*flash);
    for(let j=0;j<8;j++) {
      const q=t/16+j*.8;
      const px=u+w*.39*cos(q),py=v+side*height*.37*sin(q);
      glint(px,py,6+6*cos(2*q),"#f6faff",(.52+.38*cos(q))*a);
    }
  }
  function tempest(s) {
    if(s.camera<5960||s.free) return;
    for(let i=0;i<heads.length;i++) {
      const h=storm(i);
      // A storm head only bumps her once. Lift the spent cloud out of the lane.
      const spent=s.discharged[i]?ease(tickCount-s.discharged[i],0,58):0;
      h.v-=spent*h.side*180;
      electric(s,h,i,1-spent);
    }
    const a=s.scene==="catch"?1-ease(s.t,68,116):1;
    if(s.camera<8220)return;
    // The dark wall breaks apart when the rescued swallow sings.
    for(let i=0;i<3;i++) {
      electric(s,{u:10028+25*cos(i+tickCount/36)+(1-a)*116,
        v:27+311*i+16*sin(tickCount/42+i)+(i-1)*201*(1-a),
        w:692,h:493,side:i===2?-1:1},i+5,a);
    }
    if(!s.struck)return;
    const b=chick(s);
    for(let j=0;j<9;j++) {
      const p=[];
      for(let i=0;i<=23;i++) {
        const q=tickCount/19+j*1.29-i*.051,r=78+j*21+i*1.6;
        p.push([b.u+r*cos(q),b.v+.72*r*sin(q)]);
      }
      stroke(p,"#92baff",5+.42*(j%5),a*(.10+.08*cos(j)));
      stroke(p,"#d8eeff",1.6+.42*(j%5),a*(.37+.16*cos(j)));
      if(j%2===0)glint(...p[0],9,"#fff",a*.8);
      else if(a)feather(...p[0],.38,tickCount/19+j*1.29,a*.84);
    }
    if(s.scene==="gust") {
      const f=ease(s.t,9,78);
      for(let i=0;i<12;i++){
        const u=s.lead.u-i*27;
        const v=s.lead.v+42*sin(i*.43+tickCount/11);
        stroke([[u,v],[u-57,v+3]],"#fffede",2,sin(PI*f)*.62);
      }
    }
    if(s.scene==="catch") {
      const wave=ease(s.t,61,121);
      if(wave>0 && wave<1) {
        for(let i=0;i<6;i++)circle(s.start.u,335,836*wave+9*i,TRAIL[i],11,1-wave);
        halo(x(),y(),320,"255,206,77",sin(PI*wave)*.64);
      }
    }
  }

  // One last cloud gets the last word.
  function shower(s) {
    if(s.scene!=="goodbye"||s.t<148)return;
    const t=s.t,u=farewell+812;
    const growth=ease(t,212,end.rain);
    stamp(s.land[3],u,140-16*growth,362+39*growth,189+27*growth,1-ease(t,282,341));
    stamp(s.land[5],u,134,369+39*growth,187+27*growth,.91*growth*(1-ease(t,275,336)));
    if(t>end.rain) {
      const a=ease(t,end.rain,end.rain+10)*(1-ease(t,280,310));
      if(a)rain(u,153,246,332,a,true);
    }
  }
  function momo(s) {
    const t=s.t;
    if(s.scene==="goodbye" && t>=end.rain+10) {
      const pose=t<end.look?0:t<end.blink?1:t<end.drop?2:3;
      const width=[121,124,115,139][pose];
      const pic=s.wet[pose];
      const h=width*pic.height/pic.width;
      const angle=pose===3?.052*sin(t/2):0;
      stamp(pic,x(),y(),width,h,1,angle);
      Crown.painted("wet",pose,x(),y(),width,h,angle);
      for(let i=0;i<9;i++) {
        const f=(t/32+chance(i+77))%1;
        const u=x()+(chance(i+321)-.5)*93;
        const v=y()+h*.32+f*f*130;
        disc(u,v,2.5,"#87deff",1-f);
        disc(u,v-1,1,"#fff",1-f);
      }
      if(t>end.drop)feather(x()-6,301+(t-end.drop)*1.21,.68,sin(t/9),.97);
      return;
    }
    ctx.save();
    ctx.imageSmoothingQuality="high";
    drawMomo({x:0,y:0},s.scene==="lesson"&&t<108 ? s.shades : momoSheet);
    ctx.restore();
  }
  function draw() {
    const s=shared.sky;
    ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
    ctx.imageSmoothingQuality="low";
    ctx.translate(540,337);ctx.scale(s.zoom,s.zoom);ctx.translate(-540,-337);
    sky(s);
    ctx.translate(-s.camera,0);
    portal(s);playmates(s);tempest(s);
    for(const p of s.mist) {
      const f=p.age/57;
      puffball(p.u,p.v,p.r*(.54+f),.77*(1-f));
    }
    ribbon(s);
    drawEffects({x:0,y:0});
    flock(s);momo(s);shower(s);
    ctx.restore();
    ctx.save();
    if(s.scene==="lesson")wash("#fff4c4",1-ease(s.t,0,21));
    if(s.scene==="goodbye")wash("#e1f6ff",ease(s.t,429,end.win));
    ctx.restore();
  }
  function puffball(u,v,r,a) {
    ctx.globalAlpha=a;
    const g=ctx.createRadialGradient(u,v-r*.32,0,u,v,r);
    g.addColorStop(0,"#fffef6");g.addColorStop(.5,"#ffeef9bb");g.addColorStop(1,"#f6c2f400");
    disc(u,v,r,g,a);
  }

  return {load,begin,map,scripted,tick,draw};
})();
