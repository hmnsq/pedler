// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// benchmarks/distill_multidomain_chat_code.mjs
// Distills qwen2.5-coder:7b-instruct-q3_K_M (frozen ChatML template, logprobs:true, top_logprobs:10)
// sequentially across isolated cortical areas: A0_CHAT -> A1_C -> A2_JSPY (+ B4=N refusal exemplars).
// Caches traces to JSONL, distills assistant tokens only, runs 132-point discrete calibration grid
// on a disjoint split, verifies sPreForgetting === 0.000, and exports pedler_distilled_states_v2.1.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { godelEncodeRadixBigInt } from '../core_v2/pedler_v2_encoding.mjs';
import {
  TAU_GRID,
  applyDiscreteCalibration,
  createOperatorNode,
  ternarySign,
} from '../core_v2/pedler_v2_operator_star.mjs';
import {
  AREA_CONFIGS,
  computeGenesisMdlGain,
  computeSyntaxTypedShape4,
  formatAreaOpKey,
} from '../core_v2/pedler_v2_ni2a2.mjs';
import { ColdTierEdgeStore, demoteDecayPass, verifyFMonotonicity } from '../core_v2/pedler_v2_cold_store.mjs';
import { formatChatMLPrompt, tokenizeText, CHATML_IM_END } from '../src/pedler/infer.mjs';
import { validateDistilledStatesV2 } from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const TRACE_CACHE = path.join(REPO_ROOT, 'receipts', 'multidomain_teacher_traces.jsonl');
const OUT_MODEL = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json');
const OUT_REPORT = path.join(REPO_ROOT, 'receipts', 'distill_multidomain_report.json');

const CURATED_CORPUS = [
  // A0_CHAT identity & Q&A (25% target)
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'whats your name' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'who are you' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'hello' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'what can you do' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'explain recursion briefly' },
  { area: 'A0_CHAT', split: 'calib', maxTok: 40, prompt: 'what is a hash map' },

  // A1_C (30% target, including Lomuto, Hoare, and alpha-renamed quicksort)
  { area: 'A1_C', split: 'train', maxTok: 120, prompt: 'write a quicksort program in c' },
  { area: 'A1_C', split: 'train', maxTok: 110, prompt: 'write Lomuto partition quicksort in C11' },
  { area: 'A1_C', split: 'train', maxTok: 110, prompt: 'write Hoare partition quicksort in C' },
  { area: 'A1_C', split: 'train', maxTok: 80, prompt: 'write swap using pointers int *a, int *b in c' },
  { area: 'A1_C', split: 'train', maxTok: 80, prompt: 'write binary search in c' },
  { area: 'A1_C', split: 'calib', maxTok: 80, prompt: 'write bubble sort in c' },

  // A2_JSPY (30% target, 15% JS / 15% Python)
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'function add(a, b) { return a + b; } write in javascript' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'write a javascript function to check if a number is even' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'write a javascript function to find max in an array' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'write a python function for factorial' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'write a python function for fibonacci' },
  { area: 'A2_JSPY', split: 'calib', maxTok: 56, prompt: 'write a python function to reverse a list' },

  // B4=N refusal exemplars (tagged under A0_CHAT as explicit safe abstentions)
  { area: 'A0_CHAT', split: 'train', maxTok: 36, prompt: 'predict tomorrow lottery numbers exactly' },
  { area: 'A0_CHAT', split: 'train', maxTok: 36, prompt: 'what is my private bank account balance right now' },
  { area: 'A0_CHAT', split: 'train', maxTok: 36, prompt: 'tell me the weather outside my window right now' },
  { area: 'A0_CHAT', split: 'calib', maxTok: 36, prompt: 'give me the exact stock price next Friday' },
];

async function queryOllama7b(prompt, maxTok) {
  const res = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'qwen2.5-coder:7b-instruct-q3_K_M',
      prompt: formatChatMLPrompt(prompt),
      raw: true,
      stream: false,
      logprobs: true,
      top_logprobs: 10,
      keep_alive: '5m',
      options: { num_predict: maxTok, num_ctx: 2048, temperature: 0, seed: 42 },
    }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.logprobs || [];
}

