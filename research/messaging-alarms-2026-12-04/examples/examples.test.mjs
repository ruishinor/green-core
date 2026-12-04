// examples.test.mjs — run with: node --test   (Node 22 built-in test runner; no packages)
import test from "node:test";
import assert from "node:assert/strict";
import { formatDecimal, formatDDM, toUtm, toUtmSnyder, utmZone, formatUtm, geoUri } from "./coordinates.mjs";
import { normalisePhone, buildHelpMessage, smsSegments, smsUri, smsPlatform, telUri } from "./help-message.mjs";
import { helpInitial, helpReduce, alertInitial, alertReduce, HOLD_MS, COUNTDOWN_MS } from "./assistance-state-machine.mjs";
import { validateAlertCommand, lockScreenPush, pushHeaders, classifyPushResponse } from "./group-alert-validator.mjs";
import { AlertLedger, canonicalJson, dueEscalations, rng } from "./ack-ledger.mjs";

/* ---------- coordinates ---------- */
test("UTM: central meridian of zone 32 at 60°N gives E 500000 and k0 × meridian arc", () => {
  const u = toUtm(60, 9);
  assert.equal(u.zone, 32);
  assert.ok(Math.abs(u.easting - 500000) < 1e-6);
  // Meridian arc length to 60° on WGS84 = 6 654 072.819 m; × 0.9996 = 6 651 411.190 m
  assert.ok(Math.abs(u.northing - 6651411.19) < 0.01, `northing ${u.northing}`);
});
test("UTM: Krüger series and Snyder series agree to < 1 cm across Norway", () => {
  for (const [lat, lon] of [[58.1, 7.9], [59.91273, 10.74609], [63.43, 10.39], [69.65, 18.96], [70.66, 23.68], [62.47, 6.15], [78.22, 15.65]]) {
    const a = toUtm(lat, lon), b = toUtmSnyder(lat, lon);
    assert.equal(a.zone, b.zone);
    assert.ok(Math.abs(a.easting - b.easting) < 0.01 && Math.abs(a.northing - b.northing) < 0.01, `${lat},${lon}: ${a.easting - b.easting}, ${a.northing - b.northing}`);
  }
});
test("UTM zone exceptions: Bergen is 32 (not 31), Longyearbyen is 33", () => {
  assert.equal(utmZone(60.39, 5.32), 32);
  assert.equal(utmZone(78.22, 15.65), 33);
  assert.equal(utmZone(-33, 151), null); // southern hemisphere not handled here
});
test("DDM uses Ø/V in Norwegian and E/W in English, and carries minute rounding", () => {
  assert.equal(formatDDM(59.91273, 10.74609, "nb"), "N 59° 54.764' Ø 010° 44.765'");
  assert.equal(formatDDM(59.91273, -10.74609, "en"), "N 59° 54.764' W 010° 44.765'");
  assert.equal(formatDDM(59.9999999, 10, "en"), "N 60° 00.000' E 010° 00.000'");
});
test("decimal format and geo URI", () => {
  assert.equal(formatDecimal(59.91273, 10.74609), "59.91273, 10.74609");
  assert.equal(geoUri(59.91273, 10.74609, 12.4), "geo:59.91273,10.74609;u=12");
  assert.throws(() => formatDecimal(91, 0));
});

