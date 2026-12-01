// Small builders for lesson scenes. Plain data in, plain data out (no DOM), so
// lessons can be loaded by the validator in node as well as by the browser.
// docs/AUTHORING.md describes every option.

/** A component: producer, consumer, broker, service, database… */
export const box = (x, y, label, opts = {}) => ({ type: 'box', x, y, label, ...opts });

/** A partition log (or any row of records): cells from offset `from` up to, not including, `to`. */
export const log = (x, y, label, opts = {}) => ({ type: 'log', x, y, label, from: 0, to: 0, slots: 8, ...opts });

/** A region drawn behind other nodes: a broker, a cluster, a consumer group, a data centre. */
export const zone = (x, y, w, h, label, opts = {}) => ({ type: 'zone', x, y, w, h, label, ...opts });

/** A card of monospace lines: config, a table, a timeline. `# ` comment, `> ` highlight, `! ` bad, `+ ` good. */
export const panel = (x, y, title, lines, opts = {}) => ({ type: 'panel', x, y, title, lines, ...opts });

/** A free-standing annotation. */
export const note = (x, y, text, opts = {}) => ({ type: 'note', x, y, text, ...opts });

/** A connection between two nodes, by id. */
export const link = (from, to, opts = {}) => ({ from, to, ...opts });

/** A tag pill under a box. */
export const tag = (text, tone = 'slate') => ({ text, tone });

/** A marker on a log boundary: `at` is the offset it sits in front of. */
export const mark = (at, label, tone = 'slate', side = 'top') => ({ at, label, tone, side });

/** Shorthand for a step's scene. */
export const scene = (nodes, links = {}, flows = []) => ({ nodes, links, flows });
