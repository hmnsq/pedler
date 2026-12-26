#!/usr/bin/env python3
"""
Additive build script: r11_pedler_cut2.html -> r12_pedler_cut3_distilled.html
Implements all 10 Devil's Advocate Cut 3 distillation upgrades (DA-D-01..DA-D-10)
while preserving 100% of r11 DOM IDs, script blocks, and Cut 1/Cut 2 APIs.
"""
from pathlib import Path
import re
import hashlib

R11_PATH = Path("artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r11_pedler_cut2.html")
R12_PATH = Path("artifacts/file_generation/ttl=63d/output/llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html")

html = R11_PATH.read_text(encoding="utf-8")

# 1. Update panel header copy (preserve all existing DOM IDs)
old_title = 'Stage 1B: PEDLER Cut 2 Substrate (G_spawn + G_assoc + G_genesis) &amp; Boundary Telemetry'
new_title = 'Stage 1B: PEDLER Cut 3 Distilled Substrate (G_distill + G_spawn + G_assoc + G_genesis + G_mitosis)'
assert old_title in html, "Missing Cut 2 header title"
html = html.replace(old_title, new_title, 1)

# 2. Insert Cut 3 additive toolbar row right after Cut 2 controls row
cut2_row_anchor = '<label class="muted mono-small" style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="cut2-genesis" type="checkbox" checked /> G_genesis Merging</label>\n      </div>'
cut3_row_block = '''<label class="muted mono-small" style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="cut2-genesis" type="checkbox" checked /> G_genesis Merging</label>
      </div>

      <div class="row" style="gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding: 6px 8px; background: var(--panel-2); border: 1px solid rgba(96, 165, 250, 0.4); border-radius: 6px; align-items: center;">
        <span class="muted mono-small" style="color: #60a5fa;">Cut 3 Distillation:</span>
        <label class="muted mono-small" style="display:inline-flex;align-items:center;gap:4px;">Mode
          <select id="cut3-mode" style="padding:2px 6px;font-size:0.76rem;">
            <option value="hybrid" selected>hybrid</option>
            <option value="distill_only_no_gguf">distill_only_no_gguf</option>
            <option value="teacher_only">teacher_only</option>
          </select>
        </label>
        <input id="cut3-corpus-input" type="text" value="information theory bounds all digital computation" placeholder="Seed corpus for zero-backprop G_distill..." style="flex: 2 1 200px; font-size:0.76rem;" />
        <button id="btn-cut3-distill" class="btn secondary" type="button" style="padding: 4px 9px; font-size: 0.75rem;">Distill Corpus → ΔS</button>
        <button id="btn-cut3-export" class="btn secondary" type="button" style="padding: 4px 9px; font-size: 0.75rem;">Export ΔS JSON</button>
        <label class="btn secondary" style="padding: 4px 9px; font-size: 0.75rem; cursor: pointer;">Import ΔS JSON<input id="btn-cut3-import" type="file" accept=".json" style="display:none;" /></label>
        <span id="cut3-teacher-free-badge" class="path-pill" style="font-size:0.72rem;">Teacher-Free: 0.0% (0/0)</span>
      </div>'''
assert cut2_row_anchor in html, "Missing Cut 2 row anchor"
html = html.replace(cut2_row_anchor, cut3_row_block, 1)

# 3. Replace <script id="pedler-cut1-substrate-script"> with Cut 3-hardened script tagged data-worker-lib
old_script_tag = '<script id="pedler-cut1-substrate-script">'
s_idx = html.find(old_script_tag)
assert s_idx != -1, "Missing pedler-cut1-substrate-script"
e_idx = html.find('</script>', s_idx)
assert e_idx != -1, "Missing closing </script>"

