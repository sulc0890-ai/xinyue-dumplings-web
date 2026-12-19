import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const revision = 'b91a6cd02f284826f20245d358dde4ea437017d9';
const digest = '409ae0a6d3edf03e86c607f65f533281f02a8db749461dcef7868dbbe8b5e326';
const baseline = execFileSync('git',['show',revision+':index.html'],{maxBuffer:4*1024*1024});
if(createHash('sha256').update(baseline).digest('hex')!==digest) throw new Error('V19 baseline bytes changed');
const v19 = baseline.toString('utf8');
const candidate = readFileSync(new URL('../index.html',import.meta.url),'utf8');
const policy = JSON.parse(readFileSync(new URL('./policy.json',import.meta.url),'utf8'));
const ids = ['chicken','beef','pork'];
const names = ['雞毛餃子','麻牛餃子','酸寶餃子'];
const origin = 'http://xinyue.test/';
const epoch = new Date('2026-12-19T00:00:00Z');

async function open(page, html=candidate, reduced='no-preference') {
  await page.emulateMedia({reducedMotion:reduced});
  await page.clock.install({time:epoch});
  await page.clock.pauseAt(new Date(+epoch+1000));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url()===origin
    ? route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})
    : route.abort('blockedbyclient'));
  await page.goto(origin);
  return errors;
}
const advance = (page,ms)=>page.clock.runFor(ms);
function reordered(html) {
  const cards=[...html.matchAll(/<article class="dish(?:\s[^"]*)?">[\s\S]*?<\/article>/g)];
  if(cards.length!==3) throw new Error('V19 product fixture did not find exactly three card blocks');
  return html.replace(/<article class="dish(?:\s[^"]*)?">[\s\S]*?<\/article>/g,(()=>{let i=0;return ()=>cards[[2,0,1][i++]][0]})());
}
const card = (page,id)=>page.locator('.dish').filter({has:page.locator('#'+id+'-flavor')}).locator('img');
async function taste(page,id,name) {
  const src=await card(page,id).getAttribute('src');
  expect(src?.startsWith('data:image/webp;base64,')).toBe(true);
  await page.locator('#tab-'+id).click();
  await expect(page.locator('#table-photo')).toHaveAttribute('src',src);
  await expect(page.locator('#table-caption')).toContainText(name);
  const button=page.locator('#panel-'+id+' .detail');
  await button.click();
  await expect(page.locator('#dish-dialog')).toBeVisible();
  await expect(page.locator('#dname')).toHaveText(name);
  await expect(page.locator('#dimage')).toHaveAttribute('src',src);
  await page.keyboard.press('Escape');
  await expect(page.locator('#dish-dialog')).toBeHidden();
  await expect(button).toBeFocused();
}
async function prepareScreenshot(page) {
  await page.evaluate(async ()=>{
    for (const i of document.images) if(i.getAttribute('src')) i.loading='eager';
    await document.fonts.ready;
    await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));
  });
}
function pixelDiff(a,b) {
  const x=PNG.sync.read(a),y=PNG.sync.read(b);
  expect([y.width,y.height]).toEqual([x.width,x.height]);
  const delta=new PNG({width:x.width,height:x.height});
  return {n:pixelmatch(x.data,y.data,delta.data,x.width,x.height,{threshold:0,includeAA:true}),png:PNG.sync.write(delta)};
}

for(const v of [{label:'desktop',width:1440,height:900},{label:'mobile',width:390,height:844}]){
  test.describe(v.label,()=>{
    test.use({viewport:{width:v.width,height:v.height}});
    test('matches pinned V19 full-page visual baseline',async ({context,page},info)=>{
      const old=await context.newPage();
      const oldErrors=await open(old,v19,'reduce'), newErrors=await open(page,candidate,'reduce');
      await prepareScreenshot(old); await prepareScreenshot(page);
      const a=await old.screenshot({path:info.outputPath('v19-baseline.png'),fullPage:true,animations:'disabled',scale:'css'});
      const b=await page.screenshot({path:info.outputPath('candidate.png'),fullPage:true,animations:'disabled',scale:'css'});
      const result=pixelDiff(a,b);
      await info.attach('visual-result',{body:JSON.stringify({width:v.width,height:v.height,differentPixels:result.n,baseline:digest}),contentType:'application/json'});
      if(result.n) await info.attach('pixel-diff',{body:result.png,contentType:'image/png'});
      expect(result.n).toBe(0);
      expect([...oldErrors,...newErrors]).toEqual([]);
    });

    test('three flavors, embedded images, table panels and dialogs',async ({page})=>{
      const errors=await open(page,candidate,'reduce');
      for(let i=0;i<3;i++) await taste(page,ids[i],names[i]);
      await prepareScreenshot(page);
      const loaded=await page.locator('img[src^="data:"]').evaluateAll(items=>items.every(x=>x.complete&&x.naturalWidth>0));
      expect(loaded).toBe(true);
      expect(errors).toEqual([]);
    });

    test('cycles all four banner slides and starts transition classes at 3000ms',async ({page})=>{
      const errors=await open(page);
      const status=page.locator('#banner-status');
      await expect(status).toContainText('01 / 04');
      await advance(page,2999);
      await expect(status).toContainText('01 / 04');
      await advance(page,1);
      for(let i=1;i<=4;i++){
        if(i>1) await advance(page,3000);
        const n=i%4;
        await expect(status).toContainText('0'+(n+1)+' / 04');
        await expect(page.locator('[data-hero-copy="'+n+'"]')).toHaveClass(/animate/);
        await expect(page.locator('[data-hero-image="'+n+'"]')).toHaveClass(/is-current/);
        await expect(page.locator('.banner-indicators span.is-current')).toHaveCount(1);
        const animation=await page.locator('[data-hero-copy="'+n+'"] h2, [data-hero-copy="'+n+'"] h1').first().evaluate(el=>getComputedStyle(el.closest('.banner-copy')).animationName);
        expect(animation).toBe('banner-copy-in');
      }
      expect(errors).toEqual([]);
    });
  });
}

