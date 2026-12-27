/**
 * b4n_mdl_gate.mjs
 * Pure-ESM, integer-only Belnap B4=N abstention functional over S (PEDLER Bottleneck 2).
 *
 * Hard invariants:
 * - Zero float weights or floating-point arithmetic in the decision path.
 * - Zero OOD word blacklists.
 * - Zero TF-IDF term weighting.
 * - Unified Train + Infer using integer counts stored in L0:concept nodes.
 * - Polarity -1 lateral inhibition (distinguishing B4=B conflict from B4=N abstention).
 * - Structural check for refusalOodConceptOverlap === 0.
 */

export const B4 = Object.freeze({
  T: 'T', // Positive domain evidence clears MDL gate
  F: 'F', // Pure negative/refuted polarity (no surviving positive evidence)
  B: 'B', // Both positive and inhibitory (-1) evidence active -> conflict
  N: 'N', // Neither: insufficient specificity / abstention (OOD / under-specified)
});

export const Q8_SHIFT = 8;
export const Q8_ONE = 1 << Q8_SHIFT; // 256

export const DEFAULT_CONFIG = Object.freeze({
  // Minimum single-concept anchor specificity in whole bits: ceil(log2(N_total / (1 + df(c))))
  // At N_total = 128, df <= 7 -> infoBits >= 4; df <= 3 -> infoBits >= 5.
  anchorMinBits: 4,
  // Minimum single-concept anchor specificity in Q8 (floor(256 * log2(N_total / (1 + df(c)))))
  // 4 * 256 = 1024 corresponds to N_total / (1 + df) >= 16 (i.e. df/N <= ~6.25%).
  anchorMinQ8: 4 * Q8_ONE,
  // Integer ratio threshold for I_net / I_total in Q8:
  // I_net * Q8_ONE >= ratioMinQ8 * I_total
  // 64 / 256 = 0.25 (25% of total prompt MDL information matched by domain anchors).
  ratioMinQ8: 64,
  // Unseen concept cost mode:
  // 'half_max' assigns floor(B_max_Q8 / 2) to novel concepts (df === 0) so a single
  // high-specificity anchor (specQ8 ~ B_max_Q8) can carry 1-2 novel words (e.g.
  // "write flood fill dfs in c"), while a generic word (specQ8 <= 2*Q8) cannot.
  // 'unit_bit' assigns exactly 1*Q8 (256) per unseen concept.
  unseenCostMode: 'half_max',
  // Lateral inhibition multiplier in Q8 (256 = 1.0x subtraction of negative info)
  inhibitGainQ8: Q8_ONE,
  // Conflict (B4=B) floor: both I_pos and I_neg must reach this specificity (Q8)
  conflictMinQ8: 3 * Q8_ONE,
  // Optional minimum number of surviving positive concepts (0 = allow single anchor)
  minPositiveConcepts: 1,
});

/**
 * Pure integer bit-length for positive BigInt or Number (returns 0 for x <= 0).
 * bitLength(x) === floor(log2(x)) + 1 for x >= 1.
 */
export function bitLengthBig(x) {
  let v = BigInt(x);
  if (v <= 0n) return 0;
  let bits = 0;
  while (v > 0n) {
    v >>= 1n;
    bits += 1;
  }
  return bits;
}

/**
 * Exact integer ceil(log2(num / den)) for integers num >= 0, den >= 1.
 * Returns 0 if num <= den.
 */
export function ceilLog2Ratio(num, den) {
  const a = BigInt(num);
  const b = BigInt(den);
  if (b <= 0n) throw new RangeError('Denominator must be >= 1');
  if (a <= b) return 0;
  const q = (a + b - 1n) / b; // exact ceil(a / b)
  if (q <= 1n) return 0;
  return bitLengthBig(q - 1n);
}

/**
 * Exact integer floor(256 * log2(num / den)) in Q8 fixed-point via repeated squaring.
 * Zero floating-point operations.
 * Returns 0 if num <= den.
 */
