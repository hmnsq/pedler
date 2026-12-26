// tests/test_pedler_cli.mjs
// End-to-end test suite for Workstream C unified ESM CLI and strict schema validator + provenance emitter.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  validateDistilledGraphV1,
  validateDistilledStatesV1,
  emitProvenanceManifest,
  sha256File,
} from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'src', 'pedler', 'cli.mjs');
const NODE = process.execPath;

function runCli(args) {
  try {
    const stdout = execFileSync(NODE, [CLI, ...args], { encoding: 'utf8', cwd: REPO_ROOT });
    return { status: 0, json: JSON.parse(stdout) };
  } catch (err) {
    return { status: err.status, json: JSON.parse(err.stdout || '{}') };
  }
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('CLI usage error returns deterministic exit code 2', () => {
  const r = runCli(['unknown-subcmd']);
  assert.equal(r.status, 2);
  assert.equal(r.json.ok, false);
});

test('CLI train-infer (code + seq + ttt) returns exit 0 and passes acceptance', () => {
  for (const m of ['code', 'seq', 'ttt']) {
    const r = runCli(['train-infer', '--model', m, '--seed', '42']);
    assert.equal(r.status, 0, `model=${m} failed`);
    assert.equal(r.json.ok, true);
  }
});

test('CLI distill --offline-fixture emits validated v1 schemas + SHA-256 provenance manifest', () => {
  const tmpOut = path.join(REPO_ROOT, 'tmp', 'cli_distill_test');
  const r = runCli(['distill', '--offline-fixture', '--out-dir', tmpOut]);
  assert.equal(r.status, 0);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.duplicatedWeightBytes, 0);
  assert.equal(r.json.graphValidation.valid, true);
  assert.equal(r.json.statesValidation.valid, true);
  assert.ok(fs.existsSync(r.json.manifestPath));
  for (const entry of r.json.manifest.entries) {
    assert.equal(sha256File(entry.path).sha256, entry.sha256);
  }
});

test('CLI merge-genesis verifies Proposition 2.1 + Cut 3 canMergeGenesis', () => {
  const r = runCli(['merge-genesis']);
  assert.equal(r.status, 0);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.kbMergeStats.sizeMonotonic, true);
  assert.equal(r.json.kbMergeStats.plyNonIncreasing, true);
  assert.equal(r.json.cut3CanMergeCompatible.ok, true);
  assert.equal(r.json.cut3CanMergeConflict.ok, false);
});

test('CLI eval-neg-control passes for seq and distill', () => {
  const rSeq = runCli(['eval-neg-control', '--model', 'seq']);
  assert.equal(rSeq.status, 0);
  assert.equal(rSeq.json.ok, true);
  const rDist = runCli(['eval-neg-control', '--model', 'distill']);
  assert.equal(rDist.status, 0);
  assert.equal(rDist.json.ok, true);
});

test('CLI inspect-graph validates real distilled states & graph artifacts and rejects corrupt schema', () => {
  const gFile = path.join(REPO_ROOT, 'receipts', 'pedler_distilled_graph_v1.json');
  const sFile = path.join(REPO_ROOT, 'receipts', 'pedler_distilled_states_v1.json');
  assert.equal(runCli(['inspect-graph', '--file', gFile]).status, 0);
  assert.equal(runCli(['inspect-graph', '--file', sFile]).status, 0);

  const badFile = path.join(REPO_ROOT, 'tmp', 'bad_states.json');
  fs.writeFileSync(badFile, JSON.stringify({
    schema: 'pedler_distilled_states_v1',
    cfg: { kDistill: 6, iMax: 16, distillNodeBudget: 64 },
    states: [],
    unigrams: [],
    stats: { duplicatedWeightBytes: 1024, backpropOps: 0 },
  }));
  const badRes = runCli(['inspect-graph', '--file', badFile]);
  assert.equal(badRes.status, 1);
  assert.equal(badRes.json.ok, false);
});

test('CLI verify-invariants checks Dual Gate, Godel, DA-D-10, and schemas', () => {
  const r = runCli(['verify-invariants']);
  assert.equal(r.status, 0);
  assert.equal(r.json.ok, true);
  assert.ok(r.json.checks.length >= 5);
});

test('Schema validator rejects backpropOps > 0 and out-of-range weights', () => {
  const v1 = validateDistilledStatesV1({
    schema: 'pedler_distilled_states_v1',
    cfg: { kDistill: 4, iMax: 16, distillNodeBudget: 32 },
    states: [['k1:abc', 1, 1, [[3, 99, 0]]]],
    unigrams: [],
    stats: { duplicatedWeightBytes: 0, backpropOps: 1 },
  });
  assert.equal(v1.valid, false);
  assert.ok(v1.errors.length >= 2);
  const v2 = validateDistilledGraphV1({ schema: 'wrong' });
  assert.equal(v2.valid, false);
  const m = emitProvenanceManifest([path.join(REPO_ROOT, 'receipts', 'pedler_distilled_states_v1.json')]);
  assert.equal(m.entryCount, 1);
  assert.equal(m.releaseGate, 'R9 HOLD');
});

console.log(`ALL ${passed} CLI & SCHEMA TESTS PASSED.`);