test('tap an occasion, navigate tabs by keyboard and keep reduced motion',async ({page})=>{
  await open(page,candidate,'reduce');
  await page.locator('[data-scene-pair="beef"]').click();
  await expect(page.locator('#tab-beef')).toHaveAttribute('aria-selected','true');
  await page.locator('#tab-beef').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-pork')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.locator('#tab-chicken')).toBeFocused();
  await advance(page,6000);
  await expect(page.locator('#tab-chicken')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#explode-replay')).toBeHidden();
  const motion=await page.locator('.steam path').first().evaluate(el=>getComputedStyle(el).animationName);
  expect(motion).toBe('none');
});

test('exploded drawing buttons select three layers and replay animation',async ({page})=>{
  await open(page);
  const figure=page.locator('#blueprint');
  await figure.scrollIntoViewIfNeeded();
  for(const layer of ['skin','filling','juice']){
    const part=page.locator('.part[data-layer="'+layer+'"]');
    await part.click();
    await expect(figure).toHaveAttribute('data-layer',layer);
    await expect(part).toHaveAttribute('aria-pressed','true');
  }
  await page.locator('#explode-replay').click();
  await expect(figure).toHaveClass(/x-play/);
  await advance(page,1300);
  await expect(figure).not.toHaveClass(/x-play/);
});

test('table advances five seconds when visible and pauses with dialog open',async ({page})=>{
  await open(page);
  const tab=page.locator('#tab-chicken');
  await tab.scrollIntoViewIfNeeded();
  await expect(tab).toBeInViewport();
  // Let the actual IntersectionObserver callback run before testing its virtual clock.
  await advance(page,100);
  await advance(page,5001);
  await expect(page.locator('#tab-beef')).toHaveAttribute('aria-selected','true');
  await page.locator('#panel-beef .detail').click();
  await advance(page,5001);
  await expect(page.locator('#tab-beef')).toHaveAttribute('aria-selected','true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dish-dialog')).toBeHidden();
});

test('mobile menu opens at 730px, closes on Escape and hides at 731px',async ({page})=>{
  await page.setViewportSize({width:730,height:844});
  await open(page);
  const menu=page.locator('#navtoggle');
  await expect(menu).toBeVisible();await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded','false');
  await expect(menu).toBeFocused();
  await page.setViewportSize({width:731,height:844});
  await expect(menu).toBeHidden();
});

test('pinned V19 reproduces the known wrong image after reordering',async ({page})=>{
  await open(page,reordered(v19),'reduce');
  const expected=await card(page,'chicken').getAttribute('src');
  await page.locator('#tab-chicken').click();
  const observed=await page.locator('#table-photo').getAttribute('src');
  expect(observed).not.toBe(expected);
  expect(observed).toBe(await card(page,'pork').getAttribute('src'));
  await page.locator('#panel-chicken .detail').click();
  expect(await page.locator('#dimage').getAttribute('src')).toBe(observed);
});

test('candidate keeps all three product photos after reordering',async ({page})=>{
  test.skip(!policy.requireKeyedProducts && process.env.REQUIRE_KEYED_VERIFY!=='1','P3-A gate intentionally not enabled on the V19 baseline branch');
  await open(page,reordered(candidate),'reduce');
  for(let i=0;i<3;i++){
    await taste(page,ids[i],names[i]);
    const hero=page.locator('[data-hero-image="'+(i+1)+'"]');
    expect(await hero.getAttribute('src')).toBe(await card(page,ids[i]).getAttribute('src'));
  }
});
