/**
 * structural_frame_operator.mjs
 *
 * PEDLER Bottleneck 1: Discrete Slot-Binding / Structural Frame Operator within (*)
 * Pure ESM Node.js module (zero external dependencies, zero GGUF, zero global backprop,
 * zero n-gram splicing, zero whole-program flat lookup tables).
 *
 * Governance alignment:
 *  - AF-PEDLER-03: Biomimetic, macro-constructive, micro-adaptive.
 *  - Track A GroundedConstructionEngine: Goldberg slot-filler constructions +
 *    fail-safe ABSTAIN on ungrounded slots.
 */

export const PORT_TYPES = Object.freeze({
  FUNC_SIG: 'FUNC_SIG',
  PARAM_LIST: 'PARAM_LIST',
  LOCAL_VARS: 'LOCAL_VARS',
  LOOP_SKELETON: 'LOOP_SKELETON',
  BRANCH_GUARD: 'BRANCH_GUARD',
  BODY_BLOCK: 'BODY_BLOCK',
  RETURN_EXPR: 'RETURN_EXPR',
});

export const TRIT = Object.freeze({
  INHIBIT: -1, // undeclared, shadowed, closed-scope, uninitialized read, or type mismatch
  NEUTRAL: 0,  // untyped/polymorphic neutral or unpinned literal/operator token
  BIND: 1,     // active, visible, unshadowed, type-compatible identifier binding
});

/**
 * Discrete balanced-ternary type compatibility check.
 * Returns TRIT.BIND (+1), TRIT.NEUTRAL (0), or TRIT.INHIBIT (-1).
 */
export function checkTypeCompat(actualType, requiredType, lang) {
  if (!requiredType || requiredType === 'any') return TRIT.NEUTRAL;
  if (lang === 'python' || lang === 'js') {
    if (!actualType || actualType === 'any') return TRIT.NEUTRAL;
  }
  if (actualType === requiredType) return TRIT.BIND;
  // Narrowing/widening rules for C11 integer arithmetic
  if (actualType === 'int' && (requiredType === 'index' || requiredType === 'size' || requiredType === 'number')) {
    return TRIT.BIND;
  }
  if ((actualType === 'index' || actualType === 'size') && requiredType === 'int') {
    return TRIT.BIND;
  }
  if (actualType === 'int_array' && requiredType === 'array') {
    return TRIT.BIND;
  }
  return TRIT.INHIBIT;
}

/**
 * Open scope stack with closed-scope ledger for strict lateral inhibition.
 */
export class ScopeStack {
  constructor(lang) {
    this.lang = lang;
    this.nextScopeId = 1;
    this.frames = [];
    this.closedSymbols = new Map(); // name -> BindingRecord[]
    this.history = []; // audit log of push/pop/bind/veto
  }

  get current() {
    return this.frames[this.frames.length - 1] || null;
  }

  get depth() {
    return this.frames.length;
  }

  pushScope(kind, openDelim = '', closeDelim = '') {
    const frame = {
      id: this.nextScopeId++,
      kind,
      depth: this.frames.length,
      openDelim,
      closeDelim,
      bindings: new Map(),
      closed: false,
    };
    this.frames.push(frame);
    this.history.push({ op: 'PUSH_SCOPE', scopeId: frame.id, kind, depth: frame.depth });
    return frame;
  }

  popScope() {
    if (this.frames.length === 0) {
      throw new Error('SCOPE_UNDERFLOW: Attempted to pop from empty ScopeStack');
    }
    const frame = this.frames.pop();
    frame.closed = true;
    for (const [name, rec] of frame.bindings.entries()) {
      rec.closed = true;
      if (!this.closedSymbols.has(name)) {
        this.closedSymbols.set(name, []);
      }
      this.closedSymbols.get(name).push(rec);
    }
    this.history.push({ op: 'POP_SCOPE', scopeId: frame.id, kind: frame.kind, depth: frame.depth });
    return frame;
  }

  declare(name, type, role = 'local', originPort = PORT_TYPES.LOCAL_VARS, initialized = false) {
    const frame = this.current;
    if (!frame) {
      throw new Error(`NO_OPEN_SCOPE: Cannot declare '${name}'`);
    }
    // Mark any outer binding of the same name as shadowed
    let shadowedFrom = null;
    for (let i = this.frames.length - 2; i >= 0; i--) {
      if (this.frames[i].bindings.has(name)) {
        shadowedFrom = this.frames[i].id;
        break;
      }
    }
    const rec = {
      name,
      type,
      role,
      originPort,
      declaredInScopeId: frame.id,
      initialized,
      closed: false,
      shadowedFrom,
    };
    frame.bindings.set(name, rec);
    this.history.push({
      op: 'DECLARE',
      name,
      type,
      scopeId: frame.id,
      shadowedFrom,
    });
    return rec;
  }

