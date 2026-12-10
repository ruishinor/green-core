// Synthetic, non-sensitive civilian KML fixtures (Lillestrøm area). No third-party file copied.
const head = '<?xml version="1.0" encoding="UTF-8"?>\n';
const pm = (name, lon, lat) => `<Placemark><name>${name}</name><Point><coordinates>${lon},${lat},0</coordinates></Point></Placemark>`;
export const fixtures = {
  "F1 well-formed baseline":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Møteplasser</name>${pm("Møteplass nord", 11.05, 59.96)}</Document></kml>`,
  "F2 undeclared xsi on attribute (desktop-GIS export pattern)":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2"><Document xsi:schemaLocation="http://www.opengis.net/kml/2.2 http://schemas.opengis.net/kml/2.2.0/ogckml22.xsd"><name>Vannposter</name>${pm("Vannpost 1", 11.04, 59.95)}${pm("Vannpost 2", 11.06, 59.955)}</Document></kml>`,
  "F3 undeclared prefix on element":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Samlingspunkt</name><ext:note>ekstra</ext:note><Point><coordinates>11.05,59.95,0</coordinates></Point></Placemark></Document></kml>`,
  "F4 declared gx extension (valid)":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><Placemark><name>Rute</name><gx:balloonVisibility>1</gx:balloonVisibility><LineString><coordinates>11.04,59.95,0 11.06,59.96,0</coordinates></LineString></Placemark></Document></kml>`,
  "F5 undeclared gx extension":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Rute</name><gx:balloonVisibility>1</gx:balloonVisibility><LineString><coordinates>11.04,59.95,0 11.06,59.96,0</coordinates></LineString></Placemark></Document></kml>`,
  "F6 genuinely malformed (unclosed tag) - must still fail":
    head + `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Feil</name></Document></kml>`,
};

// Candidate repair (independent implementation, not CloudTAK code): declare any prefix that is
// used but not declared, with an inert URN, on the root element only. Never touches xml/xmlns,
// never changes declared prefixes, and leaves genuinely malformed XML malformed.
export function declareUndeclaredPrefixes(text) {
  const used = new Set();
  for (const m of text.matchAll(/<\/?([A-Za-z_][\w.-]*):[A-Za-z_]/g)) used.add(m[1]);
  for (const m of text.matchAll(/\s([A-Za-z_][\w.-]*):[A-Za-z_][\w.-]*\s*=/g)) used.add(m[1]);
  const declared = new Set([...text.matchAll(/xmlns:([A-Za-z_][\w.-]*)\s*=/g)].map(m => m[1]));
  const missing = [...used].filter(p => p !== "xml" && p !== "xmlns" && !declared.has(p));
  if (!missing.length) return { text, added: [] };
  const decl = missing.map(p => ` xmlns:${p}="urn:green-core:undeclared:${p}"`).join("");
  const out = text.replace(/<(kml|gpx)(\s|>)/, (all, name, after) => `<${name}${decl}${after}`);
  return { text: out, added: missing };
}
