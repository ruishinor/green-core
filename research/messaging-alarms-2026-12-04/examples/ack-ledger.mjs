// ack-ledger.mjs — idempotent alert/acknowledgement handling with dedup keys.
// Reference implementation for WP-4.12. In-memory stand-in for the PostgreSQL tables
// proposed in sql/007_group_alerts.sql; the rules are the same:
//  1. opId is the idempotency key. Same opId + same canonical payload + same actor
//     → return the ORIGINAL result (status "duplicate"), change nothing.
//     Same opId with a different payload or actor → reject ("operation identity mismatch"),
//     exactly like reference-slice/apps/server/src/sync.ts does for item ops.
//  2. Every accepted command gets a strictly increasing per-workspace seq (pull cursor).
//  3. A member's current answer is their response with the highest seq (last writer wins
//     per member; answers are never merged).
//  4. The first "taking" (by seq) is the claimer; a later "taking" is still stored but
//     the client shows "Allerede tatt av …" / "Already taken by …".
import { createHash } from "node:crypto";

/** Canonical JSON: sorted keys, no whitespace. Stable digest for idempotency checks. */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
}
export const digest = (value) => createHash("sha256").update(canonicalJson(value)).digest("hex");

export class AlertLedger {
  constructor() { this.seq = 0; this.ops = new Map(); this.alerts = new Map(); this.responses = []; }

  /** Apply one command as `actor`. Returns a result object; never throws for client errors. */
  apply(actor, cmd, serverNow) {
    const key = cmd.opId, d = digest(cmd);
    const prior = this.ops.get(key);
    if (prior) {
      if (prior.actor !== actor || prior.digest !== d) return { opId: key, status: "rejected", reason: "operation identity mismatch" };
      return { ...prior.result, status: prior.result.status === "applied" ? "duplicate" : prior.result.status };
    }
    let result;
    if (cmd.msgType === "Alert") {
      if (this.alerts.has(cmd.identifier)) result = { opId: key, status: "rejected", reason: "alert already exists" };
      else {
        const seq = ++this.seq;
        this.alerts.set(cmd.identifier, { id: cmd.identifier, sender: actor, addresses: new Set(cmd.addresses), status: "active", seq, storedAt: serverNow });
        result = { opId: key, status: "applied", seq };
      }
    } else if (cmd.msgType === "Ack") {
      const alert = this.alerts.get(cmd.references[0]);
      if (!alert || !(alert.addresses.has(actor))) result = { opId: key, status: "rejected", reason: "not an addressee" };
      else if (alert.status !== "active") result = { opId: key, status: "rejected", reason: `alert is ${alert.status}` };
      else {
        const seq = ++this.seq;
        this.responses.push({ alertId: alert.id, responder: actor, response: cmd.response, seq, at: serverNow });
        result = { opId: key, status: "applied", seq };
      }
    } else if (cmd.msgType === "Cancel") {
      const alert = this.alerts.get(cmd.references[0]);
      if (!alert || alert.sender !== actor) result = { opId: key, status: "rejected", reason: "only the sender may cancel" };
      else { const seq = ++this.seq; alert.status = "cancelled"; result = { opId: key, status: "applied", seq }; }
    } else result = { opId: key, status: "rejected", reason: "unsupported msgType" };
    this.ops.set(key, { actor, digest: d, result });
    return result;
  }

  /** Current answer per member, the claimer and who has not answered. */
  summary(alertId) {
    const alert = this.alerts.get(alertId);
    const latest = new Map();
    for (const r of this.responses.filter(r => r.alertId === alertId).sort((a, b) => a.seq - b.seq)) latest.set(r.responder, r);
    const takers = [...latest.values()].filter(r => r.response === "taking").sort((a, b) => a.seq - b.seq);
    return {
      status: alert.status,
      claimer: takers[0]?.responder ?? null,
      alsoTaking: takers.slice(1).map(r => r.responder),
      answers: Object.fromEntries([...latest].map(([m, r]) => [m, r.response])),
      unanswered: [...alert.addresses].filter(m => !latest.has(m)),
    };
  }
}

/**
 * Escalation plan evaluation (pure). rings = [{afterMs, action}], e.g.
 *  [{afterMs: 120000, action: "show_call_prompt_to_sender"}, {afterMs: 300000, action: "notify_next_ring"}].
 * Returns the actions that are due and not yet done. Uses server time only.
 */
export function dueEscalations({ storedAt, claimer, status }, rings, done, serverNow) {
  if (status !== "active" || claimer) return [];
  return rings.filter(r => serverNow - storedAt >= r.afterMs && !done.has(r.action)).map(r => r.action);
}

/** Small seeded PRNG (mulberry32) so failure-injection runs are reproducible. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
