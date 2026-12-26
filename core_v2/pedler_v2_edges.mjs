// pedler_v2_edges.mjs
// Step 3 of pedler_core_v2.js: append-only inclined multi-edge store (F),
// unbroken S-R chain precipitation buffer, and strict Theorem 2.1 monotonic
// state registry (S). Zero external dependencies.

function computePolarity(wPos, wNeg) {
  const diff = wPos - wNeg;
  if (diff > 0) return 1;
  if (diff < 0) return -1;
  return 0;
}

function computeEffectiveInclination(wPos, wNeg, kappa = 1.0) {
  const p = computePolarity(wPos, wNeg);
  const wNet = Math.abs(wPos - wNeg);
  if (p === 0 || wNet === 0) return 0;
  return p * (wNet / (wNet + kappa));
}

function featureOverlap(a, b) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return 0;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length === 0 || keysB.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < keysA.length; i += 1) {
    const k = keysA[i];
    const va = Number(a[k]) || 0;
    normA += va * va;
    if (Object.prototype.hasOwnProperty.call(b, k)) {
      const vb = Number(b[k]) || 0;
      dot += va * vb;
    }
  }
  for (let i = 0; i < keysB.length; i += 1) {
    const vb = Number(b[keysB[i]]) || 0;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  const sim = dot / Math.sqrt(normA * normB);
  return Math.max(-1, Math.min(1, sim));
}

export class InclinedEdgeStore {
  constructor({ kappa = 1.0 } = {}) {
    if (!Number.isFinite(kappa) || kappa <= 0) {
      throw new RangeError('kappa must be a positive finite number.');
    }
    this.kappa = kappa;
    this.buckets = new Map(); // `${fromId}::${inputKey}` -> Edge[]
    this.byFrom = new Map(); // fromId -> Set<edgeId>
    this.byId = new Map(); // edgeId -> Edge
    this.featureIndex = new Map(); // `${fromId}::${featureKey}` -> Set<edgeId>
    this.allEdges = []; // strictly append-only
    this.seqCounter = 0;
  }

  _bucketKey(fromId, inputKey) {
    return `${fromId}::${String(inputKey)}`;
  }

  addEdge({
    fromId,
    toId,
    inputKey,
    features = {},
    wPos = 0,
    wNeg = 0,
    plyCost = 1,
    provenance = 'direct',
  }) {
    const bKey = this._bucketKey(fromId, inputKey);
    const keyStr = String(inputKey);
    let bucket = this.buckets.get(bKey);
    if (!bucket) {
      bucket = [];
      this.buckets.set(bKey, bucket);
    }

    // If exact (fromId, inputKey, toId) already exists, accumulate rather than overwrite
    for (let i = 0; i < bucket.length; i += 1) {
      const existing = bucket[i];
      if (existing.toId === toId) {
        existing.wPos += Math.max(0, wPos);
        existing.wNeg += Math.max(0, wNeg);
        existing.polarity = computePolarity(existing.wPos, existing.wNeg);
        existing.effectiveInclination = computeEffectiveInclination(existing.wPos, existing.wNeg, this.kappa);
        existing.conflictFlag = existing.wPos > 0 && existing.wNeg > 0;
        if (plyCost < existing.plyCost) existing.plyCost = plyCost;
        existing.hits += 1;
        return existing;
      }
    }

    this.seqCounter += 1;
    const edgeId = `e_${this.seqCounter}`;
    const safePos = Math.max(0, wPos);
    const safeNeg = Math.max(0, wNeg);
    const polarity = computePolarity(safePos, safeNeg);
    const edge = {
      id: edgeId,
      fromId,
      toId,
      inputKey: keyStr,
      features: { ...features },
      wPos: safePos,
      wNeg: safeNeg,
      polarity,
      effectiveInclination: computeEffectiveInclination(safePos, safeNeg, this.kappa),
      plyCost,
      srChainCount: 0,
      conflictFlag: safePos > 0 && safeNeg > 0,
      provenance,
      seqId: this.seqCounter,
      hits: 1,
    };

    bucket.push(edge);
    this.allEdges.push(edge);
    this.byId.set(edgeId, edge);

    let fromSet = this.byFrom.get(fromId);
    if (!fromSet) {
      fromSet = new Set();
      this.byFrom.set(fromId, fromSet);
    }
    fromSet.add(edgeId);

    const fKeys = Object.keys(edge.features);
    for (let i = 0; i < fKeys.length; i += 1) {
      const fk = `${fromId}::${fKeys[i]}`;
      let set = this.featureIndex.get(fk);
      if (!set) {
        set = new Set();
        this.featureIndex.set(fk, set);
      }
      set.add(edgeId);
    }
    return edge;
  }