  markInitialized(name) {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const rec = this.frames[i].bindings.get(name);
      if (rec) {
        rec.initialized = true;
        return rec;
      }
    }
    return null;
  }

  /**
   * Look up the innermost active (unshadowed) binding for `name`.
   */
  resolveActive(name) {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const rec = this.frames[i].bindings.get(name);
      if (rec) return rec;
    }
    return null;
  }

  /**
   * Balanced-ternary lateral inhibition evaluator for a candidate identifier slot.
   * Returns { trit, reason, binding }.
   */
  evaluateTrit(name, { requiredType = null, access = 'read', expectedScopeId = null } = {}) {
    const active = this.resolveActive(name);

    if (!active) {
      if (this.closedSymbols.has(name)) {
        return { trit: TRIT.INHIBIT, reason: 'CLOSED_SCOPE', binding: null };
      }
      return { trit: TRIT.INHIBIT, reason: 'UNDECLARED', binding: null };
    }

    if (expectedScopeId !== null && active.declaredInScopeId !== expectedScopeId) {
      return { trit: TRIT.INHIBIT, reason: 'SHADOWED', binding: active };
    }

    if (access === 'read' && !active.initialized) {
      return { trit: TRIT.INHIBIT, reason: 'UNINITIALIZED_READ', binding: active };
    }

    if (requiredType) {
      const compat = checkTypeCompat(active.type, requiredType, this.lang);
      if (compat === TRIT.INHIBIT) {
        return { trit: TRIT.INHIBIT, reason: 'TYPE_MISMATCH', binding: active };
      }
      if (compat === TRIT.NEUTRAL) {
        return { trit: TRIT.NEUTRAL, reason: 'UNTYPED_NEUTRAL', binding: active };
      }
    }

    return { trit: TRIT.BIND, reason: 'ACTIVE_BOUND', binding: active };
  }

  /**
   * Lateral inhibition field across a candidate set of identifiers in current scope.
   */
  computeInhibitionVector(candidates, opts = {}) {
    const vec = new Map();
    for (const name of candidates) {
      vec.set(name, this.evaluateTrit(name, opts));
    }
    return vec;
  }
}

/**
 * Typed AST / Frame node constructor.
 */
export function makePortNode(portType, payload = {}, children = []) {
  if (!PORT_TYPES[portType]) {
    throw new Error(`UNKNOWN_PORT_TYPE: ${portType}`);
  }
  return { portType, payload, children };
}

/**
 * Grounded intent parser aligned with Track A GroundedConstructionEngine.
 * Extracts discrete (algo, strategy, lang) slots or returns ABSTAIN.
 */
export function parseIntentSlots(prompt) {
  const norm = String(prompt || '').toLowerCase().trim();

  let algo = null;
  if (/\bmerge[\s_-]?sort\b/.test(norm)) algo = 'merge_sort';
  else if (/\bbinary[\s_-]?search\b/.test(norm)) algo = 'binary_search';
  else if (/\bquick[\s_-]?sort\b/.test(norm)) algo = 'quicksort';

  let strategy = null;
  if (/\biterativ(e|ely)\b/.test(norm)) strategy = 'iterative';
  else if (/\brecursiv(e|ely)\b/.test(norm)) strategy = 'recursive';

  let lang = null;
  if (/\bin\s+(c|c11|c99)\b/.test(norm)) lang = 'c';
  else if (/\bin\s+(python|py|python3)\b/.test(norm)) lang = 'python';
  else if (/\bin\s+(js|javascript|node|esm)\b/.test(norm)) lang = 'js';

  if (!algo || !strategy || !lang) {
    return {
      status: 'ABSTAIN',
      reason: 'UNGROUNDED_INTENT_SLOTS',
      slots: { algo, strategy, lang },
    };
  }

  return {
    status: 'GROUNDED',
    slots: { algo, strategy, lang },
  };
}

/**
 * Reusable sub-operator builders (IR level, language-independent).
 * No whole-program memorized strings; each sub-operator exposes typed ports
 * and explicit identifier refs checked by ScopeStack.evaluateTrit().
 */