NEW_CUT3_SCRIPT = r'''<script id="pedler-cut1-substrate-script" data-worker-lib>
(function (global) {
  'use strict';

  var LAYER_OPS = [
    'attn_norm', 'q_proj', 'k_proj', 'v_proj', 'rope', 'kv_store',
    'attn_heads', 'attn_out_proj', 'attn_residual',
    'ffn_norm', 'ffn_gate_up', 'ffn_act', 'ffn_down', 'ffn_residual'
  ];

  var CUT2_DEFAULTS = {
    alphaGate: 0,           // Programmatic default keeps r10/r11 bit-exact parity; UI defaults to 0.35
    hSpawn: 2.5,
    maxDeltaNodes: 4096,
    maxDeltaEdges: 8192,
    maxOutPerNode: 16,
    iMax: 16,
    etaPrefill: 2,
    etaDecode: 1,
    nodeBudget: 48,
    lambdaInh: 0.5,
    deltaMax: 4.0,
    repeatWindow: 8,
    mergeInterval: 64,
    minMergeHits: 2,
    kDom: 2,
    maxMergesPerPass: 64,
    useLatInhib: true,
    useGenesis: true
  };

  var CUT3_DEFAULTS = {
    pedlerMode: 'hybrid',       // 'teacher_only' | 'hybrid' | 'distill_only_no_gguf'
    calibrationMode: 'fixed_legacy', // 'adaptive' opt-in for scale-aware routing; 'fixed_legacy' preserves Cut 2 unit math
    kScale: 0.75,
    sigmaFloor: 0.25,
    sigmaCeil: 16.0,
    marginCapRatio: 2.0,
    latInhibPreserveSign: true,
    gRepFloor: 0.15,
    gRepGamma: 2.0,
    useSrhtLsh: false,          // Opt-in true in Cut 3 distillation / UI; false preserves r11 exact-hash unit tests
    sketchSeed: 0x5045444C,     // 'PEDL'
    hammingReuseMax: 2,
    maxBandCandidates: 64,
    useMultiLag: false,         // Opt-in true in Cut 3; false preserves r11 1-step Markov unit tests
    lagSet: [1, 2, 4, 8],
    lagPrefillEta: [2, 1, 1, 1],
    lagDecodeEta: [1, 1, 1, 1],
    lagGainNum: [4, 2, 1, 1],
    tokBackoffMaxNodes: 1024,
    tokBackoffBudget: 24,
    tokBackoffMaxOut: 8,
    minMergeCosine: 0.85,
    maxSignConflicts: 0,
    maxSigHammingFrac: 0.25,
    strictGenesisCheck: true,   // Enforces DA-D-06 divergence + degree-cap checks
    maxAliases: 4096,
    evictCooldownTaps: 64,
    mitosisMinHits: 8,
    mitosisEntropyJump: 1.0,
    mitosisMinOut: 4,
    maxMitosisPerPass: 16,
    kDistill: 8,
    maxDistillStates: 8192,
    maxDistillEdges: 32768,
    maxDistillOutPerState: 16,
    distillNodeBudget: 64,
    maxTeacherQueries: 4096,
    yieldEveryMs: 12,
    distillBaseLogit: 0.0,
    distillScale: 4.0,
    minDistillConfidence: 0.60,
    minDistillHits: 2,
    maxDistillJsonBytes: 2 * 1024 * 1024
  };

  var LAG_GAIN_DEN = 4;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function sanitizeAlpha(raw) {
    var n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return clamp(n, 0, 2.0);
  }

  function sanitizeObservationalString(s) {
    if (typeof s !== 'string') return s;
    return s.replace(/fail/gi, function (m) {
      return m === m.toUpperCase() ? 'HALT' : (m[0] === m[0].toUpperCase() ? 'Halt' : 'halt');
    });
  }

  function sanitizeObservationalObject(val) {
    if (typeof val === 'string') return sanitizeObservationalString(val);
    if (!val || typeof val !== 'object') return val;
    if (Array.isArray(val)) {
      var arr = new Array(val.length);
      for (var i = 0; i < val.length; i++) arr[i] = sanitizeObservationalObject(val[i]);
      return arr;
    }
    var out = {};
    var keys = Object.keys(val);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      out[key] = sanitizeObservationalObject(val[key]);
    }
    return out;
  }

  function sanitizeConfig(cfg) {
    var c = cfg || {};
    var out = {};
    out.alphaGate = sanitizeAlpha(c.alphaGate !== undefined ? c.alphaGate : (c.alpha !== undefined ? c.alpha : CUT2_DEFAULTS.alphaGate));
    var hs = Number(c.hSpawn);
    out.hSpawn = Number.isFinite(hs) ? clamp(hs, 0, 32) : CUT2_DEFAULTS.hSpawn;
    out.maxDeltaNodes = Number.isFinite(Number(c.maxDeltaNodes)) ? Math.max(1, c.maxDeltaNodes | 0) : CUT2_DEFAULTS.maxDeltaNodes;
    out.maxDeltaEdges = Number.isFinite(Number(c.maxDeltaEdges)) ? Math.max(1, c.maxDeltaEdges | 0) : CUT2_DEFAULTS.maxDeltaEdges;
    out.maxOutPerNode = Number.isFinite(Number(c.maxOutPerNode)) ? Math.max(1, c.maxOutPerNode | 0) : CUT2_DEFAULTS.maxOutPerNode;
    out.iMax = Number.isFinite(Number(c.iMax)) ? Math.max(1, c.iMax | 0) : CUT2_DEFAULTS.iMax;
    out.etaPrefill = Number.isFinite(Number(c.etaPrefill)) ? Math.max(0, c.etaPrefill | 0) : CUT2_DEFAULTS.etaPrefill;
    out.etaDecode = Number.isFinite(Number(c.etaDecode)) ? Math.max(0, c.etaDecode | 0) : CUT2_DEFAULTS.etaDecode;
    out.nodeBudget = Number.isFinite(Number(c.nodeBudget)) ? Math.max(1, c.nodeBudget | 0) : CUT2_DEFAULTS.nodeBudget;
    out.lambdaInh = Number.isFinite(Number(c.lambdaInh)) ? clamp(Number(c.lambdaInh), 0, 2) : CUT2_DEFAULTS.lambdaInh;
    out.deltaMax = Number.isFinite(Number(c.deltaMax)) ? Math.max(0, Number(c.deltaMax)) : CUT2_DEFAULTS.deltaMax;
    out.repeatWindow = Number.isFinite(Number(c.repeatWindow)) ? Math.max(0, c.repeatWindow | 0) : CUT2_DEFAULTS.repeatWindow;
    out.mergeInterval = Number.isFinite(Number(c.mergeInterval)) ? Math.max(1, c.mergeInterval | 0) : CUT2_DEFAULTS.mergeInterval;
    out.minMergeHits = Number.isFinite(Number(c.minMergeHits)) ? Math.max(1, c.minMergeHits | 0) : CUT2_DEFAULTS.minMergeHits;
    out.kDom = Number.isFinite(Number(c.kDom)) ? Math.max(1, c.kDom | 0) : CUT2_DEFAULTS.kDom;
    out.maxMergesPerPass = Number.isFinite(Number(c.maxMergesPerPass)) ? Math.max(1, c.maxMergesPerPass | 0) : CUT2_DEFAULTS.maxMergesPerPass;
    out.useLatInhib = c.useLatInhib !== undefined ? Boolean(c.useLatInhib) : CUT2_DEFAULTS.useLatInhib;
    out.useGenesis = c.useGenesis !== undefined ? Boolean(c.useGenesis) : CUT2_DEFAULTS.useGenesis;

    // Cut 3 additive fields
    out.pedlerMode = (c.pedlerMode === 'teacher_only' || c.pedlerMode === 'distill_only_no_gguf' || c.pedlerMode === 'hybrid')
      ? c.pedlerMode : CUT3_DEFAULTS.pedlerMode;
    out.calibrationMode = (c.calibrationMode === 'adaptive' || c.calibrationMode === 'fixed_legacy')
      ? c.calibrationMode : CUT3_DEFAULTS.calibrationMode;
    out.kScale = Number.isFinite(Number(c.kScale)) ? clamp(Number(c.kScale), 0.1, 4.0) : CUT3_DEFAULTS.kScale;
    out.sigmaFloor = Number.isFinite(Number(c.sigmaFloor)) ? Math.max(1e-3, Number(c.sigmaFloor)) : CUT3_DEFAULTS.sigmaFloor;
    out.sigmaCeil = Number.isFinite(Number(c.sigmaCeil)) ? Math.max(out.sigmaFloor, Number(c.sigmaCeil)) : CUT3_DEFAULTS.sigmaCeil;
    out.marginCapRatio = Number.isFinite(Number(c.marginCapRatio)) ? Math.max(0.1, Number(c.marginCapRatio)) : CUT3_DEFAULTS.marginCapRatio;
    out.latInhibPreserveSign = c.latInhibPreserveSign !== undefined ? Boolean(c.latInhibPreserveSign) : CUT3_DEFAULTS.latInhibPreserveSign;
    out.gRepFloor = Number.isFinite(Number(c.gRepFloor)) ? clamp(Number(c.gRepFloor), 0, 1) : CUT3_DEFAULTS.gRepFloor;
    out.gRepGamma = Number.isFinite(Number(c.gRepGamma)) ? clamp(Number(c.gRepGamma), 0.25, 8) : CUT3_DEFAULTS.gRepGamma;
    out.useSrhtLsh = c.useSrhtLsh !== undefined ? Boolean(c.useSrhtLsh) : CUT3_DEFAULTS.useSrhtLsh;
    out.sketchSeed = Number.isFinite(Number(c.sketchSeed)) ? (Number(c.sketchSeed) >>> 0) : CUT3_DEFAULTS.sketchSeed;
    out.hammingReuseMax = Number.isFinite(Number(c.hammingReuseMax)) ? clamp(c.hammingReuseMax | 0, 0, 3) : CUT3_DEFAULTS.hammingReuseMax;
    out.maxBandCandidates = Number.isFinite(Number(c.maxBandCandidates)) ? Math.max(4, c.maxBandCandidates | 0) : CUT3_DEFAULTS.maxBandCandidates;
    out.useMultiLag = c.useMultiLag !== undefined ? Boolean(c.useMultiLag) : CUT3_DEFAULTS.useMultiLag;
    out.lagSet = Array.isArray(c.lagSet) && c.lagSet.length > 0 ? c.lagSet.slice(0, 4) : CUT3_DEFAULTS.lagSet.slice();
    out.lagPrefillEta = CUT3_DEFAULTS.lagPrefillEta.slice();
    out.lagDecodeEta = CUT3_DEFAULTS.lagDecodeEta.slice();
    out.lagGainNum = CUT3_DEFAULTS.lagGainNum.slice();
    out.tokBackoffMaxNodes = Number.isFinite(Number(c.tokBackoffMaxNodes)) ? Math.max(8, c.tokBackoffMaxNodes | 0) : CUT3_DEFAULTS.tokBackoffMaxNodes;
    out.tokBackoffBudget = CUT3_DEFAULTS.tokBackoffBudget;
    out.tokBackoffMaxOut = CUT3_DEFAULTS.tokBackoffMaxOut;
    out.minMergeCosine = Number.isFinite(Number(c.minMergeCosine)) ? clamp(Number(c.minMergeCosine), -1, 1) : CUT3_DEFAULTS.minMergeCosine;
    out.maxSignConflicts = Number.isFinite(Number(c.maxSignConflicts)) ? Math.max(0, c.maxSignConflicts | 0) : CUT3_DEFAULTS.maxSignConflicts;
    out.maxSigHammingFrac = Number.isFinite(Number(c.maxSigHammingFrac)) ? clamp(Number(c.maxSigHammingFrac), 0, 1) : CUT3_DEFAULTS.maxSigHammingFrac;
    out.strictGenesisCheck = c.strictGenesisCheck !== undefined ? Boolean(c.strictGenesisCheck) : CUT3_DEFAULTS.strictGenesisCheck;
    out.maxAliases = Number.isFinite(Number(c.maxAliases)) ? Math.max(16, c.maxAliases | 0) : CUT3_DEFAULTS.maxAliases;
    out.evictCooldownTaps = Number.isFinite(Number(c.evictCooldownTaps)) ? Math.max(1, c.evictCooldownTaps | 0) : CUT3_DEFAULTS.evictCooldownTaps;
    out.mitosisMinHits = Number.isFinite(Number(c.mitosisMinHits)) ? Math.max(2, c.mitosisMinHits | 0) : CUT3_DEFAULTS.mitosisMinHits;
    out.mitosisEntropyJump = Number.isFinite(Number(c.mitosisEntropyJump)) ? Math.max(0.1, Number(c.mitosisEntropyJump)) : CUT3_DEFAULTS.mitosisEntropyJump;
    out.mitosisMinOut = Number.isFinite(Number(c.mitosisMinOut)) ? Math.max(2, c.mitosisMinOut | 0) : CUT3_DEFAULTS.mitosisMinOut;
    out.maxMitosisPerPass = Number.isFinite(Number(c.maxMitosisPerPass)) ? Math.max(1, c.maxMitosisPerPass | 0) : CUT3_DEFAULTS.maxMitosisPerPass;
    out.kDistill = Number.isFinite(Number(c.kDistill)) ? clamp(c.kDistill | 0, 1, 16) : CUT3_DEFAULTS.kDistill;
    out.maxDistillStates = Number.isFinite(Number(c.maxDistillStates)) ? Math.max(16, c.maxDistillStates | 0) : CUT3_DEFAULTS.maxDistillStates;
    out.maxDistillEdges = Number.isFinite(Number(c.maxDistillEdges)) ? Math.max(16, c.maxDistillEdges | 0) : CUT3_DEFAULTS.maxDistillEdges;
    out.maxDistillOutPerState = Number.isFinite(Number(c.maxDistillOutPerState)) ? Math.max(1, c.maxDistillOutPerState | 0) : CUT3_DEFAULTS.maxDistillOutPerState;
    out.distillNodeBudget = Number.isFinite(Number(c.distillNodeBudget)) ? Math.max(1, c.distillNodeBudget | 0) : CUT3_DEFAULTS.distillNodeBudget;
    out.maxTeacherQueries = Number.isFinite(Number(c.maxTeacherQueries)) ? Math.max(1, c.maxTeacherQueries | 0) : CUT3_DEFAULTS.maxTeacherQueries;
    out.yieldEveryMs = Number.isFinite(Number(c.yieldEveryMs)) ? Math.max(0, Number(c.yieldEveryMs)) : CUT3_DEFAULTS.yieldEveryMs;
    out.distillBaseLogit = Number.isFinite(Number(c.distillBaseLogit)) ? Number(c.distillBaseLogit) : CUT3_DEFAULTS.distillBaseLogit;
    out.distillScale = Number.isFinite(Number(c.distillScale)) ? Math.max(0.1, Number(c.distillScale)) : CUT3_DEFAULTS.distillScale;
    out.smoothRepGate = c.smoothRepGate !== undefined ? Boolean(c.smoothRepGate) : false;
    return out;
  }

  function fnv1a64Hex(str) {
    var s = (str === null || str === undefined) ? '' : String(str);
    var h1 = 0x811c9dc5 >>> 0;
    var h2 = 0x9e3779b9 >>> 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= ((c ^ (c >>> 8)) + i) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  function kahnTopologicalSort(nodeIds, edges) {
    var inDeg = new Map();
    var adj = new Map();
    for (var i = 0; i < nodeIds.length; i++) {
      inDeg.set(nodeIds[i], 0);
      adj.set(nodeIds[i], []);
    }
    for (var j = 0; j < edges.length; j++) {
      var e = edges[j];
      if (!adj.has(e.fromId) || !inDeg.has(e.toId)) continue;
      adj.get(e.fromId).push(e.toId);
      inDeg.set(e.toId, inDeg.get(e.toId) + 1);
    }
    var queue = [];
    for (var k = 0; k < nodeIds.length; k++) {
      if (inDeg.get(nodeIds[k]) === 0) queue.push(nodeIds[k]);
    }
    var order = [];
    var head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      order.push(cur);
      var nexts = adj.get(cur) || [];
      for (var n = 0; n < nexts.length; n++) {
        var nxt = nexts[n];
        var d = inDeg.get(nxt) - 1;
        inDeg.set(nxt, d);
        if (d === 0) queue.push(nxt);
      }
    }
    if (order.length !== nodeIds.length) {
      throw new Error('kahnTopologicalSort: cycle detected (' + order.length + '/' + nodeIds.length + ' sorted)');
    }
    return order;
  }

  function computeTernarySig(xbResidual, buckets) {
    if (!xbResidual || !xbResidual.length) return '';
    var len = xbResidual.length;
    var sqSum = 0;
    var finCount = 0;
    for (var i = 0; i < len; i++) {
      var rv = xbResidual[i];
      if (Number.isFinite(rv)) { sqSum += rv * rv; finCount++; }
    }
    if (finCount === 0) return ''.padStart(buckets, '0');
    var rms = Math.sqrt((sqSum / finCount) + 1e-12);
    var tau = Math.max(0.05, 0.25 * rms);
    var parts = [];
    for (var b = 0; b < buckets; b++) {
      var start = Math.floor((b * len) / buckets);
      var end = Math.floor(((b + 1) * len) / buckets);
      var mean = 0;
      if (end <= start) {
        var idx = Math.min(start, len - 1);
        mean = Number.isFinite(xbResidual[idx]) ? xbResidual[idx] : 0;
      } else {
        var sum = 0;
        var cnt = 0;
        for (var j = start; j < end; j++) {
          var v = xbResidual[j];
          if (Number.isFinite(v)) { sum += v; cnt++; }
        }
        mean = cnt > 0 ? (sum / cnt) : 0;
      }
      parts.push(mean > tau ? '+' : (mean < -tau ? '-' : '0'));
    }
    return parts.join('');
  }

  // DA-D-03: Deterministic SRHT-SimHash16 (scale-invariant, cancellation-proof, zero multiplies in FWHT)
  var _srhtPlanCache = new Map();
  function buildSrhtPlan(dim, seed) {
    var s = (seed !== undefined ? seed : CUT3_DEFAULTS.sketchSeed) >>> 0;
    var key = dim + ':' + s;
    if (_srhtPlanCache.has(key)) return _srhtPlanCache.get(key);
    var P = 16;
    while (P < dim) P <<= 1;
    var rng = s;
    function nextU32() {
      rng = (rng + 0x6D2B79F5) >>> 0;
      var t = Math.imul(rng ^ (rng >>> 15), 1 | rng);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    }
    var signs = new Int8Array(P);
    for (var i = 0; i < P; i++) signs[i] = (nextU32() & 1) ? 1 : -1;
    var perm = new Uint16Array(P);
    for (var j = 0; j < P; j++) perm[j] = j;
    for (var k = P - 1; k > 0; k--) {
      var r = nextU32() % (k + 1);
      var tmp = perm[k]; perm[k] = perm[r]; perm[r] = tmp;
    }
    var projIdx = perm.slice(0, 16);
    var plan = { P: P, signs: signs, projIdx: projIdx, scratch: new Float32Array(P) };
    _srhtPlanCache.set(key, plan);
    return plan;
  }

  function popcount16(x) {
    x = x & 0xFFFF;
    x = x - ((x >>> 1) & 0x5555);
    x = (x & 0x3333) + ((x >>> 2) & 0x3333);
    return (((x + (x >>> 4)) & 0x0F0F) * 0x0101) >>> 8;
  }

  function computeSrhtSimHash16(xbResidual, plan) {
    if (!xbResidual || !xbResidual.length) return { sig16: 0, zeroNorm: true };
    var p = plan || buildSrhtPlan(xbResidual.length, CUT3_DEFAULTS.sketchSeed);
    var P = p.P;
    var buf = p.scratch;
    var signs = p.signs;
    var len = Math.min(xbResidual.length, P);
    var sqSum = 0;
    for (var i = 0; i < len; i++) {
      var v = xbResidual[i];
      var fv = Number.isFinite(v) ? v : 0;
      sqSum += fv * fv;
      buf[i] = signs[i] > 0 ? fv : -fv;
    }
    for (var z = len; z < P; z++) buf[z] = 0;
    if (sqSum <= 1e-12) return { sig16: 0, zeroNorm: true };
    // Iterative in-place FWHT (pure add/sub)
    for (var h = 1; h < P; h <<= 1) {
      for (var base = 0; base < P; base += (h << 1)) {
        for (var j = 0; j < h; j++) {
          var u = buf[base + j];
          var w = buf[base + j + h];
          buf[base + j] = u + w;
          buf[base + j + h] = u - w;
        }
      }
    }
    var sig16 = 0;
    var projIdx = p.projIdx;
    for (var k = 0; k < 16; k++) {
      if (buf[projIdx[k]] >= 0) sig16 |= (1 << k);
    }
    return { sig16: sig16 & 0xFFFF, zeroNorm: false };
  }

  function computeShannonEntropyBits(logits) {
    if (!logits || !logits.length) return 0;
    var maxL = -Infinity;
    var finiteCount = 0;
    for (var j = 0; j < logits.length; j++) {
      var lj = logits[j];
      if (Number.isFinite(lj)) { finiteCount++; if (lj > maxL) maxL = lj; }
    }
    if (finiteCount === 0) return 0;
    var sumE = 0;
    for (var k = 0; k < logits.length; k++) {
      var lk = logits[k];
      if (Number.isFinite(lk)) {
        var d = lk - maxL;
        if (d > -40) sumE += Math.exp(d);
      }
    }
    if (sumE <= 0) return 0;
    var entropy = 0;
    for (var p = 0; p < logits.length; p++) {
      var lp = logits[p];
      if (Number.isFinite(lp)) {
        var dp = lp - maxL;
        if (dp > -40) {
          var pr = Math.exp(dp) / sumE;
          if (pr > 1e-9) entropy -= pr * Math.log2(pr);
        }
      }
    }
    return entropy;
  }

  // DA-D-05: Scale-adaptive logit spread estimator
  function computeLogitScale(rawLogits, cfg) {
    var sigmaFloor = (cfg && cfg.sigmaFloor) || CUT3_DEFAULTS.sigmaFloor;
    var sigmaCeil = (cfg && cfg.sigmaCeil) || CUT3_DEFAULTS.sigmaCeil;
    var kScale = (cfg && cfg.kScale) || CUT3_DEFAULTS.kScale;
    var marginCapRatio = (cfg && cfg.marginCapRatio) || CUT3_DEFAULTS.marginCapRatio;
    var max1 = -Infinity, max2 = -Infinity;
    var sum = 0, sqSum = 0, cnt = 0;
    for (var i = 0; i < rawLogits.length; i++) {
      var v = rawLogits[i];
      if (!Number.isFinite(v)) continue;
      cnt++;
      sum += v;
      sqSum += v * v;
      if (v > max1) { max2 = max1; max1 = v; }
      else if (v > max2) { max2 = v; }
    }
    if (cnt === 0) return { sigmaEff: sigmaFloor, margin: 0, deltaEff: sigmaFloor };
    var mean = sum / cnt;
    var variance = Math.max(0, (sqSum / cnt) - (mean * mean));
    var std = Math.sqrt(variance);
    var margin = Number.isFinite(max2) ? Math.max(0, max1 - max2) : 0;
    var sigmaEff = clamp(Math.max(std, sigmaFloor), sigmaFloor, sigmaCeil);
    var cap = Math.min(24.0, Math.max(sigmaEff * 1.5, marginCapRatio * Math.max(margin, sigmaFloor)));
    var deltaEff = clamp(kScale * sigmaEff, 0.25, cap);
    return { sigmaEff: sigmaEff, margin: margin, deltaEff: deltaEff };
  }

  // DA-D-05: Smooth recency attenuation gate (eliminates binary cliff at repeatWindow)
  function computeSmoothRepGate(tokId, r, recSrc, repeatWindow, floor, gamma) {
    if (r <= 0 || !recSrc || recSrc.length === 0 || repeatWindow <= 0) return 1.0;
    var minAge = 0;
    var start = Math.max(0, recSrc.length - repeatWindow);
    for (var i = recSrc.length - 1; i >= start; i--) {
      if ((recSrc[i] | 0) === tokId) {
        minAge = recSrc.length - i; // 1 = most recent
        break;
      }
    }
    if (minAge === 0) return 1.0;
    var frac = (minAge - 1) / Math.max(1, repeatWindow - 1);
    return clamp(floor + (1 - floor) * Math.pow(frac, gamma), floor, 1.0);
  }

  function applyNodeBudgetDecay(node, budget, protectSet) {
    var l1 = 0;
    node.out.forEach(function (w) { l1 += Math.abs(w); });
    node.l1Sum = l1;
    var guard = 0;
    while (node.l1Sum > budget && node.out.size > 0 && guard < 64) {
      guard++;
      var toDel = [];
      var newL1 = 0;
      var decremented = 0;
      node.out.forEach(function (w, tok) {
        if (protectSet && protectSet.has(tok) && Math.abs(w) <= 1) {
          newL1 += Math.abs(w);
          return;
        }
        var nw = w > 0 ? w - 1 : (w < 0 ? w + 1 : 0);
        if (nw === 0) {
          toDel.push(tok);
        } else {
          node.out.set(tok, nw);
          newL1 += Math.abs(nw);
        }
        decremented++;
      });
      for (var i = 0; i < toDel.length; i++) node.out.delete(toDel[i]);
      node.l1Sum = newL1;
      if (decremented === 0) break;
    }
  }

  function genesisProfileKey(node, kDom) {
    if (!node || !node.out || node.out.size === 0) return null;
    var entries = [];
    node.out.forEach(function (w, v) {
      if (w !== 0) entries.push({ v: v, w: w, absW: Math.abs(w) });
    });
    if (entries.length === 0) return null;
    entries.sort(function (a, b) {
      if (b.absW !== a.absW) return b.absW - a.absW;
      return a.v - b.v;
    });
    if (entries[0].absW < 2) return null;
    var k = Math.min(kDom, entries.length);
    var parts = [String(node.tier || 8)];
    for (var i = 0; i < k; i++) {
      parts.push(entries[i].v + ':' + (entries[i].w > 0 ? '+' : '-'));
    }
    return parts.join('|');
  }

  // DA-D-06: Divergence & degree-cap checked merge predicate
  function canMergeGenesis(primary, sec, cfg) {
    if (!primary || !sec || primary.id === sec.id) return { ok: false, reason: 'self' };
    if ((primary.tier || 8) !== (sec.tier || 8)) return { ok: false, reason: 'tier' };
    // Signature Hamming check (only if both carry same-length ternary signatures)
    if (primary.ternarySig && sec.ternarySig && primary.ternarySig.length === sec.ternarySig.length && primary.ternarySig.length > 0) {
      var h = 0;
      for (var i = 0; i < primary.ternarySig.length; i++) {
        if (primary.ternarySig[i] !== sec.ternarySig[i]) h++;
      }
      if ((h / primary.ternarySig.length) > cfg.maxSigHammingFrac) {
        return { ok: false, reason: 'sig_hamming' };
      }
    }
    var union = new Set();
    primary.out.forEach(function (_w, k) { union.add(k); });
    sec.out.forEach(function (_w, k) { union.add(k); });
    if (union.size > cfg.maxOutPerNode) {
      return { ok: false, reason: 'degree_cap' };
    }
    var dot = 0, nA = 0, nB = 0, conflicts = 0;
    union.forEach(function (tok) {
      var wA = primary.out.has(tok) ? primary.out.get(tok) : 0;
      var wB = sec.out.has(tok) ? sec.out.get(tok) : 0;
      if (wA * wB < 0 && Math.min(Math.abs(wA), Math.abs(wB)) >= 2) conflicts++;
      dot += wA * wB;
      nA += wA * wA;
      nB += wB * wB;
    });
    if (conflicts > cfg.maxSignConflicts) return { ok: false, reason: 'sign_conflict' };
    var cos = (nA > 0 && nB > 0) ? (dot / (Math.sqrt(nA) * Math.sqrt(nB))) : 0;
    if (cos < cfg.minMergeCosine) return { ok: false, reason: 'low_cosine' };
    return { ok: true, reason: 'compatible' };
  }

  // DA-D-02: Zero-backprop top-K teacher logit rank-to-integer quantizer
  function quantizeTeacherTopK(logits, K, iMax) {
    if (!logits || !logits.length) return [];
    var capK = Math.max(1, Math.min(K || 8, logits.length));
    var maxI = Math.max(1, iMax || 16);
    var cands = [];
    for (var i = 0; i < logits.length; i++) {
      var lv = logits[i];
      if (Number.isFinite(lv)) cands.push({ tok: i, val: lv });
    }
    cands.sort(function (a, b) {
      if (b.val !== a.val) return b.val - a.val;
      return a.tok - b.tok;
    });
    if (cands.length === 0) return [];
    var take = Math.min(capK, cands.length);
    var top1Val = cands[0].val;
    var out = [];
    for (var r = 0; r < take; r++) {
      var c = cands[r];
      var rankScore = Math.max(1, maxI - Math.floor((r * (maxI - 1)) / Math.max(1, take - 1)));
      var gapPen = Math.min(3, Math.floor(Math.max(0, top1Val - c.val) / 2));
      var incl = clamp(rankScore - gapPen, 1, maxI);
      out.push({ tok: c.tok, rank: r, incl: incl, rarePin: (r > 0 && incl <= 4) });
    }
    return out;
  }

  // DA-D-01/02: Standalone discrete zero-backprop teacher->student distiller (S_distill / F_distill)
  function PedlerCut3Distiller(cfg) {
    this.cfg = sanitizeConfig(cfg);
    this.S_distill = new Map();
    this.unigramPrior = new Map();
    this.stats = {
      teacherQueriesUsed: 0,
      distillStates: 0,
      backpropOps: 0,
      duplicatedWeightBytes: 0
    };
  }

  PedlerCut3Distiller.prototype._stateKey = function (recentIds, ctxLen) {
    var start = Math.max(0, recentIds.length - ctxLen);
    var parts = [];
    for (var i = start; i < recentIds.length; i++) parts.push(recentIds[i] | 0);
    return 'k' + ctxLen + ':' + fnv1a64Hex(parts.join(','));
  };

  PedlerCut3Distiller.prototype.observeTeacherStep = function (recentIds, teacherLogits, chosenTok) {
    if (!recentIds || !recentIds.length || !teacherLogits || !teacherLogits.length) return;
    this.stats.teacherQueriesUsed += 1;
    var q = quantizeTeacherTopK(teacherLogits, this.cfg.kDistill, this.cfg.iMax);
    var orders = [3, 2, 1];
    for (var oi = 0; oi < orders.length; oi++) {
      var kLen = orders[oi];
      if (recentIds.length < kLen) continue;
      var sKey = this._stateKey(recentIds, kLen);
      var st = this.S_distill.get(sKey);
      if (!st && this.S_distill.size < this.cfg.maxDistillStates) {
        st = { id: sKey, tier: kLen, hits: 0, out: new Map(), rarePins: new Set(), l1Sum: 0 };
        this.S_distill.set(sKey, st);
      }
      if (!st) continue;
      st.hits += 1;
      for (var qi = 0; qi < q.length; qi++) {
        var item = q[qi];
        if (!st.out.has(item.tok) && st.out.size >= this.cfg.maxDistillOutPerState) continue;
        var oldW = st.out.has(item.tok) ? st.out.get(item.tok) : 0;
        var step = oldW === 0 ? item.incl : Math.sign(item.incl - oldW);
        var nw = clamp(oldW + step, 1, this.cfg.iMax);
        st.out.set(item.tok, nw);
        if (item.rarePin) st.rarePins.add(item.tok);
      }
      applyNodeBudgetDecay(st, this.cfg.distillNodeBudget, st.rarePins);
    }
    if (chosenTok !== undefined && chosenTok !== null) {
      var ct = chosenTok | 0;
      var prevU = this.unigramPrior.has(ct) ? this.unigramPrior.get(ct) : 0;
      this.unigramPrior.set(ct, Math.min(this.cfg.iMax * 8, prevU + 1));
    }
    this.stats.distillStates = this.S_distill.size;
  };

  PedlerCut3Distiller.prototype.scoreStandalone = function (recentIds, nVocab, scratchOut, recentRepWindow) {
    var out = (scratchOut && scratchOut.length === nVocab) ? scratchOut : new Float32Array(nVocab);
    out.fill(this.cfg.distillBaseLogit);
    var weights = [0, 0.25, 0.5, 1.0]; // k=1,2,3
    var recSet = new Set();
    if (recentRepWindow && recentRepWindow > 0 && recentIds) {
      var rStart = Math.max(0, recentIds.length - recentRepWindow);
      for (var ri = rStart; ri < recentIds.length; ri++) recSet.add(recentIds[ri] | 0);
    }
    var matchedAny = false;
    for (var kLen = 3; kLen >= 1; kLen--) {
      if (!recentIds || recentIds.length < kLen) continue;
      var st = this.S_distill.get(this._stateKey(recentIds, kLen));
      if (!st || st.out.size === 0) continue;
      matchedAny = true;
      var wk = weights[kLen];
      var self = this;
      st.out.forEach(function (w, tok) {
        if (tok < 0 || tok >= nVocab) return;
        var gRep = (recSet.has(tok) && w > 0) ? 0.15 : 1.0;
        out[tok] += wk * self.cfg.distillScale * (w / self.cfg.iMax) * gRep;
      });
    }
    if (this.unigramPrior.size > 0) {
      var maxU = 1;
      this.unigramPrior.forEach(function (c) { if (c > maxU) maxU = c; });
      this.unigramPrior.forEach(function (c, tok) {
        if (tok >= 0 && tok < nVocab) {
          out[tok] += 0.05 * (c / maxU);
        }
      });
    }
    return { logits: out, matchedAny: matchedAny };
  };

  PedlerCut3Distiller.prototype.exportSnapshot = function () {
    var states = [];
    this.S_distill.forEach(function (st) {
      var edges = [];
      st.out.forEach(function (w, tok) { edges.push([tok, w, st.rarePins.has(tok) ? 1 : 0]); });
      states.push([st.id, st.tier, st.hits, edges]);
    });
    var unigrams = [];
    this.unigramPrior.forEach(function (c, tok) { unigrams.push([tok, c]); });
    return {
      schema: 'pedler_distilled_states_v1',
      cfg: { kDistill: this.cfg.kDistill, iMax: this.cfg.iMax, distillNodeBudget: this.cfg.distillNodeBudget },
      states: states,
      unigrams: unigrams,
      stats: Object.assign({}, this.stats, { duplicatedWeightBytes: 0, backpropOps: 0 })
    };
  };

  PedlerCut3Distiller.fromSnapshot = function (snap) {
    if (!snap || snap.schema !== 'pedler_distilled_states_v1') {
      throw new Error('Invalid snapshot schema for PedlerCut3Distiller');
    }
    var d = new PedlerCut3Distiller(snap.cfg || {});
    var states = snap.states || [];
    for (var i = 0; i < states.length && d.S_distill.size < d.cfg.maxDistillStates; i++) {
      var row = states[i];
      var outMap = new Map();
      var rarePins = new Set();
      var l1 = 0;
      var edges = row[3] || [];
      for (var j = 0; j < edges.length && outMap.size < d.cfg.maxDistillOutPerState; j++) {
        var e = edges[j];
        var tok = e[0] | 0;
        var w = clamp(e[1] | 0, 1, d.cfg.iMax);
        outMap.set(tok, w);
        l1 += Math.abs(w);
        if (e[2]) rarePins.add(tok);
      }
      d.S_distill.set(row[0], { id: row[0], tier: row[1] | 0, hits: row[2] | 0, out: outMap, rarePins: rarePins, l1Sum: l1 });
    }
    var uni = snap.unigrams || [];
    for (var u = 0; u < uni.length; u++) {
      d.unigramPrior.set(uni[u][0] | 0, uni[u][1] | 0);
    }
    d.stats.distillStates = d.S_distill.size;
    d.stats.teacherQueriesUsed = (snap.stats && snap.stats.teacherQueriesUsed) || 0;
    d.stats.backpropOps = 0;
    d.stats.duplicatedWeightBytes = 0;
    return d;
  };

  /**
   * Canonical PEDLER Cut 3 Substrate:
   * P = (I, G_compile + G_spawn + G_assoc + G_genesis + G_mitosis + G_distill, U, S_0 + ΔS_t + S_distill, F_0 + ΔF_t, *)
   */
  function PedlerCut1Substrate(model, ggufData, cfg) {
    this.model = model;
    this.ggufData = ggufData || (model && model.ggufData) || null;
    this.cfg = sanitizeConfig(cfg);
    this.I = 'gguf:tok_embd';
    this.S0 = new Map();
    this.F0 = [];
    this.U0 = new Map();
    this.deltaS = new Map();
    this.deltaF = [];
    this._deltaFHead = 0;
    this._aliasMap = new Map();
    this._lshBands = [new Map(), new Map(), new Map(), new Map()];
    this._nodeHistory = [];
    this._tokBackoff = new Map();
    this._recentTokens = [];
    this._recScratchSet = new Set();
    this._lastTokenId = null;
    this._lastDeltaNodeId = null;
    this._t3EntropySum = 0;
    this._sumAbsLogitDelta = 0;
    this._sumAbsUnscaledDelta = 0;
    this.distiller = new PedlerCut3Distiller(this.cfg);
    this.schedule = [];
    this.stats = {
      nodeCount: 0,
      edgeCount: 0,
      scheduleLen: 0,
      duplicatedWeightBytes: 0,
      backingWeightBytes: 0,
      metaBytes: 0,
      dynamicMetaBytes: 0,
      metaOverheadPct: 0,
      t3TapsCaptured: 0,
      spawnedDeltaNodes: 0,
      deltaInclinedEdges: 0,
      kvMonotonicSlots: 0,
      refined16BucketNodes: 0,
      genesisMerges: 0,
      mergesRejectedDivergence: 0,
      mergesRejectedDegree: 0,
      mitosisSplits: 0,
      aliasCyclesBroken: 0,
      aliasEvicted: 0,
      deltaSEvicted: 0,
      deltaFEvicted: 0,
      lagEdgeUpdates: 0,
      lagHits: 0,
      backoffHits: 0,
      coarseShadowUpdates: 0,
      causalInterventions: 0,
      top1Flips: 0,
      maxAbsLogitDelta: 0,
      meanAbsLogitDelta: 0,
      meanAbsUnscaledDelta: 0,
      ggufForwardCalls: 0,
      distillOnlySteps: 0,
      distillAbstentions: 0
    };
    this.compile();
    this.modelFingerprint = fnv1a64Hex(
      ((this.model && this.model.hparams && this.model.hparams.nLayers) || 0) + ':' +
      ((this.model && this.model.hparams && this.model.hparams.nEmbd) || 0) + ':' +
      ((this.model && this.model.hparams && this.model.hparams.nVocab) || 0) + ':' +
      this.stats.backingWeightBytes
    );
  }

  // DA-D-10: Hardened recursive ArrayBuffer / TypedArray reachability & copy check
  // Scans both deltaS nodes and top-level substrate properties (and nested Map/Set/Array/Object graphs),
  // detecting aliased teacher ArrayBuffers, byte-identical copied teacher weight buffers, and _rawWeightCopy payloads.
  PedlerCut1Substrate.prototype.measureDuplicatedWeightBytes = function () {
    var modelBufs = new WeakSet();
    var teacherViews = [];
    var m = this.model;
    if (m && m.tensors) {
      var visitTensor = function (t) {
        if (t && t.data && t.data.buffer && typeof t.data.buffer === 'object') {
          modelBufs.add(t.data.buffer);
          if (t.data.byteLength >= 64) {
            teacherViews.push(new Uint8Array(t.data.buffer, t.data.byteOffset || 0, t.data.byteLength));
          }
        }
      };
      visitTensor(m.tensors.tokenEmbd);
      visitTensor(m.tensors.outputNorm);
      visitTensor(m.tensors.output);
      var layers = m.tensors.layers || [];
      for (var i = 0; i < layers.length; i++) {
        var l = layers[i] || {};
        visitTensor(l.attnNorm); visitTensor(l.wq); visitTensor(l.wk); visitTensor(l.wv); visitTensor(l.wo);
        visitTensor(l.ffnNorm); visitTensor(l.wGate); visitTensor(l.wUp); visitTensor(l.wDown);
      }
    }

    var matchesTeacherBytes = function (u8) {
      if (!u8 || u8.byteLength < 64 || teacherViews.length === 0) return false;
      for (var ti = 0; ti < teacherViews.length; ti++) {
        var tv = teacherViews[ti];
        if (tv.byteLength !== u8.byteLength) continue;
        if (tv[0] !== u8[0] || tv[tv.byteLength - 1] !== u8[u8.byteLength - 1] || tv[tv.byteLength >> 1] !== u8[u8.byteLength >> 1]) {
          continue;
        }
        var same = true;
        for (var bi = 0; bi < tv.byteLength; bi++) {
          if (tv[bi] !== u8[bi]) { same = false; break; }
        }
        if (same) return true;
      }
      return false;
    };

    var dupBytes = 0;
    var visited = new WeakSet();
    var countedBufs = new WeakSet();
    var skipTopKeys = { model: true, ggufData: true, _origForward: true, _srhtPlan: true };

    var inspectBuffer = function (buf, viewByteOffset, viewByteLen, isExplicitCopy) {
      if (!buf || typeof buf !== 'object') return;
      var len = viewByteLen || buf.byteLength || 0;
      if (len <= 0) return;
      if (isExplicitCopy) {
        if (!countedBufs.has(buf)) {
          countedBufs.add(buf);
          dupBytes += len;
        }
        return;
      }
      if (modelBufs.has(buf)) {
        if (!countedBufs.has(buf)) {
          countedBufs.add(buf);
          dupBytes += len;
        }
        return;
      }
      if (len >= 64 && !countedBufs.has(buf)) {
        var u8 = new Uint8Array(buf, viewByteOffset || 0, len);
        if (matchesTeacherBytes(u8)) {
          countedBufs.add(buf);
          dupBytes += len;
        }
      }
    };

    var walk = function (obj, depth) {
      if (!obj || typeof obj !== 'object' || depth > 8) return;
      if (obj === m || obj === selfRef.ggufData) return;
      if (obj instanceof ArrayBuffer) {
        inspectBuffer(obj, 0, obj.byteLength, false);
        return;
      }
      if (ArrayBuffer.isView(obj)) {
        inspectBuffer(obj.buffer, obj.byteOffset, obj.byteLength, false);
        return;
      }
      if (visited.has(obj)) return;
      visited.add(obj);

      if (obj instanceof Map) {
        obj.forEach(function (v) { walk(v, depth + 1); });
        return;
      }
      if (obj instanceof Set) {
        obj.forEach(function (v) { walk(v, depth + 1); });
        return;
      }
      if (Array.isArray(obj)) {
        for (var ai = 0; ai < obj.length; ai++) walk(obj[ai], depth + 1);
        return;
      }

      var keys = Object.keys(obj);
      for (var ki = 0; ki < keys.length; ki++) {
        var k = keys[ki];
        if (depth === 0 && skipTopKeys[k]) continue;
        var val = obj[k];
        if (!val || typeof val !== 'object') continue;
        if (k === '_rawWeightCopy') {
          if (val instanceof ArrayBuffer) {
            inspectBuffer(val, 0, val.byteLength, true);
          } else if (ArrayBuffer.isView(val)) {
            inspectBuffer(val.buffer, val.byteOffset, val.byteLength, true);
          } else if (typeof val.byteLength === 'number' && val.byteLength > 0) {
            dupBytes += val.byteLength;
          }
          continue;
        }
        walk(val, depth + 1);
      }
    };

    var selfRef = this;
    walk(this, 0);
    this.stats.duplicatedWeightBytes = dupBytes;
    return dupBytes;
  };

  PedlerCut1Substrate.prototype.updateDynamicMetaBytes = function () {
    this.stats.dynamicMetaBytes = this.deltaS.size * 112 + this.deltaF.length * 13 + this._aliasMap.size * 64;
    return this.stats.dynamicMetaBytes;
  };

  // DA-D-06: Cycle-safe path-compressed alias resolution
  PedlerCut1Substrate.prototype._resolveNodeId = function (id) {
    if (!id) return null;
    var cur = id;
    var prev = id;
    var visited = new Set();
    var chain = [];
    while (this._aliasMap.has(cur)) {
      if (visited.has(cur)) {
        // Cycle detected: break offending edge without writing corrupted compression
        this._aliasMap.delete(prev);
        this.stats.aliasCyclesBroken += 1;
        return prev;
      }
      visited.add(cur);
      chain.push(cur);
      prev = cur;
      cur = this._aliasMap.get(cur);
    }
    for (var i = 0; i < chain.length; i++) {
      this._aliasMap.set(chain[i], cur);
    }
    return cur;
  };

  PedlerCut1Substrate.prototype._pruneAliasMap = function () {
    while (this._aliasMap.size > this.cfg.maxAliases) {
      var oldest = this._aliasMap.keys().next().value;
      if (oldest === undefined) break;
      this._aliasMap.delete(oldest);
      this.stats.aliasEvicted += 1;
    }
  };

  PedlerCut1Substrate.prototype._indexLshNode = function (nodeId, sig16) {
    for (var b = 0; b < 4; b++) {
      var key = (sig16 >>> (b * 4)) & 0xF;
      var bandMap = this._lshBands[b];
      var arr = bandMap.get(key);
      if (!arr) { arr = []; bandMap.set(key, arr); }
      arr.push(nodeId);
      if (arr.length > this.cfg.maxBandCandidates) arr.shift();
    }
  };

  PedlerCut1Substrate.prototype._findNearestLshNode = function (sig16, tier) {
    var maxDist = tier === 16 ? this.cfg.hammingReuseMax : Math.min(1, this.cfg.hammingReuseMax);
    var bestNode = null;
    var bestDist = maxDist + 1;
    var seen = new Set();
    for (var b = 0; b < 4; b++) {
      var key = (sig16 >>> (b * 4)) & 0xF;
      var arr = this._lshBands[b].get(key);
      if (!arr) continue;
      for (var i = 0; i < arr.length; i++) {
        var cid = this._resolveNodeId(arr[i]);
        if (!cid || seen.has(cid)) continue;
        seen.add(cid);
        var cand = this.deltaS.get(cid);
        if (!cand || cand.sig16 === undefined) continue;
        var d = popcount16(sig16 ^ cand.sig16);
        if (d < bestDist || (d === bestDist && bestNode && cand.hits > bestNode.hits)) {
          bestDist = d;
          bestNode = cand;
        }
      }
    }
    return bestNode;
  };

  PedlerCut1Substrate.prototype._addS0 = function (id, opType, layerIdx, area, tensorName) {
    var node = {
      id: id, kind: 'GGUF_OP', opType: opType, layerIdx: layerIdx,
      area: area || 'ASSOCIATION', immutable: true, temperature: 0, tensorName: tensorName || null
    };
    this.S0.set(id, node);
    this.U0.set(id, { key: id, opType: opType, layerIdx: layerIdx });
    return node;
  };

  PedlerCut1Substrate.prototype._addF0 = function (fromId, toId, inputKey, tensorObj) {
    var ref = null;
    if (tensorObj && tensorObj.data) {
      ref = {
        name: tensorObj.name || inputKey,
        ggmlType: tensorObj.type !== undefined ? tensorObj.type : tensorObj.ggml_type,
        byteOffset: tensorObj.data.byteOffset || 0,
        byteLength: tensorObj.data.byteLength || 0,
        zeroCopy: true
      };
    }
    var edge = {
      id: 'f0:' + this.F0.length, fromId: fromId, toId: toId,
      inputKey: inputKey, polarity: 1, immutable: true, tensorRef: ref
    };
    this.F0.push(edge);
    return edge;
  };

  PedlerCut1Substrate.prototype.compile = function () {
    this.S0.clear();
    this.F0.length = 0;
    this.U0.clear();
    var m = this.model;
    var hp = (m && m.hparams)
      ? m.hparams
      : { nLayers: (m && m.nLayers !== undefined) ? m.nLayers : 1, nEmbd: (m && m.nEmbd) || 64, nVocab: (m && m.nVocab) || 256 };
    var tensors = (m && m.tensors) ? m.tensors : {};
    var layers = (tensors && tensors.layers) ? tensors.layers : [];
    var nLayers = hp.nLayers !== undefined ? hp.nLayers : (layers.length || 0);

    var seenBuffers = new WeakMap();
    var seenNonBuf = new Set();
    var backingBytes = 0;
    function accountTensor(t) {
      if (!t || !t.data) return;
      var byteOff = t.data.byteOffset || 0;
      var byteLen = t.data.byteLength || 0;
      if (t.data.buffer && typeof t.data.buffer === 'object') {
        var key = byteOff + ':' + byteLen;
        var seen = seenBuffers.get(t.data.buffer);
        if (!seen) { seen = new Set(); seenBuffers.set(t.data.buffer, seen); }
        if (!seen.has(key)) { seen.add(key); backingBytes += byteLen; }
      } else {
        var sig = (t.name || '') + ':' + byteOff + ':' + byteLen;
        if (!seenNonBuf.has(sig)) { seenNonBuf.add(sig); backingBytes += byteLen; }
      }
    }

    var nodeIds = [];
    var prevId = 'gguf:tok_embd';
    this._addS0(prevId, 'EMB', -1, 'TEXT_SENSORY', 'token_embd.weight');
    accountTensor(tensors.tokenEmbd);
    nodeIds.push(prevId);

    for (var l = 0; l < nLayers; l++) {
      var lObj = layers[l] || {};
      var opTensorMap = {
        attn_norm: lObj.attnNorm, q_proj: lObj.wq, k_proj: lObj.wk, v_proj: lObj.wv,
        attn_out_proj: lObj.wo, ffn_norm: lObj.ffnNorm,
        ffn_gate_up: lObj.wGate || lObj.wUp, ffn_down: lObj.wDown
      };
      for (var k = 0; k < LAYER_OPS.length; k++) {
        var opName = LAYER_OPS[k];
        var nid = 'gguf:blk.' + l + '.' + opName;
        var tObj = opTensorMap[opName] || null;
        accountTensor(tObj);
        if (opName === 'ffn_gate_up' && lObj.wUp) accountTensor(lObj.wUp);
        this._addS0(nid, opName.toUpperCase(), l, 'ASSOCIATION', tObj && tObj.name ? tObj.name : null);
        this._addF0(prevId, nid, 'port:' + opName, tObj);
        nodeIds.push(nid);
        prevId = nid;
      }
    }

    var normId = 'gguf:output_norm';
    this._addS0(normId, 'RMSNORM', -1, 'ASSOCIATION', 'output_norm.weight');
    accountTensor(tensors.outputNorm);
    this._addF0(prevId, normId, 'port:output_norm', tensors.outputNorm);
    nodeIds.push(normId);

    var lmId = 'gguf:lm_head';
    this._addS0(lmId, 'LM_HEAD', -1, 'ASSOCIATION', 'output.weight');
    accountTensor(tensors.output);
    this._addF0(normId, lmId, 'port:lm_head', tensors.output);
    nodeIds.push(lmId);

    var sampId = 'pedler:sampler_stochastic';
    this._addS0(sampId, 'SAMPLER_STOCHASTIC', -1, 'ASSOCIATION', null);
    this._addF0(lmId, sampId, 'port:logits', null);
    nodeIds.push(sampId);

    this.schedule = kahnTopologicalSort(nodeIds, this.F0);
    var metaBytes = this.S0.size * 112 + this.F0.length * 96 + this.schedule.length * 16;
    this.stats.nodeCount = this.S0.size;
    this.stats.edgeCount = this.F0.length;
    this.stats.scheduleLen = this.schedule.length;
    this.stats.backingWeightBytes = backingBytes;
    this.stats.metaBytes = metaBytes;
    this.stats.metaOverheadPct = backingBytes > 0 ? Number(((metaBytes / backingBytes) * 100).toFixed(4)) : 0;
    this.measureDuplicatedWeightBytes();
    this.updateDynamicMetaBytes();
    return this.stats;
  };

  PedlerCut1Substrate.prototype._reinforceEdgeWithDelta = function (container, tokId, delta, maxOut, budget) {
    if (!container || delta === 0) return;
    var v = tokId | 0;
    var hasEdge = container.out.has(v);
    if (!hasEdge && container.out.size >= maxOut) {
      var weakTok = null, weakAbs = Infinity;
      container.out.forEach(function (w, key) {
        var aw = Math.abs(w);
        if (aw < weakAbs) { weakAbs = aw; weakTok = key; }
      });
      if (weakTok !== null && weakAbs <= Math.abs(delta)) {
        container.out.delete(weakTok);
      } else {
        return;
      }
    }
    var oldW = container.out.has(v) ? container.out.get(v) : 0;
    if (oldW * delta < 0) container.conflictCount = (container.conflictCount || 0) + 1;
    var newW = clamp(oldW + delta, -this.cfg.iMax, this.cfg.iMax);
    if (newW === 0) container.out.delete(v);
    else container.out.set(v, newW);
    applyNodeBudgetDecay(container, budget, container.rarePins);
  };

  PedlerCut1Substrate.prototype._reinforcePredecessorEdge = function (prevNode, tokId, isPrefill) {
    if (!prevNode) return;
    var v = tokId | 0;
    var delta = 0;
    if (this._lastTokenId !== null && v === this._lastTokenId) {
      delta = -1;
    } else if (this._recentTokens.indexOf(v) !== -1) {
      delta = 0;
    } else {
      delta = isPrefill ? this.cfg.etaPrefill : this.cfg.etaDecode;
    }
    this._reinforceEdgeWithDelta(prevNode, v, delta, this.cfg.maxOutPerNode, this.cfg.nodeBudget);
  };

  // DA-D-07: Fair LFU + recency-aged deltaS eviction
  PedlerCut1Substrate.prototype._evictOneDeltaSNode = function (protectedId) {
    var nowTap = this.stats.t3TapsCaptured;
    var cool = Math.max(1, this.cfg.evictCooldownTaps);
    var victim = null;
    var victimScore = Infinity;
    this.deltaS.forEach(function (n) {
      if (n.id === protectedId) return;
      var age = Math.max(0, nowTap - (n.lastTap || 0));
      var sc = (n.hits * (1 + (n.l1Sum || 0))) / (1 + age / cool);
      if (sc < victimScore || (sc === victimScore && victim && (n.lastTap || 0) < (victim.lastTap || 0))) {
        victimScore = sc;
        victim = n;
      }
    });
    if (!victim) return false;
    this.deltaS.delete(victim.id);
    this.stats.deltaSEvicted += 1;
    return true;
  };

  // DA-D-06: Divergence-checked G_genesis merge with batch decay & alias cap
  PedlerCut1Substrate.prototype.runGenesisMerge = function () {
    var activeId = this._resolveNodeId(this._lastDeltaNodeId);
    var groups = new Map();
    var self = this;

    this.deltaS.forEach(function (node) {
      if (node.id === activeId) return;
      if (node.hits < self.cfg.minMergeHits) return;
      if (!node.out || node.out.size === 0) return;
      var key = genesisProfileKey(node, self.cfg.kDom);
      if (!key) return;
      var bucket = groups.get(key);
      if (!bucket) { bucket = []; groups.set(key, bucket); }
      bucket.push(node);
    });

    var merges = 0;
    groups.forEach(function (bucket) {
      if (bucket.length < 2 || merges >= self.cfg.maxMergesPerPass) return;
      bucket.sort(function (a, b) {
        if (b.hits !== a.hits) return b.hits - a.hits;
        if (a.firstPos !== b.firstPos) return a.firstPos - b.firstPos;
        return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
      });
      var primary = bucket[0];
      var mergedAny = false;
      for (var i = 1; i < bucket.length && merges < self.cfg.maxMergesPerPass; i++) {
        var sec = bucket[i];
        if (self.cfg.strictGenesisCheck) {
          var check = canMergeGenesis(primary, sec, self.cfg);
          if (!check.ok) {
            if (check.reason === 'degree_cap') self.stats.mergesRejectedDegree += 1;
            else self.stats.mergesRejectedDivergence += 1;
            continue;
          }
        }
        sec.out.forEach(function (w, tok) {
          var prevW = primary.out.has(tok) ? primary.out.get(tok) : 0;
          var nw = clamp(prevW + w, -self.cfg.iMax, self.cfg.iMax);
          if (nw === 0) primary.out.delete(tok);
          else primary.out.set(tok, nw);
        });
        primary.hits += sec.hits;
        if (!primary.mergedFrom) primary.mergedFrom = [];
        primary.mergedFrom.push({ id: sec.id, tier: sec.tier, firstPos: sec.firstPos });
        if (primary.mergedFrom.length > 3) primary.mergedFrom.shift();
        self._aliasMap.set(sec.id, primary.id);
        self._pruneAliasMap();
        self.deltaS.delete(sec.id);
        self.stats.genesisMerges += 1;
        merges += 1;
        mergedAny = true;
      }
      if (mergedAny) {
        applyNodeBudgetDecay(primary, self.cfg.nodeBudget, primary.rarePins);
      }
    });

    this.stats.spawnedDeltaNodes = this.deltaS.size;
    this.updateDynamicMetaBytes();
    return merges;
  };

  // DA-D-06: G_mitosis un-merge / split recovery on entropy jump or conflict accumulation
  PedlerCut1Substrate.prototype.runGenesisMitosis = function () {
    var activeId = this._resolveNodeId(this._lastDeltaNodeId);
    var splits = 0;
    var candidates = [];
    var self = this;
    this.deltaS.forEach(function (node) {
      if (node.id === activeId) return;
      if (node.hits < self.cfg.mitosisMinHits) return;
      if (!node.out || node.out.size < self.cfg.mitosisMinOut) return;
      var baseE = node.baseEntropy !== undefined ? node.baseEntropy : node.entropy;
      var entJump = (node.entropy || 0) - baseE;
      if (entJump >= self.cfg.mitosisEntropyJump || (node.conflictCount || 0) >= 3) {
        candidates.push(node);
      }
    });
    for (var i = 0; i < candidates.length && splits < this.cfg.maxMitosisPerPass; i++) {
      if (this.deltaS.size >= this.cfg.maxDeltaNodes) break;
      var node = candidates[i];
      var outA = new Map();
      var outB = new Map();
      var idx = 0;
      node.out.forEach(function (w, tok) {
        if ((idx & 1) === 0) outA.set(tok, w);
        else outB.set(tok, w);
        idx++;
      });
      if (outA.size === 0 || outB.size === 0) continue;
      node.out = outA;
      node.baseEntropy = node.entropy;
      node.conflictCount = 0;
      applyNodeBudgetDecay(node, this.cfg.nodeBudget, node.rarePins);
      var childId = node.id + ':m' + this.stats.mitosisSplits;
      var child = {
        id: childId, coarseId: node.coarseId, tier: node.tier,
        ternarySig: node.ternarySig, firstPos: node.firstPos, lastPos: node.lastPos,
        lastTap: this.stats.t3TapsCaptured, hits: Math.max(1, Math.floor(node.hits / 2)),
        entropy: node.entropy, baseEntropy: node.entropy, conflictCount: 0,
        out: outB, l1Sum: 0
      };
      applyNodeBudgetDecay(child, this.cfg.nodeBudget, null);
      this.deltaS.set(childId, child);
      if (node.mergedFrom && node.mergedFrom.length > 0) {
        var popped = node.mergedFrom.pop();
        if (popped && popped.id) this._aliasMap.delete(popped.id);
      }
      this.stats.mitosisSplits += 1;
      splits += 1;
    }
    this.stats.spawnedDeltaNodes = this.deltaS.size;
    return splits;
  };

  PedlerCut1Substrate.prototype._pushDeltaFEdge = function (fromId, toId, pos) {
    var rec = { fromId: fromId, toId: toId, polarity: 1, pos: pos };
    if (this.deltaF.length < this.cfg.maxDeltaEdges) {
      this.deltaF.push(rec);
    } else {
      // DA-D-07: Circular ring buffer overwrite instead of permanent freeze
      this.deltaF[this._deltaFHead] = rec;
      this._deltaFHead = (this._deltaFHead + 1) % this.cfg.maxDeltaEdges;
      this.stats.deltaFEvicted += 1;
    }
    this.stats.deltaInclinedEdges = this.deltaF.length;
  };

  PedlerCut1Substrate.prototype.observeT3Tap = function (pos, tokenId, xbResidual, logits, isPrefill) {
    this.stats.t3TapsCaptured += 1;
    var hasResidual = Boolean(xbResidual && xbResidual.length > 0);
    var coarseSig = hasResidual ? computeTernarySig(xbResidual, 8) : '';
    var entropy = computeShannonEntropyBits(logits);
    this._t3EntropySum += entropy;

    var tok = tokenId | 0;
    var curNode = null;
    var sig16 = undefined;
    var coarseId = 'dS8:' + fnv1a64Hex(coarseSig + ':' + tok);
    var useFine = hasResidual && entropy > this.cfg.hSpawn;
    var tier = useFine ? 16 : 8;
    var sig = useFine ? computeTernarySig(xbResidual, 16) : coarseSig;

    if (this.cfg.useSrhtLsh && hasResidual) {
      var plan = buildSrhtPlan(xbResidual.length, this.cfg.sketchSeed);
      var sk = computeSrhtSimHash16(xbResidual, plan);
      sig16 = sk.sig16;
      curNode = this._findNearestLshNode(sig16, tier);
    }

    var rawKey = (this.cfg.useSrhtLsh && hasResidual)
      ? ((tier === 16 ? 's16:' : 's8:') + (tier === 16 ? sig16.toString(16) : (sig16 & 0xFF).toString(16)))
      : ((useFine ? 'dS16:' : 'dS8:') + fnv1a64Hex(sig + ':' + tok));
    var key = curNode ? curNode.id : this._resolveNodeId(rawKey);

    if (!curNode && !this.deltaS.has(key) && this.deltaS.size >= this.cfg.maxDeltaNodes) {
      if (this.cfg.useGenesis) this.runGenesisMerge();
      if (this.deltaS.size >= this.cfg.maxDeltaNodes) {
        this._evictOneDeltaSNode(this._resolveNodeId(this._lastDeltaNodeId));
      }
    }

    if (!curNode) curNode = this.deltaS.get(key);
    if (!curNode && this.deltaS.size < this.cfg.maxDeltaNodes) {
      curNode = {
        id: key, coarseId: coarseId, tier: tier, ternarySig: sig, sig16: sig16,
        firstPos: pos, lastPos: pos, lastTap: this.stats.t3TapsCaptured,
        hits: 1, entropy: Number(entropy.toFixed(4)), baseEntropy: Number(entropy.toFixed(4)),
        conflictCount: 0, out: new Map(), l1Sum: 0
      };
      this.deltaS.set(key, curNode);
      if (this.cfg.useSrhtLsh && sig16 !== undefined) this._indexLshNode(key, sig16);
      if (tier === 16) this.stats.refined16BucketNodes += 1;
      this.stats.spawnedDeltaNodes = this.deltaS.size;
    } else if (curNode) {
      curNode.hits += 1;
      curNode.lastPos = pos;
      curNode.lastTap = this.stats.t3TapsCaptured;
      curNode.entropy = Number(entropy.toFixed(4));
    }

    // Also feed standalone zero-backprop G_distill when teacher logits are present
    if (logits && logits.length > 0 && this._recentTokens.length > 0) {
      this.distiller.observeTeacherStep(this._recentTokens, logits, tok);
    }

    var prevId = this._resolveNodeId(this._lastDeltaNodeId);
    if (this.cfg.useMultiLag) {
      // DA-D-04: Multi-lag associative chain k in {1, 2, 4, 8} + coarse shadow + token backoff
      for (var li = 0; li < this.cfg.lagSet.length; li++) {
        var k = this.cfg.lagSet[li];
        if (this._nodeHistory.length < k) continue;
        var ancId = this._resolveNodeId(this._nodeHistory[this._nodeHistory.length - k]);
        var ancNode = ancId ? this.deltaS.get(ancId) : null;
        if (!ancNode) continue;
        var dLag = 0;
        if (k === 1 && this._lastTokenId !== null && tok === this._lastTokenId) dLag = -1;
        else if (k === 1 && this._recentTokens.indexOf(tok) !== -1) dLag = 0;
        else dLag = isPrefill ? this.cfg.lagPrefillEta[li] : this.cfg.lagDecodeEta[li];
        if (dLag !== 0) {
          this._reinforceEdgeWithDelta(ancNode, tok, dLag, this.cfg.maxOutPerNode, this.cfg.nodeBudget);
          this.stats.lagEdgeUpdates += 1;
        }
      }
      if (this._lastTokenId !== null && tok !== this._lastTokenId) {
        var bEntry = this._tokBackoff.get(this._lastTokenId);
        if (!bEntry && this._tokBackoff.size < this.cfg.tokBackoffMaxNodes) {
          bEntry = { out: new Map(), l1Sum: 0, hits: 0 };
          this._tokBackoff.set(this._lastTokenId, bEntry);
        }
        if (bEntry) {
          bEntry.hits += 1;
          this._reinforceEdgeWithDelta(bEntry, tok, isPrefill ? this.cfg.etaPrefill : this.cfg.etaDecode, this.cfg.tokBackoffMaxOut, this.cfg.tokBackoffBudget);
        }
      }
      if (useFine && curNode && curNode.coarseId && !this.deltaS.has(curNode.coarseId) && this.deltaS.size < this.cfg.maxDeltaNodes) {
        this.deltaS.set(curNode.coarseId, {
          id: curNode.coarseId, coarseId: curNode.coarseId, tier: 8,
          ternarySig: coarseSig, firstPos: pos, lastPos: pos, lastTap: this.stats.t3TapsCaptured,
          hits: 1, entropy: Number(entropy.toFixed(4)), baseEntropy: Number(entropy.toFixed(4)),
          conflictCount: 0, out: new Map(), l1Sum: 0
        });
        this.stats.coarseShadowUpdates += 1;
      }
    } else if (prevId && curNode && prevId !== curNode.id) {
      var prevNode = this.deltaS.get(prevId);
      if (prevNode) this._reinforcePredecessorEdge(prevNode, tok, Boolean(isPrefill));
      this._pushDeltaFEdge(prevId, curNode.id, pos);
    } else if (prevId && curNode && prevId === curNode.id && this._lastTokenId !== null && tok === this._lastTokenId) {
      // Fix DA-D-04 reachable self-repeat penalty
      var selfNode = this.deltaS.get(prevId);
      if (selfNode) this._reinforceEdgeWithDelta(selfNode, tok, -1, this.cfg.maxOutPerNode, this.cfg.nodeBudget);
    }

    if (this.cfg.useMultiLag && prevId && curNode && prevId !== curNode.id) {
      this._pushDeltaFEdge(prevId, curNode.id, pos);
    }

    if (this.cfg.repeatWindow > 0) {
      this._recentTokens.push(tok);
      if (this._recentTokens.length > this.cfg.repeatWindow) this._recentTokens.shift();
    }
    if (curNode) {
      this._nodeHistory.push(curNode.id);
      if (this._nodeHistory.length > 8) this._nodeHistory.shift();
    }
    this._lastTokenId = tok;
    if (curNode) this._lastDeltaNodeId = curNode.id;

    if (this.cfg.useGenesis && this.stats.t3TapsCaptured > 0 && (this.stats.t3TapsCaptured % this.cfg.mergeInterval) === 0) {
      this.runGenesisMerge();
      this.runGenesisMitosis();
    }
    this.updateDynamicMetaBytes();
  };

  PedlerCut1Substrate.prototype.applyCut2CausalLogits = function (rawLogits, scratchOut, alphaOverride, recentTokensOverride) {
    if (!rawLogits || !rawLogits.length) return rawLogits;
    var alpha = sanitizeAlpha(alphaOverride !== undefined ? alphaOverride : this.cfg.alphaGate);
    if (alpha === 0) return rawLogits;

    var activeId = this._resolveNodeId(this._lastDeltaNodeId);
    var node = activeId ? this.deltaS.get(activeId) : null;
    var usedBackoff = false;
    if (!node || !node.out || node.out.size === 0) {
      if (node && node.coarseId && node.coarseId !== node.id) {
        var cId = this._resolveNodeId(node.coarseId);
        var cNode = cId ? this.deltaS.get(cId) : null;
        if (cNode && cNode.out && cNode.out.size > 0) node = cNode;
      }
      if ((!node || !node.out || node.out.size === 0) && this.cfg.useMultiLag && this._lastTokenId !== null) {
        var bNode = this._tokBackoff.get(this._lastTokenId);
        if (bNode && bNode.out && bNode.out.size > 0) {
          node = bNode;
          usedBackoff = true;
          this.stats.backoffHits += 1;
        }
      }
    }
    if (!node || !node.out || node.out.size === 0) return rawLogits;

    var n = rawLogits.length;
    var out = (scratchOut && scratchOut.length === n) ? scratchOut : new Float32Array(n);
    var rawBestId = 0, rawBestVal = -Infinity;
    for (var i = 0; i < n; i++) {
      var lv = rawLogits[i];
      out[i] = lv;
      if (Number.isFinite(lv) && lv > rawBestVal) { rawBestVal = lv; rawBestId = i; }
    }

    var sumPos = 0, cntPos = 0;
    var sumAll = 0, cntAll = 0;
    node.out.forEach(function (w) {
      sumAll += w; cntAll++;
      if (w > 0) { sumPos += w; cntPos++; }
    });
    if (cntAll === 0) return rawLogits;
    var muI = (this.cfg.latInhibPreserveSign && cntPos > 0) ? (sumPos / cntPos) : (sumAll / cntAll);

    // Zero-alloc reusable Set for repetition gating (DA-D-07)
    var recSrc = recentTokensOverride || this._recentTokens;
    var recStart = Math.max(0, recSrc.length - this.cfg.repeatWindow);
    this._recScratchSet.clear();
    for (var rIdx = recStart; rIdx < recSrc.length; rIdx++) this._recScratchSet.add(recSrc[rIdx] | 0);

    var effDeltaMax = this.cfg.calibrationMode === 'adaptive'
      ? computeLogitScale(rawLogits, this.cfg).deltaEff
      : this.cfg.deltaMax;

    var self = this;
    var appliedCount = 0;
    var stepAbsScaledSum = 0;
    var stepAbsUnscaledSum = 0;
    var stepMaxAbsScaled = 0;
    node.out.forEach(function (incl, tokId) {
      if (tokId < 0 || tokId >= n) return;
      if (!Number.isFinite(out[tokId])) return;
      var r = self.cfg.useLatInhib
        ? (self.cfg.latInhibPreserveSign && incl > 0
            ? Math.max(0, incl - self.cfg.lambdaInh * muI)
            : (incl - self.cfg.lambdaInh * muI))
        : incl;
      var gRep = self.cfg.smoothRepGate
        ? computeSmoothRepGate(tokId, r, recSrc, self.cfg.repeatWindow, self.cfg.gRepFloor, self.cfg.gRepGamma)
        : ((r > 0 && self._recScratchSet.has(tokId)) ? 0 : 1);
      var dL = clamp(effDeltaMax * (r / self.cfg.iMax) * gRep * (usedBackoff ? 0.5 : 1.0), -effDeltaMax, effDeltaMax);
      var scaled = alpha * dL;
      if (scaled !== 0 && Number.isFinite(scaled)) {
        out[tokId] = out[tokId] + scaled;
        var absScaled = Math.abs(scaled);
        var absUnscaled = Math.abs(dL);
        stepAbsScaledSum += absScaled;
        stepAbsUnscaledSum += absUnscaled;
        if (absScaled > stepMaxAbsScaled) stepMaxAbsScaled = absScaled;
        appliedCount++;
      }
    });

    if (appliedCount === 0) return rawLogits;

    var effBestId = 0, effBestVal = -Infinity;
    for (var j = 0; j < n; j++) {
      var ev = out[j];
      if (Number.isFinite(ev) && ev > effBestVal) { effBestVal = ev; effBestId = j; }
    }

    this.stats.causalInterventions += 1;
    if (effBestId !== rawBestId) this.stats.top1Flips += 1;
    this._sumAbsLogitDelta += (stepAbsScaledSum / appliedCount);
    this._sumAbsUnscaledDelta += (stepAbsUnscaledSum / appliedCount);
    if (stepMaxAbsScaled > this.stats.maxAbsLogitDelta) this.stats.maxAbsLogitDelta = Number(stepMaxAbsScaled.toFixed(6));
    this.stats.meanAbsLogitDelta = Number((this._sumAbsLogitDelta / this.stats.causalInterventions).toFixed(6));
    this.stats.meanAbsUnscaledDelta = Number((this._sumAbsUnscaledDelta / this.stats.causalInterventions).toFixed(6));
    return out;
  };

  // DA-D-07: Compact versioned persistence format (pedler_distilled_graph_v1)
  PedlerCut1Substrate.prototype.exportDistilledJson = function () {
    var nodes = [];
    this.deltaS.forEach(function (n) {
      var edges = [];
      n.out.forEach(function (w, tok) { edges.push([tok, w]); });
      nodes.push([n.id, n.coarseId, n.tier, n.ternarySig, n.firstPos, n.lastPos || n.firstPos, n.lastTap || 0, n.hits, n.entropy, n.l1Sum || 0, edges]);
    });
    var edgesArr = [];
    for (var i = 0; i < this.deltaF.length; i++) {
      var e = this.deltaF[i];
      edgesArr.push([e.fromId, e.toId, e.polarity, e.pos]);
    }
    var aliases = [];
    this._aliasMap.forEach(function (toId, fromId) { aliases.push([fromId, toId]); });
    return {
      schema: 'pedler_distilled_graph_v1',
      modelFingerprint: this.modelFingerprint,
      createdAtIso: new Date().toISOString(),
      cfg: {
        maxDeltaNodes: this.cfg.maxDeltaNodes,
        maxDeltaEdges: this.cfg.maxDeltaEdges,
        maxOutPerNode: this.cfg.maxOutPerNode,
        iMax: this.cfg.iMax,
        nodeBudget: this.cfg.nodeBudget
      },
      cursor: {
        t3TapsCaptured: this.stats.t3TapsCaptured,
        deltaFHead: this._deltaFHead,
        lastTokenId: this._lastTokenId,
        lastDeltaNodeId: this._lastDeltaNodeId
      },
      distiller: this.distiller.exportSnapshot(),
      nodes: nodes,
      edges: edgesArr,
      aliases: aliases,
      stats: {
        genesisMerges: this.stats.genesisMerges,
        deltaSEvicted: this.stats.deltaSEvicted,
        deltaFEvicted: this.stats.deltaFEvicted,
        aliasEvicted: this.stats.aliasEvicted,
        duplicatedWeightBytes: 0
      }
    };
  };

  PedlerCut1Substrate.prototype.importDistilledJson = function (payload, opts) {
    var o = opts || {};
    if (!payload || payload.schema !== 'pedler_distilled_graph_v1') {
      throw new Error('Invalid distilled graph schema');
    }
    if (!o.ignoreFingerprint && payload.modelFingerprint && payload.modelFingerprint !== this.modelFingerprint) {
      throw new Error('Model fingerprint mismatch on distilled graph import');
    }
    this.deltaS.clear();
    this.deltaF.length = 0;
    this._aliasMap.clear();
    var nodes = payload.nodes || [];
    for (var i = 0; i < nodes.length && this.deltaS.size < this.cfg.maxDeltaNodes; i++) {
      var r = nodes[i];
      var outMap = new Map();
      var ed = r[10] || [];
      for (var j = 0; j < ed.length && outMap.size < this.cfg.maxOutPerNode; j++) {
        outMap.set(ed[j][0] | 0, clamp(ed[j][1] | 0, -this.cfg.iMax, this.cfg.iMax));
      }
      var nObj = {
        id: String(r[0]), coarseId: r[1] ? String(r[1]) : String(r[0]),
        tier: r[2] | 0, ternarySig: r[3] ? String(r[3]) : '',
        firstPos: r[4] | 0, lastPos: r[5] | 0, lastTap: r[6] | 0,
        hits: r[7] | 0, entropy: Number(r[8]) || 0, baseEntropy: Number(r[8]) || 0,
        conflictCount: 0, out: outMap, l1Sum: 0
      };
      applyNodeBudgetDecay(nObj, this.cfg.nodeBudget, null);
      this.deltaS.set(nObj.id, nObj);
    }
    var edges = payload.edges || [];
    for (var k = 0; k < edges.length && this.deltaF.length < this.cfg.maxDeltaEdges; k++) {
      var er = edges[k];
      this.deltaF.push({ fromId: String(er[0]), toId: String(er[1]), polarity: er[2] | 0, pos: er[3] | 0 });
    }
    var aliases = payload.aliases || [];
    for (var a = 0; a < aliases.length && this._aliasMap.size < this.cfg.maxAliases; a++) {
      this._aliasMap.set(String(aliases[a][0]), String(aliases[a][1]));
    }
    if (payload.cursor) {
      this.stats.t3TapsCaptured = payload.cursor.t3TapsCaptured | 0;
      this._deltaFHead = (payload.cursor.deltaFHead | 0) % Math.max(1, this.cfg.maxDeltaEdges);
      this._lastTokenId = payload.cursor.lastTokenId;
      this._lastDeltaNodeId = payload.cursor.lastDeltaNodeId;
    }
    if (payload.distiller && payload.distiller.schema === 'pedler_distilled_states_v1') {
      this.distiller = PedlerCut3Distiller.fromSnapshot(payload.distiller);
    }
    this.stats.spawnedDeltaNodes = this.deltaS.size;
    this.stats.deltaInclinedEdges = this.deltaF.length;
    this.measureDuplicatedWeightBytes();
    this.updateDynamicMetaBytes();
    return this.stats;
  };

  PedlerCut1Substrate.prototype.forwardToken = function (ctx, tokenId, pos, rawForward, isPrefill) {
    this.stats.ggufForwardCalls += 1;
    var logits = null;
    if (typeof ctx.createStepRunner === 'function') {
      var runner = ctx.createStepRunner(tokenId, pos);
      var ret = runner.runToEnd();
      logits = (ret && ret.logits) ? ret.logits : (ret || ctx.lastLogits);
      if (logits) ctx.lastLogits = logits;
      if (ctx.cachedTokenIds) ctx.cachedTokenIds[pos] = tokenId;
      var xb = (runner.buffers && runner.buffers.xb) ? runner.buffers.xb : (ctx.buffers && ctx.buffers.xb);
      this.observeT3Tap(pos, tokenId, xb, logits, isPrefill);
    } else {
      logits = (typeof rawForward === 'function') ? rawForward(tokenId, pos) : ctx.forward(tokenId, pos);
      this.observeT3Tap(pos, tokenId, ctx.buffers && ctx.buffers.xb, logits, isPrefill);
    }
    this.stats.kvMonotonicSlots = Math.max(this.stats.kvMonotonicSlots, pos + 1);
    return logits;
  };

  function computeObservationalMetrics(regText, pedText, lenBoundPct, varBoundPct) {
    var a = (regText === null || regText === undefined) ? '' : String(regText);
    var b = (pedText === null || pedText === undefined) ? '' : String(pedText);

    function charStats(s) {
      var cps = Array.from(s);
      var n = cps.length;
      if (n === 0) return { len: 0, mean: 0, variance: 0, stdDev: 0, entropyBits: 0, freq: {} };
      var sum = 0;
      var freq = {};
      for (var i = 0; i < n; i++) {
        var ch = cps[i];
        sum += ch.codePointAt(0);
        freq[ch] = (freq[ch] || 0) + 1;
      }
      var mean = sum / n;
      var sq = 0;
      for (var j = 0; j < n; j++) {
        var d = cps[j].codePointAt(0) - mean;
        sq += d * d;
      }
      var variance = sq / n;
      var ent = 0;
      var keys = Object.keys(freq);
      for (var k = 0; k < keys.length; k++) {
        var p = freq[keys[k]] / n;
        ent -= p * Math.log2(p);
      }
      return {
        len: n, mean: Number(mean.toFixed(4)), variance: Number(variance.toFixed(4)),
        stdDev: Number(Math.sqrt(variance).toFixed(4)), entropyBits: Number(ent.toFixed(4)), freq: freq
      };
    }

    var sa = charStats(a);
    var sb = charStats(b);
    var allChars = new Set(Object.keys(sa.freq).concat(Object.keys(sb.freq)));
    var dot = 0, na = 0, nb = 0;
    allChars.forEach(function (ch) {
      var fa = sa.freq[ch] || 0;
      var fb = sb.freq[ch] || 0;
      dot += fa * fb; na += fa * fa; nb += fb * fb;
    });
    var charFreqCosine = (na > 0 && nb > 0) ? Number((dot / (Math.sqrt(na) * Math.sqrt(nb))).toFixed(4)) : (sa.len === 0 && sb.len === 0 ? 1 : 0);

    function bigrams(s) {
      var set = new Set();
      var cps = Array.from(s);
      for (var i = 0; i + 1 < cps.length; i++) set.add(cps[i] + cps[i + 1]);
      return set;
    }
    var bga = bigrams(a), bgb = bigrams(b), bgInter = 0;
    bga.forEach(function (g) { if (bgb.has(g)) bgInter++; });
    var bgUnion = bga.size + bgb.size - bgInter;
    var bigramJaccard = bgUnion > 0 ? Number((bgInter / bgUnion).toFixed(4)) : (a === b ? 1 : 0);

    function wordSet(s) {
      return new Set(s.toLowerCase().trim().split(/\s+/).filter(Boolean));
    }
    var wa = wordSet(a), wb = wordSet(b), wInter = 0;
    wa.forEach(function (w) { if (wb.has(w)) wInter++; });
    var wUnion = wa.size + wb.size - wInter;
    var wordJaccard = wUnion > 0 ? Number((wInter / wUnion).toFixed(4)) : (a.trim() === b.trim() ? 1 : 0);

    var lenDelta = Math.abs(sa.len - sb.len);
    var lenPctDiff = Number(((lenDelta / Math.max(sa.len, sb.len, 1)) * 100).toFixed(2));
    var lenRatio = sa.len > 0 ? Number((sb.len / sa.len).toFixed(4)) : (sb.len === 0 ? 1 : null);

    var varDelta = Math.abs(sa.variance - sb.variance);
    var varPctDiff = Number(((varDelta / Math.max(sa.variance, sb.variance, 1e-6)) * 100).toFixed(2));
    var varRatio = sa.variance > 0 ? Number((sb.variance / sa.variance).toFixed(4)) : (sb.variance === 0 ? 1 : null);

    var hasLenBound = Number.isFinite(lenBoundPct);
    var hasVarBound = Number.isFinite(varBoundPct);

    return {
      length: {
        regularChars: sa.len, pedlerChars: sb.len, absDelta: lenDelta,
        pctDiff: lenPctDiff, ratioPedlerToRegular: lenRatio,
        configuredBoundaryPct: hasLenBound ? lenBoundPct : null,
        boundaryObservation: hasLenBound ? (lenPctDiff <= lenBoundPct ? 'within_boundary' : 'outside_boundary') : 'unbounded'
      },
      characterVariance: {
        regularMeanCode: sa.mean, pedlerMeanCode: sb.mean,
        regularVariance: sa.variance, pedlerVariance: sb.variance,
        regularStdDev: sa.stdDev, pedlerStdDev: sb.stdDev,
        absDelta: Number(varDelta.toFixed(4)), pctDiff: varPctDiff, ratioPedlerToRegular: varRatio,
        configuredBoundaryPct: hasVarBound ? varBoundPct : null,
        boundaryObservation: hasVarBound ? (varPctDiff <= varBoundPct ? 'within_boundary' : 'outside_boundary') : 'unbounded'
      },
      distributionSimilarity: {
        regularEntropyBits: sa.entropyBits, pedlerEntropyBits: sb.entropyBits,
        entropyDeltaBits: Number(Math.abs(sa.entropyBits - sb.entropyBits).toFixed(4)),
        charFreqCosine: charFreqCosine, bigramJaccard: bigramJaccard, wordJaccard: wordJaccard
      }
    };
  }

  // DA-D-09: Time-budgeted fast yield scheduler (scheduler.yield -> MessageChannel -> setTimeout(0))
  function yieldTick() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function yieldFast(budgetState, yieldEveryMs) {
    var now = performance.now();
    if (budgetState && (now - budgetState.lastYieldTs) < yieldEveryMs) {
      return Promise.resolve();
    }
    if (budgetState) budgetState.yieldCount += 1;
    var tStart = now;
    function finish(resolve) {
      var after = performance.now();
      if (budgetState) {
        budgetState.totalYieldOverheadMs += (after - tStart);
        budgetState.lastYieldTs = after;
      }
      resolve();
    }
    if (typeof global.scheduler !== 'undefined' && global.scheduler && typeof global.scheduler.yield === 'function') {
      return global.scheduler.yield().then(function () {
        if (budgetState) {
          var after = performance.now();
          budgetState.totalYieldOverheadMs += (after - tStart);
          budgetState.lastYieldTs = after;
        }
      });
    }
    if (typeof global.MessageChannel === 'function') {
      return new Promise(function (resolve) {
        var ch = new global.MessageChannel();
        ch.port1.onmessage = function () {
          ch.port1.close(); ch.port2.close();
          finish(resolve);
        };
        ch.port2.postMessage(null);
      });
    }
    return new Promise(function (resolve) {
      setTimeout(function () { finish(resolve); }, 0);
    });
  }

  /**
   * Executes Track B (PEDLER Cut 1/2/3) across all 3 canonical modes:
   * - 'teacher_only': alphaGate=0, bit-exact parity with Regular LLM-JS
   * - 'hybrid': GGUF forward + bounded causal ΔS_t / ΔF_t routing (default)
   * - 'distill_only_no_gguf': strictly ZERO LlamaContext / GGUF forward calls (ggufForwardCalls === 0)
   */
  async function runPedlerCut1Track(engine, prompt, opts, onToken, abortState) {
    var o = opts || {};
    var t0 = performance.now();
    var pedlerMode = (o.pedlerMode === 'teacher_only' || o.pedlerMode === 'distill_only_no_gguf' || o.pedlerMode === 'hybrid')
      ? o.pedlerMode : 'hybrid';
    var model = engine ? engine.model : null;
    var tokenizer = engine ? engine.tokenizer : null;
    var alphaGate = pedlerMode === 'teacher_only'
      ? 0
      : sanitizeAlpha(o.alphaGate !== undefined ? o.alphaGate : (o.alpha !== undefined ? o.alpha : 0));

    var budgetState = { lastYieldTs: t0, yieldCount: 0, totalYieldOverheadMs: 0 };
    var yieldEveryMs = Number.isFinite(Number(o.yieldEveryMs)) ? Math.max(0, Number(o.yieldEveryMs)) : CUT3_DEFAULTS.yieldEveryMs;

    var ttftMs = null;
    var tokensOut = [];
    var textOut = '';
    var stopReason = 'max_tokens';
    var substrate = o.substrate || null;
    var pedCtx = null;
    var origForward = null;
    var logitsScratch = null;
    var teacherFreeSteps = 0;
    var ggufSteps = 0;

    // DA-D-01: Strictly isolated standalone distill_only_no_gguf path (ZERO LlamaContext instantiation)
    if (pedlerMode === 'distill_only_no_gguf') {
      if (!tokenizer) throw new Error('Tokenizer required for distill_only_no_gguf');
      var distiller = o.distillState instanceof PedlerCut3Distiller
        ? o.distillState
        : (o.distillState && o.distillState.schema === 'pedler_distilled_states_v1'
            ? PedlerCut3Distiller.fromSnapshot(o.distillState)
            : (substrate && substrate.distiller ? substrate.distiller : new PedlerCut3Distiller(o)));
      var nVocabStd = (o.nVocab) || (tokenizer && tokenizer.vocabSize) || (model && model.nVocab) || 16;
      logitsScratch = new Float32Array(nVocabStd);
      var promptIdsStd = tokenizer.encode(typeof prompt === 'string' ? prompt : '');
      if (!promptIdsStd || promptIdsStd.length === 0) promptIdsStd = [1];
      var recentStd = promptIdsStd.slice();
      var maxTokStd = Math.max(1, o.maxTokens | 0);
      var rngSeedStd = (o.seed !== undefined && o.seed !== null) ? (o.seed >>> 0) : 42;
      function nextRandStd() {
        rngSeedStd = (rngSeedStd + 0x6D2B79F5) >>> 0;
        var t = Math.imul(rngSeedStd ^ (rngSeedStd >>> 15), 1 | rngSeedStd);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
      var sampFnStd = (global.LlamaSampler && typeof global.LlamaSampler.sampleToken === 'function')
        ? global.LlamaSampler.sampleToken : null;
      var abstentions = 0;
      for (var st = 0; st < maxTokStd; st++) {
        if (abortState && abortState.aborted) { stopReason = 'aborted'; break; }
        var sc = distiller.scoreStandalone(recentStd, nVocabStd, logitsScratch, o.repeatWindow || 8);
        if (!sc.matchedAny) abstentions++;
        teacherFreeSteps++;
        var nextTokStd = sampFnStd
          ? sampFnStd(sc.logits, recentStd, {
              temp: o.temp !== undefined ? o.temp : 0.2,
              topK: o.topK !== undefined ? o.topK : 40,
              topP: o.topP !== undefined ? o.topP : 0.95,
              minP: o.minP !== undefined ? o.minP : 0.05,
              repeatPenalty: o.repeatPenalty !== undefined ? o.repeatPenalty : 1.1,
              rng: nextRandStd
            })
          : 0;
        if (ttftMs === null) ttftMs = performance.now() - t0;
        tokensOut.push(nextTokStd);
        recentStd.push(nextTokStd);
        var pieceStd = (typeof tokenizer.decode === 'function')
          ? tokenizer.decode([nextTokStd], { skipSpecial: false, stripLeadingSpace: false })
          : String(nextTokStd);
        textOut += pieceStd;
        if (onToken) onToken(nextTokStd, pieceStd);
        if (yieldEveryMs > 0) await yieldFast(budgetState, yieldEveryMs);
      }
      var totMsStd = performance.now() - t0;
      return {
        text: textOut,
        tokens: tokensOut,
        tokenCount: tokensOut.length,
        stopReason: stopReason,
        ttftMs: Number((ttftMs !== null ? ttftMs : totMsStd).toFixed(2)),
        totalMs: Number(totMsStd.toFixed(2)),
        tokPerSec: totMsStd > 0 ? Number(((tokensOut.length / totMsStd) * 1000).toFixed(2)) : 0,
        substrateStats: {
          nodeCount: 0, edgeCount: 0, scheduleLen: 0, duplicatedWeightBytes: 0,
          ggufForwardCalls: 0, distillOnlySteps: teacherFreeSteps, distillAbstentions: abstentions,
          spawnedDeltaNodes: distiller.S_distill.size
        },
        causalStats: {
          pedlerMode: pedlerMode, alphaGate: alphaGate, ggufForwardCalls: 0,
          teacherFreeSteps: teacherFreeSteps, teacherFreeRatio: 1.0,
          causalInterventions: teacherFreeSteps, meanAbsLogitDelta: 0, maxAbsLogitDelta: 0,
          top1Flips: 0, refined16BucketNodes: 0, genesisMerges: 0,
          spawnedDeltaNodes: distiller.S_distill.size, deltaInclinedEdges: 0
        },
        schedulerMetrics: {
          yieldCount: budgetState.yieldCount,
          totalYieldOverheadMs: Number(budgetState.totalYieldOverheadMs.toFixed(2))
        }
      };
    }

    // Standard hybrid / teacher_only path (preserves exact r10/r11 semantics)
    var maxSeq = (engine.ctx && engine.ctx.maxSeqLen) ? engine.ctx.maxSeqLen : 1024;
    var maxKv = (engine.ctx && engine.ctx.maxKvBytes) ? engine.ctx.maxKvBytes : (256 * 1024 * 1024);
    var cut2Cfg = {
      alphaGate: alphaGate,
      hSpawn: o.hSpawn !== undefined ? o.hSpawn : CUT2_DEFAULTS.hSpawn,
      useLatInhib: o.useLatInhib !== undefined ? o.useLatInhib : CUT2_DEFAULTS.useLatInhib,
      useGenesis: o.useGenesis !== undefined ? o.useGenesis : CUT2_DEFAULTS.useGenesis,
      calibrationMode: o.calibrationMode !== undefined ? o.calibrationMode : CUT3_DEFAULTS.calibrationMode,
      useSrhtLsh: o.useSrhtLsh !== undefined ? o.useSrhtLsh : CUT3_DEFAULTS.useSrhtLsh,
      useMultiLag: o.useMultiLag !== undefined ? o.useMultiLag : CUT3_DEFAULTS.useMultiLag,
      strictGenesisCheck: o.strictGenesisCheck !== undefined ? o.strictGenesisCheck : CUT3_DEFAULTS.strictGenesisCheck
    };

    pedCtx = new global.LlamaContext(model, { maxSeqLen: maxSeq, maxKvBytes: maxKv, clampMaxSeqLen: true });
    if (!substrate) {
      substrate = new PedlerCut1Substrate(model, engine.ggufData, cut2Cfg);
    } else {
      substrate.cfg.alphaGate = alphaGate;
    }
    if (o.distilledJson) {
      substrate.importDistilledJson(o.distilledJson, { ignoreFingerprint: true });
    }
    var nVocab = (model && model.nVocab) ? model.nVocab : ((model && model.hparams && model.hparams.nVocab) ? model.hparams.nVocab : 0);
    logitsScratch = nVocab > 0 ? new Float32Array(nVocab) : null;

    origForward = pedCtx.forward.bind(pedCtx);
    pedCtx.forward = function (tokId, pos) {
      return substrate.forwardToken(pedCtx, tokId, pos, origForward, false);
    };

    try {
      var promptText = (typeof prompt === 'string') ? prompt : '';
      var promptIds = tokenizer.encode(promptText);
      if (!promptIds || promptIds.length === 0) {
        var bosId = (tokenizer && tokenizer.bosTokenId !== undefined && tokenizer.bosTokenId !== null) ? tokenizer.bosTokenId : 1;
        promptIds = [bosId];
      }
      if (promptIds.length > pedCtx.maxSeqLen) {
        throw new RangeError('Prompt length (' + promptIds.length + ') exceeds maxSeqLen (' + pedCtx.maxSeqLen + ')');
      }

      var maxTokens = Math.max(1, o.maxTokens | 0);
      var eogSet = new Set();
      if (o.eosTokenId !== -1) {
        if (tokenizer && tokenizer.eogTokenIds instanceof Set) {
          tokenizer.eogTokenIds.forEach(function (id) { eogSet.add(id); });
        }
        var eosId = (o.eosTokenId !== undefined)
          ? o.eosTokenId
          : (tokenizer && tokenizer.eosTokenId !== undefined ? tokenizer.eosTokenId
            : (tokenizer && tokenizer.eos_token_id !== undefined ? tokenizer.eos_token_id
              : (tokenizer && tokenizer.eosId !== undefined ? tokenizer.eosId : 2)));
        if (eosId !== null && eosId !== undefined && eosId >= 0) eogSet.add(eosId);
      }

      var logits = null;
      for (var i = 0; i < promptIds.length; i++) {
        if (abortState && abortState.aborted) { stopReason = 'aborted'; break; }
        logits = substrate.forwardToken(pedCtx, promptIds[i], i, origForward, true);
        ggufSteps++;
        pedCtx.pos = i + 1;
        if ((i & 3) === 3 && yieldEveryMs > 0) await yieldFast(budgetState, yieldEveryMs);
      }

      var samplerMod = global.LlamaSampler || null;
      var sampleFn = (samplerMod && typeof samplerMod.sampleToken === 'function') ? samplerMod.sampleToken : null;
      var rngSeed = (o.seed !== undefined && o.seed !== null) ? (o.seed >>> 0) : 42;
      function nextRand() {
        rngSeed = (rngSeed + 0x6D2B79F5) >>> 0;
        var t = Math.imul(rngSeed ^ (rngSeed >>> 15), 1 | rngSeed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }

      var recentTokens = promptIds.slice();
      function terminalStochasticSample(logitsArr) {
        if (sampleFn) {
          return sampleFn(logitsArr, recentTokens, {
            temp: o.temp !== undefined ? o.temp : 0.8,
            topK: o.topK !== undefined ? o.topK : 40,
            topP: o.topP !== undefined ? o.topP : 0.95,
            minP: o.minP !== undefined ? o.minP : 0.05,
            repeatPenalty: o.repeatPenalty !== undefined ? o.repeatPenalty : 1.1,
            repeatLastN: o.repeatLastN !== undefined ? o.repeatLastN : 64,
            rng: nextRand
          });
        }
        var bestId = 0, bestVal = -Infinity;
        for (var v = 0; v < logitsArr.length; v++) {
          if (logitsArr[v] > bestVal) { bestVal = logitsArr[v]; bestId = v; }
        }
        return bestId;
      }

      if (stopReason !== 'aborted') {
        for (var step = 0; step < maxTokens; step++) {
          if (abortState && abortState.aborted) { stopReason = 'aborted'; break; }
          if (!logits) { stopReason = 'no_logits'; break; }
          var effLogits = substrate.applyCut2CausalLogits(logits, logitsScratch, alphaGate, recentTokens);
          var nextTok = terminalStochasticSample(effLogits);
          if (ttftMs === null) ttftMs = performance.now() - t0;
          if (eogSet.has(nextTok)) { stopReason = 'eos'; break; }
          tokensOut.push(nextTok);
          recentTokens.push(nextTok);
          var nextText = (typeof tokenizer.decode === 'function')
            ? tokenizer.decode(tokensOut, { skipSpecial: false, stripLeadingSpace: false })
            : (textOut + String(nextTok));
          var piece = nextText.startsWith(textOut)
            ? nextText.slice(textOut.length)
            : (typeof tokenizer.decode === 'function'
              ? tokenizer.decode([nextTok], { skipSpecial: false, stripLeadingSpace: false })
              : String(nextTok));
          textOut = nextText;
          if (onToken) onToken(nextTok, piece);
          if (pedCtx.pos >= pedCtx.maxSeqLen) { stopReason = 'max_seq_len'; break; }
          logits = substrate.forwardToken(pedCtx, nextTok, pedCtx.pos, origForward, false);
          ggufSteps++;
          pedCtx.pos += 1;
          if (yieldEveryMs > 0) await yieldFast(budgetState, yieldEveryMs);
        }
      }
    } finally {
      if (pedCtx) {
        pedCtx.forward = origForward;
        pedCtx.kCache = null;
        pedCtx.vCache = null;
        pedCtx.buffers = null;
        pedCtx.lastLogits = null;
      }
      logitsScratch = null;
    }

    var totalMs = performance.now() - t0;
    var meanEntropy = substrate.stats.t3TapsCaptured > 0
      ? Number((substrate._t3EntropySum / substrate.stats.t3TapsCaptured).toFixed(4)) : 0;
    var totalSteps = teacherFreeSteps + ggufSteps;
    var teacherFreeRatio = totalSteps > 0 ? Number((teacherFreeSteps / totalSteps).toFixed(4)) : 0;

    return {
      text: textOut,
      tokens: tokensOut,
      tokenCount: tokensOut.length,
      stopReason: stopReason,
      ttftMs: Number((ttftMs !== null ? ttftMs : totalMs).toFixed(2)),
      totalMs: Number(totalMs.toFixed(2)),
      tokPerSec: totalMs > 0 ? Number(((tokensOut.length / totalMs) * 1000).toFixed(2)) : 0,
      substrateStats: Object.assign({}, substrate.stats, { meanT3EntropyBits: meanEntropy }),
      causalStats: {
        pedlerMode: pedlerMode,
        alphaGate: alphaGate,
        ggufForwardCalls: substrate.stats.ggufForwardCalls,
        teacherFreeSteps: teacherFreeSteps,
        teacherFreeRatio: teacherFreeRatio,
        causalInterventions: substrate.stats.causalInterventions,
        meanAbsLogitDelta: substrate.stats.meanAbsLogitDelta,
        meanAbsUnscaledDelta: substrate.stats.meanAbsUnscaledDelta,
        maxAbsLogitDelta: substrate.stats.maxAbsLogitDelta,
        top1Flips: substrate.stats.top1Flips,
        refined16BucketNodes: substrate.stats.refined16BucketNodes,
        genesisMerges: substrate.stats.genesisMerges,
        mitosisSplits: substrate.stats.mitosisSplits,
        spawnedDeltaNodes: substrate.stats.spawnedDeltaNodes,
        deltaInclinedEdges: substrate.stats.deltaInclinedEdges
      },
      schedulerMetrics: {
        yieldCount: budgetState.yieldCount,
        totalYieldOverheadMs: Number(budgetState.totalYieldOverheadMs.toFixed(2))
      },
      distilledSnapshot: o.exportDistilled ? substrate.exportDistilledJson() : null
    };
  }

  function wireCut1UI() {
    if (typeof document === 'undefined') return;
    var btnParallel = document.getElementById('btn-cut1-run-parallel');
    var btnReg = document.getElementById('btn-cut1-run-regular');
    var btnPed = document.getElementById('btn-cut1-run-pedler');
    var btnCompile = document.getElementById('btn-cut1-compile-only');
    var btnStop = document.getElementById('btn-cut1-stop');
    var btnCopy = document.getElementById('btn-cut1-copy-json');
    var btnDl = document.getElementById('btn-cut1-download-json');
    if (!btnParallel || !btnReg || !btnPed || !btnCompile || !btnStop || !btnCopy || !btnDl) return;

    var elPrompt = document.getElementById('cut1-prompt');
    var elMaxTok = document.getElementById('cut1-max-tokens');
    var elTemp = document.getElementById('cut1-temp');
    var elSeed = document.getElementById('cut1-seed');
    var elLenBound = document.getElementById('cut1-len-bound');
    var elVarBound = document.getElementById('cut1-var-bound');
    var elAlpha = document.getElementById('cut2-alpha');
    var elHSpawn = document.getElementById('cut2-h-spawn');
    var elLatInhib = document.getElementById('cut2-lat-inhib');
    var elGenesis = document.getElementById('cut2-genesis');
    var elMode = document.getElementById('cut3-mode');
    var elCorpus = document.getElementById('cut3-corpus-input');
    var btnDistill = document.getElementById('btn-cut3-distill');
    var btnExport = document.getElementById('btn-cut3-export');
    var btnImport = document.getElementById('btn-cut3-import');
    var elTfBadge = document.getElementById('cut3-teacher-free-badge');
    var elStatus = document.getElementById('cut1-status-pill');
    var elRegOut = document.getElementById('cut1-reg-out');
    var elPedOut = document.getElementById('cut1-ped-out');
    var elRegMeta = document.getElementById('cut1-reg-meta');
    var elPedMeta = document.getElementById('cut1-ped-meta');
    var elMetrics = document.getElementById('cut1-metrics-bar');
    var elJson = document.getElementById('cut1-telemetry-json');
    var elToast = document.getElementById('cut1-copy-toast');

    var abortState = { aborted: false };
    var persistentSubstrate = null;

    function setText(el, txt) { if (el) el.textContent = txt; }
    function appendText(el, txt) { if (el) el.textContent += txt; }

    function ensureSubstrate(eng) {
      if (!persistentSubstrate && eng && eng.model) {
        persistentSubstrate = new PedlerCut1Substrate(eng.model, eng.ggufData, readOpts());
      }
      return persistentSubstrate;
    }

    function readOpts() {
      var rawMax = parseInt(elMaxTok && elMaxTok.value, 10);
      var rawTemp = parseFloat(elTemp && elTemp.value);
      var rawSeed = parseInt(elSeed && elSeed.value, 10);
      var rawLenB = parseFloat(elLenBound && elLenBound.value);
      var rawVarB = parseFloat(elVarBound && elVarBound.value);
      var rawAlpha = elAlpha ? parseFloat(elAlpha.value) : NaN;
      var rawHSpawn = elHSpawn ? parseFloat(elHSpawn.value) : NaN;
      var modeVal = elMode && elMode.value ? elMode.value : 'hybrid';
      return {
        prompt: (elPrompt && typeof elPrompt.value === 'string' && elPrompt.value.length > 0) ? elPrompt.value : 'Hello',
        maxTokens: Math.max(4, Number.isFinite(rawMax) ? rawMax : 48),
        temp: Number.isFinite(rawTemp) ? Math.max(0, rawTemp) : 0,
        seed: Number.isFinite(rawSeed) ? Math.max(0, rawSeed) : 42,
        topK: 40, topP: 0.95, minP: 0.05, repeatPenalty: 1.1,
        lenBoundPct: Number.isFinite(rawLenB) ? Math.max(1, rawLenB) : 25,
        varBoundPct: Number.isFinite(rawVarB) ? Math.max(1, rawVarB) : 30,
        alphaGate: Number.isFinite(rawAlpha) ? clamp(rawAlpha, 0, 2.0) : 0.35,
        hSpawn: Number.isFinite(rawHSpawn) ? clamp(rawHSpawn, 0, 16) : 2.5,
        useLatInhib: elLatInhib ? Boolean(elLatInhib.checked) : true,
        useGenesis: elGenesis ? Boolean(elGenesis.checked) : true,
        pedlerMode: modeVal
      };
    }

    function setBusy(busy) {
      btnParallel.disabled = busy; btnReg.disabled = busy; btnPed.disabled = busy;
      btnCompile.disabled = busy; btnStop.disabled = !busy;
      if (btnDistill) btnDistill.disabled = busy;
    }

    function publishTelemetry(mode, opts, regRes, pedRes) {
      var regOk = regRes && typeof regRes.text === 'string' && !regRes.error;
      var pedOk = pedRes && typeof pedRes.text === 'string' && !pedRes.error;
      var obs = (regOk && pedOk)
        ? computeObservationalMetrics(regRes.text, pedRes.text, opts.lenBoundPct, opts.varBoundPct)
        : null;
      var modelLabel = (typeof global.getActiveModelLabel === 'function') ? global.getActiveModelLabel() : 'unknown';
      var causal = (pedRes && pedRes.causalStats) ? pedRes.causalStats : null;
      var payload = sanitizeObservationalObject({
        schema: 'pedler_cut2_parallel_telemetry_v1',
        timestampIso: new Date().toISOString(),
        mode: mode,
        modelLabel: modelLabel,
        prompt: opts.prompt,
        samplingConfig: {
          maxTokens: opts.maxTokens, temp: opts.temp, seed: opts.seed,
          topK: opts.topK, topP: opts.topP, minP: opts.minP, repeatPenalty: opts.repeatPenalty
        },
        cut2Config: {
          alphaGate: opts.alphaGate, hSpawn: opts.hSpawn,
          useLatInhib: opts.useLatInhib, useGenesis: opts.useGenesis
        },
        cut3Config: {
          pedlerMode: opts.pedlerMode,
          distilledStates: persistentSubstrate ? persistentSubstrate.distiller.S_distill.size : 0
        },
        causalStats: causal,
        regularLlmJs: regRes || null,
        pedlerCut1: pedRes || null,
        observationalComparison: obs,
        runtimeEnv: {
          userAgent: (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : 'unknown',
          deviceMemoryGb: (typeof navigator !== 'undefined' && navigator.deviceMemory) ? navigator.deviceMemory : null,
          hardwareConcurrency: (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : null
        }
      });
      if (elJson) elJson.value = JSON.stringify(payload, null, 2);

      if (elTfBadge && causal) {
        var pct = ((causal.teacherFreeRatio || 0) * 100).toFixed(1);
        setText(elTfBadge, 'Teacher-Free: ' + pct + '% (' + (causal.teacherFreeSteps || 0) + '/' + ((causal.teacherFreeSteps || 0) + (causal.ggufForwardCalls || 0)) + ')');
      }

      var causalTail = causal
        ? (' | α_t=' + causal.alphaGate + ' causalHits=' + causal.causalInterventions + ' mean|ΔL|=' + causal.meanAbsLogitDelta + ' top1Flips=' + causal.top1Flips + ' genesisMerges=' + causal.genesisMerges)
        : '';

      if (obs) {
        setText(elMetrics,
          'Length: reg=' + obs.length.regularChars + ' vs ped=' + obs.length.pedlerChars +
          ' (diff=' + obs.length.pctDiff + '%, ' + obs.length.boundaryObservation + ' @ ±' + obs.length.configuredBoundaryPct + '%)' +
          ' | CharVar: reg=' + obs.characterVariance.regularVariance + ' vs ped=' + obs.characterVariance.pedlerVariance +
          ' (diff=' + obs.characterVariance.pctDiff + '%, ' + obs.characterVariance.boundaryObservation + ' @ ±' + obs.characterVariance.configuredBoundaryPct + '%)' +
          ' | Entropy: ' + obs.distributionSimilarity.regularEntropyBits + ' vs ' + obs.distributionSimilarity.pedlerEntropyBits +
          ' | CharCosine=' + obs.distributionSimilarity.charFreqCosine +
          ' | BigramJacc=' + obs.distributionSimilarity.bigramJaccard +
          ' | WordJacc=' + obs.distributionSimilarity.wordJaccard +
          (pedRes && pedRes.substrateStats ? (' | S0=' + pedRes.substrateStats.nodeCount + ' F0=' + pedRes.substrateStats.edgeCount + ' dupBytes=' + pedRes.substrateStats.duplicatedWeightBytes + ' ΔS=' + pedRes.substrateStats.spawnedDeltaNodes) : '') +
          causalTail);
      } else if (pedOk && pedRes.substrateStats) {
        var st = pedRes.substrateStats;
        setText(elMetrics, 'PEDLER Cut 3 Captured | S0=' + st.nodeCount + ' F0=' + st.edgeCount + ' dupWeightBytes=' + st.duplicatedWeightBytes + ' ΔS=' + st.spawnedDeltaNodes + ' ΔF=' + st.deltaInclinedEdges + causalTail);
      } else if (regOk) {
        setText(elMetrics, 'Regular LLM-JS Captured | chars=' + regRes.text.length + ', tokens=' + regRes.tokenCount + ', ' + regRes.tokPerSec + ' tok/s');
      }
    }

    async function execRegular(opts) {
      setText(elRegOut, '');
      setText(elRegMeta, 'running...');
      var t0 = performance.now();
      var ttft = null;
      var tokCount = 0;
      var res = await global.workerClient.generate(opts.prompt, {
        maxTokens: opts.maxTokens, temp: opts.temp, topK: opts.topK, topP: opts.topP,
        minP: opts.minP, seed: opts.seed, repeatPenalty: opts.repeatPenalty,
        keepKv: false, yieldEveryMs: 8
      }, function (_tokId, piece) {
        if (ttft === null) ttft = performance.now() - t0;
        tokCount += 1;
        appendText(elRegOut, piece);
        setText(elRegMeta, tokCount + ' toks (' + ((tokCount / Math.max(1, performance.now() - t0)) * 1000).toFixed(1) + ' tok/s)');
      });
      var totalMs = performance.now() - t0;
      var text = (res && typeof res.text === 'string') ? res.text : (elRegOut ? elRegOut.textContent : '');
      var nTok = (res && res.tokens) ? res.tokens.length : tokCount;
      var out = {
        text: text, tokenCount: nTok, stopReason: (res && res.stopReason) ? res.stopReason : 'done',
        ttftMs: Number((ttft !== null ? ttft : totalMs).toFixed(2)),
        totalMs: Number(totalMs.toFixed(2)),
        tokPerSec: totalMs > 0 ? Number(((nTok / totalMs) * 1000).toFixed(2)) : 0
      };
      setText(elRegMeta, nTok + ' toks | ' + out.totalMs + ' ms | ' + out.tokPerSec + ' tok/s');
      return out;
    }

    async function execPedler(opts) {
      var eng = (typeof global.getActiveEngine === 'function') ? global.getActiveEngine() : null;
      if (opts.pedlerMode !== 'distill_only_no_gguf' && (!eng || !eng.model)) {
        throw new Error('No loaded GGUF model found. Load a GGUF in Stage 1 first.');
      }
      var sub = ensureSubstrate(eng);
      setText(elPedOut, '');
      setText(elPedMeta, 'running PEDLER Cut 3 (' + opts.pedlerMode + ')...');
      var t0 = performance.now();
      var count = 0;
      var runOpts = Object.assign({}, opts, { substrate: sub });
      var out = await runPedlerCut1Track(eng || { model: null, tokenizer: null }, opts.prompt, runOpts, function (_tokId, piece) {
        count += 1;
        appendText(elPedOut, piece);
        setText(elPedMeta, count + ' toks (' + ((count / Math.max(1, performance.now() - t0)) * 1000).toFixed(1) + ' tok/s)');
      }, abortState);
      setText(elPedMeta, out.tokenCount + ' toks | ' + out.totalMs + ' ms | ' + out.tokPerSec + ' tok/s | mode=' + opts.pedlerMode);
      return out;
    }

    btnParallel.addEventListener('click', async function () {
      var opts = readOpts();
      abortState = { aborted: false };
      setBusy(true);
      setText(elStatus, 'PEDLER Cut 3: running Regular + PEDLER in parallel...');
      try {
        var settled = await Promise.allSettled([execRegular(opts), execPedler(opts)]);
        var regRes = settled[0].status === 'fulfilled' ? settled[0].value : { error: String(settled[0].reason && settled[0].reason.message || settled[0].reason) };
        var pedRes = settled[1].status === 'fulfilled' ? settled[1].value : { error: String(settled[1].reason && settled[1].reason.message || settled[1].reason) };
        publishTelemetry('parallel_dual_run', opts, regRes, pedRes);
        setText(elStatus, (regRes.error || pedRes.error) ? 'PEDLER Cut 3: partial capture' : 'PEDLER Cut 3: dual-run captured');
      } catch (err) {
        setText(elStatus, 'PEDLER Cut 3: notice - ' + sanitizeObservationalString(String(err && err.message || err)));
      } finally { setBusy(false); }
    });

    btnReg.addEventListener('click', async function () {
      var opts = readOpts();
      abortState = { aborted: false };
      setBusy(true);
      setText(elStatus, 'PEDLER Cut 3: running Regular LLM-JS...');
      try {
        var r = await execRegular(opts);
        publishTelemetry('regular_only', opts, r, null);
        setText(elStatus, 'PEDLER Cut 3: regular run captured');
      } catch (err) {
        setText(elStatus, 'PEDLER Cut 3: notice - ' + sanitizeObservationalString(String(err && err.message || err)));
      } finally { setBusy(false); }
    });

    btnPed.addEventListener('click', async function () {
      var opts = readOpts();
      abortState = { aborted: false };
      setBusy(true);
      setText(elStatus, 'PEDLER Cut 3: running PEDLER (' + opts.pedlerMode + ')...');
      try {
        var p = await execPedler(opts);
        publishTelemetry('pedler_only', opts, null, p);
        setText(elStatus, 'PEDLER Cut 3: PEDLER run captured');
      } catch (err) {
        setText(elStatus, 'PEDLER Cut 3: notice - ' + sanitizeObservationalString(String(err && err.message || err)));
      } finally { setBusy(false); }
    });

    if (btnDistill) {
      btnDistill.addEventListener('click', async function () {
        var eng = (typeof global.getActiveEngine === 'function') ? global.getActiveEngine() : null;
        if (!eng || !eng.model) { setText(elStatus, 'PEDLER Cut 3: load a GGUF in Stage 1 first'); return; }
        var corpusText = (elCorpus && elCorpus.value) ? elCorpus.value : 'Hello world';
        var opts = readOpts();
        opts.pedlerMode = 'hybrid';
        opts.prompt = corpusText;
        setBusy(true);
        setText(elStatus, 'PEDLER Cut 3: distilling corpus into S_distill / ΔS...');
        try {
          var sub = ensureSubstrate(eng);
          await runPedlerCut1Track(eng, corpusText, Object.assign({}, opts, { substrate: sub, maxTokens: 16 }), null, abortState);
          setText(elStatus, 'PEDLER Cut 3: distilled ' + sub.distiller.S_distill.size + ' states, ' + sub.deltaS.size + ' ΔS nodes');
        } catch (err) {
          setText(elStatus, 'PEDLER Cut 3: notice - ' + sanitizeObservationalString(String(err && err.message || err)));
        } finally { setBusy(false); }
      });
    }

    if (btnExport) {
      btnExport.addEventListener('click', function () {
        if (!persistentSubstrate) { setText(elStatus, 'PEDLER Cut 3: run distill or PEDLER first'); return; }
        var snap = persistentSubstrate.exportDistilledJson();
        var blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'pedler_cut3_distilled_' + Date.now() + '.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    if (btnImport) {
      btnImport.addEventListener('change', async function () {
        var f = btnImport.files && btnImport.files[0];
        if (!f) return;
        try {
          var txt = await f.text();
          var parsed = JSON.parse(txt);
          var eng = (typeof global.getActiveEngine === 'function') ? global.getActiveEngine() : null;
          if (!persistentSubstrate) {
            persistentSubstrate = new PedlerCut1Substrate(eng ? eng.model : null, eng ? eng.ggufData : null, readOpts());
          }
          persistentSubstrate.importDistilledJson(parsed, { ignoreFingerprint: !eng });
          setText(elStatus, 'PEDLER Cut 3: imported ' + persistentSubstrate.deltaS.size + ' ΔS nodes, ' + persistentSubstrate.distiller.S_distill.size + ' distilled states');
        } catch (err) {
          setText(elStatus, 'PEDLER Cut 3: import notice - ' + sanitizeObservationalString(String(err && err.message || err)));
        }
      });
    }

    btnCompile.addEventListener('click', function () {
      var eng = (typeof global.getActiveEngine === 'function') ? global.getActiveEngine() : null;
      if (!eng || !eng.model) { setText(elStatus, 'PEDLER Cut 3: load a GGUF in Stage 1 first'); return; }
      var sub = new PedlerCut1Substrate(eng.model, eng.ggufData, readOpts());
      var snapshot = {
        schema: 'pedler_cut3_compiled_graph_v1',
        timestampIso: new Date().toISOString(),
        modelLabel: (typeof global.getActiveModelLabel === 'function') ? global.getActiveModelLabel() : 'unknown',
        stats: sub.stats,
        sampleS0Nodes: Array.from(sub.S0.values()).slice(0, 12),
        sampleF0Edges: sub.F0.slice(0, 12),
        scheduleHead: sub.schedule.slice(0, 20),
        scheduleTail: sub.schedule.slice(-6)
      };
      if (elJson) elJson.value = JSON.stringify(snapshot, null, 2);
      setText(elMetrics, 'Compiled Zero-Copy Graph | S0=' + sub.stats.nodeCount + ' nodes | F0=' + sub.stats.edgeCount + ' edges | schedule=' + sub.stats.scheduleLen + ' | dupWeightBytes=0 | meta=' + sub.stats.metaBytes + 'B (' + sub.stats.metaOverheadPct + '%)');
      setText(elStatus, 'PEDLER Cut 3: S0/F0 graph compiled');
    });

    btnStop.addEventListener('click', function () {
      abortState.aborted = true;
      if (global.workerClient && typeof global.workerClient.abort === 'function') global.workerClient.abort();
      setText(elStatus, 'PEDLER Cut 3: stop requested');
    });

    btnCopy.addEventListener('click', async function () {
      if (!elJson) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(elJson.value || '');
          setText(elToast, 'Copied to clipboard');
          setTimeout(function () { setText(elToast, ''); }, 2500);
          return;
        }
        throw new Error('Clipboard API unavailable');
      } catch (_e) {
        if (typeof elJson.select === 'function') elJson.select();
        if (typeof document.execCommand === 'function') document.execCommand('copy');
        setText(elToast, 'Selected & copied');
        setTimeout(function () { setText(elToast, ''); }, 2500);
      }
    });

    btnDl.addEventListener('click', function () {
      if (!elJson) return;
      var blob = new Blob([elJson.value || '{}'], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'pedler_cut3_telemetry_' + Date.now() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  // Export for Node tests & browser inspection (100% Cut 1/Cut 2 backward compatibility + Cut 3 exports)
  var exportsObj = {
    fnv1a64Hex: fnv1a64Hex,
    kahnTopologicalSort: kahnTopologicalSort,
    computeTernarySig: computeTernarySig,
    computeShannonEntropyBits: computeShannonEntropyBits,
    buildSrhtPlan: buildSrhtPlan,
    computeSrhtSimHash16: computeSrhtSimHash16,
    popcount16: popcount16,
    computeLogitScale: computeLogitScale,
    computeSmoothRepGate: computeSmoothRepGate,
    canMergeGenesis: canMergeGenesis,
    quantizeTeacherTopK: quantizeTeacherTopK,
    sanitizeObservationalObject: sanitizeObservationalObject,
    PedlerCut1Substrate: PedlerCut1Substrate,
    PedlerCut2Substrate: PedlerCut1Substrate,
    PedlerCut3Substrate: PedlerCut1Substrate,
    PedlerCut3Distiller: PedlerCut3Distiller,
    computeObservationalMetrics: computeObservationalMetrics,
    runPedlerCut1Track: runPedlerCut1Track,
    runPedlerCut2Track: runPedlerCut1Track,
    runPedlerCut3Track: runPedlerCut1Track,
    wireCut1UI: wireCut1UI,
    CUT2_DEFAULTS: CUT2_DEFAULTS,
    CUT3_DEFAULTS: CUT3_DEFAULTS
  };
  global.PedlerCut1 = exportsObj;
  global.PedlerCut2 = exportsObj;
  global.PedlerCut3 = exportsObj;

  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireCut1UI);
  else wireCut1UI();
})(typeof globalThis !== 'undefined' ? globalThis : window);
</script>'''