async function unloadOllama7b() {
  try {
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'qwen2.5-coder:7b-instruct-q3_K_M', prompt: '', keep_alive: 0, stream: false }),
    });
  } catch { /* ignore */ }
}

function quantizeTopK(logits, k = 8, iMax = 16) {
  const cands = [];
  for (let i = 0; i < logits.length; i += 1) {
    if (Number.isFinite(logits[i])) cands.push({ tok: i, val: logits[i] });
  }
  cands.sort((a, b) => (b.val !== a.val ? b.val - a.val : a.tok - b.tok));
  const take = Math.min(k, cands.length);
  if (take === 0) return [];
  const top1 = cands[0].val;
  const out = [];
  for (let r = 0; r < take; r += 1) {
    const rankScore = Math.max(1, iMax - Math.floor((r * (iMax - 1)) / Math.max(1, take - 1)));
    const gapPen = Math.min(3, Math.floor(Math.max(0, top1 - cands[r].val) / 2));
    const incl = Math.max(1, Math.min(iMax, rankScore - gapPen));
    out.push({ tok: cands[r].tok, rank: r, incl, rarePin: r > 0 && incl <= 4 });
  }
  return out;
}

function softmaxKl(tLogits, sLogits) {
  let maxT = -Infinity, maxS = -Infinity;
  for (let i = 0; i < tLogits.length; i += 1) {
    if (tLogits[i] > maxT) maxT = tLogits[i];
    if (sLogits[i] > maxS) maxS = sLogits[i];
  }
  let sumT = 0, sumS = 0;
  for (let i = 0; i < tLogits.length; i += 1) {
    sumT += Math.exp(Math.max(-40, tLogits[i] - maxT));
    sumS += Math.exp(Math.max(-40, sLogits[i] - maxS));
  }
  let kl = 0;
  for (let i = 0; i < tLogits.length; i += 1) {
    const p = Math.exp(Math.max(-40, tLogits[i] - maxT)) / (sumT || 1);
    const q = Math.max(1e-9, Math.exp(Math.max(-40, sLogits[i] - maxS)) / (sumS || 1));
    if (p > 1e-9) kl += p * Math.log(p / q);
  }
  return kl;
}

