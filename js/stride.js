// The painted head, arms, equipment and coat move together above a pair of
// jointed legs. Mask paths are in the original sprite's coordinates (the
// lunar crops are normalized to 250 high). The pivot is just inside the belt.
const Stride = (() => {
  const rigs = {
    rookie: {
      w:207, h:168, hip:[80,115], width:14, cuff:true,
      mask:"M0 0H207V142H143L126 116L98 117L88 123L66 120L56 114H0Z",
      pants:"#747a3c", shin:"#ffc277", boot:"#a05724", sole:"#432019"
    },
    dash: {
      w:207, h:168, hip:[83,120], width:14, cuff:true,
      mask:"M0 0H207V130H178L151 116H104L87 124L64 121L54 111H0Z",
      pants:"#747a3c", shin:"#ffc277", boot:"#a05724", sole:"#432019"
    },
    search: {
      w:207, h:168, hip:[80,111], width:14, cuff:true,
      mask:"M0 0H207V168H131L119 132L110 129L94 119L72 115L60 109H0Z",
      pants:"#747a3c", shin:"#ffc277", boot:"#a05724", sole:"#432019"
    },
    caveWarden: {
      w:264, h:192, hip:[144,138], width:26,
      mask:"M0 0H264V192H193L175 135L140 146L120 140L103 162H0Z",
      pants:"#666947", shin:"#535439", boot:"#503527", sole:"#2c2021"
    },
    sleeper: {
      w:240, h:168, hip:[110,128], width:20,
      mask:"M0 0H240V128H189L180 115L151 121L124 130L110 139L86 131L74 119H0Z",
      pants:"#38344e", shin:"#242236", boot:"#6a4635", sole:"#392726"
    },
    lunar: {
      w:242, h:250, hip:[94,161], width:24, cuff:true,
      mask:"M0 0H242V151H130L108 164L97 181L68 188L47 175L35 166H0Z",
      pants:"#ff982b", shin:"#fff5ed", boot:"#ae6235", sole:"#52293a"
    },
    lunge: {
      w:264, h:250, hip:[137,187], width:23, cuff:true,
      mask:"M0 0H264V171H165L157 192L113 197L104 187H0Z",
      pants:"#ff982b", shin:"#fff5ed", boot:"#ae6235", sole:"#52293a"
    },
    explorer: {
      w:219, h:250, hip:[99,159], width:27, cuff:true,
      mask:"M0 0H219V155H138L116 151L98 166L82 163L73 153H0Z",
      pants:"#176375", shin:"#e88a27", boot:"#963235", sole:"#531a2a"
    },
    alarm: {
      w:232, h:250, hip:[109,184], width:23, coat:true,
      mask:"M0 0H232V167H160L128 181L117 176L99 227L62 215L20 188H0Z",
      pants:"#3e354c", shin:"#393044", boot:"#4d3f58", sole:"#231b30"
    },
    scientist: {
      w:256, h:250, hip:[79,177], width:24, coat:true,
      mask:"M0 0H256V180H104L78 176L69 218L4 198L21 165H0Z",
      pants:"#3e354c", shin:"#393044", boot:"#4d3f58", sole:"#231b30"
    }
  };
  // A darker far leg keeps the two boots readable at game size.
  for (const rig of Object.values(rigs)) {
    rig.clip = new Path2D(rig.mask);
    rig.shadow = {};
    for (const k of ["pants","shin","boot","sole"]) {
      const rgb = rig[k].match(/[a-f0-9]{2}/gi).map(v=>Math.round(.71*parseInt(v,16)));
      rig.shadow[k] = "rgb("+rgb.join(",")+")";
    }
  }

  // Advance on simulation ticks, independent of how often the canvas paints.
  function advance(actor, dx) {
    actor.stepSpeed = Math.abs(dx);
    // Use signed local motion for a guard backing away from the rocket.
    actor.travel = (actor.travel || 0) + (actor.facing ? dx*actor.facing : actor.stepSpeed);
  }

  const ink = "#1d1020";
  const turn = Math.PI * 2;
  function segment(ctx,x, y, u, v, size, color) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  const shoe = new Path2D("M-8 -15H7L9 -10Q20 -12 21 -3L20 0H-9Q-10 -9 -8 -15Z");
  const tread = new Path2D("M-9 -4Q4 -2 21 -5L21 -1Q14 1 -9 0Z");
  function boot(ctx,r,magnet) {
    ctx.lineWidth=1.9;
    ctx.strokeStyle=ink;
    ctx.fillStyle=r.boot;
    ctx.fill(shoe); ctx.stroke(shoe);
    ctx.fillStyle=r.sole;
    ctx.fill(tread); ctx.stroke(tread);
    segment(ctx,-6,-12,6,-12,3,r.sole);
    segment(ctx,-6,-6,-6,-10,1.8,"#ffa95191");
    segment(ctx,7,-7,8,-10,1.8,"#ffd2a9cc");
    segment(ctx,-5,-14,5,-14,1.6,"#ffcc8f");
    segment(ctx,11,-9,16,-8,1.6,"#ffe6ba");
    for (let x=-5;x<=16;x+=6) segment(ctx,x,-.6,x,-2,1.2,ink);
    if(magnet) {
      // The magnetic sole moves with the ankle, even mid-stride.
      segment(ctx,-10,-5,22,-5,12,"#120f31");
      segment(ctx,-10,-6,22,-6,8,"#514677");
      segment(ctx,-10,-4,22,-4,3,magnet.live?"#fff":magnet.charge>.5?"#ffbf39":"#69ffff");
      for(const x of [-10,18]) {
        segment(ctx,x,-6,x,-16,9,ink);
        segment(ctx,x,-6,x,-16,6,x<0?"#ff495d":"#259dff");
        segment(ctx,x,-15,x,-16,6,"#fcf9cb");
      }
      segment(ctx,2,-12,8,-12,4,"#f9cf5b");
    }
  }

  function leg(ctx,r, phase, length, bob, near, run, magnet) {
    const [x,y] = r.hip, size = r.width;
    // During contact, horizontal foot velocity exactly cancels the torso's
    // movement. On the return stroke roll off the toe and lead with the knee.
    const swing = Math.max(0,phase*2-1);
    const lift = Math.sin(Math.PI*swing);
    const side = (near ? -1 : 1)*size*.33;
    const footX = x + side + length*(phase < .5 ? .25-phase : -.25*Math.cos(Math.PI*swing));
    const footY = r.h - 2 - lift*r.h*(run ? .125 : .078);
    const scale = size/16;
    // A long, heavy boot cannot tip as far as a small one. Limit the
    // roll so its toe clears the ground before the knee comes through.
    const pitch = lift*(.24+.68*Math.cos(swing*Math.PI));
    const toeLimit = r.h*(run ? .083 : .039)/(21*scale);
    const ankle = footY - 11*scale;
    const hip = x + side, top = y+bob;
    const knee = (hip+footX)/2 + size*(.22 + lift*(run ? 1.2 : .82));
    const bend = (top+ankle)/2 - lift*size*.17;
    ctx.save();
    const palette=near ? r : r.shadow;
    segment(ctx,hip,top,knee,bend,size+4,ink);
    segment(ctx,knee,bend,footX,ankle,size*.78+4,ink);
    segment(ctx,knee,bend,footX,ankle,size*.78,palette.shin);
    segment(ctx,hip,top,knee,bend,size,palette.pants);
    segment(ctx,hip+size*.25,top,knee+size*.25,bend,size*.16,"#ffffff35");
    if (r.cuff) {
      ctx.save();
      ctx.translate(knee,bend);
      ctx.rotate(Math.atan2(hip-knee,bend-top));
      segment(ctx,-size*.45,0,size*.45,0,size*.39,ink);
      segment(ctx,-size*.44,0,size*.44,0,size*.22,palette.shin);
      ctx.restore();
    }
    ctx.translate(footX,footY);
    ctx.rotate(Math.min(pitch,lift*toeLimit));
    ctx.scale(scale,scale);
    boot(ctx,palette,magnet);
    ctx.restore();
  }

  function draw(name, image, cx, ground, w, h, dir, distance, run=false, crop=null, target=ctx, magnet=null) {
    paint(target,name,image,cx,ground,w,h,dir,distance,run,crop,magnet);
  }
  function paint(ctx,name,image,cx,ground,w,h,dir,distance,run,crop,magnet) {
    const r = rigs[name];
    const stride = run ? .84 : .59;
    const cycles = distance/(w*stride*r.h/r.w);
    const phase = cycles-Math.floor(cycles);
    const bob = Math.cos(phase*2*turn)*r.h*(run ? .021 : .013);
    ctx.save();
    ctx.translate(cx,ground);
    ctx.scale(dir*w/r.w,h/r.h);
    ctx.translate(-r.w/2,-r.h);
    ctx.lineJoin=ctx.lineCap="round";
    if (r.coat) {
      const xOfCoat = name==="alarm" ? 98 : 70;
      ctx.fillStyle="#513851";
      ctx.beginPath();ctx.ellipse(xOfCoat,193,49,18,0,0,turn);ctx.fill();
    }
    leg(ctx,r,phase,r.h*stride,bob,false,run,magnet);
    leg(ctx,r,(phase+.5)%1,r.h*stride,bob,true,run,magnet);
    // Lava Cave supplies its own hand-animated panic gesture.
    if (!image) { ctx.restore(); return; }
    const [x,y] = r.hip;
    ctx.translate(x,y+bob);
    if(magnet?.live) {
      ctx.translate(0,-7-6*Math.sin(magnet.age*2));
      ctx.rotate(.109*Math.sin(magnet.age*1.8));
      ctx.scale(1,1.07);
    } else ctx.rotate((run ? .047 : .008)+Math.sin(phase*turn)*.032);
    ctx.translate(-x,-y);
    ctx.clip(r.clip);
    if (crop) ctx.drawImage(image,...crop,0,0,r.w,r.h);
    else ctx.drawImage(image,0,0,r.w,r.h);
    if (name==="explorer") {
      // Paint the scowl inside the visor so it follows the head bob.
      segment(ctx,118,49,140,58,6,ink);
      segment(ctx,153,56,162,49,5,ink);
      ctx.fillStyle="#853622";
      ctx.beginPath();ctx.ellipse(146,90,15,10,0,0,turn);ctx.fill();
      segment(ctx,138,92,145,87,7,ink);
      segment(ctx,145,87,156,88,7,ink);
      segment(ctx,144,88,155,88,2.5,"#fff2be");
      segment(ctx,126,10,133,10,12,"#ff3535");
      segment(ctx,127,8,131,8,4,"#ffedb3");
    }
    ctx.restore();
  }

  // The authored wake, wind-up, throw, stumble and airborne poses still own
  // those actions. Moving on a lift alone doesn't count as walking.
  function guard(b,cx,y,w,h,target=ctx) {
    if (!b.stepSpeed || b.downwardForce || b.ledge || b.ledgeRest) return false;
    let name=b.kind.sprite, index=0;
    if (name==="rookie") {
      if (b.pose===2 || b.pose===3) return false;
      if (b.searching) {name="search";index=6;}
      else if (b.pose===4 || b.pose===5) {name="dash";index=4;}
      else index=1;
    } else if (name==="sleeper") {
      if (b.pose<3) return false;
      index=3;
    } else if (name!=="caveWarden") return false;
    if (!b.right[index]?.naturalWidth) return false;
    draw(name,b.right[index],cx,y,w,h,b.facing,b.travel,name==="sleeper" || name==="dash",null,target);
    return true;
  }
  return {advance,draw,guard};
})();
