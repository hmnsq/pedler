-- P2_MonotonicL1.lean
-- Theorem 3.1: Monotonic Non-Destructive S_pre Extension & L1 Budget Decay Invariant
-- Code anchors:
--   core_v2/pedler_v2_edges.mjs: MonotonicStateRegistry, InclinedEdgeStore
--   build_and_tests/build_r12_pedler_cut3.py: applyNodeBudgetDecay (L466-494)

namespace Pedler.P2

/-- Append-only monotonic state extension S_{t+1} = x :: S_t. -/
def extendS {α : Type} (sPre : List α) (x : α) : List α := x :: sPre

/-- Batch monotonic extension preserving all pre-existing S_pre states. -/
def extendSMany {α : Type} (sPre added : List α) : List α := added ++ sPre

/-- Theorem 3.1a: Single online spawn never deletes or overwrites any pre-existing S_pre state. -/
theorem s_pre_preserved {α : Type} (sPre : List α) (x s : α) (h : s ∈ sPre) :
    s ∈ extendS sPre x := by
  exact List.mem_cons_of_mem x h

/-- Theorem 3.1b: Batch online extension preserves all S_pre states and grows monotonically. -/
theorem s_pre_preserved_many {α : Type} (sPre added : List α) :
    (∀ s, s ∈ sPre → s ∈ extendSMany sPre added) ∧ (extendSMany sPre added).length ≥ sPre.length := by
  constructor
  · intro s hs
    exact List.mem_append_right added hs
  · simp [extendSMany]

/-- Exact L1 norm of an integer-weighted outgoing edge list. -/
def l1Norm : List Int → Nat
  | [] => 0
  | w :: ws => w.natAbs + l1Norm ws

/-- Single-edge decay step toward 0 (matches build_r12_pedler_cut3.py L481). -/
def decayWeight (w : Int) : Int :=
  if w > 0 then w - 1 else if w < 0 then w + 1 else 0

/-- One full pass of unprotected L1 decay, dropping edges that reach 0. -/
def decayPass : List Int → List Int
  | [] => []
  | w :: ws =>
    let nw := decayWeight w
    if nw == 0 then decayPass ws else nw :: decayPass ws

theorem decayWeight_natAbs_le (w : Int) : (decayWeight w).natAbs ≤ w.natAbs := by
  unfold decayWeight
  split
  · omega
  · split
    · omega
    · omega

theorem decayWeight_natAbs_lt (w : Int) (hw : w ≠ 0) : (decayWeight w).natAbs < w.natAbs := by
  unfold decayWeight
  split
  · omega
  · split
    · omega
    · omega

theorem decayPass_l1_le (ws : List Int) : l1Norm (decayPass ws) ≤ l1Norm ws := by
  induction ws with
  | nil => simp [decayPass, l1Norm]
  | cons w tl ih =>
    simp only [decayPass, l1Norm]
    split
    · omega
    · simp only [l1Norm]
      have h := decayWeight_natAbs_le w
      omega

theorem decayPass_l1_lt (ws : List Int) (hpos : 0 < l1Norm ws) :
    l1Norm (decayPass ws) < l1Norm ws := by
  induction ws with
  | nil => simp [l1Norm] at hpos
  | cons w tl ih =>
    simp only [decayPass, l1Norm]
    by_cases hw : w = 0
    · subst hw
      have h0 : decayWeight 0 = 0 := by decide
      simp only [h0, beq_self_eq_true, ↓reduceIte]
      simp only [l1Norm, Int.natAbs_zero, Nat.zero_add] at hpos ⊢
      exact ih hpos
    · have hlt := decayWeight_natAbs_lt w hw
      have hle := decayPass_l1_le tl
      split
      · omega
      · simp only [l1Norm]
        omega

/-- Iterated L1 budget decay functional F terminating by strictly decreasing l1Norm. -/
def applyBudgetDecay (ws : List Int) (budget : Nat) : List Int :=
  if h : l1Norm ws > budget then
    have hpos : 0 < l1Norm ws := by omega
    have _ : l1Norm (decayPass ws) < l1Norm ws := decayPass_l1_lt ws hpos
    applyBudgetDecay (decayPass ws) budget
  else
    ws
termination_by l1Norm ws

/-- Theorem 3.1c: applyBudgetDecay always terminates with L1 norm <= budget. -/
theorem applyBudgetDecay_bounded (ws : List Int) (budget : Nat) :
    l1Norm (applyBudgetDecay ws budget) ≤ budget := by
  unfold applyBudgetDecay
  split
  · next h =>
    have hpos : 0 < l1Norm ws := by omega
    have _ : l1Norm (decayPass ws) < l1Norm ws := decayPass_l1_lt ws hpos
    exact applyBudgetDecay_bounded (decayPass ws) budget
  · next h => omega
termination_by l1Norm ws

end Pedler.P2
