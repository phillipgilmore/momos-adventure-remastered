// Grabwell's pneumatic post. The glass, sample capsules and Momo all follow
// the same centre lines. A latched route cannot change during a delivery.
const Pneumatics = (() => {
  const {sin,cos,PI}=Math, tau=2*PI;
  const {floor,ease}=Lunar;
  const mix=(a,b,u)=>a+(b-a)*u;
  const sound=id=>playEffect("art/lunar/"+id+".mp3");
  const jars=[717,859], outlet=995;
  const ventX=16630, outside=16120;
  const change=36;
  const arrivalEnd=213;
  const roomStarts=[2180,7150,11600];
  // Keep both the assistant's hatch and the far outlet in the shot.
  const bayCamera=r=>r.left-52;
  const entry=90, rise=52;

  // Sample once by arc length. Close joints, loose paper, the running lights
  // and Momo inside the tube use the same positions.
  function pipe(d,exit) {
    const guide=document.createElementNS("http://www.w3.org/2000/svg","path");
    guide.setAttribute("d",d);
    const length=guide.getTotalLength(), count=Math.ceil(length/4), points=[];
    for (let i=0;i<=count;i++) points.push(guide.getPointAtLength(length*i/count));
    function at(u) {
      const n=clamp(u,0,1)*count, i=Math.min(Math.floor(n),count-1);
      const a=points[i],b=points[i+1];
      return {x:mix(a.x,b.x,n-i),y:mix(a.y,b.y,n-i),angle:Math.atan2(b.y-a.y,b.x-a.x)};
    }
    return {shape:new Path2D(d),length,at,exit,inlet:points[0].x};
  }
  // A single bridge, a three-way plait, then a double-back and a switch.
  // Each bridge lists the upper pipe at that crossing, in local coordinates.
  function layouts() {
    const out="H911 Q995 150 995 234 V427";
    const far="H805 Q859 232 859 286 V355";
    const near="H676 Q717 314 717 355";
    const simple=[
      pipe("M210 427 V232 Q210 150 292 150 H481 C584 150 553 277 655 277 Q717 277 717 339 V355",jars[0]),
      pipe("M407 427 V339 Q407 277 469 277 H481 C584 277 553 150 655 150 "+out,outlet)
    ];
    const crossing=[
      pipe("M145 427 V301 Q145 232 214 232 H454 C520 232 497 314 563 314 "+near,jars[0]),
      pipe("M284 427 V368 Q284 314 338 314 H454 C520 314 497 232 563 232 H594 C675 232 644 150 725 150 "+out,outlet),
      pipe("M423 427 V213 Q423 150 486 150 H594 C675 150 644 232 725 232 "+far,jars[1])
    ];
    const braid=thrown=>[
      pipe("M115 427 V289 Q115 232 172 232 H414 C476 232 453 314 515 314 H607 C670 314 647 232 710 232 "+
        (thrown ? "C794 232 759 150 843 150 "+out : far),thrown?outlet:jars[1]),
      pipe("M244 427 V195 Q244 150 283 150 C361 150 290 314 368 314 H414 C476 314 453 232 515 232 C577 232 554 150 616 150 H710 "+
        (thrown ? "C794 150 759 232 843 232 Q859 232 859 265 V355" : out),thrown?jars[1]:outlet),
      pipe("M390 427 V204 Q390 150 444 150 H515 C577 150 554 232 616 232 C676 232 638 314 682 314 Q717 314 717 355",jars[0])
    ];
    const maps=[
      {routes:simple,bridges:[[569,214,0]]},
      {routes:crossing,bridges:[[423,314,1],[509,273,0],[660,191,1]]},
      {routes:braid(true),before:braid(false),bridges:[[244,232,0],[390,314,1],[465,273,0],[566,191,1],[655,271,2]]}
    ];
    return [maps,
      pipe("M510 365 V240 Q510 155 595 155 H752 Q840 155 840 243 V324",840),
      pipe("M-70 169 H545 C710 169 710 326 564 326 H265 C124 326 124 453 265 453 H364",364)];
  }
  let plans;
  function begin(s,px) {
    plans ||= layouts();
    const [maps,hatch,arrival]=plans;
    s.rooms=roomStarts.map((left,i)=>({
      left,gate:left+523,done:s.base && px>left+523,stage:i,
      routes:maps[i].routes,bridges:maps[i].bridges,clock:0,charge:0,selected:-1,
      chase:0,scientist:{x:4,dir:1,travel:0},delay:[225,198,180][i]
    }));
    for(const r of s.rooms) {
      if (s.base && px>=r.left) {
        r.clock=change;
        if (!r.done) s.camera=bayCamera(r);
      } else if (r.stage===2) r.routes=maps[2].before;
    }
    s.hatch=hatch;
    s.reveal=0;
    s.travelling=false;
    if(s.scene==="arrival") {
      s.ride={path:arrival};
      s.travelling=true;
    }
  }

  const wall=(s,px)=>s.rooms.some(r=>px>r.gate-19 && px<r.left+926);
  function barriers(s,m) {
    // The same partition and tank bank block a jump in either direction.
    for(const r of s.rooms) if(r.done && m.x<r.left+926) {
      m.x=r.left+926;
      m.speed=0;
    }
    const gate=s.rooms.find(r=>!r.done);
    if(gate?.chase && m.x+m.w/2<gate.left+entry) {
      m.x=gate.left+entry-m.w/2;
      m.speed=0;
    }
    if(gate && m.x+m.w>gate.gate-19) {
      m.x=gate.gate-19-m.w;
      m.speed=0;
    }
  }
  function camera(s,x,normal) {
    if(!s.base) return normal;
    const room=s.rooms.find(r=>!r.done && x>r.left-125 && x<r.gate);
    return room ? mix(normal,bayCamera(room),ease((x-room.left+125)/205)) : normal;
  }
  // Use the same rising silhouette for collision and drawing. The assistant
  // starts fully below the hatch so Momo can clear it as the door shuts.
  function assistantGround(r) {
    const progress=clamp(r.chase/rise,0,1);
    return floor+(1-ease(progress))*178-11*sin(progress*PI);
  }
  function approach(s,x,y,start,saveSpot) {
    if(!s.base) {
      if(s.reveal || x>16295 && s.discovered) s.reveal++;
      if(s.reveal===15) sound("vent");
      if(s.reveal>83 && Math.abs(x-ventX)<=70 && y===515 && player.hidden) {
        start(s,"siphon");
        s.ride={path:s.hatch};
      }
      return;
    }
    const r=s.rooms.find(room=>!room.done);
    if(!r || x<r.left-157) return;
    // The operator gets one switch as the last room comes into view.
    // Once the pads open, the wiring stays fixed, including on retry.
    if(r.stage===2 && x>=r.left+70 && r.clock<change) {
      if(++r.clock===1) sound("lock");
      if(r.clock===change/2) r.routes=plans[0][2].routes;
    }
    const local=x-r.left;
    if(local<entry && !r.chase) return;
    if(++r.chase===1) {
      saveSpot(s,r.left+entry,floor);
      sound("scan");
    }
    const a=r.scientist;
    if(r.chase>r.delay) {
      const next=toward(a.x,local,1.55+r.stage*.17);
      if(next!==a.x) a.dir=Math.sign(next-a.x);
      Stride.advance(a,next-a.x);
      a.x=next;
      if(Lunar.touches("assistant",r.left+a.x,assistantGround(r))) return finish("pursued");
    }
    const i=r.routes.findIndex(p=>Math.abs(p.inlet-local)<48);
    if(r.selected!==i) r.charge=0;
    r.selected=i;
    if((r.stage===2 && r.clock<change) || i<0 || y!==floor || !player.hidden || !keys.down) {
      r.charge=0;
      return;
    }
    // A short hold avoids accidental entry when ducking at an intake.
    if(++r.charge<13) return;
    start(s,"tube");
    s.ride={room:r,path:r.routes[i]};
    r.charge=0;
    sound("vent");
  }
  function step(s,place,resume) {
    const t=s.age, ride=s.ride, {path,room}=ride;
    const f=(at,len)=>ease((t-at)/len);
    const finishRide=()=>{
      resume();
      s.travelling=false;
      s.ride=null;
      s.buffer=0;
      player.squash=1;
      sound("pop");
    };
    function carry(u,offset) {
      s.travelling=true;
      ride.u=u;
      const pt=path.at(u);
      place(pt.x+offset,pt.y+28);
    }
    if(s.scene==="siphon") {
      if(t===1) sound("vent");
      if(t===39) sound("whoosh");
      s.camera=mix(s.start,outside,f(0,32));
      s.zoom=1+.18*f(0,42)-.18*f(89,25);
      if(t<40) {
        const q=f(0,40);
        place(mix(s.px,ventX,q),515-122*q);
        player.hidden=true;
        s.spin=-PI/2*q;
      } else carry(f(40,76),outside);
      s.fade=f(109,25);
      if(t>=139) finish("win");
    } else if(s.scene==="arrival") {
      if(t===1) sound("whoosh");
      s.fade=1-f(0,18);
      s.zoom=1+.12*(f(0,60)-f(120,85));
      s.camera=174*f(157,56);
      if(t<=126) carry(f(6,120),0);
      else {
        if(t===127) sound("pop");
        s.travelling=false;
        const q=f(126,59);
        player.hidden=t<154;
        place(mix(364,514,q),481+99*q-98*sin(q*PI));
        s.spin=tau*q;
        player.downwardForce=q<1?-1:0;
        if(t===185) player.squash=1;
      }
      if(t>=arrivalEnd) {s.ride=null;resume();}
    } else if(s.scene==="tube") {
      const px=room.left+path.inlet;
      const duration=Math.ceil(path.length/12);
      s.camera=mix(s.start,room.left+10,f(0,20));
      if(t<24) {
        const q=f(0,24);
        player.hidden=true;
        place(mix(s.px,px,q),floor-125*q);
        s.spin=-PI/2*q;
      } else if(t<=24+duration) {
        if(t===24) sound("whoosh");
        carry(f(24,duration),room.left);
      } else if(path.exit!==outlet) {
        s.scene="vat"; s.age=0;
        sound("bubble");
      } else {
        const age=t-24-duration, q=ease(age/30);
        s.travelling=false;
        place(room.left+outlet,455+125*q);
        player.hidden=age<13;
        s.spin=(1-q)*PI/2;
        if(age>=30) {
          room.done=true;
          finishRide();
        }
      }
    } else if(s.scene==="vat") {
      place(room.left+path.exit,382+118*f(0,23)+sin(t/9)*7);
      if(t===26) sound("lock");
      if(t>=105) finish("bottled");
    }
  }

  // Brass collars and enamel housings against the cold blue glass.
  const ink="#150e27",gold="#ffcb67",aqua="#95fffb",mint="#74ffb5",red="#ff524f";
  function box(x,y,w,h,r,color,stroke=0) {
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    if(stroke) {ctx.strokeStyle=ink;ctx.lineWidth=stroke;ctx.stroke();}
    ctx.fillStyle=color;ctx.fill();
  }
  function oval(x,y,w,h,color,line=0) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);
    if(line) {ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke();}
    else {ctx.fillStyle=color;ctx.fill();}
  }
  function line(x,y,u,v,w,color) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  }
  function glow(x,y,r,color,power) {
    ctx.save();halo(x,y,r,color,power);ctx.restore();
  }
  function shade(x,y,w,h,colors) {
    const g=ctx.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  const brass=["#703342","#e28b3d","#ffeb96","#f49941","#84382f","#ffb852","#662339"];
  const steel=["#231832","#705373","#998bad","#424363","#241832","#63506a","#1d152e"];
  function collar(x,y,angle=0,wide=false) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const w=wide?31:13;
    box(-w/2,-33,w,66,4,shade(0,-33,0,66,brass),4);
    if(wide) box(-10,-33,20,66,2,shade(0,-33,0,66,["#702538","#ec4940","#ffa256","#d13131","#7a1a36","#370e2d"]),2);
    for(const dy of [-24,21]) {
      oval(0,dy,3.5,3.5,ink);oval(-.5,dy-.6,2.4,2.4,"#ffeec0");
    }
    ctx.restore();
  }
  function arrow(x,y,a,color) {
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    for (const [width,c] of [[9,ink],[5,color]]) {
      line(-5,-9,4,0,width,c);line(4,0,-5,9,width,c);
    }
    ctx.restore();
  }
  // Cut the bore out of each glass shell once. The laboratory and the
  // other tubes are visible through the middle, including at flyovers.
  function glass(p) {
    const canvas=document.createElement("canvas");
    const g=canvas.getContext("2d");
    canvas.width=1110;canvas.height=430;
    g.translate(40,-90);
    const stroke=(w,color)=>{
      g.lineWidth=w;g.strokeStyle=color;g.stroke(p.shape);
    };
    stroke(60,"#0e0a24");stroke(55,"#60c9ee");stroke(51,"#164c73");stroke(48,"#bdfdff");
    g.globalCompositeOperation="destination-out";
    stroke(44,"#000");
    g.globalCompositeOperation="source-over";
    stroke(45,"#19619182");
    g.translate(-3,-3);stroke(41,"#52dfed31");
    g.translate(-4,-4);
    g.globalCompositeOperation="destination-out";stroke(28,"#ffffff42");
    g.globalCompositeOperation="source-over";
    g.setLineDash([56,14,8,8,105,39]);stroke(30,"#c0ffff28");
    g.setLineDash([]);
    // A band of specular reflection around the bends.
    g.translate(7,7);
    for(let i=0;i<2;i++) {
      g.lineWidth=i?1.6:3;
      g.strokeStyle=i?"#c2ecff85":"#f1ffffd9";
      g.beginPath();
      for(let j=0;j<=p.length;j+=4) {
        const a=p.at(j/p.length), side=i?17:-18;
        if(j%148<12) g.moveTo(a.x-side*sin(a.angle),a.y+side*cos(a.angle));
        else g.lineTo(a.x-side*sin(a.angle),a.y+side*cos(a.angle));
      }
      g.stroke();
    }
    return canvas;
  }
  function shell(p) {
    p.glass ||= glass(p);
    ctx.drawImage(p.glass,-40,90);
  }
  function joint(p,f,wide=false) {
    const a=p.at(f);
    collar(a.x,a.y,a.angle,wide);
  }
  function air(p,t,reverse=false) {
    for(let i=0;i<p.length/48;i++) {
      const f=((t*5+i*151)%p.length)/p.length;
      const a=p.at(reverse?1-f:f);
      const side=sin(i*12.4)*13;
      ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.angle);
      line(-6,side,4+i%5,side,1.6,"#b6fcff9c");
      oval(7,side,1.5,1.5,"#f9ffff");ctx.restore();
    }
  }
  // The courier only carries samples through the airlock. All tubes
  // inside the sorting bays have identical airflow and inlet hardware.
  function parcel(p,f,gems) {
    if(f<0 || f>1) return;
    const a=p.at(f);
    ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.angle);
    glow(0,0,39,"57,255,146",.68);
    box(-23,-12,46,24,10,shade(0,-12,0,24,["#5e2e42","#ffb041","#fffad8","#ffad37","#a43828"]),4);
    for(const x of [-17,12]) box(x,-12,5,24,2,ink);
    box(-11,-9,22,18,5,"#113145");
    if(!gems) arrow(0,0,0,mint);
    else glow(0,0,28,"255,43,116",.72);
    for(let i=0;i<3;i++) if(gems & (1<<i)) {
      ctx.save();ctx.translate((i-1)*7,0);ctx.rotate(PI/4);
      box(-3,-3,6,6,1,"#ff4a9d");oval(-1,-1,1.5,1.5,"#fff");ctx.restore();
    }
    ctx.restore();
  }
  function passenger(p,u) {
    const a=p.at(u);
    glow(a.x,a.y,57,"113,242,255",.69);
    ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.angle);
    // The space helmet makes this pose taller than the other pillows.
    // Keep the middle of the actual ink (row 138) centred in the bore.
    for(let i=0;i<2;i++) ctx.drawImage(momoSheet,i*224,896,224,224,-36,-42,72,68);
    Crown.frame(CROWN_POSES.space[4][0],0,16,72,1,"space",true);
    for(let i=0;i<3;i++) {
      const x=38-((tickCount*3+i*19)%76);
      line(x-9,i*14-16,x,i*14-16,1.5,"#f1ffffad");
    }
    ctx.restore();
  }
  function mouth(x,y,active) {
    collar(x,y,PI/2,true);
    oval(x,y+15,34,9,ink);
    oval(x,y+15,29,6,active?aqua:"#818ab4",3);
    if(active) {
      glow(x,y+25,65,"78,251,255",.47);
      for(let i=0;i<9;i++) {
        const f=((tickCount*2+i*19)%70)/70;
        oval(x+sin(9*i)*23,y+21+f*47,2,2+4*f,"#bcffffb8");
      }
    }
  }
  function pad(x,y,charge) {
    const color=charge?mint:aqua;
    oval(x,y-2,51,11,ink);oval(x,y-3,48,9,color,2);
    oval(x,y-3,39,6,color+"66");
    if(charge) {
      glow(x,y-16,89,"76,246,255",charge*.82);
      ctx.strokeStyle=mint;ctx.lineWidth=5;
      ctx.beginPath();ctx.arc(x,y-40,41,-PI/2,-PI/2+tau*charge);ctx.stroke();
    }
    const dy=y-97+3*sin(tickCount/10);
    arrow(x,dy,PI/2,gold);arrow(x,dy+13,PI/2,"#fff9be");
  }
  function waste(s) {
    const t=s.reveal;
    const p=s.hatch, riding=s.scene==="siphon";
    const door=ease(t/29);
    const v=ventX-outside;
    ctx.save();ctx.translate(outside,0);
    // The first load of scrap reveals the mouth of the service duct.
    ctx.save();ctx.beginPath();ctx.rect(v-208,74,725,447*door);ctx.clip();
    shell(p);
    air(p,s.time,!riding);
    joint(p,.29);joint(p,.66);joint(p,.91,true);
    if(!riding) {
      const cycle=t%174;
      for(let i=0;i<3;i++) {
        const age=cycle-i*9;
        const a=p.at(1-clamp(age/57,0,1));
        const f=clamp((age-57)/31,0,1);
        const x=a.x-(83+i*35)*f;
        const y=a.y+131*f*f;
        if(age<0 || f===1) continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(age*.12);
        box(-10,-14,20,28,3,i===1?"#efbd63":"#a4515e",3);
        box(-12,-15,24,5,2,"#ffe4ac");box(-12,10,24,5,2,"#98bfdf");
        drawGrabwellPlate(0,0,.54);ctx.restore();
      }
    }
    ctx.restore();
    // Armoured back door with a prohibition symbol and a separate mail slot.
    oval(840,326,59,59,ink);oval(840,326,51,51,"#ec9a49",7);
    oval(840,326,42,42,"#351027");oval(840,326,34,34,red,7);
    line(815,301,865,351,8,red);
    for(const x of [767,912]) {
      box(x-12,404,24,89,4,shade(x-12,0,24,0,steel),3);
      oval(x,406,8,8,"#ff7840");glow(x,406,29,"255,42,5",.68);
    }
    // A locked loading barrier explains why she can't just walk in.
    for(const x of [620,1010]) {
      box(x-10,454,20,60,4,shade(x-10,0,20,0,steel),4);
      oval(x,449,10,10,"#ff4f49");glow(x,449,36,"255,51,8",.72);
    }
    box(599,465,430,21,4,ink,3);
    for(let x=615;x<1020;x+=32) line(x,470,x-10,481,9,"#eaa64c");
    drawGrabwellPlate(840,476,2.2);
    for(let i=0;i<5;i++) {
      const x=318+i*24,y=493+sin(i*3)*4;
      ctx.save();ctx.translate(x,y);ctx.rotate(i*.65);
      box(-10,-14,20,28,3,i%2?"#f2a341":"#a95063",3);drawGrabwellPlate(0,0,.54);
      ctx.restore();
    }
    if(t>0) {
      const panelY=92+273*door;
      mouth(v,panelY,t>49);
      if(t>76 && !riding) pad(v,515,0);
      if(riding) {
        parcel(p,(s.age-5)/60,s.finds);
        if(s.travelling && s.age<116) passenger(p,s.ride.u);
      }
    }
    ctx.restore();
  }
  function intake(s) {
    const p=plans[2], riding=s.scene==="arrival";
    shell(p);air(p,s.time);
    for(const j of [.14,.33,.52,.67,.88]) joint(p,j);
    if(riding) {
      parcel(p,ease((s.age+18)/115),s.finds);
      if(s.travelling) passenger(p,s.ride.u);
    } else parcel(p,((s.time+7)%270)/177,s.finds);
    collar(365,453,0,true);
    for(let i=0;i<2;i++) arrow(409+17*i,453,0,i===(s.time>>4)%2?aqua:"#557eb2");
    drawGrabwellPlate(436,241,2.4);
  }


  const critters=[
    [[0,0,494,451],[513,0,496,449]],
    [[0,493,506,401],[519,493,505,401]],
    [[10,1042,491,337],[578,934,342,588]]
  ];
  function tank(s,r,x,i) {
    const full=s.ride?.room===r && s.ride.path.exit===x && s.scene==="vat";
    const t=s.age, color=full?"255,65,125":"72,209,254";
    const front=full?"#ff9ec7":"#78fdff";
    ctx.save();ctx.translate(x,0);
    // A double-walled cylinder. The front ripples and bubbles pass over
    // Momo as well as the curious animal that was already in the tank.
    box(-59,361,118,198,26,"#0b1634",7);
    box(-57,365,114,186,21,shade(-57,0,114,0,
      full?["#71235b","#3c123d","#7a1646","#411543","#82295f"]:
        ["#037b9e","#0a375f","#154f82","#08224e","#008eb2"]));
    glow(0,444,132,color,.37);
    const kind=(r.stage+i)%3;
    const alt=Math.floor((tickCount+51*i)/25)%2;
    const cell=critters[kind][alt];
    const size=(full?51:86)/Math.max(cell[2],cell[3]);
    const w=cell[2]*size,h=cell[3]*size;
    ctx.save();
    ctx.translate(full?-19:6*sin(tickCount/45+i), (full?414:460)+7*cos(tickCount/23+i));
    ctx.rotate(.12*sin(tickCount/18));ctx.scale(i?-1:1,1);
    ctx.drawImage(s.art.specimens,...cell,-w/2,-h/2,w,h);
    ctx.restore();
    if(full) {
      ctx.save();
      ctx.translate(3,player.y+28);
      ctx.rotate(.18*sin(t/7));
      ctx.scale(-1,1);
      const frame=t<18 || (t>48 && t<55)?0:3;
      ctx.drawImage(s.art.reaction,frame*448,0,448,448,-63,-76,126,126);
      Crown.frame(CROWN_POSES["lunar/startle"][frame],0,32,126,1,"space");
      ctx.restore();
    }
    for(let j=0;j<22;j++) {
      const a=(tickCount*(.58+j%5*.18)+(full?t*1.45:0)+j*73)%157;
      const u=sin(j*7)*41+4*sin(a*.08);
      oval(u,540-a,1+j%4,1+j%4,"#ceffff94",1.2);
    }
    box(-55,374,110,172,18,shade(-55,0,110,0,["#c5ffff7d","#e6ffff25","#747aff09","#19358618","#afffff6d"]));
    for(const d of [-1,1]) line(56*d,379,56*d,540,2,front);
    for(const [y,h] of [[387,41],[439,8],[481,44]]) box(-46,y,5,h,3,"#defcffba");
    oval(0,383,54,7,front,2);
    for(let j=0;j<7;j++) line(36,405+j*16,j%3?42:48,405+j*16,1.6,"#aff0ff93");
    for(const y of [347,539]) {
      box(-63,y,126,36,11,shade(-63,0,126,0,steel),4);
      box(-65,y+4,130,6,3,shade(-65,0,130,0,brass),2);
      box(-65,y+29,130,5,2,shade(-65,0,130,0,brass),2);
      for(const a of [-43,43]) oval(a,y+19,4,4,full?red:aqua);
      drawGrabwellPlate(0,y+19,.86);
    }
    if(full) {
      glow(0,354,67,"255,25,61",.52+.25*sin(t/4));
      const lock=ease((t-16)/10);
      for(const d of [-1,1]) {
        box(-19+d*42*(1-lock),346,38,23,5,"#92213a",3);
      }
      if(lock===1) for(const d of [-1,1]) line(-7*d,351,7*d,364,4,"#fff1cb");
    }
    ctx.restore();
  }

  function operator(s,r) {
    const switching=r.stage===2 && r.clock>0 && r.clock<change;
    const caught=s.scene==="vat" && s.ride.room===r;
    const surprise=r.done || switching;
    const frame=surprise?[1038,529,456,492]:[1045,23,485,474];
    const jump=surprise && !r.done ? 11*Math.abs(sin(tickCount/6)) : 0;
    const lever=r.stage===2 ? ease(r.clock/change) : 0;
    ctx.save();
    ctx.translate(578,floor-9-jump);
    ctx.scale(caught?1:-1,1);
    ctx.rotate(.028*sin(tickCount/12)+.13*lever);
    ctx.drawImage(s.art.crew,...frame,-73,-153+sin(tickCount/9)*3,146,153);
    ctx.restore();
    box(487,525,165,55,6,shade(0,525,0,55,steel),5);
    box(498,537,70,33,5,"#110b26",3);
    for(let k=0;k<6;k++) {
      const h=9+14*(.5+.5*sin(tickCount/7+k));
      box(503+k*10,566-h,7,h,2,switching?gold:aqua);
    }
    drawGrabwellPlate(611,553,1.75);
    const tip=511+lever*46;
    line(536,528,tip,495,9,ink);line(536,528,tip,495,5,gold);
    oval(tip,495,11,11,ink);oval(tip,495,8,8,red);oval(tip-2,492,3,2,"#fffaba");
    if(caught) PictureCue.rays(631,435,-.91,.47);
  }
  function exchange(r) {
    const w=78*sin(PI*r.clock/change);
    if(w<1) return;
    for(const d of [-1,1]) {
      const x=d<0?698:854-w;
      box(x,111,w,160,5,shade(0,111,0,160,steel),4);
      for(let j=0;j<6;j++) box(x+1,124+j*24,w-2,4,2,"#fbb054");
    }
  }
  function pursuit(s,r) {
    if(!r.chase || r.done) return;
    const a=r.scientist;
    const riding=s.ride?.room===r;
    // A strobing emergency shutter seals the bay, then the assistant
    // springs from the hatch. Jumping still buys time to double back.
    const open=ease((r.chase-r.delay+24)/24);
    const y=410+170*ease(r.chase/18)*(1-open);
    box(42,398,19,y-398,6,shade(42,0,19,0,steel),4);
    for(let i=405;i<y-14;i+=25) line(46,i+10,57,i,6,gold);
    oval(52,392,14,14,ink);oval(52,392,10,10,red);
    glow(52,392,56,"255,38,26",.7+.28*sin(s.time/4));
    ctx.save();
    ctx.beginPath();ctx.rect(-70,401,660,179);ctx.clip();
    const ground=assistantGround(r);
    oval(a.x,floor-3,34,5,"#0e092a99");
    Stride.draw("alarm",s.art.crew,a.x,ground,116,Lunar.uniforms.assistant.height,a.dir,a.travel,r.chase>r.delay,[1038,529,456,492]);
    if(!riding) {
      glow(a.x,ground-139,39,"255,39,25",.7);
      box(a.x-3,ground-155,7,17,3,gold,4);
      oval(a.x,ground-132,4,4,gold);
    }
    ctx.restore();
  }
  function plumbing(r) {
    // Repaint only the upper glass at alternate flyovers. A dark backing
    // separates its bright edges from the pipe disappearing underneath.
    for(const p of r.routes) {
      ctx.lineWidth=64;ctx.strokeStyle="#050b23ab";ctx.stroke(p.shape);
      shell(p);
    }
    for(const [x,y,upper] of r.bridges) {
      const p=r.routes[upper];
      ctx.save();ctx.beginPath();ctx.arc(x,y,48,0,tau);ctx.clip();
      ctx.lineWidth=64;ctx.strokeStyle="#050b23e3";ctx.stroke(p.shape);
      shell(p);ctx.restore();
    }
  }
  // Expose the wiring as Momo trips the alarm. Stopping just outside
  // the bay still gives a view of the inlets and where she needs to go.
  function blind(r) {
    const h=244*(1-ease(r.chase/28));
    if(h<2) return;
    ctx.save();
    ctx.beginPath();ctx.rect(64,107,966,h+5);ctx.clip();
    for(let i=0;i<10;i++) {
      const y=107+h-(i+1)*26;
      box(67,y,960,25,4,shade(0,y,0,25,steel),3);
      for(const x of [80,1011]) oval(x,y+12,4,4,gold);
    }
    for(let x=84;x<1020;x+=41) line(x,99+h,x+10,85+h,12,gold);
    drawGrabwellPlate(550,h-22,5);
    ctx.restore();
  }
  function chamber(s,r) {
    ctx.save();ctx.translate(r.left,0);
    const active=r===s.ride?.room;
    // A sealed wall below the pipes. An upper rail keeps the crossings
    // legible against the lights of the experiments behind this bay.
    box(29,98,1042,479,19,"#0a0825ad");
    for(let i=0;i<12;i++) {
      const x=65+88*i;
      line(x,100,x,378,2,"#ffde9333");
      oval(x,107,4,4,"#a196a6");
    }
    for(let j=0;j<3;j++) {
      const x=552+(j-1)*49;
      box(x-20,97,40,11,5,r.stage>=j?gold:"#393250",3);
      if(r.stage>=j) glow(x,110,36,"255,152,47",.57);
    }
    box(503,92,40,488,4,shade(503,0,40,0,steel),3);
    for(let i=0;i<12;i++) {
      box(506,104+i*39,34,33,4,shade(0,104+i*39,0,33,steel),2);
      box(511,112+i*39,24,5,2,r.done?mint:red);
    }
    plumbing(r);
    for(const [i,p] of r.routes.entries()) {
      const selected=r.selected===i;
      if(!r.done) {
        air(p,s.time);
        if(active && s.travelling && s.ride.path===p && s.scene==="tube") passenger(p,s.ride.u);
        if(p.exit===outlet) joint(p,1-97/p.length);
        mouth(p.inlet,427,selected && (r.stage!==2 || r.clock===change));
        pad(p.inlet,floor,selected?r.charge/13:0);
      } else collar(p.inlet,427,PI/2,true);
      joint(p,47/p.length);
    }
    if(r.stage===2) exchange(r);
    blind(r);
    for(let i=0;i<2;i++) tank(s,r,jars[i],i);
    operator(s,r);
    pursuit(s,r);
    mouth(outlet,427,r.done || active && s.ride.path.exit===outlet);
    for(let i=0;i<3;i++) arrow(outlet-18+i*17,484,0,i===Math.floor(s.time/10)%3?"#ffffbc":mint);
    glow(outlet,483,67,"47,255,131",.45);
    ctx.restore();
  }
  function draw(s) {
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
    if(!s.base) {
      if(s.camera>15190) waste(s);
    } else {
      if(s.camera<810) intake(s);
      for(const r of s.rooms) if(s.camera+VIEW_W>=r.left && s.camera<r.left+1100) chamber(s,r);
    }
    ctx.restore();
  }
  return {begin,wall,barriers,camera,approach,step,draw};
})();
