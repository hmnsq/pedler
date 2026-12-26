// bench_pedler_v2.mjs
// Live learning rerun on canonical PhD1 PEDLER v2 (P = (I, G, U, S, F, *))
// Covers: Genesis Prop. 2.1, alpha-renamed CS fundamentals, S-R precipitation,
// continual learning monotonicity + cold-tier spill, lateral inhibition logits,
// Entropy.bas KB entropy, and collision-free Godel scaling.
import { performance } from 'node:perf_hooks';
import {
  UNIVERSE_SIZE_9TRIT,
  ternaryChecksum,
  antichecksum,
  pack5TritsPerByte,
  unpack5TritsPerByte,
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
  SparseTernaryTrie,
  StochasticNeuronStateFunction,
  normalizeCodeSkeleton,
  PedlerV2,
  encodePlyMove,
  decodePlyMove,
  genesisMerge,
  computeKBEntropy,
  measureObjectBytes,
} from './pedler_core_v2.mjs';
import { BelnapB4, evaluateConflictStatus } from './pedler_safety_adapter.mjs';

const report = { timestamp: '2026-12-22T08:45:00+05:30', benchmarks: {} };

// 1. Balanced-Ternary Checksum Symmetry & Genesis Prop. 2.1 Dual-Agent Merge
{
  const maxBoard = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  const cMax = ternaryChecksum(maxBoard);
  const cMin = antichecksum(cMax);
  const packed = pack5TritsPerByte(maxBoard);
  const roundTripOk = Array.from(unpack5TritsPerByte(packed, 9)).every((v, i) => v === maxBoard[i]);

  const kbA = new Map();
  const kbB = new Map();
  for (let i = 0; i < 60; i += 1) {
    kbA.set(`board_${i}`, { plyByte: encodePlyMove((i % 5) + 2, i % 9), srChainCount: (i % 4) + 1, polarity: 1, hits: (i % 7) + 1 });
  }
  for (let i = 30; i < 90; i += 1) {
    // Give agent B strictly shorter plies on half of overlapping states
    const ply = i % 2 === 0 ? 1 : (i % 5) + 3;
    kbB.set(`board_${i}`, { plyByte: encodePlyMove(ply, (i + 3) % 9), srChainCount: (i % 3) + 2, polarity: 1, hits: (i % 5) + 2 });
  }
  const entA = computeKBEntropy(kbA);
  const entB = computeKBEntropy(kbB);
  const merged = genesisMerge(kbA, kbB);
  const entM = computeKBEntropy(merged.merged);

  let improvedOverA = 0;
  let improvedOverB = 0;
  for (let i = 30; i < 60; i += 1) {
    const key = `board_${i}`;
    const pM = decodePlyMove(merged.merged.get(key).plyByte).ply;
    const pA = decodePlyMove(kbA.get(key).plyByte).ply;
    const pB = decodePlyMove(kbB.get(key).plyByte).ply;
    if (pM < pA) improvedOverA += 1;
    if (pM < pB) improvedOverB += 1;
  }

  report.benchmarks.genesis_prop_2_1 = {
    universeSize9Trit: UNIVERSE_SIZE_9TRIT,
    checksumMax: cMax.toString(),
    antiChecksumMin: cMin.toString(),
    packedBytes9Trits: packed.byteLength,
    roundTripOk,
    sizeA: merged.stats.sizeA,
    sizeB: merged.stats.sizeB,
    sizeMerged: merged.stats.sizeMerged,
    sizeMonotonic: merged.stats.sizeMonotonic,
    plyNonIncreasing: merged.stats.plyNonIncreasing,
    overlapCount: 30,
    improvedOverA,
    improvedOverB,
    entropyA: Number(entA.H_state.toFixed(4)),
    entropyB: Number(entB.H_state.toFixed(4)),
    entropyMerged: Number(entM.H_state.toFixed(4)),
    redundancyMerged: Number(entM.redundancy.toFixed(4)),
  };
}

