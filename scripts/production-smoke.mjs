import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

const origin='https://workspace.mightora.io';
const commit=process.argv[2]||process.env.GITHUB_SHA;
assert.match(commit||'',/^[a-f0-9]{40}$/,'Expected deployed commit required');
const marker=origin+'/build.json?commit='+commit;
let ready=false, lastError;
for(let attempt=1;attempt<=18;attempt++){
  try{
    const response=await fetch(origin+'/?commit='+commit,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cross-origin-opener-policy'),'same-origin');
    assert.equal(response.headers.get('cross-origin-embedder-policy'),'require-corp');
    assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin');
    assert.ok(response.headers.get('x-github-request-id'),'Expected GitHub Pages origin');
    assert.match(await response.text(),/Mightora Workspace/);
    const info=await fetch(marker,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(info.status,200);
    assert.equal((await info.json()).commit,commit,'Live commit mismatch');
    ready=true;break;
  }catch(error){lastError=error;console.log('Production check attempt '+attempt+': '+error.message);if(attempt<18)await delay(5000);}
}
if(!ready)throw lastError;
console.log('PASS live strict HTTPS, isolation headers and deployed commit '+commit);
const browser=await chromium.launch();
try{
  const context=await browser.newContext();
  const page=await context.newPage();
  page.on('pageerror',error=>console.error('Browser: '+error.message));
  const response=await page.goto(origin+'/',{waitUntil:'load',timeout:60000});
  assert.equal(response.status(),200);
  assert.equal(await page.evaluate(()=>crossOriginIsolated),true);
  const live=await page.evaluate(async url=>(await (await fetch(url,{cache:'no-store'})).json()).commit,marker);
  assert.equal(live,commit);
  assert.equal(await page.locator('#advanced-workspaces').getAttribute('open'),null);
  await page.locator('[data-workspace=essential]').waitFor({state:'visible'});
  await page.locator('#advanced-workspaces > summary').click();
  await page.locator('#local-desktop-setup > summary').waitFor({state:'visible'});
  assert.match(await page.locator('#local-desktop-setup > summary').textContent(),/Set up Linux desktop/);
  await page.locator('#local-desktop-setup > summary').click();
  await page.locator('#desktop-import').waitFor({state:'visible'});
  const packageManifest=await page.evaluate(async()=>await (await fetch('/desktop-bundle.json',{cache:'no-store'})).json());
  assert.deepEqual(packageManifest.packages,[],'No unreviewed public package binaries');
  assert.equal(await page.locator('#launch-desktop').isVisible(),false,'First-time launch requires a local bundle');
  console.log('PASS live local desktop setup UI and static-only package release gate');
  await page.locator('[data-workspace=essential]').click();
  await page.waitForFunction(()=>/Linux running locally|Boot failed:|Linux exited:/.test(document.querySelector('#status').textContent),{},{timeout:120000});
  assert.equal(await page.locator('#status').textContent(),'Linux running locally');
  const result=await page.evaluate(async()=> (await import('/app.js')).getMachine().exec('uname',['-s']));
  assert.equal(result.exitCode,0);
  assert.equal(result.stdout.trim(),'Linux');
  await page.locator('#stop').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Linux exited:'),{},{timeout:60000});
  console.log('PASS live Chromium Linux execution and clean shutdown');
}finally{await browser.close();}
