// This rehearsal uses only two disposable databases in the isolated CI service.
// No production DB URL, owner credential, network host or real account is accepted.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import pg from "pg";
import { newItemFields, type Op } from "@gc/domain";

const mode = process.argv[2];
const statePath = process.argv[3];
const dbName = mode === "seed" ? "greencore_restore_source" : "greencore_restore_target";
assert.ok(mode === "seed" || mode === "verify");
assert.ok(statePath);
assert.equal(process.env.GC_ALLOW_RESTORE_REHEARSAL, "1");
assert.notEqual(process.env.NODE_ENV, "production");
for (const [key, role] of [["GC_APP_DATABASE_URL","gc_app"],["GC_OWNER_DATABASE_URL","gc_owner"]] as const) {
  const u = new URL(process.env[key] ?? "");
  assert.equal(u.protocol,"postgres:");
  assert.equal(u.hostname,"127.0.0.1");
  assert.equal(u.port,"5432");
  assert.equal(u.username,role);
  assert.equal(u.pathname,"/"+dbName);
  assert.equal(u.search,"");
  assert.equal(u.hash,"");
}
const { app } = await import("../apps/server/src/app.ts");
const { pool } = await import("../apps/server/src/db.ts");
const { closeAuth } = await import("../apps/server/src/auth.ts");
const { migrate } = await import("../apps/server/src/migrate.ts");
const ownerDb = new pg.Client({ connectionString:process.env.GC_OWNER_DATABASE_URL });
const base = "http://127.0.0.1:8787";
const password = "synthetic-rehearsal-" + randomUUID();
const now = () => new Date().toISOString();
class Client {
  cookie = "";
  async request(path: string, method = "GET", json?: unknown, extra: Record<string,string> = {}) {
    const headers: Record<string,string> = { origin:base, ...extra };
    if (this.cookie) headers.cookie = this.cookie;
    if (json !== undefined) headers["content-type"] = "application/json";
    const res = await app.request(base+path,{method,headers,body:json === undefined ? undefined : JSON.stringify(json)});
    const sc = res.headers.getSetCookie();
    if (sc.length) this.cookie = sc.map(c=>c.split(";")[0]).join("; ");
    return res;
  }
  async sign(email: string, secret: string, signup = false) {
    const r = await this.request("/api/auth/"+(signup?"sign-up":"sign-in")+"/email","POST",{email,password:secret,...(signup?{name:"Synthetic fixture"}:{})});
    assert.equal(r.status,200);
    assert.ok(this.cookie);
    return (await r.json()).user.id as string;
  }
  // Every push and pull names the caller's current membership (GC-PROD-02).
  async member(ws:string) {
    const list=await (await this.request("/api/workspaces")).json() as {id:string;generation:string}[];
    return {"x-gc-member-generation":list.find(w=>w.id===ws)?.generation ?? ""};
  }
  async push(ws:string,op:Op) {
    const r=await this.request("/api/workspaces/"+ws+"/push","POST",{ops:[op]},await this.member(ws));
    assert.equal(r.status,200);
    return (await r.json()).results[0];
  }
  async pull(ws:string) {
    const r=await this.request("/api/workspaces/"+ws+"/pull?since=0","GET",undefined,await this.member(ws));
    assert.equal(r.status,200);
    return r.json();
  }
}
const ownerEmail="restore-owner@example.test", memberEmail="restore-member@example.test";
async function snapshot() {
  const counts:Record<string,number>={};
  for (const table of ["workspaces","memberships","invitations","items","ops","conflicts","schema_migrations","user","account","session"]) {
    const r=await ownerDb.query('select count(*)::int as n from "'+table+'"');
    counts[table]=r.rows[0].n;
  }
  const migrations=(await ownerDb.query("select name, sha256 from schema_migrations order by name")).rows;
  const items=(await ownerDb.query("select id, version, deleted, fields, field_versions, field_actors, field_replicas, last_seq, ST_AsText(geom) as geom from items order by id")).rows;
  const ops=(await ownerDb.query("select seq, op_id, actor, payload, result from ops order by seq")).rows;
  const conflicts=(await ownerDb.query("select id, item_id, op_id, fields, proposed, server_values, server_version from conflicts order by id")).rows;
  const members=(await ownerDb.query("select workspace_id,user_id,role from memberships order by workspace_id,user_id")).rows;
  return {counts,migrations,items,ops,conflicts,members};
}
try {
  await ownerDb.connect();
  if (mode==="seed") {
    await migrate();
    const owner=new Client(), member=new Client();
    await owner.sign(ownerEmail,password,true);
    const made=await owner.request("/api/workspaces","POST",{name:"Synthetic restore",kind:"exercise"});
    assert.equal(made.status,201);
    const ws=(await made.json()).id as string;
    assert.equal((await owner.request("/api/workspaces/"+ws+"/invitations","POST",{email:memberEmail,role:"member"})).status,201);
    const memberId=await member.sign(memberEmail,password,true);
    const itemId=randomUUID();
    const create:Op={type:"create",opId:randomUUID(),itemId,clientTime:now(),fields:{...newItemFields("point",{type:"Point",coordinates:[11,60]}),note:"initial"}};
    assert.equal((await owner.push(ws,create)).status,"applied");
    const change:Op={type:"patch",opId:randomUUID(),itemId,baseVersion:1,clientTime:now(),fields:{note:"authoritative fixture"}};
    assert.equal((await owner.push(ws,change)).status,"applied");
    const losing:Op={type:"patch",opId:randomUUID(),itemId,baseVersion:1,clientTime:now(),fields:{note:"conflicting fixture"}};
    const conflict=await member.push(ws,losing);
    assert.equal(conflict.status,"conflict");
    assert.equal((await owner.request("/api/workspaces/"+ws+"/members/"+memberId,"DELETE")).status,204);
    assert.equal((await member.request("/api/workspaces/"+ws+"/pull?since=0")).status,404);
    const before=await snapshot();
    assert.equal(before.counts.conflicts,1);
    assert.equal(before.counts.items,1);
    assert.equal(before.counts.memberships,1);
    // Ephemeral synthetic-only state, not uploaded or committed.
    writeFileSync(statePath,JSON.stringify({ws,create,change,memberId,password,oldCookie:owner.cookie,before}),{mode:0o600,flag:"wx"});
    console.log("RESTORE_SEED_OK: synthetic item, operation log, conflict, revocation and sessions");
  } else {
    const state=JSON.parse(readFileSync(statePath,"utf8"));
    assert.deepEqual(await snapshot(),state.before);
    await migrate();
    assert.deepEqual(await snapshot(),state.before);
    // A restored authentication database can resurrect sessions; deny every
    // snapshot session before allowing the synthetic service to be used.
    await ownerDb.query('delete from "session"');
    assert.equal((await ownerDb.query('select count(*)::int as n from "session"')).rows[0].n,0);
    const old=new Client(); old.cookie=state.oldCookie;
    assert.equal((await old.request("/api/workspaces")).status,401);
    const owner=new Client(), member=new Client();
    await owner.sign(ownerEmail,state.password);
    await member.sign(memberEmail,state.password);
    assert.equal((await member.request("/api/workspaces/"+state.ws+"/pull?since=0")).status,404);
    const cached=await owner.push(state.ws,state.create);
    assert.equal(cached.status,"duplicate");
    assert.equal((await snapshot()).counts.ops,state.before.counts.ops);
    const pulled=await owner.pull(state.ws);
    assert.equal(pulled.items.length,1);
    assert.equal(pulled.items[0].note,"authoritative fixture");
    assert.equal((await owner.request("/api/workspaces/"+state.ws+"/conflicts")).status,200);
    const fresh:Op={type:"patch",opId:randomUUID(),itemId:state.create.itemId,baseVersion:pulled.items[0].version,clientTime:now(),fields:{title:"post-restore fixture"}};
    const after=await owner.push(state.ws,fresh);
    assert.equal(after.status,"applied");
    assert.ok(after.seq>Math.max(...state.before.ops.map((o:any)=>Number(o.seq))));
    assert.equal((await owner.pull(state.ws)).items[0].title,"post-restore fixture");
    // Verify runtime role cannot read the revoked member's workspace through RLS.
    const c=await pool.connect();
    try { await c.query("begin"); await c.query("select set_config('app.user_id',$1,true)",[state.memberId]); assert.equal((await c.query("select id from items where workspace_id=$1",[state.ws])).rowCount,0); }
    finally { await c.query("rollback"); c.release(); }
    console.log("RESTORE_VERIFY_OK: exact selected records, migration ledger, invalidated sessions, RLS, replay and sequence");
  }
} finally {
  await ownerDb.end();
  await pool.end();
  await closeAuth();
}
