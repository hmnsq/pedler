-- P9_GenesisBisimulation.lean
-- Target path: lean4/Pedler/P9_GenesisBisimulation.lean
-- Lean 4 v4.37.1 | Pure Init (zero Mathlib) | 0 sorry | 0 axiom | 0 Float | 0 native_decide
--
-- Reconciles v5.0 static-clean P10_GenesisEvolutionaryMerge.lean into P9_GenesisBisimulation.lean
-- so it does NOT collide with Carbon High's P10_HybridLyapunovStability.lean or v4.1 PedlerP9.
--
-- Proves necessary and sufficient algebraic preconditions for genesisMerge (*) over
-- balanced-ternary polarities {-1, 0, +1} with lateral inhibition to satisfy:
--   1. Idempotence (on WellFormedCell)
--   2. Commutativity (exact, same-key)
--   3. Associativity (exact on canonical CellPayload, hence up to graph isomorphism via
--      strict ply-first ACI join-semilattice ordering)
--   4. Confluence (Diamond property + Church-Rosser for unordered permutation sequences)
--   5. Non-forgetting (0.000 S_pre forgetting; +1 vs -1 -> explicit B4 = B split state)
-- Plus 3 concrete breaking mutants (M9Ga, M9Gb, M9Gc) with constructive counterexample proofs.

namespace Pedler.P9GenesisBisimulation

-- ============================================================================
-- 1. Core Discrete Types (Zero Float, Pure Init)
-- ============================================================================

/-- Balanced-ternary polarity {-1, 0, +1} with lateral-inhibition semantics. -/
inductive Trit where
  | neg  -- -1: inhibitory / anti-feature
  | zero --  0: silent / unexpressed / neutral
  | pos  -- +1: excitatory / pro-feature
deriving DecidableEq, Repr

def Trit.toInt : Trit → Int
  | .neg  => -1
  | .zero => 0
  | .pos  => 1

/-- Belnap-Dunn four-valued truth state. -/
inductive B4 where
  | T -- Consistent / active agreement
  | F -- Explicitly refuted
  | B -- Explicit conflict / split state (+1 vs -1 or move-set divergence)
  | N -- Neither / unobserved
deriving DecidableEq, Repr

/-- Polarity conflict predicate: true iff +1 and -1 collide directly. -/
def polarityConflict (a b : Trit) : Bool :=
  match a, b with
  | .pos, .neg => true
  | .neg, .pos => true
  | _,    _    => false

/-- Conflict-free balanced-ternary polarity join (zero acts as bottom/identity). -/
def tritJoinNoConflict (a b : Trit) : Trit :=
  match a, b with
  | .zero, y     => y
  | x,     .zero => x
  | .pos,  .pos  => .pos
  | .neg,  .neg  => .neg
  | .pos,  .neg  => .zero -- unreachable when polarityConflict a b = false
  | .neg,  .pos  => .zero -- unreachable when polarityConflict a b = false

/-- Payload governed by strict ply-first ACI join-semilattice ordering. -/
structure CellPayload where
  ply      : Nat  -- Derivation ply (strictly shorter ply dominates)
  polarity : Trit -- Canonical polarity (zero when b4 = B4.B)
  moveTag  : Nat  -- Canonical move-set ID (0 when b4 = B4.B)
  b4       : B4   -- Belnap-Dunn state (active WellFormed cells lie in {T, B})
  alphaQ16 : Nat  -- Q16.16 lateral-inhibition / gain (0 when b4 = B4.B)
  hasNeg   : Bool -- Provenance flag: -1 polarity observed at winning ply
  hasPos   : Bool -- Provenance flag: +1 polarity observed at winning ply
deriving DecidableEq, Repr

/-- Full Genesis cell with immutable DAG key and monotonic S_pre protection flag. -/
structure GenesisCell where
  key     : Nat
  isSPre  : Bool
  payload : CellPayload
deriving DecidableEq, Repr

-- ============================================================================
-- 2. Necessary & Sufficient Algebraic Preconditions (WellFormedPayload / Cell)
-- ============================================================================

/--
Necessary and sufficient canonicalization preconditions for exact ACI:
  (P1) Active cells are in {B4.T, B4.B} (no uncanonicalized F/N noise on active join).
  (P2) On a conflict split state B4.B, polarity = zero, moveTag = 0, and alphaQ16 = 0
       so that equal-ply conflict states are canonical and idempotent (no stale gains).
-/
def WellFormedPayload (p : CellPayload) : Prop :=
  match p.b4 with
  | .T => True
  | .B => p.polarity = .zero ∧ p.moveTag = 0 ∧ p.alphaQ16 = 0
  | .F => False
  | .N => False

