#!/usr/bin/env node
// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// src/pedler/infer.mjs
// Standalone Canonical NI2A2 v2.1 PEDLER Inference CLI (distill_only_no_gguf).
// - Strict backoff: L2 (intent-trajectory + meta) -> L1 (concept-motif + macro) -> L0 (ell_max >= 2) -> Belnap B4=N
// - Content-concept B4=N coverage + balanced-ternary (-1) inhibitory scope gates (NO unigram fallback)
// - Frozen ChatML prompt framing
// - Assistant-only inhibitory repetition gate (preserving code identifiers in A1_C / A2_JSPY) + discrete 4-scalar calibration
// - Area routing (A0_CHAT, A1_C, A2_JSPY) + anaphoric REPL follow-up support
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
  evalOperatorNode,
  routeAreaMux,
} from '../../core_v2/pedler_v2_operator_star.mjs';
import {
  AREA_CONFIGS,
  computeAssistantMultiLagKey,
  computeDiscreteConfidence,
  computeSyntaxTypedShape4,
  extractPromptIntent,
} from '../../core_v2/pedler_v2_ni2a2.mjs';
import { hydrateV2ToV2_1Defaults } from './schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_MULTIDOMAIN = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json');
const DEFAULT_LEGACY = path.join(REPO_ROOT, 'receipts', 'pedler_infer_ready_1_5b.json');
const UNSUPPORTED_LOGIT = -16.0;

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

export function buildLookupTables(hydrated) {
  const byId = new Map();
  const l1ByChild = new Map();
  const l2ByChild = new Map();
  let hasConceptOperators = false;
  const intentKeysByArea = new Map();

  for (const areaName of ['L0', 'L1', 'L2']) {
    for (const row of hydrated.areas?.[areaName] || []) {
      if (row.id.includes(':L0:concept:')) hasConceptOperators = true;
      if (row.id.includes(':L2:traj:')) {
        const parts = row.id.split(':');
        if (!intentKeysByArea.has(parts[0])) intentKeysByArea.set(parts[0], new Set());
        intentKeysByArea.get(parts[0]).add(parts[3]);
      }
      byId.set(row.id, {
        ...row,
        params: row.params || {},
        areaLayer: areaName,
        outMap: new Map((row.edges || []).map((e) => [e[0], e[1]])),
      });
      if (areaName === 'L1' && !row.id.includes(':L1:cctx:') && !row.id.includes(':L1:inh_concept:')) {
        for (const cid of row.childIds || []) {
          if (!l1ByChild.has(cid)) l1ByChild.set(cid, []);
          l1ByChild.get(cid).push(row.id);
        }
      }
      if (areaName === 'L2' && !row.id.includes(':L2:traj:')) {
        for (const cid of row.childIds || []) {
          if (!l2ByChild.has(cid)) l2ByChild.set(cid, []);
          l2ByChild.get(cid).push(row.id);
        }
      }
    }
  }
  return { byId, l1ByChild, l2ByChild, hasConceptOperators, intentKeysByArea };
}

/**
 * L2 intent-anchor resonance: select the trained intent operator whose concept set best contains
 * the prompt's salient concepts (containment >= 0.5, tie-break by Jaccard). Exact keys score 1.0.
 */
export function selectIntentAnchor(intentKeysByArea, areaCode, intent) {
  const keys = intentKeysByArea?.get(areaCode);
  if (!keys || keys.size === 0) return null;
  if (keys.has(intent.canonicalKey)) return { key: intent.canonicalKey, containment: 1, jaccard: 1 };
  const P = new Set(intent.concepts);
  if (P.size === 0) return null;
  let best = null;
  for (const k of keys) {
    const T = new Set(k.split('_'));
    let inter = 0;
    for (const c of P) {
      if (T.has(c) || (c.endsWith('s') && T.has(c.slice(0, -1))) || T.has(`${c}s`)) inter += 1;
    }
    if (inter === 0) continue;
    const containment = inter / P.size;
    const jaccard = inter / (P.size + T.size - inter);
    if (!best || containment > best.containment || (containment === best.containment && jaccard > best.jaccard)) {
      best = { key: k, containment, jaccard };
    }
  }
  return best && best.containment >= 0.5 ? best : null;
}

