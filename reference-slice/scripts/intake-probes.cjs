/* Dependency-light component probes. Run with Node + TypeScript; no app imports,
 * database, browser, network or production data. The mocked paths do not establish
 * integration correctness. GC_REFERENCE_ROOT can point to the original archive slice
 * for negative controls; GC_TYPESCRIPT_PATH is an optional local TypeScript module path. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const ts = require(process.env.GC_TYPESCRIPT_PATH || 'typescript');
const root = process.env.GC_REFERENCE_ROOT || path.resolve(__dirname, '..');
function load(file, selected, imports = {}, extra = {}) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const code = selected ? sf.statements.filter(s => ts.isFunctionDeclaration(s) && selected.includes(s.name?.text)).map(s => s.getText(sf)).join('\n') : src;
  const out = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
  assert.equal(out.diagnostics.filter(d=>d.category === ts.DiagnosticCategory.Error).length, 0);
  const box = { exports: {}, console, require: name => { if (!Object.hasOwn(imports, name)) throw Error('Unexpected import: '+name); return imports[name]; }, ...extra };
  vm.runInNewContext(out.outputText, box);
  return box.exports;
}
// The real @gc/domain exports, so a renamed or narrowed export reaches the probes the way it reaches
// the app (PR #162: a hand-written stub kept an old field list and failed only in CI). Override only
// what a probe must control, and fail with the missing name instead of reading undefined.
function domain(overrides = {}) {
  const real = require(path.join(root, 'packages/domain/src/index.ts'));
  const values = { ...real, ...overrides };
  return new Proxy(values, { get(t, k) {
    if (typeof k === 'string' && !(k in t) && k !== '__esModule' && k !== 'then') throw Error(`@gc/domain has no export "${k}" (used by a probe)`);
    return t[k];
  } });
}
function table(initial, key) {
  const m = new Map(initial.map(x => [x[key], structuredClone(x)]));
  return { m, get: async k => structuredClone(m.get(k)), put: async x => {m.set(x[key], structuredClone(x));}, add: async x => {if(m.has(x[key])) throw Error("duplicate"); m.set(x[key], structuredClone(x));}, bulkPut: async xs => {for(const x of xs)m.set(x[key], structuredClone(x));}, update: async(k,p)=>{if(m.has(k))m.set(k,{...m.get(k),...structuredClone(p)});}, delete: async k=>m.delete(k), where: field=>({equals:v=>({toArray:async()=>[...m.values()].filter(x=>x[field]===v).map(x=>structuredClone(x)),sortBy:async s=>[...m.values()].filter(x=>x[field]===v).sort((a,b)=>String(a[s]).localeCompare(String(b[s]))).map(x=>structuredClone(x))})}) };
}
// These dependency-light probes use synthetic non-UUID identities and incomplete
// item rows. Runtime Zod schemas are exercised in tests/sync-response.test.ts.
const fixtureSchema = {safeParse: data => ({success:true,data})};
// Stub the new DB subtype only at this dependency-light seam. The real
// namespace, erasure and server identity checks use the integration suite.
class ProbeAccountDB {}
// Load the actual workspace-mode guard in the current slice. The original
// archived negative-control slice predates this module.
const modeFile = 'apps/web/src/workspace-mode.ts';
const mode = fs.existsSync(path.join(root,modeFile)) ? load(modeFile,null,{}, {URL,URLSearchParams}) : undefined;
const {syncOnce} = load('apps/web/src/sync-client.ts',null,{'@gc/domain':domain({PushResponse:fixtureSchema,PullResponse:fixtureSchema}), './account-db.ts':{AccountGreenCoreDB:ProbeAccountDB}, ...(mode ? {'./workspace-mode.ts':mode} : {})});
const now = '2026-12-01T10:00:00Z';
function mockDb() {return {items:table([{id:'i',workspaceId:'w',version:1,note:'initial',syncState:'synced'}],'id'),outbox:table([],'opId'),recovery:table([],'opId'),meta:table([{key:'membership:w',value:'1'}],'key'),transaction:async(...args)=>args.at(-1)()};}
if (mode) test('exercise database fails closed before any network or credential access',async()=>{
  const db=mockDb(); db.name=mode.EXERCISE_DATABASE_NAME;
  const report=await syncOnce(db,'w',{baseUrl:'http://fixture',headers:()=>{throw Error('credentials accessed');},fetch:async()=>{throw Error('network accessed');}});
  assert.equal(report.error,'exercise workspace is local only');
});
const response = x => ({ok:true,json:async()=>x});
const serverRow = {id:'i',workspaceId:'w',version:2,note:'server winning value',seq:2};
const pending = {opId:'p',workspaceId:'w',attempts:0,createdAt:'1',op:{opId:'p',itemId:'i',baseVersion:1,type:'patch',fields:{note:'local losing value'}}};
test('F-W12: a pending local edit cannot advance the cursor beyond skipped server state',async()=>{
  const db=mockDb();
  const first=await syncOnce(db,'w',{baseUrl:'http://fixture',fetch:async()=>{await db.items.update('i',{note:'local losing value',syncState:'pending'});await db.outbox.put(pending);return response({items:[serverRow],cursor:2,more:false});}});
  assert.equal(first.error,undefined);assert.equal((await db.meta.get('cursor:w')).value,0);
  const second=await syncOnce(db,'w',{baseUrl:'http://fixture',fetch:async url=>url.includes('/push')?response({results:[{opId:'p',status:'conflict',conflictId:'c',conflictingFields:['note'],serverVersion:2}]}):response({items:url.endsWith('since=0')?[serverRow]:[],cursor:2,more:false})});
  assert.equal(second.error,undefined);assert.equal((await db.items.get('i')).note,'server winning value');assert.equal((await db.items.get('i')).syncState,'conflict');assert.equal(db.outbox.m.size,0);assert.equal((await db.recovery.get('p')).op.fields.note,'local losing value');
});
test('partial push response does not delete the queued op',async()=>{
  const db=mockDb();await db.outbox.put(pending);
  const r=await syncOnce(db,'w',{baseUrl:'http://fixture',fetch:async()=>response({results:[]})});
  assert.match(r.error,/push results/);assert.equal(db.outbox.m.size,1);
});
test('scoped sync refuses a changed session without discarding pending intent',async()=>{
  const db=Object.assign(new ProbeAccountDB(),mockDb(),{accountId:'synthetic-account'});
  await db.outbox.put(pending);
  const r=await syncOnce(db,'w',{baseUrl:'http://fixture',headers:()=>({'X-GC-Account-ID':'other-account'}),fetch:async(url,init)=>{
    assert.match(url,/push$/);
    assert.equal(init.headers['x-gc-account-id'],'synthetic-account');
    assert.equal(init.headers['X-GC-Account-ID'],undefined);
    return {ok:false,status:409};
  }});
  assert.equal(r.error,'push HTTP 409');
  assert.equal(db.outbox.m.size,1);
});
const {reconcileNotices,noticePhase,isActive}=load('packages/sources/src/index.ts',['reconcileNotices','noticePhase','isActive']);
const alert={provider:'nve',providerId:'z-alert',msgType:'Alert',references:[],referenceKeys:[],retrievedAt:now,ingestion:'cap_event',status:'Actual',scope:'Public',sender:'test@example.invalid',sent:now,validFrom:'2026-12-03T00:00:00Z',validTo:'2026-12-04T00:00:00Z'};
const cancel={...alert,providerId:'a-cancel',msgType:'Cancel',references:['z-alert'],referenceKeys:[`test@example.invalid,z-alert,${now}`]};
test('CAP cancellation wins independent of identifier and arrival order',()=>{assert.equal(reconcileNotices([alert,cancel]).size,0);assert.equal(reconcileNotices([cancel,alert]).size,0);assert.equal(reconcileNotices([alert,{...cancel,status:'Test'}]).size,1);});
test('upcoming, in effect, expired, test and restricted notices differ',()=>{assert.equal(isActive(alert,new Date('2026-12-01')),false);assert.equal(noticePhase(alert,new Date('2026-12-01')),'upcoming');assert.equal(isActive(alert,new Date('2026-12-03T12:00:00Z')),true);assert.equal(isActive(alert,new Date('2026-12-04')),false);assert.equal(isActive({...alert,status:'Test'},new Date('2026-12-03T12:00:00Z')),false);assert.equal(isActive({...alert,scope:'Restricted'},new Date('2026-12-03T12:00:00Z')),false);});
test('production config fails closed',()=>{assert.throws(()=>load('apps/server/src/config.ts',null,{}, {process:{env:{NODE_ENV:'production'}}}),/not qualified for production/);});
const {applyOp}=load('apps/server/src/sync.ts',null,{'node:util':require('node:util'),'@gc/domain':domain({ItemFields:{partial:()=>({parse:x=>x})},conflictingFields:()=>{throw Error('version guard was skipped');}})});
const op={type:'patch',opId:'op',itemId:'item',baseVersion:999,fields:{title:'changed'},clientTime:now};
test('server rejects base version ahead of authoritative item',async()=>{
  const q=[];const c={query:async(sql,args)=>{q.push(sql); if(sql.includes('from ops'))return {rowCount:0,rows:[]};if(sql.includes('from items'))return {rowCount:1,rows:[{version:2,fields:{},field_versions:{},field_actors:{}}]};if(sql.includes('nextval'))return {rows:[{seq:'3'}]};return {rows:[]};}};
  const r=await applyOp(c,'w','a','member',op);assert.equal(r.status,'rejected');assert.equal(r.reason,'base version ahead of server');assert.ok(!q.some(s=>s.includes('update items')));
});
test('idempotency only returns duplicate for same operation and authorised actor',async()=>{
  const c={query:async sql=>sql.includes('from ops')?{rowCount:1,rows:[{result:{opId:'op',status:'applied',version:2,seq:3},workspace_id:'w',actor:'a',payload:op}]}:{rows:[]}};
  assert.equal((await applyOp(c,'w','a','member',op)).status,'duplicate');assert.equal((await applyOp(c,'w','a','member',{...op,fields:{title:'different'}})).status,'rejected');assert.equal((await applyOp(c,'w','b','member',op)).status,'rejected');assert.equal((await applyOp(c,'w','a','viewer',op)).status,'rejected');
});
