-- M8a_UnigramFallback.lean (Breaking Mutant for P8a - MUST BE REJECTED BY LEAN 4)
-- Mutant silently falls back to B4.T (unigram emission) even when support is below floor.
import Pedler.P8_ConversationalGating
open Pedler.P8

def mutantGateUnigramFallback (_ellMax _support _minEll _minSupport : Nat) : B4 := .T

theorem mutant_P8a_unigram_fallback_fails :
    mutantGateUnigramFallback 0 0 2 4 = .N := by
  decide
