// bench_pedler_v2_fixed.mjs
// Hardened benchmark checking TRUE structural discrimination (not false-positive
// overlap collapse) and TRUE unique-sequence Godel injectivity (0 collisions).
import { performance } from 'node:perf_hooks';
import {
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
  SparseTernaryTrie,
  normalizeCodeSkeleton,
  PedlerV2,
} from './pedler_core_v2.mjs';

const out = { benchmarks: {} };

// 1. Discriminating CS structural transfer (measures BOTH recall AND state ID identity)
for (const [label, spawnThreshold] of [['default_0.20', 0.2], ['strict_0.98', 0.98]]) {
  const p = new PedlerV2({ dim: 16, mode: 'audit', seed: 101, temperature: 0.0001, spawnThreshold });
  const motifs = [
    ['add', 'function add(a, b) { return a + b; }', 'function sum(x, y) { return x + y; }'],
    ['factorial', 'function fact(n) { if (n <= 1) return 1; return n * fact(n - 1); }', 'function f(k) { if (k <= 1) return 1; return k * f(k - 1); }'],
    ['max2', 'function max2(a, b) { if (a > b) return a; return b; }', 'function hi(u, v) { if (u > v) return u; return v; }'],
    ['isEven', 'function isEven(n) { return n % 2 === 0; }', 'function ev(m) { return m % 2 === 0; }'],
    ['swap', 'function swap(arr, i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }', 'function exch(xs, p, q) { const tmp = xs[p]; xs[p] = xs[q]; xs[q] = tmp; }'],
    ['sumArr', 'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; } return s; }', 'function total(xs) { let acc = 0; for (let k = 0; k < xs.length; k++) { acc += xs[k]; } return acc; }'],
  ];

  const trainStateIds = new Map();
  let spawns = 0;
  for (const [name, src] of motifs) {
    p.resetCursor();
    const r = p.govern(src);
    if (r.action === 'SPAWN') spawns += 1;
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
    spawnsOnTrain: spawns,
    distinctTrainIds,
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
