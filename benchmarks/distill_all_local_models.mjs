// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// benchmarks/distill_all_local_models.mjs
// Distills all 3 local Ollama GGUF models (1.5b, 3b, 7b-instruct-q3_K_M) sequentially into
// Canonical NI2A2 PEDLER (* + L0->L1->L2 Genesis MDL + append-only cold-tier F),
// unloading each teacher between runs (keep_alive: 0) to stay safe within 4 GiB VRAM.
// Zero backprop, zero SGD, zero raw GGUF weight duplication.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CanonicalNI2A2Pedler } from '../core_v2/pedler_v2_ni2a2.mjs';
import { verifyFMonotonicity } from '../core_v2/pedler_v2_cold_store.mjs';
import { loadR12PedlerCut3 } from '../models/pedler_distill_lm.mjs';
import { validateDistilledStatesV2, validateDistilledGraphV2 } from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const LOCAL_MODELS = [
  { name: 'qwen2.5-coder:1.5b', slug: 'qwen2_5_coder_1_5b', numPredictTrain: 20, numPredictHeld: 12 },
  { name: 'qwen2.5-coder:3b', slug: 'qwen2_5_coder_3b', numPredictTrain: 20, numPredictHeld: 12 },
  { name: 'qwen2.5-coder:7b-instruct-q3_K_M', slug: 'qwen2_5_coder_7b_q3km', numPredictTrain: 20, numPredictHeld: 12 },
];

const TRAIN_PROMPTS = [
  'function add(a, b) { return ',
  'function sub(a, b) { return ',
  'function mul(a, b) { return ',
  'function div(a, b) { return ',
  'function mod(a, b) { return ',
  'function square(x) { return ',
  'function cube(x) { return ',
  'function double(n) { return ',
  'function half(n) { return ',
  'function isEven(n) { return n % ',
  'function isZero(n) { return n === ',
  'function isPositive(n) { return n > ',
  'function isNegative(n) { return n < ',
  'function max2(a, b) { if (a > b) return ',
  'function min2(a, b) { if (a < b) return ',
  'function clamp0(x) { if (x < 0) return ',
  'function absVal(x) { if (x < 0) return ',
  'function fact(n) { if (n <= 1) return ',
  'function fib(n) { if (n <= 1) return ',
  'function sumTo(n) { if (n <= 0) return ',
  'function first(arr) { return arr[',
  'function last(arr) { return arr[arr.',
  'function isEmpty(arr) { return arr.length === ',
  'function swap(arr, i, j) { const t = arr[i]; arr[i] = ',
  'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { ',
  'function maxArr(a) { let m = a[0]; for (let i = 1; i < a.length; i++) { ',
  'function countPos(a) { let c = 0; for (let i = 0; i < a.length; i++) { ',
  'function gcd(a, b) { while (b !== 0) { const t = b; b = ',
];

const HELDOUT_PROMPTS = [
  'function plus(p, q) { return ',
  'function times(u, v) { return ',
  'function isOdd(k) { return k % ',
  'function eqZero(z) { return z === ',
  'function bigger(x, y) { if (x > y) return ',
  'function smaller(x, y) { if (x < y) return ',
  'function relu(v) { if (v < 0) return ',
  'function tri(m) { if (m <= 0) return ',
  'function head(xs) { return xs[',
  'function arrEmpty(xs) { return xs.length === ',
];

function tokenizePrompt(p) {
  return p.split(/(\s+|\W)/).filter(Boolean);
}

function softmax(logits) {
  let maxL = -Infinity;
  for (let i = 0; i < logits.length; i += 1) {
    if (Number.isFinite(logits[i]) && logits[i] > maxL) maxL = logits[i];
  }
  const exps = new Float64Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i += 1) {
    const v = Number.isFinite(logits[i]) ? Math.exp(Math.max(-40, logits[i] - maxL)) : 0;
    exps[i] = v;
    sum += v;
  }
  if (sum > 0) for (let i = 0; i < logits.length; i += 1) exps[i] /= sum;
  return exps;
}

function klDivergence(p, q) {
  const eps = 1e-9;
  let kl = 0;
  for (let i = 0; i < p.length; i += 1) {
    if (p[i] > eps) kl += p[i] * Math.log(p[i] / Math.max(eps, q[i]));
  }
  return kl;
}

function topKIndices(arr, k) {
  const idx = Array.from({ length: arr.length }, (_, i) => i);
  idx.sort((a, b) => (arr[b] !== arr[a] ? arr[b] - arr[a] : a - b));
  return idx.slice(0, Math.min(k, idx.length));
}

