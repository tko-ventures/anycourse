import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: one topic whose cells show the schema version each record was written
// with, a producer and two consumers tagged with the version they run, the
// subject's version history in the registry, and two panels along the bottom for
// the schema in question and for what happens when one version reads another.
const checkout = (ver, tagTone = 'slate') => box(90, 250, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', tags: [tag(`writes ${ver}`, tagTone)] });
const reader = (x, y, label, icon, tone) => (ver, tagTone = 'slate', o = {}) =>
  box(x, y, label, { icon, tone, sub: 'consumer', tags: [tag(`reads with ${ver}`, tagTone)], ...o });
const billing = reader(712, 190, 'Billing', 'card', 'green');
const analytics = reader(712, 310, 'Analytics', 'chart', 'violet');

const history = (v1, v2 = 0, v3 = 0) => [...Array(v1).fill('v1'), ...Array(v2).fill('v2'), ...Array(v3).fill('v3')];
const orders = (keys, o = {}) => log(400, 250, 'orders', { slots: 10, to: keys.length, keys, ...o });

const V1 = 'v1  id customer email total';
const V2 = 'v2  + currency = "EUR"';
const V3 = 'v3  − email';
const registry = (rule, lines, sub = 'subject orders-value') => ({
  registry: zone(400, 86, 330, 168, 'Schema Registry', { tone: 'teal', sub }),
  subject: panel(400, 101, rule, lines, { w: 306 }),
});

const left = (title, lines) => panel(205, 434, title, lines);
const right = (title, lines) => panel(575, 434, title, lines);
const schemaV2 = () => left('Schema v2', ['id        long', 'customer  string', 'email     string', 'total     double', '+ currency  string = "EUR"']);

const produce = link('checkout', 'orders');
const toBilling = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const toAnalytics = (o = {}) => link('orders', 'analytics', { tone: 'violet', ...o });
const links = (b = {}, a = {}) => ({ produce, rb: toBilling(b), ra: toAnalytics(a) });

const writes = (ver, rate = 0.8) => ({ path: ['produce'], rate, keys: [ver] });
const reads = (id, rate = 0.8) => ({ path: [id], rate });

const row = (pre, change, back, fwd) => `${pre}${change.padEnd(22)}${back.padEnd(10)}${fwd}`;

export default {
  id: 'schema-evolution',
  title: 'Schema Evolution',
  summary: 'Changing a schema while old records stay in the log and old and new applications run side by side.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'latest', label: 'Latest schema' },
    { key: 'inlog', label: 'Versions in log' },
    { key: 'failing', label: 'Readers failing', better: 'lower' },
    { key: 'rejected', label: 'Rejected changes' },
  ],
  legend: ['record', ['fail', 'cannot be read']],
  goals: [
    { text: 'Backward, forward and full compatibility, precisely', step: 4 },
    { text: 'Which side to upgrade first, and why', step: 6 },
    { text: 'Which Avro changes are safe in which direction', step: 7 },
    { text: 'What the transitive rules add', step: 9 },
    { text: 'What to do when a change is truly breaking', step: 11 },
  ],
  quiz: [
    {
      q: 'The rule is <code>BACKWARD</code>. A new version removes <code>email</code>, a field with no default, and the registry accepts it. Checkout deploys it before the consumers do. What happens?',
      options: ['Nothing breaks: the registry accepted the new version', 'Consumers on the old schema fail on the first new record', 'The registry refuses Checkout’s first record written with it'],
      answer: 1,
      why: 'A backward rule only promises that <em>new</em> readers can read <em>old</em> data. Old readers still expect <code>email</code> and have no default for it. With a backward rule, consumers upgrade first.',
    },
    {
      q: 'Three teams deploy on different days, in no fixed order. Which change to the Order schema is safe whoever goes first?',
      options: ['Removing a field that has no default', 'Adding a required field with no default', 'Adding a field that has a default', 'Renaming a field to a clearer name'],
      answer: 2,
      why: 'New readers fill the missing field from their default, and old readers skip a field they do not know. That is full compatibility. Each of the other changes breaks at least one direction.',
    },
    {
      q: 'Under <code>BACKWARD</code>, v4 removes the default of <code>currency</code> and is accepted, because every v3 record has a currency. Why does a v4 consumer fail when it replays from offset 0?',
      options: ['v4 was checked against v3 only, and v1 records have no currency', 'The registry dropped v1 from the subject when it accepted v4', 'A replay decodes every record with the oldest schema, v1'],
      answer: 0,
      why: '<code>BACKWARD</code> compares a new schema with the latest version only. <code>BACKWARD_TRANSITIVE</code> checks it against every earlier version, and would have rejected v4.',
    },
    {
      q: 'Order ids have to change from <code>long</code> to <code>string</code>. What is the safe way to do it?',
      options: ['Switch the subject to FULL_TRANSITIVE and register the change', 'Write the new shape to a new topic and move consumers one by one', 'Add an alias so that old readers find the field under its new type'],
      answer: 1,
      why: 'No rule makes <code>long</code> → <code>string</code> compatible: it is not one of Avro’s promotions, and aliases rename fields, they do not convert types. A real break gets a new topic with its own subject.',
    },
  ],
  steps: [
    {
      short: 'Version 1',
      chapter: 'setup',
      title: 'A schema that has to change',
      body: [
        '<code>orders</code> carries Avro records, and the registry holds one schema for them: version 1. Checkout writes with it; Billing and Analytics read with it.',
        'Now the shop starts selling in other currencies, and an order needs a <code>currency</code> field. Two things stand in the way of just adding it. The log is full of v1 records that will be read for weeks. And the three services are deployed by three teams, on different days.',
      ],
      callout: { kind: 'insight', text: 'During any change, old and new live side by side: old records meet new readers, and new records meet old readers. A safe change survives both.' },
      metrics: { latest: 'v1', inlog: 1, failing: 0, rejected: 0 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [`> ${V1}`]),
          checkout: checkout('v1'),
          orders: orders(history(3)),
          billing: billing('v1'),
          analytics: analytics('v1'),
          left: left('Schema v1 (Avro)', ['id        long', 'customer  string', 'email     string', 'total     double']),
          right: right('Who reads what', ['+ v1 records, v1 readers: today', '# soon: old records, new readers', '# soon: new records, old readers']),
        },
        links(),
        [writes('v1'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Rejected',
      chapter: 'problem',
      title: 'A new field the old records do not have',
      body: [
        'Checkout’s team proposes v2: the same fields plus <code>currency</code>, a required string. Before accepting it, the registry asks its default question: could a consumer built with v2 read what is already in the log?',
        'It could not. An Avro reader decodes a record with the schema it was written with (v1), then maps the result onto the schema it expects (v2). The reader expects a <code>currency</code>, the record has none, and the schema offers nothing to put there. v2 is rejected.',
      ],
      callout: { kind: 'tip', text: 'This is <span class="term">backward compatibility</span>: consumers using the new schema can read data written with the old one. It is the default rule in Confluent Schema Registry.' },
      changes: ['+ Proposal v2: currency, required', '− Rejected: a v2 reader cannot read v1 records', '~ Rejected changes 0 → 1'],
      metrics: { latest: 'v1', inlog: 1, failing: 0, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, '! v2?  + currency, no default']),
          checkout: checkout('v1'),
          orders: orders(history(4)),
          billing: billing('v1'),
          analytics: analytics('v1'),
          left: left('Proposed v2', ['id        long', 'customer  string', 'email     string', 'total     double', '! currency  string   (no default)']),
          right: right('Check: can v2 read v1 data?', ['writer v1 → reader v2', '+ id, customer, email, total', '! currency: not in the record,', '!           and no default']),
        },
        links(),
        [writes('v1'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Default',
      chapter: 'solution',
      title: 'A default fills the gap',
      body: [
        'The fix is one line: give <code>currency</code> a default of <code>"EUR"</code>. When a reader expects a field that the writer did not write, Avro uses the reader’s default. Now v2 can read every v1 record, and the registry accepts it.',
        'Billing deploys with v2 and reads on through the old records. Each one comes out with <code>currency = "EUR"</code>, which is what those orders were.',
      ],
      callout: { kind: 'tip', text: 'Pick a default that is true for the old data. If no honest default exists, make the field optional: a union with <code>null</code>, defaulting to <code>null</code>.' },
      changes: ['~ v2: currency now has the default "EUR"', '+ Registry accepts v2', '~ Billing upgraded: reads with v2', '~ Old records come out with currency = "EUR"'],
      metrics: { latest: 'v2', inlog: 1, failing: 0, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, `> ${V2}`]),
          checkout: checkout('v1'),
          orders: orders(history(4), { cells: { 2: 'hot' } }),
          billing: billing('v2', 'green'),
          analytics: analytics('v1'),
          left: schemaV2(),
          right: right('Billing reads offset 2', ['writer v1 → reader v2', '+ id, customer, email, total', '+ currency ← default "EUR"']),
        },
        links(),
        [writes('v1'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Forward',
      chapter: 'technique',
      title: 'Old readers skip what they do not know',
      body: [
        'Checkout deploys and starts writing v2. The log now holds two versions side by side, and each record says which one it is: the schema id in its first bytes.',
        'Analytics has not been upgraded. It still reads with v1, and a v2 record has a field it has never heard of. Avro’s rule: a field the reader does not have is skipped. This is <span class="term">forward compatibility</span>: consumers on the old schema can read data written with the new one.',
      ],
      callout: { kind: 'insight', text: 'Adding a field with a default works in both directions. Such a change is <b>fully compatible</b>, and nobody has to coordinate who deploys first.' },
      changes: ['~ Checkout upgraded: writes v2', '+ Offsets 4–5 are v2 records', '~ Analytics, still on v1, skips currency'],
      metrics: { latest: 'v2', inlog: 2, failing: 0, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, `> ${V2}`]),
          checkout: checkout('v2', 'green'),
          orders: orders(history(4, 2), { cells: { 4: 'hot' } }),
          billing: billing('v2'),
          analytics: analytics('v1'),
          left: schemaV2(),
          right: right('Analytics reads offset 4', ['writer v2 → reader v1', '+ id, customer, email, total', '# currency: unknown to v1, skipped']),
        },
        links(),
        [writes('v2'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Too early',
      chapter: 'problem',
      title: 'Producer first: two consumers down',
      body: [
        'Legal wants e-mail addresses out of order events, so v3 drops <code>email</code>. The backward check passes: a v3 reader simply ignores the <code>email</code> in old records. v3 is accepted.',
        'Checkout deploys first. Billing was built with v2, and v2 says every order has an <code>email</code>, with no default. The first v3 record has none, and Billing fails on it. So does Analytics. Neither service ever used the field.',
      ],
      callout: { kind: 'warn', text: 'A backward rule promises only that <em>new</em> readers can read <em>old</em> data. Removing a field that has no default is not forward compatible: old readers cannot read the new records.' },
      changes: ['+ v3: email removed, accepted as backward compatible', '~ Checkout upgraded first: writes v3', '− Billing (v2) and Analytics (v1) fail at offset 6'],
      metrics: { latest: 'v3', inlog: 3, failing: 2, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, V2, `> ${V3}`]),
          checkout: checkout('v3', 'amber'),
          orders: orders(history(4, 2, 2), { cells: { '6-7': 'hot' }, marks: [mark(6, 'both consumers stuck', 'red', 'bottom')] }),
          billing: billing('v2', 'red', { state: 'hot' }),
          analytics: analytics('v1', 'red', { state: 'hot' }),
          left: left('Schema v3', ['id        long', 'customer  string', '# email   string    removed', 'total     double', 'currency  string = "EUR"']),
          right: right('Billing reads offset 6', ['writer v3 → reader v2', '+ id, customer, total, currency', '! email: not in the record,', '!        and no default']),
        },
        links({ style: 'fail' }, { style: 'fail' }),
        [writes('v3'), reads('rb', 0.7), reads('ra', 0.7)],
      ),
    },
    {
      short: 'In order',
      chapter: 'solution',
      title: 'Consumers first, then the producer',
      body: [
        'The way out is the order that should have been used. Billing and Analytics deploy with v3. A v3 reader has no <code>email</code> field, so it skips it in old records and does not miss it in new ones. Both resume at offset 6.',
        'Had they gone first, Checkout’s deploy would have been a non-event. The compatibility type tells you who moves first: with <b>backward</b>, consumers; with <b>forward</b>, producers; with <b>full</b>, anyone.',
      ],
      callout: { kind: 'tip', text: 'Choose the rule to fit how you deploy. If consumers are hard to upgrade (another company, a mobile app), a forward rule lets the producer move without waiting for them.' },
      changes: ['~ Billing and Analytics upgraded: read with v3', '~ Both resume at offset 6', '~ Readers failing 2 → 0'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, V2, `> ${V3}`]),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 3)),
          billing: billing('v3', 'green'),
          analytics: analytics('v3', 'green'),
          left: left('Who deploys first', ['> BACKWARD  → consumers first', 'FORWARD   → producers first', 'FULL      → any order']),
          right: right('A v3 reader, any record', ['+ v1: email skipped, EUR filled in', '+ v2: email skipped', '+ v3: exact match']),
        },
        links(),
        [writes('v3'), reads('rb', 1.2), reads('ra', 1.2)],
      ),
    },
    {
      short: 'The rules',
      chapter: 'insight',
      title: 'Four changes, two directions',
      body: [
        'The two everyday changes are adding a field and removing one, each with or without a default. Two facts decide all four cases: a reader fills a missing field from <em>its own</em> default, and skips a field it does not know.',
        'So adding a field without a default breaks backward compatibility, and removing a field that has no default breaks forward compatibility. With a default, both are safe both ways. Of the four, a rule of <code>FULL</code> accepts only those two.',
      ],
      callout: { kind: 'tip', text: 'Give every field you add a default, and most changes become fully compatible. Deploy order then stops mattering.' },
      changes: ['+ The four field changes, and the direction each is safe in', '+ One more v3 order'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, V2, `> ${V3}`]),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 4)),
          billing: billing('v3'),
          analytics: analytics('v3'),
          rules: panel(400, 434, 'Avro: changing a field', [
            row('# ', 'change', 'backward', 'forward'),
            row('+ ', 'add, with default', 'yes', 'yes'),
            row('', 'add, no default', 'NO', 'yes'),
            row('+ ', 'remove, has default', 'yes', 'yes'),
            row('', 'remove, no default', 'yes', 'NO'),
          ]),
        },
        links(),
        [writes('v3'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'Replay',
      chapter: 'problem',
      title: 'Each step was fine. The journey was not.',
      body: [
        'A tidy-up: currency should always be set explicitly, so v4 removes its default. Compared with v3 that is harmless, because every v3 record has a <code>currency</code>. The registry compares v4 with the latest version, and accepts it.',
        'Analytics upgrades to v4 and rebuilds its dashboard by replaying <code>orders</code> from offset 0. Offset 0 was written with v1: no <code>currency</code>, and now no default either. The replay fails on the first record.',
      ],
      callout: { kind: 'warn', text: '<code>BACKWARD</code>, <code>FORWARD</code> and <code>FULL</code> check a new schema against the <b>latest version only</b>. A chain of compatible steps can end somewhere that is incompatible with where it started.' },
      changes: ['+ v4: default of currency removed, accepted', '~ Analytics upgraded to v4, replays from offset 0', '− Analytics fails on the v1 record at offset 0'],
      metrics: { latest: 'v4', inlog: 3, failing: 1, rejected: 1 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD', [V1, V2, V3, '> v4  currency: default removed']),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 4), { cells: { '0-3': 'hot' }, marks: [mark(0, 'analytics', 'red', 'bottom')] }),
          billing: billing('v3'),
          analytics: analytics('v4', 'red', { state: 'hot' }),
          left: left('Registry check for v4', ['+ reads v3 data?   yes', '# reads v2 data?   not checked', '# reads v1 data?   not checked']),
          right: right('Analytics reads offset 0', ['writer v1 → reader v4', '+ id, customer, total', '# email: skipped', '! currency: not in the record,', '!           and no default']),
        },
        links({}, { style: 'fail' }),
        [writes('v3'), reads('rb'), reads('ra', 0.7)],
      ),
    },
    {
      short: 'Transitive',
      chapter: 'solution',
      title: 'Transitive: check against every version',
      body: [
        'The <span class="term">transitive</span> rules close the gap. Under <code>BACKWARD_TRANSITIVE</code> a new schema must be able to read data written with <em>every</em> earlier version, not just the last one. <code>FORWARD_TRANSITIVE</code> and <code>FULL_TRANSITIVE</code> extend the other two in the same way.',
        'v4 is deleted from the subject and the rule is changed. The same proposal now fails against v1. Analytics goes back to v3, whose default covers the old records, and the replay runs through.',
      ],
      callout: { kind: 'tip', text: 'Use a transitive rule wherever old records can still be read: long retention, compacted topics, anything you expect to replay.' },
      changes: ['~ Rule: BACKWARD → BACKWARD_TRANSITIVE', '− v4 rejected: it cannot read v1 records', '~ Analytics back on v3: the replay works'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 2 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD_TRANSITIVE', [V1, V2, V3, '! v4?  no default: rejected']),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 4), { cells: { '0-3': 'hot' }, marks: [mark(3, 'analytics', 'violet', 'bottom')] }),
          billing: billing('v3'),
          analytics: analytics('v3', 'green', { tags: [tag('replaying with v3', 'green')] }),
          left: left('Registry check for v4', ['+ reads v3 data?   yes', '+ reads v2 data?   yes', '! reads v1 data?   NO: no currency']),
          right: right('Analytics reads offset 0', ['writer v1 → reader v3', '+ id, customer, total', '# email: skipped', '+ currency ← default "EUR"']),
        },
        links(),
        [writes('v3'), reads('rb'), reads('ra', 1.6)],
      ),
    },
    {
      short: 'Renames',
      chapter: 'tradeoff',
      title: 'Renames and type changes are not evolution',
      body: [
        'Some small-looking changes have no safe form. A <b>rename</b> is a remove plus an add, so <code>total</code> → <code>amount</code> fails the backward check. With a default it passes, but every old order then reads as that default. Avro <span class="term">aliases</span> let a new reader find a field under its old name, which rescues the backward direction only.',
        'A <b>type change</b> is breaking, apart from a few promotions: a reader may widen int → long → float → double, and swap string ↔ bytes. Widening is backward compatible only. Order ids moving from <code>long</code> to <code>string</code> is not on the list.',
      ],
      callout: { kind: 'tip', text: 'Protobuf matches fields by <b>number</b>, not by name. Renaming is harmless there, but never reuse or change a field number, and mark the numbers of removed fields as <code>reserved</code>.' },
      changes: ['+ Proposal: rename total → amount', '+ Proposal: id from long to string', '− Both rejected', '~ Rejected changes 2 → 4'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 4 },
      scene: scene(
        {
          ...registry('compatibility: BACKWARD_TRANSITIVE', [V1, V2, V3, '! v4?  total → amount: rejected', '! v4?  id long → string: rejected']),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 4)),
          billing: billing('v3'),
          analytics: analytics('v3'),
          left: left('Rename = remove + add', ['# total   double   removed', '! amount  double   added, no default', '# with a default: old orders read 0']),
          right: right('Type change', ['! id   long → string', '# allowed: int → long → float → double', '# allowed: string ↔ bytes']),
        },
        links(),
        [writes('v3'), reads('rb'), reads('ra')],
      ),
    },
    {
      short: 'New topic',
      chapter: 'solution',
      title: 'A truly breaking change gets a new topic',
      body: [
        'Order ids really are becoming strings. No rule makes old and new readers agree on that, so the change does not go into <code>orders</code> at all. It gets a new topic, <code>orders.v2</code>, with its own subject and a fresh version 1.',
        'A small <b>translator</b> consumes <code>orders</code> and writes every record to <code>orders.v2</code> in the new shape, history included. Consumers move one at a time: Analytics already reads the new topic, Billing is still on the old one. When the last has moved, Checkout writes to <code>orders.v2</code> directly and the old topic is retired.',
      ],
      callout: { kind: 'tip', text: 'The alternative is <b>dual publishing</b>: Checkout writes each order to both topics, in one transaction so the two cannot drift apart. It needs no extra service, but it does not carry over the records already in the old topic.' },
      changes: ['+ Topic orders.v2, subject orders.v2-value', '+ Translator: orders → orders.v2, id as a string', '~ Analytics migrated to orders.v2', '~ Billing still reads orders'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 4 },
      scene: scene(
        {
          ...registry('two subjects, two histories', ['orders-value      v3   id: long', '> orders.v2-value   v1   id: string'], 'one subject per topic'),
          checkout: checkout('v3'),
          orders: orders(history(4, 2, 4)),
          billing: billing('v3'),
          translator: box(400, 334, 'Translator', { icon: 'code', tone: 'blue', sub: 'long id → string id' }),
          next: log(400, 424, 'orders.v2', { slots: 10, to: 10, tone: 'teal' }),
          analytics: box(712, 424, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'consumer', tags: [tag('reads orders.v2', 'green')] }),
        },
        { produce, rb: toBilling(), t1: link('orders', 'translator', { tone: 'blue' }), t2: link('translator', 'next', { tone: 'blue' }), rn: link('next', 'analytics', { tone: 'violet' }) },
        [writes('v3'), reads('rb'), { path: ['t1', 't2'], rate: 1.2 }, reads('rn')],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Old records and old applications outlive every schema change. A safe change works with both.</li>
          <li><b>Backward</b>: the new schema reads old data, so upgrade consumers first. <b>Forward</b>: the old schema reads new data, so upgrade producers first. <b>Full</b>: both, in any order.</li>
          <li>In Avro, <b>defaults</b> are what make adding and removing fields safe.</li>
          <li><b>Transitive</b> rules check against every earlier version. Use them where old records get replayed.</li>
          <li>Renames and type changes are breaking. A real break gets a <b>new topic</b>, a translator and a consumer-by-consumer migration.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Designing Events & Topics</b>. A schema fixes the shape of an event. What should be in it, and which topic does it belong to?' },
      // The end state of the migration that step 11 started.
      changes: ['~ Billing migrated to orders.v2', '~ Checkout writes to orders.v2 directly', '− Translator stopped, orders retired'],
      metrics: { latest: 'v3', inlog: 3, failing: 0, rejected: 4 },
      scene: scene(
        {
          ...registry('two subjects, two histories', ['orders-value      v3   id: long', '> orders.v2-value   v1   id: string'], 'one subject per topic'),
          checkout: checkout('orders.v2', 'green'),
          orders: orders(history(4, 2, 4), { state: 'dim', sub: 'retired' }),
          billing: billing('v3', 'green', { tags: [tag('reads orders.v2', 'green')] }),
          next: log(400, 424, 'orders.v2', { slots: 10, from: 3, to: 13, tone: 'teal' }),
          analytics: box(712, 424, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'consumer', tags: [tag('reads orders.v2')] }),
        },
        { produce: link('checkout', 'next'), rb: link('next', 'billing', { tone: 'green' }), rn: link('next', 'analytics', { tone: 'violet' }) },
        [{ path: ['produce'], rate: 0.8 }, reads('rb'), reads('rn')],
      ),
    },
  ],
};
