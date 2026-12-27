// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// core_v2/pedler_v2_operator_star.mjs
// Closure 1: Executable stochastic state-function nodes s in (*) from a finite closed operator basis,
// replacing passive hash-keyed token-count buckets.
// Supports exact deterministic limit T -> 0+ and Theorem 2.1 GGUF-op embedding as static T=0 nodes in S_0.

export const OPERATOR_BASIS = Object.freeze([
  'ternary_linear',
  'lag_binder',
  'inhibitory_gate',
  'routing_mux',
]);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(x, lo, hi) {
  return x < lo ? lo : (x > hi ? hi : x);
}

/**
 * Balanced-ternary sign polarity: {-1, 0, +1}.
 */
export function ternarySign(x) {
  if (x > 0) return 1;
  if (x < 0) return -1;
  return 0;
}

/**
 * Construct a first-class executable state-function node s in (*).
 */
export function createOperatorNode({
  id,
  area = 'L0',
  kind = 'ternary_linear',
  inputPorts = ['x'],
  outputPort = 'y',
  params = {},
  temperature = 0,
  polarity = 1,
  isStaticGguf = false,
  childIds = [],
  mdlGain = 0,
} = {}) {
  if (!id || typeof id !== 'string') {
    throw new TypeError('Operator node requires a non-empty string id');
  }
  if (!OPERATOR_BASIS.includes(kind)) {
    throw new RangeError(`Operator kind '${kind}' not in closed basis ${OPERATOR_BASIS.join(', ')}`);
  }
  if (!Number.isFinite(temperature) || temperature < 0) {
    throw new RangeError(`temperature must be finite >= 0, got ${temperature}`);
  }
  if (polarity !== -1 && polarity !== 0 && polarity !== 1) {
    throw new RangeError(`polarity must be balanced ternary {-1, 0, +1}, got ${polarity}`);
  }
  return {
    id,
    area,
    kind,
    inputPorts: inputPorts.slice(),
    outputPort,
    params: { ...params },
    temperature,
    polarity,
    isStaticGguf: Boolean(isStaticGguf),
    childIds: childIds.slice(),
    mdlGain,
    hits: 0,
  };
}

/**
 * Wrap a Theorem 2.1 GGUF computational DAG op as a static T -> 0+ operator node in S_0
 * with ZERO raw weight duplication (stores only metadata/port references).
 */
export function compileGgufOpAsStarNode({ id, opName = 'matvec', inputPorts = ['h'], outputPort = 'y' } = {}) {
  return createOperatorNode({
    id,
    area: 'L0',
    kind: 'ternary_linear',
    inputPorts,
    outputPort,
    params: { ggufOpRef: opName, bias: 0, threshold: 0 },
    temperature: 0,
    polarity: 1,
    isStaticGguf: true,
    childIds: [],
    mdlGain: 0,
  });
}

/**
 * Execute a state-function node s in (*):
 *   eval(s; incoming_activations, inclinations) -> outgoing_activation
 * Guarantees exact deterministic output at temperature === 0 (T -> 0+ limit).
 */
