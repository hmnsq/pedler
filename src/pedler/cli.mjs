#!/usr/bin/env node
// src/pedler/cli.mjs
// Unified Node.js ESM CLI for PEDLER:
//   train-infer | distill | merge-genesis | eval-neg-control | inspect-graph | verify-invariants
// Zero external dependencies, deterministic exit codes (0 pass, 1 invariant/validation failure, 2 usage error),
// JSON stdout receipts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PedlerV2,
  encodePlyMove,
  genesisMerge,
  godelEncodeRadixBigInt,
  godelDecodeRadixBigInt,
} from '../../core_v2/pedler_core_v2.mjs';
import { runPedlerTttD4 } from '../../models/pedler_ttt_d4.mjs';
import { runPedlerSeqS5 } from '../../models/pedler_seq_s5.mjs';
import { runPedlerCodeSkel } from '../../models/pedler_code_skel.mjs';
import { loadR12PedlerCut3, runPedlerDistillLm } from '../../models/pedler_distill_lm.mjs';
import {
  validateAnyPedlerArtifact,
  validateDistilledGraphV1,
  validateDistilledStatesV1,
  emitProvenanceManifest,
} from './schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i += 1;
      }
    } else {
      args._.push(tok);
    }
  }
  return args;
}

function failUsage(msg) {
  console.log(JSON.stringify({ ok: false, error: msg, exitCode: 2 }, null, 2));
  process.exit(2);
}

async function cmdTrainInfer(args) {
  const model = args.model || 'code';
  const seed = Number(args.seed ?? 42);
  let res;
  if (model === 'ttt') res = runPedlerTttD4({ seed });
  else if (model === 'seq') res = runPedlerSeqS5({ seed });
  else if (model === 'code') res = runPedlerCodeSkel({ seed, spawnThreshold: Number(args.threshold ?? 0.98) });
  else failUsage(`Unknown --model '${model}' (expected ttt | seq | code)`);
  const ok = Boolean(res.acceptancePassed ?? res.discriminationPassed);
  console.log(JSON.stringify({ ok, command: 'train-infer', result: res }, null, 2));
  process.exit(ok ? 0 : 1);
}

async function cmdDistill(args) {
  const outDir = args['out-dir'] ? path.resolve(args['out-dir']) : path.join(REPO_ROOT, 'receipts');
  const seed = Number(args.seed ?? 42);
  if (args['offline-fixture']) {
    // Deterministic local fixture distillation (zero network, uses actual r12 PedlerCut3Distiller + DA-D-10)
    const P = loadR12PedlerCut3();
    const nVocab = 32;
    const fakeModel = {
      arch: 'fixture',
      nLayer: 1,
      nEmbd: 16,
      nVocab,
      tensors: {
        tokenEmbd: { data: new Float32Array(nVocab * 4), dims: [4, nVocab] },
        outputNorm: { data: new Float32Array(16), dims: [16] },
        output: { data: new Float32Array(nVocab * 4), dims: [4, nVocab] },
        layers: [],
      },
    };
    const sub = new P.PedlerCut3Substrate(fakeModel, { metadata: { 'general.architecture': 'fixture' } }, {
      kDistill: 6,
      iMax: 16,
    });
    const seq = [1, 4, 7, 11, 15, 4, 7, 11, 15, 2, 9, 13];
    for (let i = 1; i < seq.length; i += 1) {
      const logits = new Float32Array(nVocab).fill(-5);
      logits[seq[i]] = 4.0;
      logits[(seq[i] + 1) % nVocab] = 1.5;
      sub.distiller.observeTeacherStep(seq.slice(0, i), logits, seq[i]);
    }
    fs.mkdirSync(outDir, { recursive: true });
    const gPath = path.join(outDir, 'fixture_distilled_graph_v1.json');
    const sPath = path.join(outDir, 'fixture_distilled_states_v1.json');
    const mPath = path.join(outDir, 'fixture_provenance_manifest.json');
    const gSnap = sub.exportDistilledJson();
    const sSnap = sub.distiller.exportSnapshot();
    fs.writeFileSync(gPath, JSON.stringify(gSnap, null, 2));
    fs.writeFileSync(sPath, JSON.stringify(sSnap, null, 2));
    const vG = validateDistilledGraphV1(gSnap);
    const vS = validateDistilledStatesV1(sSnap);
    const manifest = emitProvenanceManifest([gPath, sPath], mPath);
    const dupBytes = sub.measureDuplicatedWeightBytes();
    const ok = vG.valid && vS.valid && dupBytes === 0;
    console.log(JSON.stringify({
      ok,
      command: 'distill',
      mode: 'offline-fixture',
      duplicatedWeightBytes: dupBytes,
      graphValidation: vG,
      statesValidation: vS,
      manifestPath: mPath,
      manifest,
    }, null, 2));
    process.exit(ok ? 0 : 1);
  }

  const teacher = args.teacher || 'qwen2.5-coder:1.5b';
  const receipt = await runPedlerDistillLm({ model: teacher, seed, outDir });
  const gPath = path.join(outDir, 'pedler_distilled_graph_v1.json');
  const sPath = path.join(outDir, 'pedler_distilled_states_v1.json');
  const mPath = path.join(outDir, 'pedler_distill_provenance_manifest.json');
  const vG = validateDistilledGraphV1(JSON.parse(fs.readFileSync(gPath, 'utf8')));
  const vS = validateDistilledStatesV1(JSON.parse(fs.readFileSync(sPath, 'utf8')));
  const manifest = emitProvenanceManifest([gPath, sPath], mPath);
  const ok = receipt.acceptancePassed && vG.valid && vS.valid;
  console.log(JSON.stringify({
    ok,
    command: 'distill',
    teacher,
    duplicatedWeightBytes: receipt.duplicatedWeightBytes,
    metrics: receipt.metrics,
    graphValidation: vG,
    statesValidation: vS,
    manifestPath: mPath,
    manifest,
  }, null, 2));
  process.exit(ok ? 0 : 1);
}

