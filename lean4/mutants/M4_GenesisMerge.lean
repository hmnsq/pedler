-- M4_GenesisMerge.lean (Breaking Mutant for P4 - MUST BE REJECTED BY LEAN 4)
-- Mutant flips min to max in Proposition 2.1 mergeByte, violating ply non-increasing.
import Pedler.P4_GenesisMerge
open Pedler.P4

def mutantMergeByte (bA bB : Nat) : Nat := max bA bB

theorem mutant_P4_max_ply_fails (bA bB : Nat) :
    decodePly (mutantMergeByte bA bB) ≤ min (decodePly bA) (decodePly bB) := by
  unfold mutantMergeByte decodePly
  omega
