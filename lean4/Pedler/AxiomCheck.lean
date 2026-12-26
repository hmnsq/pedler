-- AxiomCheck.lean
-- Audits every proved theorem in P1-P6 via `#print axioms`.
-- Only standard Lean 4 core axioms (propext, Classical.choice, Quot.sound) are permitted.
-- ZERO sorryAx, ZERO custom/unchecked axioms.
import Pedler.P1_Containment
import Pedler.P2_MonotonicL1
import Pedler.P3_CausalLogits
import Pedler.P4_GenesisMerge
import Pedler.P5_SrhtSimHash
import Pedler.P6_DistillOnly
import Pedler.P7_CanonicalNI2A2
import Pedler.P8_ConversationalGating

#print axioms Pedler.P1.gguf_embeds_in_pedler
#print axioms Pedler.P1.pedler_strict_containment
#print axioms Pedler.P1.reduction_order_sensitive
#print axioms Pedler.P2.s_pre_preserved
#print axioms Pedler.P2.s_pre_preserved_many
#print axioms Pedler.P2.applyBudgetDecay_bounded
#print axioms Pedler.P3.alpha_zero_identity
#print axioms Pedler.P3.causal_perturbation_bounded
#print axioms Pedler.P4.encode_decode_ply_move
#print axioms Pedler.P4.genesisMerge_ply_nonincreasing
#print axioms Pedler.P4.genesisMerge_size_ge_left
#print axioms Pedler.P4.canMergeGenesis_sound
#print axioms Pedler.P4.resolveNodeId_breaks_two_cycle
#print axioms Pedler.P5.signBit_scale_invariant
#print axioms Pedler.P5.srht2Bits_scale_invariant
#print axioms Pedler.P5.int_projection_cancellation_immune
#print axioms Pedler.P6.distill_only_zero_teacher_zero_backprop
#print axioms Pedler.P6.distill_only_teacher_independent
#print axioms Pedler.P6.distill_only_deterministic_replay
#print axioms Pedler.P7.ni2a2_hierarchy_deterministic_sound
#print axioms Pedler.P7.cold_tier_demote_preserves_F
#print axioms Pedler.P7.precipitation_zero_s_pre_forgetting
#print axioms Pedler.P8.b4n_abstention_sound
#print axioms Pedler.P8.calibrated_logits_order_preserving
#print axioms Pedler.P8.multi_area_routing_zero_forgetting
