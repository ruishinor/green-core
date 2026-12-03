# GC-SRC-009: Nationwide municipality catalogue (draft, not qualified)

Status: **draft.** The build script and its tests exist; the catalogue has **not** been generated, because this
development environment's network policy refused `ws.geonorge.no` and `data.brreg.no` (3 December 2026). The app
still uses the three reviewed entries in `apps/web/src/reference-data/municipal-sources.json`.

Owner decision O-7 (3 December 2026): Brønnøysundregistrene stays the source of municipality website links.

| Field | Value |
| --- | --- |
| Sources | Kartverket kommuneinfo `https://ws.geonorge.no/kommuneinfo/v1/kommuner` and `/fylker`; Brønnøysundregistrene `https://data.brreg.no/enhetsregisteret/api/enheter?organisasjonsform=KOMM&size=500` |
| Licence | Kartverket: NLOD 2.0. Brønnøysund open data: NLOD 2.0 [UNK: confirm on the Brønnøysund licence page] |
| Semantics | Municipality number, Norwegian and official name (Sámi or Kven where official), county, organisation number, and the **main website as registered in Brønnøysund**. Not verified content, not water, power or disruption pages |
| Use | Build time only (`reference-slice/scripts/build-municipality-catalogue.mjs`); bundled JSON; searched locally and offline. No runtime request |
| Missing website | Shown as the fact "Ingen nettside registrert i Brønnøysundregistrene". No guessed URL and no search link |
| Change guard | The build stops when the count moves by more than five from the previous catalogue unless `--allow-count-change` is given |
| Reviewed destinations | Water and disruption pages stay manual entries with review date (`municipal-destinations.reviewed.json`) |
| Personal data | None. Brønnøysund is used only for municipality websites, never for contacts (O-6) |
| Evidence | Handbook EXP-13 (3 Dec 2026, live): 357 municipalities; 338 with a website; duplicates Våler and Herøy. Not re-sampled here |
| Verification | Unit tests with synthetic rows (`tests/municipality-catalogue.test.ts`, `tests/municipality-search.test.ts`) |

Next step: a person with network access runs `node scripts/build-municipality-catalogue.mjs --check-websites`, reviews
the diff and the counts, and the source directory switches to the generated file.
