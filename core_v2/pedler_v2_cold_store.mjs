// Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only
// core_v2/pedler_v2_cold_store.mjs
// Closure 3: Strict append-only F-monotonicity via active-tier L1 decay + cold-tier paging.
// Edges decayed out of the O(1) active tier are NEVER deleted; they are appended to cold storage
// (in-memory/file-backed JSONL for Node CLI, IndexedDB/OPFS-compatible adapter interface for browser).

import fs from 'node:fs';
import path from 'node:path';

/**
 * Append-only cold-tier edge store guaranteeing F_0 subseteq F_t subseteq F_{t+1}.
 */
export class ColdTierEdgeStore {
  constructor({ backingFile = null, indexedDbAdapter = null } = {}) {
    this.backingFile = backingFile;
    this.indexedDbAdapter = indexedDbAdapter; // Optional browser IndexedDB/OPFS adapter
    this.records = []; // Strictly append-only
    this.edgeIds = new Set(); // Exact union of all demoted edge IDs
    this.byEdgeId = new Map(); // edgeId -> latest cold snapshot
    this.demotionEvents = 0;
  }

  append(record) {
    if (!record || !record.edgeId) {
      throw new TypeError('Cold-tier record requires edgeId');
    }
    const frozen = {
      edgeId: String(record.edgeId),
      fromId: String(record.fromId ?? ''),
      tok: Number(record.tok),
      lastWeight: Number(record.lastWeight),
      polarity: Number(record.polarity ?? (record.lastWeight > 0 ? 1 : (record.lastWeight < 0 ? -1 : 0))),
      step: Number(record.step ?? 0),
      reason: String(record.reason ?? 'ACTIVE_L1_DECAY_DEMOTION'),
    };
    this.records.push(frozen);
    this.edgeIds.add(frozen.edgeId);
    this.byEdgeId.set(frozen.edgeId, frozen);
    this.demotionEvents += 1;

    if (this.backingFile) {
      fs.mkdirSync(path.dirname(path.resolve(this.backingFile)), { recursive: true });
      fs.appendFileSync(this.backingFile, JSON.stringify(frozen) + '\n', 'utf8');
    }
    if (this.indexedDbAdapter && typeof this.indexedDbAdapter.append === 'function') {
      this.indexedDbAdapter.append(frozen);
    }
    return frozen;
  }

  has(edgeId) {
    return this.edgeIds.has(String(edgeId));
  }

  get(edgeId) {
    return this.byEdgeId.get(String(edgeId)) || null;
  }

  totalUniqueEdges() {
    return this.edgeIds.size;
  }

  exportRecords() {
    return this.records.slice();
  }
}

/**
 * Non-destructive active-tier L1 budget decay with cold-tier paging.
 * Active edges exceeding `budget` are attenuated by 1 toward 0; any edge reaching 0
 * is demoted to `coldStore` (NEVER deleted from total F = active U cold).
 *
 * Returns { activeL1, demotedCount, decrementedCount, activeSize, coldUniqueSize }.
 */
export function demoteDecayPass(nodeId, activeOutMap, budget, protectSet, coldStore, step = 0) {
  let l1 = 0;
  for (const w of activeOutMap.values()) l1 += Math.abs(w);

  let guard = 0;
  let demotedCount = 0;
  let totalDecremented = 0;

  while (l1 > budget && activeOutMap.size > 0 && guard < 64) {
    guard += 1;
    const toDemote = [];
    let newL1 = 0;
    let decremented = 0;

    for (const [tok, w] of activeOutMap.entries()) {
      if (protectSet && protectSet.has(tok) && Math.abs(w) <= 1) {
        newL1 += Math.abs(w);
        continue;
      }
      const nw = w > 0 ? w - 1 : (w < 0 ? w + 1 : 0);
      if (nw === 0) {
        toDemote.push([tok, w]);
      } else {
        activeOutMap.set(tok, nw);
        newL1 += Math.abs(nw);
      }
      decremented += 1;
      totalDecremented += 1;
    }

    for (let i = 0; i < toDemote.length; i += 1) {
      const [tok, prevW] = toDemote[i];
      const edgeId = `${nodeId}->${tok}`;
      if (coldStore) {
        coldStore.append({
          edgeId,
          fromId: nodeId,
          tok,
          lastWeight: prevW,
          step,
          reason: 'ACTIVE_L1_DECAY_DEMOTION',
        });
      }
      activeOutMap.delete(tok);
      demotedCount += 1;
    }

    l1 = newL1;
    if (decremented === 0) break;
  }

  return {
    activeL1: l1,
    demotedCount,
    totalDecremented,
    activeSize: activeOutMap.size,
    coldUniqueSize: coldStore ? coldStore.totalUniqueEdges() : 0,
  };
}

/**
 * Exact set-monotonicity verifier: every edge ID in prevSet must still exist in curSet.
 */
export function verifyFMonotonicity(prevSet, curSet) {
  let missing = 0;
  for (const id of prevSet) {
    if (!curSet.has(id)) missing += 1;
  }
  return {
    monotonic: missing === 0,
    prevCount: prevSet.size,
    curCount: curSet.size,
    missingEdges: missing,
  };
}

/**
 * Append-only integrity verifier & sidecar index builder (.idx) for fast cold-tier lookups.
 */
export function verifyAppendOnlyIntegrity(coldStore) {
  const seenIds = new Map();
  let lastStep = -1;
  let stepRegressions = 0;
  for (let i = 0; i < coldStore.records.length; i += 1) {
    const r = coldStore.records[i];
    if (r.step < lastStep) stepRegressions += 1;
    lastStep = r.step;
    seenIds.set(r.edgeId, i);
  }
  return {
    ok: stepRegressions === 0 && seenIds.size === coldStore.edgeIds.size,
    recordCount: coldStore.records.length,
    uniqueEdgeCount: coldStore.edgeIds.size,
    stepRegressions,
  };
}

/**
 * Write a compact indexed cold-tier sidecar (.idx) alongside the JSONL cold store.
 */
export function writeColdTierIndex(coldStore, idxFilePath) {
  const index = {};
  for (let i = 0; i < coldStore.records.length; i += 1) {
    index[coldStore.records[i].edgeId] = i;
  }
  fs.mkdirSync(path.dirname(path.resolve(idxFilePath)), { recursive: true });
  fs.writeFileSync(idxFilePath, JSON.stringify({ schema: 'pedler_cold_idx_v1', count: coldStore.records.length, index }) + '\n', 'utf8');
  return { idxFilePath, entryCount: Object.keys(index).length };
}

/**
 * Packed typed-array hot-tier edge view for high-throughput (>100 tok/s) inference on large graphs.
 */
export class PackedHotEdges {
  constructor(tokIds, weights) {
    this.tokIds = tokIds instanceof Int32Array ? tokIds : Int32Array.from(tokIds);
    this.weights = weights instanceof Int16Array ? weights : Int16Array.from(weights);
    this.length = this.tokIds.length;
  }

  static fromMap(outMap) {
    const toks = new Int32Array(outMap.size);
    const ws = new Int16Array(outMap.size);
    let i = 0;
    for (const [tok, w] of outMap.entries()) {
      toks[i] = tok;
      ws[i] = w;
      i += 1;
    }
    return new PackedHotEdges(toks, ws);
  }

  accumulate(outLogits, factor) {
    for (let i = 0; i < this.length; i += 1) {
      const tok = this.tokIds[i];
      if (tok >= 0 && tok < outLogits.length) {
        outLogits[tok] += factor * this.weights[i];
      }
    }
  }
}
