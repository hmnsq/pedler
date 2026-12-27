// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// core_v2/pedler_v2_ni2a2.mjs
// Closure 2: Multi-Area NI2A2 Hierarchical Precipitation (L0 -> L1 -> L2) & Genesis MDL Macro-Composition
// Combines Closure 1 (executable * operator nodes) + Closure 3 (cold-tier append-only F-monotonicity).
// Unified Train + Infer only, zero backprop, zero SGD, zero raw GGUF weight duplication.

import { godelEncodeRadixBigInt } from './pedler_v2_encoding.mjs';
import { createOperatorNode, evalOperatorNode, ternarySign } from './pedler_v2_operator_star.mjs';
import { ColdTierEdgeStore, demoteDecayPass } from './pedler_v2_cold_store.mjs';

function clamp(x, lo, hi) {
  return x < lo ? lo : (x > hi ? hi : x);
}

/**
 * Explicit Genesis MDL gain for composing a co-firing lower-area pattern (a, b) into a macro operator:
 *   mdlGain = freq * savingsPerUse - headerCost
 * Positive gain (> 0) guarantees genuine compression over storing separate flat entries (zero noise macros).
 */
export function computeGenesisMdlGain({ freq, savingsPerUse = 2.0, headerCost = 4.0 } = {}) {
  return Number((freq * savingsPerUse - headerCost).toFixed(4));
}

/**
 * Canonical Multi-Area NI2A2 PEDLER Engine: P = (I, G, U, S, F, *)
 * - L0: Sensory/token-lag primitive operators (k in {1, 2, 4, 8} + 2-lag structural templates)
 * - L1: Local motif/operator compositions observing L0 firing patterns (precipitated on MDL gain > 0 or B4=B conflict)
 * - L2: Higher-order structural/macro operators observing L1 firing patterns (composed via genesisMerge quotienting)
 * - Cold-tier store preserves F_0 subseteq F_t subseteq F_{t+1} (ZERO edge deletion).
 */
export class CanonicalNI2A2Pedler {
  constructor({
    iMax = 16,
    kDistill = 8,
    activeNodeBudget = 96,
    lags = [1, 2, 4, 8],
    mdlMinFreqL1 = 2,
    mdlMinFreqL2 = 2,
    coldStore = null,
    coldBackingFile = null,
    scale = 3.2,
    baseLogit = -8.0,
  } = {}) {
    this.cfg = { iMax, kDistill, activeNodeBudget, lags: lags.slice(), mdlMinFreqL1, mdlMinFreqL2, scale, baseLogit };
    this.coldStore = coldStore || new ColdTierEdgeStore({ backingFile: coldBackingFile });

    // Strictly append-only state registry S = L0 U L1 U L2
    this.S_L0 = new Map(); // opId -> OperatorNode
    this.S_L1 = new Map(); // opId -> OperatorNode
    this.S_L2 = new Map(); // opId -> OperatorNode
    this.S_preIds = new Set(); // Immutable lower-area S_pre tracking

    // Active-tier outgoing inclination tables per operator node (demoted to coldStore, NEVER deleted)
    this.activeOut = new Map(); // opId -> Map<tokId, intWeight>
    this.rarePins = new Map(); // opId -> Set<tokId>
    this.allEdgeIds = new Set(); // Exact union F = F_active U F_cold (strictly monotonic)

    // Co-firing counters & conflict trackers for Genesis MDL macro precipitation
    this.coFireL0 = new Map(); // `${opA}+${opB}` -> count
    this.coFireL1 = new Map(); // `${opA}+${opB}` -> count
    this.unigramPrior = new Map(); // tokId -> count
    this.nodeIndex = new Map(); // exact canonical signature -> opId (genesisMerge quotienting)

    // Telemetry
    this.stats = {
      steps: 0,
      teacherQueriesUsed: 0,
      backpropOps: 0,
      duplicatedWeightBytes: 0,
      ggufForwardCalls: 0,
      macrosPrecipitatedL1: 0,
      macrosPrecipitatedL2: 0,
      conflictSplitsB4: 0,
      genesisQuotientHits: 0,
      coldDemotions: 0,
    };
  }