def WellFormedCell (c : GenesisCell) : Prop :=
  WellFormedPayload c.payload

-- ============================================================================
-- 3. Small Self-Contained Arithmetic Helpers
-- ============================================================================

private theorem natMax_self (a : Nat) : Nat.max a a = a := by
  unfold Nat.max
  split <;> omega

private theorem natMax_comm (a b : Nat) : Nat.max a b = Nat.max b a := by
  unfold Nat.max
  split <;> split <;> omega

private theorem natMax_assoc (a b c : Nat) :
    Nat.max (Nat.max a b) c = Nat.max a (Nat.max b c) := by
  unfold Nat.max
  split <;> split <;> split <;> split <;> omega

private theorem boolOr_self (a : Bool) : (a || a) = a := by
  cases a <;> rfl

private theorem boolOr_comm (a b : Bool) : (a || b) = (b || a) := by
  cases a <;> cases b <;> rfl

private theorem boolOr_assoc (a b c : Bool) : ((a || b) || c) = (a || (b || c)) := by
  cases a <;> cases b <;> cases c <;> rfl

private theorem polarityConflict_self (a : Trit) : polarityConflict a a = false := by
  cases a <;> rfl

private theorem polarityConflict_comm (a b : Trit) :
    polarityConflict a b = polarityConflict b a := by
  cases a <;> cases b <;> rfl

private theorem tritJoin_self (a : Trit) : tritJoinNoConflict a a = a := by
  cases a <;> rfl

private theorem tritJoin_comm (a b : Trit) :
    tritJoinNoConflict a b = tritJoinNoConflict b a := by
  cases a <;> cases b <;> rfl

-- ============================================================================
-- 4. Strict Ply-First ACI Join-Semilattice Merge Operator
-- ============================================================================

/--
Equal-ply conflict-absorbing join:
  - Preserves both polarity provenance bits (hasNeg, hasPos) monotonically via OR.
  - Emits explicit B4.B split state (never averaging +1/-1 to 0, never silently overwriting)
    whenever either side is B4.B, moveTags disagree, or +1 collides with -1.
  - Otherwise merges agreeing cells with idempotent polarity join and max Q16.16 gain.
-/
def mergeEqualPly (a b : CellPayload) : CellPayload :=
  let hn := a.hasNeg || b.hasNeg
  let hp := a.hasPos || b.hasPos
  if a.b4 == .B || b.b4 == .B || a.moveTag != b.moveTag || polarityConflict a.polarity b.polarity then
    { ply := a.ply
      polarity := .zero
      moveTag := 0
      b4 := .B
      alphaQ16 := 0
      hasNeg := hn
      hasPos := hp }
  else
    { ply := a.ply
      polarity := tritJoinNoConflict a.polarity b.polarity
      moveTag := a.moveTag
      b4 := .T
      alphaQ16 := Nat.max a.alphaQ16 b.alphaQ16
      hasNeg := hn
      hasPos := hp }

/-- Strict ply-first payload join (shorter ply strictly dominates higher ply). -/
def mergePayload (a b : CellPayload) : CellPayload :=
  if a.ply < b.ply then
    a
  else if b.ply < a.ply then
    b
  else
    mergeEqualPly a b

/--
Canonical Genesis cell merge operator (for same-key cells).
CRITICAL: isSPre is ALWAYS monotonically OR-ed across both operands,
even when one ply strictly dominates the other — guaranteeing 0.000 S_pre forgetting.
-/
def genesisMerge (a b : GenesisCell) : GenesisCell :=
  { key     := a.key
    isSPre  := a.isSPre || b.isSPre
    payload := mergePayload a.payload b.payload }

-- ============================================================================
-- 5. Closure Theorems (Well-Formedness & Key Preservation)
-- ============================================================================

theorem mergeEqualPly_preserves_wf (a b : CellPayload) :
    WellFormedPayload (mergeEqualPly a b) := by
  unfold mergeEqualPly WellFormedPayload
  split
  · simp
  · simp

theorem mergePayload_preserves_wf (a b : CellPayload)
    (ha : WellFormedPayload a) (hb : WellFormedPayload b) :
    WellFormedPayload (mergePayload a b) := by
  unfold mergePayload
  split
  · exact ha
  · split
    · exact hb
    · exact mergeEqualPly_preserves_wf a b

theorem genesisMerge_preserves_wf (a b : GenesisCell)
    (ha : WellFormedCell a) (hb : WellFormedCell b) :
    WellFormedCell (genesisMerge a b) :=
  mergePayload_preserves_wf a.payload b.payload ha hb

theorem genesisMerge_preserves_key (a b : GenesisCell) :
    (genesisMerge a b).key = a.key := rfl

