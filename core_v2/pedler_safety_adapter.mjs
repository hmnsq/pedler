// pedler_safety_adapter.mjs
// Optional decoupled safety / epistemic conflict middleware kept strictly OUTSIDE
// the canonical PhD1 6-tuple core P = (I, G, U, S, F, *).
// Zero external dependencies.

export const BochvarValue = Object.freeze({
  TRUE: 'T',
  FALSE: 'F',
  UNKNOWN: 'U',
  SAFE_HALT: 'BOT',
});

export function bochvarAnd(a, b) {
  if (a === BochvarValue.SAFE_HALT || b === BochvarValue.SAFE_HALT) return BochvarValue.SAFE_HALT;
  if (a === BochvarValue.UNKNOWN || b === BochvarValue.UNKNOWN) return BochvarValue.UNKNOWN;
  if (a === BochvarValue.FALSE || b === BochvarValue.FALSE) return BochvarValue.FALSE;
  return BochvarValue.TRUE;
}

export function bochvarOr(a, b) {
  if (a === BochvarValue.SAFE_HALT || b === BochvarValue.SAFE_HALT) return BochvarValue.SAFE_HALT;
  if (a === BochvarValue.UNKNOWN || b === BochvarValue.UNKNOWN) return BochvarValue.UNKNOWN;
  if (a === BochvarValue.TRUE || b === BochvarValue.TRUE) return BochvarValue.TRUE;
  return BochvarValue.FALSE;
}

export const BelnapB4 = Object.freeze({
  NEITHER: 0, // N
  TRUE: 1, // T
  FALSE: 2, // F
  BOTH: 3, // B (contradiction / conflict)
});

export function belnapJoin(a, b) {
  return (a | b) & 0x3;
}

export function evaluateConflictStatus(edge) {
  if (!edge) return BelnapB4.NEITHER;
  const pos = edge.wPos > 0 ? BelnapB4.TRUE : BelnapB4.NEITHER;
  const neg = edge.wNeg > 0 ? BelnapB4.FALSE : BelnapB4.NEITHER;
  return belnapJoin(pos, neg);
}
