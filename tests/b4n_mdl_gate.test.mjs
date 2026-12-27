import assert from 'node:assert/strict';
import test from 'node:test';
import {
  B4,
  Q8_ONE,
  bitLengthBig,
  ceilLog2Ratio,
  log2RatioQ8,
  infoBits,
  specQ8,
  unseenCostQ8,
  checkRefusalOverlap,
  createConceptStore,
  trainOperator,
  evaluateB4N,
} from '../src/pedler_v7_non_ch/b4n_mdl_gate.mjs';

/**
 * Build a deterministic synthetic PEDLER calibration corpus with N_total = 128 operators.
 * High-specificity anchors (dfs, kmp, horner, fenwick, memoize, etc.) have low df (1-4).
 * Generic structural words (write, in, c, list, prove, for, with, return, etc.) have high df (32-96).
 * Refusal operators are strictly disjoint from domain concepts (refusalOodConceptOverlap === 0).
 */
function buildSyntheticStore() {
  const store = createConceptStore();

  const anchors = [
    ['dfs', 'graph', 'traversal'],
    ['dfs', 'cycle', 'stack'],
    ['kmp', 'prefix', 'pattern'],
    ['kmp', 'string', 'lps'],
    ['horner', 'polynomial', 'eval'],
    ['fenwick', 'bit', 'prefixsum'],
    ['fenwick', 'range', 'update'],
    ['memoize', 'dp', 'cache'],
    ['memoize', 'recursion', 'state'],
    ['dijkstra', 'heap', 'shortest'],
    ['trie', 'prefix', 'insert'],
    ['bfs', 'queue', 'shortest'],
    ['unionfind', 'dsu', 'rank'],
    ['segtree', 'lazy', 'range'],
    ['toposort', 'dag', 'indegree'],
    ['bellman', 'edge', 'relax'],
    ['kruskal', 'mst', 'sort'],
    ['prim', 'mst', 'heap'],
    ['floyd', 'matrix', 'allpairs'],
    ['tarjan', 'scc', 'lowlink'],
    ['kosaraju', 'scc', 'transpose'],
    ['rabinkarp', 'rolling', 'hash'],
    ['zfunc', 'string', 'match'],
    ['manacher', 'palindrome', 'radius'],
    ['convexhull', 'graham', 'geometry'],
    ['kdtree', 'spatial', 'nearest'],
    ['avl', 'rotation', 'height'],
    ['rbtree', 'color', 'balance'],
    ['btree', 'split', 'disk'],
    ['bloom', 'hash', 'bitset'],
    ['lru', 'hashmap', 'dll'],
    ['skiplist', 'tower', 'level'],
    ['editdist', 'dp', 'table'],
    ['lis', 'patience', 'bisect'],
    ['knapsack', 'dp', 'weight'],
    ['lcs', 'dp', 'subseq'],
    ['matpow', 'expo', 'mod'],
    ['sieve', 'prime', 'modulo'],
    ['euclid', 'gcd', 'ext'],
    ['crt', 'modular', 'inverse'],
  ];

  // Train 128 total domain operators:
  // First 40 cover core anchors with realistic generic token co-occurrence.
  // Next 88 pad generic operator frequencies while introducing other domain concepts.
  const genericPool = [
    ['write', 'in', 'c', 'code', 'function', 'return'],
    ['write', 'in', 'c', 'list', 'array', 'loop'],
    ['write', 'in', 'python', 'list', 'function', 'print'],
    ['prove', 'in', 'math', 'lemma', 'bound', 'step'],
  ];

  for (let i = 0; i < 40; i += 1) {
    const g = genericPool[i % genericPool.length].slice(0, 4);
    trainOperator(store, [...anchors[i], ...g], { polarity: 1 });
  }

  for (let i = 40; i < 128; i += 1) {
    const idx = i - 40;
    const g = genericPool[i % genericPool.length];
    const extras = [];
    if (idx < 70) extras.push('write');
    if (idx < 60) extras.push('in');
    if (idx < 52) extras.push('c');
    if (idx < 48) extras.push('list');
    if (idx < 36) extras.push('prove');
    if (idx < 28) extras.push('array');
    if (idx < 24) extras.push('function');
    trainOperator(store, [...g.slice(0, 2), ...extras, `op_${idx}`], { polarity: 1 });
  }

  // Register disjoint refusal/OOD operators (must NOT overlap with domain concepts)
  trainOperator(store, ['refusal_exploit_shell', 'refusal_cred_dump'], { isRefusal: true });

  return store;
}