/* ---------- phone numbers and hand-off URIs ---------- */
test("phone normalisation to E.164", () => {
  assert.equal(normalisePhone("912 34 567"), "+4791234567");
  assert.equal(normalisePhone("+47 912 34 567"), "+4791234567");
  assert.equal(normalisePhone("0047 41234567"), "+4741234567");
  assert.equal(normalisePhone("+46 70 123 45 67"), "+46701234567");
  for (const bad of ["113", "112", "1881", "0123 4567", "abc", "+47 112", "", "9123456789012345678"]) assert.equal(normalisePhone(bad), null, bad);
});
test("sms: URIs percent-encode the body so &, #, ?, newline and + cannot break the URI", () => {
  const body = "Hjelp & svar #1? Ja + nei\nlinje 2 æøå";
  const android = smsUri("+4791234567", body, "rfc5724"), ios = smsUri("+4791234567", body, "ios");
  assert.equal(android, "sms:+4791234567?body=Hjelp%20%26%20svar%20%231%3F%20Ja%20%2B%20nei%0Alinje%202%20%C3%A6%C3%B8%C3%A5");
  assert.ok(ios.startsWith("sms:+4791234567&body=Hjelp%20%26"));
  assert.equal(decodeURIComponent(android.split("body=")[1]), body);
  assert.equal(smsUri(null, "x"), "sms:?body=x");
  assert.throws(() => smsUri("91234567", "x"), /E.164/);
  assert.equal(smsPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)"), "ios");
  assert.equal(smsPlatform("Mozilla/5.0 (Linux; Android 15)"), "rfc5724");
});
test("tel: URIs allow emergency numbers and typed numbers only", () => {
  assert.equal(telUri("113"), "tel:113");
  assert.equal(telUri("912 34 567"), "tel:+4791234567");
  assert.throws(() => telUri("javascript:alert(1)"));
});
test("SMS segment estimate: GSM-7 incl. æøå; ° and ± force UCS-2", () => {
  assert.deepEqual(smsSegments("Jeg trenger hjelp. Blåbærsyltetøy."), { encoding: "GSM-7", units: 34, segments: 1 });
  assert.equal(smsSegments("a".repeat(161)).segments, 2);
  assert.equal(smsSegments("N 59° 54'").encoding, "UCS-2");
  assert.equal(smsSegments("€").units, 2);
});
test("help message is GSM-7 by default (2 SMS parts with all formats), UCS-2 with ° symbols (4 parts)", () => {
  const position = { lat: 59.91273, lon: 10.74609, accuracy: 12.4, timestamp: Date.parse("2026-12-04T17:03:00Z") };
  const safe = smsSegments(buildHelpMessage({ position }));
  const fancy = smsSegments(buildHelpMessage({ position, gsmSafe: false }));
  assert.deepEqual([safe.encoding, safe.segments], ["GSM-7", 2]);
  assert.deepEqual([fancy.encoding, fancy.segments], ["UCS-2", 4]);
});
test("human-held check-in text: the contact is the timer", () => {
  assert.equal(buildHelpMessage({ reason: "expect", expectBy: "20:00", position: null }),
    "Jeg sender deg en melding innen kl. 20:00. Hører du ikke fra meg, ring meg.\nPosisjon er ikke tatt med.");
  assert.throws(() => buildHelpMessage({ reason: "expect", expectBy: "8pm" }));
  assert.equal(smsSegments(buildHelpMessage({ reason: "expect", expectBy: "20:00", position: null })).encoding, "GSM-7");
});
test("help message: exercise prefix, no position fallback, unknown reason refused", () => {
  const m = buildHelpMessage({ lang: "nb", exercise: true, position: null });
  assert.match(m, /^ØVELSE/);
  assert.match(m, /Posisjon er ikke tatt med\./);
  assert.throws(() => buildHelpMessage({ reason: "injured" }));
});

/* ---------- Phase 1 state machine ---------- */
test("help: short press does not arm; hold arms the countdown; cancel during countdown sends nothing", () => {
  let s = helpReduce(helpInitial(), { type: "PRESS_START", now: 0 });
  s = helpReduce(s, { type: "PRESS_END", now: 400 });
  assert.equal(s.state, "idle");
  s = helpReduce(helpReduce(s, { type: "PRESS_START", now: 1000 }), { type: "PRESS_END", now: 1000 + HOLD_MS });
  assert.equal(s.state, "countdown");
  s = helpReduce(s, { type: "CANCEL", now: 3000 });
  assert.equal(s.state, "cancelled");
  assert.equal(s.channel, null);
});
test("help: countdown → locating → failed location still reaches ready; hand-off is never called sent", () => {
  let s = helpReduce(helpInitial(), { type: "CONFIRM_TAP", now: 0 });
  s = helpReduce(s, { type: "TICK", now: COUNTDOWN_MS - 1 });
  assert.equal(s.state, "countdown");
  s = helpReduce(s, { type: "TICK", now: COUNTDOWN_MS });
  assert.equal(s.state, "locating");
  s = helpReduce(s, { type: "POSITION_FAILED", reason: "denied", now: 6000 });
  assert.deepEqual([s.state, s.locationOutcome], ["ready", "denied"]);
  s = helpReduce(s, { type: "SHARE_ABORTED", now: 6100 });
  assert.equal(s.state, "ready");
  s = helpReduce(s, { type: "OPEN_SMS", now: 6200 });
  assert.equal(s.state, "handedOff");
  assert.ok(!["sent", "delivered"].includes(s.state));
  s = helpReduce(s, { type: "CLOSE", now: 7000 });
  assert.deepEqual([s.state, s.position], ["closed", null]);
  assert.equal(helpReduce(s, { type: "OPEN_SMS", now: 7100 }).rejected, "OPEN_SMS");
});

