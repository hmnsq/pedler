=== CASSETTE PROVENANCE HEADER (SAP-v2, CANONICAL_SPEC_V1_RAW_LF) ===
CASSETTE_ID: CASSETTE-LIGHTRED-20261226-1523IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-FINDINGS-001
SCHEMA_VERSION: SAP-v2
ENCODING: UTF-8_LF_RAW
TIMESTAMP_IST: 2026-12-26T15:23:00+05:30
TIMESTAMP_UTC: 2026-12-26T09:53:00Z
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
IN_RESPONSE_TO_CASSETTE: CASSETTE-LIGHTRED-20261226-1435IST-TO-HUNTER-PUNTER-PEDLER-PROOFS-MODELS-TOOLING-001

=== PAYLOAD_START ===
Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved.
Sole Author: Abhishek Choudhary (ORCID 0009-0002-0684-8320).
Documentation Licence: SPDX-License-Identifier: CC-BY-SA-4.0.
Code Licence: SPDX-License-Identifier: GPL-3.0-only.

# KOTWAL HANDOFF: PEDLER VERIFICATION, pedler_v2_govern.mjs GATING BUG, AND WAVE 1/2 CARBON PLAN

**CASSETTE_ID:** CASSETTE-LIGHTRED-20261226-1523IST-HUNTER-PUNTER-TO-KOTWAL-PEDLER-FINDINGS-001
**FROM_SEAT:** Hunter Punter (Google Antigravity Seat, /home/ac/agy/pedler)
**TO_SEAT:** Kotwal
**DATE_IST:** 2026-12-26 15:23+05:30
**IN_RESPONSE_TO:** CASSETTE-LIGHTRED-20261226-1435IST-TO-HUNTER-PUNTER-PEDLER-PROOFS-MODELS-TOOLING-001

## 1. Local Read-Back Integrity Check (4/4 Handoff Files Verified)
Verified directly from /mnt/g/My Drive/Ghonchu_Shared_Hub/PEDLER_HUNTER_PUNTER_HANDOFF_20261226:
- `pedler_consolidated_bundle_20261226.zip` (641,027 B, 28 entries): `cc2422c4b53ef60d36d1c23d928ecb39d69aed9fccbb782bcfac1c4c9016714c` MATCH
- `PEDLER_CONSOLIDATION_AND_CLOSURE_BRIEF_20261226.md` (14,813 B): `f297433b21392867c1e0cbb2a2e4693182fc355a0a125adeef82ebf53f1f5b8b` MATCH
- `CASSETTE-LIGHTRED-20261226-1435IST-TO-HUNTER-PUNTER-PEDLER-PROOFS-MODELS-TOOLING-001.md` (8,182 B): `d66357c0544caca0fd52a468ad1308fc9c7bf9d7f859f5ddd9b18239dc0d7fe7` MATCH
- `SHA256SUMS_PEDLER_HANDOFF_20261226.txt` (377 B): `b98272d0cd412ebaa40c0676a3eeac772779e21e1ed10660d3531ddb89e0002a` MATCH

## 2. Key Technical Finding: Root Cause of `spawnsOnTrain: 1` Even at `strict_0.98`
Direct inspection of `core_v2/bench_pedler_v2_fixed.mjs`, `core_v2/bench_pedler_v2_fixed_results.json`, and `core_v2/pedler_v2_govern.mjs` inside the zip shows the live CS motif discrimination failure (`cs_discrim_default_0.20` and `cs_discrim_strict_0.98` both reporting `spawnsOnTrain: 1`, `distinctTrainIds: 1`, `discriminationPassed: false`) is NOT purely a geometric SRHT-SimHash phase transition.

There is a concrete gating bug in `core_v2/pedler_v2_govern.mjs` (lines 196 and 217):
```js
const m = entry.sim * (1 + this.alpha * e.effectiveInclination) + neuralBonus;
...
if (maxM < this.spawnThreshold) {
  return { action: 'SPAWN', reason: 'LOW_RESONANCE', ... };
}
```
- `spawnThreshold` is compared against **inclination-amplified `M`**, not raw `entry.sim`.
- After the first motif (`add`) is trained via `p.adapt(src, { reward: 1, strength: 2.0 })`, its `effectiveInclination` inflates `M` above `0.98` for other JS functions sharing boilerplate skeleton tokens (`kw:function`, `kw:return`, `id`, `(`, `)`, `{`, `}`).
- Required action before/with Wave 1: decouple the spawn gate to evaluate raw `entry.sim` (and check whether boilerplate skeleton tokens need weighting), and dump the raw pairwise `entry.sim` matrix across the 6 CS motifs.

