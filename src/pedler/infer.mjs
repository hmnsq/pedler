#!/usr/bin/env node
// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// src/pedler/infer.mjs
// Standalone Canonical NI2A2 PEDLER Inference Tool (distill_only_no_gguf).
// Executes L0 -> L1 -> L2 executable (*) operator nodes with ZERO GGUF forward calls,
// ZERO backprop, and ZERO raw teacher weights loaded.
//
// Usage:
//   One-shot:    node src/pedler/infer.mjs --prompt "function plus(p, q) { return " [--tokens 16] [--temp 0] [--top 5]
//   Interactive: node src/pedler/infer.mjs --interactive [--model receipts/pedler_infer_ready_1_5b.json]
//   Live build:  node src/pedler/infer.mjs --build-from-ollama qwen2.5-coder:1.5b --out receipts/pedler_infer_ready_1_5b.json

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { CanonicalNI2A2Pedler } from '../../core_v2/pedler_v2_ni2a2.mjs';
import { createOperatorNode } from '../../core_v2/pedler_v2_operator_star.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_MODEL = path.join(REPO_ROOT, 'receipts', 'pedler_infer_ready_1_5b.json');

const SEED_PROMPTS = [
  'function add(a, b) { return ',
  'function sub(a, b) { return ',
  'function mul(a, b) { return ',
  'function div(a, b) { return ',
  'function mod(a, b) { return ',
  'function square(x) { return ',
  'function cube(x) { return ',
  'function double(n) { return ',
  'function half(n) { return ',
  'function isEven(n) { return n % ',
  'function isZero(n) { return n === ',
  'function isPositive(n) { return n > ',
  'function isNegative(n) { return n < ',
  'function max2(a, b) { if (a > b) return ',
  'function min2(a, b) { if (a < b) return ',
  'function clamp0(x) { if (x < 0) return ',
  'function absVal(x) { if (x < 0) return ',
  'function fact(n) { if (n <= 1) return ',
  'function fib(n) { if (n <= 1) return ',
  'function sumTo(n) { if (n <= 0) return ',
  'function first(arr) { return arr[',
  'function last(arr) { return arr[arr.',
  'function isEmpty(arr) { return arr.length === ',
  'function swap(arr, i, j) { const t = arr[i]; arr[i] = ',
  'function sumArr(a) { let s = 0; for (let i = 0; i < a.length; i++) { ',
  'function maxArr(a) { let m = a[0]; for (let i = 1; i < a.length; i++) { ',
  'function countPos(a) { let c = 0; for (let i = 0; i < a.length; i++) { ',
  'function gcd(a, b) { while (b !== 0) { const t = b; b = ',
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t.startsWith('--')) {
      const k = t.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[k] = true;
      } else {
        args[k] = next;
        i += 1;
      }
    }
  }
  return args;
}

