// src/pedler/schema.mjs
// Strict schema validators for pedler_distilled_states_v1 and pedler_distilled_graph_v1,
// plus SHA-256 provenance manifest emitter. Zero external dependencies.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function isFiniteNum(x) {
  return typeof x === 'number' && Number.isFinite(x);
}

function isNonNegInt(x) {
  return Number.isInteger(x) && x >= 0;
}

export function validateDistilledStatesV1(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, schema: 'pedler_distilled_states_v1', errors: ['Root must be a JSON object'] };
  }
  if (obj.schema !== 'pedler_distilled_states_v1') {
    errors.push(`schema must be 'pedler_distilled_states_v1', got ${JSON.stringify(obj.schema)}`);
  }
  if (!obj.cfg || typeof obj.cfg !== 'object') {
    errors.push('cfg object is required');
  } else {
    if (!isNonNegInt(obj.cfg.kDistill) || obj.cfg.kDistill < 1) errors.push('cfg.kDistill must be positive integer');
    if (!isNonNegInt(obj.cfg.iMax) || obj.cfg.iMax < 1) errors.push('cfg.iMax must be positive integer');
    if (!isNonNegInt(obj.cfg.distillNodeBudget) || obj.cfg.distillNodeBudget < 1) {
      errors.push('cfg.distillNodeBudget must be positive integer');
    }
  }
  if (!Array.isArray(obj.states)) {
    errors.push('states must be an array');
  } else {
    const iMax = (obj.cfg && isNonNegInt(obj.cfg.iMax)) ? obj.cfg.iMax : 16;
    for (let i = 0; i < obj.states.length; i += 1) {
      const st = obj.states[i];
      if (!Array.isArray(st) || st.length !== 4) {
        errors.push(`states[${i}] must be a 4-tuple [id, tier, hits, edges]`);
        break;
      }
      if (typeof st[0] !== 'string' || st[0].length === 0) errors.push(`states[${i}][0] id must be non-empty string`);
      if (!isNonNegInt(st[1]) || st[1] < 1) errors.push(`states[${i}][1] tier must be positive integer`);
      if (!isNonNegInt(st[2])) errors.push(`states[${i}][2] hits must be non-negative integer`);
      if (!Array.isArray(st[3])) {
        errors.push(`states[${i}][3] edges must be an array`);
      } else {
        for (let j = 0; j < st[3].length; j += 1) {
          const e = st[3][j];
          if (!Array.isArray(e) || e.length !== 3) {
            errors.push(`states[${i}].edges[${j}] must be [tok, weight, rarePinFlag]`);
            break;
          }
          if (!isNonNegInt(e[0])) errors.push(`states[${i}].edges[${j}][0] tok must be non-negative integer`);
          if (!Number.isInteger(e[1]) || Math.abs(e[1]) > iMax) {
            errors.push(`states[${i}].edges[${j}][1] weight must be integer in [-${iMax}, ${iMax}]`);
          }
          if (e[2] !== 0 && e[2] !== 1) errors.push(`states[${i}].edges[${j}][2] rarePinFlag must be 0 or 1`);
        }
      }
      if (errors.length > 20) break;
    }
  }
  if (!Array.isArray(obj.unigrams)) {
    errors.push('unigrams must be an array');
  } else {
    for (let i = 0; i < obj.unigrams.length; i += 1) {
      const u = obj.unigrams[i];
      if (!Array.isArray(u) || u.length !== 2 || !isNonNegInt(u[0]) || !isNonNegInt(u[1])) {
        errors.push(`unigrams[${i}] must be [tokId, count] of non-negative integers`);
        break;
      }
    }
  }
  if (!obj.stats || typeof obj.stats !== 'object') {
    errors.push('stats object is required');
  } else {
    if (obj.stats.duplicatedWeightBytes !== 0) {
      errors.push(`Invariant violation: stats.duplicatedWeightBytes must be 0, got ${obj.stats.duplicatedWeightBytes}`);
    }
    if (obj.stats.backpropOps !== 0) {
      errors.push(`Invariant violation: stats.backpropOps must be 0, got ${obj.stats.backpropOps}`);
    }
  }
  return {
    valid: errors.length === 0,
    schema: 'pedler_distilled_states_v1',
    stateCount: Array.isArray(obj.states) ? obj.states.length : 0,
    unigramCount: Array.isArray(obj.unigrams) ? obj.unigrams.length : 0,
    errors,
  };
}

