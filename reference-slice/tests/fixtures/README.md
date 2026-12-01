# Fixtures
Real payloads retrieved 2026-12-01 (Europe/Oslo) with User-Agent "GreenCore-research/0.1 (contact email)":
- metalerts_current.json — https://api.met.no/weatherapi/metalerts/2.0/current.json (MET Norway, NLOD 2.0 / CC BY 4.0)
- nve_flood_cap_item.xml — https://api01.nve.no/hydrology/forecast/flood/v1.0.10/api/Cap/Id/{id} (NVE, NLOD)
- dsb_shelters_sample.xml — https://ogc.dsb.no/wfs.ashx?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=layer_340&COUNT=3 (DSB)
Files named synthetic_* are hand-written to exercise Update/Cancel paths and are NOT provider data.
