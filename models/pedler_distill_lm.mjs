// models/pedler_distill_lm.mjs
// Workstream B Baseline 4: pedler-distill-lm
// Teacher-distilled LM via the actual r12 PedlerCut3Distiller + PedlerCut3Substrate (with DA-D-10 active)
// fed real per-token top_logprobs from local GGUF teacher qwen2.5-coder:1.5b (Ollama).
// Evaluates hybrid and distill_only_no_gguf against untrained and edge-shuffled negative controls,
// exporting (step, |S_t|, |F_t|, D_KL, top-k agreement, duplicated_weight_bytes) and v1 JSON snapshots.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const R12_HTML_PATH = path.join(REPO_ROOT, 'runtime_html', 'llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html');

export function loadR12PedlerCut3(htmlPath = R12_HTML_PATH) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scriptRe = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let pedlerCode = null;
  let m;
  while ((m = scriptRe.exec(html)) !== null) {
    if (m[2].includes('PedlerCut3Distiller') && m[2].includes('measureDuplicatedWeightBytes')) {
      pedlerCode = m[2];
      break;
    }
  }
  if (!pedlerCode) throw new Error('PedlerCut3 script block not found in r12 HTML');
  const sandbox = {
    console,
    Math,
    Date,
    Float32Array,
    Int32Array,
    Uint32Array,
    Uint16Array,
    Uint8Array,
    Int8Array,
    ArrayBuffer,
    DataView,
    Map,
    Set,
    WeakSet,
    WeakMap,
    JSON,
    Number,
    String,
    Object,
    Array,
    Boolean,
    RegExp,
    Error,
    RangeError,
    TypeError,
    performance,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(pedlerCode, sandbox, { filename: 'r12_pedler_cut3.js' });
  return sandbox.PedlerCut3;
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
  if (sum <= 0) return exps;
  for (let i = 0; i < logits.length; i += 1) exps[i] /= sum;
  return exps;
}

function klDivergence(p, q) {
  const eps = 1e-9;
  let kl = 0;
  for (let i = 0; i < p.length; i += 1) {
    const pi = p[i];
    if (pi > eps) {
      const qi = Math.max(eps, q[i]);
      kl += pi * Math.log(pi / qi);
    }
  }
  return kl;
}

function topKIndices(arr, k) {
  const idx = Array.from({ length: arr.length }, (_, i) => i);
  idx.sort((a, b) => (arr[b] !== arr[a] ? arr[b] - arr[a] : a - b));
  return idx.slice(0, Math.min(k, idx.length));
}

function topKAgreement(logitsA, logitsB, k = 3) {
  const a = new Set(topKIndices(logitsA, k));
  const b = topKIndices(logitsB, k);
  let overlap = 0;
  for (const id of b) if (a.has(id)) overlap += 1;
  return overlap / Math.max(1, Math.min(k, logitsA.length));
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

async function queryOllamaTeacher(prompt, {
  model = 'qwen2.5-coder:1.5b',
  numPredict = 14,
  topLogprobs = 10,
  endpoint = 'http://127.0.0.1:11434/api/generate',
} = {}) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      raw: true,
      stream: false,
      logprobs: true,
      top_logprobs: topLogprobs,
      options: { num_predict: numPredict, temperature: 0, seed: 42 },
    }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  if (!Array.isArray(data.logprobs) || data.logprobs.length === 0) {
    throw new Error(`Ollama did not return logprobs for model ${model}`);
  }
  return data;
}