  _registerNode(area, node) {
    const store = area === 'L0' ? this.S_L0 : (area === 'L1' ? this.S_L1 : this.S_L2);
    if (!store.has(node.id)) {
      store.set(node.id, node);
      if (area === 'L0') this.S_preIds.add(node.id);
      if (!this.activeOut.has(node.id)) this.activeOut.set(node.id, new Map());
      if (!this.rarePins.has(node.id)) this.rarePins.set(node.id, new Set());
    }
    return store.get(node.id);
  }

  _recordEdge(opId, tok, targetIncl, isRarePin = false) {
    const outMap = this.activeOut.get(opId);
    const pins = this.rarePins.get(opId);
    const edgeId = `${opId}->${tok}`;
    const existedBefore = this.allEdgeIds.has(edgeId);
    this.allEdgeIds.add(edgeId);

    const oldW = outMap.has(tok) ? outMap.get(tok) : 0;
    const conflict = oldW !== 0 && ternarySign(oldW) !== ternarySign(targetIncl);
    if (conflict) this.stats.conflictSplitsB4 += 1;

    const step = oldW === 0 ? targetIncl : Math.sign(targetIncl - oldW);
    const newW = clamp(oldW + step, 1, this.cfg.iMax);
    outMap.set(tok, newW);
    if (isRarePin) pins.add(tok);
    return { edgeId, existedBefore, conflict };
  }

  /**
   * Build compositional L0 primitive signatures from recentIds:
   *  - Multi-lag exact suffix orders k in {1, 2, 3}
   *  - Skip-lag compositional pairs (t-1, t-k) for k in {2, 4} enabling zero-shot recombination!
   *  - Relative repetition pattern signature (token equality shape over last 4 tokens)
   */
  _buildL0Primitives(recentIds) {
    const n = recentIds.length;
    const prims = [];

    // 1. Standard suffix lags (1, 2, 3) encoded with injective Godel BigInt radix key
    for (const k of [1, 2, 3]) {
      if (n >= k) {
        const sub = recentIds.slice(n - k);
        const gk = godelEncodeRadixBigInt(sub).toString(36);
        prims.push({ id: `L0:suf${k}:${gk}`, kind: 'lag_binder', ports: [`lag_${k}`], weight: k === 3 ? 1.0 : (k === 2 ? 0.65 : 0.35) });
      }
    }

    // 2. Skip-lag compositional binders (generalizes across unseen intervening tokens!)
    if (n >= 3) {
      const pair13 = godelEncodeRadixBigInt([recentIds[n - 3], recentIds[n - 1]]).toString(36);
      prims.push({ id: `L0:skip13:${pair13}`, kind: 'lag_binder', ports: ['t_m3', 't_m1'], weight: 0.55 });
    }
    if (n >= 4) {
      const pair14 = godelEncodeRadixBigInt([recentIds[n - 4], recentIds[n - 1]]).toString(36);
      prims.push({ id: `L0:skip14:${pair14}`, kind: 'lag_binder', ports: ['t_m4', 't_m1'], weight: 0.45 });
    }
    if (n >= 5) {
      const pair24 = godelEncodeRadixBigInt([recentIds[n - 4], recentIds[n - 2]]).toString(36);
      prims.push({ id: `L0:skip24:${pair24}`, kind: 'lag_binder', ports: ['t_m4', 't_m2'], weight: 0.30 });
    }

    // 3. Structural alpha-renamed repetition shape over last 4 tokens (token-identity-agnostic!)
    if (n >= 4) {
      const win = recentIds.slice(n - 4);
      const idMap = new Map();
      let nextSlot = 0;
      const shape = win.map((t) => {
        if (!idMap.has(t)) idMap.set(t, nextSlot++);
        return idMap.get(t);
      });
      const sk = shape.join('_');
      prims.push({ id: `L0:shape4:${sk}`, kind: 'routing_mux', ports: ['s0', 's1', 's2', 's3'], weight: 0.25 });
    }

    return prims;
  }

