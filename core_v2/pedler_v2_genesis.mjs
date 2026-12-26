// pedler_v2_genesis.mjs
// Step 5a of pedler_core_v2.js: true PhD1 Proposition 2.1 binary evolutionary
// KB merging (genesisMerge), Entropy.bas KB entropy, and honest byte telemetry.
// Zero external dependencies.

export function encodePlyMove(ply, move) {
  if (!Number.isInteger(ply) || ply < 0 || ply > 9) {
    throw new RangeError(`ply must be integer in [0, 9], got ${ply}`);
  }
  if (!Number.isInteger(move) || move < 0 || move > 9) {
    throw new RangeError(`move must be integer in [0, 9], got ${move}`);
  }
  return 100 + 10 * ply + move;
}

export function decodePlyMove(byte) {
  if (!Number.isInteger(byte) || byte < 100 || byte > 199) {
    throw new RangeError(`encoded ply-move byte must be in [100, 199], got ${byte}`);
  }
  const offset = byte - 100;
  return {
    ply: Math.floor(offset / 10),
    move: offset % 10,
  };
}

/**
 * Exact PhD1 Section 2.2 Proposition 2.1 Genesis evolutionary KB merger.
 * kbA, kbB: Map<string, number | { plyByte: number, srChainCount?: number, polarity?: number }>
 */
export function genesisMerge(kbA, kbB) {
  const merged = new Map();
  const provenance = new Map();
  const keys = new Set([...kbA.keys(), ...kbB.keys()]);

  const getByte = (entry) => (typeof entry === 'number' ? entry : entry.plyByte);
  const getTieScore = (entry) => {
    if (typeof entry === 'number') return 0;
    return (entry.srChainCount || 0) * 2 + (entry.polarity || 0);
  };

  for (const s of keys) {
    const hasA = kbA.has(s);
    const hasB = kbB.has(s);
    if (hasA && hasB) {
      const a = kbA.get(s);
      const b = kbB.get(s);
      const ba = getByte(a);
      const bb = getByte(b);
      if (ba < bb) {
        merged.set(s, a);
        provenance.set(s, 'BOTH_MIN_A');
      } else if (bb < ba) {
        merged.set(s, b);
        provenance.set(s, 'BOTH_MIN_B');
      } else {
        const chooseA = getTieScore(a) >= getTieScore(b);
        merged.set(s, chooseA ? a : b);
        provenance.set(s, chooseA ? 'BOTH_TIE_A' : 'BOTH_TIE_B');
      }
    } else if (hasA) {
      merged.set(s, kbA.get(s));
      provenance.set(s, 'A');
    } else {
      merged.set(s, kbB.get(s));
      provenance.set(s, 'B');
    }
  }

  // Verify Proposition 2.1 post-conditions
  const sizeMonotonic = merged.size >= Math.max(kbA.size, kbB.size);
  let plyNonIncreasing = true;
  for (const s of keys) {
    if (kbA.has(s) && kbB.has(s)) {
      const outPly = decodePlyMove(getByte(merged.get(s))).ply;
      const minPly = Math.min(
        decodePlyMove(getByte(kbA.get(s))).ply,
        decodePlyMove(getByte(kbB.get(s))).ply
      );
      if (outPly > minPly) {
        plyNonIncreasing = false;
        break;
      }
    }
  }

  return {
    merged,
    provenance,
    stats: {
      sizeA: kbA.size,
      sizeB: kbB.size,
      sizeMerged: merged.size,
      sizeMonotonic,
      plyNonIncreasing,
    },
  };
}

function shannonEntropy(counts) {
  let total = 0;
  for (let i = 0; i < counts.length; i += 1) {
    if (counts[i] > 0) total += counts[i];
  }
  if (total === 0) return 0;
  let h = 0;
  for (let i = 0; i < counts.length; i += 1) {
    if (counts[i] <= 0) continue;
    const p = counts[i] / total;
    h -= p * Math.log2(p);
  }
  return h;
}

/**
 * Entropy.bas lineage: exact Shannon state & action entropy over a KB.
 */
export function computeKBEntropy(kb) {
  const stateHits = [];
  const actionCounts = new Map();
  for (const entry of kb.values()) {
    const hits = typeof entry === 'object' && entry !== null ? (entry.hits ?? 1) : 1;
    stateHits.push(hits);
    const byte = typeof entry === 'number' ? entry : entry.plyByte;
    const act = byte !== undefined ? decodePlyMove(byte).move : 'none';
    actionCounts.set(act, (actionCounts.get(act) || 0) + hits);
  }
  const n = stateHits.length;
  const H_state = shannonEntropy(stateHits);
  const H_action = shannonEntropy(Array.from(actionCounts.values()));
  const redundancy = n > 1 ? Math.max(0, 1 - H_state / Math.log2(n)) : 0;
  return { H_state, H_action, redundancy, stateCount: n };
}

/**
 * Honest recursive byte accounting helper replacing hardcoded estimateBytes() stubs.
 */
export function measureObjectBytes(val, seen = new WeakSet()) {
  if (val === null || val === undefined) return 0;
  const t = typeof val;
  if (t === 'boolean') return 4;
  if (t === 'number') return 8;
  if (t === 'bigint') {
    const bits = val === 0n ? 1 : val.toString(2).replace('-', '').length;
    return Math.ceil(bits / 8) + 8;
  }
  if (t === 'string') return val.length * 2 + 8;
  if (t !== 'object') return 0;
  if (seen.has(val)) return 0;
  seen.add(val);
  if (ArrayBuffer.isView(val)) return val.byteLength + 16;
  let total = 32;
  if (val instanceof Map) {
    for (const [k, v] of val.entries()) {
      total += measureObjectBytes(k, seen) + measureObjectBytes(v, seen) + 16;
    }
    return total;
  }
  if (val instanceof Set) {
    for (const v of val.values()) {
      total += measureObjectBytes(v, seen) + 8;
    }
    return total;
  }
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i += 1) {
      total += measureObjectBytes(val[i], seen);
    }
    return total;
  }
  const keys = Object.keys(val);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    total += k.length * 2 + measureObjectBytes(val[k], seen);
  }
  return total;
}
