# Milestone and Work-Package Dependency Diagram

Research edition 2026-12-01 · canonical text: Volume 12. An arrow means "must be accepted before".

```mermaid
flowchart TD
  subgraph M0["M0 Prototype (tested 2026-12-01)"]
    WP01["WP-0.1 Reference slice ✔ tested"]
    WP02["WP-0.2 Product repo + CI"]
    WP03["WP-0.3 Cross-platform test DB (Windows)"]
  end
  subgraph M1["M1 Personal workspace"]
    WP11["WP-1.1 Reference devices + perf gate"]
    WP12["WP-1.2 SW update flow"]
    WP13["WP-1.3 Drawing robustness"]
    WP14["WP-1.4 Geometry edit (EXP-04)"]
    WP15["WP-1.5 Undo/undelete (F-W13)"]
    WP16["WP-1.6 Classification + provenance"]
    WP17["WP-1.7 Glyphs + Kartverket topo"]
    WP18["WP-1.8 Non-pointer creation"]
    WP19["WP-1.9 Strings, contrast, axe"]
    WP110["WP-1.10 Import"]
    WP111["WP-1.11 Storage status"]
    WP112["WP-1.12 Location readback"]
    WP113["WP-1.13 Shelter snapshot"]
  end
  subgraph M2["M2 Community pilot"]
    WP22["WP-2.2 Auth hardening F-S1..S3"]
    WP21["WP-2.1 Deploy + restore test"]
    WP23["WP-2.3 Roles, audit"]
    WP31["WP-3.1 Poller (pulled forward)"]
    WP24["WP-2.4 Notices layer"]
    WP24b["WP-2.4b DSB replacement"]
    WP25["WP-2.5 Conflict UI + F-W12"]
    WP26["WP-2.6 Pack sizes"]
    WP27["WP-2.7 Account rights"]
    WP28["WP-2.8 Export/retention"]
    WP29["WP-2.9 Privacy notice + pilot agreement"]
    WP210["WP-2.10 Search proxy"]
  end
  subgraph M3["M3 Resilient shared"]
    WP32["WP-3.2 Drift CI"]
    WP33["WP-3.3 MET CAP / NVE RSS"]
    WP34["WP-3.4 Landslide/avalanche"]
    WP35["WP-3.5 Re-push after restore"]
    WP36["WP-3.6 Resumable packs (EXP-05)"]
    WP37["WP-3.7 Sync detail"]
    WP38["WP-3.8 Recovery rehearsal"]
    WP39["WP-3.9..3.13 History, brief, disruptions, transport, audit"]
  end
  subgraph M4["M4 Mature coordination"]
    WP4["WP-4.1..4.9 Tasks, volunteers, board, templates, handover, exercises, household, routes"]
  end
  M5["M5 Conditional (written trigger per item)"]

  WP01 --> WP02 --> WP03
  WP02 --> WP11 & WP12 & WP13 & WP15 & WP16 & WP17 & WP18 & WP19 & WP110 & WP111 & WP112 & WP113
  WP13 --> WP14
  WP17 --> WP16
  WP02 --> WP22 --> WP21
  WP22 --> WP23 & WP25
  WP21 --> WP31 --> WP24
  WP21 --> WP210
  WP23 --> WP27 & WP28
  M1 --> M2
  WP31 --> WP32 & WP33 & WP34
  WP21 --> WP35 --> WP38
  WP26 --> WP36
  M2 --> M3 --> M4 --> M5
```

Note: WP-1.6 depends on WP-1.7 only for text annotations (glyphs); classification and provenance can start earlier.
