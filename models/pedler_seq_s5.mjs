// models/pedler_seq_s5.mjs
// Workstream B Baseline 2: pedler-seq-s5
// Blind-relabeled S5 / depth-4 compositional sequence learner using godelEncodeRadixBigInt
// and multi-lag transitions k in {1, 2, 4, 8}. Unified train+infer, zero backprop, 0 Godel collisions.
import { godelEncodeRadixBigInt, godelDecodeRadixBigInt } from '../core_v2/pedler_core_v2.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate a depth-4 compositional sequence with long-range lag dependencies (k in {1, 2, 4, 8})
// under a blind random bijection (symbol relabeling) over alphabet size V=16.
export function generateBlindRelabeledS5Dataset({ length = 600, vocab = 16, seed = 42 } = {}) {
  const rng = mulberry32(seed);
  // Blind permutation of symbols 0..vocab-1
  const perm = Array.from({ length: vocab }, (_, i) => i);
  for (let i = vocab - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }

  // Deterministic depth-4 S5 compositional rule: next latent state depends on lags t-1, t-2, t-4, t-8
  const latent = [1, 3, 5, 7, 2, 4, 6, 8];
  while (latent.length < length) {
    const t = latent.length;
    const x1 = latent[t - 1];
    const x2 = latent[t - 2];
    const x4 = latent[t - 4];
    const x8 = latent[t - 8];
    // Compositional non-Markov-1 rule combining all four lags modulo vocab
    const nxt = ((x1 * 3 + x2 * 5 + (x4 ^ x8) * 7 + (x8 % 4)) % vocab + vocab) % vocab;
    latent.push(nxt);
  }
  const relabeled = latent.map((v) => perm[v]);
  return { sequence: relabeled, permutation: perm, vocab };
}

export class PedlerSeqS5Learner {
  constructor({ lags = [1, 2, 4, 8] } = {}) {
    this.lags = lags;
    this.tables = new Map(); // lagKey(BigInt) -> Map<nextSym, intInclination>
    this.rawInputsSeen = new Map(); // rawStr -> godelKey
    this.godelToRaw = new Map(); // godelKey -> rawStr
    this.trueCollisions = 0;
    this.decodeErrors = 0;
    this.backpropOps = 0;
  }

  _extractContext(seq, pos) {
    const ctx = [];
    for (let i = 0; i < this.lags.length; i += 1) {
      const k = this.lags[i];
      if (pos - k >= 0) ctx.push(seq[pos - k]);
    }
    return ctx;
  }

  _encodeContext(ctx) {
    const key = godelEncodeRadixBigInt(ctx);
    const raw = ctx.join(',');
    if (this.godelToRaw.has(key) && this.godelToRaw.get(key) !== raw) {
      this.trueCollisions += 1;
    }
    this.godelToRaw.set(key, raw);
    this.rawInputsSeen.set(raw, key);
    if (this.rawInputsSeen.size <= 128) {
      const dec = godelDecodeRadixBigInt(key);
      if (dec.length !== ctx.length || dec.some((v, idx) => v !== BigInt(ctx[idx]))) {
        this.decodeErrors += 1;
      }
    }
    return key;
  }

  // Unified online predict-then-update (zero train/infer split, zero backprop)
  stepOnline(seq, pos) {
    const fullCtx = this._extractContext(seq, pos);
    const target = seq[pos];
    // Multi-lag backoff hierarchy: full [1,2,4,8] -> [1,2,4] -> [1,2] -> [1]
    let pred = -1;
    let bestScore = -Infinity;
    const weights = [1.0, 0.5, 0.25, 0.1];
    const scores = new Map();

    for (let depth = fullCtx.length; depth >= 1; depth -= 1) {
      const sub = fullCtx.slice(0, depth);
      const key = this._encodeContext(sub);
      const outMap = this.tables.get(key);
      if (!outMap) continue;
      const wLag = weights[fullCtx.length - depth] || 0.1;
      for (const [sym, incl] of outMap.entries()) {
        scores.set(sym, (scores.get(sym) || 0) + wLag * incl);
      }
    }

    for (const [sym, sc] of scores.entries()) {
      if (sc > bestScore || (sc === bestScore && sym < pred)) {
        bestScore = sc;
        pred = sym;
      }
    }

    const correct = pred === target;

    // Immediate non-destructive integer inclination update (+1 for true, -1 repulsion for wrong pred)
    for (let depth = fullCtx.length; depth >= 1; depth -= 1) {
      const sub = fullCtx.slice(0, depth);
      const key = this._encodeContext(sub);
      let outMap = this.tables.get(key);
      if (!outMap) {
        outMap = new Map();
        this.tables.set(key, outMap);
      }
      outMap.set(target, Math.min(16, (outMap.get(target) || 0) + 2));
      if (!correct && pred >= 0 && pred !== target) {
        outMap.set(pred, Math.max(-16, (outMap.get(pred) || 0) - 1));
      }
    }
    return { pred, target, correct };
  }
}

