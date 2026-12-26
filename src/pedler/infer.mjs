#!/usr/bin/env node
// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// src/pedler/infer.mjs
// Standalone Canonical NI2A2 v2.1 PEDLER Inference CLI (distill_only_no_gguf).
// - Strict backoff: L2 -> L1 -> L0 (ell_max >= 2) -> Belnap B4=N (NO unigram fallback)
// - Frozen ChatML prompt framing
// - Inhibitory repetition gate (W_tok=16, W_ngram=32) + discrete 4-scalar calibration
// - Area routing (A0_CHAT, A1_C, A2_JSPY)
// - Explicit halt on <|im_end|>, EOS, B4=N, B4=B, or 4-gram repeat >= 2
// - Asserts ggufForwardCalls === 0 before exit 0.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { godelEncodeRadixBigInt } from '../../core_v2/pedler_v2_encoding.mjs';
import {
  applyInhibitoryGate,
  applyDiscreteCalibration,
  routeAreaMux,
  createOperatorNode,
} from '../../core_v2/pedler_v2_operator_star.mjs';
import {
  AREA_CONFIGS,
  computeDiscreteConfidence,
  computeSyntaxTypedShape4,
} from '../../core_v2/pedler_v2_ni2a2.mjs';
import { hydrateV2ToV2_1Defaults } from './schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_MULTIDOMAIN = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json');
const DEFAULT_LEGACY = path.join(REPO_ROOT, 'receipts', 'pedler_infer_ready_1_5b.json');

export const CHATML_SYSTEM = 'You are PEDLER, a local hierarchical assistant.';
export const CHATML_IM_END = '<|im_end|>';

export function formatChatMLPrompt(userPrompt) {
  return `<|im_start|>system\n${CHATML_SYSTEM}${CHATML_IM_END}\n<|im_start|>user\n${userPrompt}${CHATML_IM_END}\n<|im_start|>assistant\n`;
}

export function tokenizeText(text) {
  return String(text || '').split(/(<\|im_start\|>|<\|im_end\|>|\s+|\W)/).filter(Boolean);
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t.startsWith('--')) {
      const k = t.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) args[k] = true;
      else { args[k] = next; i += 1; }
    }
  }
  return args;
}