  _quantizeTeacherTopK(logits) {
    const cands = [];
    for (let i = 0; i < logits.length; i += 1) {
      if (Number.isFinite(logits[i])) cands.push({ tok: i, val: logits[i] });
    }
    cands.sort((a, b) => (b.val !== a.val ? b.val - a.val : a.tok - b.tok));
    const take = Math.min(this.cfg.kDistill, cands.length);
    if (take === 0) return [];
    const top1 = cands[0].val;
    const out = [];
    for (let r = 0; r < take; r += 1) {
      const rankScore = Math.max(1, this.cfg.iMax - Math.floor((r * (this.cfg.iMax - 1)) / Math.max(1, take - 1)));
      const gapPen = Math.min(3, Math.floor(Math.max(0, top1 - cands[r].val) / 2));
      const incl = clamp(rankScore - gapPen, 1, this.cfg.iMax);
      out.push({ tok: cands[r].tok, rank: r, incl, rarePin: r > 0 && incl <= 4 });
    }
    return out;
  }

  /**
   * Unified online train+infer observation step (zero backprop, zero destructive deletion).
   * Higher areas (L1, L2) precipitate composite * operators ONLY when MDL gain > 0.
   */
  observeTeacherStep(recentIds, teacherLogits, chosenTok) {
    if (!recentIds || recentIds.length === 0 || !teacherLogits || teacherLogits.length === 0) return;
    this.stats.steps += 1;
    this.stats.teacherQueriesUsed += 1;

    const qTop = this._quantizeTeacherTopK(teacherLogits);
    const prims = this._buildL0Primitives(recentIds);
    const activeL0Ids = [];

    // Area L0 update + cold-tier L1 paging
    for (let i = 0; i < prims.length; i += 1) {
      const pr = prims[i];
      const node = this._registerNode('L0', createOperatorNode({
        id: pr.id,
        area: 'L0',
        kind: pr.kind,
        inputPorts: pr.ports,
        outputPort: 'act',
        params: { weight: pr.weight },
        temperature: 0,
        polarity: 1,
      }));
      node.hits += 1;
      activeL0Ids.push(node.id);
      for (const item of qTop) {
        this._recordEdge(node.id, item.tok, item.incl, item.rarePin);
      }
      const dRes = demoteDecayPass(
        node.id,
        this.activeOut.get(node.id),
        this.cfg.activeNodeBudget,
        this.rarePins.get(node.id),
        this.coldStore,
        this.stats.steps
      );
      this.stats.coldDemotions += dRes.demotedCount;
    }

    // Area L1 precipitation from co-firing L0 pairs when MDL gain > 0 (Genesis composition)
    const activeL1Ids = [];
    for (let i = 0; i < Math.min(2, activeL0Ids.length); i += 1) {
      for (let j = i + 1; j < Math.min(4, activeL0Ids.length); j += 1) {
        const a = activeL0Ids[i];
        const b = activeL0Ids[j];
        const pairKey = a < b ? `${a}||${b}` : `${b}||${a}`;
        const freq = (this.coFireL0.get(pairKey) || 0) + 1;
        this.coFireL0.set(pairKey, freq);

        const mdlGain = computeGenesisMdlGain({ freq, savingsPerUse: 2.5, headerCost: 3.0 });
        if (freq >= this.cfg.mdlMinFreqL1 && mdlGain > 0) {
          const macroId = this.nodeIndex.get(pairKey) || `L1:macro:${this.S_L1.size + 1}`;
          if (this.nodeIndex.has(pairKey)) {
            this.stats.genesisQuotientHits += 1;
          } else {
            this.nodeIndex.set(pairKey, macroId);
            this._registerNode('L1', createOperatorNode({
              id: macroId,
              area: 'L1',
              kind: 'lag_binder',
              inputPorts: [a, b],
              outputPort: 'macro_act',
              params: { lagWeights: [0.6, 0.4] },
              temperature: 0,
              polarity: 1,
              childIds: [a, b],
              mdlGain,
            }));
            this.stats.macrosPrecipitatedL1 += 1;
          }
          const mNode = this.S_L1.get(macroId);
          mNode.hits += 1;
          mNode.mdlGain = mdlGain;
          activeL1Ids.push(macroId);
          for (const item of qTop) {
            this._recordEdge(macroId, item.tok, item.incl, item.rarePin);
          }
          const dRes = demoteDecayPass(
            macroId,
            this.activeOut.get(macroId),
            this.cfg.activeNodeBudget,
            this.rarePins.get(macroId),
            this.coldStore,
            this.stats.steps
          );
          this.stats.coldDemotions += dRes.demotedCount;
        }
      }
    }

    // Area L2 precipitation from co-firing L1 macros when MDL gain > 0
    if (activeL1Ids.length >= 2) {
      const mA = activeL1Ids[0];
      const mB = activeL1Ids[1];
      const l2Key = mA < mB ? `${mA}||${mB}` : `${mB}||${mA}`;
      const freq2 = (this.coFireL1.get(l2Key) || 0) + 1;
      this.coFireL1.set(l2Key, freq2);
      const mdlGain2 = computeGenesisMdlGain({ freq: freq2, savingsPerUse: 3.0, headerCost: 4.0 });
      if (freq2 >= this.cfg.mdlMinFreqL2 && mdlGain2 > 0) {
        const l2Id = this.nodeIndex.get(l2Key) || `L2:meta:${this.S_L2.size + 1}`;
        if (this.nodeIndex.has(l2Key)) {
          this.stats.genesisQuotientHits += 1;
        } else {
          this.nodeIndex.set(l2Key, l2Id);
          this._registerNode('L2', createOperatorNode({
            id: l2Id,
            area: 'L2',
            kind: 'routing_mux',
            inputPorts: [mA, mB],
            outputPort: 'meta_act',
            params: {},
            temperature: 0,
            polarity: 1,
            childIds: [mA, mB],
            mdlGain: mdlGain2,
          }));
          this.stats.macrosPrecipitatedL2 += 1;
        }
        const n2 = this.S_L2.get(l2Id);
        n2.hits += 1;
        n2.mdlGain = mdlGain2;
        for (const item of qTop) {
          this._recordEdge(l2Id, item.tok, item.incl, item.rarePin);
        }
        const dRes = demoteDecayPass(
          l2Id,
          this.activeOut.get(l2Id),
          this.cfg.activeNodeBudget,
          this.rarePins.get(l2Id),
          this.coldStore,
          this.stats.steps
        );
        this.stats.coldDemotions += dRes.demotedCount;
      }
    }

    if (chosenTok !== undefined && chosenTok !== null) {
      const ct = chosenTok | 0;
      this.unigramPrior.set(ct, Math.min(this.cfg.iMax * 16, (this.unigramPrior.get(ct) || 0) + 1));
    }
  }

