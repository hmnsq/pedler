-- M5_SrhtSimHash.lean (Breaking Mutant for P5 - MUST BE REJECTED BY LEAN 4)
-- Mutant drops the c > 0 positivity precondition, falsely claiming signBit invariance for arbitrary c : Int (fails at c = -1).
import Pedler.P5_SrhtSimHash
open Pedler.P5

theorem mutant_P5_negative_scale_fails (c x : Int) :
    signBit (c * x) = signBit x := by
  unfold signBit
  omega