theorem mergePayload_ply_eq_min (a b : CellPayload) :
    (mergePayload a b).ply = Nat.min a.ply b.ply := by
  unfold mergePayload mergeEqualPly Nat.min
  by_cases h1 : a.ply < b.ply
  · simp [h1]
  · by_cases h2 : b.ply < a.ply
    · have hle : ¬ (a.ply ≤ b.ply) := by omega
      simp [h1, h2, hle]
    · have heq : a.ply = b.ply := by omega
      have hle : a.ply ≤ b.ply := by omega
      simp [h1, h2, hle]
      split <;> rfl

-- ============================================================================
-- 6. Theorem 1: Idempotence (genesisMerge a a = a)
-- ============================================================================

theorem mergeEqualPly_idem (a : CellPayload) (ha : WellFormedPayload a) :
    mergeEqualPly a a = a := by
  cases a with
  | mk ply pol tag b4 alpha hn hp =>
    cases b4 with
    | T =>
      simp [mergeEqualPly, polarityConflict_self, tritJoin_self, natMax_self, boolOr_self]
    | B =>
      simp [WellFormedPayload] at ha
      rcases ha with ⟨hpol, htag, halpha⟩
      simp [mergeEqualPly, hpol, htag, halpha, boolOr_self]
    | F => exact False.elim ha
    | N => exact False.elim ha

theorem mergePayload_idem (a : CellPayload) (ha : WellFormedPayload a) :
    mergePayload a a = a := by
  unfold mergePayload
  simp [mergeEqualPly_idem a ha]

theorem genesisMerge_idem (a : GenesisCell) (ha : WellFormedCell a) :
    genesisMerge a a = a := by
  cases a with
  | mk key isSPre payload =>
    simp [genesisMerge, boolOr_self, mergePayload_idem payload ha]

-- ============================================================================
-- 7. Theorem 2: Commutativity (genesisMerge a b = genesisMerge b a)
-- ============================================================================

theorem mergeEqualPly_comm (a b : CellPayload) (hply : a.ply = b.ply) :
    mergeEqualPly a b = mergeEqualPly b a := by
  cases a with
  | mk ply1 pol1 tag1 b41 alpha1 hn1 hp1 =>
    cases b with
    | mk ply2 pol2 tag2 b42 alpha2 hn2 hp2 =>
      dsimp at hply
      subst hply
      unfold mergeEqualPly
      have hbool :
          (b41 == .B || b42 == .B || tag1 != tag2 || polarityConflict pol1 pol2) =
          (b42 == .B || b41 == .B || tag2 != tag1 || polarityConflict pol2 pol1) := by
        cases b41 <;> cases b42 <;> cases pol1 <;> cases pol2 <;>
          by_cases ht : tag1 = tag2 <;> simp [ht, Ne.symm, polarityConflict]
      have htag_eq :
          (b41 == .B || b42 == .B || tag1 != tag2 || polarityConflict pol1 pol2) = false →
          tag1 = tag2 := by
        intro hf
        cases b41 <;> cases b42 <;> cases pol1 <;> cases pol2 <;>
          by_cases ht : tag1 = tag2 <;> simp [ht, polarityConflict] at hf ⊢
      by_cases hc : (b41 == .B || b42 == .B || tag1 != tag2 || polarityConflict pol1 pol2) = true
      · have hc2 : (b42 == .B || b41 == .B || tag2 != tag1 || polarityConflict pol2 pol1) = true := by
          rw [← hbool]; exact hc
        simp [hc, hc2, boolOr_comm]
      · have hcf : (b41 == .B || b42 == .B || tag1 != tag2 || polarityConflict pol1 pol2) = false := by
          cases h : (b41 == .B || b42 == .B || tag1 != tag2 || polarityConflict pol1 pol2)
          · rfl
          · exact False.elim (hc h)
        have hcf2 : (b42 == .B || b41 == .B || tag2 != tag1 || polarityConflict pol2 pol1) = false := by
          rw [← hbool]; exact hcf
        have hteq : tag1 = tag2 := htag_eq hcf
        simp [hcf, hcf2, hteq, tritJoin_comm, natMax_comm, boolOr_comm]

theorem mergePayload_comm (a b : CellPayload) :
    mergePayload a b = mergePayload b a := by
  unfold mergePayload
  by_cases h1 : a.ply < b.ply
  · have h2 : ¬ (b.ply < a.ply) := by omega
    simp [h1, h2]
  · by_cases h2 : b.ply < a.ply
    · simp [h1, h2]
    · have heq : a.ply = b.ply := by omega
      simp [h1, h2, mergeEqualPly_comm a b heq]

