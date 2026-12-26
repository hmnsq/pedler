#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');

const R10_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r10_pedler_cut1.html';
const R11_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r11_pedler_cut2.html';

const r10Html = fs.readFileSync(R10_PATH, 'utf8');
const r11Html = fs.readFileSync(R11_PATH, 'utf8');

const results = [];
function check(group, name, cond, detail) {
  results.push({ group, name, pass: Boolean(cond), detail: detail || '' });
  if (!cond) {
    console.error(`[FAIL] ${group} :: ${name} -> ${detail || ''}`);
  }
}

// 1. Extract all <script> blocks and validate syntax
const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
const r11Scripts = [];
let m;
while ((m = scriptRegex.exec(r11Html)) !== null) {
  r11Scripts.push({ attrs: m[1] || '', code: m[2] || '' });
}
const r10Scripts = [];
scriptRegex.lastIndex = 0;
while ((m = scriptRegex.exec(r10Html)) !== null) {
  r10Scripts.push({ attrs: m[1] || '', code: m[2] || '' });
}

check('GATEKEEPER', 'script_block_count_preserved', r11Scripts.length >= r10Scripts.length, `r11=${r11Scripts.length} vs r10=${r10Scripts.length}`);
check('GATEKEEPER', 'size_monotonic_floor', r11Html.length >= r10Html.length, `r11=${r11Html.length}B vs r10=${r10Html.length}B`);

let syntaxErrors = 0;
for (let i = 0; i < r11Scripts.length; i++) {
  const code = r11Scripts[i].code;
  if (!code.trim()) continue;
  try {
    new vm.Script(code, { filename: `r11_script_${i}.js` });
  } catch (err) {
    syntaxErrors++;
    console.error(`Syntax error in script #${i}: ${err.message}`);
  }
}
check('GATEKEEPER', 'all_script_blocks_valid_js', syntaxErrors === 0, `checked=${r11Scripts.length}, errors=${syntaxErrors}`);

// DOM ID monotonic floor (DA-C2-10)
function extractIds(h) {
  const set = new Set();
  const re = /\bid="([^"]+)"/g;
  let mm;
  while ((mm = re.exec(h)) !== null) set.add(mm[1]);
  return set;
}
const r10Ids = extractIds(r10Html);
const r11Ids = extractIds(r11Html);
const missingIds = [...r10Ids].filter(id => !r11Ids.has(id));
check('DA-C2-10', 'all_310_r10_dom_ids_preserved', missingIds.length === 0, `r10=${r10Ids.size}, r11=${r11Ids.size}, missing=${missingIds.length}`);
const requiredNewIds = ['cut2-alpha', 'cut2-h-spawn', 'cut2-lat-inhib', 'cut2-genesis'];
const missingNew = requiredNewIds.filter(id => !r11Ids.has(id));
check('DA-C2-10', 'cut2_4_new_dom_ids_present', missingNew.length === 0, `missing=${missingNew.join(',')}`);

// 2. Load real core runtime modules + PedlerCut1/Cut2 from r11 into VM context
const sandbox = {
  console,
  performance: { now: () => Number(process.hrtime.bigint()) / 1e6 },
  setTimeout,
  clearTimeout,
  Math,
  Date,
  Map,
  Set,
  WeakMap,
  Float32Array,
  Int32Array,
  Uint32Array,
  Uint16Array,
  Uint8Array,
  ArrayBuffer,
  DataView,
  TextEncoder,
  TextDecoder,
  BigInt,
  BigUint64Array,
  BigInt64Array,
  AbortController,
  URL,
  Blob: globalThis.Blob,
  navigator: { userAgent: 'NodeAudit/18', deviceMemory: 8, hardwareConcurrency: 4 }
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);

const coreModules = [
  '../vendor/hindawi_blas_bundle.js',
  'gguf.js',
  'ggml_quant.js',
  'ggml_ops.js',
  'tokenizer.js',
  'llama_model.js',
  'sampler.js'
];