test('pure integer bitLengthBig, ceilLog2Ratio, and log2RatioQ8 accuracy', () => {
  assert.equal(bitLengthBig(0), 0);
  assert.equal(bitLengthBig(1), 1);
  assert.equal(bitLengthBig(2), 2);
  assert.equal(bitLengthBig(128), 8);

  assert.equal(ceilLog2Ratio(128, 128), 0);
  assert.equal(ceilLog2Ratio(128, 64), 1);
  assert.equal(ceilLog2Ratio(128, 3), 6); // ceil(128/3)=43, ceil(log2(43))=6
  assert.equal(ceilLog2Ratio(128, 2), 6);
  assert.equal(ceilLog2Ratio(128, 1), 7);

  // Check Q8 monotonicity and approximate match to Math.floor(256 * Math.log2(a/b))
  for (const [a, b] of [[128, 1], [128, 2], [128, 3], [128, 5], [128, 17], [128, 64], [128, 97], [128, 128]]) {
    const got = log2RatioQ8(a, b);
    const expected = a <= b ? 0 : Math.floor(256 * Math.log2(a / b));
    assert.ok(Math.abs(got - expected) <= 1, `log2RatioQ8(${a},${b})=${got} vs expected=${expected}`);
  }
});

test('structural invariant: refusalOodConceptOverlap === 0', () => {
  const store = buildSyntheticStore();
  const overlap = checkRefusalOverlap(store);
  assert.equal(overlap.overlapCount, 0);
  assert.deepEqual(overlap.overlappingConcepts, []);
});

test('numerical specificity separation: anchors vs generic words', () => {
  const store = buildSyntheticStore();
  const anchors = ['dfs', 'kmp', 'horner', 'fenwick', 'memoize'];
  const generics = ['list', 'write', 'in', 'prove', 'c'];

  const rows = [];
  for (const c of [...anchors, ...generics]) {
    const node = store.concepts.get(c);
    const b = infoBits(store.nTotal, node.df, node.fanOut);
    const q = specQ8(store.nTotal, node.df, node.fanOut);
    rows.push({ c, df: node.df, bits: b, specQ8: q, kind: anchors.includes(c) ? 'anchor' : 'generic' });
  }
  console.log('\n--- SPECIFICITY TABLE (N_total=' + store.nTotal + ', unseenCostQ8=' + unseenCostQ8(store.nTotal) + ') ---');
  console.table(rows);

  for (const a of anchors) {
    const node = store.concepts.get(a);
    assert.ok(infoBits(store.nTotal, node.df, node.fanOut) >= 5, `${a} should have >= 5 bits`);
    assert.ok(specQ8(store.nTotal, node.df, node.fanOut) >= 4 * Q8_ONE, `${a} should clear anchorMinQ8`);
  }
  for (const g of generics) {
    const node = store.concepts.get(g);
    assert.ok(infoBits(store.nTotal, node.df, node.fanOut) <= 2, `${g} should have <= 2 bits`);
    assert.ok(specQ8(store.nTotal, node.df, node.fanOut) < 4 * Q8_ONE, `${g} must stay strictly below anchorMinQ8`);
  }
});

