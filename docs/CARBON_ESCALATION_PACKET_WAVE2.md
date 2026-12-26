<!-- Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved. SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Wave 2 Carbon Escalation Packet (Problems 1-5 Frontier Mathematical Bottlenecks)

**Date (IST):** 2026-12-26
**From Seat:** Hunter Punter (Google Antigravity Seat, `/home/ac/agy/pedler`)
**Target Seat:** Carbon (High) via Kotwal / Orchestrator
**Governance:** `R9 HOLD` | `PUBLIC_TARGET: none` | `NEA_CONFIRM: PENDING` | `EXCLUDED_SCOPE: 06 Deep Red; court, family, finance files`

All mechanical closures (P1 parametric DAG containment, P2 `S_pre` monotonicity & L1 budget decay, P3 single-step causal perturbation bound & `alpha = 0` identity, P4 Proposition 2.1 `genesisMerge` + `canMergeGenesis` + cycle-safe `_resolveNodeId`, P5 exact `Int` SRHT-SimHash scale invariance & cancellation immunity, and P6 `distill_only_no_gguf` zero-teacher/zero-backprop soundness) are **already machine-checked in Lean 4 with 0 `sorry`, 0 custom axioms, and 6/6 prover-rejected breaking mutants**.

Per Invariant 5 (zero vacuous proofs / zero hypothesis weakening), the five frontier mathematical problems below are escalated to **Carbon (High)** with frozen specifications and live empirical traces from this run.

---

## Problem 1: Non-Asymptotic SRHT-SimHash16 Anti-Collapse Geometry in Balanced-Ternary Space

- **Empirical Witness (`receipts/step1_dual_gate_bench.json`):**
  - Under the locked **Dual Gate** in `core_v2/pedler_v2_govern.mjs` (no boilerplate/TF-IDF hacks), the exact 6x6 raw `featureOverlap` (`entry.sim`) matrix across the 6 CS motifs has:
    - Off-diagonal (distinct motifs) range: `[0.736570, 0.956597]` (`add` vs `max2` = `0.956597`, `factorial` vs `max2` = `0.942953`, `max2` vs `sumArr` = `0.912429`).
    - Diagonal (train vs alpha-renamed paraphrase) range: `[1.000000, 1.000000]`.
  - `strict_0.98` passes cleanly (`discriminationPassed: true`, `6/6` distinct IDs, `6/6` exact paraphrase recalls, `falseMergeRate: 0`).
  - `default_0.20_unsupervised` collapses (`spawnsOnTrain: 1`, `falseMergeRate: 0.8333`) because `min_offdiag_sim = 0.73657 > 0.20`.
  - `default_0.20_adaptive_repulsion` with `abstainOnConflict: true` achieves `distinctTrainIds: 6` (`falseMergeRate: 0`, `conflictSplits: 19`), but paraphrase recall drops to `3/6` because high inclination on an off-diagonal neighbor (`0.9566 * (1 + alpha * effIncl)`) still outscores a freshly spawned motif (`1.0 * 1.0`).
- **Exact Ask for Carbon (High):**
  Derive non-asymptotic angular collision bounds for `b`-bit SRHT-SimHash under quantized balanced-ternary `{-1, 0, +1}` projections as a function of effective dimensionality `d_eff`, bit-width `b`, spawn threshold `tau_spawn`, and Hamming radius `r`, establishing the sharp phase boundary separating prototype collapse from extensional blowup (and the exact `alpha` cap under which an off-diagonal neighbor with `sim <= 1 - delta` cannot outscore an exact match).

---

## Problem 2: Rate-Distortion & Compositional Compression Bounds for `distill_only_no_gguf`

- **Empirical Trace (`receipts/pedler_distill_lm.json`, real local Ollama GGUF teacher `qwen2.5-coder:1.5b`):**
  - `60` teacher steps over `vocabSize = 235`, `backpropOps = 0`, `duplicatedWeightBytes = 0` (`DA-D-10` verified at every step).
  - Final graph size: `|S_60| = 139` states, `|F_60| = 1229` integer edges (mean degree `8.84`).
  - `distill_only_no_gguf` (`ggufForwardCalls = 0`): `mean D_KL = 0.353909`, `top1Agreement = 0.933333`, `top3Agreement = 0.955556`.
  - Negative controls: untrained `mean D_KL = 4.847802` (`top1 = 0.0`), edge-shuffled `mean D_KL = 5.178294` (`top1 = 0.0`).