export function log2RatioQ8(num, den) {
  const a = BigInt(num);
  const b = BigInt(den);
  if (b <= 0n) throw new RangeError('Denominator must be >= 1');
  if (a <= b) return 0;

  // Integer part k such that 2^k <= a/b < 2^(k+1)
  const blA = bitLengthBig(a);
  const blB = bitLengthBig(b);
  let k = blA - blB;
  if (k > 0) {
    if (a < (b << BigInt(k))) k -= 1;
  } else {
    k = 0;
  }

  // Normalize mantissa m = a / (b * 2^k) in Q16: 1.0 <= m < 2.0
  const FRAC_SHIFT = 16n;
  const FRAC_ONE = 1n << FRAC_SHIFT;
  const FRAC_TWO = 2n << FRAC_SHIFT;
  const denomScaled = b << BigInt(k);
  let m = (a << FRAC_SHIFT) / denomScaled;

  let fracQ8 = 0;
  for (let i = 0; i < Q8_SHIFT; i += 1) {
    fracQ8 <<= 1;
    m = (m * m) >> FRAC_SHIFT;
    if (m >= FRAC_TWO) {
      fracQ8 |= 1;
      m >>= 1n;
    }
  }
  return (k << Q8_SHIFT) + fracQ8;
}

/**
 * Compute discrete MDL self-information (whole bits) for a concept node.
 * infoBits(c) = ceil(log2(N_total / (1 + occ(c))))
 * where occ(c) = max(df(c), fanOut(c)) if fanOut is tracked.
 */
export function infoBits(nTotal, df, fanOut = 0) {
  if (nTotal <= 0) return 0;
  const occ = df >= fanOut ? df : fanOut;
  if (occ <= 0) return 0; // Unseen concepts are handled via unseenCostQ8, not matched info
  return ceilLog2Ratio(nTotal, 1 + occ);
}

/**
 * Compute Q8 fixed-point concept specificity for a matched concept.
 * specQ8(c) = floor(256 * log2(N_total / (1 + occ(c))))
 */
export function specQ8(nTotal, df, fanOut = 0) {
  if (nTotal <= 0) return 0;
  const occ = df >= fanOut ? df : fanOut;
  if (occ <= 0) return 0;
  return log2RatioQ8(nTotal, 1 + occ);
}

/**
 * Compute the Q8 MDL prior cost charged for an unseen concept (df === 0).
 */
export function unseenCostQ8(nTotal, mode = DEFAULT_CONFIG.unseenCostMode) {
  if (nTotal <= 1) return Q8_ONE;
  if (mode === 'unit_bit') return Q8_ONE;
  const bMaxQ8 = log2RatioQ8(nTotal, 1);
  // floor(bMaxQ8 / 2), floored at 1 bit so unseen concepts are never free.
  const half = bMaxQ8 >> 1;
  return half >= Q8_ONE ? half : Q8_ONE;
}

/**
 * Verify the structural invariant refusalOodConceptOverlap === 0.
 * Returns { overlapCount, overlappingConcepts }.
 */
export function checkRefusalOverlap(store) {
  const overlappingConcepts = [];
  for (const [concept, node] of store.concepts.entries()) {
    if (node.df > 0 && node.refusalDf > 0) {
      overlappingConcepts.push(concept);
    }
  }
  return {
    overlapCount: overlappingConcepts.length,
    overlappingConcepts,
  };
}

/**
 * Create a unified Train + Infer L0:concept store.
 * Stores ONLY integer counts (nTotal, df, fanOut, negDf, refusalDf).
 */
export function createConceptStore() {
  return {
    nTotal: 0,
    /** @type {Map<string, { df: number, fanOut: number, negDf: number, refusalDf: number }>} */
    concepts: new Map(),
  };
}

function getOrCreateNode(store, concept) {
  let node = store.concepts.get(concept);
  if (!node) {
    node = { df: 0, fanOut: 0, negDf: 0, refusalDf: 0 };
    store.concepts.set(concept, node);
  }
  return node;
}