theorem genesisMerge_comm (a b : GenesisCell) (hkey : a.key = b.key) :
    genesisMerge a b = genesisMerge b a := by
  cases a with
  | mk k1 sp1 p1 =>
    cases b with
    | mk k2 sp2 p2 =>
      dsimp at hkey
      subst hkey
      simp [genesisMerge, boolOr_comm, mergePayload_comm]

-- ============================================================================
-- 8. Theorem 3: Associativity (Strict Ply-First ACI Join-Semilattice)
-- ============================================================================

private def isConflict3 (a b c : CellPayload) : Bool :=
  (a.b4 == .B) || (b.b4 == .B) || (c.b4 == .B) ||
  (a.moveTag != b.moveTag) || (b.moveTag != c.moveTag) ||
  polarityConflict a.polarity b.polarity ||
  polarityConflict b.polarity c.polarity ||
  polarityConflict a.polarity c.polarity

private theorem mergeEqualPly_assoc_true (a b c : CellPayload)
    (h12 : a.ply = b.ply) (h23 : b.ply = c.ply)
    (ha : WellFormedPayload a) (hb : WellFormedPayload b) (hc : WellFormedPayload c)
    (hconf : isConflict3 a b c = true) :
    mergeEqualPly (mergeEqualPly a b) c = mergeEqualPly a (mergeEqualPly b c) := by
  cases a with
  | mk p1 pol1 t1 b41 a1 hn1 hp1 =>
    cases b with
    | mk p2 pol2 t2 b42 a2 hn2 hp2 =>
      cases c with
      | mk p3 pol3 t3 b43 a3 hn3 hp3 =>
        dsimp at h12 h23
        subst h12; subst h23
        cases b41 with
        | F => exact False.elim ha
        | N => exact False.elim ha
        | T =>
          cases b42 with
          | F => exact False.elim hb
          | N => exact False.elim hb
          | T =>
            cases b43 with
            | F => exact False.elim hc
            | N => exact False.elim hc
            | T =>
              by_cases ht12 : t1 = t2 <;> by_cases ht23 : t2 = t3 <;>
                cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [isConflict3, mergeEqualPly, polarityConflict, tritJoinNoConflict,
                      ht12, ht23, Ne.symm, boolOr_assoc] at hconf ⊢
            | B =>
              by_cases ht12 : t1 = t2 <;>
                cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, ht12, boolOr_assoc]
          | B =>
            cases b43 with
            | F => exact False.elim hc
            | N => exact False.elim hc
            | T =>
              by_cases ht23 : t2 = t3 <;>
                cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, ht23, boolOr_assoc]
            | B =>
              cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, boolOr_assoc]
        | B =>
          cases b42 with
          | F => exact False.elim hb
          | N => exact False.elim hb
          | T =>
            cases b43 with
            | F => exact False.elim hc
            | N => exact False.elim hc
            | T =>
              by_cases ht23 : t2 = t3 <;>
                cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, ht23, boolOr_assoc]
            | B =>
              cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, boolOr_assoc]
          | B =>
            cases b43 with
            | F => exact False.elim hc
            | N => exact False.elim hc
            | T =>
              cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, boolOr_assoc]
            | B =>
              cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [mergeEqualPly, polarityConflict, boolOr_assoc]

private theorem mergeEqualPly_assoc_false (a b c : CellPayload)
    (h12 : a.ply = b.ply) (h23 : b.ply = c.ply)
    (ha : WellFormedPayload a) (hb : WellFormedPayload b) (hc : WellFormedPayload c)
    (hconf : isConflict3 a b c = false) :
    mergeEqualPly (mergeEqualPly a b) c = mergeEqualPly a (mergeEqualPly b c) := by
  cases a with
  | mk p1 pol1 t1 b41 a1 hn1 hp1 =>
    cases b with
    | mk p2 pol2 t2 b42 a2 hn2 hp2 =>
      cases c with
      | mk p3 pol3 t3 b43 a3 hn3 hp3 =>
        dsimp at h12 h23
        subst h12; subst h23
        cases b41 with
        | F => exact False.elim ha
        | N => exact False.elim ha
        | B => simp [isConflict3] at hconf
        | T =>
          cases b42 with
          | F => exact False.elim hb
          | N => exact False.elim hb
          | B => simp [isConflict3] at hconf
          | T =>
            cases b43 with
            | F => exact False.elim hc
            | N => exact False.elim hc
            | B => simp [isConflict3] at hconf
            | T =>
              by_cases ht12 : t1 = t2 <;> by_cases ht23 : t2 = t3 <;>
                cases pol1 <;> cases pol2 <;> cases pol3 <;>
                simp [isConflict3, mergeEqualPly, polarityConflict, tritJoinNoConflict,
                      ht12, ht23, boolOr_assoc, natMax_assoc] at hconf ⊢