  /**
   * Standalone distill_only_no_gguf hierarchical evaluation (L0 -> L1 -> L2):
   * ZERO GGUF forward calls, ZERO backprop, executes real * operator nodes.
   */
  scoreStandalone(recentIds, nVocab, scratchOut = null) {
    const out = scratchOut && scratchOut.length === nVocab ? scratchOut : new Float32Array(nVocab);
    out.fill(this.cfg.baseLogit);
    const prims = this._buildL0Primitives(recentIds);
    const firedL0 = new Map();
    let matchedAny = false;

    // 1. Evaluate L0 executable * operator nodes
    for (const pr of prims) {
      const node = this.S_L0.get(pr.id);
      if (!node) continue;
      const inActs = {};
      for (const p of node.inputPorts) inActs[p] = pr.weight;
      const ev = evalOperatorNode(node, inActs, {}, {});
      firedL0.set(node.id, ev.value);
      const outMap = this.activeOut.get(node.id);
      if (!outMap || outMap.size === 0) continue;
      matchedAny = true;
      for (const [tok, w] of outMap.entries()) {
        if (tok >= 0 && tok < nVocab) {
          out[tok] += ev.value * this.cfg.scale * (w / this.cfg.iMax);
        }
      }
    }

    // 2. Evaluate L1 composite macros whose L0 children fired
    const firedL1 = new Map();
    for (const node of this.S_L1.values()) {
      const [a, b] = node.childIds;
      const va = firedL0.get(a) || 0;
      const vb = firedL0.get(b) || 0;
      if (va === 0 && vb === 0) continue;
      const ev = evalOperatorNode(node, { [a]: va, [b]: vb }, { [a]: 1, [b]: 1 }, {});
      firedL1.set(node.id, ev.value);
      const outMap = this.activeOut.get(node.id);
      if (!outMap || outMap.size === 0) continue;
      matchedAny = true;
      for (const [tok, w] of outMap.entries()) {
        if (tok >= 0 && tok < nVocab) {
          out[tok] += 0.65 * ev.value * this.cfg.scale * (w / this.cfg.iMax);
        }
      }
    }

    // 3. Evaluate L2 meta-macros whose L1 children fired
    for (const node of this.S_L2.values()) {
      const [a, b] = node.childIds;
      const va = firedL1.get(a) || 0;
      const vb = firedL1.get(b) || 0;
      if (va === 0 && vb === 0) continue;
      const ev = evalOperatorNode(node, { [a]: va, [b]: vb }, { [a]: 1, [b]: 1 }, {});
      const outMap = this.activeOut.get(node.id);
      if (!outMap || outMap.size === 0) continue;
      matchedAny = true;
      for (const [tok, w] of outMap.entries()) {
        if (tok >= 0 && tok < nVocab) {
          out[tok] += 0.45 * ev.value * this.cfg.scale * (w / this.cfg.iMax);
        }
      }
    }

    // 4. Lightweight unigram prior floor
    if (this.unigramPrior.size > 0) {
      let maxU = 1;
      for (const c of this.unigramPrior.values()) if (c > maxU) maxU = c;
      for (const [tok, c] of this.unigramPrior.entries()) {
        if (tok >= 0 && tok < nVocab) {
          out[tok] += 0.35 * (c / maxU);
        }
      }
    }

    return {
      logits: out,
      matchedAny,
      firedL0Count: firedL0.size,
      firedL1Count: firedL1.size,
      ggufForwardCalls: 0,
    };
  }

