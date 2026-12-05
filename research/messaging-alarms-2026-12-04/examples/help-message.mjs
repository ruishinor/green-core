// help-message.mjs — compose a "Be om hjelp" (ask for help) SMS body and hand-off URIs.
// Reference implementation for WP-1.15. Dependency-free; run with plain Node 22.
//
// Rules this code enforces (handbook §7):
//  - Nothing is sent by Green Core. The output is text plus sms:/tel: URIs that the
//    person's own phone opens; the person presses Send in their own messaging app.
//  - The message never contains health details chosen by the app. The person can
//    edit the text in their messaging app before sending.
//  - Exercise mode prefixes the text with ØVELSE / EXERCISE (CAP status=Exercise).
//  - Location is optional and is only what the caller passes in (one-shot fix).
import { formatDecimal, formatDDM, formatUtm, mapLink } from "./coordinates.mjs";

export const EMERGENCY_NUMBERS = Object.freeze([
  { number: "113", nb: "Medisinsk nødhjelp", en: "Medical emergency" },
  { number: "112", nb: "Politi", en: "Police" },
  { number: "110", nb: "Brann", en: "Fire" },
]);

/**
 * Normalise a typed phone number to E.164 (+4791234567) or return null.
 * Norwegian numbers are 8 digits; "+47", "0047" and "47" + 8 digits are accepted.
 * Other countries must be typed with + or 00. Emergency and short numbers are refused:
 * they belong on the emergency buttons, not in a contact.
 */
export function normalisePhone(input) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!/^[+0-9 ()\-.]{3,24}$/.test(trimmed)) return null;
  let digits = trimmed.replace(/[ ()\-.]/g, "");
  if (digits.startsWith("00")) digits = "+" + digits.slice(2);
  if (/^\d{8}$/.test(digits)) digits = "+47" + digits;
  else if (/^47\d{8}$/.test(digits)) digits = "+" + digits;
  if (!/^\+[1-9]\d{6,14}$/.test(digits)) return null;
  if (digits.startsWith("+47") && !/^\+47[2-9]\d{7}$/.test(digits)) return null;
  return digits;
}

const copy = {
  nb: {
    exercise: "ØVELSE - ikke en ekte hendelse.",
    reasons: { help: "Jeg trenger hjelp.", call: "Kan du ringe meg?", ok: "Jeg er OK." },
    expect: (time) => `Jeg sender deg en melding innen kl. ${time}. Hører du ikke fra meg, ring meg.`,
    position: (acc, time) => `Min posisjon${acc ? ` (ca. ${acc} m` : " ("}${time ? `, kl. ${time}` : ""}):`,
    noPosition: "Posisjon er ikke tatt med.",
    from: (name) => `Fra ${name}.`,
  },
  en: {
    exercise: "EXERCISE - not a real incident.",
    reasons: { help: "I need help.", call: "Can you call me?", ok: "I am OK." },
    expect: (time) => `I will message you by ${time}. If you have not heard from me, call me.`,
    position: (acc, time) => `My location${acc ? ` (within ${acc} m` : " ("}${time ? `, at ${time}` : ""}):`,
    noPosition: "Location not included.",
    from: (name) => `From ${name}.`,
  },
};

/**
 * Build the message body. position = {lat, lon, accuracy?, timestamp?} from one
 * getCurrentPosition call, or null. timeZone fixed to Europe/Oslo for reproducible output.
 * gsmSafe (default true) keeps every character inside the GSM-7 SMS alphabet (no °, ±, –),
 * which roughly halves the number of SMS parts compared with UCS-2 (see demo-output.txt).
 */
export function buildHelpMessage({ lang = "nb", reason = "help", exercise = false, senderName, position = null, formats = ["decimal", "ddm", "utm", "link"], gsmSafe = true, expectBy }) {
  const c = copy[lang] ?? copy.nb;
  if (reason !== "expect" && !Object.hasOwn(c.reasons, reason)) throw new RangeError("unknown reason");
  if (reason === "expect" && !/^\d{2}:\d{2}$/.test(expectBy ?? "")) throw new RangeError("expectBy must be HH:MM");
  const lines = [];
  if (exercise) lines.push(c.exercise);
  // "expect" = a human-held check-in: the CONTACT is the timer, because a web app cannot
  // run a reliable background timer and Green Core has no server in Phase 1 (handbook §6.6).
  lines.push(reason === "expect" ? c.expect(expectBy) : c.reasons[reason]);
  if (senderName) lines.push(c.from(String(senderName).slice(0, 40)));
  if (position) {
    const { lat, lon } = position;
    const acc = Number.isFinite(position.accuracy) ? Math.round(position.accuracy) : null;
    const time = Number.isFinite(position.timestamp)
      ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }).format(position.timestamp)
      : null;
    lines.push(c.position(acc, time).replace(" ():", ":"));
    if (formats.includes("decimal")) lines.push(formatDecimal(lat, lon));
    if (formats.includes("ddm")) lines.push(formatDDM(lat, lon, lang, 3, { symbols: !gsmSafe }));
    if (formats.includes("utm")) { const u = formatUtm(lat, lon); if (u) lines.push(u); }
    if (formats.includes("link")) lines.push(mapLink(lat, lon));
  } else {
    lines.push(c.noPosition);
  }
  return lines.join("\n");
}

