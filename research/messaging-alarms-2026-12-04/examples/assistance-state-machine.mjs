// assistance-state-machine.mjs — two pure state machines (no timers, no I/O).
// Reference implementation for WP-1.15 (device-only help hand-off) and WP-4.11/4.12
// (closed-group alert with acknowledgement). The caller supplies `now` (ms) on every
// event so the machines are deterministic and testable.
//
// Honesty rule (lesson from CoRe Awareness v1): no state is called "sent",
// "delivered" or "received" unless the system can actually observe it.
// In Phase 1 Green Core can only observe that it OPENED the messaging app.

/* ---------------- Phase 1: device-only help request ---------------- */
// idle → arming (press-and-hold or tap) → countdown → locating → ready → handedOff → closed
// Any state before handedOff can be cancelled. Location may fail or be skipped.
export const HELP_STATES = ["idle", "arming", "countdown", "locating", "ready", "handedOff", "cancelled", "closed"];
export const HOLD_MS = 1500;       // press-and-hold duration (alternative: tap + confirm)
export const COUNTDOWN_MS = 5000;  // visible, announced, cancellable

export function helpInitial() { return { state: "idle", position: null, locationOutcome: null, channel: null, since: 0 }; }

export function helpReduce(s, ev) {
  const at = (state, extra = {}) => ({ ...s, ...extra, state, since: ev.now });
  switch (s.state) {
    case "idle":
      if (ev.type === "PRESS_START") return at("arming");
      if (ev.type === "CONFIRM_TAP") return at("countdown"); // single-pointer alternative (WCAG 2.5.x)
      break;
    case "arming":
      if (ev.type === "PRESS_END") return ev.now - s.since >= HOLD_MS ? at("countdown") : at("idle");
      if (ev.type === "CANCEL") return at("idle");
      break;
    case "countdown":
      if (ev.type === "CANCEL") return at("cancelled");
      if (ev.type === "TICK" && ev.now - s.since >= COUNTDOWN_MS) return at(ev.includeLocation === false ? "ready" : "locating", { locationOutcome: ev.includeLocation === false ? "skipped" : null });
      if (ev.type === "SEND_NOW") return at(ev.includeLocation === false ? "ready" : "locating", { locationOutcome: ev.includeLocation === false ? "skipped" : null });
      break;
    case "locating":
      if (ev.type === "POSITION") return at("ready", { position: ev.position, locationOutcome: "found" });
      if (ev.type === "POSITION_FAILED") return at("ready", { position: null, locationOutcome: ev.reason ?? "failed" });
      if (ev.type === "SKIP_LOCATION") return at("ready", { position: null, locationOutcome: "skipped" });
      if (ev.type === "CANCEL") return at("cancelled");
      break;
    case "ready":
      if (ev.type === "OPEN_SMS" || ev.type === "OPEN_SHARE" || ev.type === "CALL") return at("handedOff", { channel: ev.type });
      if (ev.type === "SHARE_ABORTED") return at("ready"); // person closed the share sheet: stay, nothing sent
      if (ev.type === "CANCEL") return at("cancelled");
      break;
    case "handedOff":
      // Green Core cannot see whether the message was sent. The person may hand off again
      // (another contact) or close. The position is dropped on close.
      if (ev.type === "OPEN_SMS" || ev.type === "OPEN_SHARE" || ev.type === "CALL") return at("handedOff", { channel: ev.type });
      if (ev.type === "CLOSE") return at("closed", { position: null });
      break;
    case "cancelled":
    case "closed":
      if (ev.type === "RESET") return helpInitial();
      break;
  }
  return { ...s, rejected: ev.type }; // invalid transition: state unchanged, flagged for tests
}

/* ---------------- Phase 2: closed-group alert (server-backed) ---------------- */
// draft → queued (local outbox) → stored (server accepted, seq assigned)
//   → claimed (someone answered "Jeg tar den")    → resolved (sender or claimer marks done)
//   → unanswered (no claim by escalateAfterMs)    → claimed | escalatedLocal | cancelled
//   → cancelled (msgType=Cancel) | expired (expiresAt passed)
// "stored" is the strongest delivery claim the server can make without receipts.
export const ALERT_STATES = ["draft", "queued", "stored", "claimed", "unanswered", "resolved", "cancelled", "expired", "rejected"];

export function alertInitial({ escalateAfterMs = 120000, expiresAt }) {
  return { state: "draft", seq: null, storedAt: null, claimedBy: null, escalateAfterMs, expiresAt, notes: [] };
}

export function alertReduce(s, ev) {
  const at = (state, extra = {}) => ({ ...s, ...extra, state });
  if (["resolved", "cancelled", "expired", "rejected"].includes(s.state)) return { ...s, rejected: ev.type };
  if (ev.type === "CANCEL" && s.state !== "draft") return at("cancelled");
  // All time comparisons use server-estimated time (serverNow = Date.now() + measured skew)
  // so a phone with a wrong clock does not expire or escalate alerts early or late.
  if (ev.type === "TICK" && s.expiresAt && ev.serverNow >= s.expiresAt && s.state !== "draft") return at("expired");
  switch (s.state) {
    case "draft":
      if (ev.type === "SUBMIT") return at("queued");
      if (ev.type === "CANCEL") return at("cancelled");
      break;
    case "queued":
      if (ev.type === "SERVER_APPLIED" || ev.type === "SERVER_DUPLICATE") return at("stored", { seq: ev.seq, storedAt: ev.serverTime });
      if (ev.type === "SERVER_REJECTED") return at("rejected", { notes: [...s.notes, ev.reason] });
      if (ev.type === "NETWORK_FAILED") return at("queued", { notes: [...s.notes, "retry"] }); // stays queued; never "sent"
      break;
    case "stored":
    case "unanswered":
      if (ev.type === "RESPONSE" && ev.response === "taking") return at("claimed", { claimedBy: ev.responder });
      if (ev.type === "TICK" && s.state === "stored" && ev.serverNow - s.storedAt >= s.escalateAfterMs) return at("unanswered");
      break;
    case "claimed":
      if (ev.type === "RESPONSE" && ev.response === "withdraw" && ev.responder === s.claimedBy) return at("unanswered", { claimedBy: null });
      if (ev.type === "RESOLVE") return at("resolved");
      break;
  }
  return { ...s, rejected: ev.type };
}