/**
 * Train one domain operator (+1 polarity) or inhibitory/refusal operator (-1 polarity).
 * Unified integer update rule — zero float weights.
 *
 * @param {object} store
 * @param {Iterable<string>} concepts - deduplicated concept ids for this operator
 * @param {object} [opts]
 * @param {1|-1} [opts.polarity=1]
 * @param {boolean} [opts.isRefusal=false] - if true, only increments refusalDf (keeps refusalOodConceptOverlap === 0 when disjoint)
 * @param {number} [opts.fanOutDelta=1]
 */
export function trainOperator(store, concepts, opts = {}) {
  const polarity = opts.polarity === -1 ? -1 : 1;
  const isRefusal = Boolean(opts.isRefusal);
  const fanOutDelta = Number.isInteger(opts.fanOutDelta) && opts.fanOutDelta > 0 ? opts.fanOutDelta : 1;
  const unique = new Set(concepts);
  if (unique.size === 0) return;

  if (isRefusal) {
    for (const c of unique) {
      const node = getOrCreateNode(store, c);
      node.refusalDf += 1;
    }
    return;
  }

  store.nTotal += 1;
  for (const c of unique) {
    const node = getOrCreateNode(store, c);
    if (polarity === 1) {
      node.df += 1;
      node.fanOut += fanOutDelta;
    } else {
      node.negDf += 1;
    }
  }
}

/**
 * Evaluate the Belnap B4=N abstention functional on a prompt's concept list.
 * All arithmetic is integer-only (zero floats).
 *
 * @param {object} store
 * @param {Array<string | { concept: string, polarity?: 1|-1 }>} promptConcepts
 * @param {Partial<typeof DEFAULT_CONFIG>} [overrides]
 */
