// Fractional-index keys for manual order (handbook D-05, WP-C3).
// Original implementation: keys are base-62 strings compared by plain string
// order (digits < upper case < lower case in ASCII). keyBetween returns a key
// strictly between a and b; either side may be open (null).
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE = DIGITS.length;
const MAX_LENGTH = 64;
const digit = (key: string, i: number, fallback: number) => i < key.length ? DIGITS.indexOf(key[i]!) : fallback;

export function validKey(key: string): boolean {
  return key.length > 0 && key.length <= MAX_LENGTH && [...key].every(ch => DIGITS.includes(ch)) && !key.endsWith("0");
}

/** A key strictly between a and b (a < b). Keys never end in "0", so there is always room below. */
export function keyBetween(a: string | null, b: string | null): string {
  if (a !== null && !validKey(a)) throw Error("Invalid lower key");
  if (b !== null && !validKey(b)) throw Error("Invalid upper key");
  if (a !== null && b !== null && a >= b) throw Error("Keys out of order");
  let out = "";
  for (let i = 0; ; i++) {
    const lo = a === null ? 0 : digit(a, i, 0);
    const hi = b === null ? BASE : digit(b, i, BASE);
    if (lo === hi) { out += DIGITS[lo]; continue; }
    const mid = Math.floor((lo + hi) / 2);
    if (mid > lo) {
      const key = out + DIGITS[mid];
      if (key.length > MAX_LENGTH) throw Error("Order key too long");
      return key;
    }
    // Adjacent digits: keep a's digit and continue below the open upper bound.
    out += DIGITS[lo];
    b = null;
    a = a !== null && i + 1 < a.length ? a : null;
    if (a === null) {
      // Anything after out that is greater than nothing: take the middle digit.
      const key = out + DIGITS[Math.floor(BASE / 2)];
      if (key.length > MAX_LENGTH) throw Error("Order key too long");
      return key;
    }
    // Continue comparing the rest of a against an open upper bound.
    const rest = a.slice(i + 1);
    const tail = keyBetween(rest, null);
    const key = out + tail;
    if (key.length > MAX_LENGTH) throw Error("Order key too long");
    return key;
  }
}

/** n increasing keys after `after` (open-ended), for assigning an initial order. */
export function keysAfter(after: string | null, n: number): string[] {
  const keys: string[] = [];
  let last = after;
  for (let i = 0; i < n; i++) { last = keyBetween(last, null); keys.push(last); }
  return keys;
}