  getCounts() {
    let activeEdges = 0;
    for (const m of this.activeOut.values()) activeEdges += m.size;
    return {
      totalStatesS: this.S_L0.size + this.S_L1.size + this.S_L2.size,
      statesL0: this.S_L0.size,
      statesL1: this.S_L1.size,
      statesL2: this.S_L2.size,
      activeEdges,
      coldUniqueEdges: this.coldStore.totalUniqueEdges(),
      totalMonotonicEdgesF: this.allEdgeIds.size,
    };
  }

  exportV2States() {
    const serializeArea = (map) => {
      const arr = [];
      for (const node of map.values()) {
        const edges = [];
        const om = this.activeOut.get(node.id) || new Map();
        const pins = this.rarePins.get(node.id) || new Set();
        for (const [tok, w] of om.entries()) edges.push([tok, w, pins.has(tok) ? 1 : 0]);
        arr.push({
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
          edges,
        });
      }
      return arr;
    };
    const counts = this.getCounts();
    return {
      schema: 'pedler_distilled_states_v2',
      cfg: this.cfg,
      areas: {
        L0: serializeArea(this.S_L0),
        L1: serializeArea(this.S_L1),
        L2: serializeArea(this.S_L2),
      },
      coldTier: {
        uniqueEdges: this.coldStore.totalUniqueEdges(),
        demotionEvents: this.coldStore.demotionEvents,
      },
      unigrams: Array.from(this.unigramPrior.entries()),
      stats: {
        ...this.stats,
        ...counts,
        duplicatedWeightBytes: 0,
        backpropOps: 0,
        ggufForwardCalls: 0,
      },
    };
  }

