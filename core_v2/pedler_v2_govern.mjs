// pedler_v2_govern.mjs
// Step 4 of pedler_core_v2.js: dual governing functions (G_sens / G_assoc),
// inter-area lateral inhibition, HYBRID_NEURAL full-vector intake, and
// r8_vision.html compatibility adapter (zero destructive FIFO eviction).
// Zero external dependencies.

import { mulberry32, StochasticNeuronStateFunction } from './pedler_v2_neuron.mjs';
import { InclinedEdgeStore, SRPrecipitationBuffer, MonotonicStateRegistry } from './pedler_v2_edges.mjs';

const JS_KEYWORDS = new Set([
  'function', 'return', 'const', 'let', 'var', 'if', 'else', 'for', 'while',
  'do', 'switch', 'case', 'break', 'continue', 'new', 'this', 'true', 'false',
  'null', 'undefined', 'class', 'extends', 'import', 'export', 'from', 'try',
  'catch', 'finally', 'throw', 'async', 'await', 'of', 'in', 'typeof',
]);

/**
 * Deterministic JS/code structural normalizer: alpha-renames local identifiers
 * to v0, v1, ... and extracts operator/control motif counts so structurally
 * identical snippets with renamed variables share identical feature vectors.
 */
export function normalizeCodeSkeleton(code) {
  if (typeof code !== 'string') {
    return { skeleton: '', features: {} };
  }
  const idMap = new Map();
  let nextIdx = 0;
  const features = {};
  const bump = (k) => {
    features[k] = (features[k] || 0) + 1;
  };

  const skeleton = code
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/([A-Za-z_$][A-Za-z0-9_$]*)/g, (tok) => {
      if (JS_KEYWORDS.has(tok)) {
        bump(`kw:${tok}`);
        return tok;
      }
      if (!idMap.has(tok)) {
        idMap.set(tok, `v${nextIdx}`);
        nextIdx += 1;
      }
      bump('id');
      return idMap.get(tok);
    })
    .replace(/===|!==|<=|>=|&&|\|\||\+\+|--|\+=|-=|[+\-*/%<>=!?{}()[\];,:]/g, (op) => {
      bump(`op:${op}`);
      return op;
    })
    .replace(/\s+/g, ' ')
    .trim();

  return { skeleton, features };
}

function stableKey(obj) {
  if (typeof obj === 'string') return obj;
  if (typeof obj === 'bigint') return `bi:${obj.toString(10)}`;
  if (Array.isArray(obj)) return `[${obj.map(stableKey).join(',')}]`;
  if (obj && typeof obj === 'object') {
    const keys = Object.keys(obj).sort();
    return `{${keys.map((k) => `${k}:${stableKey(obj[k])}`).join(',')}}`;
  }
  return String(obj);
}

/**
 * Deterministic hard-wired sensory governing function (G_sens).
 */
export class SensoryGovernor {
  constructor({ area = 'ASSOCIATION' } = {}) {
    this.area = area;
  }

  encode(rawInput, { area = this.area, encoder = null } = {}) {
    if (typeof encoder === 'function') {
      return encoder(rawInput, area);
    }
    if (typeof rawInput === 'string') {
      const looksLikeCode = /\b(function|return|const|let|var|if|for|while)\b/.test(rawInput);
      if (looksLikeCode) {
        const { skeleton, features } = normalizeCodeSkeleton(rawInput);
        return { raw: rawInput, canonicalKey: `code:${skeleton}`, features, area };
      }
      const tokens = rawInput.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const features = {};
      for (let i = 0; i < tokens.length; i += 1) {
        const fk = `tok:${tokens[i]}`;
        features[fk] = (features[fk] || 0) + 1;
      }
      return { raw: rawInput, canonicalKey: `txt:${tokens.join('_')}`, features, area };
    }
    if (Array.isArray(rawInput) || ArrayBuffer.isView(rawInput)) {
      const features = {};
      const parts = [];
      for (let i = 0; i < rawInput.length; i += 1) {
        const v = Number(rawInput[i]);
        parts.push(Number.isFinite(v) ? String(v) : '0');
        if (Number.isFinite(v) && v !== 0) {
          features[`d:${i}`] = v;
        }
      }
      return { raw: rawInput, canonicalKey: `vec:${parts.join(',')}`, features, area };
    }
    const key = stableKey(rawInput);
    const features = {};
    if (rawInput && typeof rawInput === 'object') {
      for (const k of Object.keys(rawInput)) {
        const v = Number(rawInput[k]);
        if (Number.isFinite(v)) features[`f:${k}`] = v;
      }
    }
    return { raw: rawInput, canonicalKey: key, features, area };
  }
}

