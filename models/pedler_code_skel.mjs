// models/pedler_code_skel.mjs
// Workstream B Baseline 3: pedler-code-skel
// CS fundamentals + alpha-renamed JS code skeleton associative learner using locked Dual Gate
// (no static boilerplate/TF-IDF token down-weighting). Explicitly reports discriminationPassed and falseMergeRate.
import { PedlerV2 } from '../core_v2/pedler_core_v2.mjs';

export const CS_MOTIFS_8 = [
  ['add', 'function add(a, b) { return a + b; }', 'function sum(x, y) { return x + y; }'],
  ['factorial', 'function fact(n) { if (n <= 1) return 1; return n * fact(n - 1); }', 'function f(k) { if (k <= 1) return 1; return k * f(k - 1); }'],
  ['max2', 'function max2(a, b) { if (a > b) return a; return b; }', 'function hi(u, v) { if (u > v) return u; return v; }'],
  ['isEven', 'function isEven(n) { return n % 2 === 0; }', 'function ev(m) { return m % 2 === 0; }'],
  ['swap', 'function swap(arr, i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }', 'function exch(xs, p, q) { const tmp = xs[p]; xs[p] = xs[q]; xs[q] = tmp; }'],
  ['sumArr', 'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; } return s; }', 'function total(xs) { let acc = 0; for (let k = 0; k < xs.length; k++) { acc += xs[k]; } return acc; }'],
  ['clampZero', 'function clampZero(v) { if (v < 0) return 0; return v; }', 'function relu(z) { if (z < 0) return 0; return z; }'],
  ['gcd', 'function gcd(a, b) { while (b !== 0) { const t = b; b = a % b; a = t; } return a; }', 'function hcf(x, y) { while (y !== 0) { const r = y; y = x % y; x = r; } return x; }'],
];

export function runPedlerCodeSkel({ seed = 101, spawnThreshold = 0.98 } = {}) {
  const p = new PedlerV2({
    dim: 16,
    mode: 'audit',
    seed,
    temperature: 0.0001,
    spawnThreshold,
    abstainOnConflict: true,
  });

  const trainIds = new Map();
  let spawns = 0;
  let falseMerges = 0;
  for (const [name, src] of CS_MOTIFS_8) {
    p.resetCursor();
    const r = p.govern(src);
    if (r.action === 'SPAWN') spawns += 1;
    else falseMerges += 1;
    trainIds.set(name, r.state.id);
    p.adapt(src, { reward: 1, strength: 2.0 });
  }

  let anyRecalls = 0;
  let exactIdRecalls = 0;
  for (const [name, , para] of CS_MOTIFS_8) {
    p.resetCursor();
    const r = p.govern(para);
    if (r.action === 'RECALL') {
      anyRecalls += 1;
      if (r.state && r.state.id === trainIds.get(name)) exactIdRecalls += 1;
    }
  }

  // Negative control: structurally mismatched / mutated code must NOT falsely recall existing motif IDs
  const negativeControls = [
    ['neg_throw', 'function bad(x) { throw new Error(x); }'],
    ['neg_switch', 'function pick(k) { switch (k) { case 1: return 10; default: return 0; } }'],
  ];
  let negFalseRecalls = 0;
  for (const [, src] of negativeControls) {
    p.resetCursor();
    const r = p.govern(src);
    if (r.action === 'RECALL') negFalseRecalls += 1;
  }

  const distinctTrainIds = new Set(trainIds.values()).size;
  const falseMergeRate = Number((falseMerges / CS_MOTIFS_8.length).toFixed(6));
  const discriminationPassed =
    distinctTrainIds === CS_MOTIFS_8.length &&
    exactIdRecalls === CS_MOTIFS_8.length &&
    negFalseRecalls === 0;

  return {
    model: 'pedler-code-skel',
    seed,
    spawnThreshold,
    abstainOnConflict: true,
    backpropOps: 0,
    unifiedTrainInfer: true,
    totalMotifs: CS_MOTIFS_8.length,
    spawnsOnTrain: spawns,
    distinctTrainIds,
    falseMergesOnTrain: falseMerges,
    falseMergeRate,
    anyRecallsOnParaphrase: anyRecalls,
    exactIdRecallsOnParaphrase: exactIdRecalls,
    negativeControlsTested: negativeControls.length,
    negativeControlFalseRecalls: negFalseRecalls,
    discriminationPassed,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(runPedlerCodeSkel({ seed: 101, spawnThreshold: 0.98 }), null, 2));
}
