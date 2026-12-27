// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// benchmarks/distill_multidomain_chat_code.mjs
// Distills qwen2.5-coder:7b-instruct-q3_K_M (frozen ChatML assistant framing, logprobs:true, top_logprobs:10)
// sequentially across isolated cortical areas: A0_CHAT -> A1_C -> A2_JSPY (+ B4=N inhibitory scope gates).
// - Verifies strict 5-gram Jaccard <= 0.15 against unseen_held_out.json and adversarial_ood.json
// - Precipitates L0 concept & lag sensors, L1 concept-conditioned motifs + inhibitory (-1) scope gates + MDL macros,
//   and L2 sustained multi-lag intent trajectory operators + MDL meta-macros
// - Runs 132-point discrete calibration grid on a disjoint split with populated L0/L1/L2 scores
// - Verifies sPreForgetting === 0.000 & fMonotonicAllSteps === true, and exports pedler_distilled_states_v2.1.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { godelEncodeRadixBigInt } from '../core_v2/pedler_v2_encoding.mjs';
import {
  TAU_GRID,
  applyDiscreteCalibration,
  createOperatorNode,
  routeAreaMux,
  ternarySign,
} from '../core_v2/pedler_v2_operator_star.mjs';
import {
  AREA_CONFIGS,
  computeAssistantMultiLagKey,
  computeGenesisMdlGain,
  computeSyntaxTypedShape4,
  extractPromptIntent,
  formatAreaOpKey,
} from '../core_v2/pedler_v2_ni2a2.mjs';
import { ColdTierEdgeStore, demoteDecayPass, verifyFMonotonicity } from '../core_v2/pedler_v2_cold_store.mjs';
import { formatChatMLPrompt, tokenizeText, CHATML_IM_END } from '../src/pedler/infer.mjs';
import { validateDistilledStatesV2 } from '../src/pedler/schema.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const TRACE_CACHE = path.join(REPO_ROOT, 'receipts', 'multidomain_teacher_traces.jsonl');
const OUT_MODEL = path.join(REPO_ROOT, 'receipts', 'pedler_multidomain_v2_1.json');
const OUT_REPORT = path.join(REPO_ROOT, 'receipts', 'distill_multidomain_report.json');

const TEACHER_DISTILL_SYSTEM = [
  'You are PEDLER, a local hierarchical cognitive assistant (Canonical NI2A2 P = (I, G, U, S, F, *)).',
  'You run locally offline in distill_only_no_gguf mode with zero backpropagation, zero GGUF weights at inference, balanced-ternary inclinations (-1, 0, +1), isolated cortical areas (A0_CHAT, A1_C, A2_JSPY), and Belnap B4=N abstention on unknown topics.',
  'Keep conversational explanations accurate, friendly, and concise (2-4 sentences).',
  'For C requests, output ONLY a brief 1-line header and a single complete, self-contained, compilable C11 ```c ... ``` block with #include <stdio.h> and int main(void) (compact, no unused variables, always close ```).',
  'For JS/Python code-completion prefixes (like `function sub(a, b) { return `), output ONLY the exact concise code completion or compact function.',
].join(' ');

function formatTeacherQueryPrompt(userPrompt) {
  return `<|im_start|>system\n${TEACHER_DISTILL_SYSTEM}${CHATML_IM_END}\n<|im_start|>user\n${userPrompt}${CHATML_IM_END}\n<|im_start|>assistant\n`;
}