// 2. CS Fundamentals Alpha-Renamed Structural Transfer + S-R Precipitation + Conflict Fork
{
  const p = new PedlerV2({ dim: 16, mode: 'audit', seed: 101, temperature: 0.0001, spawnThreshold: 0.2 });
  const trainPairs = [
    ['add', 'function add(a, b) { return a + b; }', 'function sum(x, y) { return x + y; }'],
    ['factorial', 'function fact(n) { if (n <= 1) return 1; return n * fact(n - 1); }', 'function f(k) { if (k <= 1) return 1; return k * f(k - 1); }'],
    ['max2', 'function max2(a, b) { if (a > b) return a; return b; }', 'function hi(u, v) { if (u > v) return u; return v; }'],
    ['isEven', 'function isEven(n) { return n % 2 === 0; }', 'function ev(m) { return m % 2 === 0; }'],
    ['swap', 'function swap(arr, i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }', 'function exch(xs, p, q) { const tmp = xs[p]; xs[p] = xs[q]; xs[q] = tmp; }'],
    ['sumArr', 'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; } return s; }', 'function total(xs) { let acc = 0; for (let k = 0; k < xs.length; k++) { acc += xs[k]; } return acc; }'],
  ];

  let spawnsTrain = 0;
  let recallParaphrase = 0;
  let exactSkeletonMatches = 0;

  for (const [, src, para] of trainPairs) {
    p.resetCursor();
    const r1 = p.govern(src);
    if (r1.action === 'SPAWN') spawnsTrain += 1;
    p.adapt(src, { reward: 1, strength: 2.0 });

    const s1 = normalizeCodeSkeleton(src);
    const s2 = normalizeCodeSkeleton(para);
    if (s1.skeleton === s2.skeleton) exactSkeletonMatches += 1;

    p.resetCursor();
    const r2 = p.govern(para);
    if (r2.action === 'RECALL') recallParaphrase += 1;
  }

  // Test conflict tagging when same pattern passes Test A (+1) and fails Test B (-1)
  p.resetCursor();
  const cEdge = p.F.addEdge({ fromId: 'I', toId: 'branch_guard', inputKey: 'code:test_conflict', features: { 'kw:if': 1 }, wPos: 3.0 });
  p.F.reinforce(cEdge.id, { reward: -1, delta: 2.0, provenance: 'edge_case_fail' });
  const conflictB4 = evaluateConflictStatus(cEdge);

  report.benchmarks.cs_structural_transfer = {
    totalMotifs: trainPairs.length,
    spawnsTrain,
    exactSkeletonMatches,
    recallParaphrase,
    transferAccuracy: Number((recallParaphrase / trainPairs.length).toFixed(4)),
    conflictFlagSet: cEdge.conflictFlag,
    conflictEffectiveInclination: Number(cEdge.effectiveInclination.toFixed(4)),
    conflictPolarity: cEdge.polarity,
    conflictB4Status: conflictB4 === BelnapB4.BOTH ? 'BOTH (B)' : String(conflictB4),
  };
}

// 3. Continual Learning Monotonicity (S_t <= S_{t+1}) + Cold-Tier Spill Zero Forgetting
{
  const p = new PedlerV2({ dim: 8, mode: 'audit', seed: 202, temperature: 0.0001 });
  const tasks = [
    ['task0_stack', 'push pop peek stack'],
    ['task1_queue', 'enqueue dequeue fifo queue'],
    ['task2_tree', 'dfs bfs inorder preorder tree'],
    ['task3_graph', 'dijkstra bellman mst graph'],
  ];
  const counts = [];
  for (const [, cue] of tasks) {
    p.resetCursor();
    p.govern(cue);
    p.adapt(cue, { reward: 1, strength: 1.5 });
    counts.push(p.S.size);
  }
  const coldStore = new Map();
  const sizeBeforeSpill = p.S.size;
  const spilled = p.S.spillCold((st) => st.id !== 'I' && st.hits < 1, coldStore);
  const sizeAfterSpill = p.S.size;

  let recallsAfterSpill = 0;
  for (const [, cue] of tasks) {
    p.resetCursor();
    const res = p.govern(cue);
    if (res.action === 'RECALL') recallsAfterSpill += 1;
  }

  report.benchmarks.continual_monotonicity = {
    stateGrowthTrace: counts,
    sizeBeforeSpill,
    spilledToColdTier: spilled,
    activeInRamAfterSpill: p.S.activeSize,
    logicalSizeAfterSpill: sizeAfterSpill,
    monotonicPreserved: sizeAfterSpill === sizeBeforeSpill,
    recallsAfterSpill,
    totalTasks: tasks.length,
    forgettingRate: Number((1 - recallsAfterSpill / tasks.length).toFixed(4)),
    measuredEdgeBytes: p.F.estimateBytes(),
    measuredRegistryBytes: measureObjectBytes(p.toJSON()),
  };
}