  reinforce(edgeOrKey, { reward = 1, delta = 1.0, plyCost = undefined, srIncrement = 0, provenance = null } = {}) {
    let edge = null;
    if (typeof edgeOrKey === 'object' && edgeOrKey !== null && edgeOrKey.id) {
      edge = this.byId.get(edgeOrKey.id) || null;
    } else if (typeof edgeOrKey === 'string') {
      edge = this.byId.get(edgeOrKey) || null;
    }
    if (!edge) return null;

    const mag = Math.max(0, delta);
    if (reward >= 0) {
      edge.wPos += mag;
    } else {
      edge.wNeg += mag;
    }
    edge.polarity = computePolarity(edge.wPos, edge.wNeg);
    edge.effectiveInclination = computeEffectiveInclination(edge.wPos, edge.wNeg, this.kappa);
    edge.conflictFlag = edge.wPos > 0 && edge.wNeg > 0;
    if (typeof plyCost === 'number' && Number.isFinite(plyCost) && plyCost < edge.plyCost) {
      edge.plyCost = plyCost;
    }
    if (srIncrement > 0) edge.srChainCount += srIncrement;
    if (provenance) edge.provenance = provenance;
    edge.hits += 1;
    return edge;
  }

  getCompetingEdges(fromId, inputKey) {
    const bucket = this.buckets.get(this._bucketKey(fromId, inputKey));
    return bucket ? bucket.slice() : [];
  }

  getByFeatureOverlap(fromId, queryFeatures = {}, { minSim = 0.05 } = {}) {
    const candidates = new Set();
    const qKeys = Object.keys(queryFeatures);
    for (let i = 0; i < qKeys.length; i += 1) {
      const set = this.featureIndex.get(`${fromId}::${qKeys[i]}`);
      if (!set) continue;
      for (const eid of set) candidates.add(eid);
    }

    const results = [];
    for (const eid of candidates) {
      const edge = this.byId.get(eid);
      if (!edge) continue;
      const sim = featureOverlap(queryFeatures, edge.features);
      if (sim >= minSim) {
        results.push({ edge, sim });
      }
    }
    results.sort((a, b) => b.sim - a.sim);
    return results;
  }

  size() {
    return this.allEdges.length;
  }

  estimateBytes() {
    let bytes = 64;
    for (let i = 0; i < this.allEdges.length; i += 1) {
      const e = this.allEdges[i];
      bytes += 128; // base object & numeric fields
      bytes += (e.id.length + e.fromId.length + e.toId.length + e.inputKey.length + String(e.provenance).length) * 2;
      const fk = Object.keys(e.features);
      for (let j = 0; j < fk.length; j += 1) {
        bytes += fk[j].length * 2 + 16;
      }
    }
    return bytes;
  }

  toJSON() {
    return {
      kappa: this.kappa,
      seqCounter: this.seqCounter,
      edges: this.allEdges.map((e) => ({ ...e, features: { ...e.features } })),
    };
  }

