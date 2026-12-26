/**
 * pedler_v2_encoding.mjs
 *
 * Step 1 of pedler_core_v2.js:
 * Balanced-ternary primitives, injective collision-free Godel encoding for U,
 * lazy prime factorization, compressed SparseTernaryTrie, and 64-bit audit hash.
 *
 * Canonical Authority:
 *   PhD1_PEDLER_NI2A2_Cognitive_Architecture.pdf (Definition 2.1, Section 2.1 Eq. 2.1)
 *
 * Date: 2026-12-22 (IST)
 * Constraints: Zero external dependencies. Pure ESM.
 */

export const UNIVERSE_SIZE_9TRIT = 19683;
export const MAX_CHECKSUM_9TRIT = 9841n;
export const MIN_CHECKSUM_9TRIT = -9841n;

const POW3_BYTE = new Uint8Array([1, 3, 9, 27, 81]);
const MAX_PACKED_5TRIT_BYTE = 243; // 3^5 = 243 < 256

export function quantizeTernary(val, threshold = 0.25) {
  if (typeof val !== 'number' || Number.isNaN(val)) {
    throw new TypeError(`quantizeTernary expected a non-NaN number, got: ${String(val)}`);
  }
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0) {
    throw new RangeError(`quantizeTernary expected finite threshold >= 0, got: ${String(threshold)}`);
  }
  if (val > threshold) return 1;
  if (val < -threshold) return -1;
  return 0;
}

export function ternaryChecksum(trits) {
  if (!trits || typeof trits.length !== 'number') {
    throw new TypeError('ternaryChecksum expected an array-like sequence of trits');
  }
  let sum = 0n;
  let weight = 1n;
  for (let i = 0; i < trits.length; i++) {
    const t = trits[i];
    if (t !== -1 && t !== 0 && t !== 1) {
      throw new RangeError(`Invalid balanced trit at index ${i}: ${String(t)} (expected -1, 0, or 1)`);
    }
    if (t === 1) {
      sum += weight;
    } else if (t === -1) {
      sum -= weight;
    }
    weight *= 3n;
  }
  return sum;
}

export function antichecksum(c) {
  if (typeof c !== 'bigint') {
    throw new TypeError(`antichecksum expected a BigInt, got: ${typeof c}`);
  }
  return c === 0n ? 0n : -c;
}

export function pack5TritsPerByte(trits) {
  if (!trits || typeof trits.length !== 'number') {
    throw new TypeError('pack5TritsPerByte expected an array-like sequence of trits');
  }
  const len = trits.length;
  const byteCount = Math.ceil(len / 5);
  const out = new Uint8Array(byteCount);

  for (let b = 0; b < byteCount; b++) {
    const base = b * 5;
    const limit = Math.min(5, len - base);
    let acc = 0;
    for (let k = 0; k < limit; k++) {
      const t = trits[base + k];
      if (t !== -1 && t !== 0 && t !== 1) {
        throw new RangeError(`Invalid balanced trit at index ${base + k}: ${String(t)}`);
      }
      acc += (t + 1) * POW3_BYTE[k];
    }
    out[b] = acc;
  }
  return out;
}

export function unpack5TritsPerByte(bytes, length) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('unpack5TritsPerByte expected a Uint8Array');
  }
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`unpack5TritsPerByte expected non-negative integer length, got: ${String(length)}`);
  }
  const requiredBytes = Math.ceil(length / 5);
  if (bytes.length < requiredBytes) {
    throw new RangeError(`Buffer too short: need ${requiredBytes} bytes for ${length} trits, got ${bytes.length}`);
  }

  const out = new Int8Array(length);
  for (let b = 0; b < requiredBytes; b++) {
    let val = bytes[b];
    if (val >= MAX_PACKED_5TRIT_BYTE) {
      throw new RangeError(`Corrupt 5-trit byte at index ${b}: ${val} (must be < ${MAX_PACKED_5TRIT_BYTE})`);
    }
    const base = b * 5;
    const limit = Math.min(5, length - base);
    for (let k = 0; k < limit; k++) {
      const digit = val % 3;
      val = (val - digit) / 3;
      out[base + k] = digit - 1;
    }
  }
  return out;
}

export const BalancedTernary = Object.freeze({
  UNIVERSE_SIZE_9TRIT,
  MAX_CHECKSUM_9TRIT,
  MIN_CHECKSUM_9TRIT,
  quantizeTernary,
  ternaryChecksum,
  antichecksum,
  pack5TritsPerByte,
  unpack5TritsPerByte,
});

function toExactBigInt(v, idx) {
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number' && Number.isSafeInteger(v)) return BigInt(v);
  throw new TypeError(`Expected safe integer or BigInt token at index ${idx}, got: ${String(v)}`);
}

export function zigzagEncode(n) {
  return n >= 0n ? (n << 1n) : ((-n << 1n) - 1n);
}

export function zigzagDecode(z) {
  if (z < 0n) {
    throw new RangeError(`zigzagDecode expected non-negative BigInt, got: ${z.toString()}`);
  }
  return (z & 1n) === 0n ? (z >> 1n) : -((z + 1n) >> 1n);
}

