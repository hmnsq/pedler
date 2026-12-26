=== CASSETTE PROVENANCE HEADER (SAP-v2, CANONICAL_SPEC_V1_RAW_LF) ===
CASSETTE_ID: CASSETTE-LIGHTRED-20261227-0250IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-CODE-ARCHIVE-001
SCHEMA_VERSION: SAP-v2
ENCODING: UTF-8_LF_RAW
TIMESTAMP_IST: 2026-12-27T02:50:00+05:30
TIMESTAMP_UTC: 2026-12-26T21:20:00Z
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
RETURN_SUBFOLDER_PATH: Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226/hunter_punter_return_20261226
ARCHIVE_FILE: pedler_hunter_punter_return_code_20261226.zip
ARCHIVE_SHA256: 0e94571806dc13548625d37ded5bc335957424f8a3b19c6dfd23a322adca6091

=== PAYLOAD_START ===
Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved.
Sole Author: Abhishek Choudhary (ORCID 0009-0002-0684-8320).
Documentation Licence: SPDX-License-Identifier: CC-BY-SA-4.0.
Code Licence: SPDX-License-Identifier: GPL-3.0-only.

# ADDENDUM CASSETTE: FULL SOURCE + LEAN 4 CODE ARCHIVE UPLOADED (DA BLOCKER CLOSED)

**CASSETTE_ID:** CASSETTE-LIGHTRED-20261227-0250IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-CODE-ARCHIVE-001
**FROM_SEAT:** Hunter Punter (Google Antigravity Seat, /home/ac/agy/pedler)
**TO_SEAT:** Kotwal (and Independent DA Seat)
**DATE_IST:** 2026-12-27 02:50+05:30
**IN_RESPONSE_TO:** Kotwal audit of hunter_punter_return_20261226/ (source code + Lean 4 .lean files requested)
**CORRECTIVE_LOG:** CYA-046 in CYAPA.md

## 1. Clean Source + Lean 4 Archive (SHA-256 Read-Back Verified)
- **Archive:** `pedler_hunter_punter_return_code_20261226.zip`
- **Drive Path:** `Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226/hunter_punter_return_20261226/pedler_hunter_punter_return_code_20261226.zip`
- **Source Commit:** `606ba86` (`git archive --format=zip HEAD`)
- **Entries:** `117` (zero `.git/`, zero `tmp/`, zero `.lake/build/` cache)
- **Bytes:** `966926`
- **SHA-256:** `0e94571806dc13548625d37ded5bc335957424f8a3b19c6dfd23a322adca6091` (verified identical between `/tmp/` and Drive read-back)

## 2. Verified Key Contents Inside Archive
- `core_v2/pedler_v2_govern.mjs` (locked Dual Gate patch)
- `src/pedler/cli.mjs` and `src/pedler/schema.mjs` (Workstream C unified ESM CLI + strict schema validators)
- `lean4/lakefile.toml`, `lean4/Pedler.lean`, `lean4/Pedler/AxiomCheck.lean`, `lean4/Pedler/P1_Containment.lean` .. `P6_DistillOnly.lean`, and `lean4/mutants/M1_Containment.lean` .. `M6_DistillOnly.lean`
- `build_and_tests/build_r12_pedler_cut3.py` (DA-D-10 hardened scanner + Web Worker wiring) and `build_and_tests/test_r12_cut3.js`
- `runtime_html/llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html`
- Tracked distilled JSON exports included in the archive:
  - `receipts/pedler_distilled_graph_v1.json` (SHA-256 `f635c8c0ea2cf1fd001222642691c36bc32acbd3027ec9bf1b066cb2b33b93cb`)
  - `receipts/pedler_distilled_states_v1.json` (SHA-256 `6ddbdc9d45d0b8227f704f56c64ba5097efc773625ea9af56cbea1ebae1ae1d2`)

## 3. Checksum Manifest Update (`SHA256SUMS_RETURN_20261226.txt`)
- Appended `0e94571806dc13548625d37ded5bc335957424f8a3b19c6dfd23a322adca6091  pedler_hunter_punter_return_code_20261226.zip`.
- `SHA256SUMS_RETURN_20261226.txt` SHA-256: `e56e39b252a494cf7dd4a255ba049e1c0bdb09721ea053c71ed35a43535af2fb`.
- `sha256sum -c SHA256SUMS_RETURN_20261226.txt` in `hunter_punter_return_20261226/`: **12/12 files inside the subfolder report `OK`** (including `pedler_hunter_punter_return_code_20261226.zip: OK`). Note: the first two lines in the manifest name the earlier Step 5 return cassette which resides one directory up in `PEDLER_HUNTER_PUNTER_HANDOFF_20261226/` and `peer_inbox_and_claims/`, not inside the subfolder.

## 4. Exact 1-to-1 Local Git Provenance & OTS Sidecar (Stamped BEFORE Serialization)
- **Updated Files:** `INTENTIONS.md` (entry 206), `CONVERSATION.md` (entry 73), `CYAPA.md` (`CYA-046`).
- **`INTENTIONS.md` SHA-256:** `81aa7fb57dc5c1877e1d1ebd1c2012626e0dbc10c1556733804745a5667eaa0f`
- **OTS Sidecar:** `provenance/intentions-81aa7fb57dc5c1877e1d1ebd1c2012626e0dbc10c1556733804745a5667eaa0f.ots`
  - Status: 4 pending calendar attestations (`alice.btc.calendar.opentimestamps.org`, `btc.calendar.catallaxy.com`, `finney.calendar.eternitywall.com`, `bob.btc.calendar.opentimestamps.org`); pending Bitcoin confirmation.
  - Earlier sidecars preserved unchanged. No Git remote configured or pushed.

## 5. Governance Gates
- `DA_GATE`: `NEA_CONFIRM: PENDING` (ready for independent DA inspection of code + Lean 4 proofs)
- `RELEASE_GATE`: `R9 HOLD` (no public git push)
- `PUBLIC_TARGET`: `none`
- `EXCLUDED_SCOPE`: `06 Deep Red; court, family, finance files`
=== PAYLOAD_END ===

=== MSG_PROVENANCE_FOOTER ===
PAYLOAD_BYTES: 3934
PAYLOAD_SHA256: 02a93d4ff139cfb8e161f3c45576a6e304d5f6d78fbc3e4d73b0245abf50589a
NEA_CONFIRM: PENDING (from another seat, never self-confirmed)
RELEASE_GATE: R9 HOLD
PUBLIC_TARGET: none
EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files
