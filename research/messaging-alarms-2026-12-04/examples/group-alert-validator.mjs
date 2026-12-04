// group-alert-validator.mjs — validate a CAP-1.2-modelled closed-group alert command.
// Reference implementation for WP-4.11 (proposed GC-ADR-007). Dependency-free.
// In Green Core the same contract would be a zod schema in @gc/domain; this file
// shows the rules in plain JavaScript so they can be read and run without packages.
//
// Profile ("Green Core private group profile", proposal — not an accepted contract):
//  - scope is always "Private"; addresses = member IDs of ONE workspace (no Public/Restricted).
//  - status: "Actual" or "Exercise" only (CAP Test/System/Draft are not used by people).
//  - msgType: "Alert" | "Update" | "Cancel" | "Ack". Update/Cancel/Ack must reference
//    exactly one earlier alert identifier in the same workspace.
//  - Closed event list; three-level everyday severity mapped onto CAP urgency/severity.
//  - Short plain text, no links, no control characters. Area optional: point+radius or polygon.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
export const EVENTS = Object.freeze(["need_help", "meeting_point_change", "hazard_nearby", "status_check", "all_clear", "other"]);
export const LEVELS = Object.freeze({
  // everyday level → CAP fields (kept under the hood, shown as one word)
  info:    { urgency: "Expected",  severity: "Minor" },
  urgent:  { urgency: "Immediate", severity: "Moderate" },
  danger:  { urgency: "Immediate", severity: "Severe" },
});
export const RESPONSES = Object.freeze(["taking", "cannot", "seen", "withdraw"]); // "Jeg tar den", "Kan ikke", "Sett", "Gir fra meg"
export const MAX_ADDRESSES = 50;
export const MAX_LIFETIME_MS = 24 * 3600 * 1000;

function textField(errors, name, value, max, { required = true } = {}) {
  if (value === undefined || value === null || value === "") { if (required) errors.push(`${name}: required`); return; }
  if (typeof value !== "string") { errors.push(`${name}: must be text`); return; }
  if (value.trim().length !== value.length) errors.push(`${name}: leading or trailing space`);
  if ([...value].length > max) errors.push(`${name}: longer than ${max} characters`);
  if (/[\u0000-\u0009\u000b-\u001f\u007f‪-‮⁦-⁩]/.test(value)) errors.push(`${name}: control or bidi-override characters`);
  if (/(https?:\/\/|www\.)/i.test(value)) errors.push(`${name}: links are not allowed`);
}

function area(errors, a) {
  if (a === undefined || a === null) return;
  if (a.circle) {
    const { lat, lon, radiusKm } = a.circle;
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) errors.push("area.circle: invalid centre");
    if (!(radiusKm > 0 && radiusKm <= 50)) errors.push("area.circle: radius must be > 0 and ≤ 50 km");
  } else if (a.polygon) {
    const ring = a.polygon; // CAP: at least 4 "lat,lon" pairs, first equals last
    if (!Array.isArray(ring) || ring.length < 4) { errors.push("area.polygon: at least 4 points"); return; }
    if (ring.length > 200) errors.push("area.polygon: at most 200 points");
    if (ring.some(p => !Array.isArray(p) || p.length !== 2 || !(Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180))) errors.push("area.polygon: invalid point");
    const [f, l] = [ring[0], ring[ring.length - 1]];
    if (f?.[0] !== l?.[0] || f?.[1] !== l?.[1]) errors.push("area.polygon: first and last point must be equal");
  } else errors.push("area: circle or polygon required");
}

/**
 * Validate one command. ctx = { members: Set<memberId>, senderId, knownAlerts: Map<id,{workspaceId, sender, status}>,
 * workspaceId, serverNow (ms) }. Returns { ok, errors, normalised }.
 */