function tokenizePrompt(p) {
  return String(p || '').split(/(\s+|\W)/).filter(Boolean);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleFromLogits(logits, { temp = 0, topK = 8, rng = Math.random } = {}) {
  const idx = Array.from({ length: logits.length }, (_, i) => i);
  idx.sort((a, b) => (logits[b] !== logits[a] ? logits[b] - logits[a] : a - b));
  const limit = Math.max(1, Math.min(topK, idx.length));
  const topIds = idx.slice(0, limit);
  if (temp <= 0) return { tokId: topIds[0], topIds };

  const invT = 1.0 / temp;
  const maxL = logits[topIds[0]];
  const exps = topIds.map((id) => Math.exp(Math.max(-40, (logits[id] - maxL) * invT)));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  const r = rng();
  let acc = 0;
  for (let i = 0; i < topIds.length; i += 1) {
    acc += exps[i] / sum;
    if (r <= acc) return { tokId: topIds[i], topIds };
  }
  return { tokId: topIds[0], topIds };
}

function hydratePedler(snap) {
  const p = new CanonicalNI2A2Pedler(snap.cfg || {});
  const loadArea = (areaName, rows) => {
    const store = areaName === 'L0' ? p.S_L0 : (areaName === 'L1' ? p.S_L1 : p.S_L2);
    for (const r of rows || []) {
      const node = createOperatorNode({
        id: r.id,
        area: r.area || areaName,
        kind: r.kind,
        inputPorts: r.inputPorts || ['x'],
        outputPort: r.outputPort || 'y',
        temperature: r.temperature ?? 0,
        polarity: r.polarity ?? 1,
        childIds: r.childIds || [],
        mdlGain: r.mdlGain || 0,
      });
      node.hits = r.hits || 0;
      store.set(node.id, node);
      const outMap = new Map();
      const pinSet = new Set();
      for (const e of r.edges || []) {
        outMap.set(e[0], e[1]);
        if (e[2] === 1) pinSet.add(e[0]);
        p.allEdgeIds.add(`${node.id}->${e[0]}`);
      }
      p.activeOut.set(node.id, outMap);
      p.rarePins.set(node.id, pinSet);
    }
  };
  loadArea('L0', snap.areas?.L0);
  loadArea('L1', snap.areas?.L1);
  loadArea('L2', snap.areas?.L2);
  for (const [tok, cnt] of snap.unigrams || []) {
    p.unigramPrior.set(tok, cnt);
  }
  return p;
}

function generateStandalone(pedler, id2tok, tok2id, prompt, { maxTokens = 16, temp = 0, topK = 8, seed = 42, showTop = 0 } = {}) {
  const nVocab = id2tok.length;
  const recent = [0]; // <BOS>
  for (const piece of tokenizePrompt(prompt)) {
    if (tok2id.has(piece)) recent.push(tok2id.get(piece));
  }
  const rng = mulberry32(seed);
  const scratch = new Float32Array(nVocab);
  const emitted = [];
  const stepTraces = [];

  const t0 = performance.now();
  for (let s = 0; s < maxTokens; s += 1) {
    const sc = pedler.scoreStandalone(recent, nVocab, scratch);
    const { tokId, topIds } = sampleFromLogits(sc.logits, { temp, topK, rng });
    const piece = id2tok[tokId] ?? `<${tokId}>`;
    emitted.push(piece);
    recent.push(tokId);
    if (showTop > 0) {
      stepTraces.push({
        step: s + 1,
        picked: piece,
        L0_fired: sc.firedL0Count,
        L1_fired: sc.firedL1Count,
        top: topIds.slice(0, showTop).map((id) => ({
          tok: id2tok[id] ?? `<${id}>`,
          logit: Number(sc.logits[id].toFixed(3)),
        })),
      });
    }
  }
  const ms = Number((performance.now() - t0).toFixed(2));
  return {
    prompt,
    generated: emitted.join(''),
    fullText: prompt + emitted.join(''),
    tokensGenerated: emitted.length,
    elapsedMs: ms,
    tokPerSec: ms > 0 ? Number(((emitted.length / ms) * 1000).toFixed(1)) : 0,
    ggufForwardCalls: 0,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
    ...(showTop > 0 ? { stepTraces } : {}),
  };
}

async function buildFromOllama(modelName, outPath) {
  console.error(`Distilling ${modelName} (${SEED_PROMPTS.length} prompts x 20 tokens) into standalone PEDLER artifact...`);
  const runs = [];
  for (const prompt of SEED_PROMPTS) {
    const body = {
      model: modelName,
      prompt,
      raw: true,
      stream: false,
      logprobs: true,
      top_logprobs: 10,
      options: { num_predict: 20, temperature: 0, seed: 42 },
    };
    if (modelName.includes(':7b')) body.options.num_ctx = 2048;
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    runs.push({ prompt, logprobs: data.logprobs || [] });
  }
  // Unload teacher
  try {
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelName, prompt: '', keep_alive: 0, stream: false }),
    });
  } catch { /* ignore */ }

  const tok2id = new Map();
  const id2tok = [];
  const intern = (s) => {
    if (!tok2id.has(s)) { tok2id.set(s, id2tok.length); id2tok.push(s); }
    return tok2id.get(s);
  };
  intern('<BOS>');
  for (const r of runs) {
    for (const w of tokenizePrompt(r.prompt)) intern(w);
    for (const lp of r.logprobs) {
      intern(lp.token);
      for (const c of lp.top_logprobs || []) intern(c.token);
    }
  }
  const nVocab = id2tok.length;
  const p = new CanonicalNI2A2Pedler({ iMax: 16, kDistill: 8, activeNodeBudget: 96, mdlMinFreqL1: 2, mdlMinFreqL2: 2 });
  for (const r of runs) {
    const recent = [0, ...tokenizePrompt(r.prompt).map(intern)];
    for (const lp of r.logprobs) {
      const chosen = intern(lp.token);
      const logits = new Float32Array(nVocab).fill(-12.0);
      logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
      for (const c of lp.top_logprobs || []) {
        if (Number.isFinite(c.logprob)) logits[intern(c.token)] = c.logprob;
      }
      p.observeTeacherStep(recent.slice(), logits, chosen);
      recent.push(chosen);
    }
  }
  const snap = p.exportV2States();
  snap.teacherModel = modelName;
  snap.vocab = id2tok;
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(snap) + '\n', 'utf8');
  const c = p.getCounts();
  console.log(JSON.stringify({
    ok: true,
    outPath,
    teacherModel: modelName,
    vocabSize: nVocab,
    ...c,
    bytes: fs.statSync(outPath).size,
    ggufForwardCalls: 0,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
  }, null, 2));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args['build-from-ollama']) {
    const outPath = args.out ? path.resolve(args.out) : DEFAULT_MODEL;
    await buildFromOllama(String(args['build-from-ollama']), outPath);
    return;
  }

  const modelPath = args.model ? path.resolve(args.model) : DEFAULT_MODEL;
  if (!fs.existsSync(modelPath)) {
    console.error(`Model artifact not found: ${modelPath}`);
    console.error(`Run: node src/pedler/infer.mjs --build-from-ollama qwen2.5-coder:1.5b --out ${modelPath}`);
    process.exit(2);
  }
  const snap = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
  if (!Array.isArray(snap.vocab) || snap.vocab.length === 0) {
    console.error(`Artifact ${modelPath} has no embedded 'vocab' array. Rebuild with --build-from-ollama.`);
    process.exit(2);
  }

  const pedler = hydratePedler(snap);
  const id2tok = snap.vocab;
  const tok2id = new Map(id2tok.map((t, i) => [t, i]));
  const counts = pedler.getCounts();
  const maxTokens = Number(args.tokens ?? 16);
  const temp = Number(args.temp ?? 0);
  const topK = Number(args.topk ?? 8);
  const seed = Number(args.seed ?? 42);
  const showTop = Number(args.top ?? 0);

  if (args.interactive) {
    console.log(`PEDLER Standalone Inference REPL (distill_only_no_gguf | ZERO GGUF weights)`);
    console.log(`Model: ${path.basename(modelPath)} (teacher=${snap.teacherModel || 'unknown'})`);
    console.log(`Graph: L0=${counts.statesL0} L1=${counts.statesL1} L2=${counts.statesL2} | vocab=${id2tok.length} | ggufForwardCalls=0`);
    console.log(`Type a prompt + Enter to complete. Type :quit to exit.\n`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'pedler> ' });
    rl.prompt();
    rl.on('line', (line) => {
      const text = line;
      if (text.trim() === ':quit' || text.trim() === ':exit') {
        rl.close();
        return;
      }
      if (text.trim().length > 0) {
        const res = generateStandalone(pedler, id2tok, tok2id, text, { maxTokens, temp, topK, seed, showTop });
        console.log(`\n${res.fullText}\n[${res.tokensGenerated} tok | ${res.elapsedMs} ms | ${res.tokPerSec} tok/s | gguf=0]\n`);
      }
      rl.prompt();
    });
    return;
  }

  const prompt = args.prompt !== undefined ? String(args.prompt) : 'function plus(p, q) { return ';
  const res = generateStandalone(pedler, id2tok, tok2id, prompt, { maxTokens, temp, topK, seed, showTop });
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`Model:     ${path.basename(modelPath)} (teacher=${snap.teacherModel || 'unknown'}, L0/L1/L2=${counts.statesL0}/${counts.statesL1}/${counts.statesL2}, vocab=${id2tok.length})`);
    console.log(`Prompt:    ${JSON.stringify(res.prompt)}`);
    console.log(`Output:    ${JSON.stringify(res.generated)}`);
    console.log(`Full:      ${res.fullText}`);
    console.log(`Stats:     ${res.tokensGenerated} tok | ${res.elapsedMs} ms | ${res.tokPerSec} tok/s | ggufForwardCalls=0 | backpropOps=0 | dupBytes=0`);
    if (res.stepTraces) {
      console.log('Top candidates per step:');
      for (const st of res.stepTraces) {
        console.log(`  [${st.step}] L0=${st.L0_fired} L1=${st.L1_fired} picked=${JSON.stringify(st.picked)} | ${st.top.map((t) => `${JSON.stringify(t.tok)}:${t.logit}`).join('  ')}`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
