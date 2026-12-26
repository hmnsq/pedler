<!-- Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved. SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Canonical `r12` Hybrid Sampler, Causal Perturbation, and Decay Specification (Pre-Wave-2 Freeze)

**Status:** FROZEN FOR WAVE 2 CARBON PROOF DISCOVERY (Problem 4)
**Code Anchors:**
- `build_and_tests/build_r12_pedler_cut3.py`: `applyNodeBudgetDecay` (L466-494), `computeLogitScale`, `computeSmoothRepGate`, `applyCut2CausalLogits` (L1329-1427), `runPedlerCut1Track` (L1694-1930)
- `runtime_html/llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html`: `LlamaSampler.sampleToken`

---

## 1. Exact Per-Step Execution Order in `hybrid` Mode

At autoregressive decode step `t` with history `recentTokens = [x_1, ..., x_{L+t}]`:

1. **Teacher Forward (`G_compile`):**
   - `rawLogits = substrate.forwardToken(pedCtx, tok, pos, origForward, isPrompt)` produces teacher logits `z_raw in R^V` (`rawLogits` is NEVER mutated in place).
   - Inside `forwardToken`, `observeT3Tap` updates `deltaS` (SRHT-SimHash16 + multi-lag `k in {1, 2, 4, 8}` integer inclinations `w in [-iMax, iMax]`) and applies L1 budget decay `F` (`applyNodeBudgetDecay`).

2. **Causal Logit Perturbation (`applyCut2CausalLogits`, `G_assoc`):**
   - `alpha = sanitizeAlpha(alphaGate)` (`alpha = 0` returns `rawLogits` identically, zero copy, zero intervention).
   - Resolve active node: `activeId = _resolveNodeId(_lastDeltaNodeId)` -> fallback to `coarseId` -> fallback to `_tokBackoff.get(_lastTokenId)` (`usedBackoff = true`, weight factor `0.5`).
   - Mean lateral inhibition baseline `muI`:
     - If `latInhibPreserveSign && cntPos > 0`: `muI = (1 / cntPos) * sum_{w > 0} w`
     - Else: `muI = (1 / cntAll) * sum_w w`
   - Calibration scale `effDeltaMax`:
     - Adaptive mode: `deltaEff = computeLogitScale(rawLogits, cfg).deltaEff` (bounded by `[deltaMin, deltaMax]`)
     - Fixed mode: `effDeltaMax = cfg.deltaMax`
   - For each outgoing edge `(tokId, incl)` in `node.out`:
     - Inhibited residual:
       - If `useLatInhib && latInhibPreserveSign && incl > 0`: `r = max(0, incl - lambdaInh * muI)`
       - Else if `useLatInhib`: `r = incl - lambdaInh * muI`
       - Else: `r = incl`
     - Smooth repetition gate `gRep in [gRepFloor, 1.0]` (`gRep = 1` if `tokId` not in `recentTokens[-repeatWindow:]` or `r <= 0`; else `gRepFloor + (1 - gRepFloor) * (1 - exp(-gamma * age))` or hard `0` if `!smoothRepGate`).
     - Per-token clipped perturbation:
       `dL(tokId) = clamp(effDeltaMax * (r / iMax) * gRep * (usedBackoff ? 0.5 : 1.0), -effDeltaMax, effDeltaMax)`
     - Scaled causal shift:
       `delta_z(tokId) = alpha * dL(tokId)`
       `z_eff(tokId) = z_raw(tokId) + delta_z(tokId)`
   - **Hard Single-Step Bound (Theorem P3):**
     `||z_eff - z_raw||_inf <= alpha * effDeltaMax` and `alpha = 0 ==> z_eff == z_raw`.

3. **Terminal Stochastic Sampler (`LlamaSampler.sampleToken(z_eff, recentTokens, opts)`):**
   Applied strictly in the following order on a scratch copy of `z_eff`:
   1. **Repeat Penalty (`repeatPenalty`, `repeatLastN = 64`):** For each unique `tok` in `recentTokens[-repeatLastN:]`, if `z[tok] > 0` set `z[tok] /= repeatPenalty`, else `z[tok] *= repeatPenalty`.
   2. **Greedy Short-Circuit:** If `temp <= 0`, return `argmax_v z[v]`.
   3. **Temperature Scaling:** `z[v] *= 1.0 / temp`.
   4. **Top-K Truncation (`topK = 40`):** Retain top `k` logits via min-heap.
   5. **Softmax Normalization:** `p_i = exp(z_i - z_max) / sum_j exp(z_j - z_max)`.
   6. **Min-P Truncation (`minP = 0.05`):** Retain candidates with `p_i >= minP * p_max`.
   7. **Top-P (Nucleus) Truncation (`topP = 0.95`):** Sort descending and keep prefix until cumulative probability `>= topP`.
   8. **Deterministic PRNG Draw:** Mulberry32 seeded by `opts.seed` draws `nextTok`.

4. **L1 Budget Decay Functional `F` (`applyNodeBudgetDecay(node, budget, protectSet)`):**
   - Computes `l1 = sum_{tok} |w(tok)|`.
   - While `l1 > budget` and `node.out.size > 0` and `guard < 64`:
     - Decrements `|w(tok)|` by `1` toward `0` for every non-protected edge (edges in `protectSet` with `|w| <= 1` are pinned as rare pins).
     - Removes edges reaching `0`.
   - **Invariant (Theorem P2):** Each pass strictly reduces `l1` by `decremented >= 1` until `l1 <= budget` or only protected unit-magnitude pins remain.

---

## 2. Mode Summary
- `teacher_only`: `alpha = 0` (`z_eff == z_raw`), `ggufForwardCalls > 0`.
- `hybrid`: `alpha > 0`, `z_eff = z_raw + alpha * dL`, `ggufForwardCalls > 0`, `||z_eff - z_raw||_inf <= alpha * effDeltaMax`.
- `distill_only_no_gguf`: ZERO `LlamaContext` instantiation, `ggufForwardCalls === 0`, `z_eff` produced solely by `PedlerCut3Distiller.scoreStandalone(recentIds, nVocab, scratchOut, repeatWindow)` using multi-order `k in {1, 2, 3}` integer tables + unigram prior, then passed directly into `LlamaSampler.sampleToken`.