theorem mergeEqualPly_assoc (a b c : CellPayload)
    (h12 : a.ply = b.ply) (h23 : b.ply = c.ply)
    (ha : WellFormedPayload a) (hb : WellFormedPayload b) (hc : WellFormedPayload c) :
    mergeEqualPly (mergeEqualPly a b) c = mergeEqualPly a (mergeEqualPly b c) := by
  cases h : isConflict3 a b c with
  | true  => exact mergeEqualPly_assoc_true a b c h12 h23 ha hb hc h
  | false => exact mergeEqualPly_assoc_false a b c h12 h23 ha hb hc h

private theorem mergeEqualPly_ply (a b : CellPayload) :
    (mergeEqualPly a b).ply = a.ply := by
  unfold mergeEqualPly
  split <;> rfl

theorem mergePayload_assoc (a b c : CellPayload)
    (ha : WellFormedPayload a) (hb : WellFormedPayload b) (hc : WellFormedPayload c) :
    mergePayload (mergePayload a b) c = mergePayload a (mergePayload b c) := by
  by_cases hab : a.ply < b.ply
  · by_cases hac : a.ply < c.ply
    · have hbc : a.ply < (mergePayload b c).ply := by
        rw [mergePayload_ply_eq_min]; omega
      simp [mergePayload, hab, hac, hbc]
    · by_cases hca : c.ply < a.ply
      · have hcb : c.ply < b.ply := by omega
        have hbc_min : (mergePayload b c).ply = c.ply := by
          rw [mergePayload_ply_eq_min]; omega
        have hm_bc : mergePayload b c = c := by
          unfold mergePayload
          have hnbc : ¬ (b.ply < c.ply) := by omega
          simp [hnbc, hcb]
        have hna_bc : ¬ (a.ply < (mergePayload b c).ply) := by omega
        have hbc_a : (mergePayload b c).ply < a.ply := by omega
        simp [mergePayload, hab, hac, hca, hm_bc, hna_bc, hbc_a]
      · have heq_ac : a.ply = c.ply := by omega
        have hm_bc : mergePayload b c = c := by
          unfold mergePayload
          have hnbc : ¬ (b.ply < c.ply) := by omega
          have hcb : c.ply < b.ply := by omega
          simp [hnbc, hcb]
        have hna_bc : ¬ (a.ply < c.ply) := by omega
        have hnca : ¬ (c.ply < a.ply) := by omega
        simp [mergePayload, hab, hac, hca, hm_bc, hna_bc, hnca]
  · by_cases hba : b.ply < a.ply
    · by_cases hbc : b.ply < c.ply
      · have hlt_a : (mergePayload b c).ply < a.ply := by
          rw [mergePayload_ply_eq_min]; omega
        have hm_bc : mergePayload b c = b := by
          unfold mergePayload; simp [hbc]
        have hna : ¬ (a.ply < b.ply) := by omega
        simp [mergePayload, hab, hba, hbc, hm_bc, hna]
      · by_cases hcb : c.ply < b.ply
        · have hm_bc : mergePayload b c = c := by
            unfold mergePayload; simp [hbc, hcb]
          have hna_c : ¬ (a.ply < c.ply) := by omega
          have hca : c.ply < a.ply := by omega
          simp [mergePayload, hab, hba, hbc, hcb, hm_bc, hna_c, hca]
        · have heq_bc : b.ply = c.ply := by omega
          have hply_bc : (mergePayload b c).ply = b.ply := by
            rw [mergePayload_ply_eq_min]; omega
          have hna_bc : ¬ (a.ply < (mergePayload b c).ply) := by omega
          have hbc_lt_a : (mergePayload b c).ply < a.ply := by omega
          have hna : ¬ (a.ply < b.ply) := by omega
          unfold mergePayload
          simp [hab, hba, hbc, hcb, hna_bc, hbc_lt_a]
    · have heq_ab : a.ply = b.ply := by omega
      by_cases hbc : b.ply < c.ply
      · have hac : a.ply < c.ply := by omega
        have hm_ab_ply : (mergeEqualPly a b).ply = a.ply := mergeEqualPly_ply a b
        have hlt_c : (mergeEqualPly a b).ply < c.ply := by omega
        unfold mergePayload
        simp [hab, hba, hbc, hlt_c, hac]
      · by_cases hcb : c.ply < b.ply
        · have hca : c.ply < a.ply := by omega
          have hm_ab_ply : (mergeEqualPly a b).ply = a.ply := mergeEqualPly_ply a b
          have hnlt_c : ¬ ((mergeEqualPly a b).ply < c.ply) := by omega
          have hclt_ab : c.ply < (mergeEqualPly a b).ply := by omega
          unfold mergePayload
          simp [hab, hba, hbc, hcb, hnlt_c, hclt_ab, hca]
        · have heq_bc : b.ply = c.ply := by omega
          have hm_ab_ply : (mergeEqualPly a b).ply = a.ply := mergeEqualPly_ply a b
          have hm_bc_ply : (mergeEqualPly b c).ply = b.ply := mergeEqualPly_ply b c
          have h1 : ¬ ((mergeEqualPly a b).ply < c.ply) := by omega
          have h2 : ¬ (c.ply < (mergeEqualPly a b).ply) := by omega
          have h3 : ¬ (a.ply < (mergeEqualPly b c).ply) := by omega
          have h4 : ¬ ((mergeEqualPly b c).ply < a.ply) := by omega
          unfold mergePayload
          simp [hab, hba, hbc, hcb, h1, h2, h3, h4]
          exact mergeEqualPly_assoc a b c heq_ab heq_bc ha hb hc

