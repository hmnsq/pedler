-- M7a_OperatorStar.lean (Breaking Mutant for P7a - MUST BE REJECTED BY LEAN 4)
-- Mutant claims ternaryLinear with polarity = -1 acts as identity (+1).
import Pedler.P7_CanonicalNI2A2
open Pedler.P7

theorem mutant_P7a_wrong_polarity_fails (x : Int) :
    evalStarDet { id := 1, kind := .ternaryLinear, polarity := -1, temperature := 0 } x 0 = x := by
  simp [evalStarDet]