const ALGO_OPERATORS = {
  merge_sort: {
    iterative: () => {
      const params = [
        { name: 'arr', type: 'int_array', role: 'input_output' },
        { name: 'n', type: 'int', role: 'length' },
      ];
      const locals = [
        { name: 'buf', type: 'int_array', role: 'scratch', initExpr: { kind: 'alloc', size: 'n' } },
        { name: 'width', type: 'int', role: 'run_width', initExpr: { kind: 'lit', value: 1 } },
        { name: 'left', type: 'int', role: 'cursor', initExpr: { kind: 'lit', value: 0 } },
        { name: 'mid', type: 'int', role: 'pivot_mid', initExpr: { kind: 'lit', value: 0 } },
        { name: 'right', type: 'int', role: 'cursor_end', initExpr: { kind: 'lit', value: 0 } },
        { name: 'i', type: 'int', role: 'idx', initExpr: { kind: 'lit', value: 0 } },
        { name: 'j', type: 'int', role: 'idx', initExpr: { kind: 'lit', value: 0 } },
        { name: 'k', type: 'int', role: 'idx', initExpr: { kind: 'lit', value: 0 } },
      ];

      const mergeBody = makePortNode(PORT_TYPES.BODY_BLOCK, { label: 'merge_runs' }, [
        makePortNode(PORT_TYPES.BODY_BLOCK, {
          stmt: 'assign_min',
          target: 'mid',
          a: 'left + width',
          b: 'n',
          refs: ['left', 'width', 'n'],
        }),
        makePortNode(PORT_TYPES.BODY_BLOCK, {
          stmt: 'assign_min',
          target: 'right',
          a: 'left + 2 * width',
          b: 'n',
          refs: ['left', 'width', 'n'],
        }),
        makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'i', expr: 'left', refs: ['left'] }),
        makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'j', expr: 'mid', refs: ['mid'] }),
        makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'k', expr: 'left', refs: ['left'] }),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'while',
          cond: 'i < mid && j < right',
          refs: ['i', 'mid', 'j', 'right'],
        }, [
          makePortNode(PORT_TYPES.BRANCH_GUARD, {
            kind: 'if_else',
            cond: 'arr[i] <= arr[j]',
            refs: ['arr', 'i', 'j'],
            thenStmts: [
              { stmt: 'assign_indexed', target: 'buf', index: 'k', expr: 'arr[i]', refs: ['buf', 'k', 'arr', 'i'] },
              { stmt: 'inc', target: 'i', refs: ['i'] },
            ],
            elseStmts: [
              { stmt: 'assign_indexed', target: 'buf', index: 'k', expr: 'arr[j]', refs: ['buf', 'k', 'arr', 'j'] },
              { stmt: 'inc', target: 'j', refs: ['j'] },
            ],
          }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'inc', target: 'k', refs: ['k'] }),
        ]),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'while',
          cond: 'i < mid',
          refs: ['i', 'mid'],
        }, [
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign_indexed', target: 'buf', index: 'k', expr: 'arr[i]', refs: ['buf', 'k', 'arr', 'i'] }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'inc', target: 'i', refs: ['i'] }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'inc', target: 'k', refs: ['k'] }),
        ]),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'while',
          cond: 'j < right',
          refs: ['j', 'right'],
        }, [
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign_indexed', target: 'buf', index: 'k', expr: 'arr[j]', refs: ['buf', 'k', 'arr', 'j'] }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'inc', target: 'j', refs: ['j'] }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'inc', target: 'k', refs: ['k'] }),
        ]),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'for_range',
          iterVar: 'i',
          start: 'left',
          end: 'right',
          refs: ['i', 'left', 'right'],
        }, [
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign_indexed', target: 'arr', index: 'i', expr: 'buf[i]', refs: ['arr', 'i', 'buf'] }),
        ]),
      ]);

      return makePortNode(PORT_TYPES.FUNC_SIG, {
        name: 'merge_sort_iter',
        returnType: 'void',
        cleanupAlloc: 'buf',
      }, [
        makePortNode(PORT_TYPES.PARAM_LIST, { params }),
        makePortNode(PORT_TYPES.LOCAL_VARS, { locals }),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'while',
          cond: 'width < n',
          refs: ['width', 'n'],
        }, [
          makePortNode(PORT_TYPES.LOOP_SKELETON, {
            kind: 'for_step',
            iterVar: 'left',
            start: '0',
            end: 'n',
            step: '2 * width',
            refs: ['left', 'n', 'width'],
          }, [mergeBody]),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'width', expr: 'width * 2', refs: ['width'] }),
        ]),
      ]);
    },
  },

  binary_search: {
    recursive: () => {
      const params = [
        { name: 'arr', type: 'int_array', role: 'sorted_input' },
        { name: 'target', type: 'int', role: 'search_key' },
        { name: 'lo', type: 'int', role: 'low_bound' },
        { name: 'hi', type: 'int', role: 'high_bound' },
      ];
      const locals = [
        { name: 'mid', type: 'int', role: 'pivot_mid', initExpr: { kind: 'lit', value: 0 } },
      ];
      return makePortNode(PORT_TYPES.FUNC_SIG, {
        name: 'binary_search_rec',
        returnType: 'int',
      }, [
        makePortNode(PORT_TYPES.PARAM_LIST, { params }),
        makePortNode(PORT_TYPES.LOCAL_VARS, { locals }),
        makePortNode(PORT_TYPES.BRANCH_GUARD, {
          kind: 'if',
          cond: 'lo > hi',
          refs: ['lo', 'hi'],
          thenStmts: [
            { stmt: 'return', expr: '-1', refs: [] },
          ],
        }),
        makePortNode(PORT_TYPES.BODY_BLOCK, {
          stmt: 'assign_int_div2',
          target: 'mid',
          loVar: 'lo',
          hiVar: 'hi',
          refs: ['lo', 'hi'],
        }),
        makePortNode(PORT_TYPES.BRANCH_GUARD, {
          kind: 'if',
          cond: 'arr[mid] == target',
          refs: ['arr', 'mid', 'target'],
          thenStmts: [
            { stmt: 'return', expr: 'mid', refs: ['mid'] },
          ],
        }),
        makePortNode(PORT_TYPES.BRANCH_GUARD, {
          kind: 'if',
          cond: 'arr[mid] > target',
          refs: ['arr', 'mid', 'target'],
          thenStmts: [
            { stmt: 'return_call', fn: 'binary_search_rec', args: ['arr', 'target', 'lo', 'mid - 1'], refs: ['arr', 'target', 'lo', 'mid'] },
          ],
        }),
        makePortNode(PORT_TYPES.RETURN_EXPR, {
          stmt: 'return_call',
          fn: 'binary_search_rec',
          args: ['arr', 'target', 'mid + 1', 'hi'],
          refs: ['arr', 'target', 'mid', 'hi'],
        }),
      ]);
    },
  },

  quicksort: {
    iterative: () => {
      const params = [
        { name: 'arr', type: 'int_array', role: 'input_output' },
        { name: 'len', type: 'int', role: 'length' },
      ];
      const locals = [
        { name: 'stack', type: 'int_array', role: 'explicit_stack', initExpr: { kind: 'empty_stack' } },
        { name: 'lo', type: 'int', role: 'low_bound', initExpr: { kind: 'lit', value: 0 } },
        { name: 'hi', type: 'int', role: 'high_bound', initExpr: { kind: 'lit', value: 0 } },
        { name: 'pivot', type: 'int', role: 'pivot_val', initExpr: { kind: 'lit', value: 0 } },
        { name: 'i', type: 'int', role: 'partition_idx', initExpr: { kind: 'lit', value: 0 } },
        { name: 'j', type: 'int', role: 'scan_idx', initExpr: { kind: 'lit', value: 0 } },
        { name: 'tmp', type: 'int', role: 'swap_tmp', initExpr: { kind: 'lit', value: 0 } },
      ];
      return makePortNode(PORT_TYPES.FUNC_SIG, {
        name: 'quicksort_iter',
        returnType: 'void',
      }, [
        makePortNode(PORT_TYPES.PARAM_LIST, { params }),
        makePortNode(PORT_TYPES.LOCAL_VARS, { locals }),
        makePortNode(PORT_TYPES.BRANCH_GUARD, {
          kind: 'if',
          cond: 'len <= 1',
          refs: ['len'],
          thenStmts: [{ stmt: 'return_void', refs: [] }],
        }),
        makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'stack_push_pair', stack: 'stack', a: '0', b: 'len - 1', refs: ['stack', 'len'] }),
        makePortNode(PORT_TYPES.LOOP_SKELETON, {
          kind: 'while',
          cond: 'stack.length > 0',
          refs: ['stack'],
        }, [
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'stack_pop_pair', stack: 'stack', a: 'lo', b: 'hi', refs: ['stack'] }),
          makePortNode(PORT_TYPES.BRANCH_GUARD, {
            kind: 'if',
            cond: 'lo >= hi',
            refs: ['lo', 'hi'],
            thenStmts: [{ stmt: 'continue', refs: [] }],
          }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'pivot', expr: 'arr[hi]', refs: ['arr', 'hi'] }),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'assign', target: 'i', expr: 'lo', refs: ['lo'] }),
          makePortNode(PORT_TYPES.LOOP_SKELETON, {
            kind: 'for_range',
            iterVar: 'j',
            start: 'lo',
            end: 'hi',
            refs: ['j', 'lo', 'hi'],
          }, [
            makePortNode(PORT_TYPES.BRANCH_GUARD, {
              kind: 'if',
              cond: 'arr[j] < pivot',
              refs: ['arr', 'j', 'pivot'],
              thenStmts: [
                { stmt: 'swap', arr: 'arr', idxA: 'i', idxB: 'j', tmp: 'tmp', refs: ['arr', 'i', 'j', 'tmp'] },
                { stmt: 'inc', target: 'i', refs: ['i'] },
              ],
            }),
          ]),
          makePortNode(PORT_TYPES.BODY_BLOCK, { stmt: 'swap', arr: 'arr', idxA: 'i', idxB: 'hi', tmp: 'tmp', refs: ['arr', 'i', 'hi', 'tmp'] }),
          makePortNode(PORT_TYPES.BRANCH_GUARD, {
            kind: 'if',
            cond: 'i - 1 > lo',
            refs: ['i', 'lo'],
            thenStmts: [
              { stmt: 'stack_push_pair', stack: 'stack', a: 'lo', b: 'i - 1', refs: ['stack', 'lo', 'i'] },
            ],
          }),
          makePortNode(PORT_TYPES.BRANCH_GUARD, {
            kind: 'if',
            cond: 'i + 1 < hi',
            refs: ['i', 'hi'],
            thenStmts: [
              { stmt: 'stack_push_pair', stack: 'stack', a: 'i + 1', b: 'hi', refs: ['stack', 'i', 'hi'] },
            ],
          }),
        ]),
      ]);
    },
  },
};