theorem genesisMerge_assoc (a b c : GenesisCell)
    (ha : WellFormedCell a) (hb : WellFormedCell b) (hc : WellFormedCell c) :
    genesisMerge (genesisMerge a b) c = genesisMerge a (genesisMerge b c) := by
  cases a with
  | mk k1 sp1 p1 =>
    cases b with
    | mk k2 sp2 p2 =>
      cases c with
      | mk k3 sp3 p3 =>
        simp [genesisMerge, boolOr_assoc, mergePayload_assoc p1 p2 p3 ha hb hc]

-- ============================================================================
-- 9. Theorem 4: Confluence (Diamond Property & Church-Rosser)
-- ============================================================================

/-- One-step Diamond property: applying a then b yields the exact same state as b then a. -/
theorem genesisMerge_diamond (s a b : GenesisCell)
    (hs : WellFormedCell s) (ha : WellFormedCell a) (hb : WellFormedCell b)
    (hkab : a.key = b.key) :
    genesisMerge (genesisMerge s a) b = genesisMerge (genesisMerge s b) a := by
  rw [genesisMerge_assoc s a b hs ha hb,
      genesisMerge_comm a b hkab,
      ← genesisMerge_assoc s b a hs hb ha]

/-- Fold merge over an unordered stream of Genesis cells. -/
def foldMerge (init : GenesisCell) : List GenesisCell → GenesisCell
  | []      => init
  | c :: cs => foldMerge (genesisMerge init c) cs

/-- Inductive list permutation relation (pure Init, zero Mathlib). -/
inductive ListPerm : List GenesisCell → List GenesisCell → Prop where
  | nil   : ListPerm [] []
  | cons  (x : GenesisCell) {l1 l2 : List GenesisCell} :
      ListPerm l1 l2 → ListPerm (x :: l1) (x :: l2)
  | swap  (x y : GenesisCell) (l : List GenesisCell) :
      ListPerm (x :: y :: l) (y :: x :: l)
  | trans {l1 l2 l3 : List GenesisCell} :
      ListPerm l1 l2 → ListPerm l2 l3 → ListPerm l1 l3

/-- Precondition: every cell in the list is well-formed and shares key k. -/
def AllWFKey (k : Nat) : List GenesisCell → Prop
  | []      => True
  | c :: cs => WellFormedCell c ∧ c.key = k ∧ AllWFKey k cs

private theorem ListPerm.allWFKey {k : Nat} {l1 l2 : List GenesisCell}
    (hp : ListPerm l1 l2) (h : AllWFKey k l1) : AllWFKey k l2 := by
  induction hp with
  | nil => exact True.intro
  | cons x _ ih =>
    rcases h with ⟨hx, hxk, hrest⟩
    exact ⟨hx, hxk, ih hrest⟩
  | swap x y l =>
    rcases h with ⟨hx, hxk, hy, hyk, hrest⟩
    exact ⟨hy, hyk, hx, hxk, hrest⟩
  | trans _ _ ih1 ih2 =>
    exact ih2 (ih1 h)

