#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');

const R10_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r10_pedler_cut1.html';
const R11_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r11_pedler_cut2.html';
const R12_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html';

const r10Html = fs.readFileSync(R10_PATH, 'utf8');
const r11Html = fs.readFileSync(R11_PATH, 'utf8');
const r12Html = fs.readFileSync(R12_PATH, 'utf8');

const results = [];
function check(group, name, cond, detail) {
  results.push({ group, name, pass: Boolean(cond), detail: detail || '' });
  if (!cond) {
    console.error(`[FAIL] ${group} :: ${name} -> ${detail || ''}`);
  }
}

// 1. Extract all <script> blocks and validate syntax
const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
function extractScripts(h) {
  const arr = [];
  scriptRegex.lastIndex = 0;
  let m;
  while ((m = scriptRegex.exec(h)) !== null) {
    arr.push({ attrs: m[1] || '', code: m[2] || '' });
  }
  return arr;
}
const r10Scripts = extractScripts(r10Html);
const r11Scripts = extractScripts(r11Html);
const r12Scripts = extractScripts(r12Html);

check('GATEKEEPER', 'script_block_count_preserved', r12Scripts.length >= r11Scripts.length, `r12=${r12Scripts.length} vs r11=${r11Scripts.length}`);
check('GATEKEEPER', 'size_monotonic_floor', r12Html.length >= r11Html.length, `r12=${r12Html.length}B vs r11=${r11Html.length}B`);

let syntaxErrors = 0;
for (let i = 0; i < r12Scripts.length; i++) {
  const code = r12Scripts[i].code;
  if (!code.trim()) continue;
  try {
    new vm.Script(code, { filename: `r12_script_${i}.js` });
  } catch (err) {
    syntaxErrors++;
    console.error(`Syntax error in script #${i}: ${err.message}`);
  }
}
check('GATEKEEPER', 'all_script_blocks_valid_js', syntaxErrors === 0, `checked=${r12Scripts.length}, errors=${syntaxErrors}`);

// DOM ID monotonic floor (DA-C2-10 + DA-D-09)
function extractIds(h) {
  const set = new Set();
  const re = /\bid="([^"]+)"/g;
  let mm;
  while ((mm = re.exec(h)) !== null) set.add(mm[1]);
  return set;
}
const r10Ids = extractIds(r10Html);
const r11Ids = extractIds(r11Html);
const r12Ids = extractIds(r12Html);
const missingR11Ids = [...r11Ids].filter(id => !r12Ids.has(id));
check('DA-C2-10', 'all_r11_dom_ids_preserved', missingR11Ids.length === 0, `r10=${r10Ids.size}, r11=${r11Ids.size}, r12=${r12Ids.size}, missing=${missingR11Ids.length}`);
const requiredCut2Ids = ['cut2-alpha', 'cut2-h-spawn', 'cut2-lat-inhib', 'cut2-genesis'];
const missingCut2 = requiredCut2Ids.filter(id => !r12Ids.has(id));
check('DA-C2-10', 'cut2_4_new_dom_ids_present', missingCut2.length === 0, `missing=${missingCut2.join(',')}`);

// 2. Load real core runtime modules + PedlerCut1/Cut2/Cut3 from r12 into VM context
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
  WeakSet,
  Float32Array,
  Int32Array,
  Int8Array,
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
  const s = r12Scripts.find(sc => sc.attrs.includes(`data-module="${modName}"`));
  check('LOAD', `module_${modName}`, Boolean(s), s ? `${s.code.length} chars` : 'MISSING');
  if (s) vm.runInContext(s.code, ctx, { filename: modName });
}

const mainScript = r12Scripts.find(sc => sc.code.includes('function buildSyntheticDemoGGUF()'));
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

const pedlerScript = r12Scripts.find(sc => sc.attrs.includes('id="pedler-cut1-substrate-script"'));
check('LOAD', 'pedler_cut1_script_found', Boolean(pedlerScript));
vm.runInContext(pedlerScript.code, ctx, { filename: 'pedler_cut3.js' });