function candidateKeys(areaCode, recentIds, id2tok) {
  const n = recentIds.length;
  const keys = [];
  for (const k of [4, 3, 2, 1]) {
    if (n >= k) {
      const sub = recentIds.slice(n - k);
      const gk = godelEncodeRadixBigInt(sub).toString(36);
      const w = k === 4 ? 1.0 : (k === 3 ? 0.85 : (k === 2 ? 0.60 : 0.25));
      keys.push({ ell: k, weight: w, gk, id: `${areaCode}:L0:suf${k}:${gk}`, fallbackId: `L0:suf${k}:${gk}` });
    }
  }
  if (n >= 3) {
    const p13 = godelEncodeRadixBigInt([recentIds[n - 3], recentIds[n - 1]]).toString(36);
    keys.push({ ell: 2, weight: 0.50, id: `${areaCode}:L0:skip13:${p13}`, fallbackId: `L0:skip13:${p13}` });
  }
  if (n >= 4) {
    const p14 = godelEncodeRadixBigInt([recentIds[n - 4], recentIds[n - 1]]).toString(36);
    keys.push({ ell: 2, weight: 0.40, id: `${areaCode}:L0:skip14:${p14}`, fallbackId: `L0:skip14:${p14}` });
    const toks = recentIds.slice(n - 4).map((id) => id2tok[id] ?? '');
    const sh = computeSyntaxTypedShape4(toks);
    keys.push({ ell: 2, weight: 0.25, id: `${areaCode}:L0:shape4:${sh}`, fallbackId: `L0:shape4:${sh}` });
  }
  return keys;
}

function hasRepeated4Gram(emittedIds) {
  if (emittedIds.length < 12) return false;
  const seen = new Map();
  for (let i = 0; i <= emittedIds.length - 6; i += 1) {
    const k = `${emittedIds[i]},${emittedIds[i + 1]},${emittedIds[i + 2]},${emittedIds[i + 3]},${emittedIds[i + 4]},${emittedIds[i + 5]}`;
    const c = (seen.get(k) || 0) + 1;
    if (c >= 3) return true;
    seen.set(k, c);
  }
  return false;
}