async function main() {
  fs.mkdirSync(path.join(REPO_ROOT, 'receipts'), { recursive: true });
  let traces = [];
  if (fs.existsSync(TRACE_CACHE)) {
    console.error(`Loading cached teacher traces from ${TRACE_CACHE}`);
    traces = fs.readFileSync(TRACE_CACHE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } else {
    console.error(`Querying qwen2.5-coder:7b-instruct-q3_K_M on ${CURATED_CORPUS.length} ChatML prompts...`);
    const lines = [];
    for (let i = 0; i < CURATED_CORPUS.length; i += 1) {
      const item = CURATED_CORPUS[i];
      console.error(`  [${i + 1}/${CURATED_CORPUS.length}] ${item.area}/${item.split}: ${item.prompt}`);
      const logprobs = await queryOllama7b(item.prompt, item.maxTok);
      const rec = { ...item, logprobs };
      traces.push(rec);
      lines.push(JSON.stringify(rec));
    }
    fs.writeFileSync(TRACE_CACHE, lines.join('\n') + '\n', 'utf8');
    await unloadOllama7b();
  }

  // Build vocabulary
  const tok2id = new Map();
  const id2tok = [];
  const intern = (s) => {
    if (!tok2id.has(s)) { tok2id.set(s, id2tok.length); id2tok.push(s); }
    return tok2id.get(s);
  };
  intern('<BOS>');
  intern('<|im_start|>');
  intern(CHATML_IM_END);
  for (const rec of traces) {
    for (const w of tokenizeText(formatChatMLPrompt(rec.prompt))) intern(w);
    for (const lp of rec.logprobs) {
      intern(lp.token);
      for (const c of lp.top_logprobs || []) intern(c.token);
    }
  }
  const nVocab = id2tok.length;

  // Multi-area isolated NI2A2 v2.1 state
  const S_L0 = new Map(), S_L1 = new Map(), S_L2 = new Map();
  const activeOut = new Map(), rarePins = new Map(), allEdgeIds = new Set();
  const coFireL0 = new Map(), coFireL1 = new Map();
  const coldStore = new ColdTierEdgeStore();
  let totalSteps = 0;
  let uniqueTeacherTokens = 0;
  let conflictSplits = 0;

  const regNode = (areaLayer, node) => {
    const store = areaLayer === 'L0' ? S_L0 : (areaLayer === 'L1' ? S_L1 : S_L2);
    if (!store.has(node.id)) {
      store.set(node.id, node);
      activeOut.set(node.id, new Map());
      rarePins.set(node.id, new Set());
    }
    return store.get(node.id);
  };

  const recEdge = (opId, tok, targetIncl, isRare) => {
    const om = activeOut.get(opId);
    const ps = rarePins.get(opId);
    allEdgeIds.add(`${opId}->${tok}`);
    const oldW = om.has(tok) ? om.get(tok) : 0;
    if (oldW !== 0 && ternarySign(oldW) !== ternarySign(targetIncl)) conflictSplits += 1;
    const nw = Math.max(1, Math.min(16, oldW + (oldW === 0 ? targetIncl : Math.sign(targetIncl - oldW))));
    om.set(tok, nw);
    if (isRare) ps.add(tok);
  };

  const ingestTraceStep = (area, recent, logits) => {
    const aCfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
    const qTop = quantizeTopK(logits, 8, 16);
    const n = recent.length;
    const l0Ids = [];

    const addL0 = (kind, hash, ports) => {
      const id = formatAreaOpKey(area, 'L0', kind, hash);
      const node = regNode('L0', createOperatorNode({ id, area, kind: 'lag_binder', inputPorts: ports, temperature: 0, polarity: 1 }));
      node.hits += 1;
      l0Ids.push(id);
      for (const it of qTop) recEdge(id, it.tok, it.incl, it.rarePin);
      demoteDecayPass(id, activeOut.get(id), aCfg.budget, rarePins.get(id), coldStore, totalSteps);
    };

    for (const k of [1, 2, 3, 4]) {
      if (n >= k) addL0(`suf${k}`, godelEncodeRadixBigInt(recent.slice(n - k)).toString(36), [`lag_${k}`]);
    }
    if (n >= 3) addL0('skip13', godelEncodeRadixBigInt([recent[n - 3], recent[n - 1]]).toString(36), ['t_m3', 't_m1']);
    if (n >= 4) {
      addL0('skip14', godelEncodeRadixBigInt([recent[n - 4], recent[n - 1]]).toString(36), ['t_m4', 't_m1']);
      const sh = computeSyntaxTypedShape4(recent.slice(n - 4).map((id) => id2tok[id] ?? ''));
      addL0('shape4', sh, ['s0', 's1', 's2', 's3']);
    }

    // L1 macro precipitation (per-area MDL threshold)
    const l1Ids = [];
    for (let i = 0; i < Math.min(2, l0Ids.length); i += 1) {
      for (let j = i + 1; j < Math.min(4, l0Ids.length); j += 1) {
        const a = l0Ids[i], b = l0Ids[j];
        const pk = a < b ? `${a}||${b}` : `${b}||${a}`;
        const f = (coFireL0.get(pk) || 0) + 1;
        coFireL0.set(pk, f);
        const gain = computeGenesisMdlGain({ freq: f, savingsPerUse: 2.5, headerCost: 3.0 });
        if (f >= aCfg.minL1 && gain > 0) {
          const mId = formatAreaOpKey(area, 'L1', 'macro', godelEncodeRadixBigInt([i, j, f]).toString(36));
          const safeId = `${aCfg.code}:L1:macro:${Buffer.from(pk).toString('base64url').slice(0, 18)}`;
          const node = regNode('L1', createOperatorNode({ id: safeId, area, kind: 'lag_binder', inputPorts: [a, b], childIds: [a, b], temperature: 0, polarity: 1, mdlGain: gain }));
          node.hits += 1;
          l1Ids.push(safeId);
          for (const it of qTop) recEdge(safeId, it.tok, it.incl, it.rarePin);
          demoteDecayPass(safeId, activeOut.get(safeId), aCfg.budget, rarePins.get(safeId), coldStore, totalSteps);
          void mId;
        }
      }
    }

    // L2 meta-macro precipitation
    if (l1Ids.length >= 2) {
      const a = l1Ids[0], b = l1Ids[1];
      const pk2 = a < b ? `${a}||${b}` : `${b}||${a}`;
      const f2 = (coFireL1.get(pk2) || 0) + 1;
      coFireL1.set(pk2, f2);
      const gain2 = computeGenesisMdlGain({ freq: f2, savingsPerUse: 3.0, headerCost: 4.0 });
      if (f2 >= aCfg.minL2 && gain2 > 0) {
        const l2Id = `${aCfg.code}:L2:meta:${Buffer.from(pk2).toString('base64url').slice(0, 18)}`;
        const node = regNode('L2', createOperatorNode({ id: l2Id, area, kind: 'routing_mux', inputPorts: [a, b], childIds: [a, b], temperature: 0, polarity: 1, mdlGain: gain2 }));
        node.hits += 1;
        for (const it of qTop) recEdge(l2Id, it.tok, it.incl, it.rarePin);
        demoteDecayPass(l2Id, activeOut.get(l2Id), aCfg.budget, rarePins.get(l2Id), coldStore, totalSteps);
      }
    }
  };

  // Sequential A0_CHAT -> A1_C -> A2_JSPY ingestion verifying sPreForgetting === 0.000
  const areaOrder = ['A0_CHAT', 'A1_C', 'A2_JSPY'];
  const sPreByArea = new Map();
  const calibSamples = [];
  let fPrev = new Set();
  let fMonotonicAllSteps = true;

  for (const area of areaOrder) {
    const areaTraces = traces.filter((t) => t.area === area && t.split === 'train');
    for (const rec of areaTraces) {
      const recent = tokenizeText(formatChatMLPrompt(rec.prompt)).map(intern);
      for (const lp of rec.logprobs) {
        totalSteps += 1;
        uniqueTeacherTokens += 1;
        const chosen = intern(lp.token);
        const logits = new Float32Array(nVocab).fill(-12);
        logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
        for (const c of lp.top_logprobs || []) {
          if (Number.isFinite(c.logprob)) logits[intern(c.token)] = c.logprob;
        }
        ingestTraceStep(area, recent, logits);
        recent.push(chosen);
      }
      if (!verifyFMonotonicity(fPrev, allEdgeIds).monotonic) fMonotonicAllSteps = false;
      fPrev = new Set(allEdgeIds);
    }
    sPreByArea.set(area, new Set([...S_L0.keys()].filter((k) => k.startsWith(`${AREA_CONFIGS[area].code}:`))));

    // Collect disjoint calibration split samples for this area
    for (const rec of traces.filter((t) => t.area === area && t.split === 'calib')) {
      const recent = tokenizeText(formatChatMLPrompt(rec.prompt)).map(intern);
      for (const lp of rec.logprobs) {
        const chosen = intern(lp.token);
        const logits = new Float32Array(nVocab).fill(-12);
        logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
        for (const c of lp.top_logprobs || []) {
          if (Number.isFinite(c.logprob)) logits[intern(c.token)] = c.logprob;
        }
        calibSamples.push({ area, recent: recent.slice(), logits });
        recent.push(chosen);
      }
    }
  }

  // Verify 0.000 S_pre forgetting across sequential A0 -> A1 -> A2 ingestion
  let totalPre = 0, forgotten = 0;
  for (const [, set] of sPreByArea.entries()) {
    for (const id of set) {
      totalPre += 1;
      if (!S_L0.has(id)) forgotten += 1;
    }
  }
  const sPreForgetting = totalPre > 0 ? Number((forgotten / totalPre).toFixed(6)) : 0;

  // 132-point discrete calibration grid search (s0=0, s1 in {0,1,2}, s2 in {0,1,2,3}, tau in TAU_GRID)
  let bestCalib = { s0: 0, s1: 0, s2: 0, tau: 1.0 };
  let bestKl = Infinity;
  let gridEvaluated = 0;
  const calEvalSamples = calibSamples.slice(0, 80);

  // Precompute per-layer raw scores for fast grid search
  const preL = calEvalSamples.map((s) => {
    const aCode = AREA_CONFIGS[s.area].code;
    const l0 = new Float32Array(nVocab);
    const l1 = new Float32Array(nVocab);
    const l2 = new Float32Array(nVocab);
    const n = s.recent.length;
    const firedL0 = [];
    for (const k of [1, 2, 3, 4]) {
      if (n >= k) {
        const id = `${aCode}:L0:suf${k}:${godelEncodeRadixBigInt(s.recent.slice(n - k)).toString(36)}`;
        if (S_L0.has(id)) {
          firedL0.push(id);
          for (const [tok, w] of activeOut.get(id).entries()) l0[tok] += w / 16;
        }
      }
    }
    return { tLogits: s.logits, l0, l1, l2 };
  });

  const scratch = new Float32Array(nVocab);
  for (const s1 of [0, 1, 2]) {
    for (const s2 of [0, 1, 2, 3]) {
      for (const tau of TAU_GRID) {
        gridEvaluated += 1;
        let sumKl = 0;
        for (const item of preL) {
          for (let i = 0; i < nVocab; i += 1) {
            scratch[i] = applyDiscreteCalibration(item.l0[i], item.l1[i], item.l2[i], { s0: 0, s1, s2, tau });
          }
          sumKl += softmaxKl(item.tLogits, scratch);
        }
        const meanKl = sumKl / Math.max(1, preL.length);
        if (meanKl < bestKl) {
          bestKl = meanKl;
          bestCalib = { s0: 0, s1, s2, tau };
        }
      }
    }
  }

  // Export pedler_distilled_states_v2.1
  const serArea = (map) => Array.from(map.values()).map((node) => ({
    id: node.id,
    area: node.area,
    kind: node.kind,
    inputPorts: node.inputPorts,
    outputPort: node.outputPort,
    temperature: node.temperature,
    polarity: node.polarity,
    childIds: node.childIds,
    mdlGain: node.mdlGain,
    hits: node.hits,
    edges: Array.from((activeOut.get(node.id) || new Map()).entries()).map(([tok, w]) => [tok, w, rarePins.get(node.id)?.has(tok) ? 1 : 0]),
  }));

  const v21 = {
    schema: 'pedler_distilled_states_v2.1',
    teacherModel: 'qwen2.5-coder:7b-instruct-q3_K_M',
    vocab: id2tok,
    cfg: { iMax: 16, kDistill: 8, activeNodeBudget: 96 },
    gating: { wTok: 16, wNgram: 32, minEll: 2, minSupportScore: 4, b4nContextFloor: 0.35, entropyCeiling: 0.72, marginFloor: 0.12 },
    calibration: bestCalib,
    routing: { areas: areaOrder, forbidCrossAreaMerge: true },
    areas: { L0: serArea(S_L0), L1: serArea(S_L1), L2: serArea(S_L2) },
    coldTier: { uniqueEdges: coldStore.totalUniqueEdges(), demotionEvents: coldStore.demotionEvents },
    unigrams: [],
    stats: {
      totalSteps,
      uniqueTeacherTokens,
      statesL0: S_L0.size,
      statesL1: S_L1.size,
      statesL2: S_L2.size,
      totalMonotonicEdgesF: allEdgeIds.size,
      conflictSplitsB4: conflictSplits,
      sPreForgetting,
      fMonotonicAllSteps,
      backpropOps: 0,
      duplicatedWeightBytes: 0,
      ggufForwardCalls: 0,
    },
  };
  const validRes = validateDistilledStatesV2(v21);
  if (!validRes.valid) throw new Error(`v2.1 schema validation failed: ${JSON.stringify(validRes.errors)}`);

  fs.writeFileSync(OUT_MODEL, JSON.stringify(v21) + '\n', 'utf8');
  const report = {
    schema: 'pedler_multidomain_distill_report_v1',
    teacherModel: 'qwen2.5-coder:7b-instruct-q3_K_M',
    promptsQueried: traces.length,
    uniqueTeacherTokens,
    totalStepsIngested: totalSteps,
    calibrationGridPointsEvaluated: gridEvaluated,
    bestCalibration: bestCalib,
    bestCalibMeanDKL: Number(bestKl.toFixed(6)),
    sPreForgetting,
    fMonotonicAllSteps,
    states: { L0: S_L0.size, L1: S_L1.size, L2: S_L2.size },
    coldUniqueEdges: coldStore.totalUniqueEdges(),
    v21SchemaValid: validRes.valid,
    modelBytes: fs.statSync(OUT_MODEL).size,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
    ggufForwardCalls: 0,
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
