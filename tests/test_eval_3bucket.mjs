// tests/test_eval_3bucket.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runThreeBucketEval } from '../benchmarks/eval_3bucket/run_eval.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const modelPath = fs.existsSync(path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json'))
  ? path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json')
  : path.join(REPO_ROOT, 'receipts', 'pedler_infer_ready_1_5b.json');

const r = runThreeBucketEval({ modelPath });
assert.equal(r.metrics.totalGgufForwardCalls, 0);
assert.equal(r.metrics.lcmLeakageCount, 0);
assert.ok(r.bucketSummaries['in_domain.json'].count >= 40);
assert.ok(r.bucketSummaries['unseen_held_out.json'].count >= 60);
assert.ok(r.bucketSummaries['adversarial_ood.json'].count >= 30);
console.log(`PASS: 3-bucket eval harness verified (gguf=0, lcmLeakage=0, B4=N P=${r.metrics.b4nPrecision} R=${r.metrics.b4nRecall})`);