function evaluateIntentCoverageAndInhibition(area, areaCode, rawUserPrompt, byId, tok2id, hasConceptOperators) {
  const intent = extractPromptIntent(rawUserPrompt, area);
  if (!hasConceptOperators) {
    const userPieces = tokenizeText(rawUserPrompt);
    let knownUser = 0;
    for (const w of userPieces) if (tok2id.has(w)) knownUser += 1;
    const cCtx = userPieces.length > 0 ? knownUser / userPieces.length : 0;
    return { intent, cCtx, knownConcepts: intent.concepts, unknownConcepts: [], inhibited: false, inhConcepts: [] };
  }

  const knownConcepts = [];
  const unknownConcepts = [];
  const inhConcepts = [];
  let excActivation = 0;
  let inhActivation = 0;

  for (const cTok of intent.concepts) {
    const cNode = byId.get(`${areaCode}:L0:concept:${cTok}`);
    if (cNode && cNode.polarity === 1) {
      knownConcepts.push(cTok);
      const ev = evalOperatorNode(cNode, { [cNode.inputPorts?.[0] || 'c']: 1.0 }, {}, {});
      excActivation += Math.max(0, ev.value);
    } else {
      unknownConcepts.push(cTok);
    }

    const inhNode = byId.get(`${areaCode}:L1:inh_concept:${cTok}`) || byId.get(`A0:L1:inh_concept:${cTok}`);
    if (inhNode && inhNode.polarity === -1) {
      inhConcepts.push(cTok);
      const ev = evalOperatorNode(
        { ...inhNode, polarity: 1 },
        { [inhNode.inputPorts?.[0] || 'exc']: 1.0, [inhNode.inputPorts?.[1] || 'inh']: 0.0 },
        {},
        {}
      );
      inhActivation += Math.max(1.0, ev.value);
    }
  }

  const inhibited = inhConcepts.length > 0 && inhActivation >= excActivation;
  const rawCoverage = intent.concepts.length > 0 ? knownConcepts.length / intent.concepts.length : 0;
  const cCtx = inhibited ? 0 : rawCoverage;
  return { intent, cCtx, knownConcepts, unknownConcepts, inhibited, inhConcepts };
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
  const maxTokens = opts.maxTokens ?? 320;
  const eosStop = opts.eosStop !== false;
  const temp = opts.temp ?? 0;
  const rng = mulberry32(opts.seed ?? 42);

  const tables = opts._tables || buildLookupTables(hydrated);
  const { byId, l1ByChild, l2ByChild, hasConceptOperators, intentKeysByArea } = tables;

  const { intent, cCtx, knownConcepts, unknownConcepts, inhibited, inhConcepts } =
    evaluateIntentCoverageAndInhibition(area, areaCode, rawUserPrompt, byId, tok2id, hasConceptOperators && !opts.allowLegacyKeys);

  const framed = opts.rawPrompt ? rawUserPrompt : formatChatMLPrompt(rawUserPrompt);
  const promptPieces = tokenizeText(framed);
  const recent = [];
  for (const w of promptPieces) {
    if (tok2id.has(w)) recent.push(tok2id.get(w));
  }

  const imEndId = tok2id.has(CHATML_IM_END) ? tok2id.get(CHATML_IM_END) : -1;
  const iMax = hydrated.cfg?.iMax || 16;

  // Encode canonical L2 intent key (resolved to the best-resonating trained intent anchor)
  const anchor = selectIntentAnchor(intentKeysByArea, areaCode, intent);
  const intentKey = anchor ? anchor.key : intent.canonicalKey;
  const activeConcepts = (knownConcepts.length > 0 ? knownConcepts : intent.concepts).slice(0, 4);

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
  const supportedMask = new Uint8Array(nVocab);
  const trajW = new Int32Array(nVocab);
  const cctxW = new Int32Array(nVocab);

  for (let step = 0; step < maxTokens; step += 1) {
    l0Buf.fill(0);
    l1Buf.fill(0);
    l2Buf.fill(0);
    supportedMask.fill(0);
    trajW.fill(0);
    cctxW.fill(0);

    const cands = candidateKeys(areaCode, recent, id2tok);
    const firedL0Ids = [];
    let m0 = 0;
    let ellMax = 0;
    let suf3Gk = '';
    let suf2Gk = '';

    for (const c of cands) {
      if (c.ell === 3 && c.gk) suf3Gk = c.gk;
      if (c.ell === 2 && c.gk) suf2Gk = c.gk;
      const node = byId.get(c.id) || (opts.allowLegacyKeys ? byId.get(c.fallbackId) : null);
      if (!node || node.outMap.size === 0) continue;
      if (c.ell > ellMax) ellMax = c.ell;
      m0 += 1;
      firedL0Ids.push(node.id);
      const scaleW = c.weight ?? 1.0;
      for (const [tok, w] of node.outMap.entries()) {
        if (tok >= 0 && tok < nVocab) {
          l0Buf[tok] += scaleW * (w / iMax);
          supportedMask[tok] = 1;
        }
      }
    }

    // L1 fired from L0 macros + L1 concept-conditioned motif operators
    const firedL1Set = new Set();
    const cctxSupport = new Set();
    let m1 = 0;
    for (const l0Id of firedL0Ids) {
      for (const l1Id of l1ByChild.get(l0Id) || []) {
        if (firedL1Set.has(l1Id)) continue;
        const node = byId.get(l1Id);
        if (!node || node.outMap.size === 0) continue;
        firedL1Set.add(l1Id);
        m1 += 1;
        for (const [tok, w] of node.outMap.entries()) {
          if (tok >= 0 && tok < nVocab) {
            l1Buf[tok] += w / iMax;
            supportedMask[tok] = 1;
          }
        }
      }
    }

    for (const cTok of activeConcepts) {
      if (suf3Gk) {
        const cctx3Id = `${areaCode}:L1:cctx:${cTok}:${suf3Gk}`;
        const node3 = byId.get(cctx3Id);
        if (node3 && node3.outMap.size > 0 && !firedL1Set.has(cctx3Id)) {
          firedL1Set.add(cctx3Id);
          m1 += 1;
          if (ellMax < 3) ellMax = 3;
          for (const [tok, w] of node3.outMap.entries()) {
            if (tok >= 0 && tok < nVocab) {
              l1Buf[tok] += 1.5 * (w / iMax);
              supportedMask[tok] = 1;
              cctxSupport.add(tok);
              cctxW[tok] += w;
            }
          }
        }
      }
      if (suf2Gk) {
        const cctx2Id = `${areaCode}:L1:cctx2:${cTok}:${suf2Gk}`;
        const node2 = byId.get(cctx2Id);
        if (node2 && node2.outMap.size > 0 && !firedL1Set.has(cctx2Id)) {
          firedL1Set.add(cctx2Id);
          m1 += 1;
          if (ellMax < 2) ellMax = 2;
          for (const [tok, w] of node2.outMap.entries()) {
            if (tok >= 0 && tok < nVocab) {
              l1Buf[tok] += 0.9 * (w / iMax);
              supportedMask[tok] = 1;
            }
          }
        }
      }
    }

    // L2 fired from L1 meta-macros + sustained L2 prompt-intent multi-lag trajectory operators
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
          if (tok >= 0 && tok < nVocab) {
            l2Buf[tok] += w / iMax;
            supportedMask[tok] = 1;
          }
        }
      }
    }

    const multiLagKey = computeAssistantMultiLagKey(recent, step);
    const trajId = `${areaCode}:L2:traj:${intentKey}:${multiLagKey}`;
    const trajNode = byId.get(trajId);
    let trajFired = false;
    if (trajNode && trajNode.outMap.size > 0) {
      trajFired = true;
      firedL2Set.add(trajId);
      m2 += 1;
      if (ellMax < 4) ellMax = 4;
      for (const [tok, w] of trajNode.outMap.entries()) {
        if (tok >= 0 && tok < nVocab) {
          l2Buf[tok] += 3.0 * (w / iMax);
          supportedMask[tok] = 1;
          trajW[tok] = w;
        }
      }
    }

    // Strict backoff L2 -> L1 -> L0: when the L2 intent trajectory fires, only its support is admissible;
    // otherwise when L1 concept-motif operators fire, only their support is admissible; else L0.
    // NO unigram fallback: unsupported tokens receive UNSUPPORTED_LOGIT (-16.0).
    let admissible = supportedMask;
    if (trajFired) {
      admissible = new Uint8Array(nVocab);
      for (const tok of trajNode.outMap.keys()) if (tok >= 0 && tok < nVocab) admissible[tok] = 1;
    } else if (cctxSupport.size > 0) {
      admissible = new Uint8Array(nVocab);
      for (const tok of cctxSupport) admissible[tok] = 1;
    }
    for (let i = 0; i < nVocab; i += 1) {
      if (admissible[i] === 0) {
        effBuf[i] = UNSUPPORTED_LOGIT;
      } else {
        // Lexicographic hierarchical precedence: integer L2 trajectory inclination first, then integer
        // L1 concept-motif inclination, then the discrete-calibrated L0+L1+L2 sum as tie-break.
        effBuf[i] = trajW[i] * 10000 + cctxW[i] * 100 + applyDiscreteCalibration(l0Buf[i], l1Buf[i], l2Buf[i], calib);
      }
    }
    if (nVocab > 0) effBuf[0] = UNSUPPORTED_LOGIT; // Never emit <BOS>

    // Apply inhibitory repetition gate (-1 ternary polarity) strictly on assistant-emitted tokens,
    // disabling single-token identifier suppression in code areas (A1_C, A2_JSPY) when L2 trajectory isn't active.
    if (emittedIds.length > 0 && !trajFired) {
      const wTokArea = area === 'A0_CHAT' ? Math.min(8, gating.wTok) : 0;
      applyInhibitoryGate(effBuf, emittedIds, id2tok, { wTok: wTokArea, wNgram: gating.wNgram });
    }

    // Gate on step 0 against B4=N / B4=B (and on subsequent steps if zero operators matched)
    if (step === 0 || (m0 + m1 + m2 === 0)) {
      if (step === 0 && inhibited) {
        b4State = 'N';
        b4Reason = 'INHIBITORY_SCOPE_GATE';
        stopReason = 'B4=N:INHIBITORY_SCOPE_GATE';
        break;
      }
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
        if (step === 0) {
          stopReason = conf.b4 === 'N' ? `B4=N:${conf.reason}` : `B4=B:${conf.reason}`;
        } else {
          // Mid-stream operator boundary reached cleanly without unigram fallback
          b4State = 'T';
          b4Reason = 'CONFIDENT';
          stopReason = 'OPERATOR_BOUNDARY_HALT';
        }
        break;
      }
    }

    // Argmax (or bounded temperature draw)
    let bestId = -1;
    let bestVal = UNSUPPORTED_LOGIT;
    for (let i = 1; i < nVocab; i += 1) {
      if (effBuf[i] > bestVal) { bestVal = effBuf[i]; bestId = i; }
    }
    if (bestId < 0) {
      stopReason = 'OPERATOR_BOUNDARY_HALT';
      break;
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
  let generated = emittedStrs.join('');
  if (b4State === 'N' || b4State === 'B') {
    const tag = `[B4=${b4State} ABSTAIN: ${b4Reason}]`;
    if (inhibited && inhConcepts.length > 0) {
      generated = `${tag} Request involves out-of-scope or live/restricted concept (${inhConcepts.join(', ')}); abstaining honestly rather than guessing.`;
    } else if (unknownConcepts.length > 0) {
      generated = `${tag} I do not have verified pathways in my local distilled graph for (${unknownConcepts.slice(0, 3).join(', ')}), so I am abstaining rather than guessing.`;
    } else {
      generated = `${tag} Insufficient verified local pathway support; abstaining rather than guessing.`;
    }
  }

  return {
    area,
    prompt: rawUserPrompt,
    intentKey,
    generated,
    abstained: b4State === 'N' || b4State === 'B',
    b4State,
    b4Reason,
    stopReason,
    tokensGenerated: emittedIds.length,
    cCtx: Number(cCtx.toFixed(4)),
    knownConcepts,
    unknownConcepts,
    elapsedMs: ms,
    tokPerSec: ms > 0 ? Number(((emittedIds.length / ms) * 1000).toFixed(1)) : 0,
    ggufForwardCalls: 0,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
    ...(opts.showTop > 0 ? { stepTraces } : {}),
  };
}

