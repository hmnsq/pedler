import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  PORT_TYPES,
  TRIT,
  ScopeStack,
  composeProgram,
  detect4GramRepeatHalt,
  jaccardKGrams,
  verifyDelimitersAndIndent,
} from '../src/pedler_v7_non_ch/structural_frame_operator.mjs';

// Synthetic memorized L2:traj baseline corpus (distinct strategies from unseen prompts)
const MEMORIZED_L2_TRAJ = {
  merge_sort_rec_c: `
void merge_rec(int a[], int l, int r) {
  if (l >= r) return;
  int m = (l + r) / 2;
  merge_rec(a, l, m);
  merge_rec(a, m + 1, r);
}`,
  binary_search_iter_py: `
def bsearch_loop(xs, key):
  start = 0
  end = len(xs) - 1
  while start <= end:
    center = (start + end) // 2
    if xs[center] == key:
      return center
    elif xs[center] < key:
      start = center + 1
    else:
      end = center - 1
  return -1`,
  quicksort_rec_js: `
function qsort(xs) {
  if (xs.length < 2) return xs;
  const p = xs[0];
  const left = xs.slice(1).filter(v => v < p);
  const right = xs.slice(1).filter(v => v >= p);
  return [...qsort(left), p, ...qsort(right)];
}`,
};

// 1. Unit tests for ScopeStack & balanced-ternary lateral inhibition
{
  const s = new ScopeStack('c');
  s.pushScope('FUNCTION');
  const outer = s.declare('x', 'int', 'param', PORT_TYPES.PARAM_LIST, true);
  assert.equal(s.evaluateTrit('x', { requiredType: 'int' }).trit, TRIT.BIND);
  assert.equal(s.evaluateTrit('ghost').trit, TRIT.INHIBIT);
  assert.equal(s.evaluateTrit('ghost').reason, 'UNDECLARED');
  assert.equal(s.evaluateTrit('x', { requiredType: 'int_array' }).trit, TRIT.INHIBIT);
  assert.equal(s.evaluateTrit('x', { requiredType: 'int_array' }).reason, 'TYPE_MISMATCH');
  assert.equal(s.evaluateTrit('x', { requiredType: 'any' }).trit, TRIT.NEUTRAL);

  s.declare('uninit_v', 'int', 'local', PORT_TYPES.LOCAL_VARS, false);
  assert.equal(s.evaluateTrit('uninit_v', { access: 'read' }).trit, TRIT.INHIBIT);
  assert.equal(s.evaluateTrit('uninit_v', { access: 'read' }).reason, 'UNINITIALIZED_READ');
  s.markInitialized('uninit_v');
  assert.equal(s.evaluateTrit('uninit_v', { access: 'read' }).trit, TRIT.BIND);

  s.pushScope('LOOP');
  s.declare('temp_loop', 'int', 'local', PORT_TYPES.LOCAL_VARS, true);
  s.declare('x', 'int', 'shadow', PORT_TYPES.LOCAL_VARS, true);
  assert.equal(
    s.evaluateTrit('x', { expectedScopeId: outer.declaredInScopeId }).trit,
    TRIT.INHIBIT
  );
  assert.equal(
    s.evaluateTrit('x', { expectedScopeId: outer.declaredInScopeId }).reason,
    'SHADOWED'
  );
  s.popScope();

  assert.equal(s.evaluateTrit('temp_loop').trit, TRIT.INHIBIT);
  assert.equal(s.evaluateTrit('temp_loop').reason, 'CLOSED_SCOPE');
  s.popScope();
  assert.equal(s.depth, 0);
  console.log('PASS: ScopeStack balanced-ternary lateral inhibition (+1 / 0 / -1)');
}

// 2. Fail-safe ABSTAIN on ungrounded prompt
{
  const abst = composeProgram('write red black tree lockfree in rust');
  assert.equal(abst.status, 'ABSTAIN');
  assert.equal(abst.reason, 'UNGROUNDED_INTENT_SLOTS');
  console.log('PASS: Fail-safe ABSTAIN on ungrounded intent');
}