export function validateAlertCommand(cmd, ctx) {
  const errors = [];
  const allowed = new Set(["opId", "identifier", "workspaceId", "status", "msgType", "scope", "addresses", "references", "info", "response", "clientTime"]);
  for (const k of Object.keys(cmd ?? {})) if (!allowed.has(k)) errors.push(`${k}: unknown field`);
  if (!UUID.test(cmd?.opId ?? "")) errors.push("opId: must be a UUID (idempotency key)");
  if (!UUID.test(cmd?.identifier ?? "")) errors.push("identifier: must be a UUID");
  if (cmd?.workspaceId !== ctx.workspaceId) errors.push("workspaceId: does not match the route");
  if (!["Actual", "Exercise"].includes(cmd?.status)) errors.push("status: Actual or Exercise");
  if (!["Alert", "Update", "Cancel", "Ack"].includes(cmd?.msgType)) errors.push("msgType: Alert, Update, Cancel or Ack");
  if (cmd?.scope !== "Private") errors.push("scope: must be Private");
  if (!ISO_OFFSET.test(cmd?.clientTime ?? "")) errors.push("clientTime: ISO 8601 with offset");
  if (!ctx.members.has(ctx.senderId)) errors.push("sender: not a member");

  // addresses: Ack goes back to the original sender only; others to an explicit list of members.
  const addrs = Array.isArray(cmd?.addresses) ? cmd.addresses : [];
  if (cmd?.msgType !== "Ack") {
    if (addrs.length === 0) errors.push("addresses: at least one member");
    if (addrs.length > MAX_ADDRESSES) errors.push(`addresses: at most ${MAX_ADDRESSES}`);
    if (new Set(addrs).size !== addrs.length) errors.push("addresses: duplicates");
    for (const a of addrs) if (!ctx.members.has(a)) errors.push(`addresses: ${a} is not a member`);
    if (addrs.includes(ctx.senderId)) errors.push("addresses: do not address yourself");
  } else if (addrs.length) errors.push("addresses: Ack must not carry addresses (it goes to the alert's sender)");

  // references
  const refs = Array.isArray(cmd?.references) ? cmd.references : [];
  if (cmd?.msgType === "Alert") { if (refs.length) errors.push("references: an Alert starts a thread and has none"); }
  else {
    if (refs.length !== 1) errors.push("references: exactly one earlier alert");
    const prior = ctx.knownAlerts.get(refs[0]);
    if (!prior || prior.workspaceId !== ctx.workspaceId) errors.push("references: unknown alert in this workspace");
    else {
      if (prior.status !== cmd?.status) errors.push("references: Exercise and Actual must never mix");
      if ((cmd?.msgType === "Update" || cmd?.msgType === "Cancel") && prior.sender !== ctx.senderId && !ctx.canManage)
        errors.push("references: only the sender or a coordinator may update or cancel");
    }
  }

  // info / response
  if (cmd?.msgType === "Ack") {
    if (!RESPONSES.includes(cmd?.response)) errors.push(`response: one of ${RESPONSES.join(", ")}`);
    if (cmd?.info !== undefined) errors.push("info: not used on Ack");
  } else if (cmd?.msgType === "Cancel") {
    if (cmd?.info !== undefined) errors.push("info: not used on Cancel");
  } else {
    const info = cmd?.info ?? {};
    if (!EVENTS.includes(info.event)) errors.push(`info.event: one of ${EVENTS.join(", ")}`);
    if (!Object.hasOwn(LEVELS, info.level ?? "")) errors.push("info.level: info, urgent or danger");
    textField(errors, "info.headline", info.headline, 80);
    textField(errors, "info.instruction", info.instruction, 280, { required: false });
    area(errors, info.area);
    const exp = Date.parse(info.expires ?? "");
    if (!ISO_OFFSET.test(info.expires ?? "") || !Number.isFinite(exp)) errors.push("info.expires: ISO 8601 with offset");
    else if (exp <= ctx.serverNow) errors.push("info.expires: already passed");
    else if (exp - ctx.serverNow > MAX_LIFETIME_MS) errors.push("info.expires: at most 24 hours ahead");
    for (const k of Object.keys(info)) if (!["event", "level", "headline", "instruction", "area", "expires", "placeRef"].includes(k)) errors.push(`info.${k}: unknown field`);
  }
  if (errors.length) return { ok: false, errors };
  const normalised = { ...cmd, sender: ctx.senderId, ...(cmd.info ? { info: { ...cmd.info, ...LEVELS[cmd.info.level], certainty: "Observed", category: "Safety" } } : {}) };
  return { ok: true, errors: [], normalised };
}

/**
 * Build a Declarative Web Push message (WebKit format, "web_push": 8030) that is safe on a
 * lock screen: no names, places, headlines or health words — only that something is waiting.
 * The app fetches the real content after the person opens it (database is authoritative).
 */
export function lockScreenPush({ alertId, status, level, lang = "nb", origin }) {
  const exercise = status === "Exercise";
  const title = "Green Core";
  const body = lang === "en"
    ? (exercise ? "Exercise: new group alert" : level === "info" ? "New group alert" : "Urgent group alert")
    : (exercise ? "Øvelse: ny gruppebeskjed" : level === "info" ? "Ny gruppebeskjed" : "Haster: ny gruppebeskjed");
  return {
    web_push: 8030,
    notification: { title, body, lang, navigate: `${origin}/?gc-alert=${encodeURIComponent(alertId)}`, silent: false },
  };
}

/** Push request headers per RFC 8030. Urgent alerts: high urgency, short TTL, NO Topic (never collapse distinct alerts). */
export function pushHeaders(level) {
  return level === "info" ? { TTL: "3600", Urgency: "normal" } : { TTL: "300", Urgency: "high" };
}

/** What to do with a push service response (Apple, Mozilla autopush, FCM-backed Chrome). */
export function classifyPushResponse(status) {
  if (status === 201 || status === 202) return { outcome: "accepted_by_push_service", note: "not proof of delivery" };
  if (status === 404 || status === 410) return { outcome: "delete_subscription" };
  if (status === 413) return { outcome: "payload_too_large_fix_code" };
  if (status === 429) return { outcome: "back_off_then_retry" };
  if (status === 400 || status === 403) return { outcome: "check_vapid_or_request" };
  if (status >= 500) return { outcome: "retry_with_backoff" };
  return { outcome: "unexpected" };
}
