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

const VALID_OPERATOR_KINDS = new Set(['ternary_linear', 'lag_binder', 'inhibitory_gate', 'routing_mux']);

export function validateDistilledStatesV2(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, schema: 'pedler_distilled_states_v2', errors: ['Root must be a JSON object'] };
  }
  if (obj.schema !== 'pedler_distilled_states_v2' && obj.schema !== 'pedler_distilled_states_v2.1') {
    errors.push(`schema must be 'pedler_distilled_states_v2' or 'pedler_distilled_states_v2.1', got ${JSON.stringify(obj.schema)}`);
  }
  if (!obj.areas || typeof obj.areas !== 'object') {
    errors.push('areas object (L0, L1, L2) is required');
  } else {
    for (const area of ['L0', 'L1', 'L2']) {
      if (!Array.isArray(obj.areas[area])) {
        errors.push(`areas.${area} must be an array`);
        continue;
      }
      for (let i = 0; i < obj.areas[area].length; i += 1) {
        const n = obj.areas[area][i];
        if (!n || typeof n.id !== 'string' || n.id.length === 0) {
          errors.push(`areas.${area}[${i}].id must be non-empty string`);
        }
        if (!VALID_OPERATOR_KINDS.has(n.kind)) {
          errors.push(`areas.${area}[${i}].kind '${n.kind}' not in closed operator basis`);
        }
        if (typeof n.temperature !== 'number' || n.temperature < 0) {
          errors.push(`areas.${area}[${i}].temperature must be >= 0`);
        }
        if (n.polarity !== -1 && n.polarity !== 0 && n.polarity !== 1) {
          errors.push(`areas.${area}[${i}].polarity must be balanced ternary {-1,0,+1}`);
        }
        if (errors.length > 20) break;
      }
    }
  }
  if (!obj.coldTier || typeof obj.coldTier !== 'object' || !isNonNegInt(obj.coldTier.uniqueEdges)) {
    errors.push('coldTier.uniqueEdges non-negative integer is required');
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
    if (obj.stats.ggufForwardCalls !== 0) {
      errors.push(`Invariant violation: stats.ggufForwardCalls must be 0, got ${obj.stats.ggufForwardCalls}`);
    }
  }
  // Optional v2.1 blocks: gating, calibration, routing (reject shadow float master weights or non-integer calibration tables)
  if (obj.shadowFloatWeights !== undefined || obj.floatMasterWeights !== undefined) {
    errors.push('Invariant violation: shadow float master weights are forbidden');
  }
  if (obj.gating !== undefined) {
    if (!obj.gating || typeof obj.gating !== 'object') {
      errors.push('gating must be an object');
    } else {
      for (const k of ['wTok', 'wNgram', 'minSupportScore']) {
        if (obj.gating[k] !== undefined && !isNonNegInt(obj.gating[k])) {
          errors.push(`gating.${k} must be a non-negative integer`);
        }
      }
      if (obj.gating.b4nContextFloor !== undefined && (!isFiniteNum(obj.gating.b4nContextFloor) || obj.gating.b4nContextFloor < 0 || obj.gating.b4nContextFloor > 1)) {
        errors.push('gating.b4nContextFloor must be finite in [0, 1]');
      }
    }
  }
  if (obj.calibration !== undefined) {
    if (!obj.calibration || typeof obj.calibration !== 'object') {
      errors.push('calibration must be an object');
    } else {
      const { s0, s1, s2, tau, table } = obj.calibration;
      if (s0 !== undefined && s0 !== 0) errors.push('calibration.s0 must be 0');
      if (s1 !== undefined && (!Number.isInteger(s1) || s1 < 0 || s1 > 2)) errors.push('calibration.s1 must be integer in {0,1,2}');
      if (s2 !== undefined && (!Number.isInteger(s2) || s2 < 0 || s2 > 3)) errors.push('calibration.s2 must be integer in {0,1,2,3}');
      if (tau !== undefined && (!isFiniteNum(tau) || tau < 0.5 || tau > 8.0)) errors.push('calibration.tau must be in [0.5, 8.0]');
      if (table !== undefined) {
        if (!Array.isArray(table) || !table.every((v) => Number.isInteger(v))) {
          errors.push('calibration.table must be an array of integers (no float master weights)');
        }
      }
    }
  }
  if (obj.routing !== undefined) {
    if (!obj.routing || typeof obj.routing !== 'object') {
      errors.push('routing must be an object');
    } else if (obj.routing.areas !== undefined && (!Array.isArray(obj.routing.areas) || !obj.routing.areas.every((a) => typeof a === 'string'))) {
      errors.push('routing.areas must be an array of string area IDs');
    }
  }
  return {
    valid: errors.length === 0,
    schema: obj.schema || 'pedler_distilled_states_v2',
    counts: {
      L0: obj.areas && Array.isArray(obj.areas.L0) ? obj.areas.L0.length : 0,
      L1: obj.areas && Array.isArray(obj.areas.L1) ? obj.areas.L1.length : 0,
      L2: obj.areas && Array.isArray(obj.areas.L2) ? obj.areas.L2.length : 0,
    },
    errors,
  };
}

/**
 * Pure non-mutating hydration helper: fills default v2.1 gating/calibration/routing blocks
 * for legacy v2 checkpoints while preserving the original object untouched.
 */
export function hydrateV2ToV2_1Defaults(doc) {
  if (!doc || typeof doc !== 'object') {
    throw new TypeError('hydrateV2ToV2_1Defaults expected an object');
  }
  return {
    ...doc,
    gating: {
      wTok: 16,
      wNgram: 32,
      minEll: 2,
      minSupportScore: 4,
      b4nContextFloor: 0.35,
      entropyCeiling: 0.72,
      marginFloor: 0.12,
      ...(doc.gating || {}),
    },
    calibration: {
      s0: 0,
      s1: 0,
      s2: 0,
      tau: 1.0,
      ...(doc.calibration || {}),
    },
    routing: {
      areas: ['A0_CHAT', 'A1_C', 'A2_JSPY'],
      forbidCrossAreaMerge: true,
      ...(doc.routing || {}),
    },
  };
}

export function validateDistilledGraphV2(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, schema: 'pedler_distilled_graph_v2', errors: ['Root must be a JSON object'] };
  }
  if (obj.schema !== 'pedler_distilled_graph_v2') {
    errors.push(`schema must be 'pedler_distilled_graph_v2', got ${JSON.stringify(obj.schema)}`);
  }
  if (obj.fMonotonicColdTier !== true) errors.push('fMonotonicColdTier must be true');
  if (!obj.statesV2) {
    errors.push('statesV2 payload is required');
  } else {
    const sub = validateDistilledStatesV2(obj.statesV2);
    if (!sub.valid) {
      for (const e of sub.errors) errors.push(`statesV2.${e}`);
    }
  }
  if (obj.stats && (obj.stats.duplicatedWeightBytes !== 0 || obj.stats.backpropOps !== 0)) {
    errors.push('Invariant violation: stats.duplicatedWeightBytes and backpropOps must both be 0');
  }
  return {
    valid: errors.length === 0,
    schema: 'pedler_distilled_graph_v2',
    errors,
  };
}

export function validateAnyPedlerArtifact(obj) {
  if (obj && obj.schema === 'pedler_distilled_graph_v2') return validateDistilledGraphV2(obj);
  if (obj && (obj.schema === 'pedler_distilled_states_v2' || obj.schema === 'pedler_distilled_states_v2.1')) return validateDistilledStatesV2(obj);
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