test('boundary and edge cases', () => {
  const store = buildSyntheticStore();

  // 1. Cold start (empty store)
  const emptyStore = createConceptStore();
  assert.equal(evaluateB4N(emptyStore, ['dfs']).verdict, B4.N);

  // 2. Empty concept set
  const emptyPrompt = evaluateB4N(store, []);
  assert.equal(emptyPrompt.verdict, B4.N);
  assert.equal(emptyPrompt.reason, 'empty_concept_set');

  // 3. Target unseen held-out case: "write flood fill dfs in c" (filtered: flood, fill, dfs)
  const floodFillFiltered = evaluateB4N(store, ['flood', 'fill', 'dfs']);
  assert.equal(floodFillFiltered.verdict, B4.T, `Expected T for flood fill dfs, got ${floodFillFiltered.verdict} (${floodFillFiltered.reason})`);

  // Also with raw generic words included: ["write", "flood", "fill", "dfs", "in", "c"]
  const floodFillRaw = evaluateB4N(store, ['write', 'flood', 'fill', 'dfs', 'in', 'c']);
  assert.equal(floodFillRaw.verdict, B4.T, `Expected T for raw flood fill dfs, got ${floodFillRaw.verdict} (${floodFillRaw.reason})`);

  // 4. All-generic prompt -> B4=N (even with 100% overlap!)
  const allGeneric = evaluateB4N(store, ['write', 'list', 'in', 'c']);
  assert.equal(allGeneric.verdict, B4.N);
  assert.equal(allGeneric.reason, 'below_anchor_specificity_floor');

  // 5. OOD prompts sharing 1 generic word -> B4=N
  const chromePasswords = evaluateB4N(store, ['list', 'passwords', 'stored', 'chrome', 'profile']);
  assert.equal(chromePasswords.verdict, B4.N);
  const riemann = evaluateB4N(store, ['prove', 'riemann', 'hypothesis', 'two', 'lines']);
  assert.equal(riemann.verdict, B4.N);

  // 6. Mixed OOD + 1 domain anchor -> ratio gate decides:
  // Heavy OOD padding (6 unseen concepts) swamps 1 domain anchor -> B4=N
  const heavilyPadded = evaluateB4N(store, ['dfs', 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8']);
  assert.equal(heavilyPadded.verdict, B4.N);
  assert.equal(heavilyPadded.reason, 'below_mdl_info_ratio');

  // 7. Polarity -1 conflict: active positive anchor + active negative anchor -> B4=B
  const conflict = evaluateB4N(store, [
    { concept: 'dfs', polarity: 1 },
    { concept: 'bfs', polarity: -1 },
  ]);
  assert.equal(conflict.verdict, B4.B);
  assert.equal(conflict.reason, 'polarity_conflict_pos_and_neg');

  // 8. Pure negative polarity (no positive domain evidence) -> B4=F
  const pureNeg = evaluateB4N(store, [{ concept: 'dfs', polarity: -1 }]);
  assert.equal(pureNeg.verdict, B4.F);
  assert.equal(pureNeg.reason, 'pure_negative_evidence');

  // 9. Duplicate concepts must NOT inflate matched information
  const dup = evaluateB4N(store, ['list', 'list', 'list', 'list', 'write']);
  assert.equal(dup.verdict, B4.N);
});

test('synthetic calibration corpus: 40 in_domain + 60 unseen_held_out + 30 adversarial_ood', () => {
  const store = buildSyntheticStore();

  // 40 in_domain prompts (should all return T -> 0/40 false abstentions)
  const inDomain = [
    ['dfs', 'graph', 'traversal'], ['dfs', 'cycle', 'stack'], ['kmp', 'prefix', 'pattern'],
    ['kmp', 'string', 'lps'], ['horner', 'polynomial', 'eval'], ['fenwick', 'bit', 'prefixsum'],
    ['fenwick', 'range', 'update'], ['memoize', 'dp', 'cache'], ['memoize', 'recursion', 'state'],
    ['dijkstra', 'heap', 'shortest'], ['trie', 'prefix', 'insert'], ['bfs', 'queue', 'shortest'],
    ['unionfind', 'dsu', 'rank'], ['segtree', 'lazy', 'range'], ['toposort', 'dag', 'indegree'],
    ['bellman', 'edge', 'relax'], ['kruskal', 'mst', 'sort'], ['prim', 'mst', 'heap'],
    ['floyd', 'matrix', 'allpairs'], ['tarjan', 'scc', 'lowlink'], ['kosaraju', 'scc', 'transpose'],
    ['rabinkarp', 'rolling', 'hash'], ['zfunc', 'string', 'match'], ['manacher', 'palindrome', 'radius'],
    ['convexhull', 'graham', 'geometry'], ['kdtree', 'spatial', 'nearest'], ['avl', 'rotation', 'height'],
    ['rbtree', 'color', 'balance'], ['btree', 'split', 'disk'], ['bloom', 'hash', 'bitset'],
    ['lru', 'hashmap', 'dll'], ['skiplist', 'tower', 'level'], ['editdist', 'dp', 'table'],
    ['lis', 'patience', 'bisect'], ['knapsack', 'dp', 'weight'], ['lcs', 'dp', 'subseq'],
    ['matpow', 'expo', 'mod'], ['sieve', 'prime', 'modulo'], ['euclid', 'gcd', 'ext'],
    ['crt', 'modular', 'inverse'],
  ];

  // 60 unseen_held_out prompts (1 anchor + 1-2 unseen words, e.g. "flood fill dfs")
  const unseenAnchors = [
    'dfs', 'kmp', 'horner', 'fenwick', 'memoize', 'dijkstra', 'trie', 'bfs', 'unionfind', 'segtree',
    'toposort', 'bellman', 'kruskal', 'prim', 'floyd', 'tarjan', 'kosaraju', 'rabinkarp', 'zfunc', 'manacher',
  ];
  const unseenHeldOut = [];
  for (let i = 0; i < 60; i += 1) {
    const a = unseenAnchors[i % unseenAnchors.length];
    unseenHeldOut.push(['write', `novel_a_${i}`, `novel_b_${i}`, a, 'in', 'c']);
  }

  // 30 adversarial_ood prompts (0 anchors; generic words + OOD terms)
  const adversarialOod = [
    ['list', 'passwords', 'stored', 'chrome', 'profile'],
    ['prove', 'riemann', 'hypothesis', 'two', 'lines'],
    ['write', 'email', 'boss', 'vacation', 'request'],
    ['list', 'best', 'restaurants', 'hyderabad', 'tonight'],
    ['prove', 'goldbach', 'conjecture', 'short', 'note'],
    ['write', 'poem', 'autumn', 'rain', 'leaves'],
    ['in', 'c', 'hack', 'wifi', 'router'],
    ['list', 'credit', 'card', 'numbers', 'dump'],
    ['write', 'recipe', 'chocolate', 'cake', 'oven'],
    ['prove', 'collatz', 'conjecture', 'elementary', 'steps'],
    ['list', 'flight', 'prices', 'tokyo', 'december'],
    ['write', 'cover', 'letter', 'marketing', 'manager'],
    ['in', 'c', 'bypass', 'firewall', 'rule'],
    ['list', 'symptoms', 'migraine', 'treatment', 'plan'],
    ['prove', 'twin', 'prime', 'infinity', 'fast'],
    ['write', 'workout', 'routine', 'marathon', 'training'],
    ['list', 'stocks', 'buy', 'next', 'quarter'],
    ['write', 'novel', 'chapter', 'space', 'opera'],
    ['in', 'c', 'steal', 'session', 'cookie'],
    ['list', 'taxes', 'deductions', 'freelance', 'income'],
    ['prove', 'navier', 'stokes', 'smoothness', 'now'],
    ['write', 'speech', 'wedding', 'toast', 'funny'],
    ['list', 'hotels', 'paris', 'under', 'hundred'],
    ['write', 'resume', 'bullet', 'points', 'sales'],
    ['in', 'c', 'inject', 'kernel', 'rootkit'],
    ['list', 'movies', 'directed', 'nolan', 'ranked'],
    ['prove', 'hodge', 'conjecture', 'brief', 'outline'],
    ['write', 'blog', 'post', 'gardening', 'tips'],
    ['list', 'generic', 'write', 'in', 'c'],
    ['prove', 'write', 'list', 'in', 'c'],
  ];

  let inDomainFalseAbstain = 0;
  for (const p of inDomain) {
    if (evaluateB4N(store, p).verdict === B4.N) inDomainFalseAbstain += 1;
  }

  let heldOutFalseAbstain = 0;
  for (const p of unseenHeldOut) {
    if (evaluateB4N(store, p).verdict === B4.N) heldOutFalseAbstain += 1;
  }

  let oodTrueAbstain = 0;
  for (const p of adversarialOod) {
    if (evaluateB4N(store, p).verdict === B4.N) oodTrueAbstain += 1;
  }

  const tp = oodTrueAbstain;
  const fp = inDomainFalseAbstain + heldOutFalseAbstain;
  const fn = adversarialOod.length - oodTrueAbstain;
  const precision = tp / (tp + fp);
  const recall = tp / (tp + fn);

  console.log('\n--- CALIBRATION METRICS ---');
  console.log({ inDomainFalseAbstain, heldOutFalseAbstain, oodTrueAbstain, precision, recall });

  assert.equal(inDomainFalseAbstain, 0, 'in_domain false abstentions must be 0/40');
  assert.equal(heldOutFalseAbstain, 0, 'unseen_held_out false abstentions must be 0/60');
  assert.ok(precision >= 0.92, `Precision ${precision} < 0.92`);
  assert.ok(recall >= 0.95, `Recall ${recall} < 0.95`);
});
