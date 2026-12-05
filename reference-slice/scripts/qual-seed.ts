// Synthetic accounts for a qualification host (docs/09-operations/synthetic-qualification-host.md).
// Usage: node scripts/qual-seed.ts https://<origin> [people=3] [group name]
// Signs up the bootstrap owner, creates one group, invites and signs up person1..N at example.test, and
// writes the e-mail addresses and generated passwords to accounts.local.txt (owner-readable only, git-ignored).
// GC_SEED_VIA=http://127.0.0.1:8787 sends the requests there while still naming <origin> as their origin
// (used by deploy/qualification/qual.sh inside the API container). GC_SEED_OUT=- prints the accounts
// file to standard output instead, for the caller to store; the summary then goes to standard error.
// Only reserved test domains: the server refuses any other address while GC_COMM=synthetic.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const [base, countArg, groupArg] = process.argv.slice(2);
if (!base || !/^https?:\/\/[^/]+$/.test(base)) { console.error("usage: node scripts/qual-seed.ts https://<origin> [people] [group]"); process.exit(2); }
const owner = process.env.GC_BOOTSTRAP_OWNER_EMAIL ?? "owner@example.test";
const domain = owner.split("@")[1];
const people = Number(countArg ?? 3);
const group = groupArg ?? "Øvelse";
if (!/(^|\.)(test|example|invalid|localhost)$|^example\.(com|net|org)$/.test(domain)) { console.error(`${owner} is not at a reserved test domain`); process.exit(2); }

class Session {
  cookie = "";
  async req(path: string, init: { method?: string; json?: unknown } = {}) {
    const headers: Record<string, string> = { origin: base, "content-type": "application/json" };
    if (this.cookie) headers.cookie = this.cookie;
    const res = await fetch((process.env.GC_SEED_VIA ?? base) + path, { method: init.method ?? "GET", headers, body: init.json === undefined ? undefined : JSON.stringify(init.json) });
    const set = res.headers.getSetCookie();
    if (set.length) this.cookie = set.map(c => c.split(";")[0]).join("; ");
    return res;
  }
}
const password = () => randomBytes(12).toString("base64url");
async function signUp(email: string, name: string, pw: string) {
  const s = new Session();
  const r = await s.req("/api/auth/sign-up/email", { method: "POST", json: { email, password: pw, name } });
  if (!r.ok) throw new Error(`sign-up ${email}: ${r.status} (an account may already exist; use a fresh database or another address)`);
  return s;
}

const lines: string[] = [];
const ownerPw = password();
const o = await signUp(owner, "Eier", ownerPw);
lines.push(`${owner}\t${ownerPw}`);
const g = await o.req("/api/workspaces", { method: "POST", json: { name: group, kind: "shared", icon: "shield" } });
if (!g.ok) throw new Error(`create group: ${g.status}`);
const ws = (await g.json()).id as string;
const names = ["Ada", "Bo", "Kim", "Liv", "Eli", "Tor", "Siv", "Ola"];
for (let i = 1; i <= people; i++) {
  const email = `person${i}@${domain}`, pw = password();
  const inv = await o.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email, role: "member" } });
  if (inv.status !== 201) throw new Error(`invite ${email}: ${inv.status}`);
  await signUp(email, names[(i - 1) % names.length] + (i > names.length ? ` ${i}` : ""), pw);
  lines.push(`${email}\t${pw}`);
}
const toStdout = process.env.GC_SEED_OUT === "-";
if (toStdout) process.stdout.write(lines.join("\n") + "\n");
else writeFileSync("accounts.local.txt", lines.join("\n") + "\n", { mode: 0o600 });
const say = toStdout ? console.error : console.log;
say(`Group "${group}" with ${people + 1} synthetic accounts. Addresses and passwords are in accounts.local.txt:`);
for (const l of lines) say("  " + l.split("\t")[0]);
