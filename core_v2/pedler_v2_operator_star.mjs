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