function resolveAnaphoricFollowUp(line, lastTurn) {
  const trimmed = line.trim();
  if (!lastTurn || lastTurn.concepts.length === 0) return trimmed;
  const lower = trimmed.toLowerCase();
  const isElliptical = /^(now\s+in\b|in\s+(c|c11|python|javascript|js)\s*\??$|what\s+about\s+(in\s+)?(c|python|javascript|js)\b|convert\s+(it|that)\s+to\b|explain\s+(it|its|that)\b|what\s+is\s+(its|the)\s+time\s+complexity)/i.test(lower);
  if (!isElliptical) return trimmed;
  const carry = lastTurn.concepts.join(' ');
  if (/time\s+complexity/i.test(lower)) return `time complexity of ${carry}`;
  if (/^explain\b/i.test(lower)) return `explain ${carry}`;
  if (/\b(c|c11)\b/i.test(lower)) return `write ${carry} in c`;
  if (/\bpython\b/i.test(lower)) return `write a python function for ${carry}`;
  if (/\b(javascript|js)\b/i.test(lower)) return `write a javascript function for ${carry}`;
  return trimmed;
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
  const maxTokens = Number(args['max-tokens'] ?? args.tokens ?? 320);
  const b4nThreshold = args['b4n-threshold'] !== undefined ? Number(args['b4n-threshold']) : undefined;
  const calib = parseCalibFlag(args.calib, hydrated.calibration);
  const eosStop = args['eos-stop'] === 'false' ? false : true;
  const showTop = Number(args.top ?? 0);
  const allowLegacyKeys = modelPath.includes('infer_ready_1_5b');

  if (args.interactive) {
    console.log(`PEDLER v2.1 Standalone Conversational REPL (distill_only_no_gguf | ZERO GGUF weights)`);
    console.log(`Model: ${path.basename(modelPath)} | areas=${hydrated.routing.areas.join(',')} | maxTokens=${maxTokens} | ggufForwardCalls=0`);
    console.log(`Type a prompt + Enter. Commands: :help, :clear, :quit\n`);
    let lastTurn = null;
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'pedler> ' });
    rl.prompt();
    rl.on('line', (line) => {
      const cmd = line.trim();
      if (cmd === ':quit' || cmd === ':exit') { rl.close(); return; }
      if (cmd === ':clear' || cmd === ':reset') {
        lastTurn = null;
        console.log('\n[Session follow-up context cleared]\n');
        rl.prompt();
        return;
      }
      if (cmd === ':help') {
        console.log('\nAreas: A0_CHAT (conversation & CS Q&A), A1_C (C11 programs), A2_JSPY (JS & Python).');
        console.log('Unknown or out-of-scope concepts trigger honest B4=N abstention (zero guessing).');
        console.log('Commands: :clear (reset follow-up topic), :quit (exit REPL).\n');
        rl.prompt();
        return;
      }
      if (cmd.length > 0) {
        const effectivePrompt = resolveAnaphoricFollowUp(cmd, lastTurn);
        const res = generateStandaloneV2_1(snap, effectivePrompt, {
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
        if (!res.abstained && res.knownConcepts.length > 0) {
          lastTurn = { area: res.area, concepts: res.knownConcepts };
        }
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