export function evalOperatorNode(node, incomingActivations = {}, inclinations = {}, { rng = null } = {}) {
  if (!node || !OPERATOR_BASIS.includes(node.kind)) {
    throw new TypeError('evalOperatorNode expected a valid operator node');
  }
  const ports = node.inputPorts || [];
  let raw = 0;

  if (node.kind === 'ternary_linear') {
    // Weighted linear combination using balanced-ternary inclinations + optional threshold
    const bias = Number(node.params.bias) || 0;
    raw = bias;
    for (let i = 0; i < ports.length; i += 1) {
      const p = ports[i];
      const act = Number(incomingActivations[p]) || 0;
      const incl = Number(inclinations[p] ?? node.polarity) || 0;
      raw += act * incl;
    }
    const thr = Number(node.params.threshold);
    if (Number.isFinite(thr) && thr > 0) {
      raw = raw >= thr ? raw : 0;
    }
  } else if (node.kind === 'lag_binder') {
    // Multi-lag compositional binder over k in {1, 2, 4, 8}
    const weights = node.params.lagWeights || [1.0, 0.5, 0.25, 0.125];
    let sum = 0;
    let activeLags = 0;
    for (let i = 0; i < ports.length; i += 1) {
      const p = ports[i];
      const act = Number(incomingActivations[p]) || 0;
      const incl = Number(inclinations[p] ?? 1) || 0;
      const w = Number(weights[i] ?? 0.125);
      if (act !== 0) activeLags += 1;
      sum += w * act * incl;
    }
    // Compositional synergy bonus when multiple lags co-activate
    const synergy = activeLags >= 2 ? 1.0 + 0.15 * (activeLags - 1) : 1.0;
    raw = sum * synergy;
  } else if (node.kind === 'inhibitory_gate') {
    // Lateral inhibition gate: suppresses signal if inhibitor exceeds excitatory threshold
    const exc = Number(incomingActivations[ports[0]]) || 0;
    const inh = ports.length > 1 ? (Number(incomingActivations[ports[1]]) || 0) : 0;
    const lambda = Number(node.params.lambdaInh ?? 0.5);
    const excIncl = Number(inclinations[ports[0]] ?? node.polarity) || 0;
    const gated = exc * excIncl - lambda * Math.max(0, inh);
    raw = gated > 0 ? gated : 0;
  } else if (node.kind === 'routing_mux') {
    // Selects strongest resonant branch respecting polarity sign (no static flattening)
    let bestScore = -Infinity;
    let bestVal = 0;
    for (let i = 0; i < ports.length; i += 1) {
      const p = ports[i];
      const act = Number(incomingActivations[p]) || 0;
      const incl = Number(inclinations[p] ?? node.polarity) || 0;
      const score = act * incl;
      if (score > bestScore) {
        bestScore = score;
        bestVal = score;
      }
    }
    raw = Number.isFinite(bestScore) ? bestVal : 0;
  }

  // Exact deterministic limit T -> 0+
  if (node.temperature === 0 || !rng) {
    return {
      nodeId: node.id,
      area: node.area,
      kind: node.kind,
      outputPort: node.outputPort,
      value: raw,
      deterministic: node.temperature === 0,
      polarity: ternarySign(raw),
    };
  }

  // Bounded zero-mean stochastic perturbation scaled by temperature T > 0
  const draw = typeof rng === 'function' ? rng() : mulberry32(42)();
  const noise = (draw - 0.5) * 2 * node.temperature;
  const val = clamp(raw + noise, -1e6, 1e6);
  return {
    nodeId: node.id,
    area: node.area,
    kind: node.kind,
    outputPort: node.outputPort,
    value: val,
    deterministic: false,
    polarity: ternarySign(val),
  };
}

/**
 * Syntax delimiters exempt from W_tok inhibitory repetition penalty.
 */
export const SYNTAX_DELIMITERS = new Set([
  '{', '}', '(', ')', '[', ']', ';', ',', ':', '.', ' ', '\n', '\n\n', '\t', '  ', '    ',
  '=', '+', '-', '*', '/', '%', '<', '>', '==', '===', '!=', '!==', '<=', '>=', '&&', '||', '++', '--',
  '```', '`', '"', "'", '#', '->',
]);

/**
 * 11-point discrete temperature grid for order-preserving calibration.
 */
export const TAU_GRID = Object.freeze([0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0, 6.0, 8.0]);

/**
 * Balanced-ternary (-1) inhibitory repetition gate:
 * - W_tok=16: penalty -2 * count, capped at -8 (exempting syntax delimiters)
 * - W_ngram=32: 4-gram repeat penalty -4 * count, capped at -12
 */