function cmdMergeGenesis(args) {
  let kbA;
  let kbB;
  if (args.a && args.b) {
    const objA = JSON.parse(fs.readFileSync(args.a, 'utf8'));
    const objB = JSON.parse(fs.readFileSync(args.b, 'utf8'));
    kbA = new Map(Object.entries(objA));
    kbB = new Map(Object.entries(objB));
  } else {
    kbA = new Map([
      ['s_center', { plyByte: encodePlyMove(3, 4), srChainCount: 2, polarity: 1 }],
      ['s_corner', { plyByte: encodePlyMove(2, 0), srChainCount: 1, polarity: 1 }],
    ]);
    kbB = new Map([
      ['s_center', { plyByte: encodePlyMove(1, 4), srChainCount: 3, polarity: 1 }],
      ['s_edge', { plyByte: encodePlyMove(2, 1), srChainCount: 1, polarity: 1 }],
    ]);
  }
  const res = genesisMerge(kbA, kbB);
  const P = loadR12PedlerCut3();
  const n1 = { id: 'n1', tier: 8, out: new Map([[1, 6], [2, 4]]) };
  const n2 = { id: 'n2', tier: 8, out: new Map([[1, 5], [2, 3]]) };
  const nConflict = { id: 'n3', tier: 8, out: new Map([[1, -6], [2, 4]]) };
  const compatCheck = P.canMergeGenesis(n1, n2, P.CUT3_DEFAULTS);
  const conflictCheck = P.canMergeGenesis(n1, nConflict, P.CUT3_DEFAULTS);
  const ok = res.stats.sizeMonotonic && res.stats.plyNonIncreasing && compatCheck.ok && !conflictCheck.ok;
  console.log(JSON.stringify({
    ok,
    command: 'merge-genesis',
    kbMergeStats: res.stats,
    provenance: Object.fromEntries(res.provenance.entries()),
    cut3CanMergeCompatible: compatCheck,
    cut3CanMergeConflict: conflictCheck,
  }, null, 2));
  process.exit(ok ? 0 : 1);
}

function cmdEvalNegControl(args) {
  const model = args.model || 'seq';
  const seed = Number(args.seed ?? 42);
  let res;
  if (model === 'ttt') res = runPedlerTttD4({ seed });
  else if (model === 'seq') res = runPedlerSeqS5({ seed });
  else if (model === 'code') res = runPedlerCodeSkel({ seed });
  else if (model === 'distill') {
    const p = path.join(REPO_ROOT, 'receipts', 'pedler_distill_lm.json');
    if (!fs.existsSync(p)) failUsage(`Missing ${p}; run distill first`);
    res = JSON.parse(fs.readFileSync(p, 'utf8'));
  } else {
    failUsage(`Unknown --model '${model}' (expected ttt | seq | code | distill)`);
  }
  const ok = Boolean(res.acceptancePassed ?? res.discriminationPassed);
  console.log(JSON.stringify({
    ok,
    command: 'eval-neg-control',
    model,
    summary: model === 'distill' ? res.metrics : res,
  }, null, 2));
  process.exit(ok ? 0 : 1);
}

function cmdInspectGraph(args) {
  if (!args.file) failUsage('inspect-graph requires --file <path>');
  const raw = JSON.parse(fs.readFileSync(args.file, 'utf8'));
  const validation = validateAnyPedlerArtifact(raw);
  let totalEdges = 0;
  let posEdges = 0;
  let negEdges = 0;
  let zeroEdges = 0;
  let maxL1 = 0;

  if (raw.schema === 'pedler_distilled_states_v1' && Array.isArray(raw.states)) {
    for (const st of raw.states) {
      let l1 = 0;
      for (const e of st[3] || []) {
        totalEdges += 1;
        const w = e[1];
        l1 += Math.abs(w);
        if (w > 0) posEdges += 1;
        else if (w < 0) negEdges += 1;
        else zeroEdges += 1;
      }
      if (l1 > maxL1) maxL1 = l1;
    }
  } else if (raw.schema === 'pedler_distilled_graph_v1' && Array.isArray(raw.nodes)) {
    for (const n of raw.nodes) {
      let l1 = 0;
      const edges = n[n.length - 1] || [];
      for (const e of edges) {
        totalEdges += 1;
        const w = e[1];
        l1 += Math.abs(w);
        if (w > 0) posEdges += 1;
        else if (w < 0) negEdges += 1;
        else zeroEdges += 1;
      }
      if (l1 > maxL1) maxL1 = l1;
    }
  }

  console.log(JSON.stringify({
    ok: validation.valid,
    command: 'inspect-graph',
    file: args.file,
    validation,
    telemetry: { totalEdges, posEdges, negEdges, zeroEdges, maxNodeL1: maxL1 },
  }, null, 2));
  process.exit(validation.valid ? 0 : 1);
}

