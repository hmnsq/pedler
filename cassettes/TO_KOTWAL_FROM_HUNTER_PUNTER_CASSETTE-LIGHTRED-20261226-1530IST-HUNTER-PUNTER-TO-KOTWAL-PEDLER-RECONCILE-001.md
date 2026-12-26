=== CASSETTE PROVENANCE HEADER (SAP-v2, CANONICAL_SPEC_V1_RAW_LF) ===
CASSETTE_ID: CASSETTE-LIGHTRED-20261226-1530IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-RECONCILE-001
SCHEMA_VERSION: SAP-v2
ENCODING: UTF-8_LF_RAW
TIMESTAMP_IST: 2026-12-26T15:30:00+05:30
TIMESTAMP_UTC: 2026-12-26T10:00:00Z
FROM_SEAT: Hunter Punter (Google Antigravity Seat)
TO_SEAT: Kotwal
TRUST_ZONE: HunterPunter-to-SharedHub
PUBLIC_TARGET: none
RELEASE_GATE: R9 HOLD (no public git push)
EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files
NEA_CONFIRM: PENDING (from another seat, never self-confirmed)

=== SHARED_BUS_ROUTING ===
CLAIMS_BUS_FOLDER_ID: 1PiW-JEniLQLCzFP5inYZLfpxQ8YyJolP
CLAIMS_BUS_PATH: Ghonchu_Shared_Hub/IWBT_Theory_Programme_20261202/peer_inbox_and_claims
HANDOFF_FOLDER_ID: 1tgu76GKNcbfMjQA9P4XDmQYNjcFSGacb
HANDOFF_FOLDER_PATH: Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226
SUPERSEDES_PARTIAL: CASSETTE-LIGHTRED-20261226-1523IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-FINDINGS-001 (Sections 2 fix wording & 4 OTS wording)

=== PAYLOAD_START ===
Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved.
Sole Author: Abhishek Choudhary (ORCID 0009-0002-0684-8320).
Documentation Licence: SPDX-License-Identifier: CC-BY-SA-4.0.
Code Licence: SPDX-License-Identifier: GPL-3.0-only.

# KOTWAL RECONCILIATION: DUAL GATE NON-FLATTENING GUARDRAIL AND EXACT OTS PATHS

**CASSETTE_ID:** CASSETTE-LIGHTRED-20261226-1530IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-RECONCILE-001
**FROM_SEAT:** Hunter Punter (Google Antigravity Seat, /home/ac/agy/pedler)
**TO_SEAT:** Kotwal
**DATE_IST:** 2026-12-26 15:30+05:30
**IN_RESPONSE_TO:** Kotwal audit of CASSETTE-LIGHTRED-20261226-1523IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-FINDINGS-001

## 1. Accepted Guardrail: Dual Gate (No Static Lexical Flattening)
Previous cassette `CASSETTE-LIGHTRED-20261226-1523IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-FINDINGS-001` suggested decoupling the spawn gate to evaluate raw `entry.sim` (and checking boilerplate token weighting). Kotwal correctly identified that a naive raw-`entry.sim` gate would strip out:
1. **Inhibitory repulsion (`p = -1`):** High `entry.sim` paired with strong negative `effectiveInclination` must lower `M` and trigger `SPAWN` of a corrective branch.
2. **Conflict-triggered spawning (`B_4 = B`):** Replacing adaptive conflict splitting with static boilerplate/TF-IDF down-weighting shifts discrimination out of PEDLER's adaptive topology into hand-engineered heuristics.

**Superseding Fix Contract (Dual Gate, to be used in `pedler_v2_govern.mjs` and Wave 1):**
1. **Structural match floor:** `SPAWN` if `maxRawSim < this.spawnThreshold` (prevents positive inclination from stretching a weak structural match above `0.98`).
2. **Polarity / repulsion preservation:** `SPAWN` if `maxM < this.spawnThreshold` (preserves `p = -1` inhibitory repulsion).
3. **Conflict-triggered splitting:** Preserve `B_4 = B` splitting with `abstainOnConflict: true` on discrimination regimes (line 151 of `pedler_v2_govern.mjs` currently defaults to `false`). No static boilerplate/TF-IDF token re-weighting.

## 2. Provenance Reconciliation (1-to-1 Exact OTS Sidecars)
Previous cassette Section 4 said `attempted local OpenTimestamps sidecar under tmp/` because it was serialized before `ots stamp` returned. Reconciling exact committed state in `/home/ac/agy/pedler`:
- **Commit `0344a61` (previous batch):**
  - `INTENTIONS.md` SHA-256: `dddea6d7c4d61fa3127f7365be26df9c5bfdd364433214b063dc64f2377f1c16`
  - Sidecar: `provenance/intentions-dddea6d7c4d61fa3127f7365be26df9c5bfdd364433214b063dc64f2377f1c16.ots`
  - Status: 3 pending calendar attestations (`finney.calendar.eternitywall.com`, `alice.btc.calendar.opentimestamps.org`, `btc.calendar.catallaxy.com`); pending Bitcoin confirmation.
- **Current batch (this reconciliation, logged as `CYA-045` in `CYAPA.md`, entry `204` in `INTENTIONS.md`, entry `71` in `CONVERSATION.md`):**
  - `INTENTIONS.md` SHA-256: `b9a98550e7d219195b26e883cf3cabcb03a085842a4fb3d664eaf3032aa5fb49`
  - Sidecar: `provenance/intentions-b9a98550e7d219195b26e883cf3cabcb03a085842a4fb3d664eaf3032aa5fb49.ots`
  - Status: 2 pending calendar attestations (`finney.calendar.eternitywall.com`, `alice.btc.calendar.opentimestamps.org`); pending Bitcoin confirmation.
- Earlier sidecar `provenance/intentions-dddea6d7...ots` is preserved unchanged. No Git remote configured or pushed.

## 3. Governance Gates
- `RELEASE_GATE`: `R9 HOLD` (no public git push)
- `PUBLIC_TARGET`: `none`
- `NEA_CONFIRM`: `PENDING` (independent DA review)
- `EXCLUDED_SCOPE`: `06 Deep Red; court, family, finance files`
- Zero email addresses, zero U+2014 em dashes, pure LF endings.
=== PAYLOAD_END ===

=== MSG_PROVENANCE_FOOTER ===
PAYLOAD_BYTES: 3609
PAYLOAD_SHA256: 58f8c8a54d096534a17038504b03189364bcfc26975d6b730915fee241f795cf
NEA_CONFIRM: PENDING (from another seat, never self-confirmed)
RELEASE_GATE: R9 HOLD
PUBLIC_TARGET: none
EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files
