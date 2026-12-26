-- P1_Containment.lean
-- Theorem 2.1: Strict GGUF-to-PEDLER Topological Containment (GGUF ⊂ PEDLER)
-- Parametric deterministic finite-precision reduction-tree semantics + topological DAG compilation.
-- Code anchors:
--   build_and_tests/build_r12_pedler_cut3.py: kahnTopologicalSort, PedlerCut1Substrate.compile
--   proofs_and_blueprints/GGUF_to_PEDLER_Topological_Containment_Proof_20261222.tex: Theorem 2.1

namespace Pedler.P1

/-- Parametric reduction tree preserving exact finite-precision reduction order
    (does NOT assume associativity of quantized/floating-point addition). -/
inductive RedTree (Val : Type) where
  | leaf (v : Val)
  | node (left right : RedTree Val)
  deriving Repr

/-- Exact deterministic evaluation over a non-associative quantized block combiner `op`. -/
def evalTree {Val : Type} (op : Val → Val → Val) : RedTree Val → Val
  | .leaf v => v
  | .node l r => op (evalTree op l) (evalTree op r)

/-- A fixed-topology finite quantized GGUF computational DAG in Kahn topological order. -/
structure GgufDag (Val : Type) where
  order : List Nat
  stepOp : Nat → (Nat → Val) → RedTree Val
  combine : Val → Val → Val

/-- Evaluate a fixed-topology GGUF DAG sequentially along its Kahn topological order. -/
def evalGguf {Val : Type} (g : GgufDag Val) (init : Nat → Val) : Nat → Val :=
  g.order.foldl (fun env nid =>
    let v := evalTree g.combine (g.stepOp nid env)
    fun k => if k == nid then v else env k) init

/-- Canonical adaptive-topology PEDLER substrate state P = (I, G, U, S, F, *). -/
structure PedlerCompiled (Val : Type) where
  staticOrder : List Nat
  dynamicNodes : List Nat
  stepOp : Nat → (Nat → Val) → RedTree Val
  combine : Val → Val → Val

/-- Compile a GGUF DAG into a PEDLER substrate with zero raw weight duplication
    and initially empty dynamic extension deltaS (dynamicNodes = []). -/
def compileGguf {Val : Type} (g : GgufDag Val) : PedlerCompiled Val :=
  { staticOrder := g.order
    dynamicNodes := []
    stepOp := g.stepOp
    combine := g.combine }

/-- Static evaluation of a compiled PEDLER substrate (alpha = 0 / G_compile track). -/
def evalPedlerStatic {Val : Type} (p : PedlerCompiled Val) (init : Nat → Val) : Nat → Val :=
  p.staticOrder.foldl (fun env nid =>
    let v := evalTree p.combine (p.stepOp nid env)
    fun k => if k == nid then v else env k) init

/-- Online adaptive spawn appends a fresh dynamic neuron id to deltaS. -/
def spawnDynamic {Val : Type} (p : PedlerCompiled Val) (newId : Nat) : PedlerCompiled Val :=
  { p with dynamicNodes := newId :: p.dynamicNodes }

def totalStateCount {Val : Type} (p : PedlerCompiled Val) : Nat :=
  p.staticOrder.length + p.dynamicNodes.length

/-- Theorem 2.1 (Part 1 - Containment):
    Every finite quantized GGUF DAG embeds into PEDLER with bit-exact functional equivalence
    under any non-associative finite-precision reduction combiner `combine`. -/
theorem gguf_embeds_in_pedler {Val : Type} (g : GgufDag Val) (init : Nat → Val) :
    evalPedlerStatic (compileGguf g) init = evalGguf g init := by
  rfl

/-- Theorem 2.1 (Part 2 - Strictness / GGUF ⊂ PEDLER):
    Online adaptive spawning strictly increases total state cardinality beyond any
    compiled fixed-topology GGUF DAG while preserving its static order verbatim. -/
theorem pedler_strict_containment {Val : Type} (g : GgufDag Val) (newId : Nat) :
    let p0 := compileGguf g
    let p1 := spawnDynamic p0 newId
    totalStateCount p1 > g.order.length ∧ p1.staticOrder = g.order := by
  simp [compileGguf, spawnDynamic, totalStateCount]

/-- Non-associativity witness: swapping reduction-tree order changes output for non-associative ops. -/
theorem reduction_order_sensitive :
    let sub : Int → Int → Int := fun a b => a - b
    let t1 := RedTree.node (RedTree.node (.leaf 10) (.leaf 3)) (.leaf 2)
    let t2 := RedTree.node (.leaf 10) (RedTree.node (.leaf 3) (.leaf 2))
    evalTree sub t1 ≠ evalTree sub t2 := by
  decide

end Pedler.P1