export function applyInhibitoryGate(logits, recentIds, id2tok, { wTok = 16, wNgram = 32 } = {}) {
  const n = recentIds.length;
  if (n === 0) return logits;

  // Token window counts
  const tokStart = Math.max(0, n - wTok);
  const tokCounts = new Map();
  for (let i = tokStart; i < n; i += 1) {
    const id = recentIds[i];
    tokCounts.set(id, (tokCounts.get(id) || 0) + 1);
  }
  for (const [id, count] of tokCounts.entries()) {
    if (id < 0 || id >= logits.length) continue;
    const tokStr = id2tok ? String(id2tok[id] ?? '').trim() : '';
    if (tokStr && SYNTAX_DELIMITERS.has(tokStr)) continue;
    const penalty = Math.min(8, 2 * count);
    logits[id] -= penalty;
  }

  // 4-gram window penalty: if last 3 tokens match an earlier 3-token prefix, penalize the following token
  if (n >= 4) {
    const ngStart = Math.max(0, n - wNgram);
    const tail0 = recentIds[n - 3];
    const tail1 = recentIds[n - 2];
    const tail2 = recentIds[n - 1];
    const nextCounts = new Map();
    for (let i = ngStart; i <= n - 4; i += 1) {
      if (recentIds[i] === tail0 && recentIds[i + 1] === tail1 && recentIds[i + 2] === tail2) {
        const nxt = recentIds[i + 3];
        nextCounts.set(nxt, (nextCounts.get(nxt) || 0) + 1);
      }
    }
    for (const [id, count] of nextCounts.entries()) {
      if (id < 0 || id >= logits.length) continue;
      const penalty = Math.min(12, 4 * count);
      logits[id] -= penalty;
    }
  }
  return logits;
}

/**
 * Discrete 4-scalar order-preserving calibration:
 *   s0 = 0 (fixed), s1 in {0, 1, 2}, s2 in {0, 1, 2, 3}, tau in TAU_GRID [0.5 .. 8.0]
 * Combines integer-bitshifted layer contributions and divides strictly by positive tau > 0,
 * guaranteeing strict order preservation (a > b <=> a/tau > b/tau).
 */
export function applyDiscreteCalibration(l0Val, l1Val, l2Val, { s0 = 0, s1 = 0, s2 = 0, tau = 1.0 } = {}) {
  if (s0 !== 0) throw new RangeError(`s0 must be 0, got ${s0}`);
  if (!Number.isInteger(s1) || s1 < 0 || s1 > 2) throw new RangeError(`s1 must be in {0,1,2}, got ${s1}`);
  if (!Number.isInteger(s2) || s2 < 0 || s2 > 3) throw new RangeError(`s2 must be in {0,1,2,3}, got ${s2}`);
  if (!Number.isFinite(tau) || tau < 0.5 || tau > 8.0) throw new RangeError(`tau must be in [0.5, 8.0], got ${tau}`);
  const combined = (l0Val * (1 << s0)) + (l1Val * (1 << s1)) + (l2Val * (1 << s2));
  return combined / tau;
}

/**
 * Multi-area routing multiplexer (isolated A0_CHAT, A1_C, A2_JSPY).
 */
export function routeAreaMux(prompt) {
  const s = String(prompt || '').toLowerCase();
  if (/(#include|\bint\s+main\b|\bprintf\b|\bmalloc\b|\bsizeof\b|\bstruct\s+\w+|\bstatic\s+void\b|\bin\s+c\b|\bc11\b|\bc99\b|\bc\s+program\b|\bc\s+code\b|\bc\s+function\b|\bquicksort\s+.*\bc\b)/.test(s)) {
    return 'A1_C';
  }
  if (/(\bfunction\s+\w+|\bconst\s+\w+|\blet\s+\w+|\bdef\s+\w+|\bimport\s+|console\.log|\bpython\b|\bjavascript\b|\bjs\b|=>|\breturn\s+)/.test(s)) {
    return 'A2_JSPY';
  }
  return 'A0_CHAT';
}
