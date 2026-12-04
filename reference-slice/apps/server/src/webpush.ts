// Web Push without a payload (RFC 8030 + VAPID, RFC 8292). Pushes carry no names, text or places:
// the service worker shows a generic notice and the app fetches content after the person opens it.
// Because the body is empty, no message encryption (RFC 8291) is needed; only the VAPID signature.
import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";

export interface VapidKeys { publicKey: string; privateKey: string; subject: string }

const b64u = (b: Buffer) => b.toString("base64url");

export function generateVapidKeys(): { publicKey: string; privateKey: string } {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pub = publicKey.export({ format: "jwk" });
  const priv = privateKey.export({ format: "jwk" });
  return {
    publicKey: b64u(Buffer.concat([Buffer.from([4]), Buffer.from(pub.x!, "base64url"), Buffer.from(pub.y!, "base64url")])),
    privateKey: priv.d!,
  };
}

/** Authorization header value for one push service origin. */
export function vapidAuthorization(endpoint: string, keys: VapidKeys, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const raw = Buffer.from(keys.publicKey, "base64url");
  if (raw.length !== 65 || raw[0] !== 4) throw new Error("VAPID public key must be an uncompressed P-256 point");
  const key = createPrivateKey({ format: "jwk", key: {
    kty: "EC", crv: "P-256", d: keys.privateKey,
    x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33, 65)),
  } });
  const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: keys.subject })));
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64u(signature)}, k=${keys.publicKey}`;
}

export type PushOutcome = "sent" | "gone" | "retry" | "failed";

/** One POST to the push service. 404/410 mean the subscription no longer exists. */
export async function sendPush(endpoint: string, keys: VapidKeys, ttlSeconds: number, urgency: "high" | "normal", fetchImpl: typeof fetch = fetch): Promise<PushOutcome> {
  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: { Authorization: vapidAuthorization(endpoint, keys), TTL: String(Math.max(0, Math.min(ttlSeconds, 86400))), Urgency: urgency, "Content-Length": "0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status >= 200 && res.status < 300) return "sent";
    if (res.status === 404 || res.status === 410) return "gone";
    if (res.status === 429 || res.status >= 500) return "retry";
    return "failed";
  } catch { return "retry"; }
}

// Only real push services, so a stored endpoint cannot make the server call arbitrary hosts.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(.+\.)?push\.apple\.com$/, /^(.+\.)?notify\.windows\.com$/];
export function allowedEndpoint(endpoint: string, allowLocal: boolean): boolean {
  let u: URL;
  try { u = new URL(endpoint); } catch { return false; }
  if (allowLocal && u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return true;
  return u.protocol === "https:" && !u.username && !u.password && PUSH_HOSTS.some(h => h.test(u.hostname));
}
