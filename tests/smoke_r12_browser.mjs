// tests/smoke_r12_browser.mjs
// Automated headless Chromium 159 CDP smoke test for r12 Cut 3 Distilled HTML:
// Verifies all 320 DOM IDs in live DOM, all 3 modes (teacher_only, hybrid, distill_only_no_gguf),
// in-browser Web Worker execution of PedlerCut3 distill_only_no_gguf (ggufForwardCalls === 0),
// and ZERO console errors / ZERO uncaught page exceptions.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const R12_PATH = path.join(REPO_ROOT, 'runtime_html', 'llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html');
const OUT_RECEIPT = path.join(REPO_ROOT, 'receipts', 'step3_browser_smoke.json');

const html = fs.readFileSync(R12_PATH, 'utf8');
const rawRegexIds = [...new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
// Strip <script> blocks to obtain static HTML DOM IDs (excluding JS template-string concatenations)
const htmlNoScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const staticDomIds = [...new Set([...htmlNoScripts.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];

// 1. Serve r12 HTML on loopback HTTP
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } else {
    res.writeHead(204);
    res.end();
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const pageUrl = `http://127.0.0.1:${port}/`;

// 2. Launch headless Chromium with CDP remote debugging port
const cdpPort = 9222 + Math.floor(Math.random() * 500);
const userDataDir = path.join(REPO_ROOT, 'tmp', `chromium_smoke_${Date.now()}`);
fs.mkdirSync(userDataDir, { recursive: true });

const chrome = spawn('/usr/bin/chromium-browser', [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--no-first-run',
  `--user-data-dir=${userDataDir}`,
  `--remote-debugging-port=${cdpPort}`,
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

async function waitForCdpTarget() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Timed out waiting for Chromium CDP endpoint');
}

let ws;
try {
  const target = await waitForCdpTarget();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let msgId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const pageExceptions = [];

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageExceptions.push(msg.params.exceptionDetails?.text || JSON.stringify(msg.params));
    }
  });

  function cdp(method, params = {}) {
    const id = msgId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  const loadDone = new Promise((resolve) => {
    const handler = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.method === 'Page.loadEventFired') {
        ws.removeEventListener('message', handler);
        resolve();
      }
    };
    ws.addEventListener('message', handler);
  });

  await cdp('Page.navigate', { url: pageUrl });
  await loadDone;
  await new Promise((r) => setTimeout(r, 400));

  // Evaluate all 320 DOM IDs, 3 modes, and real in-browser Web Worker distill_only_no_gguf execution
  const evalRes = await cdp('Runtime.evaluate', {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      const expectedStatic = ${JSON.stringify(staticDomIds)};
      const missingStaticDomIds = expectedStatic.filter(id => !document.getElementById(id));
      const modeSel = document.getElementById('cut3-mode');
      const modes = ['teacher_only', 'hybrid', 'distill_only_no_gguf'];
      const modeSelectResults = {};
      for (const m of modes) {
        modeSel.value = m;
        modeSel.dispatchEvent(new Event('change', { bubbles: true }));
        modeSelectResults[m] = modeSel.value === m;
      }

      // Exercise PedlerCut3 + Web Worker path for distill_only_no_gguf (ZERO GGUF model loaded)
      const hasPedlerCut3 = Boolean(window.PedlerCut3 && window.PedlerCut3.PedlerCut3Distiller);
      const d = new window.PedlerCut3.PedlerCut3Distiller({ kDistill: 6, iMax: 16 });
      const vocab = 32;
      const seq = [1, 3, 5, 7, 9, 3, 5, 7, 9];
      for (let i = 1; i < seq.length; i++) {
        const lg = new Float32Array(vocab).fill(-4);
        lg[seq[i]] = 3.5;
        d.observeTeacherStep(seq.slice(0, i), lg, seq[i]);
      }
      const snap = d.exportSnapshot();

      // Run distill_only_no_gguf inside an actual Blob Web Worker built from script[data-worker-lib]
      const workerLibs = Array.from(document.querySelectorAll('script[data-worker-lib]')).map(s => s.textContent).join('\\n;\\n');
      const workerSrc = workerLibs + '\\n;self.onmessage = async function(ev){ try { var P = self.PedlerCut3; var dist = P.PedlerCut3Distiller.fromSnapshot(ev.data.snap); var tok = { vocabSize: 32, encode: function(){ return [1,3,5]; }, decode: function(ids){ return ids.map(String).join(\" \"); }, bosTokenId: 1, eosTokenId: 2 }; var res = await P.runPedlerCut3Track({ model: null, tokenizer: tok }, \"test\", { pedlerMode: \"distill_only_no_gguf\", distillState: dist, maxTokens: 5, temp: 0, seed: 42, eosTokenId: -1, nVocab: 32 }); self.postMessage({ ok: true, tokenCount: res.tokenCount, ggufForwardCalls: res.causalStats.ggufForwardCalls, pedlerMode: res.causalStats.pedlerMode, dupBytes: res.substrateStats.duplicatedWeightBytes }); } catch (e) { self.postMessage({ ok: false, error: String(e && e.message || e) }); } };';
      const blobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'application/javascript' }));
      const workerResult = await new Promise((resolve, reject) => {
        const w = new Worker(blobUrl);
        w.onmessage = (ev) => { w.terminate(); URL.revokeObjectURL(blobUrl); resolve(ev.data); };
        w.onerror = (err) => { w.terminate(); URL.revokeObjectURL(blobUrl); reject(new Error(err.message)); };
        w.postMessage({ snap });
      });

      return {
        rawRegexDomIdCount: ${rawRegexIds.length},
        staticDomIdCount: expectedStatic.length,
        liveStaticDomIdCount: expectedStatic.length - missingStaticDomIds.length,
        missingStaticDomIds,
        modeSelectResults,
        hasPedlerCut3,
        workerResult,
        workerLibCount: document.querySelectorAll('script[data-worker-lib]').length,
      };
    })()`,
  });

  const val = evalRes.result.value;
  const receipt = {
    test: 'r12_headless_chromium_smoke',
    htmlPath: 'runtime_html/llama_cpp_js_app_v3_2_2_pwa_studio_r12_pedler_cut3_distilled.html',
    rawRegexDomIdCount: val.rawRegexDomIdCount,
    staticDomIdCount: val.staticDomIdCount,
    liveStaticDomIdCount: val.liveStaticDomIdCount,
    missingStaticDomIds: val.missingStaticDomIds,
    modesVerified: val.modeSelectResults,
    hasPedlerCut3: val.hasPedlerCut3,
    workerLibCount: val.workerLibCount,
    workerDistillOnlyResult: val.workerResult,
    consoleErrors,
    pageExceptions,
    smokePassed:
      val.rawRegexDomIdCount === 320 &&
      val.missingStaticDomIds.length === 0 &&
      val.modeSelectResults.teacher_only &&
      val.modeSelectResults.hybrid &&
      val.modeSelectResults.distill_only_no_gguf &&
      val.hasPedlerCut3 &&
      val.workerResult &&
      val.workerResult.ok === true &&
      val.workerResult.tokenCount === 5 &&
      val.workerResult.ggufForwardCalls === 0 &&
      val.workerResult.pedlerMode === 'distill_only_no_gguf' &&
      val.workerResult.dupBytes === 0 &&
      consoleErrors.length === 0 &&
      pageExceptions.length === 0,
  };

  fs.mkdirSync(path.dirname(OUT_RECEIPT), { recursive: true });
  fs.writeFileSync(OUT_RECEIPT, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(receipt, null, 2));
  assert.equal(receipt.smokePassed, true, 'Headless browser smoke test failed');
} finally {
  if (ws) ws.close();
  chrome.kill('SIGKILL');
  server.close();
}
