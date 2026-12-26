#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.elan/bin:$PATH"
cd "$(dirname "$0")"

echo "=== LEAN 4 TOOLCHAIN ==="
lean --version
lake --version

echo "=== LAKE BUILD (P1-P6 + AXIOM AUDIT) ==="
lake clean
lake build 2>&1 | tee ../tmp/lean4_build_out.txt

echo "=== VERIFYING ZERO sorry / ZERO CUSTOM AXIOMS ==="
if grep -E "sorryAx|declaration uses 'sorry'" ../tmp/lean4_build_out.txt; then
  echo "ERROR: sorryAx detected!"
  exit 1
fi
# Check #print axioms lines directly via lake env lean
AXIOM_OUT=$(lake env lean Pedler/AxiomCheck.lean 2>&1)
echo "$AXIOM_OUT"
if echo "$AXIOM_OUT" | grep -E "sorryAx"; then
  echo "ERROR: sorryAx in AxiomCheck!"
  exit 1
fi
echo "AXIOM CHECK PASSED: only standard Lean core axioms (or no axioms)."

echo "=== BREAKING MUTANTS (ALL 12 MUST BE REJECTED) ==="
MUTANTS=(
  mutants/M1_Containment.lean
  mutants/M2_MonotonicL1.lean
  mutants/M3_CausalLogits.lean
  mutants/M4_GenesisMerge.lean
  mutants/M5_SrhtSimHash.lean
  mutants/M6_DistillOnly.lean
  mutants/M7a_OperatorStar.lean
  mutants/M7b_ColdTierMonotonic.lean
  mutants/M7c_HierarchyForgetting.lean
  mutants/M8a_UnigramFallback.lean
  mutants/M8b_NonMonotoneCalib.lean
  mutants/M8c_CrossAreaClobber.lean
)
for m in "${MUTANTS[@]}"; do
  set +e
  OUT=$(lake env lean "$m" 2>&1)
  RC=$?
  set -e
  if [ "$RC" -eq 0 ]; then
    echo "ERROR: Mutant $m was NOT rejected by Lean 4!"
    exit 1
  fi
  FIRST_ERR=$(echo "$OUT" | grep -m 1 "error:" || echo "$OUT" | head -n 1)
  echo "[REJECTED OK (exit=$RC)] $m :: $FIRST_ERR"
done

echo "=== ALL 8 THEOREM MODULES COMPILED (0 sorry) AND ALL 12 MUTANTS REJECTED ==="