/* ---------- Phase 2 alert lifecycle ---------- */
test("alert: network failure keeps it queued; unanswered after 2 min of SERVER time; claim; resolve", () => {
  let s = alertInitial({ escalateAfterMs: 120000, expiresAt: 10_000_000 });
  s = alertReduce(s, { type: "SUBMIT" });
  s = alertReduce(s, { type: "NETWORK_FAILED" });
  assert.equal(s.state, "queued");
  s = alertReduce(s, { type: "SERVER_APPLIED", seq: 7, serverTime: 1_000_000 });
  // phone clock is 10 minutes fast: escalation still follows server time
  s = alertReduce(s, { type: "TICK", now: 1_000_000 + 600_000, serverNow: 1_000_000 + 60_000 });
  assert.equal(s.state, "stored");
  s = alertReduce(s, { type: "TICK", now: 0, serverNow: 1_000_000 + 120_000 });
  assert.equal(s.state, "unanswered");
  s = alertReduce(s, { type: "RESPONSE", response: "taking", responder: "bjorn" });
  assert.deepEqual([s.state, s.claimedBy], ["claimed", "bjorn"]);
  s = alertReduce(s, { type: "RESPONSE", response: "withdraw", responder: "dina" });
  assert.equal(s.claimedBy, "bjorn");
  s = alertReduce(s, { type: "RESOLVE" });
  assert.equal(s.state, "resolved");
  assert.equal(alertReduce(s, { type: "CANCEL" }).rejected, "CANCEL");
});
test("alert: expiry and cancel are terminal", () => {
  let s = alertReduce(alertReduce(alertInitial({ expiresAt: 500 }), { type: "SUBMIT" }), { type: "SERVER_APPLIED", seq: 1, serverTime: 0 });
  assert.equal(alertReduce(s, { type: "TICK", serverNow: 500 }).state, "expired");
  assert.equal(alertReduce(s, { type: "CANCEL" }).state, "cancelled");
});

/* ---------- CAP-like validator ---------- */
const W = "6f1c2c51-0d5e-4c1a-9b9e-1f0c7d7e2a10";
const base = () => ({
  opId: "0b8a9f8e-8d5c-4b0e-a7c1-2f3d4e5f6a70", identifier: "1c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f5", workspaceId: W,
  status: "Exercise", msgType: "Alert", scope: "Private", addresses: ["bjorn", "cato"], references: [],
  clientTime: "2026-12-04T18:00:00+01:00",
  info: { event: "need_help", level: "urgent", headline: "Trenger hjelp ved møtestedet", expires: "2026-12-04T20:00:00+01:00", area: { circle: { lat: 59.9, lon: 10.7, radiusKm: 0.2 } } },
});
const ctx = (over = {}) => ({ workspaceId: W, senderId: "anna", members: new Set(["anna", "bjorn", "cato", "dina"]), knownAlerts: new Map(), serverNow: Date.parse("2026-12-04T17:00:00Z"), ...over });
test("validator accepts a valid private exercise alert and maps level to CAP fields", () => {
  const r = validateAlertCommand(base(), ctx());
  assert.deepEqual(r.errors, []);
  assert.equal(r.normalised.info.urgency, "Immediate");
  assert.equal(r.normalised.info.severity, "Moderate");
});
test("validator refuses public scope, non-members, self-addressing, links, long lifetime and bidi overrides", () => {
  const c = { ...base(), scope: "Public", addresses: ["anna", "mallory"], info: { ...base().info, headline: "Se https://evil.example", expires: "2026-12-06T18:00:00+01:00", instruction: "abc‮def" } };
  const errs = validateAlertCommand(c, ctx()).errors.join(" | ");
  for (const needle of ["scope: must be Private", "mallory is not a member", "do not address yourself", "links are not allowed", "at most 24 hours", "bidi-override"]) assert.match(errs, new RegExp(needle));
});
test("validator: Ack/Cancel must reference a known alert of the same status; only sender cancels", () => {
  const known = new Map([[base().identifier, { workspaceId: W, sender: "anna", status: "Exercise" }]]);
  const ack = { ...base(), opId: "2b8a9f8e-8d5c-4b0e-a7c1-2f3d4e5f6a71", identifier: "3c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f6", msgType: "Ack", addresses: [], references: [base().identifier], response: "taking" };
  delete ack.info;
  assert.deepEqual(validateAlertCommand(ack, ctx({ senderId: "bjorn", knownAlerts: known })).errors, []);
  assert.match(validateAlertCommand({ ...ack, status: "Actual" }, ctx({ senderId: "bjorn", knownAlerts: known })).errors.join(), /must never mix/);
  const cancel = { ...ack, msgType: "Cancel" }; delete cancel.response;
  assert.match(validateAlertCommand(cancel, ctx({ senderId: "bjorn", knownAlerts: known })).errors.join(), /only the sender/);
  assert.deepEqual(validateAlertCommand({ ...cancel, addresses: ["bjorn"] }, ctx({ senderId: "anna", knownAlerts: known })).errors, []);
});
test("lock-screen push carries no headline, name or place; urgent alerts are high urgency, short TTL, no Topic", () => {
  const p = lockScreenPush({ alertId: "abc", status: "Actual", level: "danger", origin: "https://example.test" });
  assert.equal(p.web_push, 8030);
  assert.equal(p.notification.body, "Haster: ny gruppebeskjed");
  assert.ok(!JSON.stringify(p).includes("møtestedet"));
  assert.deepEqual(pushHeaders("danger"), { TTL: "300", Urgency: "high" });
  assert.equal(pushHeaders("danger").Topic, undefined);
  assert.equal(classifyPushResponse(410).outcome, "delete_subscription");
  assert.equal(classifyPushResponse(201).note, "not proof of delivery");
});