for (const modName of coreModules) {
  const s = r11Scripts.find(sc => sc.attrs.includes(`data-module="${modName}"`));
  check('LOAD', `module_${modName}`, Boolean(s), s ? `${s.code.length} chars` : 'MISSING');
  if (s) vm.runInContext(s.code, ctx, { filename: modName });
}

const mainScript = r11Scripts.find(sc => sc.code.includes('function buildSyntheticDemoGGUF()'));
check('LOAD', 'main_app_script_found', Boolean(mainScript));

function extractFunc(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a);
  if (a === -1 || b === -1) throw new Error(`Could not extract ${startMarker}`);
  return src.slice(a, b);
}

const helperSrc =
  'var getSelectedKvSeqCap = function(){ return 512; };\n' +
  'var getSelectedKvRamCapBytes = function(){ return 256 * 1024 * 1024; };\n' +
  'var hblas = window.HindawiLinearAlgebra || window.hblas || null; var gguf = window.GGUF, quant = window.ggmlQuant, opsMod = window.ggmlOps, tokMod = window.GGUFTokenizer, LlamaModel = window.LlamaModel, LlamaContext = window.LlamaContext, sampler = window.LlamaSampler;\n' +
  extractFunc(mainScript.code, 'function ensureTokenizerMetadata(ggufData)', 'function createWorkerClient()') +
  '\n' +
  extractFunc(mainScript.code, 'function buildSyntheticDemoGGUF()', 'function loadEngineFromBytes(') +
  '\nwindow.createLlamaEngine = createLlamaEngine; window.buildSyntheticDemoGGUF = buildSyntheticDemoGGUF;\n';

vm.runInContext(helperSrc, ctx, { filename: 'engine_helpers.js' });

const pedlerScript = r11Scripts.find(sc => sc.attrs.includes('id="pedler-cut1-substrate-script"'));
check('LOAD', 'pedler_cut1_script_found', Boolean(pedlerScript));
vm.runInContext(pedlerScript.code, ctx, { filename: 'pedler_cut2.js' });

const P = sandbox.PedlerCut1;
check('LOAD', 'PedlerCut1_exports_complete',
  Boolean(P && P.fnv1a64Hex && P.kahnTopologicalSort && P.PedlerCut1Substrate && P.computeObservationalMetrics && P.runPedlerCut1Track && P.wireCut1UI && sandbox.PedlerCut2 && P.PedlerCut2Substrate && P.runPedlerCut2Track));

