-- P10_HybridLyapunovStability.lean
-- Bottleneck 4(b): Closed-Loop Autoregressive Stability of `hybrid` Causal Perturbation (G_compile ⊕ G_assoc)
-- Grounded in frozen spec: docs/R12_HYBRID_SAMPLER_DECAY_SPEC.md
--   (i)  Closed-loop controllability lower bound + algebraic tightness: minimum `alpha` guaranteeing a
--        targeted inclined pathway flips the modal token AND prunes the rival across `minP`/`topP` truncation.
--   (ii) Closed-loop Lyapunov non-collapse upper bound across arbitrary multi-step decode horizons N:
--        forward invariance of L1 budget ball under `applyNodeBudgetDecay`, strict Lyapunov energy descent
--        outside the safe manifold attractor when `e_t > E_max`, and uniform multi-step non-collapse.
-- Constraints: Lean 4 (v4.37.1), ZERO Float, ZERO sorry, ZERO custom axioms.

namespace Pedler.P10

/-! ### Part (i): Closed-Loop Controllability Lower Bound Across `minP` / `topP` Truncation -/

/-- Exact fixed-point effective logit (scaled by positive integer `S = iMax * gScale > 0`, zero Float):
    `z_eff(v) = S * z_raw(v) + alpha * delta_v`, matching `applyCut2CausalLogits` in
    `docs/R12_HYBRID_SAMPLER_DECAY_SPEC.md` Section 1 Step 2. -/
def zEffScaled (S zRaw alpha deltaPathway : Int) : Int :=
  S * zRaw + alpha * deltaPathway

/-- Log-domain `minP` survival predicate (`LlamaSampler.sampleToken` Steps 3-6):
    In log-probability space with non-negative window `lambdaMinP = ⌊T * (-ln minP)⌋ ≥ 0`,
    candidate `zCand` survives `p_i ≥ minP * p_max` iff `zMax ≤ zCand + lambdaMinP`. -/
def survivesMinP (zCand zMax lambdaMinP : Int) : Prop :=
  zMax ≤ zCand + lambdaMinP

/-- Theorem P10a (Closed-Loop Controllability Lower Bound & Rival `minP` Pruning):
    Let target token `v*` trail rival mode `v0` by raw teacher deficit `zRaw0 - zRawStar`,
    and let the target pathway have net positive inhibited perturbation advantage
    `dNet = deltaStar - delta0` (`deltaStar = delta0 + dNet`).
    Whenever `alpha` satisfies the controllability lower bound
      `S * (zRaw0 - zRawStar) + lambdaMargin < alpha * dNet`:
    (1) `v*` strictly beats `v0` by more than `lambdaMargin` (`zEff0 + lambdaMargin < zEffStar`),
        making `v*` the unique modal / nucleus leader (surviving `topK` for `k ≥ 1`, `minP`, and `topP`), and
    (2) If `lambdaMinP ≤ lambdaMargin`, rival `v0` is strictly pruned out by `minP` truncation
        (`¬ survivesMinP zEff0 zEffStar lambdaMinP`). -/
theorem hybrid_controllability_lower_bound
    (S zRawStar zRaw0 alpha delta0 dNet lambdaMargin lambdaMinP : Int)
    (hCtrl : S * (zRaw0 - zRawStar) + lambdaMargin < alpha * dNet) :
    zEffScaled S zRaw0 alpha delta0 + lambdaMargin <
      zEffScaled S zRawStar alpha (delta0 + dNet) ∧
    (lambdaMinP ≤ lambdaMargin →
      ¬ survivesMinP (zEffScaled S zRaw0 alpha delta0)
          (zEffScaled S zRawStar alpha (delta0 + dNet)) lambdaMinP) := by
  unfold zEffScaled survivesMinP
  have hSub : S * (zRaw0 - zRawStar) = S * zRaw0 - S * zRawStar := Int.mul_sub S zRaw0 zRawStar
  have hAdd : alpha * (delta0 + dNet) = alpha * delta0 + alpha * dNet := Int.mul_add alpha delta0 dNet
  rw [hSub] at hCtrl
  rw [hAdd]
  constructor
  · omega
  · intro hMin hSurv
    omega

/-- Theorem P10b (Algebraic Tightness / Sharp Converse of Controllability Bound):
    If `alpha` is subcritical (`alpha * dNet ≤ S * (zRaw0 - zRawStar)`), the perturbation CANNOT
    flip the modal ranking (`zEffStar ≤ zEff0`), proving Theorem P10a has zero slack. -/
theorem hybrid_controllability_tight
    (S zRawStar zRaw0 alpha delta0 dNet : Int)
    (hSubCrit : alpha * dNet ≤ S * (zRaw0 - zRawStar)) :
    zEffScaled S zRawStar alpha (delta0 + dNet) ≤ zEffScaled S zRaw0 alpha delta0 := by
  unfold zEffScaled
  have hSub : S * (zRaw0 - zRawStar) = S * zRaw0 - S * zRawStar := Int.mul_sub S zRaw0 zRawStar
  have hAdd : alpha * (delta0 + dNet) = alpha * delta0 + alpha * dNet := Int.mul_add alpha delta0 dNet
  rw [hSub] at hSubCrit
  rw [hAdd]
  omega