function cType(t) {
  if (t === 'int_array') return 'int *';
  if (t === 'void') return 'void';
  return 'int';
}

function indent(depth) {
  return '  '.repeat(depth);
}

function renderCond(cond, lang) {
  if (lang === 'python') {
    return cond.replace(/&&/g, 'and').replace(/\|\|/g, 'or');
  }
  if (lang === 'js') {
    return cond.replace(/==/g, '===').replace(/!=/g, '!==');
  }
  return cond;
}

function renderStmtLine(payload, lang, depth) {
  const pad = indent(depth);
  switch (payload.stmt) {
    case 'assign':
      if (lang === 'python') return `${pad}${payload.target} = ${payload.expr}`;
      return `${pad}${payload.target} = ${payload.expr};`;
    case 'assign_min':
      if (lang === 'c') return `${pad}${payload.target} = ${payload.a}; if (${payload.target} > ${payload.b}) ${payload.target} = ${payload.b};`;
      if (lang === 'python') return `${pad}${payload.target} = min(${payload.a}, ${payload.b})`;
      return `${pad}${payload.target} = Math.min(${payload.a}, ${payload.b});`;
    case 'assign_int_div2':
      if (lang === 'c') return `${pad}${payload.target} = ${payload.loVar} + (${payload.hiVar} - ${payload.loVar}) / 2;`;
      if (lang === 'python') return `${pad}${payload.target} = ${payload.loVar} + (${payload.hiVar} - ${payload.loVar}) // 2`;
      return `${pad}${payload.target} = ${payload.loVar} + Math.floor((${payload.hiVar} - ${payload.loVar}) / 2);`;
    case 'assign_indexed':
      if (lang === 'python') return `${pad}${payload.target}[${payload.index}] = ${payload.expr}`;
      return `${pad}${payload.target}[${payload.index}] = ${payload.expr};`;
    case 'inc':
      if (lang === 'python') return `${pad}${payload.target} += 1`;
      return `${pad}${payload.target}++;`;
    case 'swap':
      if (lang === 'python') return `${pad}${payload.arr}[${payload.idxA}], ${payload.arr}[${payload.idxB}] = ${payload.arr}[${payload.idxB}], ${payload.arr}[${payload.idxA}]`;
      if (lang === 'js') return `${pad}[${payload.arr}[${payload.idxA}], ${payload.arr}[${payload.idxB}]] = [${payload.arr}[${payload.idxB}], ${payload.arr}[${payload.idxA}]];`;
      return `${pad}${payload.tmp} = ${payload.arr}[${payload.idxA}]; ${payload.arr}[${payload.idxA}] = ${payload.arr}[${payload.idxB}]; ${payload.arr}[${payload.idxB}] = ${payload.tmp};`;
    case 'stack_push_pair':
      if (lang === 'js') return `${pad}${payload.stack}.push([${payload.a}, ${payload.b}]);`;
      if (lang === 'python') return `${pad}${payload.stack}.append((${payload.a}, ${payload.b}))`;
      return `${pad}/* unsupported C stack_push_pair */`;
    case 'stack_pop_pair':
      if (lang === 'js') return `${pad}[${payload.a}, ${payload.b}] = ${payload.stack}.pop();`;
      if (lang === 'python') return `${pad}${payload.a}, ${payload.b} = ${payload.stack}.pop()`;
      return `${pad}/* unsupported C stack_pop_pair */`;
    case 'continue':
      return lang === 'python' ? `${pad}continue` : `${pad}continue;`;
    case 'return_void':
      return lang === 'python' ? `${pad}return` : `${pad}return;`;
    case 'return':
      return lang === 'python' ? `${pad}return ${payload.expr}` : `${pad}return ${payload.expr};`;
    case 'return_call':
      return lang === 'python'
        ? `${pad}return ${payload.fn}(${payload.args.join(', ')})`
        : `${pad}return ${payload.fn}(${payload.args.join(', ')});`;
    default:
      throw new Error(`UNKNOWN_STMT_KIND: ${payload.stmt}`);
  }
}

