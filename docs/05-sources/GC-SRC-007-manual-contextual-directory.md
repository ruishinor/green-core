# GC-SRC-007 — manual contextual source directory

Reviewed 2 December 2026. Scope: fixed outbound links only; no provider API,
scraping, geolocation, polling, publication, cached report or status claim.

| Source | Publisher and destination | Meaning |
| --- | --- | --- |
| Weather | [MET Norway](https://www.met.no/vaer-og-klima/ekstremvaervarsler-og-andre-farevarsler) | Official warnings; not impact |
| Flood and landslide | [Varsom](https://www.varsom.no/flom-og-jordskred/varsling/) | Official natural hazard warnings |
| Roads | [Statens vegvesen](https://www.vegvesen.no/trafikk) | Road traffic reports |
| Public transport | [Entur](https://entur.no/) | Journey information; not an outage feed |
| Electricity | [NVE/RME](https://www.nve.no/reguleringsmyndigheten/kunde/stroemnettet/dette-har-du-rett-paa-ved-et-stroembrudd/) | Guidance; check the responsible grid operator for actual disruptions |
| Mobile | [Telenor](https://www.telenor.no/driftsmeldinger/), [Telia](https://www.telia.no/hjelp/), [ice](https://www.ice.no/driftsmeldinger/) | Provider-reported information, not guaranteed coverage |
| Municipality | [Lillestrøm](https://www.lillestrom.kommune.no/vann-og-avlop/), [Oslo](https://www.oslo.kommune.no/vann-og-avlop/), [Bergen](https://www.bergen.kommune.no/hvaskjer/tema/meldinger-fra-vaktsentralen) | Municipal water/wastewater information; pages differ in reporting scope |

Public navigation destinations reviewed via first-party pages/search indexes;
the retained MET and Varsom destinations are unchanged. No live API samples,
provider browser navigation or availability guarantee. No licence to copy,
cache, transform or redistribute content inferred from linking. Municipality
list is deliberately bounded, not a national dataset or territorial lookup.
Selection is local and transient; links have fixed destinations and noreferrer,
without workspace coordinates, notes or address query parameters. Navigation
requires explicit user action; providers may independently request information.

## Independent feed gates (WP-2.4, WP-3.1–3.4, WP-3.11–3.12)

- MET: see GC-SRC-002; revised terms require human acceptance and traffic
  discipline. No direct browser polling.
- NVE: [flood](https://api.nve.no/doc/flomvarsling/),
  [landslide](https://api.nve.no/doc/jordskredvarsling/), and
  [avalanche](https://api.nve.no/doc/snoeskredvarsel/) are distinct documented
  products. NVE states NLOD for api.nve.no. Qualify exact endpoint, sample,
  schema/CRS, area meaning, valid times, cancellation/replacement and rate
  policy separately. No inference that absence of an alert is safe.
- Roads: [DATEX II](https://www.vegvesen.no/fag/teknologi/apne-data/et-utvalg-apne-data/hva-er-datex/)
  requires ordered access before consuming publications; NLOD is identified.
  Verify version, event location, updates, removal, attribution and rate
  limits before adoption. No credentials or data requests made.
- Entur: [realtime documentation](https://developer.entur.no/open-data/realtime)
  documents SIRI SX. Qualify exact service, terms, affected journeys/stops,
  validity, update semantics and coverage before consumption. Entur's own
  IT service status is not passenger disruption status.
- Electricity: [area concession](https://www.nve.no/reguleringsmyndigheten/regulering/nettvirksomhet/nettilknytning/dette-er-leveringsplikten/)
  describes service territory, not reported outage geometry. No DSO API or
  operator mapping qualified.
- Mobile: coverage estimates, planned maintenance and observed outages are
  distinct. Public help pages do not establish data access rights.
- Municipality: local pages do not imply a standard machine-readable feed.
  Extend by verified municipal identifiers and destinations, not guessed
  domains; qualify boundary data independently before map association.

Decision: adopt manual navigation only, defer automated feeds until actual
samples, terms, operational semantics and explicit approval are established.
Missing coverage and unavailability must not be labelled normal. Do not
create authored workspace records without explicit user incorporation.

## Explicit private incorporation

The directory offers a manually authored note: choose a reviewed source,
write a title and summary in your own words, then explicitly save. The note
contains the source name and URL, and states that source publication and
retrieval times are not recorded. It uses the existing atomic personal-item
write; it remains editable and unverified (reported by others), with no
invented source validity, geometry or retrieval time. Link selection and
typing do not create records. No source content is fetched or shared. Failed
saves preserve the form for retry. Existing local workspace offline and
backup boundaries apply; this is not automatic cache retention, an immutable
provider report, or shared publication. The browser exercise checks no write
before confirmation, atomic failure, offline save and reload. Structured
service disruption records and provider snapshot incorporation with immutable
provenance and rights remain separate gates.
