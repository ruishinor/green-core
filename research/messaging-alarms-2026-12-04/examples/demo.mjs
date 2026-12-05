// demo.mjs — prints the example outputs quoted in the handbook. Run: node demo.mjs
// The position is synthetic (Oslo City Hall square area), not a real person.
import { formatDecimal, formatDDM, formatUtm, toUtm, geoUri } from "./coordinates.mjs";
import { buildHelpMessage, smsSegments, smsUri, telUri, normalisePhone } from "./help-message.mjs";
import { validateAlertCommand, lockScreenPush, pushHeaders } from "./group-alert-validator.mjs";
import { AlertLedger, dueEscalations } from "./ack-ledger.mjs";

const position = { lat: 59.91273, lon: 10.74609, accuracy: 12.4, timestamp: Date.parse("2026-12-04T17:03:00Z") };
console.log("== Coordinate formats ==");
console.log("decimal:", formatDecimal(position.lat, position.lon));
console.log("DDM nb: ", formatDDM(position.lat, position.lon, "nb"));
console.log("DDM en: ", formatDDM(position.lat, position.lon, "en"));
console.log("UTM:    ", formatUtm(position.lat, position.lon), JSON.stringify(toUtm(position.lat, position.lon)));
console.log("geo:    ", geoUri(position.lat, position.lon, position.accuracy));

for (const lang of ["nb", "en"]) {
  const body = buildHelpMessage({ lang, reason: "help", position });
  console.log(`\n== Help message (${lang}, GSM-7 safe, default) ==\n${body}`);
  console.log("segments:", JSON.stringify(smsSegments(body)));
}
const fancy = buildHelpMessage({ lang: "nb", reason: "help", position, gsmSafe: false });
console.log(`\n== Same message with ° symbols (gsmSafe: false) ==\n${fancy}\nsegments: ${JSON.stringify(smsSegments(fancy))}`);
const ex = buildHelpMessage({ lang: "nb", reason: "call", exercise: true, position: null });
console.log(`\n== Exercise, no position (nb) ==\n${ex}\nsegments: ${JSON.stringify(smsSegments(ex))}`);
const short = buildHelpMessage({ lang: "nb", reason: "help", position, formats: ["decimal", "link"] });
console.log(`\n== Short variant (decimal + link only) ==\n${short}\nsegments: ${JSON.stringify(smsSegments(short))}`);

const expect = buildHelpMessage({ lang: "nb", reason: "expect", expectBy: "20:00", position: null });
console.log(`\n== Human-held check-in (nb) ==\n${expect}\nsegments: ${JSON.stringify(smsSegments(expect))}`);

console.log("\n== Hand-off URIs ==");
const to = normalisePhone("912 34 567");
console.log("recipient:", to);
console.log("Android/RFC 5724:", smsUri(to, short, "rfc5724"));
console.log("iOS:             ", smsUri(to, short, "ios"));
console.log("tel 113:", telUri("113"), " tel contact:", telUri("912 34 567"));

console.log("\n== Validator ==");
const W = "6f1c2c51-0d5e-4c1a-9b9e-1f0c7d7e2a10";
const cmd = { opId: "0b8a9f8e-8d5c-4b0e-a7c1-2f3d4e5f6a70", identifier: "1c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f5", workspaceId: W,
  status: "Exercise", msgType: "Alert", scope: "Public", addresses: ["anna", "bjorn", "mallory"], references: [], clientTime: "2026-12-04T18:00:00+01:00",
  info: { event: "need_help", level: "urgent", headline: "Trenger hjelp – se https://example.test", expires: "2026-12-06T18:00:00+01:00" } };
const r = validateAlertCommand(cmd, { workspaceId: W, senderId: "anna", members: new Set(["anna", "bjorn", "cato"]), knownAlerts: new Map(), serverNow: Date.parse("2026-12-04T17:00:00Z") });
console.log(JSON.stringify(r, null, 1));
console.log("lock-screen push:", JSON.stringify(lockScreenPush({ alertId: cmd.identifier, status: "Actual", level: "urgent", origin: "https://green-core.example" })));
console.log("push headers urgent:", JSON.stringify(pushHeaders("urgent")), " info:", JSON.stringify(pushHeaders("info")));

console.log("\n== Ledger ==");
const L = new AlertLedger();
const a = { opId: "op-a", msgType: "Alert", identifier: "A1", addresses: ["bjorn", "cato", "dina"] };
console.log("first:", JSON.stringify(L.apply("anna", a, 0)));
console.log("retry:", JSON.stringify(L.apply("anna", a, 1)));
console.log("reuse:", JSON.stringify(L.apply("anna", { ...a, addresses: ["bjorn"] }, 2)));
L.apply("cato", { opId: "op-c", msgType: "Ack", references: ["A1"], response: "taking" }, 3);
L.apply("bjorn", { opId: "op-b", msgType: "Ack", references: ["A1"], response: "taking" }, 4);
console.log("summary:", JSON.stringify(L.summary("A1")));
console.log("due at 2 min, unclaimed:", JSON.stringify(dueEscalations({ storedAt: 0, claimer: null, status: "active" }, [{ afterMs: 120000, action: "show_call_prompt_to_sender" }], new Set(), 120000)));