  static fromJSON(data) {
    const store = new InclinedEdgeStore({ kappa: data.kappa || 1.0 });
    const list = Array.isArray(data.edges) ? data.edges : [];
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      const added = store.addEdge({
        fromId: e.fromId,
        toId: e.toId,
        inputKey: e.inputKey,
        features: e.features || {},
        wPos: e.wPos || 0,
        wNeg: e.wNeg || 0,
        plyCost: e.plyCost ?? 1,
        provenance: e.provenance || 'restored',
      });
      added.srChainCount = e.srChainCount || 0;
      added.hits = e.hits || 1;
    }
    return store;
  }
}

export class SRPrecipitationBuffer {
  constructor(edgeStore, { maxWindow = 32, decayPerStep = 0.85 } = {}) {
    this.edgeStore = edgeStore;
    this.maxWindow = maxWindow;
    this.decayPerStep = decayPerStep;
    this.chain = [];
    this.precipitatedCount = 0;
  }

  push(edgeId, meta = {}) {
    if (!edgeId) return;
    this.chain.push({ edgeId, meta });
    if (this.chain.length > this.maxWindow) {
      this.chain.shift();
    }
  }

  breakChain() {
    this.chain.length = 0;
  }

  precipitate({ reward = 1, strength = 1.0, provenance = 'sr_precipitation' } = {}) {
    const updated = [];
    const n = this.chain.length;
    for (let i = 0; i < n; i += 1) {
      const distanceFromEnd = n - 1 - i;
      const weight = strength * Math.pow(this.decayPerStep, distanceFromEnd);
      const res = this.edgeStore.reinforce(this.chain[i].edgeId, {
        reward,
        delta: weight,
        srIncrement: 1,
        provenance,
      });
      if (res) updated.push(res);
    }
    this.precipitatedCount += updated.length;
    this.chain.length = 0;
    return updated;
  }
}

/**
 * Strict Theorem 2.1 monotonic state registry (S).
 * Zero delete() or FIFO eviction method exists on active S.
 * Optional cold-tier spill archives serialized snapshots while keeping keys addressable.
 */
export class MonotonicStateRegistry {
  constructor({ serializer = null, deserializer = null } = {}) {
    this.active = new Map(); // id -> state object
    this.knownIds = new Set(); // strictly monotonically non-decreasing
    this.archivedIds = new Set();
    this.archiveAdapter = null;
    this.serializer = serializer || ((s) => (typeof s.clone === 'function' ? s.clone() : s));
    this.deserializer = deserializer || ((raw) => raw);
  }

  add(state) {
    if (!state || typeof state.id !== 'string' || state.id.length === 0) {
      throw new TypeError('MonotonicStateRegistry.add requires a state object with string id.');
    }
    if (!this.active.has(state.id) && !this.archivedIds.has(state.id)) {
      this.active.set(state.id, state);
      this.knownIds.add(state.id);
    }
    return state;
  }

  has(id) {
    return this.knownIds.has(id);
  }

  get(id) {
    if (this.active.has(id)) return this.active.get(id);
    if (this.archivedIds.has(id) && this.archiveAdapter) {
      const raw = this.archiveAdapter.get(id);
      if (raw !== undefined) {
        const restored = this.deserializer(raw);
        this.active.set(id, restored);
        return restored;
      }
    }
    return undefined;
  }

  values() {
    return this.active.values();
  }

  get size() {
    return this.knownIds.size;
  }

  get activeSize() {
    return this.active.size;
  }

  spillCold(isColdFn, archiveAdapter) {
    if (typeof isColdFn !== 'function' || !archiveAdapter) return 0;
    this.archiveAdapter = archiveAdapter;
    let spilled = 0;
    for (const [id, state] of Array.from(this.active.entries())) {
      if (isColdFn(state)) {
        archiveAdapter.set(id, this.serializer(state));
        this.archivedIds.add(id);
        this.active.delete(id); // active RAM tier only; knownIds never shrinks
        spilled += 1;
      }
    }
    return spilled;
  }
}
