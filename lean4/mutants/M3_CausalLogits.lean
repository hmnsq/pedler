-- M3_CausalLogits.lean (Breaking Mutant for P3 - MUST BE REJECTED BY LEAN 4)
-- Mutant injects a nonzero bias (+1) even when alpha = 0, violating exact teacher identity.
import Pedler.P3_CausalLogits
open Pedler.P3

def mutantPerturbCoord (raw dL alpha deltaMax : Int) : Int :=
  if alpha = 0 then raw + 1
  else raw + alpha * clampInt dL (-deltaMax) deltaMax

theorem mutant_P3_alpha_zero_bias_fails (raw dL deltaMax : Int) :
    mutantPerturbCoord raw dL 0 deltaMax = raw := by
  simp [mutantPerturbCoord]
