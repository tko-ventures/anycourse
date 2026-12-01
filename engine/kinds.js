// What can travel along a link in a diagram. No DOM here: the stage (browser) and
// the validator (node) both read it. A subject adds or relabels kinds with
// `export const kinds = { … }` in its content/<subject>/subject.js; the app draws
// each subject's lessons with the engine's kinds merged with that subject's.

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

/** The engine's kinds with a subject's added or relabelled ones (a new object). */
export function mergeKinds(extra) {
  const out = { ...BASE_KINDS };
  for (const [k, v] of Object.entries(extra ?? {})) out[k] = { ...BASE_KINDS[k], ...v };
  return out;
}

/** The kinds in use now: the stage and the legend read this object. */
export const KINDS = { ...BASE_KINDS };

/** Switch KINDS (in place: importers keep the same object) to the engine's plus these. */
export function useKinds(extra) {
  for (const k of Object.keys(KINDS)) delete KINDS[k];
  return Object.assign(KINDS, mergeKinds(extra));
}
