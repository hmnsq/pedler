// bench_pedler_v2_fixed.mjs
// Hardened benchmark checking TRUE structural discrimination under the locked
// Dual Gate (maxRawSim floor + maxM p=-1 repulsion + B4=B conflict splitting),
// emitting the full 6x6 pairwise raw entry.sim matrix and Godel injectivity.
import { performance } from 'node:perf_hooks';
import {
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
  SparseTernaryTrie,
  normalizeCodeSkeleton,
  PedlerV2,
} from './pedler_core_v2.mjs';

function cosineFeatureOverlap(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const k of Object.keys(a)) {
    const va = Number(a[k]) || 0;
    normA += va * va;
    if (Object.prototype.hasOwnProperty.call(b, k)) {
      dot += va * (Number(b[k]) || 0);
    }
  }
  for (const k of Object.keys(b)) {
    const vb = Number(b[k]) || 0;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(-1, Math.min(1, dot / Math.sqrt(normA * normB)));
}

const motifs = [
  ['add', 'function add(a, b) { return a + b; }', 'function sum(x, y) { return x + y; }'],
  ['factorial', 'function fact(n) { if (n <= 1) return 1; return n * fact(n - 1); }', 'function f(k) { if (k <= 1) return 1; return k * f(k - 1); }'],
  ['max2', 'function max2(a, b) { if (a > b) return a; return b; }', 'function hi(u, v) { if (u > v) return u; return v; }'],
  ['isEven', 'function isEven(n) { return n % 2 === 0; }', 'function ev(m) { return m % 2 === 0; }'],
  ['swap', 'function swap(arr, i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }', 'function exch(xs, p, q) { const tmp = xs[p]; xs[p] = xs[q]; xs[q] = tmp; }'],
  ['sumArr', 'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; } return s; }', 'function total(xs) { let acc = 0; for (let k = 0; k < xs.length; k++) { acc += xs[k]; } return acc; }'],
];

const out = { benchmarks: {} };

// 0. Exact 6x6 pairwise raw featureOverlap (entry.sim) matrix (normalizeCodeSkeleton untouched)
{
  const trainFeats = motifs.map(([, src]) => normalizeCodeSkeleton(src).features);
  const paraFeats = motifs.map(([, , para]) => normalizeCodeSkeleton(para).features);
  const names = motifs.map(([n]) => n);
  const trainVsTrain = {};
  const trainVsParaphraseDiag = {};
  let minOffDiag = Infinity;
  let maxOffDiag = -Infinity;
  let minDiag = Infinity;
  let maxDiag = -Infinity;

  for (let i = 0; i < motifs.length; i += 1) {
    trainVsTrain[names[i]] = {};
    for (let j = 0; j < motifs.length; j += 1) {
      const sim = Number(cosineFeatureOverlap(trainFeats[i], trainFeats[j]).toFixed(6));
      trainVsTrain[names[i]][names[j]] = sim;
      if (i !== j) {
        if (sim < minOffDiag) minOffDiag = sim;
        if (sim > maxOffDiag) maxOffDiag = sim;
      }
    }
    const pSim = Number(cosineFeatureOverlap(trainFeats[i], paraFeats[i]).toFixed(6));
    trainVsParaphraseDiag[names[i]] = pSim;
    if (pSim < minDiag) minDiag = pSim;
    if (pSim > maxDiag) maxDiag = pSim;
  }

  out.benchmarks.pairwise_raw_entry_sim = {
    motifs: names,
    trainVsTrain,
    trainVsParaphraseDiag,
    offDiagonalRange: [minOffDiag, maxOffDiag],
    paraphraseDiagonalRange: [minDiag, maxDiag],
    strictSeparationWindow: [maxOffDiag, minDiag],
  };
}

// 1a. Unsupervised Dual Gate runs (default_0.20_unsupervised witness + strict_0.98)
for (const [label, spawnThreshold] of [['default_0.20_unsupervised', 0.2], ['strict_0.98', 0.98]]) {
  const p = new PedlerV2({ dim: 16, mode: 'audit', seed: 101, temperature: 0.0001, spawnThreshold, abstainOnConflict: true });
  const trainStateIds = new Map();
  let spawns = 0;
  let falseMerges = 0;
  for (const [name, src] of motifs) {
    p.resetCursor();
    const r = p.govern(src);
    if (r.action === 'SPAWN') spawns += 1;
    else falseMerges += 1;
    trainStateIds.set(name, r.state.id);
    p.adapt(src, { reward: 1, strength: 2.0 });
  }

  let exactIdRecalls = 0;
  let anyRecalls = 0;
  for (const [name, , para] of motifs) {
    p.resetCursor();
    const r = p.govern(para);
    if (r.action === 'RECALL') {
      anyRecalls += 1;
      if (r.state && r.state.id === trainStateIds.get(name)) exactIdRecalls += 1;
    }
  }

  const distinctTrainIds = new Set(trainStateIds.values()).size;
  out.benchmarks[`cs_discrim_${label}`] = {
    totalMotifs: motifs.length,
    spawnThreshold,
    spawnsOnTrain: spawns,
    distinctTrainIds,
    falseMergesOnTrain: falseMerges,
    falseMergeRate: Number((falseMerges / motifs.length).toFixed(4)),
    anyRecallsOnParaphrase: anyRecalls,
    exactIdRecallsOnParaphrase: exactIdRecalls,
    discriminationPassed: distinctTrainIds === motifs.length && exactIdRecalls === motifs.length,
  };
}

