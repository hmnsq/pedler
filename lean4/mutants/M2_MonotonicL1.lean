-- M2_MonotonicL1.lean (Breaking Mutant for P2 - MUST BE REJECTED BY LEAN 4)
-- Mutant removes decay decrement (identity pass), violating strict L1 decrease for positive L1 norm.
import Pedler.P2_MonotonicL1
open Pedler.P2

def mutantDecayPass (ws : List Int) : List Int := ws

theorem mutant_P2_no_decay_fails (ws : List Int) (hpos : 0 < l1Norm ws) :
    l1Norm (mutantDecayPass ws) < l1Norm ws := by
  unfold mutantDecayPass
  omega