function evalMarkov1Baseline(seq, evalStart) {
  const counts = new Map();
  let hits = 0;
  let total = 0;
  for (let t = 1; t < seq.length; t += 1) {
    const prev = seq[t - 1];
    const target = seq[t];
    let pred = -1;
    let best = -1;
    const row = counts.get(prev);
    if (row) {
      for (const [sym, c] of row.entries()) {
        if (c > best || (c === best && sym < pred)) { best = c; pred = sym; }
      }
    }
    if (t >= evalStart) {
      total += 1;
      if (pred === target) hits += 1;
    }
    if (!counts.has(prev)) counts.set(prev, new Map());
    counts.get(prev).set(target, (counts.get(prev).get(target) || 0) + 1);
  }
  return { hits, total, accuracy: Number((hits / Math.max(1, total)).toFixed(6)) };
}

export function runPedlerSeqS5({ length = 600, vocab = 16, seed = 42 } = {}) {
  const { sequence } = generateBlindRelabeledS5Dataset({ length, vocab, seed });
  const evalStart = 120; // online warmup window, strictly evaluated online afterwards

  const learner = new PedlerSeqS5Learner({ lags: [1, 2, 4, 8] });
  let hits = 0;
  let total = 0;
  for (let t = 8; t < sequence.length; t += 1) {
    const res = learner.stepOnline(sequence, t);
    if (t >= evalStart) {
      total += 1;
      if (res.correct) hits += 1;
    }
  }
  const accuracy = Number((hits / Math.max(1, total)).toFixed(6));

  // Negative Control 1: Markov-1 baseline on the exact same blind-relabeled sequence
  const markov1 = evalMarkov1Baseline(sequence, evalStart);

  // Negative Control 2: Same learner on a deterministically shuffled sequence
  const rng = mulberry32(seed + 555);
  const shuffled = sequence.slice();
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const shufLearner = new PedlerSeqS5Learner({ lags: [1, 2, 4, 8] });
  let shufHits = 0;
  let shufTotal = 0;
  for (let t = 8; t < shuffled.length; t += 1) {
    const res = shufLearner.stepOnline(shuffled, t);
    if (t >= evalStart) {
      shufTotal += 1;
      if (res.correct) shufHits += 1;
    }
  }
  const shuffledAccuracy = Number((shufHits / Math.max(1, shufTotal)).toFixed(6));

  return {
    model: 'pedler-seq-s5',
    seed,
    lags: [1, 2, 4, 8],
    vocab,
    sequenceLength: length,
    evalSteps: total,
    backpropOps: 0,
    unifiedTrainInfer: true,
    godelKeysEncoded: learner.godelToRaw.size,
    trueGodelCollisions: learner.trueCollisions,
    decodeErrorsSampled: learner.decodeErrors,
    onlineAccuracy: accuracy,
    negativeControlMarkov1: markov1,
    negativeControlShuffled: { hits: shufHits, total: shufTotal, accuracy: shuffledAccuracy },
    marginOverMarkov1: Number((accuracy - markov1.accuracy).toFixed(6)),
    marginOverShuffled: Number((accuracy - shuffledAccuracy).toFixed(6)),
    acceptancePassed:
      learner.trueCollisions === 0 &&
      learner.decodeErrors === 0 &&
      accuracy > markov1.accuracy + 0.15 &&
      accuracy > shuffledAccuracy + 0.3,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(runPedlerSeqS5({ seed: 42 }), null, 2));
}
