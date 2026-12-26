-- M7c_HierarchyForgetting.lean (Breaking Mutant for P7c - MUST BE REJECTED BY LEAN 4)
-- Mutant wipes L0 (S_pre) during L1 macro precipitation, violating zero S_pre forgetting.
import Pedler.P7_CanonicalNI2A2
open Pedler.P7

def mutantPrecipitateWipesL0 (r : AreaRegistry) (newMacroId : Nat) : AreaRegistry :=
  { l0 := [], l1 := newMacroId :: r.l1, l2 := r.l2 }

theorem mutant_P7c_wipe_forgets_fails (r : AreaRegistry) (m1 s : Nat) (hs : s ∈ r.l0) :
    s ∈ (mutantPrecipitateWipesL0 r m1).l0 := by
  simp only [mutantPrecipitateWipesL0]
  exact hs