function softmax(scores, temperature) {
  if (scores.length === 0) return [];
  if (temperature <= 1e-6) {
    let bestIdx = 0;
    for (let i = 1; i < scores.length; i += 1) {
      if (scores[i] > scores[bestIdx]) bestIdx = i;
    }
    return scores.map((_, idx) => (idx === bestIdx ? 1 : 0));
  }
  let maxS = -Infinity;
  for (let i = 0; i < scores.length; i += 1) {
    if (scores[i] > maxS) maxS = scores[i];
  }
  const exps = new Array(scores.length);
  let sum = 0;
  for (let i = 0; i < scores.length; i += 1) {
    const e = Math.exp((scores[i] - maxS) / temperature);
    exps[i] = e;
    sum += e;
  }
  return exps.map((e) => (sum > 0 ? e / sum : 1 / scores.length));
}

/**
 * Non-deterministic Association Area governing function (G_assoc).
 */
export class AssociationGovernor {
  constructor({
    alpha = 1.0,
    lambda = 0.25,
    temperature = 0.5,
    spawnThreshold = 0.15,
    abstainOnConflict = false,
    mode = 'audit',
    seed = 42,
  } = {}) {
    this.alpha = alpha;
    this.lambda = lambda;
    this.temperature = temperature;
    this.spawnThreshold = spawnThreshold;
    this.abstainOnConflict = abstainOnConflict;
    this.mode = mode;
    this.seed = seed >>> 0;
    this._rng = mulberry32(this.seed);
  }

  _draw() {
    return this.mode === 'online' ? Math.random() : this._rng();
  }

  select({ currentId, descriptor, edgeStore, temperature = this.temperature, candidateLogits = null }) {
    const exact = edgeStore.getCompetingEdges(currentId, descriptor.canonicalKey);
    const byId = new Map();
    const candidates = [];

    for (let i = 0; i < exact.length; i += 1) {
      const e = exact[i];
      byId.set(e.id, { edge: e, sim: 1.0 });
    }

    const overlaps = edgeStore.getByFeatureOverlap(currentId, descriptor.features, { minSim: 0.05 });
    for (let i = 0; i < overlaps.length; i += 1) {
      const { edge, sim } = overlaps[i];
      if (!byId.has(edge.id)) {
        byId.set(edge.id, { edge, sim });
      }
    }

    for (const entry of byId.values()) {
      const e = entry.edge;
      let neuralBonus = 0;
      if (candidateLogits && typeof e.toId === 'string' && e.toId.startsWith('tok_')) {
        const idx = Number(e.toId.slice(4));
        if (Number.isInteger(idx) && idx >= 0 && idx < candidateLogits.length) {
          neuralBonus = Number(candidateLogits[idx]) || 0;
        }
      }
      const m = entry.sim * (1 + this.alpha * e.effectiveInclination) + neuralBonus;
      candidates.push({ edge: e, sim: entry.sim, M: m });
    }

    if (candidates.length === 0) {
      return { action: 'SPAWN', reason: 'NO_CANDIDATES', candidates: [], chosen: null };
    }

    // Lateral inhibition across competing candidate paths + Dual Gate (maxRawSim & maxM)
    const zScores = new Array(candidates.length);
    let maxM = -Infinity;
    let maxRawSim = -Infinity;
    for (let i = 0; i < candidates.length; i += 1) {
      if (candidates[i].M > maxM) maxM = candidates[i].M;
      if (candidates[i].sim > maxRawSim) maxRawSim = candidates[i].sim;
      let sumOtherPos = 0;
      for (let j = 0; j < candidates.length; j += 1) {
        if (j === i) continue;
        if (candidates[j].M > 0) sumOtherPos += candidates[j].M;
      }
      zScores[i] = candidates[i].M - this.lambda * sumOtherPos;
    }

    // Dual Gate (1): structural match floor prevents positive inclination stretching weak matches
    if (maxRawSim < this.spawnThreshold) {
      return { action: 'SPAWN', reason: 'LOW_RAW_SIM', candidates, chosen: null, zScores, maxRawSim, maxM };
    }

    // Dual Gate (2): resonance floor preserves inhibitory repulsion (p = -1)
    if (maxM < this.spawnThreshold) {
      return { action: 'SPAWN', reason: 'LOW_RESONANCE', candidates, chosen: null, zScores, maxRawSim, maxM };
    }

    const probs = softmax(zScores, temperature);
    const r = this._draw();
    let acc = 0;
    let chosenIdx = probs.length - 1;
    for (let i = 0; i < probs.length; i += 1) {
      acc += probs[i];
      if (r <= acc) {
        chosenIdx = i;
        break;
      }
    }

    const chosen = candidates[chosenIdx];
    if (this.abstainOnConflict && chosen.edge.conflictFlag) {
      return { action: 'SPAWN', reason: 'CONFLICT_SPLIT', candidates, chosen, zScores, probs };
    }

    return { action: 'RECALL', reason: 'INCLINED_RESONANCE', candidates, chosen, zScores, probs };
  }
}