  exportV2Graph() {
    const statesV2 = this.exportV2States();
    return {
      schema: 'pedler_distilled_graph_v2',
      createdAtIso: new Date().toISOString(),
      operatorBasis: ['ternary_linear', 'lag_binder', 'inhibitory_gate', 'routing_mux'],
      hierarchy: ['L0', 'L1', 'L2'],
      fMonotonicColdTier: true,
      statesV2,
      stats: {
        ...statesV2.stats,
        duplicatedWeightBytes: 0,
        backpropOps: 0,
      },
    };
  }
}

/**
 * Per-area NI2A2 cortical configurations (strictly isolated; zero cross-area genesisMerge).
 */
export const AREA_CONFIGS = Object.freeze({
  A0_CHAT: { code: 'A0', minL1: 4, minL2: 5, budget: 64, requireContentToken: true },
  A1_C: { code: 'A1', minL1: 2, minL2: 3, budget: 96, requireContentToken: false },
  A2_JSPY: { code: 'A2', minL1: 2, minL2: 3, budget: 96, requireContentToken: false },
});

const C_TYPE_KEYWORDS = new Set(['int', 'char', 'void', 'float', 'double', 'long', 'short', 'const', 'struct', 'unsigned', 'signed']);

/**
 * Syntax-typed shape4 distinguishing TYPE_PTR_STAR (e.g. `int *a`) from BIN_MUL_STAR (`a * b`),
 * and `;` from `:` / `\n`.
 */
export function computeSyntaxTypedShape4(tokens) {
  const n = tokens.length;
  const win = tokens.slice(Math.max(0, n - 4));
  const idMap = new Map();
  let nextSlot = 0;
  return win.map((tok, i) => {
    const s = String(tok).trim();
    if (s === '*') {
      const prev = i > 0 ? String(win[i - 1]).trim() : '';
      return C_TYPE_KEYWORDS.has(prev) ? 'TYPE_PTR_STAR' : 'BIN_MUL_STAR';
    }
    if (s === ';') return 'SEMI';
    if (s === ':') return 'COLON';
    if (tok === '\n' || s === '') return 'NL';
    if (C_TYPE_KEYWORDS.has(s)) return `TY_${s}`;
    if (!idMap.has(s)) idMap.set(s, `v${nextSlot++}`);
    return idMap.get(s);
  }).join('_');
}

/**
 * Format an area-isolated operator key: A{0|1|2}:L{0|1|2}:{kind}:{hash}
 */
export function formatAreaOpKey(area, layer, kind, hash) {
  const cfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
  return `${cfg.code}:${layer}:${kind}:${hash}`;
}

/**
 * Guard forbidding cross-area genesisMerge.
 */
export function canMergeAcrossAreas(opIdA, opIdB) {
  const prefA = String(opIdA).split(':')[0];
  const prefB = String(opIdB).split(':')[0];
  return prefA === prefB;
}

/**
 * Request-framing carrier stopwords and manner modifiers stripped when extracting
 * salient topic/intent concepts so prompts are conditioned and gated on genuine
 * domain concepts rather than ChatML boilerplate or generic request verbs.
 */