export function evaluateB4N(store, promptConcepts, overrides = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...overrides };

  // Cold start / empty prompt -> B4=N immediately
  if (!promptConcepts || promptConcepts.length === 0 || store.nTotal <= 0) {
    return {
      verdict: B4.N,
      reason: store.nTotal <= 0 ? 'cold_start_empty_store' : 'empty_concept_set',
      iPosQ8: 0,
      iNegQ8: 0,
      iNetQ8: 0,
      iUnseenQ8: 0,
      iTotalQ8: 0,
      maxPosBits: 0,
      maxPosQ8: 0,
      positiveMatched: [],
      negativeMatched: [],
      unseen: [],
      ratioPass: false,
      anchorPass: false,
    };
  }

  // Deduplicate while preserving strongest explicit polarity (-1 wins on same concept if explicit)
  /** @type {Map<string, 1|-1>} */
  const seen = new Map();
  for (const entry of promptConcepts) {
    if (typeof entry === 'string') {
      if (!seen.has(entry)) seen.set(entry, 1);
    } else if (entry && typeof entry.concept === 'string') {
      const pol = entry.polarity === -1 ? -1 : 1;
      const prev = seen.get(entry.concept);
      if (prev === undefined || pol === -1) {
        seen.set(entry.concept, pol);
      }
    }
  }

  const uCostQ8 = unseenCostQ8(store.nTotal, cfg.unseenCostMode);
  let iPosQ8 = 0;
  let iNegQ8 = 0;
  let iUnseenQ8 = 0;
  let maxPosBits = 0;
  let maxPosQ8 = 0;

  const positiveMatched = [];
  const negativeMatched = [];
  const unseen = [];

  for (const [concept, promptPol] of seen.entries()) {
    const node = store.concepts.get(concept);
    if (!node || (node.df === 0 && node.negDf === 0)) {
      iUnseenQ8 += uCostQ8;
      unseen.push(concept);
      continue;
    }

    if (promptPol === -1) {
      // Explicit polarity -1 lateral inhibition using domain specificity
      const sQ8 = node.df > 0 ? specQ8(store.nTotal, node.df, node.fanOut) : specQ8(store.nTotal, node.negDf, 0);
      iNegQ8 += sQ8;
      negativeMatched.push({ concept, specQ8: sQ8, infoBits: ceilLog2Ratio(store.nTotal, 1 + Math.max(node.df, node.negDf)) });
      continue;
    }

    if (node.df > 0) {
      const b = infoBits(store.nTotal, node.df, node.fanOut);
      const sQ8 = specQ8(store.nTotal, node.df, node.fanOut);
      iPosQ8 += sQ8;
      if (b > maxPosBits) maxPosBits = b;
      if (sQ8 > maxPosQ8) maxPosQ8 = sQ8;
      positiveMatched.push({ concept, specQ8: sQ8, infoBits: b, df: node.df });
    }

    // Stored polarity -1 inhibitory evidence on the same L0:concept node
    if (node.negDf > 0) {
      const negSQ8 = specQ8(store.nTotal, node.negDf, 0);
      iNegQ8 += negSQ8;
      negativeMatched.push({ concept, specQ8: negSQ8, infoBits: ceilLog2Ratio(store.nTotal, 1 + node.negDf), negDf: node.negDf });
    }
  }

  // Integer lateral inhibition: iNetQ8 = iPosQ8 - floor((inhibitGainQ8 * iNegQ8) / Q8_ONE)
  const inhibitedQ8 = (cfg.inhibitGainQ8 * iNegQ8) >> Q8_SHIFT;
  const iNetQ8 = iPosQ8 > inhibitedQ8 ? iPosQ8 - inhibitedQ8 : 0;
  const iTotalQ8 = iPosQ8 + iNegQ8 + iUnseenQ8;

  // Conflict check: active positive AND active negative evidence both meet conflictMinQ8
  if (iPosQ8 >= cfg.conflictMinQ8 && iNegQ8 >= cfg.conflictMinQ8) {
    return {
      verdict: B4.B,
      reason: 'polarity_conflict_pos_and_neg',
      iPosQ8,
      iNegQ8,
      iNetQ8,
      iUnseenQ8,
      iTotalQ8,
      maxPosBits,
      maxPosQ8,
      positiveMatched,
      negativeMatched,
      unseen,
      ratioPass: false,
      anchorPass: false,
    };
  }

  // Pure negative evidence (no positive domain evidence at all)
  if (iPosQ8 === 0 && iNegQ8 >= cfg.conflictMinQ8) {
    return {
      verdict: B4.F,
      reason: 'pure_negative_evidence',
      iPosQ8,
      iNegQ8,
      iNetQ8,
      iUnseenQ8,
      iTotalQ8,
      maxPosBits,
      maxPosQ8,
      positiveMatched,
      negativeMatched,
      unseen,
      ratioPass: false,
      anchorPass: false,
    };
  }

  // Integer-only MDL gate (cross-multiplication, zero division/float):
  //   (1) iNetQ8 * Q8_ONE >= ratioMinQ8 * iTotalQ8
  //   (2) maxPosBits >= anchorMinBits && maxPosQ8 >= anchorMinQ8
  //   (3) positiveMatched.length >= minPositiveConcepts
  const ratioPass = iTotalQ8 > 0 && iNetQ8 * Q8_ONE >= cfg.ratioMinQ8 * iTotalQ8;
  const anchorPass = maxPosBits >= cfg.anchorMinBits && maxPosQ8 >= cfg.anchorMinQ8;
  const countPass = positiveMatched.length >= cfg.minPositiveConcepts;

  if (ratioPass && anchorPass && countPass) {
    return {
      verdict: B4.T,
      reason: 'mdl_anchor_and_ratio_pass',
      iPosQ8,
      iNegQ8,
      iNetQ8,
      iUnseenQ8,
      iTotalQ8,
      maxPosBits,
      maxPosQ8,
      positiveMatched,
      negativeMatched,
      unseen,
      ratioPass,
      anchorPass,
    };
  }

  let reason = 'mdl_gate_abstain';
  if (!countPass) reason = 'no_positive_domain_concept';
  else if (!anchorPass) reason = 'below_anchor_specificity_floor';
  else if (!ratioPass) reason = 'below_mdl_info_ratio';

  return {
    verdict: B4.N,
    reason,
    iPosQ8,
    iNegQ8,
    iNetQ8,
    iUnseenQ8,
    iTotalQ8,
    maxPosBits,
    maxPosQ8,
    positiveMatched,
    negativeMatched,
    unseen,
    ratioPass,
    anchorPass,
  };
}