function pushULEB128(out, value) {
  let v = value;
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v !== 0n) {
      byte |= 0x80;
    }
    out.push(byte);
  } while (v !== 0n);
}

function readULEB128(bytes, state) {
  let result = 0n;
  let shift = 0n;
  while (true) {
    if (state.pos >= bytes.length) {
      throw new RangeError('Truncated ULEB128 sequence in Godel key');
    }
    const byte = bytes[state.pos++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return result;
    }
    shift += 7n;
  }
}

export function godelEncodeRadixBigInt(tokens) {
  if (!tokens || typeof tokens.length !== 'number') {
    throw new TypeError('godelEncodeRadixBigInt expected an array-like sequence of tokens');
  }
  const bytes = [];
  pushULEB128(bytes, BigInt(tokens.length));
  for (let i = 0; i < tokens.length; i++) {
    const n = toExactBigInt(tokens[i], i);
    pushULEB128(bytes, zigzagEncode(n));
  }

  let key = 1n;
  for (let i = bytes.length - 1; i >= 0; i--) {
    key = (key << 8n) | BigInt(bytes[i]);
  }
  return key;
}

export function godelDecodeRadixBigInt(key) {
  if (typeof key !== 'bigint' || key < 256n) {
    throw new RangeError(`Invalid Godel key: expected BigInt >= 256n, got: ${String(key)}`);
  }

  const bytes = [];
  let k = key;
  while (k > 1n) {
    bytes.push(Number(k & 0xffn));
    k >>= 8n;
  }

  const state = { pos: 0 };
  const lenBig = readULEB128(bytes, state);
  const len = Number(lenBig);
  if (!Number.isSafeInteger(len) || len < 0) {
    throw new RangeError(`Decoded sequence length out of range: ${lenBig.toString()}`);
  }

  const tokens = new Array(len);
  for (let i = 0; i < len; i++) {
    tokens[i] = zigzagDecode(readULEB128(bytes, state));
  }
  if (state.pos !== bytes.length) {
    throw new RangeError(`Trailing unconsumed bytes in Godel key: ${bytes.length - state.pos}`);
  }
  return tokens;
}

class LazyPrimeSieve {
  constructor() {
    this._primes = [2n, 3n];
  }

  getPrimeAt(index) {
    if (!Number.isInteger(index) || index < 0) {
      throw new RangeError(`Prime index must be a non-negative integer, got: ${String(index)}`);
    }
    while (this._primes.length <= index) {
      this._generateNext();
    }
    return this._primes[index];
  }

  _generateNext() {
    let candidate = this._primes[this._primes.length - 1] + 2n;
    while (true) {
      let isPrime = true;
      for (let i = 1; i < this._primes.length; i++) {
        const p = this._primes[i];
        if (p * p > candidate) break;
        if (candidate % p === 0n) {
          isPrime = false;
          break;
        }
      }
      if (isPrime) {
        this._primes.push(candidate);
        return;
      }
      candidate += 2n;
    }
  }
}

const _sharedPrimeSieve = new LazyPrimeSieve();

export function sparseGodelFactors(tokens) {
  if (!tokens || typeof tokens.length !== 'number') {
    throw new TypeError('sparseGodelFactors expected an array-like sequence of tokens');
  }
  const factors = [];
  for (let i = 0; i < tokens.length; i++) {
    const n = toExactBigInt(tokens[i], i);
    const exp = zigzagEncode(n);
    if (exp === 0n) continue;
    factors.push({
      primeIndex: i,
      prime: _sharedPrimeSieve.getPrimeAt(i),
      exponent: exp,
    });
  }
  return factors;
}

const BYTES_NODE_BASE = 64;
const BYTES_MAP_BASE = 48;
const BYTES_MAP_ENTRY = 24;

function estimateValueBytes(val) {
  if (val === null || val === undefined) return 0;
  const type = typeof val;
  if (type === 'boolean') return 4;
  if (type === 'number') return 8;
  if (type === 'bigint') {
    const abs = val < 0n ? -val : val;
    if (abs === 0n) return 16;
    const hexLen = abs.toString(16).length;
    return 16 + Math.ceil(hexLen / 2);
  }
  if (type === 'string') return 16 + val.length * 2;
  if (ArrayBuffer.isView(val)) return 16 + val.byteLength;
  if (val instanceof ArrayBuffer) return 16 + val.byteLength;
  if (Array.isArray(val)) {
    let total = 24;
    for (let i = 0; i < val.length; i++) total += 8 + estimateValueBytes(val[i]);
    return total;
  }
  if (type === 'object') {
    let total = 32;
    const keys = Object.keys(val);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      total += 16 + k.length * 2 + estimateValueBytes(val[k]);
    }
    return total;
  }
  return 8;
}

function createTrieNode() {
  return {
    hasValue: false,
    value: undefined,
    neg: null,
    pos: null,
    trailingValues: null,
  };
}

export class SparseTernaryTrie {
  constructor() {
    this._root = createTrieNode();
    this._size = 0;
    this._nodeCount = 1;
  }

  get size() {
    return this._size;
  }

  get nodeCount() {
    return this._nodeCount;
  }

