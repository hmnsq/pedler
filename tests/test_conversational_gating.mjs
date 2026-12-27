// tests/test_conversational_gating.mjs
// Regression tests for prompt-intent conditioning and content-only B4=N gating in src/pedler/infer.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractPromptIntent } from '../core_v2/pedler_v2_ni2a2.mjs';
import { routeAreaMux } from '../core_v2/pedler_v2_operator_star.mjs';
import { buildLookupTables, generateStandaloneV2_1 } from '../src/pedler/infer.mjs';
import { hydrateV2ToV2_1Defaults } from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const MODEL = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Intent extraction strips ChatML/request carriers and keeps salient concepts', () => {
  assert.deepEqual(extractPromptIntent('write the romenagri algorithm in c', 'A1_C').concepts, ['romenagri']);
  assert.deepEqual(extractPromptIntent('write a quicksort program in c', 'A1_C').concepts, ['quicksort']);
  assert.deepEqual(extractPromptIntent('whats your name', 'A0_CHAT').concepts, ['name']);
  assert.deepEqual(extractPromptIntent('who are you', 'A0_CHAT').concepts, ['who', 'you']);
  assert.equal(routeAreaMux('write the romenagri algorithm in c'), 'A1_C');
  assert.equal(routeAreaMux('basic'), 'A0_CHAT');
});

const snap = JSON.parse(fs.readFileSync(MODEL, 'utf8'));
const tables = buildLookupTables(hydrateV2ToV2_1Defaults(snap));
const run = (p) => generateStandaloneV2_1(snap, p, { _tables: tables, maxTokens: 320 });

test('Unknown concept (romenagri) abstains with B4=N instead of emitting another C program', () => {
  const r = run('write the romenagri algorithm in c');
  assert.equal(r.abstained, true);
  assert.equal(r.b4State, 'N');
  assert.equal(r.tokensGenerated, 0);
  assert.ok(r.unknownConcepts.includes('romenagri'));
  assert.equal(r.ggufForwardCalls, 0);
});

test('Distinct C prompts in the same area produce distinct, prompt-conditioned openings', () => {
  const q = run('write a quicksort program in c');
  const b = run('write binary search in c');
  assert.equal(q.abstained, false);
  assert.equal(b.abstained, false);
  assert.notEqual(q.generated.slice(0, 60), b.generated.slice(0, 60));
  assert.ok(!/binary search/i.test(q.generated.split('\n')[0]), 'quicksort header must not say Binary Search');
});

test('Quicksort output ends on EOS and its C block passes gcc -std=c11 -Wall -Wextra -fsyntax-only', () => {
  const q = run('write a quicksort program in c');
  assert.equal(q.stopReason, 'EOS');
  const m = q.generated.match(/```c\s*\n([\s\S]*?)```/);
  assert.ok(m, 'expected a fenced C block');
  let gcc = true;
  try { execFileSync('which', ['gcc'], { stdio: 'ignore' }); } catch { gcc = false; }
  if (gcc) {
    const f = path.join(REPO_ROOT, 'tmp', 'test_quicksort_check.c');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, m[1] + '\n');
    execFileSync('gcc', ['-std=c11', '-Wall', '-Wextra', '-fsyntax-only', f], { stdio: 'pipe' });
  }
});

test('Short conversational turns answer coherently and stop on EOS', () => {
  for (const p of ['whats your name', 'hello', 'basic', 'help']) {
    const r = run(p);
    assert.equal(r.abstained, false, `${p} abstained: ${r.b4Reason}`);
    assert.equal(r.stopReason, 'EOS', `${p} stop=${r.stopReason}`);
    assert.ok(r.tokensGenerated > 0);
  }
  assert.ok(/PEDLER/.test(run('whats your name').generated));
});

console.log(`ALL ${passed} CONVERSATIONAL GATING TESTS PASSED.`);
