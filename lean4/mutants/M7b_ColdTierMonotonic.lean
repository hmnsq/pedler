-- M7b_ColdTierMonotonic.lean (Breaking Mutant for P7b - MUST BE REJECTED BY LEAN 4)
-- Mutant deletes decayed edge from active tier WITHOUT appending it to cold tier, breaking F-monotonicity.
import Pedler.P7_CanonicalNI2A2
open Pedler.P7

def mutantDropEdge (s : PagedEdgeStore) (eid : Nat) : PagedEdgeStore :=
  { active := s.active.filter (fun p => !(p.1 == eid)), cold := s.cold }

theorem mutant_P7b_delete_breaks_F_fails (s : PagedEdgeStore) (eid x : Nat)
    (hx : x ∈ totalEdgeIds s) :
    x ∈ totalEdgeIds (mutantDropEdge s eid) := by
  unfold totalEdgeIds at hx
  unfold totalEdgeIds mutantDropEdge
  simp only [List.mem_append, List.mem_map] at hx ⊢
  exact hx
