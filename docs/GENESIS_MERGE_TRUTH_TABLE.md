<!-- Copyright (c) 1993-2026 Abhishek Choudhary. All rights reserved. SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Canonical `genesisMerge` (`*`) Polarity-Collision & Guard Truth Table (Pre-Wave-2 Freeze)

**Status:** FROZEN FOR WAVE 2 CARBON PROOF DISCOVERY (Problem 3)
**Code Anchors:**
- `core_v2/pedler_v2_genesis.mjs`: `encodePlyMove`, `decodePlyMove`, `genesisMerge` (Proposition 2.1 KB merger)
- `core_v2/pedler_v2_edges.mjs`: `computePolarity`, `computeEffectiveInclination`, `InclinedEdgeStore.addEdge`, `InclinedEdgeStore.reinforce`
- `build_and_tests/build_r12_pedler_cut3.py` (L517-549, L828-850): `canMergeGenesis`, `PedlerCut1Substrate._resolveNodeId`

---

## 1. Cut 3 `canMergeGenesis(primary, sec, cfg)` Precondition Table

A merge `primary * sec` is **REJECTED** (nodes stay distinct, `mergesRejected* += 1`) on the first failing guard in strict evaluation order:

| Order | Guard | Condition for Rejection | Return `reason` |
|---|---|---|---|
| 1 | Self / Null | `!primary || !sec || primary.id === sec.id` | `'self'` |
| 2 | Tier Equality | `(primary.tier || 8) !== (sec.tier || 8)` | `'tier'` |
| 3 | Ternary Signature Hamming | Same non-zero length `ternarySig` and `hamming(sigA, sigB) / len > cfg.maxSigHammingFrac` | `'sig_hamming'` |
| 4 | Union Degree Cap | `|dom(primary.out) U dom(sec.out)| > cfg.maxOutPerNode` (default `16`) | `'degree_cap'` |
| 5 | Sign Conflict Cap | `|{ tok : wA * wB < 0 and min(|wA|, |wB|) >= 2 }| > cfg.maxSignConflicts` (default `0`) | `'sign_conflict'` |
| 6 | Cosine Floor | `cos(primary.out, sec.out) < cfg.minMergeCosine` (default `0.75`) | `'low_cosine'` |
| 7 | Accept | All 6 guards pass | `'compatible'` (`ok: true`) |

---

## 2. Balanced-Ternary Polarity-Collision Truth Table (Shared Pathway `tok`)

Let `pA = sign(wA) in {-1, 0, +1}` and `pB = sign(wB) in {-1, 0, +1}` be the balanced-ternary polarities on shared outgoing edge `tok` with integer magnitudes `|wA|, |wB| in [0, iMax]` (`iMax = 16`), under `B_4` conflict flag (`conflictFlag := (wPos > 0) && (wNeg > 0)`), lateral inhibition (`lambdaInh`), and `cfg.maxSignConflicts = 0`.

| `(pA, pB)` | Magnitude Case | `canMergeGenesis` | Merged Weight / Polarity (`w*`, `p*`) | `B_4` State | Lateral Inhibition & `S_pre` Rule |
|---|---|---|---|---|---|
| `(+1, +1)` | Any `wA, wB >= 1` | Compatible (contributes `+` to `dot`) | `w* = clamp(wA + wB, 1, iMax)`, `p* = +1` | `T` (reinforce) | Positive inclination preserved; `S_pre` path non-destructively reinforced |
| `(-1, -1)` | Any `wA, wB <= -1` | Compatible (contributes `+` to `dot`) | `w* = clamp(wA + wB, -iMax, -1)`, `p* = -1` | `F` (inhibit) | Inhibitory repulsion preserved; `M` decreases under Dual Gate |
| `(+1, 0)` | `wA >= 1, wB = 0` | Compatible (if degree cap & cosine hold) | `w* = wA`, `p* = +1` | `T` | Disjoint `S_pre` branch preserved verbatim (zero forgetting) |
| `(0, +1)` | `wA = 0, wB >= 1` | Compatible (if degree cap & cosine hold) | `w* = wB`, `p* = +1` | `T` | Symmetric to `(+1, 0)` |
| `(-1, 0)` | `wA <= -1, wB = 0` | Compatible (if degree cap & cosine hold) | `w* = wA`, `p* = -1` | `F` | Inhibitory repulsion preserved verbatim |
| `(0, -1)` | `wA = 0, wB <= -1` | Compatible (if degree cap & cosine hold) | `w* = wB`, `p* = -1` | `F` | Symmetric to `(-1, 0)` |
| `(0, 0)` | `wA = 0, wB = 0` | Compatible (no edge) | Absent (`0`) | `N` (neither) | No edge created |
| `(+1, -1)` | Strong: `min(|wA|, |wB|) >= 2` | **REJECT (`sign_conflict`)** | **NO MERGE** (nodes remain separate; alias NOT added) | `B` (both) | Prevents destructive interference; lateral inhibition resolves between distinct branches |
| `(-1, +1)` | Strong: `min(|wA|, |wB|) >= 2` | **REJECT (`sign_conflict`)** | **NO MERGE** (symmetric to `(+1, -1)`) | `B` (both) | Symmetric refusal preserves commutativity on strong conflicts |
| `(+1, -1)` / `(-1, +1)` | Weak: `min(|wA|, |wB|) = 1` | Allowed only if `cos >= minMergeCosine` | `w* = clamp(wA + wB, -iMax, iMax)`; `conflictFlag = true` (`B_4 = B`) | `B` (both) | In `pedler_v2_govern.mjs`, `abstainOnConflict: true` triggers `CONFLICT_SPLIT` on recall |

---

## 3. Proposition 2.1 Evolutionary KB Merger (`core_v2/pedler_v2_genesis.mjs`)

For state key `s in dom(kbA) U dom(kbB)` with ply-move encoding `byte(ply, move) = 100 + 10 * ply + move`:
1. **Disjoint key:** `s in dom(kbA) \ dom(kbB) -> kbA[s]`; `s in dom(kbB) \ dom(kbA) -> kbB[s]`.
2. **Strict ply dominance:** If `ba < bb`, select `kbA[s]`; if `bb < ba`, select `kbB[s]`. Guarantees `ply(A * B)(s) <= min(ply(A)(s), ply(B)(s))` and `|A * B| >= max(|A|, |B|)`.
3. **Exact byte tie (`ba == bb`):** Compare `tieScore(e) = 2 * srChainCount + polarity`. If `tieScore(a) > tieScore(b)` select `a`; if `tieScore(b) > tieScore(a)` select `b`; if `tieScore(a) == tieScore(b)` currently left-biased (`BOTH_TIE_A`) -- **flagged for Wave 2 Carbon Problem 3 confluence analysis** (symmetric tie-break requires canonical deterministic order over `(plyByte, srChainCount, polarity, moveId)`).

---

## 4. Cycle-Safe Alias Resolution (`_resolveNodeId`)

- Maintains `visited: Set<NodeId>` along `_aliasMap` traversal.
- If `cur in visited`, deletes edge `prev -> cur` (`_aliasMap.delete(prev)`), increments `stats.aliasCyclesBroken`, and returns `prev`.
- Otherwise compresses every `u in chain` directly to terminal `cur` (`_aliasMap.set(u, cur)`).
- Termination measure: `|dom(_aliasMap) \ visited|` strictly decreases at each step.
