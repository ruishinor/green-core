// Start an owner-only browser window for the locally built, unmodified web app.
// No use on a shared device/profile, no credentials, no API or external sources.
const {createRequire} = require('node:module');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs/promises');
const req=createRequire(path.resolve('package.json'));
const {chromium}=req('@playwright/test');
const origin='http://127.0.0.1:4189', tag='gc-v2-private-research-profile-v1';
async function main(){
 const smoke=process.argv[2]==='--smoke';
 if(process.argv.length>(smoke?3:2)) throw Error('Usage: play-private.cjs [--smoke]');
 const dir=smoke?await fs.mkdtemp(path.join(os.tmpdir(),'gc-v2-smoke-')):path.join(os.homedir(),'.green-core-game-notes-v2');
 const sentinel=path.join(dir,'.purpose');
 try {if(!smoke) await fs.mkdir(dir,{mode:0o700}); await fs.writeFile(sentinel,tag,{flag:'wx',mode:0o600})}
 catch(e){if(e.code!=='EEXIST')throw e;if(!(await fs.lstat(dir)).isDirectory()||await fs.readFile(sentinel,'utf8')!==tag)throw Error('Not a recognized dedicated profile; no changes made.')}
 let ctx;
 try {
  ctx=await chromium.launchPersistentContext(dir,{headless:smoke,serviceWorkers:'block',locale:'nb-NO',permissions:[],args:['--disable-background-networking','--enable-unsafe-swiftshader'],...(process.env.GC_TEST_CHROMIUM?{executablePath:process.env.GC_TEST_CHROMIUM}:{})});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return (['data:','blob:'].includes(u.protocol)||(u.origin===origin&&!u.pathname.startsWith('/api'))) ? r.continue():r.abort('blockedbyclient')});
  await ctx.routeWebSocket('**/*',ws=>ws.close());
  const p=ctx.pages()[0]||await ctx.newPage(); await p.goto(origin);
  await p.getByRole('tab',{name:/^(Liste|List)$/}).click();
  await p.getByRole('button',{name:/^(Legg til notat|Add note)$/}).waitFor();
  console.log('Dedicated List is ready. API, external page requests, WebSockets and service workers are blocked.');
  if(!smoke) {console.log('Close this browser or press Enter here to finish.');process.stdin.resume();await Promise.race([new Promise(res=>ctx.once('close',res)),new Promise(res=>process.stdin.once('data',res))]);process.stdin.pause();}
 } finally {if(ctx)await ctx.close().catch(()=>{});if(smoke)await fs.rm(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
