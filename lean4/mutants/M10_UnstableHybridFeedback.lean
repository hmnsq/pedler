-- M10_UnstableHybridFeedback.lean
-- Semantic Breaking Mutant for P10 (Closed-Loop Hybrid Lyapunov Stability):
-- Violates the Lyapunov alpha-cap (`alpha * cGain * B > kDamp * eMax`: here S=10, kDamp=2,
-- e=5 <= eMax=5, alpha=4, cGain=1, L=B=5 => nextDriftEnergy = (8*5 + 20)/10 = 6 > 5)
-- and falsely asserts that the safe manifold ball `e <= eMax` remains forward-invariant.
-- MUST BE REJECTED BY LEAN 4 (`exit = 1`).

import Pedler.P10_HybridLyapunovStability

open Pedler.P10

theorem mutant_supercritical_alpha_stays_bounded :
    stepDriftEnergy 10 2 5 4 1 5 ≤ 5 := by
  decide
