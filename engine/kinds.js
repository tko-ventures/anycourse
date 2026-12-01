// What can travel along a link in a diagram. No DOM here: the stage (browser) and
// the validator (node) both read it. A course adds or relabels kinds with
// `export const kinds = { … }` in course/course.js.

import * as course from '../course/course.js';

/** Shapes: sq (small square), big (batch), dot, ring, diamond. Tones: see TONES. */
export const BASE_KINDS = {
  record: { shape: 'sq', tone: 'blue', label: 'record / item' },
  batch: { shape: 'big', tone: 'blue', label: 'batch' },
  ack: { shape: 'dot', tone: 'green', label: 'ack / response' },
  fetch: { shape: 'ring', tone: 'slate', label: 'request' },
  commit: { shape: 'diamond', tone: 'violet', label: 'commit' },
  beat: { shape: 'ring', tone: 'teal', label: 'heartbeat' },
  repl: { shape: 'sq', tone: 'teal', label: 'copy / replication' },
  meta: { shape: 'diamond', tone: 'amber', label: 'control / metadata' },
  txn: { shape: 'sq', tone: 'amber', label: 'pending / transactional' },
  dup: { shape: 'sq', tone: 'pink', label: 'duplicate' },
  fail: { shape: 'sq', tone: 'red', label: 'failed / lost' },
  query: { shape: 'dot', tone: 'violet', label: 'query' },
};

export const SHAPES = ['sq', 'big', 'dot', 'ring', 'diamond'];

export const KINDS = { ...BASE_KINDS };
for (const [k, v] of Object.entries(course.kinds ?? {})) KINDS[k] = { ...BASE_KINDS[k], ...v };
