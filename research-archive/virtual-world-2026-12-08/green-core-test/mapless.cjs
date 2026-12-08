// Original acceptance runner; imports the owner's installed test driver, not application code.
// Run in a disposable reference-slice checkout with a prebuilt local preview (see README).
const {createRequire} = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const req = createRequire(path.resolve('package.json'));
const {chromium, expect} = req('@playwright/test');
const origin = 'http://127.0.0.1:4189';
const flags = {serviceWorkers:'block', locale:'nb-NO', viewport:{width:1280,height:840}};
const check = (v,m) => {assert.ok(v,m); console.log('PASS: '+m)};
async function main(){
 const browser=await chromium.launch({...(process.env.GC_TEST_CHROMIUM ? {executablePath:process.env.GC_TEST_CHROMIUM}:{}),args:['--enable-unsafe-swiftshader']});
 const denied=new Set();
 async function fresh(){
   const ctx=await browser.newContext(flags);
   await ctx.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(['data:','blob:'].includes(u.protocol) || (u.origin===origin && !u.pathname.startsWith('/api'))) return r.continue();
     denied.add(u.origin); return r.abort('blockedbyclient');
   });
   const p=await ctx.newPage(); await p.goto(origin); return p;
 }
 async function archive(p){
   await p.getByRole('button',{name:'Arbeidsområde og filer'}).click();
   await p.getByRole('menuitem',{name:'Sikkerhetskopi av arbeidsområdet'}).click();
   return p.getByRole('dialog');
 }
 async function restore(d,bytes){
   await d.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:bytes});
   await d.getByRole('button',{name:'Gjenopprett fra valgt fil'}).click();
 }
 try {
  const p=await fresh();
  const tab=n=>p.getByRole('tab',{name:n,exact:true});
  const editor=p.getByRole('region',{name:'Valgt element'});
  const note='Synthetic Riverglades: revisit my candidate meeting place';
  const task='Check which entrance I meant';
  await tab('Liste').click();
  await p.getByRole('button',{name:'Legg til notat'}).click();
  await editor.getByRole('textbox',{name:'Tittel'}).fill(note);
  await editor.getByRole('textbox',{name:'Notat',exact:true}).fill('Synthetic example only. Compare the upper and lower approach next visit.');
  const more=editor.locator('details.more-details'); if(!await more.evaluate(e=>e.open)) await more.locator('summary').click();
  check(await editor.getByRole('textbox',{name:'Sted',exact:true}).count()===0,'no dedicated place-label input on an unpositioned note');
  await editor.getByRole('button',{name:'Lagre',exact:true}).click();
  await tab('Plan').click(); await p.getByRole('button',{name:'Legg til oppgave'}).click();
  await editor.getByRole('textbox',{name:'Tittel'}).fill(task);
  await editor.getByRole('button',{name:'Lagre',exact:true}).click();
  const row=p.locator('.task-row').filter({hasText:task});
  await row.locator('.task-status-toggle').click(); await expect(row).toHaveAttribute('data-task-status','done');
  await p.reload(); await tab('Liste').click();
  await p.getByRole('searchbox').fill('Riverglades');
  await expect(p.locator('[data-item-row]').filter({hasText:note})).toBeVisible();
  check(await p.locator('[data-item-row]').count()===1,'note retrieved by zone after reload without returning unrelated task');
  const d=await archive(p); const downloaded=p.waitForEvent('download'); await d.getByRole('button',{name:'Last ned sikkerhetskopi'}).click();
  const blob=await fs.readFile(await (await downloaded).path()); const snap=JSON.parse(blob);
  check(snap.items.length===2 && snap.items.every(i=>i.geometry===null && !i.locationLabel),'personal archive contains only two geometry-free records');
  check(snap.items.some(i=>i.title===task && i.kind==='task' && i.workStatus==='done'),'task completion survived reload and export');
  const p2=await fresh(); await p2.getByRole('tab',{name:'Liste',exact:true}).click(); const d2=await archive(p2);
  await restore(d2,Buffer.from(JSON.stringify({format:'virtual-zone-research/1',markers:[{x:0.25,y:0.75}]})));
  await expect(d2.getByRole('alert')).toContainText('Handlingen kunne ikke fullføres');
  await restore(d2,blob); await expect(d2.getByText('Arbeidsområdet er gjenopprettet.',{exact:true})).toBeVisible();
  check(true,'foreign archive rejected, then native backup restored into a separate empty profile');
  await restore(d2,blob); await expect(d2.getByRole('alert')).toContainText('Handlingen kunne ikke fullføres');
  await d2.getByRole('button',{name:'Lukk',exact:true}).click();
  await expect(p2.locator('[data-item-row]').filter({hasText:note})).toBeVisible();
  check(await p2.locator('[data-item-row]').count()===2,'second restore refused overwrite; both saved rows remain');
  console.log('Browser:',browser.version(),'; blocked request origins (including any nonlocal map sources):',JSON.stringify([...denied].sort()),'; archive format:',snap.format);
 } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
