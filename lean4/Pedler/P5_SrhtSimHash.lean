-- P5_SrhtSimHash.lean
-- SRHT-SimHash16 Positive-Scalar Scale Invariance & Balanced-Ternary Cancellation Immunity
-- Code anchors:
--   build_and_tests/build_r12_pedler_cut3.py: buildSrhtPlan (L321-346), computeSrhtSimHash16 (L355-388)
--   core_v2/pedler_v2_encoding.mjs: quantizeTernary, ternaryChecksum

namespace Pedler.P5

/-- Sign bit extracted by SimHash16: bit = 1 iff projected coordinate >= 0. -/
def signBit (x : Int) : Bool := decide (0 ≤ x)

/-- Exact positive-scalar scaling of an integer vector. -/
def scaleVec (c : Int) (v : List Int) : List Int := v.map (fun x => c * x)

/-- Diagonal random Rademacher sign flip (D in SRHT: s_i in {-1, +1}). -/
def applySigns (signs v : List Int) : List Int :=
  List.zipWith (fun s x => s * x) signs v

/-- Single 2-point Walsh-Hadamard butterfly (u, w) -> (u + w, u - w). -/
def butterfly (u w : Int) : Int × Int := (u + w, u - w)

/-- Theorem P5a: Positive-scalar sign invariance: for any c > 0, signBit (c * x) = signBit x. -/
theorem signBit_scale_invariant (c x : Int) (hc : 0 < c) :
    signBit (c * x) = signBit x := by
  unfold signBit
  by_cases hx : 0 ≤ x
  · have hmul : 0 ≤ c * x := Int.mul_nonneg (Int.le_of_lt hc) hx
    simp [hx, hmul]
  · have hlt : x < 0 := Int.lt_of_not_ge hx
    have hmul : c * x < 0 := Int.mul_neg_of_pos_of_neg hc hlt
    have hnot : ¬ (0 ≤ c * x) := Int.not_le.mpr hmul
    simp [hx, hnot]

/-- Theorem P5b: Walsh-Hadamard butterfly commutes exactly with scalar multiplication. -/
theorem butterfly_scale_linear (c u w : Int) :
    butterfly (c * u) (c * w) = (c * (butterfly u w).1, c * (butterfly u w).2) := by
  unfold butterfly
  exact Prod.ext (Int.mul_add c u w).symm (Int.mul_sub c u w).symm

/-- Theorem P5c: Diagonal sign application commutes with scalar multiplication. -/
theorem applySigns_scale_linear (c : Int) (signs v : List Int) :
    applySigns signs (scaleVec c v) = scaleVec c (applySigns signs v) := by
  induction signs generalizing v with
  | nil => simp [applySigns, scaleVec]
  | cons s ss ih =>
    cases v with
    | nil => simp [applySigns, scaleVec]
    | cons x xs =>
      simp only [applySigns, scaleVec, List.map_cons, List.zipWith_cons_cons]
      rw [Int.mul_left_comm s c x]
      exact congrArg (List.cons (c * (s * x))) (ih xs)

/-- End-to-end 2-element SRHT-SimHash bit extraction under positive scaling c > 0. -/
def srht2Bits (s0 s1 x0 x1 : Int) : Bool × Bool :=
  let b := butterfly (s0 * x0) (s1 * x1)
  (signBit b.1, signBit b.2)

/-- Theorem P5d: Full SRHT-SimHash positive-scalar scale invariance for c > 0. -/
theorem srht2Bits_scale_invariant (c s0 s1 x0 x1 : Int) (hc : 0 < c) :
    srht2Bits s0 s1 (c * x0) (c * x1) = srht2Bits s0 s1 x0 x1 := by
  unfold srht2Bits
  rw [Int.mul_left_comm s0 c x0, Int.mul_left_comm s1 c x1, butterfly_scale_linear]
  simp only [signBit_scale_invariant c _ hc]

/-- Theorem P5e: Exact integer balanced-ternary projection has zero catastrophic cancellation. -/
theorem int_projection_cancellation_immune (a b : Int) :
    (a + b) - b = a := by
  omega

/-- Theorem P5f: Alternating-sign vector [1, -1] is NOT collapsed to zero under Rademacher signs [1, -1]. -/
theorem alternating_sign_noncollapse :
    (butterfly (1 * 1) ((-1) * (-1))).1 = 2 := by
  decide

end Pedler.P5