/**
 * Core deterministic slot-binding & frame composition operator (*).
 */
export function composeProgram(prompt, opts = {}) {
  const parsed = typeof prompt === 'string' ? parseIntentSlots(prompt) : { status: 'GROUNDED', slots: prompt };
  if (parsed.status !== 'GROUNDED') {
    return { status: 'ABSTAIN', reason: parsed.reason, slots: parsed.slots, code: '', trace: [] };
  }

  const { algo, strategy, lang } = parsed.slots;
  const builder = ALGO_OPERATORS[algo]?.[strategy];
  if (!builder) {
    return {
      status: 'ABSTAIN',
      reason: 'UNSUPPORTED_RECOMBINATION',
      slots: { algo, strategy, lang },
      code: '',
      trace: [],
    };
  }

  const root = builder();
  const scope = new ScopeStack(lang);
  const lines = [];
  const trace = [];
  const vetoes = [];

  function checkRefs(refs = [], portType) {
    for (const ref of refs) {
      const res = scope.evaluateTrit(ref, { access: 'read' });
      trace.push({ portType, ref, trit: res.trit, reason: res.reason, scopeDepth: scope.depth });
      if (res.trit === TRIT.INHIBIT) {
        vetoes.push({ portType, ref, reason: res.reason, scopeDepth: scope.depth });
      }
    }
  }

  function emitLocalDecl(local, depth) {
    const pad = indent(depth);
    scope.declare(local.name, local.type, local.role, PORT_TYPES.LOCAL_VARS, true);
    trace.push({ portType: PORT_TYPES.LOCAL_VARS, ref: local.name, trit: TRIT.BIND, reason: 'DECLARED', scopeDepth: scope.depth });
    if (lang === 'c') {
      if (local.initExpr.kind === 'alloc') {
        lines.push(`${pad}${cType(local.type)}${local.name} = (int *)malloc((size_t)${local.initExpr.size} * sizeof(int));`);
      } else {
        lines.push(`${pad}${cType(local.type)} ${local.name} = ${local.initExpr.value};`);
      }
    } else if (lang === 'python') {
      if (local.initExpr.kind === 'empty_stack') lines.push(`${pad}${local.name} = []`);
      else if (local.initExpr.kind === 'alloc') lines.push(`${pad}${local.name} = [0] * ${local.initExpr.size}`);
      else lines.push(`${pad}${local.name} = ${local.initExpr.value}`);
    } else if (lang === 'js') {
      if (local.initExpr.kind === 'empty_stack') lines.push(`${pad}let ${local.name} = [];`);
      else if (local.initExpr.kind === 'alloc') lines.push(`${pad}let ${local.name} = new Array(${local.initExpr.size}).fill(0);`);
      else lines.push(`${pad}let ${local.name} = ${local.initExpr.value};`);
    }
  }

  function flushScalars(scalars, pad) {
    const items = scalars.map((s) => `${s.name} = ${s.initExpr.value}`).join(', ');
    if (lang === 'c') lines.push(`${pad}int ${items};`);
    else if (lang === 'js') lines.push(`${pad}let ${items};`);
  }

  function renderNode(node, depth) {
    switch (node.portType) {
      case PORT_TYPES.FUNC_SIG: {
        const paramNode = node.children.find((c) => c.portType === PORT_TYPES.PARAM_LIST);
        const params = paramNode ? paramNode.payload.params : [];
        const fnName = opts.funcName || node.payload.name;

        if (lang === 'c') {
          if (algo === 'merge_sort') lines.push('#include <stdlib.h>');
          const sigParams = params.map((p) => `${cType(p.type)}${p.type === 'int_array' ? '' : ' '}${p.name}`).join(', ');
          lines.push(`${cType(node.payload.returnType)} ${fnName}(${sigParams}) {`);
        } else if (lang === 'python') {
          lines.push(`def ${fnName}(${params.map((p) => p.name).join(', ')}):`);
        } else if (lang === 'js') {
          lines.push(`function ${fnName}(${params.map((p) => p.name).join(', ')}) {`);
        }

        scope.pushScope('FUNCTION', lang === 'python' ? ':' : '{', lang === 'python' ? '' : '}');
        for (const p of params) {
          scope.declare(p.name, p.type, p.role, PORT_TYPES.PARAM_LIST, true);
          trace.push({ portType: PORT_TYPES.PARAM_LIST, ref: p.name, trit: TRIT.BIND, reason: 'PARAM_BOUND', scopeDepth: scope.depth });
        }

        for (const child of node.children) {
          if (child.portType !== PORT_TYPES.PARAM_LIST) renderNode(child, depth + 1);
        }

        if (lang === 'c' && node.payload.cleanupAlloc) {
          checkRefs([node.payload.cleanupAlloc], PORT_TYPES.BODY_BLOCK);
          lines.push(`${indent(depth + 1)}free(${node.payload.cleanupAlloc});`);
        }

        scope.popScope();
        if (lang !== 'python') lines.push(`${indent(depth)}}`);
        break;
      }

      case PORT_TYPES.LOCAL_VARS: {
        const pad = indent(depth);
        const scalars = [];
        for (const local of node.payload.locals) {
          if (local.initExpr.kind === 'alloc' || local.initExpr.kind === 'empty_stack' || lang === 'python') {
            if (scalars.length > 0) {
              flushScalars(scalars, pad);
              scalars.length = 0;
            }
            if (local.initExpr.kind === 'alloc') checkRefs([local.initExpr.size], PORT_TYPES.LOCAL_VARS);
            emitLocalDecl(local, depth);
          } else {
            scope.declare(local.name, local.type, local.role, PORT_TYPES.LOCAL_VARS, true);
            trace.push({ portType: PORT_TYPES.LOCAL_VARS, ref: local.name, trit: TRIT.BIND, reason: 'DECLARED', scopeDepth: scope.depth });
            scalars.push(local);
          }
        }
        if (scalars.length > 0) flushScalars(scalars, pad);
        break;
      }

      case PORT_TYPES.LOOP_SKELETON: {
        const { kind, cond, iterVar, start, end, step, refs } = node.payload;
        checkRefs(refs || [], PORT_TYPES.LOOP_SKELETON);
        const pad = indent(depth);

        if (kind === 'while') {
          if (lang === 'python') lines.push(`${pad}while ${renderCond(cond, lang)}:`);
          else lines.push(`${pad}while (${renderCond(cond, lang)}) {`);
        } else if (kind === 'for_step') {
          if (lang === 'python') lines.push(`${pad}for ${iterVar} in range(${start}, ${end}, ${step}):`);
          else lines.push(`${pad}for (${iterVar} = ${start}; ${iterVar} < ${end}; ${iterVar} += ${step}) {`);
        } else if (kind === 'for_range') {
          if (lang === 'python') lines.push(`${pad}for ${iterVar} in range(${start}, ${end}):`);
          else lines.push(`${pad}for (${iterVar} = ${start}; ${iterVar} < ${end}; ${iterVar}++) {`);
        }

        scope.pushScope('LOOP', lang === 'python' ? ':' : '{', lang === 'python' ? '' : '}');
        for (const child of node.children) renderNode(child, depth + 1);
        scope.popScope();
        if (lang !== 'python') lines.push(`${pad}}`);
        break;
      }

      case PORT_TYPES.BRANCH_GUARD: {
        const { kind, cond, refs, thenStmts = [], elseStmts = [] } = node.payload;
        checkRefs(refs || [], PORT_TYPES.BRANCH_GUARD);
        const pad = indent(depth);

        if (lang === 'python') lines.push(`${pad}if ${renderCond(cond, lang)}:`);
        else lines.push(`${pad}if (${renderCond(cond, lang)}) {`);

        scope.pushScope('BRANCH', lang === 'python' ? ':' : '{', lang === 'python' ? '' : '}');
        for (const st of thenStmts) {
          checkRefs(st.refs || [], PORT_TYPES.BODY_BLOCK);
          lines.push(renderStmtLine(st, lang, depth + 1));
        }
        scope.popScope();

        if (kind === 'if_else') {
          if (lang === 'python') lines.push(`${pad}else:`);
          else lines.push(`${pad}} else {`);
          scope.pushScope('BRANCH', lang === 'python' ? ':' : '{', lang === 'python' ? '' : '}');
          for (const st of elseStmts) {
            checkRefs(st.refs || [], PORT_TYPES.BODY_BLOCK);
            lines.push(renderStmtLine(st, lang, depth + 1));
          }
          scope.popScope();
        }
        if (lang !== 'python') lines.push(`${pad}}`);
        break;
      }

      case PORT_TYPES.BODY_BLOCK: {
        if (node.children && node.children.length > 0) {
          for (const child of node.children) renderNode(child, depth);
        } else if (node.payload.stmt) {
          checkRefs(node.payload.refs || [], PORT_TYPES.BODY_BLOCK);
          if (node.payload.target) scope.markInitialized(node.payload.target);
          lines.push(renderStmtLine(node.payload, lang, depth));
        }
        break;
      }

      case PORT_TYPES.RETURN_EXPR: {
        checkRefs(node.payload.refs || [], PORT_TYPES.RETURN_EXPR);
        lines.push(renderStmtLine(node.payload, lang, depth));
        break;
      }

      default:
        throw new Error(`UNHANDLED_PORT: ${node.portType}`);
    }
  }

  renderNode(root, 0);

  if (vetoes.length > 0) {
    return {
      status: 'ABSTAIN',
      reason: 'TRIT_INHIBITION_VETO',
      slots: { algo, strategy, lang },
      vetoes,
      code: '',
      trace,
    };
  }

  const code = lines.join('\n');
  return {
    status: 'OK',
    slots: { algo, strategy, lang },
    code,
    trace,
    openScopesRemaining: scope.depth,
    globalBackpropOps: 0,
    nGramSplices: 0,
  };
}