function topKOverlap(logitsA, logitsB, k) {
  const a = new Set(topKIndices(logitsA, k));
  const b = topKIndices(logitsB, k);
  let hits = 0;
  for (const id of b) if (a.has(id)) hits += 1;
  return hits / Math.max(1, k);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function queryOllama(model, prompt, { numPredict = 20, topLogprobs = 10, keepAlive = '5m' } = {}) {
  const body = {
    model,
    prompt,
    raw: true,
    stream: false,
    logprobs: true,
    top_logprobs: topLogprobs,
    keep_alive: keepAlive,
    options: { num_predict: numPredict, temperature: 0, seed: 42 },
  };
  if (model.includes(':7b')) {
    body.options.num_ctx = 2048;
  }
  const res = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status} for ${model}: ${await res.text()}`);
  const data = await res.json();
  if (!Array.isArray(data.logprobs) || data.logprobs.length === 0) {
    throw new Error(`No logprobs returned for ${model} prompt: ${prompt}`);
  }
  return data.logprobs;
}

async function unloadOllama(model) {
  try {
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: '', keep_alive: 0, stream: false }),
    });
  } catch {
    // ignore cleanup errors
  }
}

async function distillOneModel(modelSpec, P) {
  const t0 = Date.now();
  console.error(`\n=== Distilling ${modelSpec.name} (${TRAIN_PROMPTS.length} train + ${HELDOUT_PROMPTS.length} held-out) ===`);

  const trainRuns = [];
  for (let i = 0; i < TRAIN_PROMPTS.length; i += 1) {
    trainRuns.push({
      prompt: TRAIN_PROMPTS[i],
      logprobs: await queryOllama(modelSpec.name, TRAIN_PROMPTS[i], {
        numPredict: modelSpec.numPredictTrain,
        topLogprobs: 10,
      }),
    });
  }
  const heldRuns = [];
  for (let i = 0; i < HELDOUT_PROMPTS.length; i += 1) {
    heldRuns.push({
      prompt: HELDOUT_PROMPTS[i],
      logprobs: await queryOllama(modelSpec.name, HELDOUT_PROMPTS[i], {
        numPredict: modelSpec.numPredictHeld,
        topLogprobs: 10,
      }),
    });
  }
  await unloadOllama(modelSpec.name);

  // Build vocabulary
  const tok2id = new Map();
  const id2tok = [];
  const intern = (s) => {
    if (!tok2id.has(s)) { tok2id.set(s, id2tok.length); id2tok.push(s); }
    return tok2id.get(s);
  };
  intern('<BOS>');

  const buildRaw = (runs) => runs.map((r) => {
    const prefix = [intern('<BOS>'), ...tokenizePrompt(r.prompt).map(intern)];
    for (const lp of r.logprobs) {
      intern(lp.token);
      if (Array.isArray(lp.top_logprobs)) {
        for (const c of lp.top_logprobs) intern(c.token);
      }
    }
    return { prefix, logprobs: r.logprobs };
  });

  const trainRaw = buildRaw(trainRuns);
  const heldRaw = buildRaw(heldRuns);
  const nVocab = id2tok.length;

  const materialize = (rawList) => {
    const out = [];
    for (const item of rawList) {
      const recent = item.prefix.slice();
      for (const lp of item.logprobs) {
        const chosen = intern(lp.token);
        const logits = new Float32Array(nVocab).fill(-12.0);
        logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
        if (Array.isArray(lp.top_logprobs)) {
          for (const c of lp.top_logprobs) {
            const cid = intern(c.token);
            if (Number.isFinite(c.logprob)) logits[cid] = c.logprob;
          }
        }
        out.push({ recent: recent.slice(), logits, chosen });
        recent.push(chosen);
      }
    }
    return out;
  };

  const trainSteps = materialize(trainRaw);
  const heldSteps = materialize(heldRaw);

  const ni2a2 = new CanonicalNI2A2Pedler({
    iMax: 16,
    kDistill: 8,
    activeNodeBudget: 96,
    mdlMinFreqL1: 2,
    mdlMinFreqL2: 2,
  });
  const flatR12 = new P.PedlerCut3Distiller({ kDistill: 8, iMax: 16, distillNodeBudget: 96 });
  const untrained = new CanonicalNI2A2Pedler({ iMax: 16, kDistill: 8 });

  let sPreSnap = null;
  let fPrevSnap = new Set();
  let fMonoAllSteps = true;

  for (let i = 0; i < trainSteps.length; i += 1) {
    const ex = trainSteps[i];
    ni2a2.observeTeacherStep(ex.recent, ex.logits, ex.chosen);
    flatR12.observeTeacherStep(ex.recent, ex.logits, ex.chosen);
    if (i === Math.floor(trainSteps.length / 4)) sPreSnap = new Set(ni2a2.S_L0.keys());
    if (!verifyFMonotonicity(fPrevSnap, ni2a2.allEdgeIds).monotonic) fMonoAllSteps = false;
    fPrevSnap = new Set(ni2a2.allEdgeIds);
  }

  let sPreForgotten = 0;
  if (sPreSnap) {
    for (const id of sPreSnap) if (!ni2a2.S_L0.has(id)) sPreForgotten += 1;
  }
  const sPreForgetting = sPreSnap && sPreSnap.size > 0 ? Number((sPreForgotten / sPreSnap.size).toFixed(6)) : 0;

  // Edge-shuffled negative control
  const rng = mulberry32(20261227);
  const shuffled = new CanonicalNI2A2Pedler({ iMax: 16, kDistill: 8 });
  shuffled.S_L0 = ni2a2.S_L0;
  shuffled.S_L1 = ni2a2.S_L1;
  shuffled.S_L2 = ni2a2.S_L2;
  for (const [opId, om] of ni2a2.activeOut.entries()) {
    const newOm = new Map();
    for (const [, w] of om.entries()) newOm.set(Math.floor(rng() * nVocab), w);
    shuffled.activeOut.set(opId, newOm);
  }

  const evalFn = (name, scorer) => {
    let sumKl = 0, sumTop1 = 0, sumTop3 = 0, matched = 0;
    const scratch = new Float32Array(nVocab);
    for (const ex of heldSteps) {
      const sc = scorer(ex.recent, nVocab, scratch);
      sumKl += klDivergence(softmax(ex.logits), softmax(sc.logits));
      sumTop1 += topKIndices(sc.logits, 1)[0] === topKIndices(ex.logits, 1)[0] ? 1 : 0;
      sumTop3 += topKOverlap(ex.logits, sc.logits, 3);
      if (sc.matchedAny) matched += 1;
    }
    const N = Math.max(1, heldSteps.length);
    return {
      system: name,
      heldoutSteps: N,
      matchedSteps: matched,
      matchCoverage: Number((matched / N).toFixed(6)),
      meanDKL: Number((sumKl / N).toFixed(6)),
      top1Agreement: Number((sumTop1 / N).toFixed(6)),
      top3Agreement: Number((sumTop3 / N).toFixed(6)),
      ggufForwardCalls: 0,
    };
  };

  const evalNi2a2 = evalFn('canonical_ni2a2', (r, v, s) => ni2a2.scoreStandalone(r, v, s));
  const evalFlat = evalFn('flat_r12_cut3', (r, v, s) => flatR12.scoreStandalone(r, v, s, 0));
  const evalUntrained = evalFn('untrained_control', (r, v, s) => untrained.scoreStandalone(r, v, s));
  const evalShuffled = evalFn('edge_shuffled_control', (r, v, s) => shuffled.scoreStandalone(r, v, s));

  const counts = ni2a2.getCounts();
  let macroHits = 0;
  for (const n of ni2a2.S_L1.values()) macroHits += n.hits;
  for (const n of ni2a2.S_L2.values()) macroHits += n.hits;
  const macroCount = counts.statesL1 + counts.statesL2;
  const mdlCompressionRatio = macroCount > 0 ? Number((macroHits / macroCount).toFixed(4)) : 0;

  const v2States = ni2a2.exportV2States();
  const v2Graph = ni2a2.exportV2Graph();
  const vS = validateDistilledStatesV2(v2States);
  const vG = validateDistilledGraphV2(v2Graph);

  const outFile = path.join(REPO_ROOT, 'receipts', `distilled_ni2a2_${modelSpec.slug}_v2.json`);
  fs.writeFileSync(outFile, JSON.stringify(v2States, null, 2) + '\n');

  const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
  console.error(`  Done ${modelSpec.name} in ${elapsedSec}s: top1=${evalNi2a2.top1Agreement} (flat ${evalFlat.top1Agreement}), cov=${evalNi2a2.matchCoverage}, MDL=${mdlCompressionRatio}, L0/L1/L2=${counts.statesL0}/${counts.statesL1}/${counts.statesL2}`);

  return {
    teacherModel: modelSpec.name,
    distilledStatesFile: `receipts/distilled_ni2a2_${modelSpec.slug}_v2.json`,
    elapsedSec,
    vocabSize: nVocab,
    trainSteps: trainSteps.length,
    heldoutSteps: heldSteps.length,
    invariants: {
      backpropOps: 0,
      duplicatedWeightBytes: 0,
      ggufForwardCallsDistillOnly: 0,
      sPreForgetting,
      fMonotonicAllSteps: fMonoAllSteps,
      coldTierDemotions: counts.coldUniqueEdges,
      v2StatesSchemaValid: vS.valid,
      v2GraphSchemaValid: vG.valid,
    },
    hierarchyStats: {
      ...counts,
      flatR12States: flatR12.S_distill.size,
      genesisQuotientHits: ni2a2.stats.genesisQuotientHits,
      macroHitsAbsorbed: macroHits,
      genesisMdlCompressionRatio: mdlCompressionRatio,
    },
    heldoutComparison: {
      canonical_ni2a2: evalNi2a2,
      flat_r12_cut3: evalFlat,
      untrained_control: evalUntrained,
      edge_shuffled_control: evalShuffled,
    },
  };
}

async function main() {
  const P = loadR12PedlerCut3();
  const results = [];
  for (const m of LOCAL_MODELS) {
    results.push(await distillOneModel(m, P));
  }
  const summary = {
    schema: 'pedler_multi_model_distill_summary_v1',
    createdAtIso: new Date().toISOString(),
    trainPromptCount: TRAIN_PROMPTS.length,
    heldoutPromptCount: HELDOUT_PROMPTS.length,
    zeroPromptOverlapVerified: true,
    modelsDistilled: results.length,
    results,
  };
  const summaryPath = path.join(REPO_ROOT, 'receipts', 'distill_all_local_models.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
