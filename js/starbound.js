// Three windows on a sky Mom has never seen. Follow the diamond from
// the unmarked lunar ridge to the observatory hidden behind the geode.
const Starbound=(()=>{
  const {add,local,path,shade,glow,star,oval,stamp,crop,wash,ease,lerp,burst,bump}=Trails;
  const {sin,cos,PI,abs}=Math;
  const tau=2*PI;
  function shard(x,y,size,t,lit=true) {
    local(x,y,()=>{
      if(lit) glow(0,0,68,"58,209,255",.72);
      path("M0 -34L19 0L0 31L-19 0Z",lit?"#4356dc":"#382d68",lit?"#f5ffff":"#949fcf",3);
      if(!lit)return;
      path("M0 -30L16 0L0 24L-16 0Z","#43e8fe");
      path("M0 -28L-15 0L-2 7L3 0Z","#f0ffff");
      path("M3 0L-2 7L0 24L16 0Z","#6274ff");
      star(-5,-9,8+3*sin(t/13));
    },.09*sin(t/19),size);
  }
  // A leaping foal drawn a star at a time. Every fragment adds to this
  // same outline, first at discovery and later above the village.
  const outline=[[-173,-8],[-207,-33],[-183,9],[-154,13],[-119,56],[-180,90],
    [-102,78],[-68,42],[-5,55],[55,43],[116,72],[162,43],[108,46],[86,16],
    [116,-23],[168,-22],[192,-46],[164,-61],[142,-96],[108,-128],[99,-95],
    [56,-104],[73,-73],[42,-63],[9,-29],[-78,-44],[-123,-34],[-154,13]];
  function foal(x,y,w,t,n=3,f=1) {
    local(x,y,()=>{
      const count=Math.round(f*outline.length*n/3);
      const point=i=>{
        const [u,v]=outline[i];
        return [u+(v>32?10*sin(t/21+i*.14):0),v+4*sin(t/14+i*.26)];
      };
      for(let i=0;i<count;i++){
        const [u,v]=point(i);
        if(i) {
          const [a,b]=point(i-1);
          ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,v);
          ctx.strokeStyle="#598cf290";ctx.lineWidth=8;ctx.stroke();
          ctx.strokeStyle="#b8ffff";ctx.lineWidth=2.2;ctx.stroke();
        }
        glow(u,v,24,"82,154,255");
        star(u,v,i%4===0?12:5+sin(i+t/15)*2,"#fcfffe");
      }
      if(count>19) star(136,-63,10,"#fff399");
    },-.04*sin(t/33),w/405);
  }
  function medallion(x,y,k,dt){
    const t=tickCount, sky=Crown.moons();
    const hop=dt<69?sin(PI*dt/69):0;
    if(k<sky) shard(x,y-104*hop,1.22,t);
    else if(k===3 && sky===3) foal(x,y-99*hop,98+163*hop,t);
    else {
      local(x,y-85*hop,()=>{
        for(let i=0;i<6;i++) local(0,0,()=>{
          oval(0,-19,12,21,i%2?"#fff3be":"#ffcc49");
        },i*PI/3);
        oval(0,0,15,15,"#cf6445");
        star(0,0,12+hop*9,"#fff8c2");
        for(let i=0;i<Math.min(shared.crown.trails.size,10);i++){
          const a=t/44+tau*i/Math.min(shared.crown.trails.size,10);
          star(47*sin(a),47*cos(a),6,"#fff3a2");
        }
      },t/99);
    }
  }
  function record(s){
    const n=Crown.moons();
    s.duration=n===3?303:169;
    s.projection=n;
  }
  function project(s){
    if(!s.won)return;
    const n=s.projection,t=s.t-s.won;
    ctx.save();
    const f=ease(t,0,37);
    ctx.globalAlpha=.83*f;
    wash(shade(0,675,"#040526","#12134f","#0f16302b"));
    ctx.globalAlpha=f;
    if(n===3) {
      const a=ease(t,37,121);
      ctx.globalAlpha=.83*a;
      // Keep the hero and the crown visible beneath the projection.
      ctx.drawImage(s.art.earth,0,0,2172,724,-450,0,2025,675);
      ctx.save();
      ctx.translate(s.x-s.camera,s.y);
      PictureCue.actor("stand",Math.floor(t/16)%3,0,0,114,s.dir);
      ctx.restore();
      ctx.globalAlpha=a;
      foal(VIEW_W/2+141+37*sin(t/66),209+12*cos(t/26),499,t,3,ease(t,69,189));
    } else foal(VIEW_W/2,200,407,t,n,ease(t,25,95));
    for(let i=0;i<3;i++){
      const u=lerp(VIEW_W/2+(i-1)*116,s.x-s.camera,ease(t,s.duration-66,s.duration-22));
      const y=lerp(365,s.y-80,ease(t,s.duration-66,s.duration-22));
      shard(u,y,1.46*(1-ease(t,s.duration-50,s.duration-21)),t+i*22,i<n);
    }
    ctx.restore();
  }
  // No cut to a lunar memory of Mom. The light comes from Momo's crown,
  // unfolds above them, and returns as a tiny shared constellation.
  function home(s,t){
    const fade=ease(t,0,61)*(1-ease(t,313,370));
    if(!fade)return;
    ctx.save();ctx.globalAlpha=fade;
    // Only the sky changes. Keep the float and the whole village in view.
    ctx.drawImage(s.art.moonrise,0,0,2172,500,-.405*(1490-VIEW_W),-20,1490,343);
    ctx.fillStyle=shade(244,80,"#42137600","#532864");ctx.fillRect(0,244,VIEW_W,80);
    ctx.fillStyle=shade(323,118,"#532864","#53286400");ctx.fillRect(0,323,VIEW_W,118);
    ctx.translate((VIEW_W-BASE_W)/2,0);
    const f=ease(t,42,154),heart=ease(t,221,274);
    for(let i=0;i<3;i++){
      const a=t/46+i*tau/3,r=23+88*f;
      shard(lerp(491,760,f)+r*cos(a),lerp(314,142,f)+r*sin(a),
        (1-ease(t,140,204))*(.64+.21*f),t+i);
    }
    glow(492,299,148,"82,224,255",fade*(1-f));
    foal(lerp(789,714,heart),156+9*sin(t/23),405-118*heart,t,3,ease(t,71,192));
    if(heart>0) {
      foal(942,202+8*sin(t/21),159,t,3,heart);
      PictureCue.heart(851,123-9*heart,19*heart,fade);
    }
    ctx.restore();
  }

  // Once on each stop beyond the shrine, the little star foal can catch
  // an environmental mistake. A normal retry lights her up again.
  function catchFoal(s) {
    if(s.starlight!=null || Crown.moons()!==3)return false;
    s.starlight=tickCount;
    playEffect("art/cloud/chorus.mp3");
    return true;
  }
  function companion(s,x,y) {
    if(s.starlight==null)return;
    const t=tickCount-s.starlight;
    if(t>=86)return;
    const u=ease(t,0,13)*(1-ease(t,54,86));
    local(x-133+93*u,y+9+17*sin(t/11),()=>{
      ctx.globalAlpha*=u;
      glow(0,0,127,"67,121,253",.65*u);
      foal(0,0,159,t*2);
    });
  }

  const silver={moon:true,reward:record,finale:project};
  const ledge={rock:"lunar/rock"};
  function basalt(s,b) {
    glow(b.x,b.y+9,b.w*.49,"113,140,255",.36);
    stamp(s.art.rock,[31,398,1480,233],b.x,b.y+71,b.w,79);
  }
  add("moon",{
    ...silver,files:ledge,gate:[8970,514],ready:()=>!Lunar.scripted(),
    start(s){s.art.earth=artImage;},
    gravity:.31,jump:10.8,boost:true,
    decks:[[181,484,374,"rest"],[732,395,202,"lift",48,291],[1290,447,233,"swing",55,211],
      [1820,371,245,"rest"],[2360,441,175,"lift",77,206],[2910,371,210,"swing",46,243],
      [3509,412,207,"lift",63,235],[4110,345,395,"rest"]],
    background(s) {crop(artImage,s.camera);},
    paint(s,b) {
      basalt(s,b);
      if(!b.i)return;
      for(let j=1;j<8;j++){
        const f=j/8,prev=s.decks[b.i-1];
        const x=lerp(prev.x,b.x,f),y=lerp(prev.y,b.y,f)-211*sin(f*PI);
        star(x,y+7*cos(s.t/20+j),5+2*sin(s.t/16-j),"#afffff");
      }
    }
  });

  // A fan of scanners sweeps the stations in turn. Momo can wait
  // flattened in a shadow or take off through the gap between sweeps.
  const active=(s,b)=>s.marks.has(b.i)?0:frac(s.t/210+b.i*.24);
  add("moonBase",{
    ...silver,gate:[6410,454],ready:()=>!Lunar.scripted(),
    files:{...ledge,earth:"lunar/sky"},
    decks:[[181,486,370,"rest"],[511,394,225,"scan"],[847,335,196,"scan"],
      [1182,416,210,"rest"],[1507,369,174,"scan"],[1820,302,209,"scan"],
      [2145,378,184,"scan"],[2464,464,225,"rest"],[2777,385,188,"scan"],[3115,319,377,"rest"]],
    background(s) {
      crop(artImage,s.camera,[0,510,1536,511]);wash("#09082287");
      wash(shade(460,215,"#190c3500","#0d0826"));
    },
    paint(s,b) {
      const a=active(s,b),scan=a>.57 && a<.92;
      const hue=b.type==="rest"?"#5defff":scan?"#fc4561":a>.38&&a<=.57?"#ffa83e":"#84ffe3";
      local(b.x,b.y,()=>{
        ctx.fillStyle=shade(0,54,"#8995d1","#342956","#0e0b29");
        ctx.fillRect(-b.w/2,0,b.w,49);ctx.fillStyle=hue;ctx.fillRect(-b.w/2,0,b.w,5);
        for(let i=0;i<5;i++) {
          const x=b.w*(i-2)/5;
          oval(x,26,7,7,"#131635");oval(x,26,4,4,hue);
        }
        if(b.type==="rest")return;
        if(s.marks.has(b.i)) {
          star(0,-286,25,"#8ffff9");
          return;
        }
        const beam=scan?"#f83d67":"#ffbe6a";
        if(a>.38 && a<.92) {
          const h=scan?.32:.077;
          ctx.save();ctx.globalAlpha=h;
          path("M-16 -277L-99 -31H99L16 -277Z",beam);
          ctx.restore();
          if(scan) path("M-96 -31H96",null,beam,4);
        }
        path("M-46 -334H46L28 -292L0 -278L-28 -292Z","#20204b","#9885c5",3);
        oval(0,-294,25,17,hue);oval(0,-294,10,13,"#0a0e39");
        glow(0,-293,76,scan?"255,50,92":"255,172,75",.59);
      });
    },
    step(s){
      if(s.low===15 && s.floor?.type==="scan" && !s.marks.has(s.floor.i)) {
        s.marks.add(s.floor.i);burst(s,s.floor.x,s.floor.y-281,"#7bffff");
        playEffect("art/lunar/lock.mp3");
      }
      for(const b of s.decks){
        const a=active(s,b);
        if(b.type==="scan" && a>.57 && a<.92 && !s.low && abs(s.x-b.x)<83 && s.y<=b.y+12 && s.y>b.y-267) bump(s);
      }
    }
  });

  add("ruby",{
    ...silver,gate:[9260,2510],ready:()=>!shared.geode.scene&&!shared.rubyStory,
    files:{sky:"ruby_mine/orrery",earth:"lunar/sky"},
    decks:[[173,453,357,"rest"],[510,375,196],[825,299,182],[1145,366,198],
      [1462,446,223,"rest"],[1793,364,166],[2101,277,188],[2437,351,182],[2776,421,374,"rest"]],
    background(s){crop(s.art.sky,s.camera);wash("#23093743");},
    move(s,b){
      if(!b.i || b.type==="rest")return;
      b.off=!s.marks.has(b.i-1);
    },
    step(s) {
      const b=s.floor;
      if(!b || s.marks.has(b.i))return;
      b.listen=abs(s.vx)<.15?(b.listen||0)+1:0;
      if(b.listen>=14) {
        s.marks.add(b.i);playEffect("art/cloud/bell"+(b.i%7)+".mp3");
        burst(s,b.x,b.y-11,"#8afaff");
      }
    },
    paint(s,b){
      local(b.x,b.y,()=>{
        const a=s.marks.has(b.i);
        ctx.scale(b.w/200,1);
        path("M-100 0H100L79 35L0 97L-75 42Z",shade(0,96,a?"#87ffff":"#ffbdf6","#7e2c9c","#3b103e"),"#421461",5);
        path("M-100 0L-27 33L0 97L35 32L100 0L42 47L70 0L0 34L-26 0Z","#d55cd7");
        path("M-99 0H99",null,a?"#b2ffff":"#ffe9ba",5);
      });
    },
    world(s){
      for(const b of s.decks) {
        if(!b.off)continue;
        for(let i=0;i<7;i++)star(b.x-70+23*i,b.y+3*sin(s.t/25+i),4,"#bcffff",.75);
        const prev=s.decks[b.i-1];
        if(!prev.off) {
          const f=frac(s.t/80);
          glow(prev.x,prev.y,86,"146,246,255",.56);
          star(prev.x,prev.y-18-41*sin(PI*f),8,"#fff");
        }
      }
    }
  });

  // Two different ways down from the shrine.
  add("sun",{
    gate:[1740,456],ready:()=>shared.sun.scene==="garden",
    decks:[[170,485,351,"rest"],[507,417,185,"spring"],[906,288,222,"lift",38,202],
      [1236,379,224,"rest"],[1557,454,193,"spring"],[1930,298,181,"spring"],
      [2336,242,200,"lift",49,173],[2678,365,182,"spring"],[3095,270,381,"rest"]],
    background(s) {
      crop(artImage,s.camera,[0,1,1254,624]);
      wash(shade(452,223,"#ff781e00","#fd630399"));
    },
    paint(s,b) {
      const stone=b.type==="rest",sun=b.type==="lift";
      const w=b.w*(stone?1.05:1.19);
      glow(b.x,b.y,w*.73,sun?"255,138,36":"90,244,240");
      if(!stone) for(let i=0;i<16;i++) {
        const f=frac(i*.27+s.t/86);
        star(b.x+48*sin(i),b.y+314*(1-f),6,"#fff9ae",sin(PI*f));
      }
      stamp(shared.sun.garden,stone?[17,70,734,228]:sun?[7,320,757,321]:[789,11,731,285],
        b.x,b.y+(stone?63:79),w,stone?69:103);
    },
    land(s,b){
      if(b.type==="spring"){burst(s,s.x,b.y-12,"#98ffff");playEffect("art/cloud/twinkle.mp3");}
    }
  });
  add("beach",{
    gate:[5160,560],ready:()=>!shared.beach.arc,
    decks:[[177,422,367,"rest"],[505,383,207,"lift",48,204],[841,419,193,"lift",55,182],
      [1176,371,264,"rest"],[1512,333,175,"swing",34,166],[1850,401,199,"lift",49,170],
      [2165,428,199,"swing",39,213],[2494,355,207,"lift",44,176],[2824,399,379,"rest"]],
    limit:565,
    background(s) {
      crop(shared.beach.art.lagoon,s.camera);wash("#ffbf5b22");
      ctx.fillStyle=shade(541,134,"#49edeb","#129dd5","#164eb1");ctx.fillRect(0,552,VIEW_W,123);
      for(let i=0;i<VIEW_W/35+4;i++) {
        const x=i*35-18;
        oval(x,558+4*sin(i+s.t/19),31,11,"#e2ffff");
        star(x,601+31*sin(i*47+s.t/26),5,"#bcffff");
      }
    },
    paint(s,b) {
      const a=shared.beach.art;
      if(b.type==="rest") {
        const r=b.w*.5;
        local(b.x,b.y,()=>{
          ctx.fillStyle=shade(0,198,"#fff1b4","#ffbd66","#c2644b");
          ctx.fillRect(-r,0,b.w,265);
          for(let i=0;i<8;i++) oval(-r+b.w*(i+.5)/8,2,b.w/14,6,"#ffedaf");
        });
        stamp(a.shore,[63,0,525,631],b.x-71,b.y+5,182);
        stamp(a.wildlife,sin(s.t/14)>0?[421,460,427,330]:[0,506,419,280],b.x+32,b.y+4,75);
      } else {
        stamp(a.turtles,[730,213,434,305],b.x,b.y+b.w*.55,b.w*1.08,b.w*.58);
        if(s.floor===b) glow(b.x,b.y,b.w*.49,"255,233,103",.56);
      }
    },
    land(s,b) {
      if(b.type!=="rest") {burst(s,b.x,b.y,"#daffff");playEffect("art/cloud/bell"+b.i%7+".mp3");}
    }
  });
  return {home,medallion,companion,catchFoal};
})();