// GSM 03.38 default alphabet and extension table (extension characters cost 2 septets).
const GSM7_BASIC = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXT = "^{}\\[~]|€\f";

/** Estimate SMS encoding and segment count (concatenated SMS: 153 septets or 67 UCS-2 units per part). */
export function smsSegments(text) {
  let septets = 0, gsm = true;
  for (const ch of text) {
    if (GSM7_BASIC.includes(ch)) septets += 1;
    else if (GSM7_EXT.includes(ch)) septets += 2;
    else { gsm = false; break; }
  }
  if (gsm) return { encoding: "GSM-7", units: septets, segments: septets <= 160 ? 1 : Math.ceil(septets / 153) };
  const units = text.length; // UTF-16 code units
  return { encoding: "UCS-2", units, segments: units <= 70 ? 1 : Math.ceil(units / 67) };
}

/**
 * sms: URI for one recipient. Platform differences (device-test before release, GC-Q07):
 *  - "rfc5724": sms:+4791234567?body=…   (RFC 5724; Android)
 *  - "ios":     sms:+4791234567&body=…   (long-standing iOS form; recent iOS also reads ?body=)
 * recipient may be null: the messaging app then asks who to send to.
 * The body is percent-encoded with encodeURIComponent: space → %20 (never "+"),
 * newline → %0A, "&" → %26, "#" → %23, "?" → %3F, so the body cannot break the URI.
 */
export function smsUri(recipientE164, body, platform = "rfc5724") {
  if (recipientE164 !== null && normalisePhone(recipientE164) !== recipientE164) throw new RangeError("recipient must be E.164");
  const sep = platform === "ios" ? "&" : "?";
  return `sms:${recipientE164 ?? ""}${sep}body=${encodeURIComponent(body)}`;
}

/** Pick the URI form from a user-agent string. Unknown platforms get RFC 5724. */
export function smsPlatform(userAgent = "") {
  return /iPhone|iPad|iPod/.test(userAgent) ? "ios" : "rfc5724";
}

/** tel: URI. Emergency numbers are allowed here (and only here). */
export function telUri(number) {
  if (EMERGENCY_NUMBERS.some(e => e.number === number)) return `tel:${number}`;
  const e164 = normalisePhone(number);
  if (!e164) throw new RangeError("not a phone number");
  return `tel:${e164}`;
}

/** Data for navigator.share({ text }). Green Core transmits nothing itself. */
export function shareData(body) {
  return { text: body };
}
