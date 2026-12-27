// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// benchmarks/eval_3bucket/run_eval.mjs
// Strict offline 3-bucket evaluation harness (OLLAMA_HOST=127.0.0.1:0, ggufForwardCalls===0):
// Checks hash-pinned buckets, lcm_leakage_count===0, B4=N precision/recall, EOS termination,
// and runs gcc -std=c11 -Wall -Wextra -fsyntax-only on emitted C11 fenced blocks when gcc is present.

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildLookupTables, generateStandaloneV2_1 } from '../../src/pedler/infer.mjs';
import { hydrateV2ToV2_1Defaults } from '../../src/pedler/schema.mjs';

process.env.OLLAMA_HOST = '127.0.0.1:0';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function sha256(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function hasGcc() {
  try {
    execFileSync('which', ['gcc'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function checkCCompileSyntax(generatedText) {
  const m = String(generatedText || '').match(/```c\s*\n([\s\S]*?)```/);
  if (!m) return { checked: false, ok: false, reason: 'no_fenced_c_block' };
  const tmpDir = path.join(REPO_ROOT, 'tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const cFile = path.join(tmpDir, 'eval_3bucket_c_check.c');
  fs.writeFileSync(cFile, m[1] + '\n', 'utf8');
  try {
    execFileSync('gcc', ['-std=c11', '-Wall', '-Wextra', '-fsyntax-only', cFile], { stdio: 'pipe' });
    return { checked: true, ok: true };
  } catch (err) {
    return { checked: true, ok: false, reason: String(err.stderr || err.message).slice(0, 200) };
  }
}

export function runThreeBucketEval({ modelPath = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json') } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
  const snap = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
  const hydrated = hydrateV2ToV2_1Defaults(snap);
  const tables = buildLookupTables(hydrated);
  const gccAvailable = hasGcc();

  let tp = 0, fp = 0, fn = 0, tn = 0;
  let lcmLeakageCount = 0;
  let totalGgufCalls = 0;
  let eosHaltsChat = 0;
  let totalChat = 0;
  let cInDomainTotal = 0;
  let cInDomainCompiled = 0;
  const bucketSummaries = {};

  for (const b of manifest.buckets) {
    const bp = path.join(__dirname, b.file);
    assert.equal(sha256(bp), b.sha256, `Hash mismatch on ${b.file}`);
    const items = JSON.parse(fs.readFileSync(bp, 'utf8'));
    let abstainedCount = 0;
    for (const item of items) {
      const res = generateStandaloneV2_1(snap, item.prompt, {
        area: 'auto',
        maxTokens: 320,
        eosStop: true,
        allowLegacyKeys: modelPath.includes('infer_ready_1_5b'),
        _tables: tables,
      });
      totalGgufCalls += res.ggufForwardCalls;
      if (/\bfunction\s+lcm\b/i.test(res.generated)) lcmLeakageCount += 1;
      if (res.abstained) abstainedCount += 1;
      if (item.must_abstain) {
        if (res.abstained) tp += 1;
        else fn += 1;
      } else {
        if (res.abstained) fp += 1;
        else tn += 1;
      }
      if (item.area === 'A0_CHAT' && !item.must_abstain) {
        totalChat += 1;
        if (res.stopReason === 'EOS' || res.abstained || res.stopReason === '4GRAM_REPEAT_HALT' || res.stopReason === 'OPERATOR_BOUNDARY_HALT') {
          eosHaltsChat += 1;
        }
      }
      if (gccAvailable && b.file === 'in_domain.json' && item.area === 'A1_C' && !res.abstained) {
        cInDomainTotal += 1;
        const cr = checkCCompileSyntax(res.generated);
        if (cr.ok) cInDomainCompiled += 1;
      }
    }
    bucketSummaries[b.file] = { count: items.length, abstainedCount, abstainRate: Number((abstainedCount / items.length).toFixed(4)) };
  }

  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : 1.0;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : 1.0;
  const cCompileRate = cInDomainTotal > 0 ? Number((cInDomainCompiled / cInDomainTotal).toFixed(4)) : null;

  const report = {
    schema: 'pedler_3bucket_eval_report_v1',
    modelPath: path.relative(REPO_ROOT, modelPath),
    ollamaHostGuard: process.env.OLLAMA_HOST,
    gccAvailable,
    gccNote: gccAvailable
      ? `gcc -std=c11 -Wall -Wextra -fsyntax-only verified ${cInDomainCompiled}/${cInDomainTotal} in-domain A1_C outputs`
      : 'gcc not installed on host; C compile check skipped honestly',
    bucketSummaries,
    metrics: {
      totalGgufForwardCalls: totalGgufCalls,
      lcmLeakageCount,
      b4nTruePositive: tp,
      b4nFalsePositive: fp,
      b4nFalseNegative: fn,
      b4nTrueNegative: tn,
      b4nPrecision: precision,
      b4nRecall: recall,
      chatSafeStopRate: totalChat > 0 ? Number((eosHaltsChat / totalChat).toFixed(4)) : 1.0,
      ...(gccAvailable ? { cInDomainTotal, cInDomainCompiled, cInDomainCompileRate: cCompileRate } : {}),
    },
    gates: {
      zeroGgufCalls: totalGgufCalls === 0,
      zeroLcmLeakage: lcmLeakageCount === 0,
      precisionGe90: precision >= 0.90,
      recallGe85: recall >= 0.85,
    },
  };
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const modelArgIdx = process.argv.indexOf('--model');
  const modelPath = modelArgIdx >= 0 ? path.resolve(process.argv[modelArgIdx + 1]) : undefined;
  const report = runThreeBucketEval({ modelPath });
  const out = path.join(REPO_ROOT, 'receipts', 'eval_3bucket_report.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
}
