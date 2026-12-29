// Wordless expression, character poses and the first jump demonstration.
const PictureCue = (() => {
  const {sin,cos,PI}=Math;
  const gold="#ffda73", cream="#fff8d9", ink="#32243d";
  function line(x,y,u,v,color,w) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
    ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
  }
  function box(x,y,w,h,r,color,stroke,width=2) {
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    ctx.fillStyle=color;ctx.fill();
    if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function disc(x,y,r,fill,stroke,w=2) {
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);
    if(fill) {ctx.fillStyle=fill;ctx.fill();}
    if(stroke) {ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function key(x,y,dir,down) {
    ctx.save();
    ctx.translate(x,y);
    box(-21,-17,42,41,10,"#b1652a");
    ctx.translate(0,down?3:-3);
    box(-21,-20,42,39,10,down?gold:cream,"#fffbcf");
    ctx.rotate({right:0,up:-PI/2,down:PI/2,left:PI}[dir]);
    line(-11,0,10,0,ink,4.6);
    for(const d of [-1,1]) line(1,d*9,10,0,ink,4.6);
    ctx.restore();
  }
  function actor(action,col,x,y,size,dir=1) {
    const side=MOMO.frame;
    const row=MOMO.rows[action] ?? MOMO.winterRows[action];
    ctx.save();
    ctx.translate(x,y);ctx.scale(dir,1);
    const frame=i=>ctx.drawImage(momoSheet,i*side,row*side,side,side,
      -size/2,-size*MOMO.ground/side,size,size);
    frame(col);
    if(action==="hide") frame(col+1);
    Crown.sprite(momoSheet,action,col,size);
    ctx.restore();
  }
  function rays(x,y,angle,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
    ctx.lineCap="round";
    for (const a of [-.65,0,.65]) {
      const u=cos(a), v=sin(a), r=a===0?30:22;
      line(9*u,9*v,r*u,r*v,"#823936",8);
      line(9*u,9*v,r*u,r*v,"#fff4a8",4);
    }
    ctx.restore();
  }
  // The one remaining key demonstration is the first log in Meadow.
  function show(action,{x=VIEW_W/2,y=54,scale=.88}={}) {
    if(!level.firstSteps || action!=="leap") return;
    const t=tickCount%90, f=clamp((t-14)/62,0,1);
    ctx.save();
    ctx.lineCap=ctx.lineJoin="round";
    ctx.imageSmoothingQuality="high";
    ctx.translate(x,y);ctx.scale(scale,scale);
    box(-116,-36,233,76,34,"#281730a6");
    box(-116,-38,233,74,34,"#142842f2","#ffe6a4",2.5);
    key(-77,0,"right",t>=14 && t<83);
    key(-24,0,"up",t>=14 && t<30);
    line(19,25,97,25,"#7ee9d1",3);
    for(let i=0;i<=10;i++) disc(31+5.4*i,24-25*sin(PI*i/10),1.6,gold);
    const pose=f>0 && f<1 ? f<.5?"up":"down" : "stand";
    actor(pose,0,31+54*f,24-25*sin(PI*f),48);
    ctx.restore();
  }

  // A vignette with a trail of bubbles pointing back to the thinker.
  // Use the same portrait and rim at either end of the journey.
  function memory(pic,x,y,r,tail,alpha) {
    if(alpha<=0) return;
    ctx.save();
    ctx.globalAlpha*=alpha;
    ctx.translate(x,y+3*sin(tickCount/23));
    ctx.scale(r/100,r/100);
    for(let i=0;i<3;i++) disc(tail*(77+i*20),76+i*16,14-i*4,cream,"#994960",2);
    const g=ctx.createLinearGradient(0,-92,0,94);
    g.addColorStop(0,"#fff4ae");g.addColorStop(1,"#ffc19f");
    disc(0,0,98,g,"#78304e",5);
    disc(0,0,94,null,"#fffbdd",6);
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,91,0,2*PI);ctx.clip();
    ctx.drawImage(pic,-88,-73,179,153);
    ctx.restore();
    ctx.save();glint(-65,-70,13+3*sin(tickCount/8),"#fffdf2",ctx.globalAlpha);ctx.restore();
    ctx.restore();
  }
  function heart(x,y,r,alpha=1) {
    if(alpha<=0) return;
    ctx.save();ctx.translate(x,y);ctx.scale(r/19,r/19);
    ctx.globalAlpha*=alpha;
    const p=new Path2D("M0 15 C-42 -9 -10 -30 0 -11 C10 -30 42 -9 0 15Z");
    ctx.fillStyle="#fc506e";ctx.strokeStyle="#82324c";ctx.lineWidth=5;ctx.stroke(p);
    ctx.fill(p);ctx.strokeStyle="#fff2b3";ctx.lineWidth=2.5;ctx.stroke(p);
    disc(-9,-9,3,"#ffcdce");ctx.restore();
  }
  return {show, actor, memory, heart, rays};
})();
