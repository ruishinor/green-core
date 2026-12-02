# GC-SRC-004 — DSB public shelter WFS fixture

Reviewed 2 December 2026; existing research sample only. No new location data acquired or published.

## Identity and rights

The recorded source is DSB's MapServer WFS 2.0 layer_340 (see [fixture provenance](../../reference-slice/tests/fixtures/README.md)). The [retained three-feature sample](../../reference-slice/tests/fixtures/dsb_shelters_sample.xml), recorded as acquired 1 December 2026, has Git blob identity 21e84336f1e58bb97e05b9c81cac2e72603c2fbc. Readback reports numberReturned 3, numberMatched unknown and EPSG:32633. The sample is a query page, not a national inventory or proof of service completeness.

The [Geonorge dataset record](https://kartkatalog.geonorge.no/metadata/uuid/dbae9aae-10e7-4b75-8d67-7f0e8828f3d8) and [WFS record](https://kartkatalog.geonorge.no/Metadata/uuid/06da6e96-544c-467d-8329-5ca25a11328b) were located, but their JavaScript catalogue contents were not accessible in this retrieval. The [national transport data catalogue](https://transportportal.no/nb/datasets/17dc5b4a-ac2c-396d-8490-c0b961d6e8da/tilfluktsrom-offentlige) identifies NLOD 1.0 for specific Geonorge download distributions and lists a Geonorge WFS service distinct from the retained DSB MapServer endpoint. A separate [DSB static GeoJSON distribution](https://data.norge.no/nb/datasets/b0a01003-25c4-33cf-94ee-ab8982d95bd4/offentlige-tilfluktsrom-i-norge) is marked NLOD 2.0 and explicitly incomplete. Neither of those two licence records alone establishes the precise terms of the retained MapServer distribution.

Follow-up on 2 December 2026: the [national data catalogue record for DSB's own WFS services](https://data.norge.no/en/data-services/c9162e67-eb5a-336c-88a2-3019c0050388/dsbs-wfs-tjenester), updated 20 March 2026, identifies the exact `ogc.dsb.no/wfs.ashx` service, describes public shelters among its themes, identifies DSB as publisher and states NLOD 1.0. This is service-level licence evidence for the matching endpoint, not independent confirmation of the layer-specific distribution, complete coverage or effective access conditions. Its access classification is unknown and the listed served datasets omit public shelters. The linked [service metadata](https://kartkatalog.geonorge.no/Metadata/uuid/e4ca461a-a23c-48a0-8659-b72af0b231fc) is a further qualification target. No feature request or new location acquisition was performed.

## Semantics and implementation boundary

The [Geonorge object specification](https://objektkatalog.geonorge.no/Pakke/Index/EAPK_7EE76361_FFA5_4bc5_974E_40DBDE875EE5) describes point locations associated with buildings or entrances. A registered point or nominal capacity does not prove access, readiness, occupancy, suitability or availability. The existing parser accepts the specific sample CRS and layer, reprojects to WGS84, preserves unknown capacity and continuation state, and rejects unsupported CRS and inconsistent counts. See [source tests](../../reference-slice/tests/sources.test.ts). It does not follow untrusted continuation URLs.

## Decision and next gates

Retain the bounded private research fixture. Defer publication and live source integration pending confirmation of layer-specific terms and attribution/redistribution obligations, current capabilities/schema, source identity, complete pagination, duplicate identity handling across pages and update/freshness contract. Do not infer nationwide completeness from a sample or use missing records as evidence of absence. Do not add private facilities, operational readiness assessments or routing advice.