/**
 * Unified canonical PEDLER v2 core: P = (I, G, U, S, F, *)
 * Includes r8_vision.html compatibility shim without destructive FIFO eviction.
 */
export class PedlerV2 {
  constructor({
    dim = 16,
    area = 'ASSOCIATION',
    mode = 'audit',
    seed = 42,
    advanceCursor = true,
    kappa = 1.0,
    temperature = 0.5,
    lambda = 0.25,
    spawnThreshold = 0.15,
    abstainOnConflict = false,
  } = {}) {
    this.dim = dim;
    this.area = area;
    this.mode = mode;
    this.seed = seed >>> 0;
    this.advanceCursor = advanceCursor;
    this.seq = 0;

    this.S = new MonotonicStateRegistry();
    this.F = new InclinedEdgeStore({ kappa });
    this.U = new Map(); // canonicalKey -> descriptor
    this.G_sens = new SensoryGovernor({ area });
    this.G_assoc = new AssociationGovernor({ mode, seed, temperature, lambda, spawnThreshold, abstainOnConflict });
    this.srBuffer = new SRPrecipitationBuffer(this.F);

    this.I = this.spawnNeuron({ id: 'I', kind: 'INITIAL', area, parentId: null });
    this.currentId = this.I.id;
  }

  spawnNeuron({ id = null, kind = 'SPAWNED', area = this.area, parentId = this.currentId, payload = null } = {}) {
    this.seq += 1;
    const neuronId = id || `s_${this.seq}`;
    const neuron = new StochasticNeuronStateFunction({
      id: neuronId,
      kind,
      area,
      dim: this.dim,
      parentId,
      seqCreated: this.seq,
      payload,
      mode: this.mode,
      seed: this.seed + this.seq,
    });
    this.S.add(neuron);
    return neuron;
  }

  govern(rawInput, { candidateLogits = null, temperature = undefined, area = this.area } = {}) {
    const desc = this.G_sens.encode(rawInput, { area });
    if (!this.U.has(desc.canonicalKey)) {
      this.U.set(desc.canonicalKey, desc);
    }

    const decision = this.G_assoc.select({
      currentId: this.currentId,
      descriptor: desc,
      edgeStore: this.F,
      temperature,
      candidateLogits,
    });

    if (decision.action === 'RECALL' && decision.chosen) {
      const edge = decision.chosen.edge;
      const target = this.S.get(edge.toId);
      if (target) target.hits += 1;
      this.srBuffer.push(edge.id, { key: desc.canonicalKey });
      if (this.advanceCursor && this.S.has(edge.toId)) {
        this.currentId = edge.toId;
      }
      return {
        action: 'RECALL',
        edge,
        state: target || null,
        descriptor: desc,
        currentId: this.currentId,
        candidates: decision.candidates,
        zScores: decision.zScores,
        probs: decision.probs,
      };
    }

    const spawned = this.spawnNeuron({ payload: { key: desc.canonicalKey }, area });
    const edge = this.F.addEdge({
      fromId: this.currentId,
      toId: spawned.id,
      inputKey: desc.canonicalKey,
      features: desc.features,
      wPos: 0,
      wNeg: 0,
      plyCost: 1,
      provenance: decision.reason,
    });
    this.srBuffer.push(edge.id, { key: desc.canonicalKey });
    if (this.advanceCursor) {
      this.currentId = spawned.id;
    }

    return {
      action: 'SPAWN',
      reason: decision.reason,
      edge,
      state: spawned,
      descriptor: desc,
      currentId: this.currentId,
    };
  }