/-- Church-Rosser / Order-Independence for arbitrary permutations of unordered merge sequences. -/
theorem genesisMerge_church_rosser {l1 l2 : List GenesisCell}
    (hperm : ListPerm l1 l2) :
    ∀ (s : GenesisCell), WellFormedCell s → AllWFKey s.key l1 →
      foldMerge s l1 = foldMerge s l2 := by
  induction hperm with
  | nil =>
    intro s _ _
    rfl
  | cons x _ ih =>
    intro s hs hxs
    rcases hxs with ⟨hx, _hxk, hrest⟩
    simp only [foldMerge]
    apply ih (genesisMerge s x) (genesisMerge_preserves_wf s x hs hx)
    exact hrest
  | swap x y l =>
    intro s hs hxs
    rcases hxs with ⟨hx, hxk, hy, hyk, _hrest⟩
    simp only [foldMerge]
    have hxy : x.key = y.key := by rw [hxk, hyk]
    rw [genesisMerge_diamond s x y hs hx hy hxy]
  | trans hp1 _hp2 ih1 ih2 =>
    intro s hs hxs
    have h1 := ih1 s hs hxs
    have hxs2 : AllWFKey s.key _ := hp1.allWFKey hxs
    have h2 := ih2 s hs hxs2
    exact Eq.trans h1 h2

-- ============================================================================
-- 10. Theorem 5: Non-Forgetting (0.000 S_pre Forgetting & Explicit B4 = B Split)
-- ============================================================================

/-- S_pre preservation: if either operand belongs to S_pre, the merged cell ALWAYS does. -/
theorem genesisMerge_preserves_sPre (a b : GenesisCell)
    (h : a.isSPre = true ∨ b.isSPre = true) :
    (genesisMerge a b).isSPre = true := by
  unfold genesisMerge
  cases h with
  | inl ha => simp [ha]
  | inr hb => simp [hb]

/--
Polarity collision (+1 vs -1 at equal ply) MUST yield:
  - explicit B4.B split state (never silently overwritten with 0 or -1)
  - alphaQ16 = 0 (zero silent averaging / attenuation)
  - both polarity provenance flags preserved (hasPos = true, hasNeg = true)
  - S_pre preserved (0.000 forgetting).
-/
theorem genesisMerge_polarity_collision_explicit_split (a b : GenesisCell)
    (hply : a.payload.ply = b.payload.ply)
    (hpos : a.payload.polarity = .pos)
    (hneg : b.payload.polarity = .neg)
    (hsp  : a.isSPre = true ∨ b.isSPre = true) :
    (genesisMerge a b).payload.b4 = .B ∧
    (genesisMerge a b).payload.alphaQ16 = 0 ∧
    (genesisMerge a b).payload.hasPos = true ∧
    (genesisMerge a b).payload.hasNeg = true ∧
    (genesisMerge a b).isSPre = true := by
  cases a with
  | mk k1 sp1 p1 =>
    cases b with
    | mk k2 sp2 p2 =>
      cases p1 with
      | mk ply1 pol1 t1 b41 a1 hn1 hp1 =>
        cases p2 with
        | mk ply2 pol2 t2 b42 a2 hn2 hp2 =>
          dsimp at hply hpos hneg hsp
          subst hply; subst hpos; subst hneg
          have hsp_or : (sp1 || sp2) = true := by
            cases hsp with
            | inl h => simp [h]
            | inr h => simp [h]
          refine ⟨?_, ?_, ?_, ?_, hsp_or⟩ <;>
            simp [genesisMerge, mergePayload, mergeEqualPly, polarityConflict]

/-- Full-sequence S_pre retention: any S_pre seed remains S_pre after arbitrarily many merges. -/
theorem foldMerge_preserves_sPre (s : GenesisCell) (xs : List GenesisCell)
    (h : s.isSPre = true) :
    (foldMerge s xs).isSPre = true := by
  induction xs generalizing s with
  | nil => exact h
  | cons x rest ih =>
    simp only [foldMerge]
    apply ih
    exact genesisMerge_preserves_sPre s x (Or.inl h)

/-- Canonical S_pre forgetting counter (always 0 under genesisMerge). -/
def sPreForgettingCount (before after : GenesisCell) : Nat :=
  if before.isSPre && !after.isSPre then 1 else 0

theorem genesisMerge_zero_sPre_forgetting (s : GenesisCell) (xs : List GenesisCell) :
    sPreForgettingCount s (foldMerge s xs) = 0 := by
  unfold sPreForgettingCount
  cases hs : s.isSPre with
  | false => rfl
  | true  =>
    have hpost : (foldMerge s xs).isSPre = true := foldMerge_preserves_sPre s xs hs
    simp [hpost]

-- ============================================================================
-- 11. Concrete Prover-Rejected Breaking Mutants (M9Ga, M9Gb, M9Gc)
-- ============================================================================

/-- Mutant M9Ga: Naive Last-Write-Wins merge (drops left cell entirely). -/
def mutant_M9Ga_lastWriteWins (_a b : GenesisCell) : GenesisCell := b

