// tests/test_ni2a2_restoration.mjs
// Unit & invariant tests for Canonical NI2A2 Restoration Closures 1, 2, 3 and v2 schemas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OPERATOR_BASIS,
  createOperatorNode,
  compileGgufOpAsStarNode,
  evalOperatorNode,
} from '../core_v2/pedler_v2_operator_star.mjs';
import { ColdTierEdgeStore, demoteDecayPass, verifyFMonotonicity } from '../core_v2/pedler_v2_cold_store.mjs';
import { CanonicalNI2A2Pedler, computeGenesisMdlGain } from '../core_v2/pedler_v2_ni2a2.mjs';
import { validateDistilledStatesV2, validateDistilledGraphV2 } from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Closure 1: Executable (*) operator basis, T->0+ determinism, and GGUF Theorem 2.1 embedding', () => {
  assert.equal(OPERATOR_BASIS.length, 4);
  const gNode = compileGgufOpAsStarNode({ id: 'gguf:layer0:qkv', opName: 'matvec', inputPorts: ['h'] });
  assert.equal(gNode.isStaticGguf, true);
  assert.equal(gNode.temperature, 0);
  const r1 = evalOperatorNode(gNode, { h: 3.5 }, { h: 1 });
  const r2 = evalOperatorNode(gNode, { h: 3.5 }, { h: 1 });
  assert.equal(r1.deterministic, true);
  assert.equal(r1.value, r2.value);
  assert.equal(r1.value, 3.5);

  const inhNode = createOperatorNode({
    id: 'inh:1',
    area: 'L1',
    kind: 'inhibitory_gate',
    inputPorts: ['exc', 'inh'],
    params: { lambdaInh: 0.75 },
    temperature: 0,
    polarity: 1,
  });
  assert.equal(evalOperatorNode(inhNode, { exc: 2.0, inh: 4.0 }, { exc: 1 }).value, 0); // suppressed!
  assert.ok(evalOperatorNode(inhNode, { exc: 4.0, inh: 1.0 }, { exc: 1 }).value > 0);
});

test('Closure 3: Active-tier L1 decay demotes to append-only cold store (F_t subseteq F_{t+1})', () => {
  const coldFile = path.join(REPO_ROOT, 'tmp', 'test_cold_tier.jsonl');
  if (fs.existsSync(coldFile)) fs.unlinkSync(coldFile);
  const cold = new ColdTierEdgeStore({ backingFile: coldFile });
  const active = new Map([[1, 5], [2, 3], [3, 1], [4, 2]]);
  const prevTotal = new Set([...active.keys()].map((t) => `opA->${t}`));

  const d = demoteDecayPass('opA', active, 4, new Set(), cold, 1);
  assert.ok(d.activeL1 <= 4, `expected activeL1 <= 4, got ${d.activeL1}`);
  assert.ok(d.demotedCount > 0, 'expected decayed edges demoted to cold store');

  const curTotal = new Set([
    ...[...active.keys()].map((t) => `opA->${t}`),
    ...cold.edgeIds,
  ]);
  const mono = verifyFMonotonicity(prevTotal, curTotal);
  assert.equal(mono.monotonic, true);
  assert.equal(mono.missingEdges, 0);
  assert.ok(fs.existsSync(coldFile));
});

test('Closure 2: Multi-area NI2A2 L0->L1->L2 precipitation, MDL gain > 0, zero S_pre forgetting', () => {
  const p = new CanonicalNI2A2Pedler({ activeNodeBudget: 24, mdlMinFreqL1: 2, mdlMinFreqL2: 2 });
  const nVocab = 32;
  const logits = new Float32Array(nVocab).fill(-5);
  logits[7] = 4.0;
  logits[9] = 2.0;

  // Single occurrence: MDL gain <= 0 -> ZERO noise macros precipitated
  assert.ok(computeGenesisMdlGain({ freq: 1, savingsPerUse: 2.5, headerCost: 3.0 }) <= 0);
  p.observeTeacherStep([1, 2, 3, 4], logits, 7);
  assert.equal(p.S_L1.size, 0, 'zero noise macros on single occurrence');
  const sPre = new Set(p.S_L0.keys());
  const fPre = new Set(p.allEdgeIds);

  // Repeated co-firing: L1 and L2 precipitate with MDL gain > 0
  for (let i = 0; i < 4; i += 1) p.observeTeacherStep([1, 2, 3, 4], logits, 7);
  assert.ok(p.S_L1.size > 0, 'expected L1 macros precipitated');
  assert.ok(p.S_L2.size > 0, 'expected L2 meta-macros precipitated');

  // Verify 0.000 S_pre forgetting and strict F-monotonicity
  for (const id of sPre) assert.ok(p.S_L0.has(id), `S_pre lost ${id}`);
  assert.equal(verifyFMonotonicity(fPre, p.allEdgeIds).monotonic, true);

  // Standalone distill_only_no_gguf scoring
  const sc = p.scoreStandalone([1, 2, 3, 4], nVocab);
  assert.equal(sc.ggufForwardCalls, 0);
  assert.equal(sc.matchedAny, true);
  assert.ok(sc.firedL0Count > 0 && sc.firedL1Count > 0);
  assert.ok(sc.logits[7] > sc.logits[0]);
});

test('Schema v2 validators accept valid NI2A2 exports and reject violations', () => {
  const p = new CanonicalNI2A2Pedler();
  const logits = new Float32Array(16).fill(-4);
  logits[3] = 3.0;
  p.observeTeacherStep([1, 2, 3], logits, 3);
  p.observeTeacherStep([1, 2, 3], logits, 3);

  const g = p.exportV2Graph();
  const s = p.exportV2States();
  assert.equal(validateDistilledStatesV2(s).valid, true);
  assert.equal(validateDistilledGraphV2(g).valid, true);

  // Reject backpropOps > 0 & invalid operator kind
  s.stats.backpropOps = 1;
  s.areas.L0[0].kind = 'sgd_backprop';
  const bad = validateDistilledStatesV2(s);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 2);
});

console.log(`ALL ${passed} NI2A2 RESTORATION TESTS PASSED.`);
