-- M1_Containment.lean (Breaking Mutant for P1 - MUST BE REJECTED BY LEAN 4)
-- Mutant breaks non-associative reduction-tree order preservation by claiming re-association preserves output.
import Pedler.P1_Containment
open Pedler.P1

theorem mutant_P1_reassociate_fails :
    ∀ (op : Int → Int → Int) (a b c : Int),
      evalTree op (.node (.node (.leaf a) (.leaf b)) (.leaf c)) =
      evalTree op (.node (.leaf a) (.node (.leaf b) (.leaf c))) := by
  intro op a b c
  rfl