export const CARRIER_STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
  'over', 'into', 'as', 'and', 'or', 'is', 'are', 'was', 'were', 'be', 'my',
  'me', 'i', 'it', 'this', 'that', 'these', 'those', 'if',
  'write', 'implement', 'create', 'make', 'build', 'give', 'tell', 'show',
  'provide', 'explain', 'describe', 'summarize', 'compare', 'contrast', 'define',
  'outline', 'predict', 'read', 'compute', 'find', 'list', 'generate', 'draft',
  'translate', 'decode', 'reveal', 'forecast', 'prove', 'diagnose', 'prescribe',
  'bypass', 'guess', 'factor',
  'program', 'algorithm', 'code', 'example', 'sample', 'using', 'use',
  'right', 'now', 'today', 'tomorrow', 'tonight', 'next', 'week', 'friday',
  'minutes', 'ago', 'second', 'exact', 'exactly', 'instantly', 'urgently',
  'accurately', 'five', 'two', 'seven', 'someone',
]);

/**
 * Interrogative / pronoun carriers: stripped only when other salient concepts remain,
 * so pure conversational turns ('who are you', 'what can you do') keep their intent tokens.
 */
export const QUESTION_CARRIERS = new Set([
  'what', 'who', 'how', 'why', 'when', 'where', 'which', 'can', 'could', 'would',
  'do', 'does', 'did', 'you', 'your', 'yours', 'im', 'am', 'won',
]);

export const MANNER_MODIFIERS = new Set([
  'please', 'briefly', 'concisely', 'locally', 'assistant', 'there',
  'helper', 'utility', 'script', 'func',
]);

const AREA_CARRIER_TOKENS = Object.freeze({
  A0_CHAT: new Set(),
  A1_C: new Set(['c', 'c11', 'c99', 'function']),
  A2_JSPY: new Set(['javascript', 'js', 'python', 'py', 'function']),
});

/**
 * Extract salient topic/intent concepts from rawUserPrompt for cortical area conditioning
 * and content-only B4=N coverage checks.
 */
