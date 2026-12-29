// The secret route remembers Mom. Players arriving from the upper fork
// can make the same discoveries in Sea and Jungle on their own.
(()=>{
  const {add,local,path,shade,glow,star,oval,stamp,crop,wash,ease,lerp,burst,bump,direction}=Trails;
  const {sin,cos,PI,abs,hypot}=Math;
  const family={mum:"leaf/mother",lost:"meadow/lost"};
  function scene(s,name) {
    s.age=0;s.scene=name;
    playEffect(name==="memory"?"art/cloud/chorus.mp3":"art/cloud/twinkle.mp3");
  }
  function notice(s) {
    if(s.noticed) return;
    s.noticed=true;burst(s,s.x,s.y-49);
    if(shared.crown.lower) scene(s,"memory");
  }
  function puzzle(s) {
    if(s.puzzled && s.t-s.puzzled<75) local(s.x+37,s.y-102+4*sin(s.t*.12),()=>{
      const q="M-11 -9C-12 -30 22 -24 9 -7Q0 -2 0 4M0 15V16";
      path(q,null,"#431433",11);path(q,null,"#ffdf63",6);
    });
  }
  const lesson={
    start(s){s.safe=[s.x,s.y];if(shared.crown.lower) scene(s,"wish");},
    restore(s){s.puzzled=s.t;},
    story(s) {
      if(++s.age>=(s.scene==="memory"?232:182)) {
        if(s.scene==="memory") s.proud=s.t;
        s.scene=null;
      }
    },
    front(s){
      puzzle(s);
      if(s.proud && s.t-s.proud<76) PictureCue.heart(s.x+27,s.y-100-16*sin((s.t-s.proud)/23),17);
    },
    vision(s){
      const memory=s.scene==="memory";
      Meadow.revelations.thought(s,(s,t)=>{
        const u=ease(t,54,memory?173:139);
        const hide=memory && u>.27 && u<.79 && levelId!=="sea";
        const kid=(x,y,joy=false)=>stamp(s.art.lost,joy?[21,48,585,460]:[673,645,545,579],x,y,joy?119:95);
        if(memory){
          const drift=levelId==="sea"?175*u:0;
          local(-71+drift,95-62*sin(u*PI),()=>{
            ctx.scale(-1,1);
            stamp(s.art.mum,hide?[625,866,621,287]:[89,0,482,612],0,0,hide?187:145);
          },-.1*sin(u*PI));
          kid(-201+drift,95-26*u,u>.76);
          if(u>.78) PictureCue.heart(-158+drift,-41,18*ease(u,.78,1));
        } else {
          const leap=sin(PI*u);
          kid(-164+289*u,84-124*leap,true);
        }
        if(levelId==="lavaCave"){
          for(let i=0;i<3;i++) {
            const awake=memory && u>.24+.15*i;
            const x=64+84*i, y=97-(awake?30*i:0);
            cap(x,y,94,awake);
            if(awake) moth(x,y-47,81,t);
          }
        } else if(levelId==="underwaterCave"){
          jelly(s,143+23*sin(t*.06),-10,163,hide);
          if(!memory) star(110,-4,20+sin(t/9)*8);
        } else {
          turtle(memory?116+128*u:141,36-152*sin(PI*u),103,t);
          for(let i=0;i<16;i++) star(47+147*sin(i*1.2+t/34),86-140*frac(i*.38+t/90),6,"#b0ffed");
        }
      },21,memory?203:153,{kind:s.scene,x:539,y:227,tail:clamp(s.x-s.camera+50,190,741),size:.94,
        backdrop:()=>{ctx.fillStyle=memory?"#14307039":"#ff9eaa4a";ctx.fillRect(-360,-200,720,400);}});
    }
  };

  function moth(x,y,w,t){
    stamp(shared.cavern.wild,sin(t*.23)>0?[92,623,558,360]:[850,684,550,310],x,y+sin(t*.081)*7,w);
    glow(x,y-12,w,"255,171,46",.47);
  }
  function cap(x,y,w,awake) {
    if(awake) glow(x,y,w*.83,"255,140,50",.48);
    stamp(shared.cavern.stone,[788,707,716,291],x,y+w*.33,w*1.08,w*.37);
  }
  add("lavaCave",{
    ...lesson,limit:631,files:family,gate:[10080,522],ready:()=>!Cavern.scripted(),
    decks:[[180,487,370,"rest"],[505,401,185],[830,326,167],[1152,386,240,"rest"],
      [1460,294,184],[1763,369,162],[2094,449,181],[2445,381,388,"rest"]],
    move(s,b) {
      if(b.type==="rest") return;
      const from=b.i<3?0:3;
      const at=s.decks[from].wake;
      const f=at?ease(s.t-at-(b.i-from-1)*17,0,26):0;
      b.y=b.top+450*(1-f);b.off=!f;
    },
    step(s) {
      const b=s.floor;
      if(b?.type==="rest" && s.low>=14 && !b.wake){
        b.wake=s.t;burst(s,b.x,b.y-9);playEffect("art/cave/chime.mp3");
      }
    },
    land(s,b) {
      if(b.i===3) notice(s);
      if(!b.type) {burst(s,s.x,s.y,"#faff9b",9);playEffect("art/cave/bounce.mp3");}
    },
    background(s) {
      crop(artImage,s.camera,[0,343,1536,333]);
      wash(shade(0,675,"#15082536","#140c3061","#ff661486"));
    },
    paint(s,b){
      if(!b.type) {
        local(b.x,b.y,()=>path("M-18 24Q19 120 -11 218L-8 402H18Q8 310 24 202T16 24Z",shade(23,300,"#f39e46","#7e2d43","#211237")));
        return cap(b.x,b.y,b.w,true);
      }
      stamp(shared.cavern.stone,[8,65,756,214],b.x,b.y+118,b.w,131);
      if(b.i===7) return;
      const x=b.x+42;
      oval(x,b.y,39,7,"#ffb248");
      const close=abs(s.x-x)<169;
      moth(x,b.y-16-(close?38*(1+cos(s.t/21)):80),72,s.t);
      if(!b.wake) glow(x,b.y,109,"255,177,39",.64+.23*sin(s.t/24));
    },
    world(s){
      for(const b of s.decks) if(b.off) {
        glow(b.x,617,97,"255,146,45",.48);moth(b.x,617,62,s.t+b.i*17);
      }
      for(let i=0;i<VIEW_W/45+5;i++){
        const x=Math.floor(s.camera/45)*45+i*45-45;
        const y=667+6*sin(x*.024+s.t/17);
        oval(x,y,65,41,"#ffe071");
      }
      ctx.fillStyle=shade(620,55,"#ffac3900","#ff6611","#e8370c");ctx.fillRect(s.camera,620,VIEW_W,55);
    }
  });

  // In the deep, fold up to coast through a shoal. In the shallows,
  // swim through the little turtle's bubble rings before they drift away.
  function swim(s) {
    const dir=direction();
    if(dir) s.dir=dir;
    s.low=keys.down?s.low+1:0;
    const tuck=s.r.deep && s.low;
    s.vx=toward(s.vx,dir*(tuck?2.7:4.8),.43);
    s.vy=toward(s.vy,keys.up?-4.2:tuck?0:keys.down?4.2:.55,.41);
    s.x=clamp(s.x+s.vx,31,s.end+22);
    s.y=clamp(s.y+s.vy,96,585);
    if(!s.r.deep) s.low=0;
    if(s.t%8===0) burst(s,s.x-s.dir*28,s.y-21,"#d2ffff",1);
  }
  function jelly(s,x,y,w,quiet) {
    glow(x,y,w*.92,quiet?"55,252,209":"254,63,130",.67);
    local(x,y,()=>{
      if(quiet) ctx.globalAlpha*=.39;
      stamp(s.art.jellies,[sin(s.t/14+x)>0?0:512,1024,512,512],0,w*.59,w);
    },.12*sin(s.t*.06+x));
  }
  function benthos(s){
    const deep=s.r.deep;
    if(deep) crop(artImage,s.camera,[0,514,1536,504]);
    else crop(shared.sea.art.lagoon,s.camera);
    wash(shade(0,675,"#00538406","#0318440e","#020c365d"));
    for(let i=0;i<16;i++){
      const x=i*174-71-s.camera*.69,w=176+45*sin(i);
      if(x< -152 || x>VIEW_W+150) continue;
      stamp(s.art.coral,deep?[512*(i%3),2,508,505]:[627*(i%2),627*(i%3?1:0),625,625],x,750,w);
    }
    for(let i=0;i<39;i++){
      const x=VIEW_W*frac(chance(i*8)-s.camera*.00073)+8*sin(s.t/32+i),y=675*frac(i*.654-s.t/240);
      ctx.strokeStyle="#bafaff75";ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(x,y,3+i%7,0,2*PI);ctx.stroke();
    }
  }
  const shoals=[[641,335],[1230,189],[1687,460],[2150,246],[2660,415]];
  add("underwaterCave",{
    ...lesson,deep:true,gate:[4380,510],ready:()=>!Deep.scripted(),swim,
    files:{...family,jellies:"deep/lanterns",coral:"deep/reef"},
    end:3100,exitY:389,background:benthos,
    step(s) {
      for(const [x,y] of shoals) {
        if(abs(s.x-x)<65 && (!s.low || abs(s.y-y)>106)) {bump(s);return;}
        if(s.x>x+75 && !s.marks.has(x)) {
          s.marks.add(x);s.safe=[s.x,s.y];notice(s);
          playEffect("art/deep/answer.mp3");
        }
      }
    },
    world(s){
      for(const [x,y] of shoals) {
        if(abs(x-s.camera-VIEW_W/2)>VIEW_W/2+163) continue;
        const calm=s.low||s.marks.has(x);
        for(const d of [-1,1]) {
          const top=y-25+d*149;
          for(let i=0;i<3;i++) jelly(s,x+13*cos(i+s.t*.04),top+d*i*134+8*sin(s.t/16+i),168,false);
        }
        jelly(s,x,y-18,124,calm);
        if(calm) for(let i=0;i<12;i++) star(x+65*cos(i*.524),y-22+79*sin(i*.524),5,"#8ffff7");
      }
    }
  });
  function turtle(x,y,w,t,tilt=0){
    // Anchor the shell at its centre across the two different flipper poses.
    const frame=sin(t/11)>0?[676,700,560,445]:[33,696,573,390];
    const h=w*frame[3]/frame[2];
    local(x,y,()=>stamp(shared.sea.art.turtles,frame,0,h/2,w,h),tilt);
  }
  // The arms stay planted through the bow. Then a single jet carries
  // the keeper off the door, leaving a trail of little bubbles.
  function guardian(x,y) {
    const s=shared.sea,k=s.keeper,t=tickCount,a=k.age;
    const slide=ease(a,26,61),jet=sin(PI*slide),bow=sin(PI*ease(a,0,31));
    const dx=174*slide,dy=s.bed[k.x+Math.round(dx)]-s.bed[k.x];
    const ink="#341844",deep="#662778",light="#ffe3a3",happy=a>0;
    const arm=shade(-95,102,"#ffa97d","#f85879","#ad397e","#692b79");
    const shell=shade(-154,121,"#ffcc8b","#ff7669","#eb4269","#9a2963");
    const tilt=sin(t*.055)*.04-.28*bow+.18*jet;
    const bob=3*sin(t*.076)+18*bow-6*ease(k.bow,0,23)*(1-ease(a,0,8));
    local(x+dx,y+dy,()=>{
      oval(0,-2,89-25*jet,11,"#53206055");
      if(a>24 && a<96) for(let i=0;i<12;i++){
        const f=ease(a,24+i*2,68+i*2);
        const u=-dx+f*98+18*sin(i*72+t*.08),v=-23-f*117;
        oval(u,v,3+i%5,3+i%5,"#78fffd88");oval(u-2,v-2,1.6,1.6,"#fff");
      }
      ctx.translate(0,-51*jet);
      for(const side of [-1,1]) local(0,0,()=>{
        ctx.scale(side,1);
        // A raised curl, two side arms and a pair of little folded hands.
        const lift=sin(t*.08+side)*5+jet*23-bow*19;
        local(39,-51,()=>{
          const curl="M-13 18 Q21 38 39 7 C58 -24 30 -45 51 -49 C67 -53 72 -27 58 -28 Q43 -29 53 -39 Q45 -36 48 -28 C57 -9 83 -23 74 -44 C61 -74 24 -66 24 -35 C28 5 7 3 -4 -4Z";
          path(curl,shade(-60,95,"#ff997c","#ed4571",deep),ink,3);
          path("M9 17Q38 13 34 -26Q32 -60 60 -55",null,"#ffb596",4);
          for(let j=0;j<5;j++)oval(41-j*j*.74,-27+j*9,3,3.5,light);
        },lift*.015);
        path("M10 -54Q49 -51 77 -31Q97 -13 106 -29Q119 -51 120 -25Q112 15 62 -6L15 -24Z",arm,ink,3);
        path("M78 -15Q104 1 115 -23",null,"#ffb793",5);
        path("M10 -46C65 -54 55 -8 89 -16 Q102 -21 96 -9 C76 12 45 0 36 -10L9 -16Z",arm,ink,3);
        for(let j=0;j<4;j++)oval(57+j*10,-9+3*sin(j),3,2,light);
        local(18,-29,()=>{
          path("M-24 -16 C25 -35 23 -1 43 17 Q30 35 6 24 Q-15 14 -20 -4Z",arm,ink,3);
          path("M1 8Q17 31 37 19",null,"#ff9f93",4);
          oval(16,0,4,3,light);
        },.09*sin(t/10+side)-.25*jet);
      });
      local(-10*bow,bob,()=>{
        path("M-56 -78 C-79 -177 63 -180 59 -97 C59 -74 48 -64 54 -43 Q40 -16 0 -23 Q-44 -18 -57 -47Q-51 -69 -56 -78Z",shell,ink,3.4);
        path("M-49 -109 Q-37 -147 5 -143Q-21 -137 -30 -122T-49 -109","#ffefd3b3");
        oval(-45,-100,3,5,"#fff8d4");
        for(const d of [-1,1]) local(0,0,()=>{
          ctx.scale(d,1);
          for(let j=0;j<4;j++)oval(12+j*11,-108+sin(j*.99)*8,5-j*.75,5-j*.75,"#ffde8c");
          oval(23,-64,24,26,deep);
          oval(23,-66,22,24,"#fff6bf");
          if(bow>.55 || t%189<5) {
            path("M10 -62Q23 -78 36 -62",null,ink,5);
          } else {
            local(22-d*5,-64,()=>{
              oval(0,0,15,20,ink);oval(0,1,13,17,happy?"#169694":"#de6e25");
              oval(0,-2,11,15,"#251334");oval(-5*d,-10,5,5,"#fff");oval(5*d,5,2.6,2.6,"#fffcf1");
            });
          }
          if(!happy) {
            path("M-1 -92Q26 -92 44 -97L48 -87Q21 -71 -1 -66",shell);
            path("M2 -67Q29 -74 43 -90",null,ink,6);
          } else path("M11 -92Q25 -104 35 -92",null,ink,4);
          oval(39,-42,9,4,happy?"#ffb999":"#ff8b81");
        });
        if(happy) {
          path("M-13 -41 Q0 -37 13 -41 Q1 -15 -13 -41",ink,ink,2);
          oval(0,-34,5,2.6,"#ff8297");
        } else {
          oval(0,-44,13,11,"#751f57");oval(0,-45,11,9,"#ff946b");
          oval(0,-44,6,5,ink);oval(-4,-51,4,1.5,"#ffefbd");
        }
      },tilt);
      if(happy) PictureCue.heart(-44,-165-jet*7,15,ease(a,1,12)*(1-ease(a,69,94)));
    });
  }
  const hoops=[[538,356,84],[989,195,91],[1435,427,81],[1830,244,108],[2278,392,116],[2750,288,125]];
  const ringY=([x,y,r],t)=>y+r*sin(t/63+x);
  add("sea",{
    ...lesson,swim,guardian,
    start(s){
      lesson.start(s);
      s.child={x:s.x+131,y:ringY(hoops[0],s.t)-15,vx:0,vy:0};
    },
    guide(s){
      // Clearing a hoop changes the destination, never the swimmer's pose.
      // Keep following the moving lane even during the memory and retries.
      const c=s.child,h=hoops[s.marks.size];
      const x=Math.min(s.end-48,s.x+158),y=h?ringY(h,s.t)-15:s.r.exitY-34;
      c.vx=lerp(c.vx,clamp((x-c.x)*.15,-7,7),.22);
      c.vy=lerp(c.vy,clamp((y-c.y)*.12,-7.5,7.5),.20);
      c.x+=c.vx;c.y+=c.vy;
    },
    get gate(){ const x=level.rescue.grotto;return [x,shared.sea.bed[x]]; },
    ready:()=>shared.sea.captured && !shared.sea.scene,
    open:()=>shared.sea.keeper.age>=62,
    files:{...family,coral:"sea/reef"},end:3130,exitY:383,background:benthos,
    step(s){
      for(const h of hoops){
        const [x]=h,y=ringY(h,s.t);
        if(s.marks.has(x) || s.x<x) continue;
        if(abs(s.y-y)>80) {bump(s);return;}
        burst(s,x,y-10,"#84faff");s.marks.add(x);s.safe=[x+111,y];
        playEffect("art/deep/note"+((s.marks.size-1)%3)+".mp3");
        if(s.marks.size===2) notice(s);
      }
    },
    world(s){
      for(const h of hoops){
        const [x]=h;
        if(abs(x-s.camera-VIEW_W/2)>VIEW_W/2+179 || s.marks.has(x)) continue;
        const y=ringY(h,s.t)-25;
        for(let i=0;i<26;i++){
          const a=i*2*PI/26+s.t/42;
          const u=x+55*cos(a),v=y+97*sin(a);
          oval(u,v,7,8,"#c5fffeb3");star(u,v,5,"#fff");
        }
        glow(x,y,119,"101,251,234",.39);
      }
      const c=s.child;
      turtle(c.x,c.y,89,s.t,.056*c.vy);
    }
  });

  // The stranger who stands tall in front of the last sentinel has learned
  // when to let herself be seen. Each bowed tiger mirrors a different act.
  const vows=["rest","bow","bow","rest","rise","bow","rise","rest"];
  add("jungle",{
    gate:[3780,1190],ready:()=>shared.jungle.phase==="walk",
    decks:vows.map((v,i)=>[170+317*i,[480,405,325,361,285,357,436,371][i],i===0||i===7?363:206,v]),
    step(s) {
      const b=s.floor;
      if(!b || b.type==="rest" || s.marks.has(b.i)) return;
      const echo=b.type==="bow"?s.low:!s.low && abs(s.vx)<.1;
      b.still=echo?(b.still||0)+1:0;
      if(b.still===19) {
        s.marks.add(b.i);burst(s,b.x,b.y-18,"#99fcff");playEffect("art/cloud/bell"+(b.i-1)+".mp3");
      }
    },
    land(s,b) { b.still=0; },
    move(s,b) {
      const prev=s.decks[b.i-1];
      b.off=prev && prev.type!=="rest" && !s.marks.has(prev.i);
    },
    background(s) {
      crop(artImage,s.camera);wash(shade(0,675,"#12033333","#300d6e44","#061039c9"));
    },
    paint(s,b) {
      const art=shared.jungle.art;
      stamp(art.plants,b.i%2?[1,140,614,400]:[637,125,617,429],b.x,b.y+b.w*.61,b.w);
      if(b.type==="rest") return;
      const bowed=b.type==="bow";
      const greet=s.marks.has(b.i);
      const y=b.y-54+sin(s.t/19+b.i)*9-31*ease(b.still||0,0,19);
      glow(b.x,y-55,153,greet?"255,172,38":"35,211,232",.8);
      stamp(art.tiger,bowed!==greet?[650,36,550,500]:[30,56,556,500],b.x,y,163);
      if(greet) star(b.x,y-141,12+3*sin(s.t*.11));
    },
    world(s) {
      for(const b of s.decks) if(b.off) {
        for(let j=0;j<8;j++) star(b.x+21*j-72,b.y+4*sin(s.t*.06+j),4,"#a7fff8",.66);
      }
    }
  });
})();
