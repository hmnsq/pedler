// test_pedler_v2_all.mjs
// Integration & unit test suite verifying Steps 1-5 of PEDLER v2.
import assert from 'node:assert/strict';
import {
  UNIVERSE_SIZE_9TRIT,
  ternaryChecksum,
  antichecksum,
  pack5TritsPerByte,
  unpack5TritsPerByte,
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
  SparseTernaryTrie,
  auditHash64,
  StochasticNeuronStateFunction,
  InclinedEdgeStore,
  SRPrecipitationBuffer,
  MonotonicStateRegistry,
  normalizeCodeSkeleton,
  PedlerV2,
  encodePlyMove,
  decodePlyMove,
  genesisMerge,
  computeKBEntropy,
  measureObjectBytes,
} from './pedler_core_v2.mjs';
import {
  BochvarValue,
  BelnapB4,
  bochvarAnd,
  bochvarOr,
  belnapJoin,
  evaluateConflictStatus,
} from './pedler_safety_adapter.mjs';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Step 1: balanced-ternary bounds and 5-trit packing', () => {
  assert.equal(UNIVERSE_SIZE_9TRIT, 19683);
  assert.equal(ternaryChecksum([1, 1, 1, 1, 1, 1, 1, 1, 1]), 9841n);
  assert.equal(antichecksum(9841n), -9841n);
  const trits = [1, 0, -1, 1, 1, -1, 0, 1, -1];
  const packed = pack5TritsPerByte(trits);
  const unpacked = Array.from(unpack5TritsPerByte(packed, trits.length));
  assert.deepEqual(unpacked, trits);
  const k1 = godelEncodeRadixBigInt([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  const k2 = godelEncodeRadixBigInt([999, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.notEqual(k1, k2);
  assert.notEqual(godelEncodeRadixBigInt([0]), godelEncodeRadixBigInt([17]));
  assert.deepEqual(godelDecodeRadixBigInt(k1), [1n,2n,3n,4n,5n,6n,7n,8n,9n,10n,11n,12n,13n,14n,15n,16n]);
  const trie = new SparseTernaryTrie();
  trie.set([0, 0, 1, 0, -1], 'hit');
  assert.equal(trie.get([0, 0, 1, 0, -1]), 'hit');
  assert.ok(trie.estimateBytes() > 0);
  assert.equal(auditHash64('abc').length, 16);
});

test('Step 2: stochastic neuron activation, inhibition, and typed clone', () => {
  const n1 = new StochasticNeuronStateFunction({
    id: 'n1', area: 'ASSOCIATION', dim: 4, weights: [1, 0, -1, 1], seed: 7,
  });
  const n2 = new StochasticNeuronStateFunction({
    id: 'n2', area: 'VISUAL', dim: 4, weights: [1, 0, -1, 1], seed: 7,
  });
  const act = n1.activate([1, 0, -1, 1]);
  assert.equal(act.valid, true);
  assert.ok(act.matchScore <= 1 && act.matchScore >= -1);
  assert.equal(n2.computeLateralInhibition([{ id: 'n1', area: 'ASSOCIATION', activation: 3 }]), 0);
  const c = n1.clone();
  assert.ok(c.weights instanceof Int8Array);
  assert.ok(c.inclinations instanceof Float32Array);
});

test('Step 3: competing inclined multi-edges, SR precipitation, monotonic S', () => {
  const store = new InclinedEdgeStore({ kappa: 1.0 });
  const e1 = store.addEdge({ fromId: 'I', toId: 'A', inputKey: 'k', features: { x: 1 }, wPos: 2 });
  const e2 = store.addEdge({ fromId: 'I', toId: 'B', inputKey: 'k', features: { x: 1 }, wNeg: 1 });
  assert.equal(store.getCompetingEdges('I', 'k').length, 2);
  assert.equal(e1.polarity, 1);
  assert.equal(e2.polarity, -1);
  store.reinforce(e1.id, { reward: -1, delta: 3.0 });
  assert.equal(e1.conflictFlag, true);
  assert.equal(e1.polarity, -1);
  assert.equal(evaluateConflictStatus(e1), BelnapB4.BOTH);

  const sr = new SRPrecipitationBuffer(store);
  sr.push(e2.id);
  sr.precipitate({ reward: 1, strength: 2.0 });
  assert.equal(e2.srChainCount, 1);
  sr.push(e2.id);
  sr.breakChain();
  assert.equal(sr.precipitate({ reward: 1, strength: 5.0 }).length, 0);

  const reg = new MonotonicStateRegistry();
  const cold = new Map();
  reg.add({ id: 's1', hits: 0, clone() { return { ...this }; } });
  reg.add({ id: 's2', hits: 10, clone() { return { ...this }; } });
  assert.equal(reg.size, 2);
  const spilled = reg.spillCold((s) => s.hits < 5, cold);
  assert.equal(spilled, 1);
  assert.equal(reg.size, 2); // monotonic Theorem 2.1 preserved
  assert.equal(reg.get('s1').id, 's1'); // reloaded transparently
});

test('Step 4: alpha-renamed code skeleton, cursor advance, full-vector logits', () => {
  const s1 = normalizeCodeSkeleton('function add(a, b) { return a + b; }');
  const s2 = normalizeCodeSkeleton('function sum(x, y) { return x + y; }');
  assert.equal(s1.skeleton, s2.skeleton);
  assert.deepEqual(s1.features, s2.features);

  const p = new PedlerV2({ dim: 8, temperature: 0.0001 });
  const r1 = p.govern('function add(a, b) { return a + b; }');
  assert.equal(r1.action, 'SPAWN');
  assert.notEqual(p.currentId, 'I');
  p.resetCursor();
  const r2 = p.govern('function sum(x, y) { return x + y; }');
  assert.equal(r2.action, 'RECALL');
  p.resetCursor();
  p.F.addEdge({ fromId: 'I', toId: 'tok_2', inputKey: 'txt:hi', features: { 'tok:hi': 1 }, wPos: 4 });
  const mod = p.applyToLogits([0, 0, 0, 0], 'hi');
  assert.ok(mod[2] > 0);
});

test('Step 5: Proposition 2.1 Genesis merge, entropy, safety adapter, honest bytes', () => {
  const b = encodePlyMove(2, 4);
  assert.deepEqual(decodePlyMove(b), { ply: 2, move: 4 });
  const kbA = new Map([['s1', encodePlyMove(3, 1)], ['s2', encodePlyMove(1, 5)]]);
  const kbB = new Map([['s1', encodePlyMove(1, 2)], ['s3', encodePlyMove(2, 7)]]);
  const res = genesisMerge(kbA, kbB);
  assert.equal(res.stats.sizeMonotonic, true);
  assert.equal(res.stats.plyNonIncreasing, true);
  assert.equal(res.merged.size, 3);
  assert.equal(decodePlyMove(res.merged.get('s1')).ply, 1);
  const ent = computeKBEntropy(res.merged);
  assert.ok(ent.H_state > 0);
  assert.equal(bochvarAnd(BochvarValue.TRUE, BochvarValue.SAFE_HALT), BochvarValue.SAFE_HALT);
  assert.equal(bochvarOr(BochvarValue.FALSE, BochvarValue.TRUE), BochvarValue.TRUE);
  assert.equal(belnapJoin(BelnapB4.TRUE, BelnapB4.FALSE), BelnapB4.BOTH);
  assert.ok(measureObjectBytes({ a: new Int8Array(10), b: 'hello' }) > 20);
});

test('Step 6: Dual Gate (LOW_RAW_SIM floor, p=-1 LOW_RESONANCE repulsion, B4=B CONFLICT_SPLIT)', () => {
  // 1. Positive inclination overflow blocked by maxRawSim < spawnThreshold
  const pFloor = new PedlerV2({ dim: 8, seed: 101, temperature: 0.0001, spawnThreshold: 0.98 });
  const r1 = pFloor.govern('function add(a, b) { return a + b; }');
  assert.equal(r1.action, 'SPAWN');
  pFloor.adapt('function add(a, b) { return a + b; }', { reward: 1, strength: 10.0 });
  pFloor.resetCursor();
  const r2 = pFloor.govern('function max2(a, b) { if (a > b) return a; return b; }');
  assert.equal(r2.action, 'SPAWN');
  assert.equal(r2.reason, 'LOW_RAW_SIM');
  assert.notEqual(r2.state.id, r1.state.id);

  // 2. Inhibitory repulsion (p = -1) still triggers LOW_RESONANCE even when raw sim = 1.0
  const pRepel = new PedlerV2({ dim: 8, seed: 102, temperature: 0.0001, spawnThreshold: 0.5 });
  const rA = pRepel.govern('alpha beta gamma');
  assert.equal(rA.action, 'SPAWN');
  pRepel.adapt('alpha beta gamma', { reward: -1, strength: 10.0 }); // effectiveInclination ~ -0.909 -> M ~ 0.091 < 0.5
  pRepel.resetCursor();
  const rB = pRepel.govern('alpha beta gamma');
  assert.equal(rB.action, 'SPAWN');
  assert.equal(rB.reason, 'LOW_RESONANCE');
  assert.notEqual(rB.state.id, rA.state.id);

  // 3. Conflict-triggered spawning (B_4 = B) with abstainOnConflict: true
  const pConf = new PedlerV2({ dim: 8, seed: 103, temperature: 0.0001, spawnThreshold: 0.2, abstainOnConflict: true });
  const rC1 = pConf.govern('delta epsilon');
  assert.equal(rC1.action, 'SPAWN');
  pConf.F.reinforce(rC1.edge.id, { reward: 1, delta: 3.0 });
  pConf.F.reinforce(rC1.edge.id, { reward: -1, delta: 1.0 }); // conflictFlag = true, wPos > wNeg so M > 0.2
  assert.equal(rC1.edge.conflictFlag, true);
  pConf.resetCursor();
  const rC2 = pConf.govern('delta epsilon');
  assert.equal(rC2.action, 'SPAWN');
  assert.equal(rC2.reason, 'CONFLICT_SPLIT');
  assert.notEqual(rC2.state.id, rC1.state.id);
});

console.log(`ALL ${passed} INTEGRATION SUITES PASSED.`);
