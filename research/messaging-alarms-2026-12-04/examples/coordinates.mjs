// coordinates.mjs — dependency-free coordinate formatting for help messages.
// Reference implementation for the Green Core messaging handbook (WP-1.15).
// Not Green Core code. The app itself already has proj4-based UTM readback in
// reference-slice/apps/web/src/utm-readback.ts; this file exists so the formats
// can be demonstrated and tested with plain Node and no packages.
//
// Conventions (see handbook §7.4):
//  - Human readback is latitude first, longitude second (as location-readback.ts).
//  - A full stop is the decimal separator in every coordinate format, also in
//    Norwegian text, because a comma already separates latitude and longitude.
//  - WGS84 only. UTM here is WGS84 UTM, not EUREF89 survey grade (same caveat as
//    utm-readback.ts).

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const K0 = 0.9996;

export function isValidPosition(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** Decimal degrees, e.g. "59.91273, 10.74609". 5 decimals ≈ 1.1 m of latitude. */
export function formatDecimal(lat, lon, decimals = 5) {
  if (!isValidPosition(lat, lon)) throw new RangeError("invalid position");
  return `${lat.toFixed(decimals)}, ${lon.toFixed(decimals)}`;
}

/**
 * Degrees and decimal minutes (DDM), the format the Hjelp 113 FAQ says AMK receives.
 * nb uses Ø/V for east/west; en uses E/W. 3 decimals on minutes ≈ 1.9 m.
 * Example (nb): "N 59° 54.764' Ø 010° 44.765'".
 */
export function formatDDM(lat, lon, lang = "nb", decimals = 3, { symbols = true } = {}) {
  if (!isValidPosition(lat, lon)) throw new RangeError("invalid position");
  const part = (value, pos, neg, degWidth) => {
    const hemi = value < 0 ? neg : pos;
    const abs = Math.abs(value);
    let deg = Math.floor(abs);
    let min = Number(((abs - deg) * 60).toFixed(decimals));
    if (min >= 60) { deg += 1; min = 0; } // rounding carry, e.g. 59.9999' → next degree
    const d = String(deg).padStart(degWidth, "0"), m = min.toFixed(decimals).padStart(decimals + 3, "0");
    // symbols=false gives the GPS-display style "N 59 54.764" that fits the GSM-7 SMS alphabet (no °).
    return symbols ? `${hemi} ${d}° ${m}'` : `${hemi} ${d} ${m}`;
  };
  const east = lang === "nb" ? "Ø" : "E", west = lang === "nb" ? "V" : "W";
  return `${part(lat, "N", "S", 2)} ${part(lon, east, west, 3)}`;
}

/** Standard UTM zone with the Norway (32V) and Svalbard (31X–37X) exceptions. Northern hemisphere only. */
export function utmZone(lat, lon) {
  if (!isValidPosition(lat, lon) || lat < 0 || lat > 84) return null;
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) return 32;
  if (lat >= 72 && lat < 84 && lon >= 0 && lon < 42) {
    if (lon < 9) return 31; if (lon < 21) return 33; if (lon < 33) return 35; return 37;
  }
  return Math.min(60, Math.floor((lon + 180) / 6) + 1);
}

/**
 * WGS84 → UTM (northern hemisphere) using the Krüger series to 4th order in n
 * (Karney 2011 form). Sub-millimetre within a zone for this use.
 * Returns {zone, easting, northing} in metres.
 */
export function toUtm(lat, lon, zone = utmZone(lat, lon)) {
  if (zone === null) return null;
  const f = WGS84_F, n = f / (2 - f);
  const A = (WGS84_A / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [
    n / 2 - (2 / 3) * n ** 2 + (5 / 16) * n ** 3 + (41 / 180) * n ** 4,
    (13 / 48) * n ** 2 - (3 / 5) * n ** 3 + (557 / 1440) * n ** 4,
    (61 / 240) * n ** 3 - (103 / 140) * n ** 4,
    (49561 / 161280) * n ** 4,
  ];
  const phi = (lat * Math.PI) / 180;
  const lambda0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180 - lambda0;
  const e = Math.sqrt(f * (2 - f));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xiP = Math.atan2(t, Math.cos(lambda));
  const etaP = Math.atanh(Math.sin(lambda) / Math.sqrt(1 + t * t));
  let xi = xiP, eta = etaP;
  for (let j = 1; j <= 4; j++) {
    xi += alpha[j - 1] * Math.sin(2 * j * xiP) * Math.cosh(2 * j * etaP);
    eta += alpha[j - 1] * Math.cos(2 * j * xiP) * Math.sinh(2 * j * etaP);
  }
  return { zone, easting: 500000 + K0 * A * eta, northing: K0 * A * xi };
}

/** Independent cross-check: classic Snyder (USGS PP 1395) series. Used only by the tests. */
export function toUtmSnyder(lat, lon, zone = utmZone(lat, lon)) {
  const a = WGS84_A, f = WGS84_F, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const phi = (lat * Math.PI) / 180, lambda0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2;
  const A = Math.cos(phi) * ((lon * Math.PI) / 180 - lambda0);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi
    - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi)
    - ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  const easting = K0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  const northing = K0 * (M + N * Math.tan(phi) * (A ** 2 / 2 + ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24
    + ((61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6) / 720));
  return { zone, easting, northing };
}

/** "UTM 32V E 597500 N 6643100"-style text, rounded to the metre. Latitude band letter included for Norway. */
export function formatUtm(lat, lon) {
  const u = toUtm(lat, lon);
  if (!u) return null;
  const bands = "CDEFGHJKLMNPQRSTUVWXX";
  const band = bands[Math.min(20, Math.floor((lat + 80) / 8))];
  return `UTM ${u.zone}${band} E ${Math.round(u.easting)} N ${Math.round(u.northing)}`;
}

/** RFC 5870 geo URI. Opens the default map app on most phones (device-test before relying on it). */
export function geoUri(lat, lon, accuracyMetres) {
  const u = Number.isFinite(accuracyMetres) && accuracyMetres > 0 ? `;u=${Math.round(accuracyMetres)}` : "";
  return `geo:${lat.toFixed(5)},${lon.toFixed(5)}${u}`;
}

/** A plain https link that any phone can open. OpenStreetMap is used only as an example target. */
export function mapLink(lat, lon) {
  const la = lat.toFixed(5), lo = lon.toFixed(5);
  return `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=16/${la}/${lo}`;
}