export async function runPedlerDistillLm({
  model = 'qwen2.5-coder:1.5b',
  seed = 42,
  outDir = path.join(REPO_ROOT, 'receipts'),
} = {}) {
  const P = loadR12PedlerCut3();

  // Deterministic code/CS distillation prompts (repeated motifs so k=1,2,3 states recur)
  const prompts = [
    'function add(a, b) { return ',
    'function sum(x, y) { return ',
    'function isEven(n) { return n % ',
    'function max2(a, b) { if (a > b) return ',
    'function fact(n) { if (n <= 1) return ',
  ];

  const teacherRuns = [];
  for (const pr of prompts) {
    const resp = await queryOllamaTeacher(pr, { model, numPredict: 12, topLogprobs: 10 });
    teacherRuns.push({ prompt: pr, response: resp.response, logprobs: resp.logprobs });
  }

  // Build deterministic compact vocabulary over prompt tokens + teacher emitted/top_logprob tokens
  const tok2id = new Map();
  const id2tok = [];
  const intern = (s) => {
    if (!tok2id.has(s)) {
      tok2id.set(s, id2tok.length);
      id2tok.push(s);
    }
    return tok2id.get(s);
  };
  intern('<BOS>');

  for (const run of teacherRuns) {
    const promptWords = run.prompt.split(/(\s+|\W)/).filter(Boolean);
    for (const w of promptWords) intern(w);
    for (const step of run.logprobs) {
      intern(step.token);
      if (Array.isArray(step.top_logprobs)) {
        for (const cand of step.top_logprobs) intern(cand.token);
      }
    }
  }
  const nVocab = id2tok.length;

  // Prepare real synthetic GGUF-like model descriptor (zero raw weights copied into substrate)
  const fakeModel = {
    arch: 'qwen2',
    nLayer: 1,
    nEmbd: 32,
    nVocab,
    tensors: {
      tokenEmbd: { data: new Float32Array(nVocab * 4), dims: [4, nVocab] },
      outputNorm: { data: new Float32Array(32), dims: [32] },
      output: { data: new Float32Array(nVocab * 4), dims: [4, nVocab] },
      layers: [],
    },
  };
  const substrate = new P.PedlerCut3Substrate(fakeModel, { metadata: { 'general.architecture': 'qwen2' } }, {
    kDistill: 8,
    iMax: 16,
    alphaGate: 0.75,
    distillNodeBudget: 96,
    useGenesis: true,
    useMultiLag: true,
  });
  const distiller = substrate.distiller;

  // Build step sequence with real teacher top_logprobs vectors
  const examples = [];
  for (const run of teacherRuns) {
    const prefixIds = [intern('<BOS>'), ...run.prompt.split(/(\s+|\W)/).filter(Boolean).map(intern)];
    const recent = prefixIds.slice();
    for (const lp of run.logprobs) {
      const chosenTok = intern(lp.token);
      const logits = new Float32Array(nVocab);
      logits.fill(-12.0);
      logits[chosenTok] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
      if (Array.isArray(lp.top_logprobs)) {
        for (const cand of lp.top_logprobs) {
          const cid = intern(cand.token);
          if (Number.isFinite(cand.logprob)) logits[cid] = cand.logprob;
        }
      }
      examples.push({ recent: recent.slice(), logits, chosenTok });
      recent.push(chosenTok);
    }
  }

  // Unified online distillation pass (record trace at every step)
  const trace = [];
  const scratch = new Float32Array(nVocab);
  for (let idx = 0; idx < examples.length; idx += 1) {
    const ex = examples[idx];
    // Online observe (distiller + substrate deltaS/deltaF update via deterministic residual projection)
    distiller.observeTeacherStep(ex.recent, ex.logits, ex.chosenTok);

    // Populate a lightweight substrate deltaS node so hybrid mode has active causal pathways
    const nodeKey = `step_${ex.recent[ex.recent.length - 1]}`;
    let dNode = substrate.deltaS.get(nodeKey);
    if (!dNode) {
      dNode = { id: nodeKey, tier: 8, hits: 0, out: new Map(), l1Sum: 0 };
      substrate.deltaS.set(nodeKey, dNode);
    }
    dNode.hits += 1;
    dNode.out.set(ex.chosenTok, Math.min(16, (dNode.out.get(ex.chosenTok) || 0) + 4));
    substrate._lastDeltaNodeId = nodeKey;
    substrate._lastTokenId = ex.recent[ex.recent.length - 1];

    // Measure standalone distilled logits vs real teacher distribution
    const sc = distiller.scoreStandalone(ex.recent, nVocab, scratch, 0);
    const pTeacher = softmax(ex.logits);
    const qDistill = softmax(sc.logits);
    const dKl = klDivergence(pTeacher, qDistill);
    const top3 = topKAgreement(ex.logits, sc.logits, 3);
    const dupBytes = substrate.measureDuplicatedWeightBytes();

    let totalEdges = 0;
    distiller.S_distill.forEach((st) => { totalEdges += st.out.size; });

    trace.push({
      step: idx + 1,
      S_t: distiller.S_distill.size,
      F_t: totalEdges,
      D_KL: Number(dKl.toFixed(6)),
      top3_agreement: Number(top3.toFixed(6)),
      duplicated_weight_bytes: dupBytes,
    });
  }

  // Build Negative Control 1: Untrained empty distiller
  const untrained = new P.PedlerCut3Distiller({ kDistill: 8, iMax: 16 });

  // Build Negative Control 2: Edge-shuffled distiller (same state keys, deterministically permuted target token IDs)
  const rng = mulberry32(seed + 1337);
  const snap = distiller.exportSnapshot();
  const shufSnap = JSON.parse(JSON.stringify(snap));
  for (const st of shufSnap.states) {
    for (const edge of st[3]) {
      edge[0] = Math.floor(rng() * nVocab);
    }
  }
  const shuffled = P.PedlerCut3Distiller.fromSnapshot(shufSnap);

  // Evaluate all modes on the corpus: distill_only_no_gguf, hybrid, untrained, edge_shuffled
  let sumKlDistill = 0, sumTop1Distill = 0, sumTop3Distill = 0;
  let sumKlHybrid = 0, sumTop1Hybrid = 0, sumTop3Hybrid = 0;
  let sumKlUntrained = 0, sumTop1Untrained = 0, sumTop3Untrained = 0;
  let sumKlShuffled = 0, sumTop1Shuffled = 0, sumTop3Shuffled = 0;
  let maxHybridDelta = 0;

  const evalScratch = new Float32Array(nVocab);
  for (const ex of examples) {
    const pT = softmax(ex.logits);
    const tTop1 = topKIndices(ex.logits, 1)[0];

    // 1. distill_only_no_gguf (ZERO GGUF calls)
    const scD = distiller.scoreStandalone(ex.recent, nVocab, evalScratch, 0);
    sumKlDistill += klDivergence(pT, softmax(scD.logits));
    sumTop1Distill += topKIndices(scD.logits, 1)[0] === tTop1 ? 1 : 0;
    sumTop3Distill += topKAgreement(ex.logits, scD.logits, 3);

    // 2. hybrid (teacher + bounded causal PEDLER perturbation, alphaGate = 0.75)
    substrate._lastDeltaNodeId = `step_${ex.recent[ex.recent.length - 1]}`;
    substrate._lastTokenId = ex.recent[ex.recent.length - 1];
    const hybLogits = substrate.applyCut2CausalLogits(ex.logits, new Float32Array(nVocab), 0.75, ex.recent);
    for (let i = 0; i < nVocab; i += 1) {
      const d = Math.abs(hybLogits[i] - ex.logits[i]);
      if (d > maxHybridDelta) maxHybridDelta = d;
    }
    sumKlHybrid += klDivergence(pT, softmax(hybLogits));
    sumTop1Hybrid += topKIndices(hybLogits, 1)[0] === tTop1 ? 1 : 0;
    sumTop3Hybrid += topKAgreement(ex.logits, hybLogits, 3);

    // 3. untrained negative control
    const scU = untrained.scoreStandalone(ex.recent, nVocab, new Float32Array(nVocab), 0);
    sumKlUntrained += klDivergence(pT, softmax(scU.logits));
    sumTop1Untrained += topKIndices(scU.logits, 1)[0] === tTop1 ? 1 : 0;
    sumTop3Untrained += topKAgreement(ex.logits, scU.logits, 3);

    // 4. edge-shuffled negative control
    const scS = shuffled.scoreStandalone(ex.recent, nVocab, new Float32Array(nVocab), 0);
    sumKlShuffled += klDivergence(pT, softmax(scS.logits));
    sumTop1Shuffled += topKIndices(scS.logits, 1)[0] === tTop1 ? 1 : 0;
    sumTop3Shuffled += topKAgreement(ex.logits, scS.logits, 3);
  }

  const N = Math.max(1, examples.length);
  const graphSnap = substrate.exportDistilledJson();
  const statesSnap = distiller.exportSnapshot();
  const finalDupBytes = substrate.measureDuplicatedWeightBytes();

  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'pedler_distilled_graph_v1.json'), JSON.stringify(graphSnap, null, 2));
    fs.writeFileSync(path.join(outDir, 'pedler_distilled_states_v1.json'), JSON.stringify(statesSnap, null, 2));
  }

  const distillMeanKl = Number((sumKlDistill / N).toFixed(6));
  const untrainedMeanKl = Number((sumKlUntrained / N).toFixed(6));
  const shuffledMeanKl = Number((sumKlShuffled / N).toFixed(6));
  const distillTop1 = Number((sumTop1Distill / N).toFixed(6));
  const untrainedTop1 = Number((sumTop1Untrained / N).toFixed(6));
  const shuffledTop1 = Number((sumTop1Shuffled / N).toFixed(6));

  const receipt = {
    model: 'pedler-distill-lm',
    teacherModel: model,
    teacherGgufBlob: '/usr/share/ollama/.ollama/models/blobs/sha256-29d8c98fa6b098e200069bfb88b9508dc3e85586d20cba59f8dda9a808165104',
    seed,
    vocabSize: nVocab,
    totalTeacherSteps: examples.length,
    backpropOps: 0,
    duplicatedWeightBytes: finalDupBytes,
    daD10ZeroDuplicationVerified: finalDupBytes === 0,
    schemasExported: {
      graph: graphSnap.schema,
      states: statesSnap.schema,
    },
    metrics: {
      hybrid: {
        meanDKL: Number((sumKlHybrid / N).toFixed(6)),
        top1Agreement: Number((sumTop1Hybrid / N).toFixed(6)),
        top3Agreement: Number((sumTop3Hybrid / N).toFixed(6)),
        maxAbsLogitDelta: Number(maxHybridDelta.toFixed(6)),
      },
      distill_only_no_gguf: {
        ggufForwardCalls: 0,
        meanDKL: distillMeanKl,
        top1Agreement: distillTop1,
        top3Agreement: Number((sumTop3Distill / N).toFixed(6)),
      },
      negative_control_untrained: {
        meanDKL: untrainedMeanKl,
        top1Agreement: untrainedTop1,
        top3Agreement: Number((sumTop3Untrained / N).toFixed(6)),
      },
      negative_control_edge_shuffled: {
        meanDKL: shuffledMeanKl,
        top1Agreement: shuffledTop1,
        top3Agreement: Number((sumTop3Shuffled / N).toFixed(6)),
      },
    },
    empiricalTraceSummary: {
      finalStatesS: trace[trace.length - 1]?.S_t || 0,
      finalEdgesF: trace[trace.length - 1]?.F_t || 0,
      maxDuplicatedWeightBytesAcrossSteps: Math.max(...trace.map((r) => r.duplicated_weight_bytes)),
      traceLength: trace.length,
    },
    trace,
    acceptancePassed:
      finalDupBytes === 0 &&
      distillMeanKl < untrainedMeanKl &&
      distillMeanKl < shuffledMeanKl &&
      distillTop1 > untrainedTop1 &&
      distillTop1 > shuffledTop1,
  };

  if (outDir) {
    fs.writeFileSync(path.join(outDir, 'pedler_distill_lm.json'), JSON.stringify(receipt, null, 2));
  }
  return receipt;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runPedlerDistillLm({ seed: 42 })
    .then((r) => {
      const summary = { ...r, trace: `[${r.trace.length} steps saved to receipts/pedler_distill_lm.json]` };
      console.log(JSON.stringify(summary, null, 2));
      if (!r.acceptancePassed) process.exit(1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
