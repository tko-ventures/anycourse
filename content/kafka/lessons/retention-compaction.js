import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// Two topics, two cleanup policies. orders is a history. profiles is the latest
// value of each customer.
const checkout = (o = {}) => box(90, 150, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'writes orders', w: 158, ...o });
const profile = (o = {}) => box(90, 310, 'Accounts', { icon: 'user', tone: 'teal', sub: 'writes profiles', w: 158, ...o });
const orders = (to, o = {}) => log(430, 150, 'orders', { slots: 6, labelAt: 'top', sub: 'cleanup: delete', to, ...o });
const info = (title, lines) => panel(430, 428, title, lines, { w: 400 });

// profiles, offset by offset: A A B C A, then a tombstone for A (5), then a new B (6).
// Compaction removes records but never renumbers the ones that stay.
const profiles = (to, o = {}) =>
  log(430, 310, 'profiles', { slots: 8, labelAt: 'top', sub: 'cleanup: compact', to, keys: 'AABCAAB'.slice(0, to), ...o });
// orders after the first segment (offsets 0–19) was deleted
const ordersNow = (o = {}) => orders(24, { from: 20, keys: 'EFGH', ...o });

export default {
  id: 'retention-compaction',
  title: 'Retention & Compaction',
  summary: 'Delete keeps a window of history. Compaction keeps the latest record for each key. They are not the same knob.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'start', label: 'orders log start' },
    { key: 'policy', label: 'Cleanup policy' },
    { key: 'recs', label: 'profiles records' },
    { key: 'keys', label: 'Live customers' },
  ],
  legend: ['record', 'fail'],
  goals: [
    { text: 'Why retention deletes whole segments, not single records', step: 2 },
    { text: 'What a consumer sees when its offset falls off the log', step: 3 },
    { text: 'How compaction keeps the latest record per key', step: 4 },
    { text: 'What a tombstone deletes, and how long it has to stay', step: 5 },
    { text: 'Why compact,delete can drop the last copy of a key', step: 8 },
  ],
  quiz: [
    {
      q: '<code>orders</code> has <code>retention.ms</code> of 7 days. One segment holds records from 9 days ago up to 2 days ago. What does the next retention check do with it?',
      options: ['It removes the records older than 7 days and keeps the rest', 'It keeps the whole segment: the newest record is 2 days old', 'It deletes the whole segment: it contains expired records'],
      answer: 1,
      why: 'Retention deletes whole segment files, and only when the newest record in the file is past the limit. So “7 days” means at least 7 days, and often noticeably more.',
    },
    {
      q: 'Analytics was down for 8 days. Its committed offset, 4, is now below the log start, 20. It restarts with <code>auto.offset.reset=earliest</code>. What happens?',
      options: ['It continues at offset 20 and never sees offsets 4 to 19', 'It waits while the broker restores the missing records', 'It fails on every poll until someone resets the group'],
      answer: 0,
      why: 'The reset only chooses where to stand afterwards: the oldest record left, or the end. No consumer setting brings deleted records back.',
    },
    {
      q: '<code>profiles</code> is compacted. Key A was written at offsets 0, 1 and 4, B at 2, C at 3. What does a reader find after the cleaner has run?',
      options: ['Offsets 0, 1 and 2: the survivors are renumbered', 'Offsets 0, 2 and 3: the first record of each key', 'Offsets 2, 3 and 4: the latest of each key, with gaps'],
      answer: 2,
      why: 'Compaction keeps the latest record per key and never changes an offset. The older records for A are removed, and their offsets stay empty for ever.',
    },
    {
      q: 'Customer A must disappear from <code>profiles</code>, and from every service that built a table from it. What does Accounts do?',
      options: ['Nothing: the cleaner drops keys that stop changing', 'Writes a record with key A and a null value', 'Asks the broker to delete A’s offsets from the log'],
      answer: 1,
      why: 'A null value is a tombstone: consumers drop the key, and the cleaner removes its older records. Compaction alone keeps the last record of a key for ever, and there is no delete by key.',
    },
    {
      q: 'Someone sets <code>profiles</code> to <code>compact,delete</code> with 7 days of retention. Customer C’s only record is in a segment whose newest record is 3 weeks old. What happens to C?',
      options: ['C stays: compaction keeps the latest record of every key', 'C gets a tombstone, so consumers delete it in their tables', 'C is gone: its segment aged out, and no tombstone was written'],
      answer: 2,
      why: 'With both policies, retention still deletes segments whose newest record is past 7 days. C’s only record goes with its segment, so a service that rebuilds its table from the topic never learns that C exists.',
    },
  ],
  steps: [
    {
      short: 'Seven days',
      chapter: 'setup',
      title: 'orders keeps a week, then drops the oldest',
      body: [
        '<code>orders</code> is a history of what happened. The topic’s <code>cleanup.policy</code> is <code>delete</code>, the default, and <code>retention.ms</code> is 7 days. <code>retention.bytes</code> stays at its default, −1: no size limit.',
        'Checkout keeps appending. Nothing in this topic is ever updated: a refund is a new record. Old records leave only because they age out.',
      ],
      callout: { kind: 'tip', text: 'The broker looks for expired data every 5 minutes (<code>log.retention.check.interval.ms</code>). Retention is not a timer on each record.' },
      metrics: { start: 0, policy: 'delete', recs: null, keys: null },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(6, { keys: 'ABCDEF' }),
          profile: profile({ state: 'dim' }),
          profiles: profiles(0, { state: 'dim', sub: 'not used yet' }),
          info: info('orders', ['> cleanup.policy = delete', '> retention.ms = 7 days', '# retention.bytes unset']),
        },
        { in: link('checkout', 'orders', { label: 'append' }) },
        [{ path: ['in'], rate: 0.7 }],
      ),
    },
    {
      short: 'Whole files',
      chapter: 'technique',
      title: 'Deletion removes a whole segment, or nothing',
      body: [
        'Retention does not pick single records out of a file. It deletes a whole segment, and only when the <em>newest</em> record in it is older than <code>retention.ms</code>. One fresh record keeps every older record in the same file alive.',
        'So “7 days” means “at least 7 days”. A record waits until its whole segment has aged out, then up to 5 minutes for the next check. If a segment takes a week to fill, its first records live for two. That is why roll size and retention are chosen together.',
      ],
      callout: { kind: 'insight', text: 'The active segment follows the same rule: while records keep arriving it holds a fresh one, so it stays. <code>retention.bytes</code> also drops whole segments, oldest first.' },
      changes: ['− Segment 00000000.log (offsets 0–19) is past 7 days: deleted', '~ Log start moves from 0 to 20', '~ The next segment stays: it holds newer records'],
      metrics: { start: 20, policy: 'delete', recs: null, keys: null },
      scene: scene(
        {
          checkout: checkout(),
          gone: log(430, 62, '00000000.log', {
            slots: 4,
            labelAt: 'top',
            sub: 'deleted as one file',
            from: 16,
            to: 20,
            keys: 'ABCD',
            cells: { '16-19': 'gone' },
            state: 'dim',
          }),
          orders: ordersNow({ sub: 'kept · log start 20' }),
          profile: profile({ state: 'dim' }),
          profiles: profiles(0, { state: 'dim', sub: 'not used yet' }),
          info: info('What delete removes', ['− a whole segment file, or nothing', '# only once its newest record is 7 days old', '# checked every 5 minutes']),
        },
        { in: link('checkout', 'orders') },
        [{ path: ['in'], rate: 0.5 }],
      ),
    },
    {
      short: 'Off the log',
      chapter: 'problem',
      title: 'A consumer parked below the log start',
      body: [
        'Analytics was stopped for 8 days with its position at offset 4. That offset was in the segment that just disappeared. The group’s committed position is now below the log start.',
        'The broker answers its next fetch with an “offset out of range” error. The consumer does not crash: <code>auto.offset.reset</code> decides where it continues. <code>latest</code>, the default, jumps to the end. <code>earliest</code> starts at offset 20. Either way offsets 4 to 19 are gone.',
      ],
      callout: { kind: 'warn', text: 'No consumer setting brings those records back. A reader that must be able to pause for 8 days needs a retention longer than 8 days.' },
      changes: ['+ Analytics returns after 8 days, committed at offset 4', '− Offset 4 is below the log start, 20', '~ The reset picks offset 20 or the end, never the lost records'],
      metrics: { start: 20, policy: 'delete', recs: null, keys: null },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          orders: ordersNow({ sub: 'log start 20' }),
          analytics: box(694, 150, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'committed: offset 4', w: 166, tags: [tag('out of range', 'red')] }),
          profile: profile({ state: 'dim' }),
          profiles: profiles(0, { state: 'dim', sub: 'not used yet' }),
          info: info('Offset out of range', ['! committed 4 < log start 20', '# auto.offset.reset = latest → the end', '# earliest → offset 20', '− offsets 4–19 are not recoverable']),
        },
        { out: link('orders', 'analytics', { tone: 'violet', style: 'fail', label: 'fetch' }) },
        [{ path: ['out'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Latest key',
      chapter: 'solution',
      title: 'profiles keeps the latest record per key',
      body: [
        'Customer addresses are different: only the current one matters. So <code>profiles</code> uses <code>cleanup.policy=compact</code>. A background thread, the <span class="term">log cleaner</span>, keeps the latest record for each key and removes the older ones.',
        'Key A was written three times. After compaction only its last record is left, beside B and C. The survivors keep their offsets, so the log now has gaps. Kafka stores consumer offsets and Connect configs in topics like this.',
      ],
      callout: { kind: 'insight', text: 'Compaction needs a key. A compacted topic refuses records without one. Key your profiles by customer id.' },
      changes: ['+ profiles: cleanup.policy=compact', '− Offsets 0 and 1, the older records for A, removed', '~ Offsets 2, 3 and 4 stay where they are'],
      metrics: { start: 20, policy: { v: 'compact', tone: 'good' }, recs: { v: 3, tone: 'good' }, keys: 3 },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          orders: ordersNow({ state: 'dim' }),
          profile: profile(),
          profiles: profiles(5, { cells: { '0-1': 'gone', '2-4': 'hot' }, sub: 'after compaction' }),
          before: log(430, 62, 'profiles before', { slots: 5, labelAt: 'top', sub: 'A written 3 times', to: 5, keys: 'AABCA' }),
          info: info('After compaction', ['− offsets 0, 1: older records for A, removed', '+ offsets 2, 3, 4: the latest B, C and A', '# offsets never change: the gaps stay']),
        },
        { up: link('profile', 'profiles', { label: 'upsert' }) },
        [{ path: ['up'], rate: 0.5 }],
      ),
    },
    {
      short: 'Tombstone',
      chapter: 'technique',
      title: 'A null value deletes the key',
      body: [
        'Customer A closes the account. Accounts writes a record with key A and a null value: a <span class="term">tombstone</span>. It tells every consumer to drop A from its table, and it lets the cleaner remove A’s older records.',
        'The tombstone itself must stay long enough to be read. Once the cleaner has passed over it, it keeps it for <code>delete.retention.ms</code>, 24 hours by default, and may then remove it too. A consumer that was offline for longer never sees the delete, and keeps a customer the source has forgotten.',
      ],
      callout: { kind: 'warn', text: 'Deleting from a compacted topic means writing a tombstone. Without one, the last record of a key stays for ever.' },
      changes: ['+ Offset 5: a tombstone for key A (null value)', '~ A’s address at offset 4 is now obsolete', '~ Live customers 3 → 2'],
      metrics: { start: 20, policy: 'compact', recs: 4, keys: 2 },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          orders: ordersNow({ state: 'dim' }),
          profile: profile({ sub: 'deletes customer A' }),
          profiles: profiles(6, { cells: { '0-1': 'gone', 4: 'dim', 5: 'tomb' }, sub: 'A → null' }),
          info: info('Tombstone', ['> key A, value null', '# kept for delete.retention.ms = 24 h', '! a consumer offline longer can miss it']),
        },
        { up: link('profile', 'profiles', { label: 'tombstone' }) },
        [{ path: ['up'], rate: 0.4 }],
      ),
    },
    {
      short: 'Not instant',
      chapter: 'problem',
      title: 'Compaction runs when the log is dirty enough',
      body: [
        'Customer B moves, and Accounts writes the new address at offset 6. Email then reads <code>profiles</code> from the start, expecting one record per customer. It gets two addresses for B, plus A’s old address and its tombstone.',
        'The cleaner has not run again. It waits until the part of the log written since its last pass reaches <code>min.cleanable.dirty.ratio</code>, half the log by default. And it never touches the active segment, where the newest records are.',
      ],
      callout: { kind: 'warn', text: 'Compaction saves disk space, some time later. It never promises one record per key. A reader applies the records in order and keeps the last value it saw.' },
      changes: ['+ Offset 6: a new address for B', '+ Email reads profiles from offset 0', '~ Cleaner has not run: B is there twice, A is not gone yet'],
      metrics: { start: 20, policy: 'compact', recs: { v: 5, tone: 'warn' }, keys: 2 },
      scene: scene(
        {
          profile: profile({ sub: 'B moved' }),
          profiles: profiles(7, { cells: { '0-1': 'gone', 2: 'dim', 4: 'dim', 5: 'tomb', 6: 'hot' }, sub: 'B appears twice' }),
          reader: box(694, 310, 'Email', { icon: 'mail', tone: 'pink', sub: 'reads from start', w: 150, tags: [tag('saw 2 × B', 'amber')] }),
          info: info('Why the old B is still there', ['# min.cleanable.dirty.ratio = 0.5', '# the active segment is never cleaned', '! readers keep the last value per key']),
        },
        {
          up: link('profile', 'profiles'),
          out: link('profiles', 'reader', { tone: 'pink', label: 'read' }),
        },
        [
          { path: ['up'], rate: 0.4 },
          { path: ['out'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Lag floor',
      chapter: 'technique',
      title: 'Hold new records back from the cleaner',
      body: [
        '<code>min.compaction.lag.ms</code> says how long a record is safe from the cleaner after it was written. The default is 0: a record can go as soon as its segment is closed and a newer record for its key exists.',
        'Set it to an hour on <code>profiles</code>. A consumer that is less than an hour behind now sees every change to a profile, not only the last one. The cost is disk: duplicates stay for at least that hour.',
      ],
      callout: { kind: 'tip', text: 'This does not help a consumer that is down for a day. To see deletes at all, that one depends on <code>delete.retention.ms</code>.' },
      changes: ['+ min.compaction.lag.ms = 1 hour on profiles', '~ Records younger than an hour survive a cleaning', '~ Duplicates cost disk for that hour'],
      metrics: { start: 20, policy: 'compact', recs: 5, keys: 2 },
      scene: scene(
        {
          profile: profile(),
          profiles: profiles(7, { cells: { '0-1': 'gone', '2-6': 'hot', 5: 'tomb' }, sub: 'under 1 h old: all kept' }),
          info: info('min.compaction.lag.ms', ['> 3600000 on profiles', '+ slow consumers see every change', '# disk keeps the duplicates until then']),
        },
        { up: link('profile', 'profiles') },
        [{ path: ['up'], rate: 0.4 }],
      ),
    },
    {
      short: 'Both',
      chapter: 'tradeoff',
      title: 'compact,delete can drop the last copy of a key',
      body: [
        '<code>cleanup.policy=compact,delete</code> runs both. Compaction removes old duplicates, and retention still deletes segments whose newest record is older than <code>retention.ms</code>. If such a segment holds the only record of a quiet key, that key is gone, with no tombstone.',
        'Use the pair for data that can be rebuilt and should not live for ever, such as a cache you can warm again. Do not use it for <code>profiles</code> if that topic is the only copy of the address.',
      ],
      callout: { kind: 'warn', text: 'Compact-only keeps the last record of a key for ever. That is the point. It is also how a customer’s data stays in the log when nobody writes the tombstone.' },
      changes: ['~ An hour later the cleaner ran: old B and old A removed', '~ profiles stays compact-only: every key must survive', '~ orders stays delete: it is a history, not a table'],
      metrics: { start: 20, policy: 'compact', recs: { v: 3, tone: 'good' }, keys: 2 },
      scene: scene(
        {
          checkout: checkout(),
          orders: ordersNow({ sub: 'delete · 7 days' }),
          profile: profile(),
          profiles: profiles(7, { cells: { '0-2': 'gone', 4: 'gone', 5: 'tomb' }, sub: 'compact · keeps every key' }),
          info: info('Which policy', ['> orders      delete', '> profiles    compact', '# a cache    compact,delete', '! delete can drop a key’s last record']),
        },
        {
          in: link('checkout', 'orders'),
          up: link('profile', 'profiles'),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['up'], rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><code>cleanup.policy=delete</code> drops <b>whole segments</b>, once their newest record is older than <code>retention.ms</code> (7 days) or the log is larger than <code>retention.bytes</code>. The check runs every 5 minutes.</li>
          <li>A consumer whose position falls below the log start is moved by <code>auto.offset.reset</code>. The records it missed are gone.</li>
          <li><code>compact</code> keeps the <b>latest record per key</b> and leaves gaps in the offsets. It needs keys, runs some time later, and skips the active segment.</li>
          <li>A <b>tombstone</b> (null value) deletes a key. It is kept for <code>delete.retention.ms</code> (24 hours) so consumers can see the delete.</li>
          <li><code>compact,delete</code> can remove a key’s last record by age. Use it only when losing that record is acceptable.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>KRaft & the Controller</b>. The cluster’s list of topics, leaders and ISRs is kept in a log too, written by the controllers.' },
      changes: ['− A day later: A’s tombstone is removed too', '~ profiles holds one record per live customer'],
      metrics: { start: 20, policy: 'compact', recs: 2, keys: 2 },
      scene: scene(
        {
          checkout: checkout(),
          orders: ordersNow({ sub: 'delete · 7 days' }),
          profile: profile(),
          profiles: profiles(7, { cells: { '0-2': 'gone', '4-5': 'gone' }, sub: 'compact · latest per key' }),
          info: info('Two promises', ['> orders: a week of history', '> profiles: one record per customer', '# no tombstone: the key lives for ever']),
        },
        {
          in: link('checkout', 'orders'),
          up: link('profile', 'profiles'),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['up'], rate: 0.4 },
        ],
      ),
    },
  ],
};
