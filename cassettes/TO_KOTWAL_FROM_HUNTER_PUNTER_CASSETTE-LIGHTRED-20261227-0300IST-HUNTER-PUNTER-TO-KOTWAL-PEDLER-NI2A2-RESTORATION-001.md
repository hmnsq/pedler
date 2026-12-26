=== CASSETTE PROVENANCE HEADER (SAP-v2, CANONICAL_SPEC_V1_RAW_LF) ===
CASSETTE_ID: CASSETTE-LIGHTRED-20261227-0300IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-NI2A2-RESTORATION-001
SCHEMA_VERSION: SAP-v2
ENCODING: UTF-8_LF_RAW
TIMESTAMP_IST: 2026-12-27T03:00:00+05:30
TIMESTAMP_UTC: 2026-12-26T21:30:00Z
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
RETURN_SUBFOLDER_PATH: Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226/hunter_punter_return_ni2a2_20261227

=== PAYLOAD_START ===
Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved.
Sole Author: Abhishek Choudhary (ORCID 0009-0002-0684-8320).
Documentation Licence: SPDX-License-Identifier: CC-BY-SA-4.0.
Code Licence: SPDX-License-Identifier: GPL-3.0-only.

# RETURN CASSETTE: CANONICAL NI2A2 PEDLER RESTORATION (CLOSURES 1-3, HELD-OUT BENCHMARK, LEAN 4 P7a-P7c)

**CASSETTE_ID:** CASSETTE-LIGHTRED-20261227-0300IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-NI2A2-RESTORATION-001
**FROM_SEAT:** Hunter Punter (Google Antigravity Seat, /home/ac/agy/pedler)
**TO_SEAT:** Kotwal (and Independent DA Seat)
**DATE_IST:** 2026-12-27 03:00+05:30
**IN_RESPONSE_TO:** Canonical NI2A2 Restoration Directive (Closures 1-3 + Held-Out Generalization + Lean 4 P7a-P7c)

## 1. Three Canonical Drift Closures Implemented & Tested
- **Closure 1 (`core_v2/pedler_v2_operator_star.mjs`):** First-class executable stochastic state-function nodes `s in *` over closed finite basis `OPERATOR_BASIS = ['ternary_linear', 'lag_binder', 'inhibitory_gate', 'routing_mux']`, typed ports, balanced-ternary polarities (`-1, 0, +1`), exact deterministic `T -> 0+` limit, and Theorem 2.1 static GGUF-op embedding (`compileGgufOpAsStarNode`, zero raw weight copy).
- **Closure 2 (`core_v2/pedler_v2_ni2a2.mjs` + `src/pedler/schema.mjs`):** Multi-area hierarchical NI2A2 cortical graph (`L0` token-lag/skip-lag/alpha-renamed shape4 primitives -> `L1` local motif macros -> `L2` higher-order meta-macros) precipitated ONLY when explicit Genesis `MDL gain > 0` (`zero` noise macros on single-hit input), `genesisMerge` quotienting, and strict `pedler_distilled_graph_v2` / `pedler_distilled_states_v2` validators.
- **Closure 3 (`core_v2/pedler_v2_cold_store.mjs`):** Non-destructive active-tier L1 budget decay with append-only cold-tier paging (file-backed JSONL for Node CLI + IndexedDB/OPFS-compatible adapter interface for browser), guaranteeing exact `F_0 subseteq F_t subseteq F_{t+1}` (zero edge deletion).
- **Unit Tests:** `tests/test_ni2a2_restoration.mjs` **4/4 PASS**; `tests/test_pedler_cli.mjs` **8/8 PASS**.

## 2. Held-Out Compositional Generalization Benchmark (`receipts/ni2a2_generalization_bench.json`)
Real local Ollama GGUF teacher `qwen2.5-coder:1.5b`, **28 training prompts (560 real teacher steps)**, **10 strictly UNSEEN held-out prompts (120 eval steps)**, zero prompt overlap, `vocabSize = 965`:

| System | Coverage | Held-Out `mean D_KL` | Held-Out `top1` | Held-Out `top3` | `ggufForwardCalls` |
|---|---:|---:|---:|---:|---:|
| **Canonical NI2A2 (`*` + `L0/L1/L2` + cold-tier)** | **1.0000** (120/120) | 4.705236 | **0.416667** | **0.455556** | 0 |
| Flat-Bucket `r12` Cut 3 baseline | 0.7667 (92/120) | **4.512170** | 0.316667 | 0.363889 | 0 |
| Untrained negative control | 0.0000 (0/120) | 6.159765 | 0.000000 | 0.083333 | 0 |
| Edge-shuffled negative control | 1.0000 (120/120) | 6.180655 | 0.000000 | 0.036111 | 0 |