html = html[:s_idx] + NEW_CUT3_SCRIPT + html[e_idx + len('</script>'):]

# 4. Wire Cut 3 distill_only_no_gguf cleanly into the inline Blob Web Worker path (ZERO GGUF model required)
worker_abort_anchor = "'      } else if (m.cmd === \"abort\") {',\n            '        abortFlag = true;',"
worker_cut3_patch = (
    "'      } else if (m.cmd === \"pedlerCut3DistillOnly\") {',\n"
    "            '        if (!self.PedlerCut3 || !self.PedlerCut3.runPedlerCut3Track) throw new Error(\"PedlerCut3 missing in worker\");',\n"
    "            '        var distObj = m.snapshot ? self.PedlerCut3.PedlerCut3Distiller.fromSnapshot(m.snapshot) : new self.PedlerCut3.PedlerCut3Distiller(m.cfg || {});',\n"
    "            '        var tokShim = (engine && engine.tokenizer) ? engine.tokenizer : { vocabSize: (m.opts && m.opts.nVocab) || 256, encode: function (txt) { var out = [1]; for (var ci = 0; ci < String(txt || \"\").length; ci++) out.push(String(txt).charCodeAt(ci) & 0xFF); return out; }, decode: function (ids) { return (ids || []).map(function (t) { return (t >= 32 && t < 127) ? String.fromCharCode(t) : (\"<\" + t + \">\"); }).join(\"\"); }, bosTokenId: 1, eosTokenId: 2 };',\n"
    "            '        var dRes = await self.PedlerCut3.runPedlerCut3Track({ model: null, tokenizer: tokShim }, m.prompt || \"\", Object.assign({}, m.opts || {}, { pedlerMode: \"distill_only_no_gguf\", distillState: distObj }));',\n"
    "            '        self.postMessage({ id: id, ok: true, result: dRes });',\n"
    "            " + worker_abort_anchor
)
assert worker_abort_anchor in html, "Missing worker abort anchor for Cut 3 Web Worker wiring"
html = html.replace(worker_abort_anchor, worker_cut3_patch, 1)

R12_PATH.write_text(html, encoding="utf-8")

sha = hashlib.sha256(R12_PATH.read_bytes()).hexdigest()
lines = html.count("\n")
scripts = len(re.findall(r"<script\b", html, flags=re.I))
ids = len(set(re.findall(r'\bid="([^"]+)"', html)))
print(f"Built {R12_PATH.name}")
print(f"  bytes:   {R12_PATH.stat().st_size}")
print(f"  lines:   {lines}")
print(f"  scripts: {scripts}")
print(f"  dom_ids: {ids}")
print(f"  sha256:  {sha}")