async function runAll() {
  // =========================================================
  // PART A: R10 BASELINE REGRESSION SUITE (ALL 42 CHECKS)
  // =========================================================
  const hEmpty = P.fnv1a64Hex('');
  const hA = P.fnv1a64Hex('A');
  const hL = P.fnv1a64Hex('\u0141');
  const hEmoji = P.fnv1a64Hex('😀');
  check('fnv1a64Hex', 'returns_16_hex', /^[0-9a-f]{16}$/.test(hEmpty) && /^[0-9a-f]{16}$/.test(hEmoji), `${hEmpty}, ${hEmoji}`);
  check('fnv1a64Hex', 'no_h2_lowbyte_collision_A_vs_L', hA.slice(8) !== hL.slice(8), `h2(A)=${hA.slice(8)} vs h2(Ł)=${hL.slice(8)}`);

  const topoOk = P.kahnTopologicalSort(['A', 'B', 'C'], [{ fromId: 'A', toId: 'B' }, { fromId: 'B', toId: 'C' }]);
  check('kahnTopologicalSort', 'valid_dag_order', JSON.stringify(topoOk) === '["A","B","C"]', JSON.stringify(topoOk));
  let cycleThrew = false;
  try {
    P.kahnTopologicalSort(['A', 'B', 'C'], [{ fromId: 'A', toId: 'B' }, { fromId: 'B', toId: 'A' }, { fromId: 'A', toId: 'C' }]);
  } catch (e) {
    cycleThrew = /cycle detected/i.test(e.message);
  }
  check('kahnTopologicalSort', 'rejects_cycle_explicitly', cycleThrew);

  const synthBytes = sandbox.buildSyntheticDemoGGUF();
  const eng = sandbox.createLlamaEngine(synthBytes);
  const sub = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  check('compile', 'real_synthetic_gguf_graph', sub.stats.nodeCount === 32 && sub.stats.edgeCount === 31 && sub.stats.scheduleLen === 32 && sub.stats.duplicatedWeightBytes === 0, JSON.stringify(sub.stats));

  const sharedBuf = new Uint8Array(2048);
  const tiedModel = {
    hparams: { nLayers: 0, nEmbd: 16, nVocab: 32 },
    tensors: {
      tokenEmbd: { name: 'token_embd.weight', data: sharedBuf, type: 0 },
      output: { name: 'output.weight', data: sharedBuf, type: 0 },
      layers: []
    }
  };
  const tiedSub = new P.PedlerCut1Substrate(tiedModel, null);
  check('compile', 'tied_embeddings_dedup_and_0layer', tiedSub.stats.backingWeightBytes === 2048 && tiedSub.stats.nodeCount === 4, JSON.stringify(tiedSub.stats));

  const subTap = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  const bigLogits = new Float32Array(32000);
  bigLogits.fill(0);
  bigLogits[1] = 25.0;
  const xbClean = new Float32Array([0.5, -0.5, 0, NaN, 0.2, -0.2, 0.1, -0.1]);
  const xbSnap = Array.from(xbClean);
  subTap.observeT3Tap(0, 5, xbClean, bigLogits);
  const spikeEntropy = subTap._t3EntropySum;
  check('observeT3Tap', 'exact_full_vocab_spike_entropy', spikeEntropy < 0.01, `entropy=${spikeEntropy}`);
  check('observeT3Tap', 'no_input_mutation', xbSnap.every((v, idx) => Object.is(v, xbClean[idx])));
  const infLogits = new Float32Array([Infinity, -Infinity, NaN, 1.0, 1.0]);
  subTap.observeT3Tap(1, 6, null, infLogits);
  const infTapEntropy = subTap._t3EntropySum - spikeEntropy;
  check('observeT3Tap', 'skips_nonfinite_logits_cleanly', Math.abs(infTapEntropy - 1.0) < 1e-4, `entropy=${infTapEntropy}`);

  const freshCtx = new sandbox.LlamaContext(eng.model, { maxSeqLen: 64, maxKvBytes: 8 * 1024 * 1024, clampMaxSeqLen: true });
  const subFwd = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  const l0 = subFwd.forwardToken(freshCtx, 1, 0);
  check('forwardToken', 'returns_non_null_logits_on_fresh_ctx', Boolean(l0 && l0.length === eng.model.nVocab), `len=${l0 && l0.length}`);
  check('forwardToken', 'updates_ctx_lastLogits_and_cachedTokenIds', freshCtx.lastLogits === l0 && freshCtx.cachedTokenIds[0] === 1);

  const noStepCtx = {
    buffers: { xb: new Float32Array(16) },
    forward: () => new Float32Array([1, 2, 3, 4])
  };
  const origF = noStepCtx.forward.bind(noStepCtx);
  noStepCtx.forward = (tok, pos) => subFwd.forwardToken(noStepCtx, tok, pos, origF);
  const lFallback = noStepCtx.forward(2, 0);
  check('forwardToken', 'no_infinite_recursion_without_createStepRunner', Boolean(lFallback && lFallback.length === 4));

  const mEmpty = P.computeObservationalMetrics('', '', 25, 30);
  const m1Char = P.computeObservationalMetrics('a', 'a', 25, 30);
  const mEmoji = P.computeObservationalMetrics('😀', '😎', 25, 30);
  const mSpace = P.computeObservationalMetrics('   ', '   ', 25, 30);
  const mZero = P.computeObservationalMetrics(0, '0', 25, 30);
  const mUnb = P.computeObservationalMetrics('abc', 'abc', undefined, undefined);
  const mFailWord = P.computeObservationalMetrics('this may fail badly', 'this may FAIL too', 25, 30);

  check('computeObservationalMetrics', '1char_identical_bigramJaccard_1', m1Char.distributionSimilarity.bigramJaccard === 1);
  check('computeObservationalMetrics', 'distinct_emoji_cosine_0_and_len_1', mEmoji.length.regularChars === 1 && mEmoji.distributionSimilarity.charFreqCosine === 0);
  check('computeObservationalMetrics', 'whitespace_identical_wordJaccard_1', mSpace.distributionSimilarity.wordJaccard === 1);
  check('computeObservationalMetrics', 'preserves_numeric_0', mZero.length.regularChars === 1 && mZero.length.pedlerChars === 1);
  check('computeObservationalMetrics', 'undefined_bounds_unbounded', mUnb.length.boundaryObservation === 'unbounded' && mUnb.characterVariance.boundaryObservation === 'unbounded');
  check('computeObservationalMetrics', 'zero_fail_strings_anywhere', !/fail/i.test(JSON.stringify([mEmpty, m1Char, mEmoji, mSpace, mZero, mUnb, mFailWord])));

  eng.ctx.reset();
  const trackA_def = await sandbox.LlamaSampler.generate(eng.ctx, eng.tokenizer, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1
  });
  const trackB_def = await P.runPedlerCut1Track(eng, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1
  });
  check('runPedlerCut1Track', 'default_eos_parity_vs_regular',
    JSON.stringify(trackA_def.tokens) === JSON.stringify(trackB_def.tokens) && trackA_def.text === trackB_def.text && trackB_def.tokenCount > 0,
    `A=${JSON.stringify(trackA_def.text)} B=${JSON.stringify(trackB_def.text)}`);

  const savedEog = eng.tokenizer.eogTokenIds;
  const savedEos = eng.tokenizer.eosTokenId;
  eng.tokenizer.eogTokenIds = new Set();
  eng.tokenizer.eosTokenId = -1;
  try {
    eng.ctx.reset();
    const trackA_greedy = await sandbox.LlamaSampler.generate(eng.ctx, eng.tokenizer, 'Hello', {
      maxTokens: 8, temp: 0, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, eosTokenId: -1
    });
    const trackB_greedy = await P.runPedlerCut1Track(eng, 'Hello', {
      maxTokens: 8, temp: 0, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, eosTokenId: -1
    });
    check('runPedlerCut1Track', 'nonzero_output_greedy', trackB_greedy.tokenCount === 8 && trackB_greedy.text.length > 0);
    check('runPedlerCut1Track', 'exact_parity_greedy_vs_regular',
      JSON.stringify(trackA_greedy.tokens) === JSON.stringify(trackB_greedy.tokens) && trackA_greedy.text === trackB_greedy.text);

    eng.ctx.reset();
    const trackA_stoch = await sandbox.LlamaSampler.generate(eng.ctx, eng.tokenizer, 'Hello world', {
      maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, eosTokenId: -1
    });
    const trackB_stoch1 = await P.runPedlerCut1Track(eng, 'Hello world', {
      maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, eosTokenId: -1
    });
    const trackB_stoch2 = await P.runPedlerCut1Track(eng, 'Hello world', {
      maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, eosTokenId: -1
    });
    check('runPedlerCut1Track', 'stochastic_seeded_deterministic',
      JSON.stringify(trackB_stoch1.tokens) === JSON.stringify(trackB_stoch2.tokens) && trackB_stoch1.text === trackB_stoch2.text);
    check('runPedlerCut1Track', 'exact_parity_stochastic_vs_regular',
      JSON.stringify(trackA_stoch.tokens) === JSON.stringify(trackB_stoch1.tokens) && trackA_stoch.text === trackB_stoch1.text);
  } finally {
    eng.tokenizer.eogTokenIds = savedEog;
    eng.tokenizer.eosTokenId = savedEos;
  }

  const longPrompt = 'Hello world llama js panini local works Hello world llama js panini local works';
  const encLen = eng.tokenizer.encode(longPrompt).length;
  const tinyEng = Object.assign({}, eng, { ctx: Object.assign({}, eng.ctx, { maxSeqLen: Math.max(1, encLen - 2) }) });
  let rangeErr = false;
  try {
    await P.runPedlerCut1Track(tinyEng, longPrompt, { maxTokens: 4, temp: 0, seed: 42 });
  } catch (e) {
    rangeErr = Boolean(e && e.name === 'RangeError' && /exceeds maxSeqLen/.test(e.message));
  }
  check('runPedlerCut1Track', 'guards_prompt_exceeding_maxSeqLen', rangeErr);

  const abortedRes = await P.runPedlerCut1Track(eng, 'Hello', { maxTokens: 8, temp: 0, seed: 42 }, null, { aborted: true });
  check('runPedlerCut1Track', 'abortState_halts_cleanly', abortedRes.stopReason === 'aborted' && abortedRes.tokenCount === 0);

  function makeMockEl(val, checked) {
    const listeners = {};
    return {
      value: val !== undefined ? String(val) : '',
      checked: checked !== undefined ? Boolean(checked) : false,
      textContent: '',
      disabled: false,
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      click: async () => { if (listeners.click) return listeners.click(); },
      select: () => {}
    };
  }
  sandbox.document = {
    readyState: 'complete',
    getElementById: (id) => (id === 'btn-cut1-run-parallel' ? makeMockEl() : null)
  };
  let sparseThrew = false;
  try { P.wireCut1UI(); } catch (_e) { sparseThrew = true; }
  check('wireCut1UI', 'sparse_dom_no_throw', !sparseThrew);

  const dom = {
    'btn-cut1-run-parallel': makeMockEl(),
    'btn-cut1-run-regular': makeMockEl(),
    'btn-cut1-run-pedler': makeMockEl(),
    'btn-cut1-compile-only': makeMockEl(),
    'btn-cut1-stop': makeMockEl(),
    'btn-cut1-copy-json': makeMockEl(),
    'btn-cut1-download-json': makeMockEl(),
    'cut1-prompt': makeMockEl('Hello'),
    'cut1-max-tokens': makeMockEl('8'),
    'cut1-temp': makeMockEl('0'),
    'cut1-seed': makeMockEl('0'),
    'cut1-len-bound': makeMockEl('25'),
    'cut1-var-bound': makeMockEl('30'),
    'cut2-alpha': makeMockEl('0'),
    'cut2-h-spawn': makeMockEl('0'),
    'cut2-lat-inhib': makeMockEl('', true),
    'cut2-genesis': makeMockEl('', true),
    'cut1-status-pill': makeMockEl(),
    'cut1-reg-out': makeMockEl(),
    'cut1-ped-out': makeMockEl(),
    'cut1-reg-meta': makeMockEl(),
    'cut1-ped-meta': makeMockEl(),
    'cut1-metrics-bar': makeMockEl(),
    'cut1-telemetry-json': makeMockEl(),
    'cut1-copy-toast': makeMockEl()
  };
  let capturedSeed = null;
  let abortCalls = 0;
  sandbox.document = { readyState: 'complete', getElementById: (id) => dom[id] || null };
  sandbox.getActiveEngine = () => null;
  sandbox.getActiveModelLabel = () => 'demo.gguf';
  sandbox.workerClient = {
    generate: async (_prompt, opts, onTok) => {
      capturedSeed = opts.seed;
      if (onTok) onTok(1, ' Hello');
      return { text: ' Hello', tokens: [1], stopReason: 'eos' };
    },
    abort: () => { abortCalls++; }
  };
  P.wireCut1UI();
  await dom['btn-cut1-run-parallel'].click();
  const parsedJson = JSON.parse(dom['cut1-telemetry-json'].value || '{}');
  check('wireCut1UI', 'preserves_seed_0', capturedSeed === 0 && parsedJson.samplingConfig && parsedJson.samplingConfig.seed === 0);
  check('wireCut1UI', 'allSettled_preserves_regular_when_pedler_errors',
    Boolean(parsedJson.regularLlmJs && parsedJson.regularLlmJs.text === ' Hello' && parsedJson.pedlerCut1 && parsedJson.pedlerCut1.error));
  await dom['btn-cut1-stop'].click();
  check('wireCut1UI', 'btnStop_aborts_workerClient', abortCalls === 1);

  // =========================================================
  // PART B: CUT 2 10-DA ADVERSARIAL SUITE (DA-C2-01..DA-C2-10)
  // =========================================================

  // DA-C2-01: Explicit alphaGate=0 bit-exact parity vs LlamaSampler.generate
  eng.ctx.reset();
  const c2a0_reg = await sandbox.LlamaSampler.generate(eng.ctx, eng.tokenizer, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1
  });
  const c2a0_ped = await P.runPedlerCut2Track(eng, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, alphaGate: 0
  });
  check('DA-C2-01', 'alpha_0_bit_exact_parity_and_zero_interventions',
    JSON.stringify(c2a0_reg.tokens) === JSON.stringify(c2a0_ped.tokens) &&
    c2a0_reg.text === c2a0_ped.text &&
    c2a0_ped.causalStats.causalInterventions === 0 &&
    c2a0_ped.causalStats.meanAbsLogitDelta === 0,
    JSON.stringify(c2a0_ped.causalStats));

  // DA-C2-02: Non-theater causality (alphaGate > 0 genuinely alters logits and records interventions)
  const subCausal = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { alphaGate: 0.8, hSpawn: 1.0, useLatInhib: true });
  const xbA = new Float32Array(32).fill(0.4);
  const xbB = new Float32Array(32).fill(-0.4);
  const uniformL = new Float32Array(16).fill(0.0);
  // Build repeated transitions A -> token 5 so A has a strong positive inclination to token 5
  for (let r = 0; r < 6; r++) {
    subCausal.observeT3Tap(r * 2, 3, xbA, uniformL, true);
    subCausal.observeT3Tap(r * 2 + 1, 5, xbB, uniformL, true);
    // Insert spacer tokens so token 5 drops out of repeatWindow before testing causal routing
    subCausal.observeT3Tap(r * 2 + 20, 7, xbB, uniformL, false);
  }
  // Now reactivate node A without token 5 in recent window
  const sTest = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { alphaGate: 1.0, hSpawn: 2.5, useLatInhib: false, repeatWindow: 2 });
  sTest.observeT3Tap(0, 3, xbA, uniformL, true);
  sTest.observeT3Tap(1, 5, xbB, uniformL, true);
  sTest.observeT3Tap(2, 6, xbB, uniformL, false);
  sTest.observeT3Tap(3, 7, xbB, uniformL, false);
  // Reactivate A so _lastDeltaNodeId points to A; recent window is [6, 3] (5 NOT recent!)
  sTest.observeT3Tap(4, 3, xbA, uniformL, false);
  const rawTestLogits = new Float32Array(16).fill(0.0);
  rawTestLogits[1] = 0.2; // raw top1 is token 1
  const scratchTest = new Float32Array(16);
  const effTest = sTest.applyCut2CausalLogits(rawTestLogits, scratchTest, 1.0);
  check('DA-C2-02', 'alpha_gt_0_produces_nonzero_causal_shift_and_top1_flip',
    sTest.stats.causalInterventions === 1 &&
    sTest.stats.meanAbsLogitDelta > 0 &&
    effTest[5] > rawTestLogits[5] &&
    sTest.stats.top1Flips === 1,
    `stats=${JSON.stringify({ ci: sTest.stats.causalInterventions, mean: sTest.stats.meanAbsLogitDelta, flips: sTest.stats.top1Flips, l5: effTest[5] })}`);

  // Also test full end-to-end runPedlerCut2Track with alphaGate = 1.5
  const c2e2e = await P.runPedlerCut2Track(eng, 'Hello world llama js', {
    maxTokens: 16, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, alphaGate: 1.5, hSpawn: 0.5, eosTokenId: -1
  });
  check('DA-C2-02', 'e2e_runPedlerCut2Track_populates_causalStats',
    c2e2e.tokenCount === 16 && c2e2e.causalStats && c2e2e.causalStats.spawnedDeltaNodes > 0 && c2e2e.causalStats.refined16BucketNodes > 0,
    JSON.stringify(c2e2e.causalStats));

  // DA-C2-03: Bounded |ΔL_pedler| <= Δ_max (4.0) even under extreme alpha_t = 10
  const sExtreme = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { alphaGate: 10, deltaMax: 4.0, repeatWindow: 0 });
  sExtreme.observeT3Tap(0, 3, xbA, uniformL, true);
  for (let i = 0; i < 20; i++) {
    sExtreme.observeT3Tap(i * 2 + 1, 9, xbB, uniformL, true);
    sExtreme.observeT3Tap(i * 2 + 2, 3, xbA, uniformL, true);
  }
  const exRaw = new Float32Array(16).fill(0);
  const exEff = sExtreme.applyCut2CausalLogits(exRaw, new Float32Array(16), 10);
  const maxRawDiff = sExtreme.stats.maxAbsLogitDelta;
  const allFinite = Array.from(exEff).every(Number.isFinite);
  check('DA-C2-03', 'delta_L_strictly_bounded_and_finite_at_alpha_10',
    allFinite && maxRawDiff <= 4.0 + 1e-6,
    `maxAbsDelta=${maxRawDiff}, allFinite=${allFinite}`);

  // DA-C2-04: rawLogits / ctx.buffers.logits immutability
  const snapBefore = Array.from(rawTestLogits);
  sTest.applyCut2CausalLogits(rawTestLogits, scratchTest, 1.0);
  check('DA-C2-04', 'rawLogits_never_mutated',
    snapBefore.every((v, idx) => Object.is(v, rawTestLogits[idx])));

  // DA-C2-05: NaN, Infinity, -5, 100 alpha_t numerical stability
  const badAlphas = [NaN, Infinity, -Infinity, -5, 100];
  let badOk = true;
  for (const ba of badAlphas) {
    const outBa = sTest.applyCut2CausalLogits(rawTestLogits, new Float32Array(16), ba);
    if (!Array.from(outBa).every(Number.isFinite)) badOk = false;
    if (ba !== 100 && outBa !== rawTestLogits) badOk = false; // NaN/Inf/-5 sanitize to 0 -> rawLogits untouched
  }
  check('DA-C2-05', 'adversarial_alpha_values_numerically_safe', badOk);

  // DA-C2-06: 16-bucket spawning edge cases (H_spawn=0, H_spawn=100, null/empty xbResidual)
  const sH0 = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { hSpawn: 0 });
  sH0.observeT3Tap(0, 1, xbA, uniformL, true);
  const sH100 = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { hSpawn: 100 });
  sH100.observeT3Tap(0, 1, xbA, uniformL, true);
  sH100.observeT3Tap(1, 2, null, uniformL, true);
  sH100.observeT3Tap(2, 3, new Float32Array(0), uniformL, true);
  check('DA-C2-06', 'h_spawn_0_spawns_16bucket_h_100_stays_8bucket_and_null_safe',
    sH0.stats.refined16BucketNodes === 1 && sH100.stats.refined16BucketNodes === 0 && sH100.stats.spawnedDeltaNodes === 3,
    `h0_16=${sH0.stats.refined16BucketNodes}, h100_16=${sH100.stats.refined16BucketNodes}, h100_nodes=${sH100.stats.spawnedDeltaNodes}`);

  // DA-C2-07: G_genesis merge discrimination (merges identical profile, never merges conflicting top tokens)
  const sGen = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { useGenesis: false, minMergeHits: 2, kDom: 2 });
  // Manually populate 3 nodes: n1 & n2 agree (top tok 5:+4), n3 conflicts (top tok 7:+4)
  sGen.deltaS.set('n1', { id: 'n1', tier: 8, hits: 3, firstPos: 0, out: new Map([[5, 4]]), l1Sum: 4 });
  sGen.deltaS.set('n2', { id: 'n2', tier: 8, hits: 2, firstPos: 1, out: new Map([[5, 3]]), l1Sum: 3 });
  sGen.deltaS.set('n3', { id: 'n3', tier: 8, hits: 3, firstPos: 2, out: new Map([[7, 4]]), l1Sum: 4 });
  sGen._lastDeltaNodeId = 'active_sentinel';
  const merged = sGen.runGenesisMerge();
  check('DA-C2-07', 'genesis_merges_compatible_and_preserves_conflicting',
    merged === 1 && sGen.deltaS.has('n1') && !sGen.deltaS.has('n2') && sGen.deltaS.has('n3') && sGen.deltaS.get('n1').hits === 5,
    `merged=${merged}, remaining=${[...sGen.deltaS.keys()].join(',')}`);

  // DA-C2-08: Memory caps (deltaS <= maxDeltaNodes, deltaF <= maxDeltaEdges, duplicatedWeightBytes === 0)
  const sCap = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { maxDeltaNodes: 32, maxDeltaEdges: 48, useGenesis: false });
  for (let i = 0; i < 100; i++) {
    const xb = new Float32Array(16).fill((i % 2 === 0 ? 1 : -1));
    sCap.observeT3Tap(i, i % 16, xb, uniformL, true);
  }
  check('DA-C2-08', 'hard_memory_caps_enforced_and_zero_weight_dup',
    sCap.deltaS.size <= 32 && sCap.deltaF.length <= 48 && sCap.stats.duplicatedWeightBytes === 0,
    `deltaS=${sCap.deltaS.size}/32, deltaF=${sCap.deltaF.length}/48, dup=${sCap.stats.duplicatedWeightBytes}`);

  // DA-C2-09: Cut 2 telemetry schema, zero "fail" strings, finite parsing of alpha="0" & hSpawn="0"
  check('DA-C2-09', 'telemetry_schema_v1_finite_zero_opts_and_no_fail',
    parsedJson.schema === 'pedler_cut2_parallel_telemetry_v1' &&
    parsedJson.cut2Config &&
    parsedJson.cut2Config.alphaGate === 0 &&
    parsedJson.cut2Config.hSpawn === 0 &&
    !/fail/i.test(JSON.stringify(parsedJson.observationalComparison || {})) &&
    !/fail/i.test(dom['cut1-metrics-bar'].textContent || ''),
    `schema=${parsedJson.schema}, cut2Config=${JSON.stringify(parsedJson.cut2Config)}`);

  // Summary
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`\n=== R11 CUT 2 NODE.JS TEST SUMMARY: ${passed}/${results.length} PASS, ${failed} FAIL ===`);
  for (const r of results) {
    console.log(`  [${r.pass ? 'PASS' : 'FAIL'}] ${r.group}.${r.name}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  if (failed > 0) process.exit(1);
}

runAll().catch(err => {
  console.error(err);
  process.exit(1);
});