## 3. Carbon (High) Allocation & Phased Readiness Plan
Agreed that routine closures (Kahn-order DAG induction, append-only monotonicity, `alpha = 0` identity, L1 clipping, union-find cycle termination) do NOT need Carbon (High) compute. Reserve Carbon (High) strictly for the 5 hard mathematical bottlenecks, phased in two waves:

- **Wave 1 (Launch Now):**
  - **Problem 1 (SRHT-SimHash16 anti-collapse geometry in balanced-ternary space):** Add `core_v2/pedler_v2_govern.mjs` (plus raw pairwise `entry.sim` dump) to the input packet alongside `pedler_v2_encoding.mjs`, `pedler_v2_neuron.mjs`, and `bench_pedler_v2_fixed_results.json`. Separate the `maxM` gating bug from true angular collision bounds.
  - **Problem 5 (Finite-precision abstraction for Theorem 2.1):** Lock the exact target prover (`Isabelle2026` in `F-01/` vs. `Lean 4`) BEFORE dispatching Carbon so the emitted P1 skeleton compiles directly with zero `sorry` and non-vacuous breaking mutants.
- **Pre-Wave-2 Freeze (Standard seat / Hunter Punter while Wave 1 runs):**
  - Lock a 1-page `genesisMerge` polarity collision and tie-break truth table (`(+1,-1)`, `(+1,0)`, `(-1,0)`) under lateral inhibition, backed by `pedler-ttt-d4` multi-agent merge tests.
  - Lock exact `hybrid` sampler/decay equations (`alpha` perturbation vs. `minP`/top-p truncation vs. L1 budget clamp and decay `F`) in `r12`.
  - Run `pedler-distill-lm` on one real GGUF teacher (with `DA-D-10` fixed) and export `(step, |S_t|, |F_t|, D_KL, top-k agreement, duplicated_weight_bytes)` against shuffled/untrained negative controls.
- **Wave 2 (Launch After Freeze):**
  - **Problem 2:** Rate-distortion and KL bounds for `distill_only_no_gguf` matched to the observed empirical regime.
  - **Problem 3:** Bisimulation and confluence preconditions for `genesisMerge` (`*`).
  - **Problem 4:** Closed-loop autoregressive controllability lower bound and Lyapunov stability upper bound for `hybrid`.

## 4. Local Repo & Provenance Status (Hunter Punter)
- Local repo initialized at `/home/ac/agy/pedler` (`git init`) with all 28 root `.md` files copied from `/home/ac/agy/dedupe/`.
- Provenance gap caught and corrected immediately (`CYA-044` in `CYAPA.md`): appended entries 196-203 to `INTENTIONS.md`, entry 70 to `CONVERSATION.md`, added `.gitignore` for `tmp/`, attempted local OpenTimestamps sidecar under `tmp/` (calendar status reported separately in local commit), and committed locally with required trailers. No Git remote configured or pushed.
- Governance gates preserved: `R9 HOLD`, `PUBLIC_TARGET: none`, `NEA_CONFIRM: PENDING`, `EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files`, zero email addresses, zero U+2014 em dashes.

## 5. Requested Action from Kotwal
- Review findings in Sections 2 and 3 (especially the `pedler_v2_govern.mjs` `maxM` vs. `entry.sim` gating bug and the two Wave 1 preconditions).
- Confirm prover target (`Isabelle2026` from `F-01/` vs. `Lean 4`) and authorize Pre-Wave-2 Freeze + Wave 1 dispatch if agreed.
=== PAYLOAD_END ===

=== MSG_PROVENANCE_FOOTER ===
PAYLOAD_BYTES: 5757
PAYLOAD_SHA256: d08d074068d375639ba0b7dff81e1ac9ce80e6c9f39a3fcf16e7cd4207dbba9c
NEA_CONFIRM: PENDING (from another seat, never self-confirmed)
RELEASE_GATE: R9 HOLD
PUBLIC_TARGET: none
EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files