  adapt(rawInput, outcome = { reward: 1, targetId: null, strength: 1.0 }) {
    const desc = this.G_sens.encode(rawInput);
    const reward = typeof outcome === 'number' ? outcome : (outcome.reward ?? 1);
    const strength = typeof outcome === 'object' && outcome ? (outcome.strength ?? 1.0) : 1.0;
    const precipitated = this.srBuffer.precipitate({ reward, strength, provenance: 'adapt' });
    if (outcome && outcome.targetId) {
      this.F.addEdge({
        fromId: this.currentId,
        toId: outcome.targetId,
        inputKey: desc.canonicalKey,
        features: desc.features,
        wPos: reward >= 0 ? strength : 0,
        wNeg: reward < 0 ? strength : 0,
        provenance: 'adapt_target',
      });
    }
    return { precipitatedCount: precipitated.length, currentId: this.currentId, stateCount: this.S.size };
  }

  /**
   * Full-vector logit modulation for r8_vision.html HYBRID_NEURAL integration.
   * Smoothly modulates competing token logits via inclined edges and lateral inhibition.
   */
  applyToLogits(baseLogits, contextTokens = [], { boostScale = 2.0, inhibitStrength = 0.2 } = {}) {
    const out = Float32Array.from(baseLogits);
    const desc = this.G_sens.encode(contextTokens);
    const competing = this.F.getCompetingEdges(this.currentId, desc.canonicalKey);
    const overlaps = this.F.getByFeatureOverlap(this.currentId, desc.features, { minSim: 0.1 });

    const seen = new Set();
    let totalPos = 0;
    const deltas = [];

    const ingest = (edge, sim) => {
      if (seen.has(edge.id)) return;
      seen.add(edge.id);
      if (typeof edge.toId === 'string' && edge.toId.startsWith('tok_')) {
        const idx = Number(edge.toId.slice(4));
        if (Number.isInteger(idx) && idx >= 0 && idx < out.length) {
          const d = boostScale * sim * edge.effectiveInclination;
          deltas.push([idx, d]);
          if (d > 0) totalPos += d;
        }
      }
    };

    for (let i = 0; i < competing.length; i += 1) ingest(competing[i], 1.0);
    for (let i = 0; i < overlaps.length; i += 1) ingest(overlaps[i].edge, overlaps[i].sim);

    for (let i = 0; i < deltas.length; i += 1) {
      const [idx, d] = deltas[i];
      const lateral = inhibitStrength * Math.max(0, totalPos - Math.max(0, d));
      out[idx] += d - lateral;
    }
    return out;
  }

  resetCursor() {
    this.currentId = this.I.id;
    this.srBuffer.breakChain();
  }

  toJSON() {
    return {
      dim: this.dim,
      area: this.area,
      mode: this.mode,
      seed: this.seed,
      seq: this.seq,
      currentId: this.currentId,
      advanceCursor: this.advanceCursor,
      edges: this.F.toJSON(),
      stateIds: Array.from(this.S.knownIds),
    };
  }

  static fromJSON(data) {
    const p = new PedlerV2({
      dim: data.dim,
      area: data.area,
      mode: data.mode,
      seed: data.seed,
      advanceCursor: data.advanceCursor,
    });
    p.seq = data.seq || 1;
    p.F = InclinedEdgeStore.fromJSON(data.edges || {});
    p.srBuffer = new SRPrecipitationBuffer(p.F);
    const ids = Array.isArray(data.stateIds) ? data.stateIds : [];
    for (let i = 0; i < ids.length; i += 1) {
      if (!p.S.has(ids[i])) {
        p.spawnNeuron({ id: ids[i], kind: 'RESTORED' });
      }
    }
    if (data.currentId && p.S.has(data.currentId)) p.currentId = data.currentId;
    return p;
  }
}
