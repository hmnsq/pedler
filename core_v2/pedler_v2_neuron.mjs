// pedler_v2_neuron.mjs
// Step 2 of pedler_core_v2.js: executable stochastic neuron state-function (*) module.
// Canonical authority: PhD1_PEDLER_NI2A2_Cognitive_Architecture.pdf
//   - Definition 2.1: (*) empirical class of spawnable stochastic neuron state-functions
//   - Chapter 1: S-R synaptic weight accumulation and lateral-inhibition inter-area coupling
// Zero external dependencies. ESM module. No Bochvar/Belnap embedded inside core.

export const VALID_AREAS = Object.freeze([
  'SOMATOSENSORY',
  'AUDITORY',
  'VISUAL',
  'GUSTATORY',
  'OLFACTORY',
  'ASSOCIATION',
]);

const VALID_AREA_SET = new Set(VALID_AREAS);

/**
 * Deterministic 32-bit PRNG (Mulberry32) for audit reproducibility.
 * Returns a closure yielding floats in [0, 1).
 */
export function mulberry32(seed = 0) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function sigmoid(x) {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function quantizeTernary(value, threshold) {
  if (value > threshold) return 1;
  if (value < -threshold) return -1;
  return 0;
}

function isTypedArray(x) {
  return ArrayBuffer.isView(x) && !(x instanceof DataView);
}

/**
 * Lightweight zero-dependency FNV-1a 32-bit hash for local delta provenance.
 */
function fnv1aHex(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function shallowCloneValue(val) {
  if (val === null || typeof val !== 'object') return val;
  if (isTypedArray(val)) return val.slice();
  if (Array.isArray(val)) return val.map(shallowCloneValue);
  if (val instanceof Date) return new Date(val.getTime());
  if (val instanceof Map) {
    const out = new Map();
    for (const [k, v] of val.entries()) out.set(k, shallowCloneValue(v));
    return out;
  }
  if (val instanceof Set) {
    const out = new Set();
    for (const v of val.values()) out.add(shallowCloneValue(v));
    return out;
  }
  const out = {};
  for (const key of Object.keys(val)) {
    out[key] = shallowCloneValue(val[key]);
  }
  return out;
}

function estimateValueBytes(val, seen = new Set()) {
  if (val === null || val === undefined) return 0;
  const t = typeof val;
  if (t === 'boolean') return 4;
  if (t === 'number') return 8;
  if (t === 'bigint') return 16;
  if (t === 'string') return val.length * 2;
  if (t !== 'object') return 0;
  if (seen.has(val)) return 0;
  seen.add(val);
  if (isTypedArray(val)) return val.byteLength;
  let total = 32;
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i += 1) {
      total += estimateValueBytes(val[i], seen);
    }
    return total;
  }
  for (const key of Object.keys(val)) {
    total += key.length * 2 + estimateValueBytes(val[key], seen);
  }
  return total;
}

function parseInputVector(inputA, dim) {
  if (inputA === null || inputA === undefined || typeof inputA !== 'object') {
    return { valid: false, entries: [] };
  }

  if (Array.isArray(inputA) || isTypedArray(inputA)) {
    if (inputA.length !== dim) {
      return { valid: false, entries: [] };
    }
    const entries = [];
    for (let i = 0; i < dim; i += 1) {
      const v = inputA[i];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        return { valid: false, entries: [] };
      }
      if (v !== 0) {
        entries.push([i, v]);
      }
    }
    return { valid: true, entries };
  }

  const keys = Object.keys(inputA);
  const entries = [];
  for (let k = 0; k < keys.length; k += 1) {
    const key = keys[k];
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx >= dim) {
      return { valid: false, entries: [] };
    }
    const v = inputA[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return { valid: false, entries: [] };
    }
    if (v !== 0) {
      entries.push([idx, v]);
    }
  }
  return { valid: true, entries };
}