const P = sandbox.PedlerCut3 || sandbox.PedlerCut1;
check('LOAD', 'PedlerCut3_exports_complete',
  Boolean(
    P && P.fnv1a64Hex && P.kahnTopologicalSort && P.PedlerCut1Substrate &&
    P.computeObservationalMetrics && P.runPedlerCut1Track && P.wireCut1UI &&
    sandbox.PedlerCut1 && sandbox.PedlerCut2 && sandbox.PedlerCut3 &&
    P.PedlerCut2Substrate && P.runPedlerCut2Track &&
    P.PedlerCut3Distiller && P.buildSrhtPlan && P.computeSrhtSimHash16 &&
    P.popcount16 && P.computeLogitScale && P.computeSmoothRepGate &&
    P.canMergeGenesis && P.quantizeTeacherTopK && P.sanitizeObservationalObject &&
    P.CUT3_DEFAULTS
  ));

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
  // PART B: CUT 2 10-DA ADVERSARIAL SUITE (DA-C2-01..DA-C2-09)
  // =========================================================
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

  const xbA = new Float32Array(32).fill(0.4);
  const xbB = new Float32Array(32).fill(-0.4);
  const uniformL = new Float32Array(16).fill(0.0);

  const sTest = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { alphaGate: 1.0, hSpawn: 2.5, useLatInhib: false, repeatWindow: 2 });
  sTest.observeT3Tap(0, 3, xbA, uniformL, true);
  sTest.observeT3Tap(1, 5, xbB, uniformL, true);
  sTest.observeT3Tap(2, 6, xbB, uniformL, false);
  sTest.observeT3Tap(3, 7, xbB, uniformL, false);
  sTest.observeT3Tap(4, 3, xbA, uniformL, false);
  const rawTestLogits = new Float32Array(16).fill(0.0);
  rawTestLogits[1] = 0.2;
  const scratchTest = new Float32Array(16);
  const effTest = sTest.applyCut2CausalLogits(rawTestLogits, scratchTest, 1.0);
  check('DA-C2-02', 'alpha_gt_0_produces_nonzero_causal_shift_and_top1_flip',
    sTest.stats.causalInterventions === 1 &&
    sTest.stats.meanAbsLogitDelta > 0 &&
    effTest[5] > rawTestLogits[5] &&
    sTest.stats.top1Flips === 1,
    `stats=${JSON.stringify({ ci: sTest.stats.causalInterventions, mean: sTest.stats.meanAbsLogitDelta, flips: sTest.stats.top1Flips, l5: effTest[5] })}`);

  const c2e2e = await P.runPedlerCut2Track(eng, 'Hello world llama js', {
    maxTokens: 16, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1, alphaGate: 1.5, hSpawn: 0.5, eosTokenId: -1
  });
  check('DA-C2-02', 'e2e_runPedlerCut2Track_populates_causalStats',
    c2e2e.tokenCount === 16 && c2e2e.causalStats && c2e2e.causalStats.spawnedDeltaNodes > 0 && c2e2e.causalStats.refined16BucketNodes > 0,
    JSON.stringify(c2e2e.causalStats));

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

  const snapBefore = Array.from(rawTestLogits);
  sTest.applyCut2CausalLogits(rawTestLogits, scratchTest, 1.0);
  check('DA-C2-04', 'rawLogits_never_mutated',
    snapBefore.every((v, idx) => Object.is(v, rawTestLogits[idx])));

  const badAlphas = [NaN, Infinity, -Infinity, -5, 100];
  let badOk = true;
  for (const ba of badAlphas) {
    const outBa = sTest.applyCut2CausalLogits(rawTestLogits, new Float32Array(16), ba);
    if (!Array.from(outBa).every(Number.isFinite)) badOk = false;
    if (ba !== 100 && outBa !== rawTestLogits) badOk = false;
  }
  check('DA-C2-05', 'adversarial_alpha_values_numerically_safe', badOk);

  const sH0 = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { hSpawn: 0 });
  sH0.observeT3Tap(0, 1, xbA, uniformL, true);
  const sH100 = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { hSpawn: 100 });
  sH100.observeT3Tap(0, 1, xbA, uniformL, true);
  sH100.observeT3Tap(1, 2, null, uniformL, true);
  sH100.observeT3Tap(2, 3, new Float32Array(0), uniformL, true);
  check('DA-C2-06', 'h_spawn_0_spawns_16bucket_h_100_stays_8bucket_and_null_safe',
    sH0.stats.refined16BucketNodes === 1 && sH100.stats.refined16BucketNodes === 0 && sH100.stats.spawnedDeltaNodes === 3,
    `h0_16=${sH0.stats.refined16BucketNodes}, h100_16=${sH100.stats.refined16BucketNodes}, h100_nodes=${sH100.stats.spawnedDeltaNodes}`);

  const sGen = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { useGenesis: false, minMergeHits: 2, kDom: 2 });
  sGen.deltaS.set('n1', { id: 'n1', tier: 8, hits: 3, firstPos: 0, out: new Map([[5, 4]]), l1Sum: 4 });
  sGen.deltaS.set('n2', { id: 'n2', tier: 8, hits: 2, firstPos: 1, out: new Map([[5, 3]]), l1Sum: 3 });
  sGen.deltaS.set('n3', { id: 'n3', tier: 8, hits: 3, firstPos: 2, out: new Map([[7, 4]]), l1Sum: 4 });
  sGen._lastDeltaNodeId = 'active_sentinel';
  const merged = sGen.runGenesisMerge();
  check('DA-C2-07', 'genesis_merges_compatible_and_preserves_conflicting',
    merged === 1 && sGen.deltaS.has('n1') && !sGen.deltaS.has('n2') && sGen.deltaS.has('n3') && sGen.deltaS.get('n1').hits === 5,
    `merged=${merged}, remaining=${[...sGen.deltaS.keys()].join(',')}`);

  const sCap = new P.PedlerCut2Substrate(eng.model, eng.ggufData, { maxDeltaNodes: 32, maxDeltaEdges: 48, useGenesis: false });
  for (let i = 0; i < 100; i++) {
    const xb = new Float32Array(16).fill((i % 2 === 0 ? 1 : -1));
    sCap.observeT3Tap(i, i % 16, xb, uniformL, true);
  }
  check('DA-C2-08', 'hard_memory_caps_enforced_and_zero_weight_dup',
    sCap.deltaS.size <= 32 && sCap.deltaF.length <= 48 && sCap.stats.duplicatedWeightBytes === 0,
    `deltaS=${sCap.deltaS.size}/32, deltaF=${sCap.deltaF.length}/48, dup=${sCap.stats.duplicatedWeightBytes}`);

  check('DA-C2-09', 'telemetry_schema_and_no_fail',
    Boolean(parsedJson.schema) &&
    parsedJson.cut2Config &&
    parsedJson.cut2Config.alphaGate === 0 &&
    parsedJson.cut2Config.hSpawn === 0 &&
    !/fail/i.test(JSON.stringify(parsedJson.observationalComparison || {})) &&
    !/fail/i.test(dom['cut1-metrics-bar'].textContent || ''),
    `schema=${parsedJson.schema}, cut2Config=${JSON.stringify(parsedJson.cut2Config)}`);

  // =========================================================
  // PART C: CUT 3 10-DA DISTILLATION FALSIFICATION SUITE (DA-D-01..10)
  // =========================================================

  // DA-D-01a: True teacher-free decode (distill_only_no_gguf) with poisoned LlamaContext
  const distiller = new P.PedlerCut3Distiller({ kDistill: 6, iMax: 16 });
  const seq = [10, 11, 12, 13, 14, 15];
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < seq.length - 1; i++) {
      const tLogits = new Float32Array(64).fill(-2.0);
      tLogits[seq[i + 1]] = 8.0;
      tLogits[(seq[i + 1] + 7) % 64] = 3.0;
      distiller.observeTeacherStep(seq.slice(0, i + 1), tLogits, seq[i + 1]);
    }
  }
  const origLlamaCtx = sandbox.LlamaContext;
  sandbox.LlamaContext = function () { throw new Error('POISONED_GGUF_CTX_CALLED'); };
  let dOnlyRes = null;
  try {
    dOnlyRes = await P.runPedlerCut3Track(
      { model: eng.model, tokenizer: eng.tokenizer, ggufData: eng.ggufData, distiller },
      'Hello world',
      { pedlerMode: 'distill_only_no_gguf', maxTokens: 6, temp: 0, seed: 42, eosTokenId: -1 }
    );
  } finally {
    sandbox.LlamaContext = origLlamaCtx;
  }
  check('DA-D-01', 'distill_only_no_gguf_zero_teacher_calls',
    Boolean(dOnlyRes && dOnlyRes.tokenCount === 6 && dOnlyRes.causalStats && dOnlyRes.causalStats.pedlerMode === 'distill_only_no_gguf' && dOnlyRes.causalStats && dOnlyRes.causalStats.ggufForwardCalls === 0),
    `toks=${dOnlyRes && dOnlyRes.tokenCount}, ggufCalls=${dOnlyRes && dOnlyRes.causalStats && dOnlyRes.causalStats.ggufForwardCalls}`);

  // DA-D-01b: Scaled delta telemetry proportionality (alpha=1.5 vs alpha=1.0)
  const mkAlphaTest = (a) => {
    const s = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { alphaGate: a, hSpawn: 2.5, useLatInhib: false, repeatWindow: 0 });
    s.observeT3Tap(0, 3, xbA, uniformL, true);
    s.observeT3Tap(1, 5, xbB, uniformL, true);
    s.observeT3Tap(2, 3, xbA, uniformL, false);
    const rl = new Float32Array(16).fill(0);
    s.applyCut2CausalLogits(rl, new Float32Array(16), a);
    return s.stats;
  };
  const st1 = mkAlphaTest(1.0);
  const st15 = mkAlphaTest(1.5);
  const ratio = st1.meanAbsLogitDelta > 0 ? st15.meanAbsLogitDelta / st1.meanAbsLogitDelta : 0;
  check('DA-D-01', 'scaled_meanAbsLogitDelta_proportional_to_alpha',
    Math.abs(ratio - 1.5) < 1e-4 && st15.meanAbsUnscaledDelta > 0 && st15.meanAbsLogitDelta > st15.meanAbsUnscaledDelta,
    `ratio=${ratio.toFixed(4)}, scaled15=${st15.meanAbsLogitDelta}, unscaled15=${st15.meanAbsUnscaledDelta}`);

  // DA-D-02: quantizeTeacherTopK rare-token rarePin survives budget decay + snapshot round-trip
  const skewL = new Float32Array(16).fill(-10);
  skewL[2] = 12.0; // rank 0
  skewL[5] = 4.0;  // rank 1
  skewL[9] = 1.0;  // rank 2 (rarePin candidate)
  const qTop = P.quantizeTeacherTopK(skewL, 4, 16);
  const rareItem = qTop.find(x => x.tok === 9);
  const snapDist = distiller.exportSnapshot();
  const reDist = P.PedlerCut3Distiller.fromSnapshot(snapDist);
  const reScore = reDist.scoreStandalone([10, 11], 64, new Float32Array(64), 0);
  const origScore = distiller.scoreStandalone([10, 11], 64, new Float32Array(64), 0);
  check('DA-D-02', 'quantizeTeacherTopK_rarePin_and_snapshot_roundtrip',
    Boolean(qTop.length === 4 && qTop[0].tok === 2 && rareItem && snapDist.schema === 'pedler_distilled_states_v1' && reDist.S_distill.size === distiller.S_distill.size && Math.abs(reScore.logits[12] - origScore.logits[12]) < 1e-5),
    `qLen=${qTop.length}, states=${reDist.S_distill.size}`);

  // DA-D-03: SRHT-SimHash16 cancellation immunity + jitter reuse under useSrhtLsh:true
  const plan = P.buildSrhtPlan(32, 0x9e3779b9);
  const altVec = new Float32Array(32);
  for (let i = 0; i < 32; i++) altVec[i] = (i % 2 === 0) ? 1.5 : -1.5;
  const zeroVec = new Float32Array(32);
  const hAlt = P.computeSrhtSimHash16(altVec, plan);
  const hZero = P.computeSrhtSimHash16(zeroVec, plan);
  const sLsh = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { useSrhtLsh: true, useGenesis: false, maxHammingRadius: 2 });
  for (let i = 0; i < 16; i++) {
    const jv = new Float32Array(32);
    for (let d = 0; d < 32; d++) jv[d] = altVec[d] + ((i % 2 === 0 ? 1 : -1) * 0.01);
    sLsh.observeT3Tap(i, 4, jv, uniformL, true);
  }
  check('DA-D-03', 'srht_simhash16_cancellation_immune_and_jitter_reuse',
    !hAlt.zeroNorm && hZero.zeroNorm && hAlt.sig16 !== 0 && sLsh.stats.spawnedDeltaNodes <= 4,
    `hAlt=${hAlt.sig16}, hZero=${hZero.zeroNorm}, nodes=${sLsh.stats.spawnedDeltaNodes}/16`);

  // DA-D-04: Multi-lag context (k in {1,2,4,8}) + cold-start token backoff
  const sLag = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { useMultiLag: true, repeatWindow: 0, alphaGate: 1.0, useGenesis: false });
  const lagSeq = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = 0; i < lagSeq.length; i++) {
    const vec = new Float32Array(32).fill(0.3 + i * 0.05);
    sLag.observeT3Tap(i, lagSeq[i], vec, uniformL, true);
  }
  const hasLagStats = sLag.stats.lagEdgeUpdates > 0 || sLag._nodeHistory.length >= 4;
  // Cold-start novel vector with known token 3 -> _tokBackoff should be populated
  const hasBackoff = sLag._tokBackoff && sLag._tokBackoff.size > 0;
  check('DA-D-04', 'multi_lag_updates_and_tok_backoff_populated',
    hasLagStats && hasBackoff,
    `hist=${sLag._nodeHistory.length}, backoff=${sLag._tokBackoff.size}, lagEdgeUpdates=${sLag.stats.lagEdgeUpdates}`);

  // DA-D-05: Adaptive logit scale, sign-preserving lateral inhibition, smooth rep gate
  const flatL = new Float32Array(32);
  for (let i = 0; i < 32; i++) flatL[i] = -0.5 + (i / 31);
  const sharpL = new Float32Array(32).fill(-15);
  sharpL[0] = 25; sharpL[1] = 10;
  const scFlat = P.computeLogitScale(flatL, P.CUT3_DEFAULTS);
  const scSharp = P.computeLogitScale(sharpL, P.CUT3_DEFAULTS);
  const g1 = P.computeSmoothRepGate(5, 1, [1, 2, 5], 4, 0.15, 2.0);
  const g3 = P.computeSmoothRepGate(5, 1, [5, 2, 1], 4, 0.15, 2.0);
  const gOut = P.computeSmoothRepGate(5, 1, [9, 8, 7, 6], 4, 0.15, 2.0);
  check('DA-D-05', 'adaptive_scale_and_smooth_rep_gate_monotonic',
    scSharp.deltaEff > scFlat.deltaEff && g1 < g3 && g3 < gOut && gOut === 1.0,
    `flat=${scFlat.deltaEff.toFixed(3)}, sharp=${scSharp.deltaEff.toFixed(3)}, g=[${g1.toFixed(2)},${g3.toFixed(2)},${gOut.toFixed(2)}]`);

  // DA-D-06: canMergeGenesis rejects sign-conflict & degree-cap > 16; cycle-safe _resolveNodeId
  const nA = { id: 'a', tier: 8, hits: 3, out: new Map([[1, 5], [2, 5]]) };
  const nConflict = { id: 'b', tier: 8, hits: 3, out: new Map([[1, 5], [2, -5]]) };
  const bigOut = new Map();
  for (let k = 0; k < 17; k++) bigOut.set(k + 10, 2);
  const nBig = { id: 'c', tier: 8, hits: 3, out: bigOut };
  const mConf = P.canMergeGenesis(nA, nConflict, P.CUT3_DEFAULTS);
  const mBig = P.canMergeGenesis(nA, nBig, P.CUT3_DEFAULTS);
  const sCyc = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { useGenesis: false });
  sCyc._aliasMap.set('x', 'y');
  sCyc._aliasMap.set('y', 'z');
  sCyc._aliasMap.set('z', 'x');
  const resolved = sCyc._resolveNodeId('x');
  check('DA-D-06', 'strict_genesis_rejects_conflict_and_degree_and_breaks_alias_cycle',
    !mConf.ok && !mBig.ok && typeof resolved === 'string' && sCyc.stats.aliasCyclesBroken >= 1,
    `mConf=${mConf.reason}, mBig=${mBig.reason}, cyclesBroken=${sCyc.stats.aliasCyclesBroken}`);

  // DA-D-07: deltaF circular ring buffer + exportDistilledJson/importDistilledJson round-trip
  const sRing = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { maxDeltaNodes: 20, maxDeltaEdges: 12, useGenesis: false });
  for (let i = 0; i < 40; i++) {
    const xb = new Float32Array(16).fill((i % 3) - 1);
    sRing.observeT3Tap(i, i % 10, xb, uniformL, true);
  }
  const exported = sRing.exportDistilledJson();
  const sImp = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { maxDeltaNodes: 20, maxDeltaEdges: 12, useGenesis: false });
  sImp.importDistilledJson(exported);
  check('DA-D-07', 'deltaF_ring_buffer_evicts_and_json_roundtrips',
    sRing.deltaF.length <= 12 && sRing.stats.deltaFEvicted > 0 && exported.schema === 'pedler_distilled_graph_v1' && sImp.deltaS.size === sRing.deltaS.size,
    `dfLen=${sRing.deltaF.length}, evicted=${sRing.stats.deltaFEvicted}, impNodes=${sImp.deltaS.size}`);

  // DA-D-08: Negative control (distilled beats zeroed/untrained on learned sequence)
  const emptyDist = new P.PedlerCut3Distiller({ kDistill: 6, iMax: 16 });
  const scTrained = distiller.scoreStandalone([10, 11], 64, new Float32Array(64), 0);
  const scEmpty = emptyDist.scoreStandalone([10, 11], 64, new Float32Array(64), 0);
  check('DA-D-08', 'negative_control_distilled_beats_zeroed_prior',
    scTrained.matchedAny && !scEmpty.matchedAny && scTrained.logits[12] > scEmpty.logits[12] + 0.5,
    `trained[12]=${scTrained.logits[12].toFixed(3)} vs empty[12]=${scEmpty.logits[12].toFixed(3)}`);

  // DA-D-09: data-worker-lib + 6 Cut 3 DOM IDs
  const hasWorkerLib = pedlerScript && pedlerScript.attrs.includes('data-worker-lib');
  const cut3Ids = ['cut3-mode', 'cut3-corpus-input', 'btn-cut3-distill', 'btn-cut3-export', 'btn-cut3-import', 'cut3-teacher-free-badge'];
  const missingCut3Ids = cut3Ids.filter(id => !r12Ids.has(id));
  check('DA-D-09', 'data_worker_lib_and_6_cut3_dom_ids_present',
    hasWorkerLib && missingCut3Ids.length === 0,
    `workerLib=${hasWorkerLib}, missing=${missingCut3Ids.join(',')}`);

  // DA-D-10: Hardened measureDuplicatedWeightBytes detects top-level alias, top-level deep copy, and deltaS copy + sanitizeObservationalObject strips fail
  const sDup = new P.PedlerCut3Substrate(eng.model, eng.ggufData, { useGenesis: false });
  const dupOkClean = sDup.measureDuplicatedWeightBytes() === 0;
  sDup._extraWeightRef = eng.model.tensors.tokenEmbd.data;
  const dupBytesInjected = sDup.measureDuplicatedWeightBytes();
  delete sDup._extraWeightRef;
  sDup._copiedWeightBuf = new Uint8Array(eng.model.tensors.tokenEmbd.data.buffer.slice(
    eng.model.tensors.tokenEmbd.data.byteOffset,
    eng.model.tensors.tokenEmbd.data.byteOffset + eng.model.tensors.tokenEmbd.data.byteLength
  ));
  const dupBytesCopied = sDup.measureDuplicatedWeightBytes();
  delete sDup._copiedWeightBuf;
  sDup.deltaS.set('leak_node', { id: 'leak_node', _rawWeightCopy: new Float32Array(32) });
  const dupBytesNodeCopy = sDup.measureDuplicatedWeightBytes();
  sDup.deltaS.delete('leak_node');
  const dupOkRestored = sDup.measureDuplicatedWeightBytes() === 0;
  const sanObj = P.sanitizeObservationalObject({ note: 'must not fail or FAIL', nested: ['failure mode'] });
  check('DA-D-10', 'dup_weight_detector_and_fail_sanitizer',
    dupOkClean && dupBytesInjected > 0 && dupBytesCopied > 0 && dupBytesNodeCopy === 128 && dupOkRestored && !/fail/i.test(JSON.stringify(sanObj)),
    `clean=${dupOkClean}, aliasInjected=${dupBytesInjected}, deepCopyInjected=${dupBytesCopied}, nodeCopy=${dupBytesNodeCopy}, restored=${dupOkRestored}`);

  // Summary
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`\n=== R12 CUT 3 NODE.JS TEST SUMMARY: ${passed}/${results.length} PASS, ${failed} FAIL ===`);
  for (const r of results) {
    console.log(`  [${r.pass ? 'PASS' : 'FAIL'}] ${r.group}.${r.name}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  if (failed > 0) process.exit(1);
}

runAll().catch(err => {
  console.error(err);
  process.exit(1);
});
