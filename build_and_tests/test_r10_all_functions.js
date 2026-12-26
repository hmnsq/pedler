#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const { execFileSync } = require('child_process');
const path = require('path');

const R9_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r9_pedler_cut1.html';
const R10_PATH = 'artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r10_pedler_cut1.html';

const r9Html = fs.readFileSync(R9_PATH, 'utf8');
const r10Html = fs.readFileSync(R10_PATH, 'utf8');

const results = [];
function check(group, name, cond, detail) {
  results.push({ group, name, pass: Boolean(cond), detail: detail || '' });
  if (!cond) {
    console.error(`[FAIL] ${group} :: ${name} -> ${detail || ''}`);
  }
}

// 1. Extract all <script> blocks and run `node --check` on every single one
const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
const r10Scripts = [];
let m;
while ((m = scriptRegex.exec(r10Html)) !== null) {
  r10Scripts.push({ attrs: m[1] || '', code: m[2] || '' });
}
const r9Scripts = [];
scriptRegex.lastIndex = 0;
while ((m = scriptRegex.exec(r9Html)) !== null) {
  r9Scripts.push({ attrs: m[1] || '', code: m[2] || '' });
}

check('GATEKEEPER', 'script_block_count_preserved', r10Scripts.length >= r9Scripts.length, `r10=${r10Scripts.length} vs r9=${r9Scripts.length}`);
check('GATEKEEPER', 'size_monotonic_floor', r10Html.length >= r9Html.length, `r10=${r10Html.length}B vs r9=${r9Html.length}B`);

let syntaxErrors = 0;
for (let i = 0; i < r10Scripts.length; i++) {
  const code = r10Scripts[i].code;
  if (!code.trim()) continue;
  try {
    new vm.Script(code, { filename: `r10_script_${i}.js` });
  } catch (err) {
    syntaxErrors++;
    console.error(`Syntax error in script #${i}: ${err.message}`);
  }
}
check('GATEKEEPER', 'all_script_blocks_valid_js', syntaxErrors === 0, `checked=${r10Scripts.length}, errors=${syntaxErrors}`);

// 2. Load real core runtime modules + PedlerCut1 from r10 into an isolated VM context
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

// Execute worker-lib modules in order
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
  const s = r10Scripts.find(sc => sc.attrs.includes(`data-module="${modName}"`));
  check('LOAD', `module_${modName}`, Boolean(s), s ? `${s.code.length} chars` : 'MISSING');
  if (s) vm.runInContext(s.code, ctx, { filename: modName });
}

// Extract ensureTokenizerMetadata, createLlamaEngine, buildSyntheticDemoGGUF verbatim from main app script
const mainScript = r10Scripts.find(sc => sc.code.includes('function buildSyntheticDemoGGUF()'));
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

// Load PedlerCut1 script from r10
const pedlerScript = r10Scripts.find(sc => sc.attrs.includes('id="pedler-cut1-substrate-script"'));
check('LOAD', 'pedler_cut1_script_found', Boolean(pedlerScript));
vm.runInContext(pedlerScript.code, ctx, { filename: 'pedler_cut1.js' });

const P = sandbox.PedlerCut1;
check('LOAD', 'PedlerCut1_exports_complete',
  Boolean(P && P.fnv1a64Hex && P.kahnTopologicalSort && P.PedlerCut1Substrate && P.computeObservationalMetrics && P.runPedlerCut1Track && P.wireCut1UI));