// 4. Lateral Inhibition & Full-Vector applyToLogits (No Argmax Collapse)
{
  const p = new PedlerV2({ dim: 8, mode: 'audit', seed: 303 });
  p.resetCursor();
  p.F.addEdge({ fromId: 'I', toId: 'tok_1', inputKey: 'txt:sort_arr', features: { 'tok:sort': 1, 'tok:arr': 1 }, wPos: 5.0 });
  p.F.addEdge({ fromId: 'I', toId: 'tok_2', inputKey: 'txt:sort_arr', features: { 'tok:sort': 1, 'tok:arr': 1 }, wPos: 2.0 });
  p.F.addEdge({ fromId: 'I', toId: 'tok_3', inputKey: 'txt:sort_arr', features: { 'tok:sort': 1, 'tok:arr': 1 }, wNeg: 4.0 });

  const base = [1.0, 1.0, 1.0, 1.0, 1.0];
  const out = p.applyToLogits(base, 'sort arr', { boostScale: 2.0, inhibitStrength: 0.25 });
  const nA = new StochasticNeuronStateFunction({ id: 'nA', area: 'ASSOCIATION', dim: 4, weights: [1, 1, 0, -1], seed: 11 });
  const nB = new StochasticNeuronStateFunction({ id: 'nB', area: 'VISUAL', dim: 4, weights: [1, 1, 0, -1], seed: 11 });
  const layer = StochasticNeuronStateFunction.lateralInhibitLayer([nA, nB], [1, 1, 0, -1], { strength: 0.5 });

  report.benchmarks.lateral_inhibition_logits = {
    baseLogits: base,
    modulatedLogits: Array.from(out).map((v) => Number(v.toFixed(4))),
    tok1Delta: Number((out[1] - base[1]).toFixed(4)),
    tok2Delta: Number((out[2] - base[2]).toFixed(4)),
    tok3InhibitedDelta: Number((out[3] - base[3]).toFixed(4)),
    crossAreaIsolationVerified: layer[0].inhibition === 0 && layer[1].inhibition === 0,
  };
}

// 5. Collision-Free Godel Radix Scaling & SparseTernaryTrie Memory
{
  const N = 20000;
  const seen = new Set();
  let collisions = 0;
  let decodeErrors = 0;
  const t0 = performance.now();
  for (let i = 0; i < N; i += 1) {
    const len = (i % 24) + 1;
    const seq = new Array(len);
    for (let j = 0; j < len; j += 1) {
      seq[j] = ((i * 31 + j * 17) % 1000) - 500;
    }
    const key = godelEncodeRadixBigInt(seq);
    if (seen.has(key)) collisions += 1;
    seen.add(key);
    if (i < 500) {
      const dec = godelDecodeRadixBigInt(key);
      if (dec.length !== seq.length || dec.some((v, idx) => v !== BigInt(seq[idx]))) {
        decodeErrors += 1;
      }
    }
  }
  const elapsedMs = performance.now() - t0;

  const trie = new SparseTernaryTrie();
  for (let i = 0; i < 200; i += 1) {
    const trits = [0, 0, (i % 3) - 1, 0, 0, 0, ((i + 1) % 3) - 1, 0, 1];
    trie.set(trits, i);
  }
  const bd = trie.memoryBreakdown();

  report.benchmarks.godel_and_trie_scaling = {
    sequencesTested: N,
    uniqueKeys: seen.size,
    collisions,
    decodeErrorsFirst500: decodeErrors,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    trieUniqueKeys: bd.size,
    trieNodes: bd.nodes,
    trieTotalBytes: bd.totalBytes,
  };
}

console.log(JSON.stringify(report, null, 2));