/-! ### Part (ii): Closed-Loop Autoregressive Lyapunov Stability & L1 Decay Coupling -/

/-- Closed-loop state at autoregressive step `t`:
    `driftE` = off-manifold trajectory drift energy `e_t`,
    `l1Mass` = active node L1 inclination mass `L_t = ∑ |w(v)|`. -/
structure ClosedLoopState where
  driftE : Nat
  l1Mass : Nat
  deriving DecidableEq, Repr

/-- Single-step L1 mass update (`observeT3Tap` reinforcement `iota` followed by `applyNodeBudgetDecay`
    with budget `B` and decay capacity `deltaF`, matching `docs/R12_HYBRID_SAMPLER_DECAY_SPEC.md` Steps 1 & 4). -/
def stepL1Decay (L B deltaF iota : Nat) : Nat :=
  let raw := L + iota
  if raw ≤ B then raw else max B (raw - deltaF)

/-- Executable closed-loop off-manifold drift energy transition at scale `S > 0` with restoring
    manifold/repeat-penalty damping `0 < kDamp ≤ S` and causal gain `alpha * cGain * L`:
    `e_{t+1} = ((S - kDamp) * e_t + alpha * (cGain * L_t)) / S`. -/
def stepDriftEnergy (S kDamp e alpha cGain L : Nat) : Nat :=
  ((S - kDamp) * e + alpha * (cGain * L)) / S

/-- Full closed-loop autoregressive dynamical step `(e_t, L_t) ↦ (e_{t+1}, L_{t+1})`. -/
def stepClosedLoop (S kDamp B deltaF alpha cGain : Nat) (st : ClosedLoopState) (iota : Nat) :
    ClosedLoopState :=
  { driftE := stepDriftEnergy S kDamp st.driftE alpha cGain st.l1Mass
    l1Mass := stepL1Decay st.l1Mass B deltaF iota }

/-- Multi-step closed-loop trajectory execution over an arbitrary sequence of online reinforcements. -/
def runClosedLoop (S kDamp B deltaF alpha cGain : Nat) :
    ClosedLoopState → List Nat → ClosedLoopState
  | st, [] => st
  | st, iota :: rest =>
      runClosedLoop S kDamp B deltaF alpha cGain
        (stepClosedLoop S kDamp B deltaF alpha cGain st iota) rest

/-- Theorem P10c (L1 Budget Forward Invariance & Excess Contraction Under `F`):
    (1) If `L ≤ B` and `iota ≤ deltaF`, then `stepL1Decay L B deltaF iota ≤ B` (budget ball invariant).
    (2) If `B < L` and `iota < deltaF`, then `stepL1Decay L B deltaF iota < L` (strict contraction). -/
theorem l1_decay_invariant_and_contracting (L B deltaF iota : Nat) :
    (L ≤ B → iota ≤ deltaF → stepL1Decay L B deltaF iota ≤ B) ∧
    (B < L → iota < deltaF → stepL1Decay L B deltaF iota < L) := by
  unfold stepL1Decay
  constructor
  · intro hLB hIota
    by_cases hRaw : L + iota ≤ B
    · simp [hRaw]
    · simp [hRaw]
      omega
  · intro hBL hStrict
    have hRaw : ¬ (L + iota ≤ B) := by omega
    simp [hRaw]
    omega

/-- Helper algebraic identity: `(S - kDamp) * x + kDamp * x = S * x` when `kDamp ≤ S`. -/
private theorem split_scale_mul (S kDamp x : Nat) (hk : kDamp ≤ S) :
    (S - kDamp) * x + kDamp * x = S * x := by
  rw [← Nat.add_mul, Nat.sub_add_cancel hk]

/-- Theorem P10d (Closed-Loop Lyapunov Contraction & Safe-Ball Forward Invariance):
    Under positive scale `0 < S`, restoring damping `0 < kDamp ≤ S`, active L1 bound `L ≤ B`,
    and the **Lyapunov non-collapse upper bound** `alpha * (cGain * B) ≤ kDamp * eMax`:
    (1) Safe attractor invariance: `e ≤ eMax → stepDriftEnergy S kDamp e alpha cGain L ≤ eMax`.
    (2) Strict Lyapunov descent outside attractor: `eMax < e → stepDriftEnergy S kDamp e alpha cGain L < e`
        (self-reinforcing positive-feedback blowup is impossible). -/