export class StochasticNeuronStateFunction {
  constructor({
    id,
    kind = '*',
    area = 'ASSOCIATION',
    dim,
    parentId = null,
    seqCreated = 0,
    hits = 0,
    weightUpdates = 0,
    lastDeltaHash = null,
    payload = null,
    meta = {},
    inclinations = null,
    weights = null,
    maxInclination = 10.0,
    threshold = 0.5,
    temperature = 1.0,
    bias = 0.0,
    mode = 'audit',
    seed = 0,
  } = {}) {
    if (typeof id !== 'string' || id.length === 0) {
      throw new TypeError('StochasticNeuronStateFunction requires a non-empty string id.');
    }
    if (!VALID_AREA_SET.has(area)) {
      throw new RangeError(`Invalid area "${area}". Expected one of: ${VALID_AREAS.join(', ')}.`);
    }
    if (!Number.isInteger(dim) || dim <= 0) {
      throw new RangeError('dim must be a positive integer.');
    }
    if (!Number.isFinite(maxInclination) || maxInclination <= 0) {
      throw new RangeError('maxInclination must be a positive finite number.');
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      throw new RangeError('threshold must be a non-negative finite number.');
    }
    if (!Number.isFinite(temperature) || temperature <= 0) {
      throw new RangeError('temperature must be a positive finite number.');
    }
    if (!Number.isFinite(bias)) {
      throw new RangeError('bias must be a finite number.');
    }
    if (mode !== 'audit' && mode !== 'online') {
      throw new RangeError(`Invalid mode "${mode}". Expected "audit" or "online".`);
    }

    this.id = id;
    this.kind = kind;
    this.area = area;
    this.dim = dim;
    this.parentId = parentId;
    this.seqCreated = seqCreated;
    this.hits = hits;
    this.weightUpdates = weightUpdates;
    this.lastDeltaHash = lastDeltaHash;
    this.payload = payload;
    this.meta = meta ? shallowCloneValue(meta) : {};

    this.maxInclination = maxInclination;
    this.threshold = threshold;
    this.temperature = temperature;
    this.bias = bias;
    this.mode = mode;
    this.seed = seed >>> 0;
    this._rng = this.mode === 'audit' ? mulberry32(this.seed) : null;
    this.lastActivation = 0;

    this.inclinations = new Float32Array(dim);
    if (inclinations !== null && inclinations !== undefined) {
      if (inclinations.length !== dim) {
        throw new RangeError(`inclinations length (${inclinations.length}) must equal dim (${dim}).`);
      }
      for (let i = 0; i < dim; i += 1) {
        const v = Number(inclinations[i]);
        this.inclinations[i] = Number.isFinite(v)
          ? clamp(v, -this.maxInclination, this.maxInclination)
          : 0;
      }
    }

    this.weights = new Int8Array(dim);
    if (weights !== null && weights !== undefined) {
      if (weights.length !== dim) {
        throw new RangeError(`weights length (${weights.length}) must equal dim (${dim}).`);
      }
      for (let i = 0; i < dim; i += 1) {
        const w = Number(weights[i]);
        if (w !== -1 && w !== 0 && w !== 1) {
          throw new RangeError(`Balanced-ternary weight at index ${i} must be in {-1, 0, +1}, got ${weights[i]}.`);
        }
        this.weights[i] = w;
      }
    } else if (inclinations !== null && inclinations !== undefined) {
      this._quantizeAll();
    }
  }

  _quantizeAll() {
    for (let i = 0; i < this.dim; i += 1) {
      this.weights[i] = quantizeTernary(this.inclinations[i], this.threshold);
    }
  }

  activate(inputA) {
    const parsed = parseInputVector(inputA, this.dim);
    if (!parsed.valid) {
      return {
        valid: false,
        activation: 0,
        dot: 0,
        matchScore: 0,
        inputNorm: 0,
        weightNorm: 0,
      };
    }

    let dot = 0;
    let inputNormSq = 0;
    const entries = parsed.entries;
    for (let k = 0; k < entries.length; k += 1) {
      const [idx, val] = entries[k];
      dot += this.weights[idx] * val;
      inputNormSq += val * val;
    }

    let weightNormSq = 0;
    for (let i = 0; i < this.dim; i += 1) {
      const w = this.weights[i];
      weightNormSq += w * w;
    }

    const inputNorm = Math.sqrt(inputNormSq);
    const weightNorm = Math.sqrt(weightNormSq);
    const denom = inputNorm * weightNorm;
    const rawMatch = denom > 0 ? dot / denom : 0;
    const matchScore = clamp(rawMatch, -1, 1);
    const activation = dot + this.bias;

    return {
      valid: true,
      activation,
      dot,
      matchScore,
      inputNorm,
      weightNorm,
    };
  }

  computeLateralInhibition(competitors = [], { strength = 0.5 } = {}) {
    if (!Array.isArray(competitors) || !Number.isFinite(strength) || strength <= 0) {
      return 0;
    }
    let positiveSum = 0;
    for (let i = 0; i < competitors.length; i += 1) {
      const comp = competitors[i];
      if (!comp || comp === this) continue;
      const compId = comp.neuronId !== undefined ? comp.neuronId : comp.id;
      if (compId === this.id) continue;
      if (comp.area !== this.area) continue;
      if (comp.valid === false) continue;
      const act = comp.activation !== undefined ? comp.activation : comp.lastActivation;
      if (typeof act === 'number' && Number.isFinite(act) && act > 0) {
        positiveSum += act;
      }
    }
    return strength * positiveSum;
  }

  evaluate(inputA, { competitors = [], inhibition = undefined, strength = 0.5 } = {}) {
    const act = this.activate(inputA);
    if (!act.valid) {
      return {
        neuronId: this.id,
        area: this.area,
        valid: false,
        activation: 0,
        inhibition: 0,
        netDrive: 0,
        matchScore: 0,
        propensity: 0,
        draw: NaN,
        fired: false,
      };
    }

    const effInhibition =
      typeof inhibition === 'number' && Number.isFinite(inhibition)
        ? inhibition
        : this.computeLateralInhibition(competitors, { strength });

    const netDrive = act.activation - effInhibition;
    const propensity = clamp(sigmoid(netDrive / this.temperature), 0, 1);
    const draw = this.mode === 'audit' ? this._rng() : Math.random();
    const fired = draw < propensity;

    this.lastActivation = act.activation;
    if (fired) {
      this.hits += 1;
    }

    return {
      neuronId: this.id,
      area: this.area,
      valid: true,
      activation: act.activation,
      inhibition: effInhibition,
      netDrive,
      matchScore: act.matchScore,
      propensity,
      draw,
      fired,
    };
  }

