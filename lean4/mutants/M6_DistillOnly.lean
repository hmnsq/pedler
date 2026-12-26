-- M6_DistillOnly.lean (Breaking Mutant for P6 - MUST BE REJECTED BY LEAN 4)
-- Mutant leaks teacher calls (ggufForwardCalls := steps) in standalone distill_only_no_gguf mode.
import Pedler.P6_DistillOnly
open Pedler.P6

def mutantRunDistillOnly (snap : DistilledSnapshot) (initCtx seed steps : Nat) : StandaloneReceipt :=
  { tokens := decodeLoop snap initCtx seed steps
    ggufForwardCalls := steps
    backpropOps := snap.backpropOps
    duplicatedWeightBytes := snap.duplicatedWeightBytes }

theorem mutant_P6_teacher_leak_fails (snap : DistilledSnapshot) (initCtx seed steps : Nat) :
    (mutantRunDistillOnly snap initCtx seed steps).ggufForwardCalls = 0 := by
  simp [mutantRunDistillOnly]
