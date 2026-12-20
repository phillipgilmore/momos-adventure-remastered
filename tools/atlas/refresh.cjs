// Refresh the small, transparent print references from the game sheets.
// Optional. The print kit includes a snapshot so a simple PDF rebuild needs no JS.
// Run at the repo root with Node 20+ and sharp. Use local art first, then the
// two review commits for the opening and ending if not yet integrated.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const dest=path.join(__dirname,'refs');
fs.mkdirSync(dest,{recursive:true});
const refs={
  dash:['meadow/lost',21,48,585,460],tear:['meadow/lost',95,691,479,515],
  brave:['meadow/lost',673,645,545,579],pip:['meadow/pip',549,117,396,344],
  peek:['meadow/pip',536,1176,456,238],ship:['meadow/collector'],cage:['meadow/yard',39,7,554,608],
  fern:['volcano/ferns',2,633,617,605],dino:['sprites/long_neck.png',2280,0,570,320],
  rocket:['sprites/rocket.png',0,0,360,760],sleep:['sprites/sleeper_r.1.png'],
  rookie:['sprites/rookie_r.1.png'],warden:['sprites/earth_warden_r.1.png'],
  gate:['sprites/solar_warden_r.1.png'],mine:['ruby_mine/ore-cart.png'],
  statue:['ruby_mine/ancestor-seated.png'],gem:['ruby_mine/ruby.png'],
  sand:['beach/keep'],crab:['beach/wildlife',421,460,427,330],
  ray:['sprites/suncarpet_r.5.png'],spark:['sprites/sunspark_r.5.png'],
  swallow:['cloud/swallows',9,502,497,479],rabbit:['cloud/friends',524,12,487,466],
  pillow:['fall/momo',670,797,529,262],fall:['fall/momo',104,114,416,436],
  pilot:['fall/patrol',31,90,624,536],bird:['fall/wild',3,41,625,467],
  moth:['cave/wildlife',92,623,558,360],shroom:['cave/wildlife',108,259,536,348],
  egg:['run/hatchling',139,72,366,477],baby:['run/hatchling',697,84,479,460],
  jelly:['deep/lanterns',568,931,363,582],whale:['deep/whale',0,0,1254,345],
  shell:['deep/reef',510,540,497,441],turtle:['beach/turtles',676,700,560,445],
  trawler:['sea/trawler'],cub:['jungle/tiger',632,30,611,532],
  guardian:['jungle/guardian'],lotus:['jungle/plants',635,635,610,605],
  balloon:['leaf/balloons',1056,525,449,491],mum:['leaf/mother',89,0,482,612],
  oof:['leaf/mother',625,866,621,287],pair:['leaf/reunion',639,28,615,521],
  hug:['leaf/reunion',695,631,548,602]
};
for(const [id,row] of Object.entries({plain:0,miner:0,space:2,shades:1,scuba:1,winter:6,wings:2}))
  refs[id]=['sprites/momo_'+id+'.png',0,224*row,224,224];

function source(id) {
  const name='art/'+id+(id.endsWith('.png')?'':'.webp');
  if(fs.existsSync(name)) return fs.readFileSync(name);
  const rev=id.startsWith('meadow/')?'1d0f465':'bd6fc85';
  return execFileSync('git',['show',rev+':'+name],{maxBuffer:16000000});
}
(async()=>{
  for(const [key,[id,left,top,width,height]] of Object.entries(refs)) {
    const sheet=sharp(source(id));
    if(width) sheet.extract({left,top,width,height});
    const buf=await sheet.png().toBuffer();
    await sharp(buf).trim({threshold:14}).resize(362,316,{fit:'inside',withoutEnlargement:true})
      .png({palette:true,effort:5}).toFile(path.join(dest,key+'.png'));
  }
})().catch(err=>{console.error(err);process.exitCode=1});