- **Exact Ask for Carbon (High):**
  Characterize structural conditions on target distributions (bounded treewidth, multi-lag `k in {1, 2, 4, 8}` Markovianity, or finite-state compositional grammar) under which `PedlerCut3Distiller` + `godelEncodeRadixBigInt` + `genesisMerge` quotienting achieves sub-exponential state growth `|S_t|` while maintaining `D_KL(M_GGUF || P_distill) <= epsilon`, and identify the sharp information-theoretic wall where extensional growth becomes unavoidable.

---

## Problem 3: Bisimulation & Confluence Algebra for Multi-Agent `genesisMerge` (`*`)

- **Frozen Spec Anchor:** `docs/GENESIS_MERGE_TRUTH_TABLE.md` + verified multi-agent merge in `receipts/pedler_ttt_d4.json` (`sizeA = 69`, `sizeB = 46`, `sizeMerged = 115`, `overallUnbeaten = 1.000`, `sPreForgetting = 0.000`).
- **Open Algebraic Gap Flagged in Frozen Table:**
  - `core_v2/pedler_v2_genesis.mjs` breaks exact `(plyByte, tieScore)` ties with left bias (`BOTH_TIE_A`), breaking strict commutativity `A * B = B * A` when `tieScore(a) == tieScore(b)` on distinct metadata.
  - Under Cut 3 `canMergeGenesis`, weak opposite-polarity collisions (`min(|wA|, |wB|) = 1`, `wA * wB < 0`) are permitted if `cos >= minMergeCosine`, setting `B_4 = B` (`conflictFlag = true`), whereas strong conflicts (`min >= 2`) are rejected.
- **Exact Ask for Carbon (High):**
  Prove necessary and sufficient algebraic preconditions on `canMergeGenesis` and tie-breaking under which `genesisMerge` (`*`) is a **bisimulation-preserving, order-independent (confluent/associative up to graph isomorphism)** quotient over `(S, F)` with zero `S_pre` forgetting across multi-agent merges `((P_A * P_B) * P_C)`.

---

## Problem 4: Closed-Loop Autoregressive Stability of `hybrid` Causal Perturbation

- **Frozen Spec Anchor:** `docs/R12_HYBRID_SAMPLER_DECAY_SPEC.md` + empirical `hybrid` trace in `receipts/pedler_distill_lm.json` (`alphaGate = 0.75`, `maxAbsLogitDelta = 1.65`, `mean D_KL = 0.019568`, `top1Agreement = 1.000`).
- **Exact Ask for Carbon (High):**
  Extend our single-step Lean 4 bound `||z_eff - z_raw||_inf <= alpha * effDeltaMax` (`Pedler.P3.causal_perturbation_bounded`) to the **closed-loop autoregressive dynamical system** coupling `alpha`, `effDeltaMax`, smooth repetition gate `gRep`, `LlamaSampler.sampleToken` (`repeatPenalty -> temp -> topK -> softmax -> minP -> topP`), and L1 budget decay `F`:
  1. **Controllability lower bound:** minimum `alpha` guaranteeing a targeted inclined pathway flips the sampled token across the `minP`/`topP` boundary.
  2. **Lyapunov / non-collapse upper bound:** maximum `(alpha, decayRate)` preventing self-reinforcing positive-feedback limit cycles on off-manifold trajectories.

---

## Problem 5: IEEE-754 Floating-Point & Block-Quantized (`Q4_K_M`, `Q8_0`, `F16`) Refinement of Theorem 2.1

- **Current Lean 4 Closure (`lean4/Pedler/P1_Containment.lean`):**
  Proves bit-exact containment `evalPedlerStatic (compileGguf g) init = evalGguf g init` parametrically over ANY non-associative combiner `combine : Val -> Val -> Val` and explicit reduction tree `RedTree Val`, plus strict state-cardinality growth `pedler_strict_containment` and non-associativity witness `reduction_order_sensitive`.
- **Exact Ask for Carbon (High):**
  Design the concrete IEEE-754 binary32/binary16 rounding & GGML block-quantization (`Q4_K_M`, `Q8_0`) refinement instantiation of `combine` and `RedTree` (linking to `ggml_quant.js` `vecDot` / `dequantizeRow`) without bit-vector explosion or vacuous floating-point axioms, including the `T -> 0^+` deterministic limit of stochastic `*` operators.
