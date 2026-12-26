// pedler_core_v2.mjs
// Unified barrel export for canonical PhD1 PEDLER v2: P = (I, G, U, S, F, *)
// Optional safety middleware (BochvarValue / BelnapB4) lives separately in pedler_safety_adapter.mjs.

export {
  UNIVERSE_SIZE_9TRIT,
  MAX_CHECKSUM_9TRIT,
  MIN_CHECKSUM_9TRIT,
  quantizeTernary,
  ternaryChecksum,
  antichecksum,
  pack5TritsPerByte,
  unpack5TritsPerByte,
  BalancedTernary,
  zigzagEncode,
  zigzagDecode,
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
  sparseGodelFactors,
  SparseTernaryTrie,
  auditHash64,
} from './pedler_v2_encoding.mjs';

export {
  VALID_AREAS,
  mulberry32,
  StochasticNeuronStateFunction,
} from './pedler_v2_neuron.mjs';

export {
  InclinedEdgeStore,
  SRPrecipitationBuffer,
  MonotonicStateRegistry,
} from './pedler_v2_edges.mjs';

export {
  normalizeCodeSkeleton,
  SensoryGovernor,
  AssociationGovernor,
  PedlerV2,
} from './pedler_v2_govern.mjs';

export {
  encodePlyMove,
  decodePlyMove,
  genesisMerge,
  computeKBEntropy,
  measureObjectBytes,
} from './pedler_v2_genesis.mjs';