function cmdVerifyInvariants(args) {
  const checks = [];
  // 1. Dual Gate invariants
  const pFloor = new PedlerV2({ dim: 8, seed: 101, temperature: 0.0001, spawnThreshold: 0.98 });
  const r1 = pFloor.govern('function add(a, b) { return a + b; }');
  pFloor.adapt('function add(a, b) { return a + b; }', { reward: 1, strength: 10 });
  pFloor.resetCursor();
  const r2 = pFloor.govern('function max2(a, b) { if (a > b) return a; return b; }');
  checks.push({ name: 'dual_gate_raw_sim_floor', pass: r2.action === 'SPAWN' && r2.reason === 'LOW_RAW_SIM' });

  const pRep = new PedlerV2({ dim: 8, seed: 102, temperature: 0.0001, spawnThreshold: 0.5 });
  pRep.govern('x y z');
  pRep.adapt('x y z', { reward: -1, strength: 10 });
  pRep.resetCursor();
  const rRep = pRep.govern('x y z');
  checks.push({ name: 'dual_gate_p_minus_1_repulsion', pass: rRep.action === 'SPAWN' && rRep.reason === 'LOW_RESONANCE' });

  // 2. Godel injectivity sample
  const g1 = godelEncodeRadixBigInt([1, -2, 3, -4, 5]);
  const dec1 = godelDecodeRadixBigInt(g1);
  checks.push({
    name: 'godel_radix_roundtrip',
    pass: dec1.length === 5 && dec1[1] === -2n && dec1[4] === 5n,
  });

  // 3. DA-D-10 top-level ArrayBuffer/TypedArray reachability check
  const P = loadR12PedlerCut3();
  const fakeModel = {
    arch: 'inv',
    nLayer: 1,
    nEmbd: 16,
    nVocab: 16,
    tensors: {
      tokenEmbd: { data: new Float32Array(128), dims: [8, 16] },
      outputNorm: { data: new Float32Array(16), dims: [16] },
      output: { data: new Float32Array(128), dims: [8, 16] },
      layers: [],
    },
  };
  const sub = new P.PedlerCut3Substrate(fakeModel, { metadata: {} }, {});
  const cleanZero = sub.measureDuplicatedWeightBytes() === 0;
  sub._plantedAlias = fakeModel.tensors.tokenEmbd.data;
  const caughtAlias = sub.measureDuplicatedWeightBytes() > 0;
  delete sub._plantedAlias;
  checks.push({ name: 'da_d_10_top_level_buffer_scan', pass: cleanZero && caughtAlias });

  // 4. Optional schema validation on graph/states artifacts
  const graphPath = args.graph || path.join(REPO_ROOT, 'receipts', 'pedler_distilled_graph_v1.json');
  const statesPath = args.states || path.join(REPO_ROOT, 'receipts', 'pedler_distilled_states_v1.json');
  if (fs.existsSync(graphPath)) {
    const vG = validateDistilledGraphV1(JSON.parse(fs.readFileSync(graphPath, 'utf8')));
    checks.push({ name: 'schema_pedler_distilled_graph_v1', pass: vG.valid, errors: vG.errors });
  }
  if (fs.existsSync(statesPath)) {
    const vS = validateDistilledStatesV1(JSON.parse(fs.readFileSync(statesPath, 'utf8')));
    checks.push({ name: 'schema_pedler_distilled_states_v1', pass: vS.valid, errors: vS.errors });
  }

  const ok = checks.every((c) => c.pass);
  console.log(JSON.stringify({ ok, command: 'verify-invariants', checks }, null, 2));
  process.exit(ok ? 0 : 1);
}

const argv = process.argv.slice(2);
const subcmd = argv[0];
const args = parseArgs(argv.slice(1));

switch (subcmd) {
  case 'train-infer':
    await cmdTrainInfer(args);
    break;
  case 'distill':
    await cmdDistill(args);
    break;
  case 'merge-genesis':
    cmdMergeGenesis(args);
    break;
  case 'eval-neg-control':
    cmdEvalNegControl(args);
    break;
  case 'inspect-graph':
    cmdInspectGraph(args);
    break;
  case 'verify-invariants':
    cmdVerifyInvariants(args);
    break;
  default:
    failUsage(
      'Usage: node src/pedler/cli.mjs <train-infer|distill|merge-genesis|eval-neg-control|inspect-graph|verify-invariants> [options]'
    );
}
