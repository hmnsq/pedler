-- P3_CausalLogits.lean
-- Bounded Causal Logit Perturbation & Exact alpha = 0 Teacher Identity
-- Code anchors:
--   build_and_tests/build_r12_pedler_cut3.py: applyCut2CausalLogits (L1329-1427)

namespace Pedler.P3

/-- Clamping helper matching r12 clamp(x, lo, hi). -/
def clampInt (x lo hi : Int) : Int :=
  if x < lo then lo else if x > hi then hi else x

/-- Exact single-coordinate causal logit perturbation in fixed-point scaled Int arithmetic. -/
def perturbCoord (raw dL alpha deltaMax : Int) : Int :=
  if alpha = 0 then raw
  else raw + alpha * clampInt dL (-deltaMax) deltaMax

/-- Vector-level causal logit perturbation across vocabulary coordinates. -/
def applyCausalLogits (rawLogits dLs : List Int) (alpha deltaMax : Int) : List Int :=
  if alpha = 0 then rawLogits
  else List.zipWith (fun raw dL => perturbCoord raw dL alpha deltaMax) rawLogits dLs

theorem clampInt_abs_le (x deltaMax : Int) (hd : 0 ≤ deltaMax) :
    (clampInt x (-deltaMax) deltaMax).natAbs ≤ deltaMax.natAbs := by
  unfold clampInt
  split <;> try split
  all_goals omega

/-- Theorem P3a (Exact alpha = 0 Identity):
    Setting alpha = 0 leaves every teacher logit bit-for-bit identical. -/
theorem alpha_zero_identity (rawLogits dLs : List Int) (deltaMax : Int) :
    applyCausalLogits rawLogits dLs 0 deltaMax = rawLogits := by
  simp [applyCausalLogits]

/-- Theorem P3b (Bounded Single-Step Causal Perturbation):
    For any alpha >= 0 and deltaMax >= 0, every coordinate shift is strictly bounded:
    |out - raw| <= alpha * deltaMax. -/
theorem causal_perturbation_bounded (raw dL alpha deltaMax : Int)
    (_ha : 0 ≤ alpha) (hd : 0 ≤ deltaMax) :
    (perturbCoord raw dL alpha deltaMax - raw).natAbs ≤ alpha.natAbs * deltaMax.natAbs := by
  unfold perturbCoord
  split
  · simp
  · have hsub : raw + alpha * clampInt dL (-deltaMax) deltaMax - raw =
        alpha * clampInt dL (-deltaMax) deltaMax := by omega
    rw [hsub, Int.natAbs_mul]
    exact Nat.mul_le_mul_left alpha.natAbs (clampInt_abs_le dL deltaMax hd)

end Pedler.P3
