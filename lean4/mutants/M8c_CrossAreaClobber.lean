-- M8c_CrossAreaClobber.lean (Breaking Mutant for P8c - MUST BE REJECTED BY LEAN 4)
-- Mutant clobbers A0_CHAT during an A1_C update, breaking cross-area zero forgetting.
import Pedler.P8_ConversationalGating
open Pedler.P8

def mutantExtendA1ClobbersA0 (s : MultiAreaStore) (newId : Nat) : MultiAreaStore :=
  { a0 := [], a1 := newId :: s.a1, a2 := s.a2 }

theorem mutant_P8c_clobber_fails (s : MultiAreaStore) (id1 x : Nat) (hx0 : x ∈ s.a0) :
    x ∈ (mutantExtendA1ClobbersA0 s id1).a0 := by
  simp only [mutantExtendA1ClobbersA0]
  exact hx0
