-- M8b_NonMonotoneCalib.lean (Breaking Mutant for P8b - MUST BE REJECTED BY LEAN 4)
-- Mutant drops positivity of calibration scale k (allowing negative flip k = -1), breaking order preservation.
import Pedler.P8_ConversationalGating
open Pedler.P8

theorem mutant_P8b_negative_calib_fails (a b k : Int) (hab : a < b) :
    scaleCalib a k 1 < scaleCalib b k 1 := by
  unfold scaleCalib
  exact Int.mul_lt_mul_of_pos_right hab (by omega)
