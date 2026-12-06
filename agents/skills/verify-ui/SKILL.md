---
name: verify-ui
description: Inspect and verify map, list, plan or brief interactions and accessibility.
---

# verify ui

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Read design principles and affected components. Establish user task and viewport/device/input conditions. Use actual running UI if available; capture evidence and test selection, focus, keyboard/touch, contrast, error recovery, map/list equivalence and persistence as applicable. Separate observed defects from heuristics. Do not claim physical-device testing from emulation. Reuse existing UI patterns before adding new ones.

For affected flows, distinguish empty, loading, error and retry; verify semantic status and actual focus return. Check narrow-screen scroll and clipping, native zoom, keyboard and relevant touch. An emulated screenshot, automated accessibility scan or absence of horizontal scroll cannot establish full accessibility or device acceptance.

Check [compact composition](../../../docs/07-design/ui-contract.md#compact-composition) on the same captures: related information and actions grouped on one row where they fit, actions beside what they affect, content-sized controls, names never broken while the row has room, confirmation answers centred on the last row (short confirmations centred as a whole), wrapping rather than squeezing at 320 px and with enlarged text (every line grows, no label cut off with "…"), one short explanation. For a menu button, a click opens the menu and chooses nothing.

## Completion

Reproduction, evidence, acceptance outcome and remaining device gaps. Never claim unexecuted checks or unavailable artifacts.