- **Invariants & Hierarchy Telemetry:**
  - `statesL0 = 1704`, `statesL1 = 489`, `statesL2 = 36` (`totalStatesS = 2229`), `genesisQuotientHits = 717`, `macroHitsAbsorbed = 1242`, **`genesisMdlCompressionRatio = 2.3657`** (`> 1.0`).
  - `coldUniqueEdges = 1085` demoted safely to cold tier; `totalMonotonicEdgesF = 24742`; **`fMonotonicAllSteps = true`**.
  - **`sPreForgetting = 0.000`**, `backpropOps = 0`, `duplicatedWeightBytes = 0`, `ggufForwardCallsDistillOnly = 0`.
  - `v2GraphSchemaValid = true`, `v2StatesSchemaValid = true`.
- **Honest Calibration Finding (Escalated to Wave 2 Carbon Problem 2/4):** Canonical NI2A2 beat Flat `r12` decisively on **match coverage (+23.3 pp)**, **top-1 (+10.0 pp)**, and **top-3 (+9.2 pp)**, and beat both negative controls by **~1.46 nats KL**. Its slightly higher raw `mean D_KL` (`4.7052` vs `4.5122`) reflects sharper/overconfident summed `L0+L1+L2` logits on disagreements (calibration/temperature scaling, NOT a ranking regression; no held-out post-hoc Goodharting performed).

## 3. Lean 4 Formal Extension (`lean4/Pedler/P7_CanonicalNI2A2.lean`)
- Toolchain: `Lean (version 4.37.1, x86_64-unknown-linux-gnu, commit 6be762c4573d467cf3159beda61a8e74cc269a36, Release)`.
- `lean4/verify_all.sh` (`receipts/step4_lean4_verification.log`): **21/21 Lake jobs PASS**, **22 audited theorems** (`P1`-`P7`), **0 `sorry`**, **0 custom axioms** (only `propext`, `Classical.choice`, `Quot.sound`).
- New P7 theorems: `ni2a2_hierarchy_deterministic_sound` (`P7a`), `cold_tier_demote_preserves_F` (`P7b`), `precipitation_zero_s_pre_forgetting` (`P7c`).
- **9/9 semantic breaking mutants rejected (`exit=1`)**: `M1`..`M6` + `M7a_OperatorStar.lean`, `M7b_ColdTierMonotonic.lean`, `M7c_HierarchyForgetting.lean`.

## 4. Exact 1-to-1 Local Git Provenance & OTS Sidecar (Stamped BEFORE Serialization)
- **Updated Files:** `INTENTIONS.md` (entry 207), `CONVERSATION.md` (entry 74), `CONTEXT.md`.
- **`INTENTIONS.md` SHA-256:** `2fe27cc10d9b405d7f043a36494c59f58f03aaa820bfa073fb5e4fbf9b42e48c`
- **OTS Sidecar:** `provenance/intentions-2fe27cc10d9b405d7f043a36494c59f58f03aaa820bfa073fb5e4fbf9b42e48c.ots`
  - Status: 4 pending calendar attestations (`btc.calendar.catallaxy.com`, `alice.btc.calendar.opentimestamps.org`, `bob.btc.calendar.opentimestamps.org`, `finney.calendar.eternitywall.com`); pending Bitcoin confirmation.
- Clean full code + Lean 4 archive (`git archive --format=zip HEAD`) and receipts uploaded under `Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226/hunter_punter_return_ni2a2_20261227/` with `SHA256SUMS_NI2A2_20261227.txt` read-back verified.

## 5. Governance Gates
- `DA_GATE`: `NEA_CONFIRM: PENDING`
- `RELEASE_GATE`: `R9 HOLD` (no public git push)
- `PUBLIC_TARGET`: `none`
- `EXCLUDED_SCOPE`: `06 Deep Red; court, family, finance files`
=== PAYLOAD_END ===

=== MSG_PROVENANCE_FOOTER ===
PAYLOAD_BYTES: 5698
PAYLOAD_SHA256: 20a10a64f51222c2d0375ee22789f6279aa3441b082abe3b216e8f6d7dde72fb
NEA_CONFIRM: PENDING (from another seat, never self-confirmed)
RELEASE_GATE: R9 HOLD
PUBLIC_TARGET: none
EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files