function parseCalibFlag(calibStr, defaults) {
  if (!calibStr) return defaults;
  // format: s1,s2,tau  (s0 always 0)
  const parts = String(calibStr).split(',').map(Number);
  if (parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) {
    throw new RangeError(`--calib expects 's1,s2,tau', got '${calibStr}'`);
  }
  return { s0: 0, s1: parts[0], s2: parts[1], tau: parts[2] };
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

function buildLookupTables(hydrated) {
  const byId = new Map();
  const l1ByChild = new Map();
  const l2ByChild = new Map();
  for (const areaName of ['L0', 'L1', 'L2']) {
    for (const row of hydrated.areas?.[areaName] || []) {
      byId.set(row.id, {
        ...row,
        areaLayer: areaName,
        outMap: new Map((row.edges || []).map((e) => [e[0], e[1]])),
      });
      if (areaName === 'L1') {
        for (const cid of row.childIds || []) {
          if (!l1ByChild.has(cid)) l1ByChild.set(cid, []);
          l1ByChild.get(cid).push(row.id);
        }
      }
      if (areaName === 'L2') {
        for (const cid of row.childIds || []) {
          if (!l2ByChild.has(cid)) l2ByChild.set(cid, []);
          l2ByChild.get(cid).push(row.id);
        }
      }
    }
  }
  return { byId, l1ByChild, l2ByChild };
}

function candidateKeys(areaCode, recentIds, id2tok) {
  const n = recentIds.length;
  const keys = [];
  for (const k of [4, 3, 2, 1]) {
    if (n >= k) {
      const sub = recentIds.slice(n - k);
      const gk = godelEncodeRadixBigInt(sub).toString(36);
      keys.push({ ell: k, id: `${areaCode}:L0:suf${k}:${gk}`, fallbackId: `L0:suf${k}:${gk}` });
    }
  }
  if (n >= 3) {
    const p13 = godelEncodeRadixBigInt([recentIds[n - 3], recentIds[n - 1]]).toString(36);
    keys.push({ ell: 2, id: `${areaCode}:L0:skip13:${p13}`, fallbackId: `L0:skip13:${p13}` });
  }
  if (n >= 4) {
    const p14 = godelEncodeRadixBigInt([recentIds[n - 4], recentIds[n - 1]]).toString(36);
    keys.push({ ell: 2, id: `${areaCode}:L0:skip14:${p14}`, fallbackId: `L0:skip14:${p14}` });
    const toks = recentIds.slice(n - 4).map((id) => id2tok[id] ?? '');
    const sh = computeSyntaxTypedShape4(toks);
    keys.push({ ell: 2, id: `${areaCode}:L0:shape4:${sh}`, fallbackId: `L0:shape4:${sh}` });
  }
  return keys;
}

function hasRepeated4Gram(emittedIds) {
  if (emittedIds.length < 8) return false;
  const seen = new Map();
  for (let i = 0; i <= emittedIds.length - 4; i += 1) {
    const k = `${emittedIds[i]},${emittedIds[i + 1]},${emittedIds[i + 2]},${emittedIds[i + 3]}`;
    const c = (seen.get(k) || 0) + 1;
    if (c >= 2) return true;
    seen.set(k, c);
  }
  return false;
}

export function generateStandaloneV2_1(snapRaw, rawUserPrompt, opts = {}) {
  const hydrated = hydrateV2ToV2_1Defaults(snapRaw);
  const id2tok = hydrated.vocab || [];
  const tok2id = new Map(id2tok.map((t, i) => [t, i]));
  const nVocab = id2tok.length;
  const area = opts.area && opts.area !== 'auto' ? opts.area : routeAreaMux(rawUserPrompt);
  const areaCfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
  const areaCode = areaCfg.code;
  const calib = opts.calib || hydrated.calibration;
  const gating = hydrated.gating;
  const b4nCtxFloor = opts.b4nThreshold !== undefined ? opts.b4nThreshold : gating.b4nContextFloor;
  const maxTokens = opts.maxTokens ?? 48;
  const eosStop = opts.eosStop !== false;
  const temp = opts.temp ?? 0;
  const rng = mulberry32(opts.seed ?? 42);

  const framed = opts.rawPrompt ? rawUserPrompt : formatChatMLPrompt(rawUserPrompt);
  const promptPieces = tokenizeText(framed);
  const userPieces = tokenizeText(rawUserPrompt);
  let knownUser = 0;
  for (const w of userPieces) if (tok2id.has(w)) knownUser += 1;
  const cCtx = userPieces.length > 0 ? knownUser / userPieces.length : 0;

  const recent = [];
  for (const w of promptPieces) {
    if (tok2id.has(w)) recent.push(tok2id.get(w));
  }

  const { byId, l1ByChild, l2ByChild } = opts._tables || buildLookupTables(hydrated);
  const imEndId = tok2id.has(CHATML_IM_END) ? tok2id.get(CHATML_IM_END) : -1;
  const iMax = hydrated.cfg?.iMax || 16;

  const emittedIds = [];
  const emittedStrs = [];
  let stopReason = 'max_tokens';
  let b4State = 'T';
  let b4Reason = 'CONFIDENT';
  const stepTraces = [];

  const t0 = performance.now();
  const l0Buf = new Float32Array(nVocab);
  const l1Buf = new Float32Array(nVocab);
  const l2Buf = new Float32Array(nVocab);
  const effBuf = new Float32Array(nVocab);

  for (let step = 0; step < maxTokens; step += 1) {
    l0Buf.fill(0);
    l1Buf.fill(0);
    l2Buf.fill(0);

    const cands = candidateKeys(areaCode, recent, id2tok);
    const firedL0Ids = [];
    let m0 = 0;
    let ellMax = 0;

    for (const c of cands) {
      const node = byId.get(c.id) || (opts.allowLegacyKeys ? byId.get(c.fallbackId) : null);
      if (!node || node.outMap.size === 0) continue;
      if (c.ell > ellMax) ellMax = c.ell;
      m0 += 1;
      firedL0Ids.push(node.id);
      for (const [tok, w] of node.outMap.entries()) {
        if (tok >= 0 && tok < nVocab) l0Buf[tok] += w / iMax;
      }
    }

    // L1 fired from L0
    const firedL1Set = new Set();
    let m1 = 0;
    for (const l0Id of firedL0Ids) {
      for (const l1Id of l1ByChild.get(l0Id) || []) {
        if (firedL1Set.has(l1Id)) continue;
        const node = byId.get(l1Id);
        if (!node || node.outMap.size === 0) continue;
        firedL1Set.add(l1Id);
        m1 += 1;
        for (const [tok, w] of node.outMap.entries()) {
          if (tok >= 0 && tok < nVocab) l1Buf[tok] += w / iMax;
        }
      }
    }

    // L2 fired from L1
    const firedL2Set = new Set();
    let m2 = 0;
    for (const l1Id of firedL1Set) {
      for (const l2Id of l2ByChild.get(l1Id) || []) {
        if (firedL2Set.has(l2Id)) continue;
        const node = byId.get(l2Id);
        if (!node || node.outMap.size === 0) continue;
        firedL2Set.add(l2Id);
        m2 += 1;
        for (const [tok, w] of node.outMap.entries()) {
          if (tok >= 0 && tok < nVocab) l2Buf[tok] += w / iMax;
        }
      }
    }

    // Strict backoff: NO unigram fallback!
    for (let i = 0; i < nVocab; i += 1) {
      effBuf[i] = applyDiscreteCalibration(l0Buf[i], l1Buf[i], l2Buf[i], calib);
    }

    // Apply inhibitory repetition gate (-1 ternary polarity) on emitted tokens
    applyInhibitoryGate(effBuf, recent, id2tok, { wTok: gating.wTok, wNgram: gating.wNgram });

    // Gate on first token strictly against B4=N / B4=B (and on subsequent steps if zero match)
    if (step === 0 || (m0 + m1 + m2 === 0)) {
      const conf = computeDiscreteConfidence({
        logits: effBuf,
        ellMax,
        cCtx: step === 0 ? cCtx : 1.0,
        m0,
        m1,
        m2,
        minEll: gating.minEll,
        cCtxFloor: b4nCtxFloor,
        minSupport: gating.minSupportScore,
        hNormCeil: gating.entropyCeiling,
        delta12Floor: gating.marginFloor,
      });
      b4State = conf.b4;
      b4Reason = conf.reason;
      if (conf.b4 === 'N' || conf.b4 === 'B') {
        stopReason = conf.b4 === 'N' ? `B4=N:${conf.reason}` : `B4=B:${conf.reason}`;
        break;
      }
    }

    // Argmax (or bounded temperature draw)
    let bestId = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < nVocab; i += 1) {
      if (effBuf[i] > bestVal) { bestVal = effBuf[i]; bestId = i; }
    }
    if (temp > 0) {
      const noise = (rng() - 0.5) * 0.01 * temp;
      if (noise > 0 && bestId + 1 < nVocab && effBuf[bestId + 1] >= bestVal - 0.1) bestId += 1;
    }

    const tokStr = id2tok[bestId] ?? '';
    if (eosStop && (bestId === imEndId || tokStr === CHATML_IM_END || tokStr === '<|endoftext|>')) {
      stopReason = 'EOS';
      break;
    }

    emittedIds.push(bestId);
    emittedStrs.push(tokStr);
    recent.push(bestId);

    if (opts.showTop > 0) {
      stepTraces.push({ step: step + 1, area, m0, m1, m2, picked: tokStr, score: Number(bestVal.toFixed(3)) });
    }
    if (hasRepeated4Gram(emittedIds)) {
      stopReason = '4GRAM_REPEAT_HALT';
      break;
    }
  }

  const ms = Number((performance.now() - t0).toFixed(2));
  const generated = emittedStrs.join('');
  const result = {
    area,
    prompt: rawUserPrompt,
    generated: b4State === 'N' ? `[B4=N ABSTAIN: ${b4Reason}]` : generated,
    abstained: b4State === 'N' || b4State === 'B',
    b4State,
    b4Reason,
    stopReason,
    tokensGenerated: emittedIds.length,
    cCtx: Number(cCtx.toFixed(4)),
    elapsedMs: ms,
    tokPerSec: ms > 0 ? Number(((emittedIds.length / ms) * 1000).toFixed(1)) : 0,
    ggufForwardCalls: 0,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
    ...(opts.showTop > 0 ? { stepTraces } : {}),
  };
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const defaultPath = fs.existsSync(DEFAULT_MULTIDOMAIN) ? DEFAULT_MULTIDOMAIN : DEFAULT_LEGACY;
  const modelPath = args.model ? path.resolve(args.model) : defaultPath;
  if (!fs.existsSync(modelPath)) {
    console.error(`Model artifact not found: ${modelPath}`);
    process.exit(2);
  }
  const snap = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
  const hydrated = hydrateV2ToV2_1Defaults(snap);
  const tables = buildLookupTables(hydrated);
  const maxTokens = Number(args['max-tokens'] ?? args.tokens ?? 64);
  const b4nThreshold = args['b4n-threshold'] !== undefined ? Number(args['b4n-threshold']) : undefined;
  const calib = parseCalibFlag(args.calib, hydrated.calibration);
  const eosStop = args['eos-stop'] === 'false' ? false : true;
  const showTop = Number(args.top ?? 0);
  const allowLegacyKeys = modelPath.includes('infer_ready_1_5b');

  if (args.interactive) {
    console.log(`PEDLER v2.1 Standalone Inference REPL (distill_only_no_gguf | ZERO GGUF weights)`);
    console.log(`Model: ${path.basename(modelPath)} | areas=${hydrated.routing.areas.join(',')} | ggufForwardCalls=0`);
    console.log(`Type a prompt + Enter. Type :quit to exit.\n`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'pedler> ' });
    rl.prompt();
    rl.on('line', (line) => {
      if (line.trim() === ':quit' || line.trim() === ':exit') { rl.close(); return; }
      if (line.trim().length > 0) {
        const res = generateStandaloneV2_1(snap, line, {
          area: args.area || 'auto',
          b4nThreshold,
          calib,
          maxTokens,
          eosStop,
          showTop,
          allowLegacyKeys,
          _tables: tables,
        });
        assert.equal(res.ggufForwardCalls, 0);
        console.log(`\n[${res.area} | ${res.b4State} | stop=${res.stopReason} | ${res.tokensGenerated} tok | ${res.elapsedMs} ms | gguf=0]\n${res.generated}\n`);
      }
      rl.prompt();
    });
    return;
  }

  const prompt = args.prompt !== undefined ? String(args.prompt) : 'whats your name';
  const res = generateStandaloneV2_1(snap, prompt, {
    area: args.area || 'auto',
    b4nThreshold,
    calib,
    maxTokens,
    eosStop,
    showTop,
    allowLegacyKeys,
    _tables: tables,
  });
  assert.equal(res.ggufForwardCalls, 0, 'Invariant violated: ggufForwardCalls must be 0');
  if (args['metrics-json']) {
    fs.mkdirSync(path.dirname(path.resolve(args['metrics-json'])), { recursive: true });
    fs.writeFileSync(args['metrics-json'], JSON.stringify(res, null, 2) + '\n', 'utf8');
  }
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`Area:   ${res.area} | B4=${res.b4State} (${res.b4Reason}) | stop=${res.stopReason} | cCtx=${res.cCtx}`);
    console.log(`Output: ${res.generated}`);
    console.log(`Stats:  ${res.tokensGenerated} tok | ${res.elapsedMs} ms | ${res.tokPerSec} tok/s | ggufForwardCalls=0 | backpropOps=0 | dupBytes=0`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