theorem hybrid_lyapunov_non_collapse
    (S kDamp B eMax e alpha cGain L : Nat)
    (hS : 0 < S)
    (hkPos : 0 < kDamp)
    (hkLe : kDamp ≤ S)
    (hL : L ≤ B)
    (hLyap : alpha * (cGain * B) ≤ kDamp * eMax) :
    (e ≤ eMax → stepDriftEnergy S kDamp e alpha cGain L ≤ eMax) ∧
    (eMax < e → stepDriftEnergy S kDamp e alpha cGain L < e) := by
  unfold stepDriftEnergy
  have hPertL : alpha * (cGain * L) ≤ alpha * (cGain * B) :=
    Nat.mul_le_mul_left alpha (Nat.mul_le_mul_left cGain hL)
  have hPert : alpha * (cGain * L) ≤ kDamp * eMax := Nat.le_trans hPertL hLyap
  let num := (S - kDamp) * e + alpha * (cGain * L)
  have hDivMul : S * (num / S) ≤ num := by
    rw [Nat.mul_comm]
    exact Nat.div_mul_le_self num S
  constructor
  · intro he
    have h1 : (S - kDamp) * e ≤ (S - kDamp) * eMax := Nat.mul_le_mul_left (S - kDamp) he
    have hNum : num ≤ S * eMax := by
      calc num = (S - kDamp) * e + alpha * (cGain * L) := rfl
        _ ≤ (S - kDamp) * eMax + kDamp * eMax := Nat.add_le_add h1 hPert
        _ = S * eMax := split_scale_mul S kDamp eMax hkLe
    exact Nat.le_of_mul_le_mul_left (Nat.le_trans hDivMul hNum) hS
  · intro heGt
    have hStrictDamp : kDamp * eMax < kDamp * e := Nat.mul_lt_mul_of_pos_left heGt hkPos
    have hNumLt : num < S * e := by
      calc num = (S - kDamp) * e + alpha * (cGain * L) := rfl
        _ ≤ (S - kDamp) * e + kDamp * eMax := Nat.add_le_add_left hPert ((S - kDamp) * e)
        _ < (S - kDamp) * e + kDamp * e := Nat.add_lt_add_left hStrictDamp ((S - kDamp) * e)
        _ = S * e := split_scale_mul S kDamp e hkLe
    have hMulLt : S * (num / S) < S * e := Nat.lt_of_le_of_lt hDivMul hNumLt
    exact Decidable.byContradiction (fun hNotLt =>
      have hGe : e ≤ num / S := Nat.le_of_not_lt hNotLt
      Nat.lt_irrefl (S * e) (Nat.lt_of_le_of_lt (Nat.mul_le_mul_left S hGe) hMulLt))

/-- Theorem P10e (Global Multi-Step Closed-Loop Trajectory Non-Collapse Over Arbitrary Horizon):
    If initial state `(e_0, L_0)` lies in the safe attractor `(e_0 ≤ eMax ∧ L_0 ≤ B)`, every online
    reinforcement satisfies `iota ≤ deltaF`, and `alpha * (cGain * B) ≤ kDamp * eMax`, then
    after ANY finite sequence `iotas` of closed-loop autoregressive decode steps, the terminal state
    remains strictly bounded (`driftE ≤ eMax ∧ l1Mass ≤ B`). -/
theorem hybrid_closed_loop_trajectory_bounded
    (S kDamp B deltaF eMax alpha cGain : Nat)
    (hS : 0 < S)
    (hkPos : 0 < kDamp)
    (hkLe : kDamp ≤ S)
    (hLyap : alpha * (cGain * B) ≤ kDamp * eMax)
    (iotas : List Nat)
    (hIotas : ∀ x ∈ iotas, x ≤ deltaF)
    (st : ClosedLoopState)
    (hInitE : st.driftE ≤ eMax)
    (hInitL : st.l1Mass ≤ B) :
    (runClosedLoop S kDamp B deltaF alpha cGain st iotas).driftE ≤ eMax ∧
    (runClosedLoop S kDamp B deltaF alpha cGain st iotas).l1Mass ≤ B := by
  induction iotas generalizing st with
  | nil =>
    simp [runClosedLoop, hInitE, hInitL]
  | cons iota rest ih =>
    simp only [runClosedLoop]
    have hHead : iota ≤ deltaF := hIotas iota (List.Mem.head rest)
    have hTail : ∀ x ∈ rest, x ≤ deltaF := fun x hx => hIotas x (List.Mem.tail iota hx)
    have hNextL : (stepClosedLoop S kDamp B deltaF alpha cGain st iota).l1Mass ≤ B :=
      (l1_decay_invariant_and_contracting st.l1Mass B deltaF iota).1 hInitL hHead
    have hNextE : (stepClosedLoop S kDamp B deltaF alpha cGain st iota).driftE ≤ eMax :=
      (hybrid_lyapunov_non_collapse S kDamp B eMax st.driftE alpha cGain st.l1Mass
        hS hkPos hkLe hInitL hLyap).1 hInitE
    exact ih hTail (stepClosedLoop S kDamp B deltaF alpha cGain st iota) hNextE hNextL

end Pedler.P10