/**
 * Tokenize source code into structural/lexical tokens for n-gram metrics.
 */
export function tokenizeCode(code) {
  return code.match(/[A-Za-z_][A-Za-z0-9_]*|\d+|===|!==|\+\+|--|\+=|-=|\*=|\/=|<=|>=|&&|\|\||[+\-*/%=<>!(),;{}[\]:]/g) || [];
}

/**
 * Build set of contiguous k-grams.
 */
export function kGrams(tokens, k) {
  const out = new Set();
  for (let i = 0; i <= tokens.length - k; i++) {
    out.add(tokens.slice(i, i + k).join(' '));
  }
  return out;
}

/**
 * Jaccard similarity between two k-gram sets.
 */
export function jaccardKGrams(codeA, codeB, k = 5) {
  const a = kGrams(tokenizeCode(codeA), k);
  const b = kGrams(tokenizeCode(codeB), k);
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const g of a) if (b.has(g)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Detect 4GRAM_REPEAT_HALT (contiguous repeated 4-gram >= threshold times).
 */
export function detect4GramRepeatHalt(code, { maxGlobalRepeats = 5, windowSize = 8 } = {}) {
  const tokens = tokenizeCode(code);
  const counts = new Map();
  const lastSeen = new Map();
  let maxGlobal = 0;
  let maxGlobalGram = null;
  for (let i = 0; i <= tokens.length - 4; i++) {
    const gram = tokens.slice(i, i + 4).join(' ');
    const c = (counts.get(gram) || 0) + 1;
    counts.set(gram, c);
    if (c > maxGlobal) {
      maxGlobal = c;
      maxGlobalGram = gram;
    }
    const prev = lastSeen.get(gram);
    if (prev !== undefined && i - prev === 4) {
      return { halted: true, reason: 'CONTIGUOUS_4GRAM_LOOP', repeatedGram: gram, count: c, maxGlobal, maxGlobalGram };
    }
    lastSeen.set(gram, i);
    if (c >= maxGlobalRepeats) {
      return { halted: true, reason: 'GLOBAL_REPEAT_LIMIT', repeatedGram: gram, count: c, maxGlobal, maxGlobalGram };
    }
  }
  return { halted: false, reason: 'OK', repeatedGram: null, count: 0, maxGlobal, maxGlobalGram };
}

/**
 * Verify balanced delimiters ({}, (), []) and Python indentation consistency.
 */
export function verifyDelimitersAndIndent(code, lang) {
  const stack = [];
  const pairs = { '}': '{', ')': '(', ']': '[' };
  for (const ch of code) {
    if (ch === '{' || ch === '(' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ')' || ch === ']') {
      if (stack.pop() !== pairs[ch]) {
        return { balanced: false, reason: `MISMATCHED_${ch}` };
      }
    }
  }
  if (stack.length !== 0) {
    return { balanced: false, reason: `UNCLOSED_${stack.join('')}` };
  }
  if (lang === 'python') {
    const lines = code.split('\n').filter((l) => l.trim().length > 0);
    const indentStack = [0];
    for (let i = 0; i < lines.length; i++) {
      const lead = lines[i].match(/^ */)[0].length;
      if (lead % 2 !== 0) return { balanced: false, reason: `ODD_INDENT_LINE_${i + 1}` };
      const top = indentStack[indentStack.length - 1];
      if (lead > top) {
        if (i === 0 || !lines[i - 1].trim().endsWith(':')) {
          return { balanced: false, reason: `UNEXPECTED_INDENT_LINE_${i + 1}` };
        }
        indentStack.push(lead);
      } else {
        while (indentStack.length > 1 && indentStack[indentStack.length - 1] > lead) {
          indentStack.pop();
        }
        if (indentStack[indentStack.length - 1] !== lead) {
          return { balanced: false, reason: `BAD_DEDENT_LINE_${i + 1}` };
        }
      }
    }
  }
  return { balanced: true, reason: 'OK' };
}
