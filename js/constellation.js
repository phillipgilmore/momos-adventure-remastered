// An echo in the geode, and the same spirit above the jungle.
// Draw from the hooves up. The neck bows independently of the weight
// shift, with a slight delay in the mane and little stars in the tail.
const Constellation=(()=>{
  const {sin,cos,PI}=Math, ink="#301452",rim="#afefff";
  function shape(d,fill,stroke=ink,w=4) {
    const p=new Path2D(d);
    if(fill){ctx.fillStyle=fill;ctx.fill(p);}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke(p);}
  }
  function shade(y,h,...colors) {
    const g=ctx.createLinearGradient(0,y,0,h);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function gleam(x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    shape("M0 -1 Q.08 -.11 .76 0 Q.08 .08 0 1 Q-.07 .11 -.76 0 Q-.09 -.08 0 -1","#fff",null);
    ctx.restore();
  }
  function stars(points,phase) {
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.lineWidth=1;ctx.strokeStyle="#9fffffd4";ctx.stroke();
    for(const [i,[x,y]] of points.entries()) gleam(x,y,3+2*sin(phase+i));
  }
  function zebra(x,y,width,{dir=1,young=false,bow=0,leap=0,pillow=false,alpha=1,time=tickCount}={}) {
    if(alpha<=0) return;
    const t=time/19, scale=width/222;
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);ctx.scale(dir*scale,scale);
    ctx.lineCap=ctx.lineJoin="round";
    if(pillow) {
      // This is the same gesture as Momo's. Keep the legs sticking out
      // on either side of the flattened body with the eyes squeezed shut.
      ctx.scale(1,.73);
      ctx.translate(0,27);
      bow=.88;
    }
    const sheen=shade(-115,1,"#fff","#8de9ff","#9e8bf5","#613da9");
    const stripe=shade(-105,-38,"#2f226d","#54318c","#317cba");
    const sky=shade(-144,0,"#683598","#29215f","#184d8c","#72fbef");
    // Three long ribbons, like the tails of the guardian.
    ctx.save();ctx.translate(-53,-75);ctx.rotate(.11*sin(t)-.37*leap);
    shape("M-2 -7 C-49 -34 -33 40 -72 34 C-50 52 -33 34 -30 28 Q-35 48 -55 51 C-7 75 -24 -3 4 6Z",sky,rim,3);
    shape("M-5 -2 C-37 -13 -20 43 -52 51 Q-24 45 -22 14 Q-18 0 -5 -2","#65f8ff",null);
    stars([[-22,6],[-29,21],[-51,34]],t);
    ctx.restore();
    function leg(x,y,angle,far) {
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      shape("M-13 -10 Q-21 8 -9 24 L-11 54 Q-9 60 12 56 L9 29 Q14 7 12 -9Z",far?"#7167ce":sheen);
      shape("M-11 42 Q0 47 11 42 L13 54 Q9 59 -11 56Z","#32205d",ink,3);
      shape("M-10 23 L9 28 L9 32 L-10 30Z",stripe,null);
      shape("M-7 48 L5 49",null,"#aa8aff",2);
      ctx.restore();
    }
    if(pillow) {
      leg(-43,-51,1.4,true);leg(43,-51,-1.4,true);
      leg(-38,-46,1.46,false);leg(34,-46,-1.46,false);
    } else {
      leg(-18,-57,.12+leap*.98,true);
      leg(43,-57,.07-.83*leap,true);
      leg(-47,-57,.99*leap,false);
      leg(22,-57,-.08-1.39*leap-.25*bow,false);
    }
    ctx.translate(0,bow*7+sin(t)*1.3);
    shape("M-62 -58 Q-65 -103 -14 -95 Q34 -89 43 -111 Q73 -70 44 -46 Q19 -24 -30 -36 Q-64 -35 -62 -58Z",sheen);
    shape("M-59 -61 Q-54 -84 -39 -88 Q-51 -70 -43 -47 Q-53 -54 -59 -61 M-41 -92 Q-24 -86 -23 -47 Q-38 -70 -41 -92 M-18 -94 Q-11 -62 6 -42 Q1 -54 -2 -93 M7 -93 Q10 -71 29 -61 L19 -97Z",stripe,null);
    shape("M-48 -86 Q-30 -97 -6 -91",null,"white",3);
    ctx.save();ctx.translate(28,-72);ctx.rotate(.86*bow-.14*leap);
    if(young) ctx.scale(.9,.86);
    const pearls=shade(-110,28,"#fefaff","#ecf6ff","#92e6ff","#9971e6");
    shape("M-14 18 Q-8 -5 -11 -32 L-4 -73 L39 -68 Q23 -20 31 2 Q29 29 -14 18Z",pearls);
    shape("M-10 -27 L26 -13 Q10 -11 -9 -17 M-9 -9 L30 3 Q5 4 -9 1Z",stripe,null);
    // Cut-glass locks framing a deep blue star field.
    ctx.save();ctx.rotate(.042*sin(t-.55));
    shape("M22 -67 C-20 -137 -48 -54 -118 -82 C-110 -55 -84 -44 -51 -50 Q-96 -23 -132 -35 C-107 -4 -64 -3 -40 -20 Q-49 -5 -78 4 Q-8 25 2 -40Z",sky,rim,4);
    shape("M1 -66 Q-58 -34 -109 -74 Q-72 -55 -25 -77Z M-17 -47 Q-83 -1 -121 -30 L-77 -25Z","#9c82fa",null);
    shape("M-5 -59 Q-65 -7 -115 -26 Q-57 -4 -35 -37 L-64 -8 Q-16 -18 -5 -59","#46dedf",null);
    stars([[-101,-64],[-76,-59],[-57,-67],[-34,-57],[-19,-70]],t);
    stars([[-91,-19],[-65,-24],[-56,-16],[-32,-31],[-44,-7]],t+1);
    ctx.restore();
    shape("M-16 -15 Q5 12 30 -8 L33 3 Q9 26 -16 -5Z","#402064",rim,2.5);
    Crown.prism(ctx,12,11,12,.21);
    ctx.translate(24,-57);ctx.rotate(.055*sin(t+.65)-.18*bow);
    if(young)ctx.scale(1.13,1.13);
    // Ears, cheeks, muzzle and forehead stripes.
    shape("M9 -25 Q5 -53 24 -59 Q39 -32 26 -21 M-13 -26 Q-42 -62 -55 -49 Q-55 -14 -26 -8Z",pearls);
    shape("M-28 -16 Q-45 -19 -48 -42 Q-31 -39 -28 -16","#ef8ac9",null);
    shape("M-36 -6 Q-35 -38 1 -40 Q29 -41 37 -3 L52 13 Q56 32 35 37 L10 35 Q-38 37 -36 -6Z",pearls);
    shape("M-35 -13 Q-21 -2 -5 -7 Q-22 -17 -29 -26 M-36 0 Q-21 11 -7 6 L-35 -7 M-30 18 Q-21 23 -3 16 Q-25 18 -34 8 M-7 -40 L10 -17 L15 -38 M20 -34 L22 -17 L28 -27Z",stripe,null);
    shape("M10 12 Q27 -3 47 7 Q66 18 49 34 Q28 48 9 32 Q0 21 10 12Z",shade(5,39,"#f9ebff","#da91df","#9d70ee"),ink,3);
    shape("M27 16 l2 1 M48 14 l2 1 M22 25 Q31 35 45 24",null,ink,3.2);
    if(bow>.28 || cos(t*.76)>.987) {
      shape("M-7 -1 Q5 13 17 -1 M-1 4 L-6 7 M26 -3 Q32 4 36 -1",null,ink,4);
    } else {
      shape("M-9 0 C-9 -22 17 -22 17 -1 Q17 11 5 10 Q-6 10 -9 0Z","#fff",ink,3);
      shape("M1 -2 C1 -18 16 -17 16 -2 Q14 10 7 8 Q1 7 1 -2Z","#292056",null);
      shape("M-16 -14 Q-8 -10 -6 -11 Q2 -21 13 -12 M27 -4 Q29 -14 33 -5",null,ink,4);
      gleam(7,-7,5);
    }
    shape("M-34 -24 Q-3 -40 29 -26",null,ink,8);
    shape("M-34 -24 Q-3 -40 29 -26",null,rim,4);
    Crown.prism(ctx,-9,-41,14,-.69,true);Crown.prism(ctx,11,-47,21,.06);
    gleam(7,-56,5+2*sin(t));
    ctx.restore();ctx.restore();
  }
  return {zebra,stars};
})();