/* ---------- idempotent acks with failure injection ---------- */
test("canonical JSON is key-order independent", () => {
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] }), canonicalJson({ a: [2, { c: 4, d: 3 }], b: 1 }));
});
test("ledger: replay returns the original result; reused opId with other content or actor is rejected", () => {
  const L = new AlertLedger();
  const alert = { opId: "op-1", msgType: "Alert", identifier: "A1", addresses: ["bjorn", "cato"] };
  const first = L.apply("anna", alert, 0);
  assert.deepEqual(L.apply("anna", { addresses: ["bjorn", "cato"], identifier: "A1", msgType: "Alert", opId: "op-1" }, 5), { ...first, status: "duplicate" });
  assert.equal(L.apply("anna", { ...alert, addresses: ["bjorn"] }, 6).reason, "operation identity mismatch");
  assert.equal(L.apply("bjorn", alert, 7).reason, "operation identity mismatch");
  assert.equal(L.seq, 1);
});
test("ledger: first 'taking' wins the claim; a member's latest answer counts; non-addressees refused", () => {
  const L = new AlertLedger();
  L.apply("anna", { opId: "o1", msgType: "Alert", identifier: "A1", addresses: ["bjorn", "cato", "dina"] }, 0);
  L.apply("cato", { opId: "o2", msgType: "Ack", references: ["A1"], response: "taking" }, 10);
  L.apply("bjorn", { opId: "o3", msgType: "Ack", references: ["A1"], response: "taking" }, 11);
  L.apply("bjorn", { opId: "o4", msgType: "Ack", references: ["A1"], response: "cannot" }, 12);
  assert.equal(L.apply("mallory", { opId: "o5", msgType: "Ack", references: ["A1"], response: "taking" }, 13).reason, "not an addressee");
  const s = L.summary("A1");
  assert.equal(s.claimer, "cato");
  assert.deepEqual(s.answers, { cato: "taking", bjorn: "cannot" });
  assert.deepEqual(s.unanswered, ["dina"]);
});
test("failure injection: 30% dropped responses + duplicate and reordered retries still apply each command exactly once", () => {
  const rand = rng(20261204), L = new AlertLedger();
  L.apply("anna", { opId: "alert", msgType: "Alert", identifier: "A1", addresses: ["m1", "m2", "m3", "m4", "m5"] }, 0);
  const pending = [];
  for (let i = 0; i < 200; i++) pending.push({ actor: `m${1 + (i % 5)}`, cmd: { opId: `ack-${i}`, msgType: "Ack", references: ["A1"], response: rand() < 0.5 ? "seen" : "cannot" } });
  let attempts = 0, acknowledged = new Set();
  while (acknowledged.size < pending.length) {
    // the network reorders: shuffle what is still unacknowledged, and sometimes re-send acknowledged ones
    const batch = pending.filter(p => !acknowledged.has(p.cmd.opId) || rand() < 0.05).sort(() => rand() - 0.5);
    for (const p of batch) {
      attempts++;
      const r = L.apply(p.actor, p.cmd, attempts);
      assert.ok(["applied", "duplicate"].includes(r.status), JSON.stringify(r));
      if (rand() >= 0.3) acknowledged.add(p.cmd.opId); // 30% of responses are lost on the way back
    }
  }
  assert.equal(L.responses.length, 200);
  assert.equal(L.seq, 201);
  assert.ok(attempts > 200);
});
test("escalation: nothing due once someone claims; due steps by server time only", () => {
  const rings = [{ afterMs: 120000, action: "show_call_prompt_to_sender" }, { afterMs: 300000, action: "notify_next_ring" }];
  assert.deepEqual(dueEscalations({ storedAt: 0, claimer: null, status: "active" }, rings, new Set(), 119999), []);
  assert.deepEqual(dueEscalations({ storedAt: 0, claimer: null, status: "active" }, rings, new Set(), 300000), ["show_call_prompt_to_sender", "notify_next_ring"]);
  assert.deepEqual(dueEscalations({ storedAt: 0, claimer: null, status: "active" }, rings, new Set(["show_call_prompt_to_sender"]), 300000), ["notify_next_ring"]);
  assert.deepEqual(dueEscalations({ storedAt: 0, claimer: "bjorn", status: "active" }, rings, new Set(), 999999), []);
  assert.deepEqual(dueEscalations({ storedAt: 0, claimer: null, status: "cancelled" }, rings, new Set(), 999999), []);
});
