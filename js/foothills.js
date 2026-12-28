// Three side paths before the fork. Each visitor has their own way across.
(()=>{
  const {add,local,path,shade,glow,star,oval,stamp,crop,wash,burst,bump}=Trails;
  const {sin,cos,PI,abs}=Math;
  function ripples(s,hot) {
    for(let j=0;j<3;j++){
      ctx.beginPath();ctx.moveTo(-5,680);
      for(let x=-5;x<VIEW_W+10;x+=7){
        const u=x+s.camera*.65;
        ctx.lineTo(x,622+19*j+6*sin(u*.022+j+s.t/24)+3*sin(u*.056-s.t/17));
      }
      ctx.lineTo(VIEW_W+10,680);
      ctx.fillStyle=hot?["#ffce40","#fc7616","#cd392b"][j]:["#5ccbe6","#2982bd","#2950a2"][j];
      ctx.fill();ctx.strokeStyle=hot?"#fff788":"#b1faff";ctx.lineWidth=3;ctx.stroke();
    }
  }
  function arrive(s,b) {
    if(!b.i || s.marks.has(b.i)) return;
    s.marks.add(b.i);
    burst(s,s.x,b.y-12,"#fff2a0",10);
    playEffect("art/cloud/bell"+((b.i-1)%7)+".mp3");
  }
  function flower(x,y,t) {
    local(x,y,()=>{
      path("M0 0Q-6 -10 0 -23M-2 -7Q11 -20 10 -13Q10 -7 -2 -7","#7ebe65","#36694c");
      for(let i=0;i<5;i++) oval(7*cos(i*1.257),7*sin(i*1.257)-23,6,6,"#fff8e1");
      oval(0,-23,5,5,"#ff9c25");
    },.18*sin(x+t/20));
  }
  add("meadow",{
    gate:[5250,454],ready:()=>shared.meadow.scene==="run",
    decks:[[170,483,350,"rest"],[477,409,211,"swing",33,206],[785,348,198,"swing",40,234],
      [1100,405,235,"rest"],[1410,358,178,"swing",51,170],[1710,290,190,"swing",39,200],
      [2020,370,184,"swing",50,193],[2350,420,401,"rest"]],
    land:arrive,
    background(s) {
      crop(artImage,s.camera);
      const a=shared.meadow.art;
      for(let i=0;i<6;i++){
        const tree=a.trees[i%2],w=399+i%3*130;
        ctx.drawImage(tree,i*387-235-s.camera*.48,750-w*tree.height/tree.width,w,w*tree.height/tree.width);
      }
      wash(shade(410,265,"#fff1cf00","#ffd88873","#496448"));
    },
    paint(s,b) {
      const a=shared.meadow.art, x=b.x-b.w/2;
      if(b.type==="swing"){
        for(const d of [-1,1]) local(b.x+d*b.w*.35,b.y,()=>{
          const cable="M0 16L"+(b.base-b.x)+" -580";
          path(cable,null,"#5e4225",8);path(cable,null,"#cdad68",4);
          for(let i=0;i<5;i++) local((b.base-b.x)*i/9,-64*i-31,()=>{
            path("M0 0Q-6 -16 28 -13Q14 4 0 0","#a8c14c","#486540");
          },sin(i+s.t/38)*.4);
        });
        ctx.drawImage(a.ground[1],x-4,b.y-25,b.w+8,94);
      } else ctx.drawImage(a.ground[0],x-5,b.y-47,b.w+10,308);
      if(s.marks.has(b.i) || !b.i) for(let j=0;j<4;j++) flower(x+19+26*j,b.y+3,s.t);
    },
    world(s) {
      const p=shared.meadow.art.tyla[2+(s.t>>3)%2], x=Math.min(s.end-50,s.x+166+25*cos(s.t/26));
      ctx.drawImage(p,x-45,142+27*sin(s.t/23),96,96*p.height/p.width);
    }
  });

  const vents=[[944,0],[1957,104],[2655,32]];
  const jet=(t,delay)=>Math.pow(Math.max(0,sin((t+delay)*PI/88)),1.8);
  add("volcano",{
    gate:[2390,475],ready:()=>!shared.volcano.scene&&!shared.volcano.trip&&shared.volcano.herdDone,
    files:{stone:"cave/basalt"},
    decks:[[171,474,356,"rest"],[503,417,198,"lift",38,191],[786,392,168,"lift",36,185],
      [1113,437,222,"rest"],[1450,387,178,"lift",48,225],[1785,424,198,"lift",63,214],
      [2125,465,242,"rest"],[2470,409,192,"lift",52,230],[2846,455,376,"rest"]],
    land:arrive,
    step(s){
      for(const [x,dt] of vents) if(abs(x-s.x)<40 && s.y>630-447*jet(s.t,dt)) bump(s);
    },
    background(s){
      crop(artImage,s.camera);wash(shade(160,515,"#510b372e","#c3393044","#ff8c27"));
      ripples(s,true);
    },
    paint(s,b){
      if(b.type==="lift"){
        glow(b.x,b.y+102,165,"255,75,23");
        for(let i=0;i<12;i++){
          const f=frac(s.t/49+i*.42);
          star(b.x+64*sin(i*89),650-(630-b.y)*f,7,"#ffe683",1-f);
        }
      }
      stamp(s.art.stone,[8,65,756,214],b.x,b.y+97,b.w,108);
      if(b.i===3 || b.i===8) Volcano.calf(b.x-32,b.y,s.t,abs(s.x-b.x)<140?1:0);
    },
    world(s){
      for(const [x,dt] of vents) {
        const h=jet(s.t,dt)*447;
        glow(x,628-h,86,"255,90,18");
        local(x,630,()=>{
          for(const [width,color] of [[57,"#ff5c17"],[45,"#ffcc35"],[20,"#fffa9a"]]){
            ctx.beginPath();ctx.moveTo(0,0);
            for(let i=0;i<=h;i+=7)ctx.lineTo(5*sin(s.t*.29+i*.029),-i);
            ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
          }
          for(let i=0;i<11;i++){
            const f=frac(i*.39+s.t/43);
            oval(46*sin(i)*f,-h-121*f*(1-f),5*(1-f),9*(1-f),"#ffdd5b");
          }
        });
      }
    }
  });

  add("ice",{
    gate:[-5710,-1065],ready:()=>!shared.glacier.event&&!shared.glacier.scene,
    glide:true,speed:7.2,
    decks:[[182,345,369,"rest"],[569,398,219,"floe"],[977,462,218,"floe"],[1370,418,265,"rest"],
      [1755,359,205,"swing",32,216],[2136,407,211,"floe"],[2536,469,200,"floe"],
      [2915,417,189,"swing",42,186],[3320,371,397,"rest"]],
    land(s,b){arrive(s,b);if(b.type==="floe") b.crack=s.t;},
    move(s,b) {if(b.crack) {const t=s.t-b.crack;b.off=t>=52 && t<209;if(t>=209)b.crack=0;}},
    background(s){
      crop(artImage,s.camera);
      wash(shade(0,675,"#311d7496","#ffd1fb28","#1c69aa"));
      ripples(s,false);
    },
    paint(s,b){
      local(b.x,b.y,()=>{
        const r=b.w*.5;
        if(b.type==="rest"){
          stamp(shared.glacier.spruce,[102,42,480,625],-r+63,5,161);
          IceWorld.chick(r-54,1,s.t,abs(s.x-b.x)<119?1:0);
        }
        ctx.scale(r/100,1);
        path("M-100 2L95 0L100 33L53 75L13 103L-51 84L-96 47Z",shade(0,103,"#9cfaff","#409deb","#504699"),"#274684",4);
        path("M-100 8L-56 75L-30 25L12 93L64 17L83 43L91 7","#bdfcff6e");
        path("M-100 6Q-111 -7 -58 -5Q-12 -15 42 -6Q101 -10 100 5Q90 24 62 12Q50 34 13 15Q-83 28 -100 6","#f7feff","#98dcff",3);
        if(b.type==="floe")path("M-17 -4L-7 10L-17 19L-6 39L-11 62M-6 39L19 36L35 16",null,b.crack?"#262966":"#6eaee0",b.crack?2+(s.t-b.crack)/10:2);
      });
    }
  });
})();
