// Exercise the self-contained HTML file with networking disabled.
// Run after building. The second argument may point to another output folder.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

async function check(){
  const root=path.join(__dirname,'..');
  const dir=process.argv[2]||path.join(root,'swag');
  const boards=JSON.parse(fs.readFileSync(path.join(__dirname,'atlas','boards.json')));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const context=await browser.newContext({offline:true});
    const page=await context.newPage();
    const errors=[];
    context.on('weberror',err=>errors.push(err.error().message));
    await page.setContent(fs.readFileSync(path.join(dir,'momo_art_builder.html'),'utf8'));
    // Use the game's own declarations to check the routes. Only Ice and
    // Ruby implement distinct secret exits. The two old underwater blueNext
    // values are unused by LavaRun and Deep, which only emit a normal win.
    await page.addScriptTag({path:path.join(root,'js','levels.js')});
    const levels=await page.evaluate(()=>LEVELS);
    assert.deepEqual(Object.keys(boards).sort(),Object.keys(levels).sort());
    for(const [id,b] of Object.entries(boards)){
      const level=levels[id];
      const exits=level.next==='ending'?[]:[level.next];
      if(['ice','ruby'].includes(id))exits.push(level.blueNext);
      assert.deepEqual(b.to,exits,id);
    }
    assert.equal(await page.locator('article').count(),15);
    assert(await page.evaluate(()=>Array.from(document.images).every(img=>img.naturalWidth===1254)));
    for(const [route,count] of [['all',5],['sun',4],['lavaCave',3],['beach',3]]){
      await page.selectOption('#route',route);
      await page.pdf({preferCSSPageSize:true,printBackground:true});
      assert.equal(await page.locator('#paper section').count(),count);
      const chosen=await page.evaluate(()=>selection);
      assert.equal(chosen[0],'meadow');
      assert.equal(chosen.at(-1),'home');
      if(route!=='all')assert(chosen.includes(route));
    }
    await page.click('#clear');
    assert(await page.isDisabled('#print'));
    for(const key of ['Deep Sea','Ruby Mine','Hidden Jungle','The First Leaf'])
      await page.getByRole('button',{name:key,exact:true}).click();
    await page.getByRole('button',{name:'Move Ruby Mine earlier'}).click();
    const caption='Can the blue in the cub’s eyes echo the arch? <scene 3>';
    await page.getByLabel('Print caption for Hidden Jungle').fill(caption);
    const file=page.waitForEvent('download');
    await page.click('#save');
    const saved=await context.newPage();
    await saved.setContent(fs.readFileSync(await (await file).path(),'utf8'));
    await saved.pdf({preferCSSPageSize:true,printBackground:true});
    assert.deepEqual(await saved.locator('figcaption h2').allTextContents(),
      ['Ruby Mine','Deep Sea','Hidden Jungle','The First Leaf']);
    assert.equal(await saved.locator('figcaption div').nth(2).textContent(),caption);
    await saved.setViewportSize({width:375,height:755});
    assert(await saved.evaluate(()=>document.body.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Checked 15 worlds, 3 routes, print order, captions and offline save/reopen.');
  } finally {await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