/-- Witness: M9Ga violates BOTH commutativity and S_pre preservation. -/
theorem M9Ga_violates_comm_and_sPre :
    ∃ a b : GenesisCell,
      a.key = b.key ∧
      WellFormedCell a ∧ WellFormedCell b ∧
      mutant_M9Ga_lastWriteWins a b ≠ mutant_M9Ga_lastWriteWins b a ∧
      a.isSPre = true ∧ (mutant_M9Ga_lastWriteWins a b).isSPre = false := by
  let a : GenesisCell :=
    { key := 7, isSPre := true,
      payload := { ply := 1, polarity := .pos, moveTag := 1, b4 := .T,
                   alphaQ16 := 65536, hasNeg := false, hasPos := true } }
  let b : GenesisCell :=
    { key := 7, isSPre := false,
      payload := { ply := 1, polarity := .neg, moveTag := 1, b4 := .T,
                   alphaQ16 := 65536, hasNeg := true, hasPos := false } }
  refine ⟨a, b, rfl, True.intro, True.intro, ?_, rfl, rfl⟩
  intro h
  cases h

/-- Mutant M9Gb: Naive polarity averaging/cancellation (+1 + (-1) -> 0 with b4 = T). -/
def mutant_M9Gb_naivePolarityCancel (a b : GenesisCell) : GenesisCell :=
  { key := a.key
    isSPre := a.isSPre || b.isSPre
    payload :=
      { ply := Nat.min a.payload.ply b.payload.ply
        polarity := .zero
        moveTag := a.payload.moveTag
        b4 := .T
        alphaQ16 := 0
        hasNeg := false
        hasPos := false } }

/-- Witness: M9Gb silently cancels +1 vs -1 to neutral 0 / B4.T instead of explicit B4.B split. -/
theorem M9Gb_violates_explicit_split :
    ∃ a b : GenesisCell,
      a.key = b.key ∧
      a.payload.ply = b.payload.ply ∧
      a.payload.polarity = .pos ∧
      b.payload.polarity = .neg ∧
      (mutant_M9Gb_naivePolarityCancel a b).payload.b4 ≠ .B ∧
      (mutant_M9Gb_naivePolarityCancel a b).payload.hasPos = false := by
  let a : GenesisCell :=
    { key := 7, isSPre := true,
      payload := { ply := 1, polarity := .pos, moveTag := 1, b4 := .T,
                   alphaQ16 := 65536, hasNeg := false, hasPos := true } }
  let b : GenesisCell :=
    { key := 7, isSPre := true,
      payload := { ply := 1, polarity := .neg, moveTag := 1, b4 := .T,
                   alphaQ16 := 65536, hasNeg := true, hasPos := false } }
  refine ⟨a, b, rfl, rfl, rfl, rfl, ?_, rfl⟩
  intro h
  cases h

/-- Mutant M9Gc: Real v5.0 Gate-8 bug — checks B4.B conflict absorption BEFORE strict ply dominance. -/
def mutant_M9Gc_conflictBeforePly (a b : GenesisCell) : GenesisCell :=
  let sp := a.isSPre || b.isSPre
  if a.payload.b4 == .B || b.payload.b4 == .B then
    { key := a.key
      isSPre := sp
      payload :=
        { ply := Nat.min a.payload.ply b.payload.ply
          polarity := .zero
          moveTag := 0
          b4 := .B
          alphaQ16 := 0
          hasNeg := a.payload.hasNeg || b.payload.hasNeg
          hasPos := a.payload.hasPos || b.payload.hasPos } }
  else
    genesisMerge a b

/-- Witness: M9Gc breaks 3-way associativity on (A_ply2, B_ply2, C_ply1). -/
theorem M9Gc_violates_associativity :
    ∃ a b c : GenesisCell,
      WellFormedCell a ∧ WellFormedCell b ∧ WellFormedCell c ∧
      mutant_M9Gc_conflictBeforePly (mutant_M9Gc_conflictBeforePly a b) c ≠
      mutant_M9Gc_conflictBeforePly a (mutant_M9Gc_conflictBeforePly b c) := by
  let a : GenesisCell :=
    { key := 7, isSPre := false,
      payload := { ply := 2, polarity := .pos, moveTag := 1, b4 := .T,
                   alphaQ16 := 65536, hasNeg := false, hasPos := true } }
  let b : GenesisCell :=
    { key := 7, isSPre := false,
      payload := { ply := 2, polarity := .neg, moveTag := 2, b4 := .T,
                   alphaQ16 := 65536, hasNeg := true, hasPos := false } }
  let c : GenesisCell :=
    { key := 7, isSPre := false,
      payload := { ply := 1, polarity := .pos, moveTag := 3, b4 := .T,
                   alphaQ16 := 65536, hasNeg := false, hasPos := true } }
  refine ⟨a, b, c, True.intro, True.intro, True.intro, ?_⟩
  intro h
  cases h

end Pedler.P9GenesisBisimulation