  set(trits, value) {
    if (!trits || typeof trits.length !== 'number') {
      throw new TypeError('SparseTernaryTrie.set expected an array-like sequence of trits');
    }
    let node = this._root;
    let zeros = 0;

    for (let i = 0; i < trits.length; i++) {
      const t = trits[i];
      if (t === 0) {
        zeros++;
        continue;
      }
      if (t !== -1 && t !== 1) {
        throw new RangeError(`Invalid balanced trit at index ${i}: ${String(t)}`);
      }
      const field = t === -1 ? 'neg' : 'pos';
      let map = node[field];
      if (map === null) {
        map = new Map();
        node[field] = map;
      }
      let next = map.get(zeros);
      if (next === undefined) {
        next = createTrieNode();
        map.set(zeros, next);
        this._nodeCount++;
      }
      node = next;
      zeros = 0;
    }

    if (zeros === 0) {
      if (!node.hasValue) {
        node.hasValue = true;
        this._size++;
      }
      node.value = value;
    } else {
      if (node.trailingValues === null) {
        node.trailingValues = new Map();
      }
      if (!node.trailingValues.has(zeros)) {
        this._size++;
      }
      node.trailingValues.set(zeros, value);
    }
  }

  get(trits) {
    if (!trits || typeof trits.length !== 'number') {
      throw new TypeError('SparseTernaryTrie.get expected an array-like sequence of trits');
    }
    let node = this._root;
    let zeros = 0;

    for (let i = 0; i < trits.length; i++) {
      const t = trits[i];
      if (t === 0) {
        zeros++;
        continue;
      }
      if (t !== -1 && t !== 1) return undefined;
      const map = t === -1 ? node.neg : node.pos;
      if (map === null) return undefined;
      const next = map.get(zeros);
      if (next === undefined) return undefined;
      node = next;
      zeros = 0;
    }

    if (zeros === 0) return node.hasValue ? node.value : undefined;
    if (node.trailingValues === null) return undefined;
    return node.trailingValues.get(zeros);
  }

  has(trits) {
    if (!trits || typeof trits.length !== 'number') {
      throw new TypeError('SparseTernaryTrie.has expected an array-like sequence of trits');
    }
    let node = this._root;
    let zeros = 0;

    for (let i = 0; i < trits.length; i++) {
      const t = trits[i];
      if (t === 0) {
        zeros++;
        continue;
      }
      if (t !== -1 && t !== 1) return false;
      const map = t === -1 ? node.neg : node.pos;
      if (map === null) return false;
      const next = map.get(zeros);
      if (next === undefined) return false;
      node = next;
      zeros = 0;
    }

    if (zeros === 0) return node.hasValue;
    return node.trailingValues !== null && node.trailingValues.has(zeros);
  }

  memoryBreakdown() {
    let nodes = 0;
    let nodeBytes = 0;
    let mapBytes = 0;
    let mapEntries = 0;
    let valueBytes = 0;

    const stack = [this._root];
    while (stack.length > 0) {
      const node = stack.pop();
      nodes++;
      nodeBytes += BYTES_NODE_BASE;

      if (node.hasValue) valueBytes += estimateValueBytes(node.value);
      if (node.neg !== null) {
        mapBytes += BYTES_MAP_BASE + node.neg.size * BYTES_MAP_ENTRY;
        mapEntries += node.neg.size;
        for (const child of node.neg.values()) stack.push(child);
      }
      if (node.pos !== null) {
        mapBytes += BYTES_MAP_BASE + node.pos.size * BYTES_MAP_ENTRY;
        mapEntries += node.pos.size;
        for (const child of node.pos.values()) stack.push(child);
      }
      if (node.trailingValues !== null) {
        mapBytes += BYTES_MAP_BASE + node.trailingValues.size * BYTES_MAP_ENTRY;
        mapEntries += node.trailingValues.size;
        for (const v of node.trailingValues.values()) valueBytes += estimateValueBytes(v);
      }
    }

    return {
      totalBytes: nodeBytes + mapBytes + valueBytes,
      nodeBytes,
      mapBytes,
      valueBytes,
      nodes,
      mapEntries,
      size: this._size,
    };
  }

  estimateBytes() {
    return this.memoryBreakdown().totalBytes;
  }
}

const UTF8_ENCODER = new TextEncoder();
const FNV_OFFSET_64 = 0xcbf29ce484222325n;
const FNV_PRIME_64 = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

export function auditHash64(str) {
  if (typeof str !== 'string') {
    throw new TypeError(`auditHash64 expected a string, got: ${typeof str}`);
  }
  const bytes = UTF8_ENCODER.encode(str);
  let h = FNV_OFFSET_64;
  for (let i = 0; i < bytes.length; i++) {
    h ^= BigInt(bytes[i]);
    h = (h * FNV_PRIME_64) & MASK_64;
  }
  h ^= h >> 30n;
  h = (h * 0xbf58476d1ce4e5b9n) & MASK_64;
  h ^= h >> 27n;
  h = (h * 0x94d049bb133111ebn) & MASK_64;
  h ^= h >> 31n;
  return h.toString(16).padStart(16, '0');
}