  updateLocalWeights(
    inputA,
    { reward = 1.0, learningRate = 0.1, fired = false, decay = 0.0 } = {}
  ) {
    const parsed = parseInputVector(inputA, this.dim);
    if (
      !parsed.valid ||
      !Number.isFinite(reward) ||
      !Number.isFinite(learningRate) ||
      !Number.isFinite(decay) ||
      decay < 0 ||
      decay > 1
    ) {
      return {
        valid: false,
        neuronId: this.id,
        weightUpdates: this.weightUpdates,
        lastDeltaHash: this.lastDeltaHash,
        checksum: this.balancedTernaryChecksum(),
      };
    }

    if (decay > 0) {
      const keep = 1 - decay;
      for (let i = 0; i < this.dim; i += 1) {
        this.inclinations[i] *= keep;
      }
    }

    if (fired && reward !== 0 && learningRate !== 0) {
      const entries = parsed.entries;
      for (let k = 0; k < entries.length; k += 1) {
        const [idx, val] = entries[k];
        const next = this.inclinations[idx] + learningRate * reward * val;
        this.inclinations[idx] = clamp(next, -this.maxInclination, this.maxInclination);
      }
    }

    this._quantizeAll();
    this.weightUpdates += 1;

    const checksum = this.balancedTernaryChecksum();
    this.lastDeltaHash = fnv1aHex(`${this.id}|${this.weightUpdates}|${checksum.toString(10)}`);

    return {
      valid: true,
      neuronId: this.id,
      weightUpdates: this.weightUpdates,
      lastDeltaHash: this.lastDeltaHash,
      checksum,
    };
  }

  balancedTernaryChecksum() {
    let sum = 0n;
    let power = 1n;
    for (let i = 0; i < this.dim; i += 1) {
      sum += power * BigInt(this.weights[i]);
      power *= 3n;
    }
    return sum;
  }

  estimateBytes() {
    const fixedOverhead = 128;
    const stringBytes =
      (this.id ? this.id.length * 2 : 0) +
      (this.kind ? this.kind.length * 2 : 0) +
      (this.area ? this.area.length * 2 : 0) +
      (this.parentId ? this.parentId.length * 2 : 0) +
      (this.lastDeltaHash ? this.lastDeltaHash.length * 2 : 0);
    const payloadBytes = estimateValueBytes(this.payload);
    const metaBytes = estimateValueBytes(this.meta);
    return (
      this.inclinations.byteLength +
      this.weights.byteLength +
      fixedOverhead +
      stringBytes +
      payloadBytes +
      metaBytes
    );
  }

  clone() {
    return new StochasticNeuronStateFunction({
      id: this.id,
      kind: this.kind,
      area: this.area,
      dim: this.dim,
      parentId: this.parentId,
      seqCreated: this.seqCreated,
      hits: this.hits,
      weightUpdates: this.weightUpdates,
      lastDeltaHash: this.lastDeltaHash,
      payload: shallowCloneValue(this.payload),
      meta: shallowCloneValue(this.meta),
      inclinations: this.inclinations.slice(),
      weights: this.weights.slice(),
      maxInclination: this.maxInclination,
      threshold: this.threshold,
      temperature: this.temperature,
      bias: this.bias,
      mode: this.mode,
      seed: this.seed,
    });
  }

  static lateralInhibitLayer(neurons, inputA, { strength = 0.5, kWinners = Infinity } = {}) {
    if (!Array.isArray(neurons)) {
      throw new TypeError('neurons must be an array.');
    }

    const preActivations = neurons.map((neuron) => {
      const act = neuron.activate(inputA);
      return {
        neuronId: neuron.id,
        area: neuron.area,
        valid: act.valid,
        activation: act.activation,
      };
    });

    const results = neurons.map((neuron, idx) => {
      const competitors = [];
      for (let j = 0; j < preActivations.length; j += 1) {
        if (j !== idx) competitors.push(preActivations[j]);
      }
      const inhibition = neuron.computeLateralInhibition(competitors, { strength });
      return neuron.evaluate(inputA, { inhibition });
    });

    if (Number.isFinite(kWinners) && kWinners >= 0) {
      const byArea = new Map();
      for (let i = 0; i < results.length; i += 1) {
        const res = results[i];
        if (!res.valid || !res.fired) continue;
        if (!byArea.has(res.area)) byArea.set(res.area, []);
        byArea.get(res.area).push(i);
      }

      for (const indices of byArea.values()) {
        indices.sort((a, b) => results[b].netDrive - results[a].netDrive);
        for (let r = kWinners; r < indices.length; r += 1) {
          const idx = indices[r];
          results[idx].fired = false;
          if (neurons[idx].hits > 0) {
            neurons[idx].hits -= 1;
          }
        }
      }
    }

    return results;
  }
}
