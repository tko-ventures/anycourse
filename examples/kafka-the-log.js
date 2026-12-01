// From the Kafka course (https://intro2kafka.vercel.app), kept as a reference for voice and pacing.
// In a site a lesson lives in content/<subject>/lessons/ and imports from '../../../engine/kit.js'.
import { box, log, panel, link, tag, mark, scene } from '../engine/kit.js';

// The cast: one producer, one log, two readers. Every step is a small change to these.
const checkout = (o = {}) => box(80, 240, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const orders = (to, o = {}) => log(400, 240, 'orders', { slots: 10, to, ...o });
const billing = (o = {}) => box(700, 110, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });
const analytics = (o = {}) => box(700, 370, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'consumer', ...o });

const append = link('checkout', 'orders', { label: 'append' });
const toBilling = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const toAnalytics = (o = {}) => link('orders', 'analytics', { tone: 'violet', ...o });

const writes = (rate = 0.8) => ({ path: ['append'], rate });
const reads = (id, rate = 0.8) => ({ path: [id], rate });

export default {
  id: 'the-log',
  title: 'The Log',
  summary: 'An append-only file with numbered records: the one data structure all of Kafka is built on.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'start', label: 'Log start' },
    { key: 'end', label: 'Log end' },
    { key: 'billing', label: 'Billing at' },
    { key: 'analytics', label: 'Analytics at' },
  ],
  legend: ['record'],
  goals: [
    { text: 'What an append-only log is, and what an offset is', step: 2 },
    { text: 'Why reading does not remove anything', step: 4 },
    { text: 'How several readers share one log, each at its own position', step: 6 },
    { text: 'Replay: going back and reading again', step: 7 },
    { text: 'Retention, and what happens to a reader that falls behind it', step: 10 },
  ],
  quiz: [
    {
      q: 'Billing has read offsets 0 to 4 of <code>orders</code>. Analytics now starts reading the topic for the first time, from the beginning. What does it get?',
      options: ['Only offsets 5 onwards: the rest was consumed', 'Every record still in the log, from the log start offset', 'Nothing until Checkout writes a new record'],
      answer: 1,
      why: 'Reading removes nothing. Each reader is only a position of its own, so Analytics sees everything retention has not deleted yet.',
    },
    {
      q: 'Order 1042 at offset 4 is refunded. How does the log show that?',
      options: ['A new record is appended saying 1042 was refunded', 'The record at offset 4 is updated in place', 'Offset 4 is deleted and written again at the end'],
      answer: 0,
      why: 'Records are immutable. The log stores what happened, so a refund is one more fact at the end. Offset 4 never changes.',
    },
    {
      q: 'The log holds offsets 0 to 21. Retention deletes offsets 0 to 15. What offset does the next record written get?',
      options: ['0: offsets are reused once the old records are gone', '16: numbering restarts at the log start offset', '22: the log end offset, whatever was deleted'],
      answer: 2,
      why: 'Offsets are never reused: an offset names one record for ever. If they were reused, a reader’s saved position could silently point at a different record.',
    },
    {
      q: 'A consumer is switched off for two weeks on a topic with 7 days of retention. What happens when it returns?',
      options: ['Kafka held back deletion until it had read everything', 'Its next offset is gone: it resets, and has missed data', 'It carries on from its old position as if nothing happened'],
      answer: 1,
      why: 'Retention deletes by age or size, never by who has read what. A reader that falls behind retention has lost those records for good.',
    },
  ],
  steps: [
    {
      short: 'Append',
      chapter: 'setup',
      title: 'A file you only ever add to',
      body: [
        'A shop takes orders. Each time someone pays, the Checkout service writes down what happened: <em>order 1042 placed, 59.90</em>.',
        'It writes to a <span class="term">log</span>: a file where new entries go at the end, and nowhere else. Nothing is inserted in the middle, nothing is overwritten.',
      ],
      callout: { kind: 'insight', text: 'This is not a log of error messages. It is a log in the ship’s-log sense: an ordered record of what happened, in the order it happened.' },
      metrics: { start: 0, end: 3, billing: null, analytics: null },
      scene: scene({ checkout: checkout(), orders: orders(3) }, { append }, [writes()]),
    },
    {
      short: 'Offsets',
      chapter: 'technique',
      title: 'Every record gets a number',
      body: [
        'Each entry is a <span class="term">record</span>: a key, a value, a timestamp and optional headers. Kafka does not look inside; to the log they are just bytes.',
        'As a record is appended it is given the next <span class="term">offset</span>: 0, 1, 2, 3… The offset is the record’s permanent address in this log. “Offset 4” will always mean this exact record.',
      ],
      callout: { kind: 'tip', text: 'The <b>log end offset</b> is the offset the <em>next</em> record will get. Here it is 5: offsets 0 to 4 are taken.' },
      changes: ['+ Two more orders: offsets 3 and 4', '+ A look inside the record at offset 4'],
      metrics: { start: 0, end: 5, billing: null, analytics: null },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(5, { cells: { 4: 'hot' }, marks: [mark(5, 'log end', 'slate')] }),
          rec: panel(680, 240, 'Record at offset 4', ['key    order-1042', 'value  {"total": 59.90}', 'time   12:04:07.311', '# headers: optional']),
        },
        { append },
        [writes()],
      ),
    },
    {
      short: 'Immutable',
      chapter: 'insight',
      title: 'Written once, never changed',
      body: [
        'Records in the log are <span class="term">immutable</span>. If order 1042 is later refunded, nobody edits offset 4. A new record is appended: <em>order 1042 refunded</em>.',
        'That sounds limiting, and it is a large part of why Kafka is fast. Appending to the end of a file is the cheapest thing a disk can do: no seeking, no locking rows, no rebalancing an index.',
      ],
      callout: { kind: 'insight', text: 'The log stores <b>what happened</b>, not the current state. The current state is something a reader works out by reading.' },
      changes: ['+ Offset 5: the refund, as a new record', '~ Offset 4 is untouched'],
      metrics: { start: 0, end: 6, billing: null, analytics: null },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(6, { cells: { 4: 'hot' }, marks: [mark(6, 'log end', 'slate')] }),
          disk: panel(680, 240, 'What the disk sees', ['+ append  → sequential write', '# no seek, no row locks', '! update  → not possible', '! insert  → not possible']),
        },
        { append },
        [writes()],
      ),
    },
    {
      short: 'Read',
      chapter: 'technique',
      title: 'Reading is just a position',
      body: [
        'The Billing service needs every order, to charge the card. It reads the log from the start, one record after another.',
        'All it has to remember is one number: the offset it will read next. That is its <span class="term">position</span>. Reading offset 2 does not take the record out of the log. It only moves Billing’s position to 3.',
      ],
      callout: { kind: 'tip', text: 'The log does not track who has read what. A reader’s position belongs to the reader. (Kafka gives consumers a place to save it. That is a later lesson: <em>Offsets & Commits</em>.)' },
      changes: ['+ Billing reads from offset 0', '+ Billing’s position: 3', '~ Offsets 0–2 are still in the log'],
      metrics: { start: 0, end: 6, billing: 3, analytics: null },
      scene: scene(
        { checkout: checkout(), orders: orders(6, { marks: [mark(3, 'billing', 'green')] }), billing: billing() },
        { append, rb: toBilling() },
        [writes(0.5), reads('rb')],
      ),
    },
    {
      short: 'If a queue',
      chapter: 'problem',
      title: 'A second reader wants the same orders',
      body: [
        'Now the Analytics team wants every order too, for a sales dashboard.',
        'With a traditional message queue this is awkward. A queue hands each message to one receiver and then deletes it. By the time Analytics connects, the orders Billing has processed are gone.',
        'The usual fix is a second queue that gets its own copy of every new order. Each further reader needs one more.',
      ],
      callout: { kind: 'warn', text: 'Delete-on-read ties the data’s lifetime to one reader. Every new use of the data needs a new copy of it.' },
      changes: ['+ Analytics wants to read orders', '~ Billing’s position 3 → 4', '− If this were a queue: offsets 0–3 already deleted'],
      metrics: { start: 0, end: 6, billing: 4, analytics: null },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(6, { sub: 'as a queue', cells: { '0-3': 'gone' }, marks: [mark(4, 'billing', 'green')] }),
          billing: billing(),
          analytics: analytics({ tags: [tag('missed 0–3', 'red')] }),
        },
        { append, rb: toBilling(), ra: toAnalytics({ style: 'fail' }) },
        [writes(0.5), reads('rb'), { path: ['ra'], rate: 0.7 }],
      ),
    },
    {
      short: 'Two readers',
      chapter: 'solution',
      title: 'Each reader keeps its own position',
      body: [
        'In a log, nothing is deleted by reading, so the problem never appears. Analytics simply starts at offset 0 with a position of its own.',
        'Billing is at 6, fully caught up. Analytics is at 2, still working through history. Neither knows the other exists, and Checkout did not have to change at all.',
      ],
      callout: { kind: 'insight', text: 'Producers and consumers are <b>decoupled</b>: you can add a tenth reader next year without touching whoever writes the data.' },
      changes: ['+ Analytics reads the same log from offset 0', '~ All records still there', '~ Two independent positions: 6 and 2'],
      metrics: { start: 0, end: 6, billing: 6, analytics: 2 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(6, { marks: [mark(6, 'billing', 'green'), mark(2, 'analytics', 'violet', 'bottom')] }),
          billing: billing({ tags: [tag('caught up', 'green')] }),
          analytics: analytics({ tags: [tag('4 behind', 'slate')] }),
        },
        { append, rb: toBilling(), ra: toAnalytics() },
        [writes(0.5), reads('rb', 0.5), reads('ra', 1.2)],
      ),
    },
    {
      short: 'Replay',
      chapter: 'technique',
      title: 'Replay: go back and read again',
      body: [
        'Billing ships a bug: for an hour it applied the wrong tax rate. The fix is deployed, but the records at offsets 3 to 6 were already processed wrongly.',
        'Because the records are still in the log, Billing moves its position back to 3 and reads them again with the fixed code. This is a <span class="term">replay</span>.',
      ],
      callout: { kind: 'tip', text: 'Replay is also how you bring up something new: a fresh search index or cache just reads the log from offset 0.' },
      changes: ['+ One more order: offset 6', '~ Billing rewinds 7 → 3 and re-reads', '~ Analytics caught up to 5'],
      metrics: { start: 0, end: 7, billing: 3, analytics: 5 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(7, { cells: { '3-6': 'hot' }, marks: [mark(3, 'billing', 'green'), mark(5, 'analytics', 'violet', 'bottom')] }),
          billing: billing({ tags: [tag('replaying 3–6', 'amber')] }),
          analytics: analytics(),
        },
        { append, rb: toBilling(), ra: toAnalytics() },
        [writes(0.4), reads('rb', 1.6), reads('ra', 0.6)],
      ),
    },
    {
      short: 'Disk fills',
      chapter: 'problem',
      title: 'The log only grows',
      body: [
        'A log that never deletes anything will, eventually, fill the disk. The shop has been running for months, and the disk of the server that holds the log is at 94%.',
        'Deleting what has been read is not an option: there is no single “has been read”. Each reader is somewhere different, and a reader added next month will want history too.',
      ],
      callout: { kind: 'warn', text: 'A Kafka server whose disk is full can no longer append. For Checkout that means orders can no longer be recorded.' },
      changes: ['+ Three more orders', '~ Disk 94% full'],
      metrics: { start: 0, end: 10, billing: 10, analytics: 8 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(10, { marks: [mark(10, 'billing', 'green'), mark(8, 'analytics', 'violet', 'bottom')] }),
          billing: billing(),
          analytics: analytics(),
          disk: box(400, 400, 'Disk 94% full', { icon: 'disk', tone: 'red', state: 'hot', load: 0.94 }),
        },
        { append, rb: toBilling(), ra: toAnalytics() },
        [writes(), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Retention',
      chapter: 'solution',
      title: 'Retention: drop the oldest',
      body: [
        'Kafka deletes by <b>age or size</b>, never by who has read what. A <span class="term">retention</span> setting says how long records are kept: seven days by default.',
        'Records older than that are removed from the front. The first offset still available, the <span class="term">log start offset</span>, moves forward to 4. Offsets are never reused: the next record is 12, not 0.',
      ],
      callout: { kind: 'tip', text: 'Retention is set per topic. A week is typical; some topics keep data for hours, others for ever.' },
      changes: ['− Offsets 0–3 aged out', '~ Log start 0 → 4', '+ Two more orders: offsets 10 and 11', '~ Disk 94% → 41%'],
      metrics: { start: 4, end: 12, billing: 12, analytics: 10 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(12, { from: 4, marks: [mark(4, 'log start', 'slate'), mark(12, 'billing', 'green'), mark(10, 'analytics', 'violet', 'bottom')] }),
          billing: billing(),
          analytics: analytics(),
          cfg: panel(400, 400, 'Topic config: orders', ['> retention.ms = 604800000', '# 7 days; older records are deleted']),
        },
        { append, rb: toBilling(), ra: toAnalytics() },
        [writes(), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Too late',
      chapter: 'tradeoff',
      title: 'Fall behind retention and the data is gone',
      body: [
        'Analytics was switched off for two weeks. It comes back and asks for offset 10, the next one it had not read.',
        'Offset 10 was deleted days ago; the log now starts at 16. The reader has to choose: jump to the <b>earliest</b> record still there, or to the <b>latest</b> and only see new ones. Either way, offsets 10 to 15 were never processed.',
      ],
      callout: { kind: 'warn', text: 'Retention must be longer than the longest outage you expect a consumer to recover from. Kafka will not wait for a slow reader.' },
      changes: ['~ Log start 4 → 16', '− Analytics’ position 10 no longer exists', '~ Analytics resets to 16 and skips six orders'],
      metrics: { start: 16, end: 22, billing: 22, analytics: { v: 16, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(22, { from: 16, marks: [mark(16, 'log start', 'slate'), mark(22, 'billing', 'green'), mark(16, 'analytics', 'red', 'bottom')] }),
          billing: billing(),
          analytics: analytics({ tags: [tag('wanted 10 · gone', 'red')] }),
          cfg: panel(400, 410, 'Consumer config: analytics', ['> auto.offset.reset = earliest', '# resume at 16, the oldest left', '# latest → resume at 22 instead']),
        },
        { append, rb: toBilling(), ra: toAnalytics({ style: 'dashed' }) },
        [writes(), reads('rb'), reads('ra', 1.4)],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A log is <b>append-only</b>: records are added at the end and never changed.</li>
          <li>Every record has an <b>offset</b>, its permanent position in the log.</li>
          <li>Reading removes nothing. A reader is just a <b>position</b> that moves forward.</li>
          <li>Many readers share one log, and any of them can <b>replay</b> from an older offset.</li>
          <li><b>Retention</b> deletes by age or size, so a reader that falls too far behind loses data.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Topics & Partitions</b>. One log on one machine can only go so fast, so Kafka splits it.' },
      metrics: { start: 16, end: 22, billing: 22, analytics: 22 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(22, { from: 16, marks: [mark(16, 'log start', 'slate'), mark(22, 'billing', 'green'), mark(22, 'analytics', 'violet', 'bottom')] }),
          billing: billing({ tags: [tag('caught up', 'green')] }),
          analytics: analytics({ tags: [tag('caught up', 'green')] }),
        },
        { append, rb: toBilling(), ra: toAnalytics() },
        [writes(), reads('rb'), reads('ra')],
      ),
    },
  ],
};
