// The cave below Ice World. One route table supplies the rock artwork,
// permanent collision, moving floors and the light left by the moths.
const Cavern = (() => {
  const {sin,cos,PI}=Math;
  const state=()=>shared.cavern;
  const cx=()=>player.x+player.w/2;
  const feet=()=>player.y+player.h;
  const mix=(a,b,f)=>a+(b-a)*f;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const inside=([l,r],x)=>l<=x && x<r;
  const nearView=([l,r],v)=>r>v.x-100 && l<v.x+v.w+100;
  const width=15420;
  const heatLine=x=>x>=4600 && x<7340?647:582;
  // Left, right, walking height. Leave the camp behind at the broken bridge.
  const basalt=[
    [0,990,492],[1110,1370,402],[1510,2140,485],[2290,2660,429],
    [4090,4600,465],[5610,6100,495],[7340,7920,444],
    [8080,8270,384],[8440,8920,460],[9060,9380,392],[9520,9640,340],
    [9790,10680,522],[10820,11000,442],[11130,11680,243],
    [13070,13600,457],[13750,13870,407],[14000,14130,320],[14280,14680,390]
  ];
  const roosts=[
    {x:4450,y:465,caps:[[4730,4880,384],[5010,5140,308],[5310,5460,414]]},
    // Both pairs of stacked caps are a standing jump apart (140, 142).
    {x:5830,y:495,caps:[[6210,6370,410],[6480,6640,378],[6800,6915,454],[7050,7190,392],
      [6000,6120,370],[6250,6360,270],[6500,6690,236]]}
  ];
  const baby=[6595,236];
  // A jump rises 168px. Leave a whole foal of daylight above a vertical
  // jump from either bank, and a broad lip to catch the jump back left.
  const spire=[[10570,10758,294],[10830,10980,222]];
  const crust=[[11840,11990,281],[12160,12300,392],[12450,12610,310],[12760,12900,386]];
  const splitAt=50, resetAt=195;
  const ball=[14855,15035,440];
  const teeth=[3150,3640];
  const ferry={start:2825,stop:3930,top:525,duration:258};
  // Each waterfall drips before the leading edge descends. The same
  // moving edges are used for the hot part of the drawing and the test.
  const falls=[[7770,444,0],[9230,392,64],[11460,243,105],[14460,390,125]];
  function stream(offset) {
    const t=(tickCount+offset)%202;
    return {warning:t>=154,top:clamp((t-71)/19,0,1),bottom:clamp(t/19,0,1)};
  }
  const vents=[[1440,0],[8360,47],[9450,75],[9720,0],[13672,90],[14200,36]];
  function eruption(offset) {
    const t=(tickCount+offset)%166;
    return {warning:t>122, y:t<86?620-388*sin(t*PI/86):620};
  }

  function map() {
    const height=675, cells=new Uint8Array(width*height);
    for(let x=0;x<width;x++) {
      for(let y=heatLine(x);y<height;y++) cells[y*width+x]=PIT;
    }
    for(const [l,r,top] of basalt) {
      for(let y=top;y<height;y++) cells.fill(SOLID,y*width+l,y*width+r);
    }
    return {width,height,cells};
  }

  function load() {
    return Promise.all(["art/cave/basalt.webp","art/cave/wildlife.webp",
      "art/"+momoSheetPath("winter"),SPRITES.lavaBall.left[0]].map(loadImage));
  }

  function begin([stone,wild,cold,boulder],retry) {
    if(retry && !savedSpot) {player.x=390;player.y=452;}
    const shade=document.createElement("canvas");
    shade.width=540;shade.height=338;
    shared.cavern={stone,wild,cold,boulder,shade,mask:shade.getContext("2d"),
      intro:!retry,ride:null,landed:cx()>4000,swamAt:-100,exit:null,cracks:[],
      bloom:roosts.map(r=>cx()>r.x+600?-200:null),still:0,found:!!savedSpot?.moth,
      flag:savedSpot,flagAt:-200,groundAt:-10,jumpAt:-10};
  }

  const scripted=()=>!!(state()?.intro || state()?.ride || state()?.exit);
  const winter=()=>state().intro && tickCount<76;
  // Forgive a jump tapped just before a landing or just off an edge.
  // Spend both windows together so a second tap cannot jump in midair.
  function wantsJump() {
    const s=state();
    if(player.downwardForce>=0 && onGround(player)) s.groundAt=tickCount;
    if(keys.up && !jumpHeld) s.jumpAt=tickCount;
    if(tickCount-s.jumpAt>5 || tickCount-s.groundAt>4) return false;
    s.groundAt=s.jumpAt=-10;
    return true;
  }
  function capSize(i,j) {
    const at=state().bloom[i];
    return at===null?0:ease((tickCount-at-12*j)/16);
  }
  function broken(i) {
    const at=state().cracks[i];
    return at!==undefined && tickCount-at>=splitAt;
  }
  function floor(x,y) {
    const s=state();
    const top=p=>inside(p,x) && y>=p[2] && y<p[2]+4;
    if(!s.landed && Math.abs(x-ferry.start)<88 && y>=ferry.top && y<ferry.top+4) return true;
    return spire.some(top) || top(ball) || crust.some((p,i)=>!broken(i) && top(p)) ||
      roosts.some((r,i)=>r.caps.some((p,j)=>capSize(i,j)===1 && top(p)));
  }

  function pose(x,y,action,col,roll=0) {
    player.x=x-player.w/2;player.y=y-player.h;
    player.action=action;player.col=col;player.roll=roll;player.squash=0;
    player.hidden=action==="hide" && !state().intro;player.actionTicks=0;
    player.speed=player.downwardForce=player.jumpHeight=0;
  }

  // An ice plug follows Momo. A mushroom bounces her clear and an
  // abandoned lamp lands on her head just as the last ice melts.
  function arrival(t) {
    if(t<40) {
      const f=t/40;
      pose(210+24*f,-50+493*f*f,"down",Math.floor(t/6)%4,-.45*(1-f));
    } else if(t<50) {
      pose(234,443+13*sin((t-40)*PI/10),"hide",t<45?2:4);
      if(t===40) playEffect("art/cave/bounce.mp3");
    } else if(t<100) {
      const f=(t-50)/50;
      pose(234+176*f,443+49*f-172*4*f*(1-f),f<.51?"up":"down",Math.floor(t/5)%4,-.12*sin(f*PI));
    } else {
      pose(410,492,"stand",t<109?3:0);
      player.squash=Math.max(0,1-(t-100)/11);
      if(t===100) kickDust([-2,-1,1,2]);
      if(t>=120) state().intro=false;
    }
  }

  // A warm back is the only way across the lake. Momo may flatten
  // herself while riding. The salamander noses her onto the far shore.
  function crossing(a) {
    const s=state(), t=tickCount-a.at;
    const f=clamp((t-25)/ferry.duration,0,1);
    const leap=t-25-ferry.duration;
    const x=mix(ferry.start,ferry.stop,f);
    a.x=x;
    if(leap<=0) {
      const h=keys.down;
      a.low=h?a.low+1:0;
      pose(x+(a.from-ferry.start)*(1-ease(t/22)),ferry.top+3*sin(t*.08),
        h?"hide":"stand",h?(a.low<4?2:a.low<9?4:0):Math.floor(t/24)%3);
      if(!h && teeth.some(px=>Math.abs(px-x)<33)) finish("clipped");
    } else {
      const u=leap/42;
      pose(mix(ferry.stop,4220,u),525-60*u-126*sin(u*PI),u<.48?"up":"down",Math.floor(t/6)%4);
      if(leap===42) {
        s.ride=null;s.landed=true;s.swamAt=tickCount;
        kickDust([-1.5,-.5,.5,1.5]);
      }
    }
  }

  // The last stepping stone is the boulder that pursues her in Lava Run.
  function escape(a) {
    const t=tickCount-a.at;
    if(t<38) pose(mix(a.from,14942,ease(t/26)),440,"run",Math.floor(t/4)%6);
    else if(t<75) pose(14942-(t-38)*1.8,440+10*ease((t-38)/37)-40*sin((t-38)*PI/37),"down",0);
    else {
      const f=clamp((t-75)/34,0,1);
      pose(14875+46*ease(f),450+294*f*f,"down",Math.floor(t/5)%4,-.35*f);
    }
    if(t===38) {music.pause();playEffect("art/cave/rumble.mp3");}
    if(t===156) finish("win");
  }

  function story() {
    const s=state();
    if(!scripted()) return false;
    jumpHeld=keys.up;
    if(s.intro) arrival(tickCount);
    else if(s.ride) crossing(s.ride);
    else escape(s.exit);
    tickEffects();
    return true;
  }

  const at=(x,y,r)=>Math.abs(cx()-x)<=r && feet()===y && player.downwardForce===0;
  function step() {
    const s=state();
    if(savedSpot!==s.flag) {s.flag=savedSpot;s.flagAt=tickCount;}
    if(s.found && savedSpot) savedSpot.moth=true;
    if(!s.landed && at(ferry.start,ferry.top,103)) {
      s.ride={at:tickCount,from:cx(),x:ferry.start,low:0};
      player.facing=1;
      return;
    }
    if(at(14945,440,105)) {
      s.exit={at:tickCount,from:cx()};
      player.facing=1;
      return;
    }
    const roost=roosts.findIndex((r,i)=>s.bloom[i]===null && at(r.x,r.y,174));
    const little=!s.found && at(...baby,105);
    s.still=(roost>=0 || little) && player.hidden?s.still+1:0;
    if(s.still===24) {
      if(little) {s.found=true;s.friendAt=tickCount;}
      else s.bloom[roost]=tickCount;
      playEffect("art/cave/chime.mp3");
    }
    for(const [x,y,offset] of falls) {
      const f=stream(offset);
      if(Math.abs(cx()-x)<41 && feet()-5>y*f.top && player.y+6<y*f.bottom) return finish("scalded");
    }
    for(const [x,offset] of vents) {
      const cy=eruption(offset).y;
      const dy=cy-clamp(cy,player.y+6,feet()-4);
      if((cx()-x)**2+dy*dy<29**2) return finish("scalded");
    }
    crust.forEach(([l,r,y],i)=>{
      if(s.cracks[i]!==undefined && tickCount-s.cracks[i]>=resetAt) delete s.cracks[i];
      if(s.cracks[i]===undefined && at((l+r)/2,y,(r-l)/2+14)) s.cracks[i]=tickCount;
    });
  }

  function zoom() {
    const s=state();
    if(s.intro) return 1+.3*sin(PI*tickCount/120)**2;
    if(s.exit) return 1+.35*ease((tickCount-s.exit.at)/52);
    return 1;
  }
  function camera(v) {
    const s=state();
    v.y=(675-v.h)*(state().intro?ease(tickCount/40):1);
    if(s.exit) {
      const t=tickCount-s.exit.at;
      v.x=mix(s.exit.from-v.w*.35,14910-v.w/2,ease(t/49));
      if(t>38 && t<121) v.x+=sin(t*1.82)*4;
    }
  }

  // Back, middle and foreground are drawn at different depths. Light
  // sources punch through one shared night layer after the actors draw.
  let g;
  const lights=[];
  const stone=[
    [8,65,756,214],[895,54,513,264],[27,316,683,365],[777,350,750,306],
    [6,743,758,264],[788,707,716,291]
  ];
  const wild=[
    [16,40,734,174],[780,40,742,174],[108,259,536,348],
    [838,235,595,371],[92,623,558,360],[850,684,550,310]
  ];
  function sprite(i,x,y,w,h) {
    const rock=i<6, crop=rock?stone[i]:wild[i-6];
    g.drawImage(rock?state().stone:state().wild,...crop,x,y,w,h??w*crop[3]/crop[2]);
  }
  function local(x,y,draw,angle=0) {
    g.save();g.translate(x,y);if(angle) g.rotate(angle);draw();g.restore();
  }
  function paint(d,fill,edge,w=2) {
    const p=typeof d==="string"?new Path2D(d):d;
    if(fill) {g.fillStyle=fill;g.fill(p);}
    if(edge) {g.strokeStyle=edge;g.lineWidth=w;g.stroke(p);}
  }
  function oval(x,y,w,h,color) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fill();
  }
  function grad(y,h,...colors) {
    const result=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>result.addColorStop(i/(colors.length-1),c));
    return result;
  }
  function glow(x,y,r,power=.5,c="255,122,17") {
    g.save();halo(x,y,r,c,power);g.restore();
  }
  function lit(x,y,r,amount=1) {
    lights.push([x,y,r,amount]);
  }
  function writing(text,x,y,size,color="#fff4cb") {
    g.font="bold "+size+"px DejaVu Sans,sans-serif";
    g.textAlign="center";g.textBaseline="middle";
    g.fillStyle=color;g.fillText(text,x,y);
  }
  function tag(text,x,y,size=16) {
    const w=text.length*size*.64+30;
    g.beginPath();g.roundRect(x-w/2,y-18,w,36,17);
    g.fillStyle="#1b0e23f2";g.fill();g.lineWidth=1.8;g.strokeStyle="#ffc472";g.stroke();
    writing(text,x,y,size);
  }
  function moth(x,y,w,flip=false) {
    const down=(tickCount+Math.floor(w))%13>=7;
    local(x,y,()=>{
      g.scale(flip?-1:1,1);
      glow(0,0,w*1.18,.52);
      sprite(down?11:10,-w*.56,-w*(down?.23:.34),w);
    });
    lit(x,y,3*w);
  }

  function vault(v) {
    const a=ease((v.x-3010)/1100), b=ease((v.x-6600)/1100);
    const strip=(y,f,offset)=>{
      if(!f) return;
      g.globalAlpha=f;
      g.drawImage(artImage,0,y,1536,333,-offset,0,3114,675);
    };
    strip(2,1,clamp(v.x*.45,0,1970));
    strip(343,a,clamp((v.x-3100)*.45,0,1990));
    strip(686,b,clamp((v.x-6460)*.25,0,2010));
    g.globalAlpha=1;
    g.fillStyle=grad(0,675,"#0b041676","#270e2508","#390e226e");
    g.fillRect(0,0,v.w,675);
    for(let i=0;i<7;i++) {
      const x=i*490-v.x*.11-235;
      if(x>v.w || x<-520) continue;
      g.globalAlpha=.76;
      sprite(4,x,-13,500,78+74*chance(i*5+1));
    }
    g.globalAlpha=1;
  }

  function rock([l,r,y]) {
    const w=r-l;
    // The middle cut preserves the scale of the strata on narrow pillars.
    const n=Math.ceil(w/570);
    g.save();
    g.fillStyle="#211125";g.fillRect(l,y+9,w,675-y);
    for(let i=0;i<n;i++) {
      const x=l+i*w/n, dx=w/n;
      const h=Math.min(676-y,Math.max(146,dx*.45));
      // Use the unbroken basalt columns below the rim on tall banks.
      if(y+h<675) g.drawImage(state().stone,107,141,442,132,x,y+h-36,dx,712-y-h);
      sprite(0,x-2,y-9,dx+4,h+10);
    }
    g.fillStyle=grad(y,675-y,"#100c2600","#170d1d80","#100920ce");
    g.fillRect(l,y+15,w,675-y);
    for(const x of [l,r]) {
      const sign=x===l?1:-1;
      const edge=g.createLinearGradient(x,0,x+22*sign,0);
      edge.addColorStop(0,"#ff6f36d4");edge.addColorStop(1,"#ef431800");
      g.fillStyle=edge;g.fillRect(x,y+8,22*sign,674-y);
    }
    // Warm rims remain visible just beyond the reach of the headlamp.
    g.restore();
    const line=new Path2D();
    for(let x=l+3;x<r-4;x+=8) line.lineTo(x,y+1+2.6*chance(x));
    paint(line,null,"#ffd794c4",2.6);
    for(let x=l+24;x<r+48;x+=144) lit(x,y+6,115,.61);
  }

  function pool(l,r,y) {
    const t=tickCount;
    const dark=y>600;
    const hot=dark?.33:.86;
    local(l,y,()=>{
      const w=r-l;
      g.beginPath();g.rect(0,-88,w,200);g.clip();
      g.fillStyle=grad(-2,675-y,"#fff59b","#ff9b12","#ef3510","#a41c32","#55142b");
      g.fillRect(0,0,w,675-y+2);
      for(let j=0;j<8;j++) {
        const d=new Path2D();
        for(let x=0;x<=w+6;x+=5) {
          const i=x+l;
          d.lineTo(x,j*(j+4)+2.7*sin(i*.053-t*.079+j)+2*sin(i*.13+t*.104)+j*sin(i*.023+t*.05+j));
        }
        paint(d,null,j<2?"#fffbad":j%2?"#ffb314":"#fa620a",j?3:7);
      }
      for(let k=0;k<w/24;k++) {
        const id=k+l, f=frac(t/(59+36*chance(id))+chance(id+41));
        const x=chance(id+27)*w;
        const rad=(7+12*chance(id+167));
        if(f<.68) {
          const b=rad*(.24+f);
          oval(x,3,b,b,grad(-b,2*b,"#ffffb3","#ff9411","#ff4915"));
          oval(x-b*.26,3-b*.48,b*.35,b*.17,"#fffde9");
        } else {
          const u=(f-.68)/.32;
          for(let i=-1;i<=1;i++) oval(x+i*rad*u,4-rad*2.5*sin(u*PI)*(1-i*.25),2,3,"#ffe881");
        }
        oval(x,13+52*chance(id+43),15+9*sin(t*.05+id),3,"#9b1a2082");
      }
    });
    for(let x=l+14;x<r+15;x+=98) {
      lit(x,y,175,hot);
      glow(x,y,137,hot*.52,"255,80,8");
      const u=frac(t/131+chance(x));
      g.save();puff(x+18*sin(x+u*8),y-85*u,16+u*36,"255,190,128",.42*sin(u*PI));g.restore();
    }
  }

  function curtain([x,y,offset]) {
    const {warning,top,bottom}=stream(offset);
    const t=tickCount;
    local(x,0,()=>{
      if(bottom>top) {
        g.save();g.beginPath();g.rect(-50,top*y,100,(bottom-top)*y);g.clip();
        for(let i=0;i<9;i++) {
          const d=new Path2D();
          for(let h=-10;h<y+12;h+=6)
            d.lineTo(-24+6*i+2.5*sin(h*.058-t*.3+i)+2*sin(h*.12-t*.52),h);
          paint(d,null,["#d02812","#ff7903","#fff178","#ffb300","#ff5b05"][i%5],10);
        }
        for(let i=0;i<26;i++) {
          const h=frac(t/31+chance(i))*y;
          oval(-24+chance(i+28)*48,h,1.7,12,"#ffffa3c4");
        }
        g.restore();
        for(let h=top*y+12;h<bottom*y;h+=75) {lit(x,h,168);glow(x,h,104,.58);}
        if(bottom===1) {
          for(let i=0;i<23;i++) {
            const u=frac(t/27+chance(i));
            oval((chance(17+i)-.5)*125*u,y-u*(1-u)*(44+92*chance(i)),3,4,"#ffdd56");
          }
          glow(0,y,98,.89);
        }
      }
      sprite(4,-74,-55,148,110);
      if(warning) {
        glow(0,46,103,.89);
        lit(x,76,152);
        for(let i=0;i<4;i++) {
          const u=frac((t+offset-154)/43+i*.25);
          oval((i-1.5)*8,44+(y-47)*u*u,3,8,"#ffbd31");
        }
      }
    });
  }

  function jet([x,offset]) {
    const {warning,y}=eruption(offset);
    if(warning) {
      lit(x,555,175);glow(x,560,78,.8);
      for(let i=0;i<6;i++){
        const u=frac(tickCount/28+i/6);
        oval(x+20*sin(i*9),575-u*72,6*(1-u),6*(1-u),"#fff799");
      }
    }
    if(y>605) return;
    lit(x,y,132);glow(x,y,78,.86);
    local(x,y,()=>{
      g.drawImage(state().boulder,-21,-21,42,42);
      oval(-6,-8,5,3,"#fff991");
      for(let i=0;i<6;i++) {
        const u=frac(i/6+tickCount/23);
        oval(13*sin(i*4+u),u*53,4*(1-u),6*(1-u),"#ffb316");
      }
    },tickCount*.06);
  }

  // The cracks are also the cuts for the falling pieces, in a 150px cell.
  const leftCut="M37 -7L61 17 46 28 72 52 69 98";
  const rightCut="M111 -7L94 17 100 29 72 52";
  const shards=[
    [29,28,-1,new Path2D(leftCut+"H-8V-7Z")],
    [74,16,0,new Path2D(rightCut+"L46 28 61 17 37 -7Z")],
    [117,28,1,new Path2D(rightCut+"L69 98H158V-7Z")]
  ];
  function crumble([l,r,y],age) {
    const width=r-l,water=heatLine(l),depth=water-y;
    if(age>84) return;
    for(const [pivot,h,side,cut] of shards) {
      const lift=side===0?2.7:1.2, gravity=.33;
      const hit=(lift+Math.sqrt(lift*lift+4*gravity*(depth-h)))/(2*gravity);
      const vx=side*1.65;
      const center=l+pivot*width/150;
      const drop=gravity*age*age-lift*age;
      if(drop<depth+70) {
        g.save();
        g.beginPath();g.rect(l-100,y-60,width+200,depth+60);g.clip();
        local(center+vx*age,y+h+drop,()=>{
          g.scale(width/150,1);g.translate(-pivot,-h);g.clip(cut);
          sprite(1,-5,-6,160,width*.56);
          g.beginPath();g.rect(0,2,150,width*.49-6);g.clip();
          paint(leftCut+rightCut,null,"#ffb23b",4);
        },age*(side*.048-.017));
        g.restore();
      }
      // Each impact has its own flare, spray and slower curl of steam.
      const t=age-hit, x=center+vx*hit;
      if(t<0 || t>53) continue;
      const u=t/53;
      glow(x,water,100,(1-u)**3);
      lit(x,water,147,1-u);
      oval(x,water,12+58*u,7*(1-u),"#fff193");
      for(let k=0;k<10;k++) {
        const f=t/(19+chance(k+pivot)*17);
        if(f<1) oval(x+(k-4.5)*19*f,water-(205+136*chance(k+2))*f*(1-f),
          4-2*f,7-4*f,k%2?"#fff685":"#ff8718");
      }
      g.save();puff(x+side*23*u,water-107*u,15+29*u,"255,204,138",.65*sin(PI*u));g.restore();
    }
  }

  function shelf(p,i) {
    const [l,r,y]=p;
    const a=state().cracks[i];
    const t=a===undefined?0:tickCount-a;
    const w=r-l;
    if(broken(i)) {
      crumble(p,t-splitAt);
      return;
    }
    local(l+(t>0?sin(t*1.8)*t*.055:0),y,()=>{
      sprite(1,-5,-6,w+10,w*.56);
      if(i!==undefined) {
        g.scale(w/150,1);
        g.save();g.beginPath();g.rect(0,2,150,w*.5-5);g.clip();
        paint(leftCut+rightCut,null,t?"#ffed78":"#541529",t?2+t*.04:2);
        g.restore();
        for(let j=0;j<6;j++) {
          const f=frac(j/6+tickCount/45);
          oval(20+110*chance(j+i*35),40+95*f*f,2,3,t?"#ffa135":"#ac674b");
        }
      }
    });
    lit((l+r)/2,y,136,.92);
  }

  function camp() {
    const t=tickCount;
    // Cold shards catch the light high in the breach.
    local(210,0,()=>{
      paint("M-42 0H49L148 490H-158Z",grad(0,480,"#bddeff99","#71adf623","#95baff00"));
      for(let i=0;i<8;i++) {
        const x=i*14-48;
        local(x,0,()=>paint("M-8 0H9L-3 61Z","#bcf4ff","#6096db",2),.24*sin(i*37));
      }
    });
    lit(210,85,264,.82);
    const h=state().intro && t>=40 && t<=50?13*sin(PI*(t-40)/10):0;
    sprite(5,140,437+h,178,68-h);
    glow(230,461,114,.44);lit(230,440,160);
    sprite(2,574,315,355,187);
    drawGrabwellPlate(849,457,1.22);
    glow(775,390,128,.69);lit(775,393,235);
    for(let i=0;i<2;i++) {
      local(1180+i*74,402,()=>{
        paint("M-8 0V-146H8V0","#834940","#211328",3);
        paint("M-3 -142V-362",null,"#231627",5);
        paint("M3 -142V-362",null,"#bd8052",1);
        paint("M-19 -65H20V-53H-19Z","#cb8947","#3a2732");
      });
    }
    local(1217,253,()=>{
      paint("M-89 0H89L78 16H-78Z","#a06841","#251628");
      drawGrabwellPlate(0,5,1.45);
      for(let i=0;i<2;i++) paint(i?"M44 13L43 52 53 62 50 77":"M-39 13L-45 37 -42 53",null,"#cca874",3);
    });
    sprite(2,1722,352,247,138);
    drawGrabwellPlate(1919,458,.91);
    glow(1861,405,101,.57);lit(1861,405,217);
    local(1598,484,()=>paintMineCart(0,0,0),-.2);
    // The ends of a snapped bridge hang separately from the two banks.
    local(2615,426,()=>{
      g.drawImage(state().stone,777,351,366,302,-49,-91,188,165);
    },.62);
    local(4140,461,()=>{
      g.drawImage(state().stone,1165,351,361,302,-142,-92,190,164);
    },-.72);
    if(cx()>540 && cx()<1070) tag("They took the lift without us!",831,282,14);
    if(cx()>1470 && cx()<2160) tag("Something broke the bridge!",1818,308,14);
  }

  function swimmer() {
    const s=state(),a=s.ride,t=tickCount;
    const x=a?a.x:s.landed?ferry.stop:ferry.start;
    const y=ferry.top+(a?3*sin((t-a.at)*.08):0);
    const blink=t%161<14 || (!a && !s.landed && cx()<2380);
    // Dip out of sight after the toss. Only a back that can still
    // carry her should look like a landing on the return trip.
    const dive=s.landed?ease((t-s.swamAt)/57):0;
    if(dive<1) glow(x+12,y+16,211,.46*(1-dive));
    g.save();
    g.beginPath();g.rect(x-260,y-35,490,107-15*dive);g.clip();
    if(dive<1) local(x-56*dive,y+83*dive,()=>{
      sprite(blink?7:6,-181,-21,410,104);
      for(let i=0;i<5;i++) {
        const f=frac(t/55+i/5);
        oval(-121-93*f,54+sin(i*1.5+f*6)*5,(1-f)*25,1.7,"#fff7ab");
      }
    },.24*dive);
    g.restore();
    if(dive<1) lit(x,y,240,1-dive);
    // Little bow waves overlap the feet to seat the animal in the river.
    if(dive<1) local(x,y+56,()=>{
      for(let i=0;i<12;i++) {
        const u=frac(t/41+i/12);
        oval(164-u*260,14+3*sin(t*.08+i),21,3,"#ffbd26");
        oval(132-u*260,4+4*sin(t*.09+i),12,2,"#ffed97");
      }
    });
    for(const px of teeth) local(px,0,()=>{
      // Narrow down to one low tooth. Its amber tip is the duck cue.
      paint("M-118 0H116L60 195 43 235 50 312 27 448 0 499 -32 433 -31 345 -67 247Z",
        grad(0,497,"#130b1e","#291331","#4b2247","#ff9243"),"#130d23",4);
      paint("M-63 63L-11 332 0 493 -30 426 -33 333Z","#281532");
      paint("M40 203L17 348 1 491 29 422Z","#7e3746");
      sprite(4,-161,-10,315,285);
      paint("M-19 458L0 499 19 458",null,"#ffd588",3);
      glow(0,474,52,.46);
      lit(px,466,127);
    });
  }

  function grove(v) {
    const s=state(),t=tickCount;
    roosts.forEach(({x,y,caps},i)=>{
      if(x<v.x+v.w+140 && x>v.x-175) {
        sprite(8,x-95,y-110,177,113);lit(x,y-57,215);
        glow(x-18,y-65,114,.52+.1*sin(t*.11));
        if(s.bloom[i]===null) {
          const settle=at(x,y,174)?ease(s.still/24):0;
          moth(mix(x+9+43*cos(t*.039),cx(),settle),mix(y-115+12*sin(t*.072),feet()-40,settle),47,true);
        }
      }
      // Paint the stems first. The tall stems used to cut right through
      // the landing surfaces of the two lower caps.
      caps.forEach(([l,r,h],j)=>{
        const open=capSize(i,j);
        if(!open || !nearView([l,r],v)) return;
        local((l+r)/2,h+(1-open)*37,()=>{
          g.scale(open,open);
          paint("M-12 32Q-43 99 -9 164T-18 512H28Q60 273 10 156T12 32Z",grad(25,210,"#a14355","#562249","#21102e"));
          paint("M-8 40Q-37 100 -5 162T-5 462",null,grad(48,176,"#ffbd56","#ba4b55","#2e1333"),3);
        });
      });
      caps.forEach(([l,r,h],j)=>{
        if(!nearView([l,r],v)) return;
        const width=r-l,c=(l+r)/2,open=capSize(i,j);
        if(!open) {
          for(let k=0;k<4;k++) {
            const u=frac(k/4+t/144);
            oval(c+18*sin(k+u*5),h+10-32*u,1.4,2.1,"#f7b15e");
          }
          return;
        }
        local(c,h+(1-open)*37,()=>{
          g.scale(open,open);
          glow(0,14,width*.77,.54);
          sprite(5,-width*.56,-5,width*1.12,65);
          if(open===1) {
            const landed=at(c,h,width/2+14);
            const rim=new Path2D();
            rim.moveTo(-width/2,11);rim.quadraticCurveTo(0,-9,width/2,11);
            paint(rim,null,landed?"#fffac8":"#ffd76abf",landed?4:2);
            if(landed) glow(0,2,width*.55,.67);
          }
          lit(c,h,151,.92);
          for(let k=0;k<6;k++) {
            const f=frac(t/85+k/6);
            oval(-width*.5+width*chance(k+l),20+62*f,1.4,2.3,"#ffcf67");
          }
        });
      });
    });
    if(!s.found && capSize(1,6)===1) {
      moth(baby[0],baby[1]-44+6*sin(t*.08),34,true);
      glow(baby[0],baby[1]-35,64,.8,"250,64,100");
    }
  }

  function lastStone() {
    const a=state().exit;
    const t=a?tickCount-a.at:0;
    // A cold plug in the mouth of the last chimney. Steam knocks the
    // stone up and to the right, leaving just enough time to fall first.
    const launch=ease((t-55)/36), drop=Math.max(0,t-99);
    const x=14945+115*launch-114*ease(drop/28)+1.7*sin(t*1.5)*(t>37);
    const y=530-183*launch+.43*drop*drop;
    local(14945,0,()=>{
      g.fillStyle=grad(328,337,"#140b1d00","#200d23ed","#080619");
      g.fillRect(-265,328,745,350);
      for(const side of [-1,1]) local(0,0,()=>{
        g.scale(side,1);
        paint("M88 582L113 535 149 512 212 485 275 537V675H122Z",
          grad(495,178,"#74313a","#210e24","#080612"),"#210d23",3);
        sprite(9,93,431,176,122);
        paint("M90 579L114 537 150 511 M105 624L117 584 158 571",null,"#ff8236",3);
      });
      if(t>39) for(let i=0;i<16;i++) {
        const u=frac(t/44+chance(i+4));
        g.save();puff(sin(i)*96,600-265*u,16+37*u,"255,208,142",.35*sin(u*PI)*ease((t-39)/30));g.restore();
      }
    });
    local(x,y,()=>{
      g.rotate(t*.0025+.00018*t*t);
      g.drawImage(state().boulder,-101,-101,202,202);
      if(t<84) {
        g.globalAlpha=1-ease((t-37)/44);
        for(let i=0;i<12;i++) {
          g.rotate(PI/6);
          paint("M-23 -85L-14 -70 11 -52 31 -69 24 -86 0 -91Z",
            i%2?"#5d3548":"#412e45","#24172a",2);
          paint("M-23 -85L0 -91 24 -86",null,"#ffbc6a",4);
        }
        oval(0,0,63,63,"#382339");
        for(let i=0;i<9;i++) {
          g.rotate(PI*2/9);
          paint("M0 0L-30 -55 -3 -68 29 -51Z",i%2?"#593449":"#723849","#352134");
        }
      }
    });
    if(t>=38) {
      glow(x,y,208,ease((t-38)/53));
      lit(x,y,220);
      for(let i=0;i<36;i++) {
        const u=t-38-38*chance(i+70);
        if(u<=0 || u>60) continue;
        local(14945+(chance(i)-.5)*(120+7*u),467-u*(1.5+3*chance(i+42))+.14*u*u,()=>{
          paint("M-10 0L-4 -11 12 -2 5 10Z","#662e34","#ff9943",1.6);
        },u*.1+i);
      }
    }
    lit(14945,488,231);
  }

  function landscape(v) {
    g=ctx;lights.length=0;
    g.save();g.translate(0,-v.y);
    g.lineJoin=g.lineCap="round";
    vault(v);
    g.translate(-v.x,0);
    if(v.x<4170) camp();
    // One river under all the banks. Only draw the exposed stretches.
    basalt.forEach((p,i)=>{
      const [l,r]=[p[1],basalt[i+1]?.[0]??p[1]+130];
      if(nearView([l,r],v)) pool(l,r,heatLine(l));
    });
    for(const p of basalt) if(nearView(p,v)) rock(p);
    for(const [x,y,w] of [[54,492,161],[1188,402,97],[2290,429,92],[4075,465,124],
      [7342,444,107],[8776,460,145],[9790,522,109],[10347,522,171],[11125,243,81],
      [13270,457,147],[14599,390,102]]) {
      if(nearView([x,x+w],v)) sprite(9,x,y-w*.62,w);
    }
    if(v.x+v.w>2450 && v.x<4250) swimmer();
    if(v.x+v.w>4210 && v.x<7450) grove(v);
    for(const p of spire) if(nearView(p,v)) shelf(p);
    crust.forEach((p,i)=>{if(nearView(p,v)) shelf(p,i);});
    for(const p of falls) if(nearView([p[0],p[0]],v)) curtain(p);
    for(const p of vents) if(nearView([p[0],p[0]],v)) jet(p);
    if(v.x+v.w>14700) lastStone();
    for(const [x,,y] of level.checkpoints) {
      if(!nearView([x,x],v)) continue;
      const h=y+40;
      local(x,h,()=>{
        paint("M-26 0L-19 -13 -12 -16 -8 -28 9 -28 14 -15 26 -2Z","#65506b","#281533");
        paint("M-10 -22L-15 -8 14 -8 M-13 -18H12",null,"#ec9980",2);
        const active=state().flag?.spot[0]>=x;
        glow(0,-42,active?84:41,.59);
        g.save();glint(0,-40,active?15:9,"#ffdb63",.8+.2*sin(tickCount*.09));g.restore();
      });
      lit(x,h-28,105);
    }
    for(let i=0;i<52;i++) {
      const u=frac(tickCount/211+chance(i+838));
      const x=v.x+frac(chance(i+90)-v.x*.00074)*1160+13*sin(u*5+i);
      const y=639-576*u;
      oval(x,y,1+chance(i),1.7,"#ffb75e91");
    }
    g.restore();
  }

  function drawWinter(v) {
    const t=tickCount;
    local(cx()-v.x,feet()-20-v.y,()=>{
      g.rotate(player.roll*PI);
      const scale=40/MOMO.box;
      const size=MOMO.frame*scale;
      const src=state().cold;
      const cell=i=>g.drawImage(src,i*MOMO.frame,MOMO.rows[player.action]*MOMO.frame,
        MOMO.frame,MOMO.frame,-size/2,20-MOMO.ground*scale,size,size);
      cell(player.col);
      if(player.action==="hide") cell(player.col+1);
    });
    const f=clamp((t-40)/36,0,1);
    const hx=425-87*f, hy=491-232*f-112*sin(PI*f);
    lit(hx,hy-9,90);
    local(hx-v.x,hy-v.y,()=>{
      paint("M-17 1Q-17 -18 0 -19Q17 -18 17 1Z","#ffb526","#381c30");
      paint("M-21 1H22",null,"#ffd775",5);
      oval(10,-7,7,7,"#3e2441");oval(10,-7,4,4,"#fffaa4");
      glow(12,-7,43,.7);
    },2*PI*f);
  }

  function foreground(v) {
    const s=state(),t=tickCount;
    g.save();g.translate(-v.x,-v.y);
    if(s.intro) {
      for(let i=0;i<22;i++) {
        const u=t-6*chance(i);
        if(u<0 || u>76) continue;
        const scatter=Math.max(0,u-40);
        const y=u<40?-49+u*u*.30:440+scatter*(.22*scatter-7*chance(i*4));
        if(y>493) continue;
        local(210+(i%2?1:-1)*(36+chance(i+11)*(44+5*scatter)),y,()=>{
          paint("M-5 -3L0 -7 4 2 -1 7Z","#ddf9ff","#8bc0ed",1.3);
        },u*.22);
      }
    }
    if(!winter()) {
      const x=cx()+player.facing*9,y=feet()-(player.hidden?19:41);
      const n=s.bloom.filter(at=>at!==null).length;
      const glowSize=150+28*n+(s.found?55:0);
      lit(x,y,glowSize);
      lit(x+player.facing*93,y+10,glowSize*.88,.83);
      glow(x+player.facing*5,y,24,.33,"255,211,85");
      local(x,y,()=>{
        g.scale(player.facing,1);
        const beam=g.createLinearGradient(0,0,197,0);
        beam.addColorStop(0,"#fff19646");beam.addColorStop(1,"#ffd44400");
        paint("M0 -3L198 -44V81L0 4Z",beam);
      },0);
      const flee=s.exit?ease((t-s.exit.at-45)/43):0;
      if(n) moth(mix(cx()-45*player.facing,14736,flee)+14*cos(t*.04),mix(feet()-78,288,flee)+10*sin(t*.08),38,player.facing<0);
      if(s.found) moth(mix(cx()-78*player.facing,14706,flee)+11*sin(t*.06),mix(feet()-54,312,flee)+9*cos(t*.078),23,player.facing<0);
    } else lit(cx(),feet()-21,140);
    g.restore();
    // Permanent lava light, the moving helmet, moths and weak rock rims
    // all contribute before applying the falloff once at half resolution.
    const p=s.mask;
    const deep=ease((cx()-3940)/690)*ease((7650-cx())/640);
    p.globalCompositeOperation="source-over";
    p.clearRect(0,0,540,338);
    p.fillStyle="rgba(10,3,19,"+(.49+.37*deep+.25*ease((3000-cx())/2100))+")";
    p.fillRect(0,0,540,338);
    p.globalCompositeOperation="destination-out";
    for(const [x,y,r,amount] of lights) {
      const l=(x-v.x)/2,h=(y-v.y)/2;
      const light=p.createRadialGradient(l,h,0,l,h,r*.5);
      light.addColorStop(0,"rgba(0,0,0,"+amount+")");
      light.addColorStop(.45,"rgba(0,0,0,"+amount*.72+")");
      light.addColorStop(1,"transparent");
      p.fillStyle=light;p.fillRect(l-r/2,h-r/2,r,r);
    }
    g.drawImage(s.shade,0,0,1080,676);
    if(s.exit) {
      g.fillStyle="rgba(10,3,17,"+ease((t-s.exit.at-112)/35)+")";
      g.fillRect(0,0,v.w,v.h);
    }
  }

  function cues() {
    const s=state(),x=cx();
    if(s.intro || s.exit) return;
    let text;
    if(s.ride) text="Hold ↓ to duck under the teeth";
    else if(!s.landed && x>=2430 && x<2850) text="Jump onto the glowing back";
    else if(!s.found && at(...baby,105)) text="Hold ↓ to befriend the little one";
    else if(s.friendAt && tickCount-s.friendAt<105) text="Two little lights!";
    else if(roosts.some((r,i)=>s.bloom[i]===null && Math.abs(x-r.x)<=174))
      text="Hold ↓ by the mushrooms to call a moth";
    else if(x>7540 && x<7760) text="Drips warn of a lavafall";
    else if(x>10790 && x<11125 && feet()>340) text="Climb back to the left ↖";
    else if(x>11560 && x<11900) text="The crust is cracking!";
    else if(tickCount-s.flagAt<70) text="Checkpoint";
    else if(tickCount<224 && !s.flag) text="Lava Cave";
    if(!text) return;
    g.save();
    tag(text,540,43,17);
    if(s.still) {
      g.fillStyle="#ffdf7d";
      g.fillRect(458,66,164*s.still/24,4);
    }
    g.restore();
  }
  return {map,load,begin,scripted,wantsJump,floor,story,step,zoom,camera,landscape,winter,drawWinter,foreground,cues};
})();