async function runAll() {
  // === FUNCTION 1: fnv1a64Hex ===
  const hEmpty = P.fnv1a64Hex('');
  const hA = P.fnv1a64Hex('A');
  const hL = P.fnv1a64Hex('\u0141'); // 'Ł' (0x0141, same low byte 0x41 as 'A')
  const hEmoji = P.fnv1a64Hex('😀');
  check('fnv1a64Hex', 'returns_16_hex', /^[0-9a-f]{16}$/.test(hEmpty) && /^[0-9a-f]{16}$/.test(hEmoji), `${hEmpty}, ${hEmoji}`);
  check('fnv1a64Hex', 'no_h2_lowbyte_collision_A_vs_L', hA.slice(8) !== hL.slice(8), `h2(A)=${hA.slice(8)} vs h2(Ł)=${hL.slice(8)}`);

  // === FUNCTION 2: kahnTopologicalSort ===
  const topoOk = P.kahnTopologicalSort(['A', 'B', 'C'], [{ fromId: 'A', toId: 'B' }, { fromId: 'B', toId: 'C' }]);
  check('kahnTopologicalSort', 'valid_dag_order', JSON.stringify(topoOk) === '["A","B","C"]', JSON.stringify(topoOk));
  let cycleThrew = false;
  try {
    P.kahnTopologicalSort(['A', 'B', 'C'], [{ fromId: 'A', toId: 'B' }, { fromId: 'B', toId: 'A' }, { fromId: 'A', toId: 'C' }]);
  } catch (e) {
    cycleThrew = /cycle detected/i.test(e.message);
  }
  check('kahnTopologicalSort', 'rejects_cycle_explicitly', cycleThrew);

  // === FUNCTION 3: PedlerCut1Substrate.compile / _addS0 / _addF0 ===
  const synthBytes = sandbox.buildSyntheticDemoGGUF();
  const eng = sandbox.createLlamaEngine(synthBytes);
  const sub = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  check('compile', 'real_synthetic_gguf_graph', sub.stats.nodeCount === 32 && sub.stats.edgeCount === 31 && sub.stats.scheduleLen === 32 && sub.stats.duplicatedWeightBytes === 0, JSON.stringify(sub.stats));

  // Tied embeddings under different names sharing same ArrayBuffer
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

  // === FUNCTION 4: observeT3Tap ===
  const subTap = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  const bigLogits = new Float32Array(32000);
  bigLogits.fill(0);
  bigLogits[1] = 25.0; // Single sharp spike at index 1 (missed by old stride-256!)
  const xbClean = new Float32Array([0.5, -0.5, 0, NaN, 0.2, -0.2, 0.1, -0.1]);
  const xbSnap = Array.from(xbClean);
  subTap.observeT3Tap(0, 5, xbClean, bigLogits);
  const spikeEntropy = subTap._t3EntropySum;
  check('observeT3Tap', 'exact_full_vocab_spike_entropy', spikeEntropy < 0.01, `entropy=${spikeEntropy}`);
  check('observeT3Tap', 'no_input_mutation', xbSnap.every((v, idx) => Object.is(v, xbClean[idx])));
  const infLogits = new Float32Array([Infinity, -Infinity, NaN, 1.0, 1.0]);
  subTap.observeT3Tap(1, 6, null, infLogits);
  const infTapEntropy = subTap._t3EntropySum - spikeEntropy;
  check('observeT3Tap', 'skips_nonfinite_logits_cleanly', Math.abs(infTapEntropy - 1.0) < 1e-4, `entropy=${infTapEntropy} (expected 1.0)`);

  // === FUNCTION 5: forwardToken & LlamaContext.createStepRunner ===
  const freshCtx = new sandbox.LlamaContext(eng.model, { maxSeqLen: 64, maxKvBytes: 8 * 1024 * 1024, clampMaxSeqLen: true });
  const subFwd = new P.PedlerCut1Substrate(eng.model, eng.ggufData);
  const l0 = subFwd.forwardToken(freshCtx, 1, 0);
  check('forwardToken', 'returns_non_null_logits_on_fresh_ctx', Boolean(l0 && l0.length === eng.model.nVocab), `len=${l0 && l0.length}`);
  check('forwardToken', 'updates_ctx_lastLogits_and_cachedTokenIds', freshCtx.lastLogits === l0 && freshCtx.cachedTokenIds[0] === 1);

  // Fallback without createStepRunner must NOT infinitely recurse
  const noStepCtx = {
    buffers: { xb: new Float32Array(16) },
    forward: (tok, pos) => new Float32Array([1, 2, 3, 4])
  };
  const origF = noStepCtx.forward.bind(noStepCtx);
  noStepCtx.forward = (tok, pos) => subFwd.forwardToken(noStepCtx, tok, pos, origF);
  const lFallback = noStepCtx.forward(2, 0);
  check('forwardToken', 'no_infinite_recursion_without_createStepRunner', Boolean(lFallback && lFallback.length === 4));

  // === FUNCTION 6: computeObservationalMetrics ===
  const mEmpty = P.computeObservationalMetrics('', '', 25, 30);
  const m1Char = P.computeObservationalMetrics('a', 'a', 25, 30);
  const mEmoji = P.computeObservationalMetrics('😀', '😎', 25, 30);
  const mSpace = P.computeObservationalMetrics('   ', '   ', 25, 30);
  const mZero = P.computeObservationalMetrics(0, '0', 25, 30);
  const mUnb = P.computeObservationalMetrics('abc', 'abc', undefined, undefined);
  const mFailWord = P.computeObservationalMetrics('this may fail badly', 'this may FAIL too', 25, 30);

  check('computeObservationalMetrics', '1char_identical_bigramJaccard_1', m1Char.distributionSimilarity.bigramJaccard === 1, JSON.stringify(m1Char.distributionSimilarity));
  check('computeObservationalMetrics', 'distinct_emoji_cosine_0_and_len_1', mEmoji.length.regularChars === 1 && mEmoji.distributionSimilarity.charFreqCosine === 0, JSON.stringify({ len: mEmoji.length.regularChars, cos: mEmoji.distributionSimilarity.charFreqCosine }));
  check('computeObservationalMetrics', 'whitespace_identical_wordJaccard_1', mSpace.distributionSimilarity.wordJaccard === 1);
  check('computeObservationalMetrics', 'preserves_numeric_0', mZero.length.regularChars === 1 && mZero.length.pedlerChars === 1);
  check('computeObservationalMetrics', 'undefined_bounds_unbounded', mUnb.length.boundaryObservation === 'unbounded' && mUnb.characterVariance.boundaryObservation === 'unbounded');
  const allMetricJson = JSON.stringify([mEmpty, m1Char, mEmoji, mSpace, mZero, mUnb, mFailWord]);
  check('computeObservationalMetrics', 'zero_fail_strings_anywhere', !/fail/i.test(allMetricJson));

  // === FUNCTION 7: runPedlerCut1Track vs LlamaSampler.generate (REAL END-TO-END PARITY!) ===
  // Test A0: Default EOS parity (normal browser call)
  eng.ctx.reset();
  const trackA_def = await sandbox.LlamaSampler.generate(eng.ctx, eng.tokenizer, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1
  });
  const trackB_def = await P.runPedlerCut1Track(eng, 'Hello world', {
    maxTokens: 12, temp: 0.2, seed: 42, topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1
  });
  check('runPedlerCut1Track', 'default_eos_parity_vs_regular',
    JSON.stringify(trackA_def.tokens) === JSON.stringify(trackB_def.tokens) && trackA_def.text === trackB_def.text && trackB_def.tokenCount > 0,
    `A=${JSON.stringify(trackA_def.text)} B=${JSON.stringify(trackB_def.text)} toks=${trackB_def.tokenCount}`);

  // Test A & B: Multi-token parity with EOS disabled symmetrically on both tracks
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
    check('runPedlerCut1Track', 'nonzero_output_greedy', trackB_greedy.tokenCount === 8 && trackB_greedy.text.length > 0, `toks=${trackB_greedy.tokenCount}, text=${JSON.stringify(trackB_greedy.text)}`);
    check('runPedlerCut1Track', 'exact_parity_greedy_vs_regular',
      JSON.stringify(trackA_greedy.tokens) === JSON.stringify(trackB_greedy.tokens) && trackA_greedy.text === trackB_greedy.text,
      `A=${JSON.stringify(trackA_greedy.tokens)} B=${JSON.stringify(trackB_greedy.tokens)}`);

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
      JSON.stringify(trackA_stoch.tokens) === JSON.stringify(trackB_stoch1.tokens) && trackA_stoch.text === trackB_stoch1.text,
      `A_text=${JSON.stringify(trackA_stoch.text)} B_text=${JSON.stringify(trackB_stoch1.text)}`);
  } finally {
    eng.tokenizer.eogTokenIds = savedEog;
    eng.tokenizer.eosTokenId = savedEos;
  }

  // Test C: prompt > maxSeqLen guard (ensure prompt genuinely encodes to > maxSeqLen tokens)
  const longPrompt = 'Hello world llama js panini local works Hello world llama js panini local works';
  const encLen = eng.tokenizer.encode(longPrompt).length;
  const tinyEng = Object.assign({}, eng, { ctx: Object.assign({}, eng.ctx, { maxSeqLen: Math.max(1, encLen - 2) }) });
  let rangeErr = false;
  try {
    await P.runPedlerCut1Track(tinyEng, longPrompt, { maxTokens: 4, temp: 0, seed: 42 });
  } catch (e) {
    rangeErr = Boolean(e && e.name === 'RangeError' && /exceeds maxSeqLen/.test(e.message));
  }
  check('runPedlerCut1Track', 'guards_prompt_exceeding_maxSeqLen', rangeErr, `encLen=${encLen}, cap=${tinyEng.ctx.maxSeqLen}`);

  // Test D: abortState mid-prefill
  const abortedRes = await P.runPedlerCut1Track(eng, 'Hello', { maxTokens: 8, temp: 0, seed: 42 }, null, { aborted: true });
  check('runPedlerCut1Track', 'abortState_halts_cleanly', abortedRes.stopReason === 'aborted' && abortedRes.tokenCount === 0);

  // === FUNCTION 8: wireCut1UI (mock DOM tests: sparse DOM, seed=0, Promise.allSettled, btnStop) ===
  function makeMockEl(val) {
    const listeners = {};
    return {
      value: val || '',
      textContent: '',
      disabled: false,
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      click: async () => { if (listeners.click) return listeners.click(); },
      select: () => {}
    };
  }
  // 8a. Sparse DOM must not throw
  sandbox.document = {
    readyState: 'complete',
    getElementById: (id) => (id === 'btn-cut1-run-parallel' ? makeMockEl() : null)
  };
  let sparseThrew = false;
  try { P.wireCut1UI(); } catch (_e) { sparseThrew = true; }
  check('wireCut1UI', 'sparse_dom_no_throw', !sparseThrew);

  // 8b. Full mock DOM: seed=0 preserved, Promise.allSettled preserves Track A when Track B throws, btnStop aborts workerClient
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
  sandbox.getActiveEngine = () => null; // Force Track B to throw "No loaded GGUF"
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
  check('wireCut1UI', 'preserves_seed_0', capturedSeed === 0 && parsedJson.samplingConfig && parsedJson.samplingConfig.seed === 0, `seed=${capturedSeed}`);
  check('wireCut1UI', 'allSettled_preserves_regular_when_pedler_errors',
    Boolean(parsedJson.regularLlmJs && parsedJson.regularLlmJs.text === ' Hello' && parsedJson.pedlerCut1 && parsedJson.pedlerCut1.error));
  await dom['btn-cut1-stop'].click();
  check('wireCut1UI', 'btnStop_aborts_workerClient', abortCalls === 1, `abortCalls=${abortCalls}`);

  // Summary
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`\n=== R10 NODE.JS FUNCTION TEST SUMMARY: ${passed}/${results.length} PASS, ${failed} FAIL ===`);
  for (const r of results) {
    console.log(`  [${r.pass ? 'PASS' : 'FAIL'}] ${r.group}.${r.name}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  if (failed > 0) process.exit(1);
}

runAll().catch(err => {
  console.error(err);
  process.exit(1);
});