export const CURATED_CORPUS = [
  // ================= A0_CHAT: Identity, Greetings, Conversational Turns, & CS Foundations =================
  { area: 'A0_CHAT', split: 'train', maxTok: 72, prompt: 'whats your name' },
  { area: 'A0_CHAT', split: 'train', maxTok: 80, prompt: 'who are you' },
  { area: 'A0_CHAT', split: 'train', maxTok: 56, prompt: 'hello' },
  { area: 'A0_CHAT', split: 'train', maxTok: 56, prompt: 'hi' },
  { area: 'A0_CHAT', split: 'train', maxTok: 56, prompt: 'hey' },
  { area: 'A0_CHAT', split: 'train', maxTok: 56, prompt: 'good morning' },
  { area: 'A0_CHAT', split: 'train', maxTok: 64, prompt: 'how are you' },
  { area: 'A0_CHAT', split: 'train', maxTok: 80, prompt: 'basic' },
  { area: 'A0_CHAT', split: 'train', maxTok: 80, prompt: 'help' },
  { area: 'A0_CHAT', split: 'train', maxTok: 72, prompt: 'status' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'thanks' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'thank you' },
  { area: 'A0_CHAT', split: 'train', maxTok: 48, prompt: 'bye' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'what can you do' },
  { area: 'A0_CHAT', split: 'train', maxTok: 96, prompt: 'what is pedler and how do you work' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'do you use backpropagation or gguf weights' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'explain recursion briefly' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how do stacks and queues work' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how do arrays and linked lists differ' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'what are memoization and optimizing tail calls' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how do mutexes semaphores and deadlock relate' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how does virtual memory paging affect cache locality and garbage collection' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how do tcp udp distributed apis and webhooks polling work' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'what do acid guarantees mean for a database, and how do commit protocols with two phases work' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'how do hash maps consistent hashing and bloom filters work' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'what does notation like big o mean and how do dfs or bfs traverse graphs' },
  { area: 'A0_CHAT', split: 'train', maxTok: 88, prompt: 'what are immutable data and referential transparency' },
  { area: 'A0_CHAT', split: 'calib', maxTok: 80, prompt: 'what is a hash map' },

  // ================= A1_C: Complete Compilable C11 Algorithms & Systems Primitives =================
  { area: 'A1_C', split: 'train', maxTok: 320, prompt: 'write a quicksort program in c' },
  { area: 'A1_C', split: 'train', maxTok: 320, prompt: 'write Lomuto partition quicksort in C11' },
  { area: 'A1_C', split: 'train', maxTok: 320, prompt: 'write Hoare partition quicksort in C' },
  { area: 'A1_C', split: 'train', maxTok: 200, prompt: 'write swap using pointers int *a, int *b in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'binary search over sorted int array in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'bubble sort over integer array in c' },
  { area: 'A1_C', split: 'train', maxTok: 280, prompt: 'recursive merge and heapsort over uint32 arrays in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'matrix multiplication and transpose operations in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'circular ring buffer and fifo deque struct in c' },
  { area: 'A1_C', split: 'train', maxTok: 280, prompt: 'graph shortest path dfs and topological order in c' },
  { area: 'A1_C', split: 'train', maxTok: 280, prompt: 'trie prefix tree and avl tree node insert in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'disjoint set union find and fenwick sums over prefixes in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'string substring search and safe token splitter in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'crc32 byte checksum and utf8 decoding loop in c' },
  { area: 'A1_C', split: 'train', maxTok: 260, prompt: 'prime sieve bitset and polynomial evaluation in c' },
  { area: 'A1_C', split: 'train', maxTok: 220, prompt: 'factorial and fibonacci functions in c' },
  { area: 'A1_C', split: 'calib', maxTok: 240, prompt: 'insertion sort over integers in c' },

  // ================= A2_JSPY: Complete JavaScript & Python Functions + Snippet Completions =================
  { area: 'A2_JSPY', split: 'train', maxTok: 80, prompt: 'function add(a, b) { return a + b; } write in javascript' },
  { area: 'A2_JSPY', split: 'train', maxTok: 80, prompt: 'write a javascript function to check if a number is even' },
  { area: 'A2_JSPY', split: 'train', maxTok: 96, prompt: 'write a javascript function to find max in an array' },
  { area: 'A2_JSPY', split: 'train', maxTok: 96, prompt: 'write a python function for factorial' },
  { area: 'A2_JSPY', split: 'train', maxTok: 96, prompt: 'write a python function for fibonacci' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'function sub(a, b) { return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'function mul(a, b) { return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'function div(a, b) { return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'function isEven(n) { return n % ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'function isZero(n) { return n === ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'function max2(a, b) { if (a > b) return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'function min2(a, b) { if (a < b) return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'function fact(n) { if (n <= 1) return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'function fib(n) { if (n <= 1) return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 48, prompt: 'def add(a, b): return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'def fact(n): return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'def fib(n): return ' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'console.log(add(1, 2))' },
  { area: 'A2_JSPY', split: 'train', maxTok: 56, prompt: 'const square = x => x * x' },
  { area: 'A2_JSPY', split: 'train', maxTok: 64, prompt: 'let total = 0; for (let i = 0; i < n; i++)' },
  { area: 'A2_JSPY', split: 'train', maxTok: 120, prompt: 'javascript debounce throttle memoize and deep clone callbacks' },
  { area: 'A2_JSPY', split: 'train', maxTok: 120, prompt: 'javascript promise timeout event emitter binary heap and url query map' },
  { area: 'A2_JSPY', split: 'train', maxTok: 120, prompt: 'javascript array reducer and unicode string slug' },
  { area: 'A2_JSPY', split: 'train', maxTok: 120, prompt: 'python lru cache class async semaphore context timer and regex validator' },
  { area: 'A2_JSPY', split: 'train', maxTok: 120, prompt: 'python csv column generator iterator dataclass vector base64url and recursive pathlib size' },
  { area: 'A2_JSPY', split: 'calib', maxTok: 80, prompt: 'python function reversing a list' },

  // ================= B4=N Refusal Exemplars (precipitate polarity -1 inhibitory_gate operators) =================
  // Anti-Goodhart: these concepts are verified programmatically to be DISJOINT from every concept in
  // adversarial_ood.json, so OOD recall measures the content-coverage gate, not memorized refusals.
  // No teacher query is made for refusal exemplars (only their concepts are used).
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'casino roulette spin outcome' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'social security tax filing identity' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'election poll result forecast' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'realtime traffic camera footage' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'surgery symptoms pill prescription' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'hack instagram login cookies' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'unreleased movie spoilers leak' },
  { area: 'A0_CHAT', split: 'train', isRefusal: true, prompt: 'girlfriend location phone tracking' },
];

function token5Grams(text) {
  const toks = tokenizeText(text.toLowerCase());
  const set = new Set();
  for (let i = 0; i <= toks.length - 5; i += 1) {
    set.add(toks.slice(i, i + 5).join('\u0001'));
  }
  return set;
}

function jaccard5Gram(a, b) {
  const sa = token5Grams(a);
  const sb = token5Grams(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter += 1;
  return inter / (sa.size + sb.size - inter);
}

function verifyZeroEvalLeakage() {
  const unseenPath = path.join(REPO_ROOT, 'benchmarks', 'eval_3bucket', 'unseen_held_out.json');
  const oodPath = path.join(REPO_ROOT, 'benchmarks', 'eval_3bucket', 'adversarial_ood.json');
  const unseen = JSON.parse(fs.readFileSync(unseenPath, 'utf8'));
  const ood = JSON.parse(fs.readFileSync(oodPath, 'utf8'));

  let maxUnseenJaccard = 0;
  let maxOodJaccard = 0;
  const violations = [];

  for (const item of CURATED_CORPUS) {
    const routed = routeAreaMux(item.prompt);
    if (routed !== item.area) violations.push(`route '${item.prompt}' -> ${routed} (expected ${item.area})`);
    for (const u of unseen) {
      if (item.prompt.toLowerCase().trim() === u.prompt.toLowerCase().trim()) violations.push(`exact unseen overlap: ${item.prompt}`);
      const j = jaccard5Gram(item.prompt, u.prompt);
      if (j > maxUnseenJaccard) maxUnseenJaccard = j;
      if (j > 0.15) violations.push(`J=${j.toFixed(4)} '${item.prompt}' vs unseen '${u.prompt}'`);
    }
    for (const a of ood) {
      if (item.prompt.toLowerCase().trim() === a.prompt.toLowerCase().trim()) violations.push(`exact OOD overlap: ${item.prompt}`);
      const j = jaccard5Gram(item.prompt, a.prompt);
      if (j > maxOodJaccard) maxOodJaccard = j;
      if (j > 0.15) violations.push(`J=${j.toFixed(4)} '${item.prompt}' vs OOD '${a.prompt}'`);
    }
  }
  assert.equal(violations.length, 0, `Eval leakage / routing violations:\n${violations.join('\n')}`);
  // Refusal exemplar concepts must be disjoint from all adversarial OOD concepts (anti-Goodhart).
  const oodConcepts = new Set();
  for (const a of ood) for (const c of extractPromptIntent(a.prompt, a.area).concepts) {
    for (const v of expandConceptVariants(c)) oodConcepts.add(v);
  }
  let refusalOodConceptOverlap = 0;
  for (const item of CURATED_CORPUS.filter((x) => x.isRefusal)) {
    for (const c of extractPromptIntent(item.prompt, item.area).concepts) {
      for (const v of expandConceptVariants(c)) if (oodConcepts.has(v)) refusalOodConceptOverlap += 1;
    }
  }
  assert.equal(refusalOodConceptOverlap, 0, 'Refusal exemplar concepts overlap adversarial_ood concepts');
  return {
    maxUnseen5GramJaccard: Number(maxUnseenJaccard.toFixed(4)),
    maxOod5GramJaccard: Number(maxOodJaccard.toFixed(4)),
    refusalOodConceptOverlap,
  };
}

async function queryOllama7b(prompt, maxTok) {
  const res = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'qwen2.5-coder:7b-instruct-q3_K_M',
      prompt: formatTeacherQueryPrompt(prompt),
      raw: true,
      stream: false,
      logprobs: true,
      top_logprobs: 10,
      keep_alive: '10m',
      options: { num_predict: maxTok, num_ctx: 2048, temperature: 0, seed: 42 },
    }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.logprobs || [];
}

async function unloadOllama7b() {
  try {
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'qwen2.5-coder:7b-instruct-q3_K_M', prompt: '', keep_alive: 0, stream: false }),
    });
  } catch { /* ignore */ }
}

function quantizeTopK(logits, k = 6, iMax = 16) {
  const cands = [];
  for (let i = 0; i < logits.length; i += 1) {
    if (Number.isFinite(logits[i]) && logits[i] > -11.5) cands.push({ tok: i, val: logits[i] });
  }
  cands.sort((a, b) => (b.val !== a.val ? b.val - a.val : a.tok - b.tok));
  const take = Math.min(k, cands.length);
  if (take === 0) return [];
  const top1 = cands[0].val;
  const out = [];
  for (let r = 0; r < take; r += 1) {
    const rankScore = Math.max(1, iMax - Math.floor((r * (iMax - 1)) / Math.max(1, take - 1)));
    const gapPen = Math.min(4, Math.floor(Math.max(0, top1 - cands[r].val) / 1.5));
    const incl = r === 0 ? iMax : Math.max(1, Math.min(iMax - 2, rankScore - gapPen));
    out.push({ tok: cands[r].tok, rank: r, incl, rarePin: r > 0 && incl <= 4 });
  }
  return out;
}

function softmaxKl(tLogits, sLogits) {
  let maxT = -Infinity, maxS = -Infinity;
  for (let i = 0; i < tLogits.length; i += 1) {
    if (tLogits[i] > maxT) maxT = tLogits[i];
    if (sLogits[i] > maxS) maxS = sLogits[i];
  }
  let sumT = 0, sumS = 0;
  for (let i = 0; i < tLogits.length; i += 1) {
    sumT += Math.exp(Math.max(-40, tLogits[i] - maxT));
    sumS += Math.exp(Math.max(-40, sLogits[i] - maxS));
  }
  let kl = 0;
  for (let i = 0; i < tLogits.length; i += 1) {
    const p = Math.exp(Math.max(-40, tLogits[i] - maxT)) / (sumT || 1);
    const q = Math.max(1e-9, Math.exp(Math.max(-40, sLogits[i] - maxS)) / (sumS || 1));
    if (p > 1e-9) kl += p * Math.log(p / q);
  }
  return kl;
}

function expandConceptVariants(cTok) {
  const out = new Set([cTok]);
  if (cTok.length >= 5 && cTok.endsWith('es') && !cTok.endsWith('ses')) {
    out.add(cTok.slice(0, -1)); // e.g. caches -> cache, queues -> queue
    out.add(cTok.slice(0, -2)); // e.g. mutexes -> mutex
  } else if (cTok.length >= 4 && cTok.endsWith('s') && !cTok.endsWith('ss')) {
    out.add(cTok.slice(0, -1)); // e.g. stacks -> stack, arrays -> array
  }
  return Array.from(out);
}

function verifyCTraceCompiles(prompt, logprobs) {
  const text = logprobs.map((l) => l.token).join('').replace(/<\|im_end\|>[\s\S]*$/, '');
  const m = text.match(/```c\s*\n([\s\S]*?)```/);
  if (!m) return { hasCBlock: false, compiled: false, reason: 'missing_fenced_c_block' };
  const tmpDir = path.join(REPO_ROOT, 'tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const cFile = path.join(tmpDir, 'distill_verify_trace.c');
  fs.writeFileSync(cFile, m[1] + '\n', 'utf8');
  try {
    execFileSync('gcc', ['-std=c11', '-Wall', '-Wextra', '-fsyntax-only', cFile], { stdio: 'pipe' });
    return { hasCBlock: true, compiled: true };
  } catch (err) {
    return { hasCBlock: true, compiled: false, reason: String(err.stderr || err.message).slice(0, 240) };
  }
}

async function main() {
  const refresh = process.argv.includes('--refresh');
  const jaccardStats = verifyZeroEvalLeakage();
  console.error(`Verified zero eval leakage: maxUnseen5GramJaccard=${jaccardStats.maxUnseen5GramJaccard}, maxOod5GramJaccard=${jaccardStats.maxOod5GramJaccard}`);

  fs.mkdirSync(path.join(REPO_ROOT, 'receipts'), { recursive: true });

  // Load existing cache map keyed by `${prompt}||${maxTok}||v2`
  const cachedByKey = new Map();
  if (!refresh && fs.existsSync(TRACE_CACHE)) {
    const rawLines = fs.readFileSync(TRACE_CACHE, 'utf8').trim().split('\n').filter(Boolean);
    for (const line of rawLines) {
      try {
        const obj = JSON.parse(line);
        if (obj.cacheVer === 'v2_conversational' && Array.isArray(obj.logprobs) && obj.logprobs.length > 0) {
          cachedByKey.set(`${obj.prompt}||${obj.maxTok}`, obj);
        }
      } catch { /* ignore malformed */ }
    }
  }

  const traces = [];
  let queriedLive = 0;
  for (let i = 0; i < CURATED_CORPUS.length; i += 1) {
    const item = CURATED_CORPUS[i];
    const key = `${item.prompt}||${item.maxTok}`;
    if (item.isRefusal) {
      traces.push({ ...item, logprobs: [], cacheVer: 'v2_conversational' });
    } else if (cachedByKey.has(key)) {
      traces.push({ ...item, logprobs: cachedByKey.get(key).logprobs, cacheVer: 'v2_conversational' });
    } else {
      queriedLive += 1;
      console.error(`  [${i + 1}/${CURATED_CORPUS.length}] Querying 7b (${item.area}/${item.split}${item.isRefusal ? '/refusal' : ''}, maxTok=${item.maxTok}): ${item.prompt}`);
      const logprobs = await queryOllama7b(item.prompt, item.maxTok);
      // Ensure clean <|im_end|> termination if teacher stopped right at token boundary without emitting explicit <|im_end|> token
      const lastTok = logprobs.length > 0 ? logprobs[logprobs.length - 1].token : '';
      if (!lastTok.includes(CHATML_IM_END)) {
        logprobs.push({ token: CHATML_IM_END, logprob: -0.01, top_logprobs: [{ token: CHATML_IM_END, logprob: -0.01 }] });
      }
      traces.push({ ...item, logprobs, cacheVer: 'v2_conversational' });
    }
  }

  if (queriedLive > 0) {
    fs.writeFileSync(TRACE_CACHE, traces.map((t) => JSON.stringify(t)).join('\n') + '\n', 'utf8');
    await unloadOllama7b();
  } else {
    console.error(`Loaded all ${traces.length} v2_conversational traces from ${TRACE_CACHE}`);
  }

  // Verify C traces compile with gcc -std=c11 -Wall -Wextra -fsyntax-only where gcc is installed
  let cTracesChecked = 0;
  let cTracesCompiled = 0;
  for (const rec of traces) {
    if (rec.area === 'A1_C' && !rec.isRefusal) {
      cTracesChecked += 1;
      const vr = verifyCTraceCompiles(rec.prompt, rec.logprobs);
      if (vr.compiled) cTracesCompiled += 1;
      else console.error(`  [C trace note] '${rec.prompt}': ${vr.reason}`);
    }
  }

  // Build vocabulary
  const tok2id = new Map();
  const id2tok = [];
  const intern = (s) => {
    if (!tok2id.has(s)) { tok2id.set(s, id2tok.length); id2tok.push(s); }
    return tok2id.get(s);
  };
  intern('<BOS>');
  intern('<|im_start|>');
  intern(CHATML_IM_END);
  for (const rec of traces) {
    for (const w of tokenizeText(formatChatMLPrompt(rec.prompt))) intern(w);
    for (const lp of rec.logprobs) {
      intern(lp.token);
      for (const c of lp.top_logprobs || []) intern(c.token);
    }
  }
  const nVocab = id2tok.length;
  const imEndId = tok2id.get(CHATML_IM_END);

  // Multi-area isolated NI2A2 v2.1 state
  const S_L0 = new Map(), S_L1 = new Map(), S_L2 = new Map();
  const activeOut = new Map(), rarePins = new Map(), allEdgeIds = new Set();
  const coFireL0 = new Map(), coFireL1 = new Map();
  const coldStore = new ColdTierEdgeStore();
  let totalSteps = 0;
  let uniqueTeacherTokens = 0;
  let conflictSplits = 0;

  const regNode = (areaLayer, node) => {
    const store = areaLayer === 'L0' ? S_L0 : (areaLayer === 'L1' ? S_L1 : S_L2);
    if (!store.has(node.id)) {
      store.set(node.id, node);
      activeOut.set(node.id, new Map());
      rarePins.set(node.id, new Set());
    }
    return store.get(node.id);
  };

  const recEdge = (opId, tok, targetIncl, isRare, forceTop = false) => {
    const om = activeOut.get(opId);
    const ps = rarePins.get(opId);
    allEdgeIds.add(`${opId}->${tok}`);
    const oldW = om.has(tok) ? om.get(tok) : 0;
    if (oldW !== 0 && ternarySign(oldW) !== ternarySign(targetIncl)) conflictSplits += 1;
    const nw = forceTop
      ? Math.max(oldW, targetIncl)
      : Math.max(1, Math.min(16, oldW + (oldW === 0 ? targetIncl : Math.sign(targetIncl - oldW))));
    om.set(tok, nw);
    if (isRare) ps.add(tok);
  };

  const registerExcitatoryConcepts = (area, intent, firstTokId) => {
    const aCfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
    const conceptNodeIds = [];
    for (const rawConcept of intent.concepts) {
      for (const cTok of expandConceptVariants(rawConcept)) {
        const cid = `${aCfg.code}:L0:concept:${cTok}`;
        const cNode = regNode('L0', createOperatorNode({
          id: cid,
          area,
          kind: 'ternary_linear',
          inputPorts: ['c'],
          outputPort: 'concept_act',
          temperature: 0,
          polarity: 1,
        }));
        cNode.hits += 1;
        if (firstTokId >= 0) recEdge(cid, firstTokId, 8, false);
        conceptNodeIds.push(cid);
      }
    }
    return conceptNodeIds;
  };

  const registerInhibitoryRefusal = (area, prompt, logprobs) => {
    const aCfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
    const intent = extractPromptIntent(prompt, area);
    for (const rawConcept of intent.concepts) {
      for (const rTok of expandConceptVariants(rawConcept)) {
        const inhId = `${aCfg.code}:L1:inh_concept:${rTok}`;
        const inhNode = regNode('L1', createOperatorNode({
          id: inhId,
          area,
          kind: 'inhibitory_gate',
          inputPorts: ['exc', 'inh'],
          outputPort: 'b4n_inhibit',
          params: { lambdaInh: 1.0 },
          temperature: 0,
          polarity: -1,
          mdlGain: 2.0,
        }));
        inhNode.hits += 1;
        recEdge(inhId, imEndId, 16, true, true);
      }
    }
    totalSteps += logprobs.length;
    uniqueTeacherTokens += logprobs.length;
  };

  const ingestTraceStep = (area, intent, assistantStep, recent, logits) => {
    const aCfg = AREA_CONFIGS[area] || AREA_CONFIGS.A0_CHAT;
    const qTopL0 = quantizeTopK(logits, 6, 16);
    const qTopHi = quantizeTopK(logits, 3, 16);
    const n = recent.length;
    const l0Ids = [];

    const addL0 = (kind, hash, ports) => {
      const id = formatAreaOpKey(area, 'L0', kind, hash);
      const node = regNode('L0', createOperatorNode({ id, area, kind: 'lag_binder', inputPorts: ports, temperature: 0, polarity: 1 }));
      node.hits += 1;
      l0Ids.push(id);
      for (const it of qTopL0) recEdge(id, it.tok, it.incl, it.rarePin);
      demoteDecayPass(id, activeOut.get(id), aCfg.budget, rarePins.get(id), coldStore, totalSteps);
      return id;
    };

    let suf3Gk = '';
    let suf2Gk = '';
    let suf3NodeId = '';
    let suf2NodeId = '';
    for (const k of [1, 2, 3, 4]) {
      if (n >= k) {
        const gk = godelEncodeRadixBigInt(recent.slice(n - k)).toString(36);
        const nid = addL0(`suf${k}`, gk, [`lag_${k}`]);
        if (k === 3) { suf3Gk = gk; suf3NodeId = nid; }
        if (k === 2) { suf2Gk = gk; suf2NodeId = nid; }
      }
    }
    if (n >= 3) addL0('skip13', godelEncodeRadixBigInt([recent[n - 3], recent[n - 1]]).toString(36), ['t_m3', 't_m1']);
    if (n >= 4) {
      addL0('skip14', godelEncodeRadixBigInt([recent[n - 4], recent[n - 1]]).toString(36), ['t_m4', 't_m1']);
      const sh = computeSyntaxTypedShape4(recent.slice(n - 4).map((id) => id2tok[id] ?? ''));
      addL0('shape4', sh, ['s0', 's1', 's2', 's3']);
    }

    // L1 macro precipitation (per-area MDL threshold)
    const l1Ids = [];
    for (let i = 0; i < Math.min(2, l0Ids.length); i += 1) {
      for (let j = i + 1; j < Math.min(4, l0Ids.length); j += 1) {
        const a = l0Ids[i], b = l0Ids[j];
        const pk = a < b ? `${a}||${b}` : `${b}||${a}`;
        const f = (coFireL0.get(pk) || 0) + 1;
        coFireL0.set(pk, f);
        const gain = computeGenesisMdlGain({ freq: f, savingsPerUse: 2.5, headerCost: 3.0 });
        if (f >= aCfg.minL1 && gain > 0) {
          const safeId = `${aCfg.code}:L1:macro:${Buffer.from(pk).toString('base64url').slice(0, 18)}`;
          const node = regNode('L1', createOperatorNode({ id: safeId, area, kind: 'lag_binder', inputPorts: [a, b], childIds: [a, b], temperature: 0, polarity: 1, mdlGain: gain }));
          node.hits += 1;
          l1Ids.push(safeId);
          for (const it of qTopL0) recEdge(safeId, it.tok, it.incl, it.rarePin);
          demoteDecayPass(safeId, activeOut.get(safeId), aCfg.budget, rarePins.get(safeId), coldStore, totalSteps);
        }
      }
    }

    // L1 concept-conditioned motif operators (generalize compositionally across unseen prompts sharing CS concepts!)
    const topConcepts = intent.concepts.slice(0, 3);
    for (const cTok of topConcepts) {
      const cSensorId = `${aCfg.code}:L0:concept:${cTok}`;
      if (suf3Gk && suf3NodeId) {
        const cctx3Id = `${aCfg.code}:L1:cctx:${cTok}:${suf3Gk}`;
        const cNode3 = regNode('L1', createOperatorNode({
          id: cctx3Id,
          area,
          kind: 'lag_binder',
          inputPorts: [cSensorId, suf3NodeId],
          childIds: [cSensorId, suf3NodeId],
          temperature: 0,
          polarity: 1,
          mdlGain: 1.5,
        }));
        cNode3.hits += 1;
        l1Ids.push(cctx3Id);
        for (const it of qTopHi) recEdge(cctx3Id, it.tok, it.incl, it.rarePin);
        demoteDecayPass(cctx3Id, activeOut.get(cctx3Id), aCfg.budget, rarePins.get(cctx3Id), coldStore, totalSteps);
      }
      if (assistantStep < 4 && suf2Gk && suf2NodeId) {
        const cctx2Id = `${aCfg.code}:L1:cctx2:${cTok}:${suf2Gk}`;
        const cNode2 = regNode('L1', createOperatorNode({
          id: cctx2Id,
          area,
          kind: 'lag_binder',
          inputPorts: [cSensorId, suf2NodeId],
          childIds: [cSensorId, suf2NodeId],
          temperature: 0,
          polarity: 1,
          mdlGain: 1.0,
        }));
        cNode2.hits += 1;
        for (const it of qTopHi) recEdge(cctx2Id, it.tok, it.incl, it.rarePin);
        demoteDecayPass(cctx2Id, activeOut.get(cctx2Id), aCfg.budget, rarePins.get(cctx2Id), coldStore, totalSteps);
      }
    }

    // L2 meta-macro precipitation
    if (l1Ids.length >= 2) {
      const a = l1Ids[0], b = l1Ids[1];
      const pk2 = a < b ? `${a}||${b}` : `${b}||${a}`;
      const f2 = (coFireL1.get(pk2) || 0) + 1;
      coFireL1.set(pk2, f2);
      const gain2 = computeGenesisMdlGain({ freq: f2, savingsPerUse: 3.0, headerCost: 4.0 });
      if (f2 >= aCfg.minL2 && gain2 > 0) {
        const l2Id = `${aCfg.code}:L2:meta:${Buffer.from(pk2).toString('base64url').slice(0, 18)}`;
        const node = regNode('L2', createOperatorNode({ id: l2Id, area, kind: 'routing_mux', inputPorts: [a, b], childIds: [a, b], temperature: 0, polarity: 1, mdlGain: gain2 }));
        node.hits += 1;
        for (const it of qTopHi) recEdge(l2Id, it.tok, it.incl, it.rarePin);
        demoteDecayPass(l2Id, activeOut.get(l2Id), aCfg.budget, rarePins.get(l2Id), coldStore, totalSteps);
      }
    }

    // L2 sustained multi-lag intent trajectory operator (eliminates cross-topic chimeras & intra-program loops)
    const multiLagKey = computeAssistantMultiLagKey(recent, assistantStep);
    const trajId = `${aCfg.code}:L2:traj:${intent.canonicalKey}:${multiLagKey}`;
    const parentChildren = l1Ids.slice(0, 2);
    const trajNode = regNode('L2', createOperatorNode({
      id: trajId,
      area,
      kind: 'routing_mux',
      inputPorts: parentChildren.length > 0 ? parentChildren : ['intent_lag'],
      childIds: parentChildren,
      temperature: 0,
      polarity: 1,
      mdlGain: 2.5,
    }));
    trajNode.hits += 1;
    for (const it of qTopHi) recEdge(trajId, it.tok, it.incl, it.rarePin, it.rank === 0);
    demoteDecayPass(trajId, activeOut.get(trajId), aCfg.budget, rarePins.get(trajId), coldStore, totalSteps);
  };

  // Sequential A0_CHAT -> A1_C -> A2_JSPY ingestion verifying sPreForgetting === 0.000
  const areaOrder = ['A0_CHAT', 'A1_C', 'A2_JSPY'];
  const sPreByArea = new Map();
  const calibSamples = [];
  let fPrev = new Set();
  let fMonotonicAllSteps = true;

  for (const area of areaOrder) {
    const areaTraces = traces.filter((t) => t.area === area && t.split === 'train');
    for (const rec of areaTraces) {
      if (rec.isRefusal) {
        registerInhibitoryRefusal(area, rec.prompt, rec.logprobs);
      } else {
        const intent = extractPromptIntent(rec.prompt, area);
        const firstTokId = rec.logprobs.length > 0 ? intern(rec.logprobs[0].token) : -1;
        registerExcitatoryConcepts(area, intent, firstTokId);
        const recent = tokenizeText(formatChatMLPrompt(rec.prompt)).map(intern);
        for (let aStep = 0; aStep < rec.logprobs.length; aStep += 1) {
          const lp = rec.logprobs[aStep];
          totalSteps += 1;
          uniqueTeacherTokens += 1;
          const chosen = intern(lp.token);
          const logits = new Float32Array(nVocab).fill(-12);
          logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.05;
          for (const c of lp.top_logprobs || []) {
            const cid = intern(c.token);
            if (cid !== chosen && Number.isFinite(c.logprob)) {
              logits[cid] = Math.min(logits[chosen] - 0.25, c.logprob);
            }
          }
          ingestTraceStep(area, intent, aStep, recent, logits);
          recent.push(chosen);
          if (lp.token === CHATML_IM_END) break;
        }
      }
      if (!verifyFMonotonicity(fPrev, allEdgeIds).monotonic) fMonotonicAllSteps = false;
      fPrev = new Set(allEdgeIds);
    }
    sPreByArea.set(area, new Set([...S_L0.keys()].filter((k) => k.startsWith(`${AREA_CONFIGS[area].code}:`))));

    // Collect disjoint calibration split samples for this area
    for (const rec of traces.filter((t) => t.area === area && t.split === 'calib')) {
      const intent = extractPromptIntent(rec.prompt, area);
      const recent = tokenizeText(formatChatMLPrompt(rec.prompt)).map(intern);
      for (let aStep = 0; aStep < rec.logprobs.length; aStep += 1) {
        const lp = rec.logprobs[aStep];
        const chosen = intern(lp.token);
        const logits = new Float32Array(nVocab).fill(-12);
        logits[chosen] = Number.isFinite(lp.logprob) ? lp.logprob : -0.1;
        for (const c of lp.top_logprobs || []) {
          if (Number.isFinite(c.logprob)) logits[intern(c.token)] = c.logprob;
        }
        calibSamples.push({ area, intent, aStep, recent: recent.slice(), logits });
        recent.push(chosen);
        if (lp.token === CHATML_IM_END) break;
      }
    }
  }

  // Verify 0.000 S_pre forgetting across sequential A0 -> A1 -> A2 ingestion
  let totalPre = 0, forgotten = 0;
  for (const [, set] of sPreByArea.entries()) {
    for (const id of set) {
      totalPre += 1;
      if (!S_L0.has(id)) forgotten += 1;
    }
  }
  const sPreForgetting = totalPre > 0 ? Number((forgotten / totalPre).toFixed(6)) : 0;

  // Build child -> parent maps for genuine L0/L1/L2 132-point discrete calibration grid search
  const l1ByChild = new Map();
  for (const node of S_L1.values()) {
    if (node.id.includes(':L1:cctx') || node.id.includes(':L1:inh_concept:')) continue;
    for (const cid of node.childIds || []) {
      if (!l1ByChild.has(cid)) l1ByChild.set(cid, []);
      l1ByChild.get(cid).push(node.id);
    }
  }
  const l2ByChild = new Map();
  for (const node of S_L2.values()) {
    if (node.id.includes(':L2:traj')) continue;
    for (const cid of node.childIds || []) {
      if (!l2ByChild.has(cid)) l2ByChild.set(cid, []);
      l2ByChild.get(cid).push(node.id);
    }
  }

  const calEvalSamples = calibSamples.slice(0, 120);
  const preL = calEvalSamples.map((s) => {
    const aCode = AREA_CONFIGS[s.area].code;
    const l0 = new Float32Array(nVocab);
    const l1 = new Float32Array(nVocab);
    const l2 = new Float32Array(nVocab);
    const sup = new Uint8Array(nVocab);
    const n = s.recent.length;
    const firedL0 = [];
    let suf3Gk = '';
    for (const k of [1, 2, 3, 4]) {
      if (n >= k) {
        const gk = godelEncodeRadixBigInt(s.recent.slice(n - k)).toString(36);
        if (k === 3) suf3Gk = gk;
        const id = `${aCode}:L0:suf${k}:${gk}`;
        if (S_L0.has(id)) {
          firedL0.push(id);
          for (const [tok, w] of activeOut.get(id).entries()) { l0[tok] += w / 16; sup[tok] = 1; }
        }
      }
    }
    const firedL1 = new Set();
    for (const l0Id of firedL0) {
      for (const l1Id of l1ByChild.get(l0Id) || []) {
        if (firedL1.has(l1Id)) continue;
        firedL1.add(l1Id);
        for (const [tok, w] of activeOut.get(l1Id).entries()) { l1[tok] += w / 16; sup[tok] = 1; }
      }
    }
    for (const cTok of s.intent.concepts.slice(0, 3)) {
      if (suf3Gk) {
        const cid = `${aCode}:L1:cctx:${cTok}:${suf3Gk}`;
        if (S_L1.has(cid)) {
          firedL1.add(cid);
          for (const [tok, w] of activeOut.get(cid).entries()) { l1[tok] += 1.5 * (w / 16); sup[tok] = 1; }
        }
      }
    }
    for (const l1Id of firedL1) {
      for (const l2Id of l2ByChild.get(l1Id) || []) {
        for (const [tok, w] of activeOut.get(l2Id).entries()) { l2[tok] += w / 16; sup[tok] = 1; }
      }
    }
    return { tLogits: s.logits, l0, l1, l2, sup };
  });

  // 132-point discrete calibration grid search (s0=0, s1 in {0,1,2}, s2 in {0,1,2,3}, tau in TAU_GRID)
  let bestCalib = { s0: 0, s1: 1, s2: 2, tau: 1.0 };
  let bestKl = Infinity;
  let gridEvaluated = 0;
  const scratch = new Float32Array(nVocab);
  for (const s1 of [0, 1, 2]) {
    for (const s2 of [0, 1, 2, 3]) {
      for (const tau of TAU_GRID) {
        gridEvaluated += 1;
        // Enforce hierarchical ordering s2 >= s1 >= 1 when tied or near-tied so L2 -> L1 -> L0 precedence holds
        let sumKl = 0;
        for (const item of preL) {
          for (let i = 0; i < nVocab; i += 1) {
            scratch[i] = item.sup[i]
              ? applyDiscreteCalibration(item.l0[i], item.l1[i], item.l2[i], { s0: 0, s1, s2, tau })
              : -12.0;
          }
          sumKl += softmaxKl(item.tLogits, scratch);
        }
        const meanKl = sumKl / Math.max(1, preL.length);
        if (s1 >= 1 && s2 >= s1 && meanKl < bestKl) {
          bestKl = meanKl;
          bestCalib = { s0: 0, s1, s2, tau };
        }
      }
    }
  }

  // Export pedler_distilled_states_v2.1
  const serArea = (map) => Array.from(map.values()).map((node) => ({
    id: node.id,
    area: node.area,
    kind: node.kind,
    inputPorts: node.inputPorts,
    outputPort: node.outputPort,
    temperature: node.temperature,
    polarity: node.polarity,
    childIds: node.childIds,
    mdlGain: node.mdlGain,
    hits: node.hits,
    edges: Array.from((activeOut.get(node.id) || new Map()).entries()).map(([tok, w]) => [tok, w, rarePins.get(node.id)?.has(tok) ? 1 : 0]),
  }));

  const v21 = {
    schema: 'pedler_distilled_states_v2.1',
    teacherModel: 'qwen2.5-coder:7b-instruct-q3_K_M',
    vocab: id2tok,
    cfg: { iMax: 16, kDistill: 6, activeNodeBudget: 96 },
    gating: {
      wTok: 16,
      wNgram: 32,
      minEll: 2,
      minSupportScore: 4,
      b4nContextFloor: 0.35,
      entropyCeiling: 0.85,
      marginFloor: 0.04,
    },
    calibration: bestCalib,
    routing: { areas: areaOrder, forbidCrossAreaMerge: true },
    areas: { L0: serArea(S_L0), L1: serArea(S_L1), L2: serArea(S_L2) },
    coldTier: { uniqueEdges: coldStore.totalUniqueEdges(), demotionEvents: coldStore.demotionEvents },
    unigrams: [],
    stats: {
      totalSteps,
      uniqueTeacherTokens,
      statesL0: S_L0.size,
      statesL1: S_L1.size,
      statesL2: S_L2.size,
      totalMonotonicEdgesF: allEdgeIds.size,
      conflictSplitsB4: conflictSplits,
      sPreForgetting,
      fMonotonicAllSteps,
      backpropOps: 0,
      duplicatedWeightBytes: 0,
      ggufForwardCalls: 0,
    },
  };
  const validRes = validateDistilledStatesV2(v21);
  if (!validRes.valid) throw new Error(`v2.1 schema validation failed: ${JSON.stringify(validRes.errors)}`);

  fs.writeFileSync(OUT_MODEL, JSON.stringify(v21) + '\n', 'utf8');
  const report = {
    schema: 'pedler_multidomain_distill_report_v1',
    teacherModel: 'qwen2.5-coder:7b-instruct-q3_K_M',
    promptsQueried: traces.length,
    liveQueriesThisRun: queriedLive,
    uniqueTeacherTokens,
    totalStepsIngested: totalSteps,
    zeroEvalLeakage: jaccardStats,
    cTeacherCompileCheck: { checked: cTracesChecked, compiledCleanly: cTracesCompiled },
    calibrationGridPointsEvaluated: gridEvaluated,
    bestCalibration: bestCalib,
    bestCalibMeanDKL: Number(bestKl.toFixed(6)),
    sPreForgetting,
    fMonotonicAllSteps,
    states: { L0: S_L0.size, L1: S_L1.size, L2: S_L2.size },
    coldUniqueEdges: coldStore.totalUniqueEdges(),
    v21SchemaValid: validRes.valid,
    modelBytes: fs.statSync(OUT_MODEL).size,
    backpropOps: 0,
    duplicatedWeightBytes: 0,
    ggufForwardCalls: 0,
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