// 3. Compose 3 unseen recombinations and verify all structural/anti-flattening gates
const prompts = [
  'write merge sort iteratively in c',
  'write binary search recursively in python',
  'write quicksort iteratively in js',
];

const results = {};
for (const p of prompts) {
  const res = composeProgram(p);
  assert.equal(res.status, 'OK', `Failed composing: ${p}`);
  assert.equal(res.openScopesRemaining, 0, `Unclosed scopes in: ${p}`);
  assert.equal(res.globalBackpropOps, 0);
  assert.equal(res.nGramSplices, 0);
  assert.ok(res.trace.every((t) => t.trit === TRIT.BIND || t.trit === TRIT.NEUTRAL));

  const delim = verifyDelimitersAndIndent(res.code, res.slots.lang);
  assert.equal(delim.balanced, true, `Delimiter failure for ${p}: ${delim.reason}`);

  const rep = detect4GramRepeatHalt(res.code);
  assert.equal(rep.halted, false, `4GRAM_REPEAT_HALT in ${p}: ${rep.repeatedGram}`);

  let maxJaccard = 0;
  for (const [k, traj] of Object.entries(MEMORIZED_L2_TRAJ)) {
    const j = jaccardKGrams(res.code, traj, 5);
    if (j > maxJaccard) maxJaccard = j;
  }
  assert.ok(maxJaccard <= 0.15, `5-gram Jaccard too high for ${p}: ${maxJaccard.toFixed(4)}`);

  results[p] = { res, maxJaccard };
  console.log(
    `PASS: "${p}" | scopes=0 | balanced=true | 4gramHalt=false | max5GramJaccard=${maxJaccard.toFixed(4)}`
  );
}

// 4. Live execution/compilation verification of generated C11, Python 3, and JS
// 4a. C11 merge_sort_iter via gcc -Wall -Wextra -std=c11
{
  const cCode = results['write merge sort iteratively in c'].res.code;
  const driver = `${cCode}
#include <stdio.h>
int main(void) {
  int a[] = {38, 27, 43, 3, 9, 82, 10};
  int n = 7;
  merge_sort_iter(a, n);
  for (int i = 0; i < n; i++) {
    printf("%d%s", a[i], i + 1 < n ? "," : "");
  }
  return 0;
}
`;
  fs.writeFileSync('/tmp/pedler_ms_test.c', driver);
  execFileSync('gcc', ['-Wall', '-Wextra', '-std=c11', '/tmp/pedler_ms_test.c', '-o', '/tmp/pedler_ms_test']);
  const out = execFileSync('/tmp/pedler_ms_test', { encoding: 'utf8' }).trim();
  assert.equal(out, '3,9,10,27,38,43,82');
  console.log(`PASS: C11 gcc -Wall -Wextra compiled & executed -> [${out}]`);
}

// 4b. Python 3 binary_search_rec
{
  const pyCode = results['write binary search recursively in python'].res.code;
  const driver = `${pyCode}
xs = [3, 9, 10, 27, 38, 43, 82]
assert binary_search_rec(xs, 27, 0, len(xs) - 1) == 3
assert binary_search_rec(xs, 99, 0, len(xs) - 1) == -1
print("OK")
`;
  fs.writeFileSync('/tmp/pedler_bs_test.py', driver);
  const out = execFileSync('python3', ['/tmp/pedler_bs_test.py'], { encoding: 'utf8' }).trim();
  assert.equal(out, 'OK');
  console.log(`PASS: Python 3 compiled & executed -> ${out}`);
}

// 4c. JS quicksort_iter
{
  const jsCode = results['write quicksort iteratively in js'].res.code;
  const fn = new Function(`${jsCode}; return quicksort_iter;`)();
  const arr = [38, 27, 43, 3, 9, 82, 10];
  fn(arr, arr.length);
  assert.deepEqual(arr, [3, 9, 10, 27, 38, 43, 82]);
  console.log(`PASS: JS executed -> [${arr.join(',')}]`);
}

console.log('ALL VERIFICATION GATES PASSED');