// 1b. Default_0.20 with PEDLER adaptive repulsion + B_4 = B conflict-triggered splitting
{
  const p = new PedlerV2({ dim: 16, mode: 'audit', seed: 101, temperature: 0.0001, spawnThreshold: 0.2, abstainOnConflict: true });
  const stateOwner = new Map(); // stateId -> motifName
  const trainStateIds = new Map();
  let spawns = 0;
  let conflictSplits = 0;
  let repulsionSplits = 0;
  let collisionEvents = 0;

  // Pass 1: Unified online train+infer; when a new motif collides with an existing motif's state,
  // deliver negative feedback (reward: -1) to set conflictFlag / inhibitory repulsion, then re-govern.
  for (const [name, src] of motifs) {
    p.resetCursor();
    let r = p.govern(src);
    let guard = 0;
    while (r.action === 'RECALL' && stateOwner.has(r.state.id) && stateOwner.get(r.state.id) !== name && guard < 16) {
      collisionEvents += 1;
      p.adapt(src, { reward: -1, strength: 4.0 });
      p.resetCursor();
      r = p.govern(src);
      guard += 1;
    }
    if (r.action === 'SPAWN') {
      spawns += 1;
      if (r.reason === 'CONFLICT_SPLIT') conflictSplits += 1;
      if (r.reason === 'LOW_RESONANCE') repulsionSplits += 1;
    }
    stateOwner.set(r.state.id, name);
    trainStateIds.set(name, r.state.id);
    p.adapt(src, { reward: 1, strength: 3.0 });
  }

  // Pass 2: Online consolidation epochs (pure unified govern + adapt, no feature hacks):
  // when a motif recalls a wrong state or spawns fresh, reinforce true binding and inhibit false recall.
  for (let epoch = 0; epoch < 3; epoch += 1) {
    for (const [name, src] of motifs) {
      p.resetCursor();
      let r = p.govern(src);
      let guard = 0;
      while (r.action === 'RECALL' && stateOwner.get(r.state.id) !== name && guard < 8) {
        collisionEvents += 1;
        p.adapt(src, { reward: -1, strength: 1.5 });
        p.resetCursor();
        r = p.govern(src);
        guard += 1;
      }
      if (r.action === 'SPAWN') {
        spawns += 1;
        if (r.reason === 'CONFLICT_SPLIT') conflictSplits += 1;
        if (r.reason === 'LOW_RESONANCE') repulsionSplits += 1;
        stateOwner.set(r.state.id, name);
        trainStateIds.set(name, r.state.id);
      } else {
        trainStateIds.set(name, r.state.id);
      }
      p.adapt(src, { reward: 1, strength: 3.0 });
    }
  }

  let exactIdRecalls = 0;
  let anyRecalls = 0;
  for (const [name, , para] of motifs) {
    p.resetCursor();
    const r = p.govern(para);
    if (r.action === 'RECALL') {
      anyRecalls += 1;
      if (r.state && r.state.id === trainStateIds.get(name)) exactIdRecalls += 1;
    }
  }

  const distinctTrainIds = new Set(trainStateIds.values()).size;
  const residualFalseMerges = motifs.length - distinctTrainIds;
  out.benchmarks.cs_discrim_default_0_20_adaptive_repulsion = {
    totalMotifs: motifs.length,
    spawnThreshold: 0.2,
    abstainOnConflict: true,
    spawnsOnTrain: spawns,
    conflictSplits,
    repulsionSplits,
    collisionEventsResolved: collisionEvents,
    distinctTrainIds,
    falseMergeRate: Number((residualFalseMerges / motifs.length).toFixed(4)),
    anyRecallsOnParaphrase: anyRecalls,
    exactIdRecallsOnParaphrase: exactIdRecalls,
    discriminationPassed: distinctTrainIds === motifs.length && exactIdRecalls === motifs.length,
  };
}

// 2. True unique-sequence Godel scaling (no modulo periodicity)
{
  const N = 20000;
  const rawSeen = new Set();
  const keySeen = new Set();
  let trueCollisions = 0;
  let decodeErrors = 0;
  const t0 = performance.now();
  for (let i = 0; i < N; i += 1) {
    const len = (i % 20) + 1;
    const seq = new Array(len);
    for (let j = 0; j < len; j += 1) {
      seq[j] = (i * 131 + j * 17) - 500000;
    }
    const raw = seq.join(',');
    const key = godelEncodeRadixBigInt(seq);
    if (!rawSeen.has(raw) && keySeen.has(key)) trueCollisions += 1;
    rawSeen.add(raw);
    keySeen.add(key);
    if (i < 500) {
      const dec = godelDecodeRadixBigInt(key);
      if (dec.length !== seq.length || dec.some((v, idx) => v !== BigInt(seq[idx]))) decodeErrors += 1;
    }
  }
  const elapsedMs = performance.now() - t0;

  const trie = new SparseTernaryTrie();
  for (let i = 0; i < 243; i += 1) {
    let x = i;
    const trits = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 5; k += 1) {
      trits[k * 2] = (x % 3) - 1;
      x = Math.floor(x / 3);
    }
    trie.set(trits, i);
  }
  const bd = trie.memoryBreakdown();
  out.benchmarks.godel_unique_and_trie = {
    sequencesTested: N,
    uniqueRawInputs: rawSeen.size,
    uniqueGodelKeys: keySeen.size,
    trueCollisions,
    decodeErrorsFirst500: decodeErrors,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    trieUniqueKeys: bd.size,
    trieNodes: bd.nodes,
    trieTotalBytes: bd.totalBytes,
  };
}

console.log(JSON.stringify(out, null, 2));
