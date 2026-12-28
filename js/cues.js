// Little silent demonstrations. Drive the keys and the miniature Momo from
// the same clock so holding, tapping twice and letting go look different.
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
  const caps={
    run:["right"], left:["left"], leap:["right","up"], jump:["up"], double:["up","up"],
    hide:["down"], release:["down"], glide:["right"], brake:["down"],
    swim:["up"], dive:["down"], slide:["right","down"], wake:["right","down"], hang:["down"]
  };
  function show(action,{x=540,y=54,scale=.88,progress=0}={}) {
    // The upper route gives Momo a chance to read the world on her own.
    // Bring back the familiar input pictures if she needs a second try.
    if((level.lunar || level.rubyPortals || level.solar) && !shared.crown.revisiting) return;
    // With a direction held, Down alone won't make a pillow. Show the
    // offending key crossed out until the player lets go of it.
    const moving=keys.right?"right":keys.left?"left":keys.up?"up":null;
    const stop=action==="hide" && !level.rescue && !level.solar && moving && keys.down;
    const buttons=stop ? [moving,"down"] : action==="release" && moving ? [moving] : caps[action];
    const width=buttons.length*53+127;
    const t=tickCount%90;
    const tap=t>=14 && t<30, again=t>=40 && t<55;
    const holding=(action==="hide" && (player.hidden || progress>0)) || t>=14 && t<83;
    const release=action==="release" || action==="glide";
    const leap=action==="leap" || action==="jump" || action==="double";
    const second=action==="double";
    ctx.save();
    ctx.lineCap=ctx.lineJoin="round";
    ctx.imageSmoothingQuality="high";
    ctx.translate(x,y);ctx.scale(scale,scale);
    box(-width/2,-36,width,76,34,"#281730a6");
    box(-width/2,-38,width,74,34,"#142842f2","#ffe6a4",2.5);
    buttons.forEach((dir,i)=>{
      const cancel=stop && i===0 || action==="release" && t>=26;
      const pressed=!cancel && (release ? t<26 : leap && dir==="up" ? (second && i ? again : tap) : holding);
      const k=-width/2+39+53*i;
      key(k,0,dir,pressed);
      if (cancel) {
        line(k-18,17,k+18,-21,ink,9);
        line(k-18,17,k+18,-21,"#ff6756",6);
      } else if (release && t>=26 && t<58) rays(k,-24,-PI/2,.45);
    });

    // A stop before the flop, a spring back up after releasing Down.
    const px=width/2-59, f=clamp((t-14)/62,0,1);
    let pose="stand", col=0, size=59, dx=0, dy=0;
    const dir=action==="left"?-1:1;
    const swim=["swim","dive","wake"].includes(action);
    if (leap) {
      size=48;
      // The second key lights just as she springs back up.
      const height=a=>second ? a<.42 ? 22*sin(PI*a/.56) :
        16*(1-a)/.58+26*sin(PI*(a-.42)/.58) : 25*sin(PI*a);
      dx=action==="jump" ? 0 : 54*(f-.5);
      dy=-height(f);
      if(f>0 && f<1) pose=height(f+.01)>height(f)?"up":"down";
      if(action!=="jump") for(let i=0;i<=10;i++) {
        const a=i/10;
        disc(px-27+54*a,24-height(a),1.6,gold);
      }
    } else if (action==="hide" || action==="brake" || action==="release") {
      if(action==="release"?t<26:holding) {
        pose="hide";col=action==="release" || player.hidden ? 0 : t<18 ? 2 : t<24 ? 4 : 0;
      }
    } else if(action==="slide") {
      ctx.save();ctx.translate(px,0);ctx.rotate(.38);
      line(-41,12,40,12,"#96f8ff",3);
      actor(holding?"hide":"stand",0,54*(f-.5),12,holding?59:43);
      ctx.restore();
    } else if(action==="hang") {
      line(px-37,-1,px+37,-1,gold,5);
      ctx.save();ctx.translate(px,holding?2:-4);ctx.scale(1,holding?-1:1);
      actor(holding?"hide":"stand",0,0,0,43);ctx.restore();
    } else if(swim) {
      size=46;
      pose=action==="wake"?"hide":action==="swim"?"up":"down";
      dy=-10+(action==="wake"?0:sin((f-.5)*PI)*12*(action==="swim"?-1:1));
      dx=action==="wake"?34*(f-.5):0;
      for(let i=0;i<3;i++) disc(px-34+8*i,20-(tickCount+17*i)%46,3+i,null,"#96f8ff");
    } else {
      pose=action==="glide" && t>=26?"glide":"run";
      col=pose==="run"?Math.floor(t/5)%6:0;
      dx=dir*36*(f-.5);
    }
    if(!swim && action!=="hang" && action!=="slide") line(px-39,25,px+39,25,"#7ee9d1",3);
    if(action!=="hang" && action!=="slide") actor(pose,col,px+dx,24+dy,size,dir);
    if(progress>0) box(49-width/2,30,(width-98)*Math.min(1,progress),5,3,"#8affc4");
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
