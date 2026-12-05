// Call, text or e-mail a private contact with the device's own apps (C06). Only the address goes into
// the link; no text, place or other contact details. Nothing happens until the person presses it.
export interface ContactAction { kind: "call" | "sms" | "email"; href: string }

export function contactActions(method: string): ContactAction[] {
  const value = method.trim();
  const email = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.exec(value);
  if (email) return [{ kind: "email", href: "mailto:" + encodeURIComponent(value).replace("%40", "@") }];
  const digits = value.replace(/[\s().-]/g, "");
  // 8–15 digits, optional leading +: ordinary numbers only, never a short emergency or service number.
  if (!/^\+?\d{8,15}$/.test(digits)) return [];
  return [{ kind: "call", href: "tel:" + digits }, { kind: "sms", href: "sms:" + digits }];
}