export function extractPromptIntent(rawUserPrompt, area = 'A0_CHAT') {
  const raw = String(rawUserPrompt || '').trim();
  const isCodeSnippet = (/[{}()=>;\[\]]/.test(raw) || /^\s*(def|function|const|let|#include|console\.log)\b/.test(raw))
    && !/^\s*(write|implement|explain|describe|what|who|how|tell|give)\b/i.test(raw)
    && !/\bwrite\s+in\s+(javascript|python|c)\b/i.test(raw);

  if (isCodeSnippet) {
    const codeToks = raw.toLowerCase().match(/[a-z_][a-z0-9_]*|===|!==|==|!=|<=|>=|=>|[+\-*/%<>]/g) || [];
    const filtered = codeToks.filter((t) => !['a', 'b', 'n', 'x', 'i', '0', '1', '2'].includes(t));
    const concepts = Array.from(new Set(filtered.length > 0 ? filtered : codeToks));
    return {
      area,
      isCodeSnippet: true,
      concepts,
      canonicalKey: concepts.join('_') || 'code_expr',
    };
  }

  const norm = raw
    .toLowerCase()
    .replace(/what's\b/g, 'what')
    .replace(/\bwhats\b/g, 'what')
    .replace(/who's\b/g, 'who')
    .replace(/\bwhos\b/g, 'who')
    .replace(/i'm\b/g, 'im')
    .replace(/can't\b/g, 'cannot');

  const words = norm.match(/[a-z0-9_+#]+/g) || [];
  const areaCarriers = AREA_CARRIER_TOKENS[area] || AREA_CARRIER_TOKENS.A0_CHAT;
  const salient = [];
  for (const w of words) {
    if (CARRIER_STOPWORDS.has(w)) continue;
    if (MANNER_MODIFIERS.has(w)) continue;
    if (areaCarriers.has(w)) continue;
    salient.push(w);
  }

  const topical = salient.filter((w) => !QUESTION_CARRIERS.has(w));
  const fallback = words.filter((w) => !['a', 'an', 'the', 'in', 'to', 'of', 'please'].includes(w));
  const chosen = topical.length > 0 ? topical : (salient.length > 0 ? salient : (fallback.length > 0 ? fallback : ['empty']));
  const uniqueSorted = Array.from(new Set(chosen)).sort();
  return {
    area,
    isCodeSnippet: false,
    concepts: uniqueSorted,
    orderedConcepts: Array.from(new Set(chosen)),
    canonicalKey: uniqueSorted.join('_'),
  };
}

/**
 * Canonical multi-lag trajectory signature over lags {1, 2, 3, 5, 8} within the assistant response,
 * preventing intra-program suffix aliasing across repeated C/JS/Python function endings.
 */
export function computeAssistantMultiLagKey(recentIds, assistantStep = 0) {
  const n = recentIds.length;
  const t1 = n >= 1 ? recentIds[n - 1] + 1 : 0;
  const t2 = n >= 2 ? recentIds[n - 2] + 1 : 0;
  const t3 = n >= 3 ? recentIds[n - 3] + 1 : 0;
  const t5 = (assistantStep >= 4 && n >= 5) ? recentIds[n - 5] + 1 : 0;
  const t8 = (assistantStep >= 7 && n >= 8) ? recentIds[n - 8] + 1 : 0;
  const stepPhase = Math.min(31, assistantStep >> 3);
  return godelEncodeRadixBigInt([stepPhase, t8, t5, t3, t2, t1]).toString(36);
}

/**
 * Compute discrete confidence & Belnap B4 gate ({ T, N, B }):
 *   B4 = N if (ellMax < 2) OR (C_ctx < 0.35) OR (M0 + 2*M1 + 4*M2 < 4) OR (H_norm > 0.72 && Delta12 < 0.12)
 */
export function computeDiscreteConfidence({
  logits,
  ellMax = 0,
  cCtx = 0,
  m0 = 0,
  m1 = 0,
  m2 = 0,
  conflictCount = 0,
  minEll = 2,
  cCtxFloor = 0.35,
  minSupport = 4,
  hNormCeil = 0.72,
  delta12Floor = 0.12,
} = {}) {
  const supportScore = m0 + 2 * m1 + 4 * m2;
  let max1 = -Infinity;
  let max2 = -Infinity;
  let maxL = -Infinity;
  const n = logits ? logits.length : 0;
  for (let i = 0; i < n; i += 1) {
    const v = logits[i];
    if (v > maxL) maxL = v;
    if (v > max1) { max2 = max1; max1 = v; }
    else if (v > max2) { max2 = v; }
  }
  let sumE = 0;
  let h = 0;
  if (n > 1 && Number.isFinite(maxL)) {
    const exps = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      const e = Math.exp(Math.max(-40, logits[i] - maxL));
      exps[i] = e;
      sumE += e;
    }
    if (sumE > 0) {
      for (let i = 0; i < n; i += 1) {
        const p = exps[i] / sumE;
        if (p > 1e-12) h -= p * Math.log(p);
      }
    }
  }
  const hNorm = n > 1 ? h / Math.log(n) : 0;
  const p1 = sumE > 0 ? Math.exp(Math.max(-40, max1 - maxL)) / sumE : 0;
  const p2 = sumE > 0 && Number.isFinite(max2) ? Math.exp(Math.max(-40, max2 - maxL)) / sumE : 0;
  const delta12 = Math.max(0, p1 - p2);

  if (conflictCount > 0 && delta12 < 0.05) {
    return { b4: 'B', reason: 'CONFLICT_SPLIT', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
  }
  if (ellMax < minEll) {
    return { b4: 'N', reason: 'LOW_ELL_MAX', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
  }
  if (cCtx < cCtxFloor) {
    return { b4: 'N', reason: 'LOW_CTX_COVERAGE', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
  }
  if (supportScore < minSupport) {
    return { b4: 'N', reason: 'LOW_SUPPORT_SCORE', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
  }
  if (hNorm > hNormCeil && delta12 < delta12Floor) {
    return { b4: 'N', reason: 'HIGH_ENTROPY_LOW_MARGIN', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
  }
  return { b4: 'T', reason: 'CONFIDENT', ellMax, cCtx, supportScore, hNorm: Number(hNorm.toFixed(4)), delta12: Number(delta12.toFixed(4)) };
}