export function validateDistilledGraphV1(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, schema: 'pedler_distilled_graph_v1', errors: ['Root must be a JSON object'] };
  }
  if (obj.schema !== 'pedler_distilled_graph_v1') {
    errors.push(`schema must be 'pedler_distilled_graph_v1', got ${JSON.stringify(obj.schema)}`);
  }
  if (typeof obj.modelFingerprint !== 'string') errors.push('modelFingerprint must be a string');
  if (!obj.cfg || typeof obj.cfg !== 'object') {
    errors.push('cfg object is required');
  } else {
    for (const k of ['maxDeltaNodes', 'maxDeltaEdges', 'maxOutPerNode', 'iMax', 'nodeBudget']) {
      if (!isNonNegInt(obj.cfg[k]) || obj.cfg[k] < 1) errors.push(`cfg.${k} must be positive integer`);
    }
  }
  if (!Array.isArray(obj.nodes)) {
    errors.push('nodes must be an array');
  } else {
    const iMax = (obj.cfg && isNonNegInt(obj.cfg.iMax)) ? obj.cfg.iMax : 16;
    for (let i = 0; i < obj.nodes.length; i += 1) {
      const n = obj.nodes[i];
      if (!Array.isArray(n) || n.length !== 11) {
        errors.push(`nodes[${i}] must be an 11-tuple [id, coarseId, tier, ternarySig, firstPos, lastPos, lastTap, hits, entropy, l1Sum, edges]`);
        break;
      }
      if (typeof n[0] !== 'string' || n[0].length === 0) errors.push(`nodes[${i}][0] id must be non-empty string`);
      if (n[1] !== null && n[1] !== undefined && typeof n[1] !== 'string') errors.push(`nodes[${i}][1] coarseId must be string or null`);
      if (!isNonNegInt(n[2])) errors.push(`nodes[${i}][2] tier must be non-negative integer`);
      const edges = n[10];
      if (!Array.isArray(edges)) {
        errors.push(`nodes[${i}] trailing edges must be an array`);
      } else {
        for (let j = 0; j < edges.length; j += 1) {
          const e = edges[j];
          if (!Array.isArray(e) || e.length < 2 || !isNonNegInt(e[0]) || !isFiniteNum(e[1]) || Math.abs(e[1]) > iMax) {
            errors.push(`nodes[${i}].edges[${j}] invalid edge tuple`);
            break;
          }
        }
      }
      if (errors.length > 20) break;
    }
  }
  if (obj.aliases !== undefined && !Array.isArray(obj.aliases)) errors.push('aliases must be an array');
  if (obj.distiller !== undefined && obj.distiller !== null) {
    const sub = validateDistilledStatesV1(obj.distiller);
    if (!sub.valid) {
      for (const err of sub.errors) errors.push(`distiller.${err}`);
    }
  }
  if (obj.stats && typeof obj.stats === 'object') {
    if (obj.stats.duplicatedWeightBytes !== undefined && obj.stats.duplicatedWeightBytes !== 0) {
      errors.push(`Invariant violation: stats.duplicatedWeightBytes must be 0, got ${obj.stats.duplicatedWeightBytes}`);
    }
  }
  return {
    valid: errors.length === 0,
    schema: 'pedler_distilled_graph_v1',
    nodeCount: Array.isArray(obj.nodes) ? obj.nodes.length : 0,
    aliasCount: Array.isArray(obj.aliases) ? obj.aliases.length : 0,
    hasDistiller: Boolean(obj.distiller),
    errors,
  };
}

export function validateAnyPedlerArtifact(obj) {
  if (obj && obj.schema === 'pedler_distilled_graph_v1') return validateDistilledGraphV1(obj);
  if (obj && obj.schema === 'pedler_distilled_states_v1') return validateDistilledStatesV1(obj);
  return {
    valid: false,
    schema: obj && obj.schema ? String(obj.schema) : 'unknown',
    errors: [`Unsupported or missing schema: ${JSON.stringify(obj && obj.schema)}`],
  };
}

export function sha256File(filePath) {
  const bytes = fs.readFileSync(filePath);
  return {
    bytes: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
}

export function emitProvenanceManifest(filePaths, outPath = null) {
  const entries = [];
  for (const fp of filePaths) {
    const abs = path.resolve(fp);
    const { bytes, sha256 } = sha256File(abs);
    entries.push({
      path: fp,
      bytes,
      sha256,
    });
  }
  const manifest = {
    schema: 'pedler_provenance_manifest_v1',
    createdAtIso: new Date().toISOString(),
    releaseGate: 'R9 HOLD',
    publicTarget: 'none',
    neaConfirm: 'PENDING',
    entryCount: entries.length,
    entries,
  };
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  }
  return manifest;
}
