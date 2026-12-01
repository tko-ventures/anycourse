import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// A partition directory drawn as stacked segment files. Checkout appends to the
// active one; Billing sometimes has to reach back into a closed one.
// File names are base offsets, shortened from twenty digits to eight. Each file
// holds five records here: 00000000 = offsets 0–4, 00000005 = 5–9, 00000010 = 10….
const checkout = (o = {}) => box(96, 200, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'appends', w: 136, ...o });
const billing = (o = {}) => box(694, 300, 'Billing', { icon: 'card', tone: 'green', sub: 'fetches', w: 152, ...o });
const seg = (y, label, from, to, keys, o = {}) => log(420, y, label, { slots: 5, labelAt: 'top', from, to, keys, ...o });
const info = (title, lines) => panel(420, 436, title, lines, { w: 440 });

const s0 = (o = {}) => seg(118, '00000000.log', 0, 5, 'ABCDE', { sub: 'closed', cells: { '0-4': 'dim' }, ...o });
const s1 = (o = {}) => seg(210, '00000005.log', 5, 10, 'FGHIJ', { sub: 'closed', cells: { '5-9': 'dim' }, ...o });
const s2 = (to, o = {}) => seg(302, '00000010.log', 10, to, 'KLMNO'.slice(0, to - 10), { sub: 'active · appending', ...o });

export default {
  id: 'segments-indexes',
  title: 'Segments, Indexes & the Page Cache',
  summary: 'A partition is a directory of segment files, a sparse index, and the operating system’s page cache.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'segs', label: 'Segments' },
    { key: 'active', label: 'Active size', unit: 'MB' },
    { key: 'scan', label: 'Lookup scan' },
    { key: 'cache', label: 'Page cache' },
  ],
  legend: ['record', 'fetch', 'query'],
  goals: [
    { text: 'Why a partition rolls into closed segment files', step: 2 },
    { text: 'How the offset index finds a record without reading the whole log', step: 4 },
    { text: 'What the time index is for', step: 5 },
    { text: 'Why Kafka leans on the page cache instead of a large heap', step: 6 },
    { text: 'Why flushing every record, or using tiny segments, costs more than it saves', step: 9 },
  ],
  quiz: [
    {
      q: 'Billing asks for offset 7. The directory holds <code>00000000.log</code>, <code>00000005.log</code> and <code>00000010.log</code>. How does the broker find the record?',
      options: ['It reads from the start of the first file until it reaches 7', 'File name, then the sparse index, then a short scan forward', 'The index holds the exact byte position of every offset'],
      answer: 1,
      why: 'The names are base offsets, so <code>00000005.log</code> holds offset 7. Its index has an entry only about every 4 KB: the broker jumps to the last entry at or below 7 and reads forward from there.',
    },
    {
      q: 'A broker has 64 GB of RAM. Why give Kafka’s JVM about 6 GB of heap and not 48?',
      options: ['The rest serves the recent log from the OS page cache', 'Kafka cannot make use of more than about 6 GB of heap', 'A small heap makes the broker write to disk sooner'],
      answer: 0,
      why: 'Kafka keeps no record cache of its own. The operating system caches recently written and read file data in spare RAM, and that is what makes fetches of the tail fast. A huge heap takes that memory away.',
    },
    {
      q: 'Analytics replays <code>orders</code> from offset 0. Billing, which only reads new records, gets slower. Why?',
      options: ['Two consumers of one partition are served in turn', 'The replay moves Billing back to an older offset', 'Old segments come from disk and crowd the tail out of the cache'],
      answer: 2,
      why: 'Consumers do not share a position and do not queue behind each other. But they share the disk and the page cache: reading cold segments keeps the disk busy and pushes recent pages out of memory.',
    },
    {
      q: 'A broker acknowledged a record and lost power before the OS wrote it to disk. The producer used <code>acks=all</code> and three replicas were in sync. Is the record lost?',
      options: ['Yes: a record that was never flushed is gone', 'No: the other in-sync replicas have it in their logs', 'No: Kafka flushes each record before it acknowledges'],
      answer: 1,
      why: 'Kafka does not flush per record; it relies on replication. One broker can lose its unflushed tail and fetch it again from the others. Only all in-sync brokers losing power together could lose it.',
    },
  ],
  steps: [
    {
      short: 'One file',
      chapter: 'setup',
      title: 'The partition starts as one open file',
      body: [
        'On Broker 1, <code>orders-0</code> is a directory. Right now it holds one <span class="term">segment</span>: a file of consecutive records, named <code>00000000000000000000.log</code>. Checkout appends to the end of it.',
        'The name is the segment’s <span class="term">base offset</span>, its first offset, padded to twenty digits. The diagram shortens it to eight. New records only ever go to the newest segment, the <span class="term">active</span> one.',
      ],
      callout: { kind: 'insight', text: 'Appending is cheap because it is sequential. The disk is never asked to insert a record in the middle of yesterday.' },
      metrics: { segs: 1, active: 40, scan: null, cache: null },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0({ y: 210, to: 4, keys: 'ABCD', cells: {}, sub: 'active · the only file' }),
          billing: billing({ y: 210 }),
          info: info('orders-0/', ['> 00000000000000000000.log', '# the name is the first offset: 0', '# appends go to the end of this file']),
        },
        {
          in: link('checkout', 's0', { label: 'append' }),
          out: link('s0', 'billing', { tone: 'green', label: 'fetch' }),
        },
        [
          { path: ['in'], rate: 0.7 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Roll',
      chapter: 'technique',
      title: 'A segment rolls at 1 GB or 7 days',
      body: [
        'Two broker settings limit the active segment: <code>log.segment.bytes</code>, 1 GB by default, and <code>log.roll.hours</code>, 7 days. When either is reached, the next append <span class="term">rolls</span> the log. The file is closed and a new active segment opens, named after its first offset: 5. (The diagram rolls after five records; a real segment holds a gigabyte of them.)',
        'A closed segment is never appended to again. Retention and compaction, in the next lesson, work on closed segments. They leave the one that is still being written alone.',
      ],
      callout: { kind: 'tip', text: 'A topic can override both with <code>segment.bytes</code> and <code>segment.ms</code>. The broker settings apply when the topic says nothing.' },
      changes: ['+ The first segment is closed after offset 4', '+ 00000005.log is the new active segment', '~ Segments 1 → 2'],
      metrics: { segs: 2, active: 12, scan: null, cache: null },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0({ y: 150 }),
          s1: s1({ y: 302, to: 8, keys: 'FGH', cells: {}, sub: 'active · appending' }),
          billing: billing(),
          info: info('When a segment rolls', ['> log.segment.bytes = 1 GB', '> log.roll.hours = 168 (7 days)', '# a closed file gets no more appends']),
        },
        {
          in: link('checkout', 's1', { label: 'append' }),
          out: link('s1', 'billing', { tone: 'green' }),
        },
        [{ path: ['in'], rate: 0.7 }, { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.5 }],
      ),
    },
    {
      short: 'Find offset',
      chapter: 'problem',
      title: 'Billing asks for an offset in an old segment',
      body: [
        'After a rebalance, Billing must resume at offset 7. The file names tell the broker which segment holds it: <code>00000005.log</code>, the last one that starts at or below 7.',
        'But where in that file? Records vary in size, so offset 7 could sit anywhere in up to 1 GB. Without help the broker would read the file from its first byte until offset 7 turned up.',
      ],
      callout: { kind: 'warn', text: 'Fetches are by offset. The broker never searches by key or value, so “offset → position in a file” is the one lookup it must make fast.' },
      changes: ['+ A second roll: 00000010.log is now active', '~ Billing resumes at offset 7, in a closed segment', '~ Finding it means reading 00000005.log from byte 0'],
      metrics: { segs: 3, active: 20, scan: { v: 'up to 1 GB', tone: 'bad' }, cache: null },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          s0: s0(),
          s1: s1({ sub: 'holds offset 7', cells: { 7: 'hot' } }),
          s2: s2(12),
          billing: billing({ tags: [tag('wants offset 7', 'amber')] }),
          info: info('Without an index', ['+ file name → the right segment', '! then read 00000005.log from byte 0', '! until offset 7 turns up']),
        },
        { out: link('s1', 'billing', { tone: 'green', label: 'offset 7', style: 'dashed' }) },
        [{ path: ['out'], kind: 'query', rate: 0.4 }],
      ),
    },
    {
      short: 'Offset index',
      chapter: 'solution',
      title: 'A sparse index, then a short scan',
      body: [
        'Beside each segment is an <span class="term">offset index</span>: a file with the same name, ending in <code>.index</code>. It gets one entry about every 4 KB of log (<code>index.interval.bytes</code>). An entry is an offset and the byte position in the <code>.log</code> file where its batch starts.',
        'The broker binary-searches the index for the last entry at or below offset 7, jumps to that position, and reads forward. The scan is a few kilobytes instead of a whole segment.',
      ],
      callout: { kind: 'insight', text: 'Sparse on purpose. One entry per 4 KB keeps the index of a 1 GB segment at about 2 MB, small enough to stay in memory.' },
      changes: ['+ An .index file beside each .log', '~ Lookup: binary search, then a short scan', '~ Scan to find offset 7: up to 1 GB → about 4 KB'],
      metrics: { segs: 3, active: 20, scan: { v: '≈ 4 KB', tone: 'good' }, cache: null },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          s0: s0(),
          s1: s1({ sub: '.log + .index', cells: { 7: 'hot' } }),
          s2: s2(12),
          billing: billing({ tags: [tag('offset 7', 'green')] }),
          info: info('00000005.index', ['# one entry about every 4 KB of log', '  offset 6 → byte 4212', '  offset 9 → byte 8490', '> want 7: jump to byte 4212, read on']),
        },
        { out: link('s1', 'billing', { tone: 'green', label: 'found' }) },
        [{ path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 }],
      ),
    },
    {
      short: 'Time index',
      chapter: 'technique',
      title: 'The time index answers “where is this timestamp?”',
      body: [
        'A third file per segment, <code>.timeindex</code>, maps timestamps to offsets in the same sparse way. Billing does not need it to resume. A job that says “replay from 02:00” does: its consumer calls <code>offsetsForTimes</code>, and the broker looks in this index.',
        'The answer is the first offset whose timestamp is 02:00 or later: here, offset 7. The consumer seeks there and fetches as usual.',
      ],
      callout: { kind: 'tip', text: 'A record’s timestamp is set by the producer, so a later offset can carry an earlier time. A topic can use the broker’s clock instead (<code>message.timestamp.type</code>).' },
      changes: ['+ A .timeindex file beside each segment', '~ “Replay from 02:00” becomes offset 7, then a normal fetch'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: null },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          s0: s0({ sub: '.log .index .timeindex' }),
          s1: s1({ sub: '02:00 → offset 7', cells: { 7: 'hot' } }),
          s2: s2(12),
          billing: billing({ sub: 'replay from 02:00', tags: [tag('offset 7', 'green')] }),
          info: info('offsetsForTimes', ['> 02:00 → offset 7', '# the first record at or after 02:00', '# found through the sparse .timeindex']),
        },
        { out: link('s1', 'billing', { tone: 'green', label: 'from 02:00' }) },
        [{ path: ['out'], kind: 'query', rate: 0.45 }],
      ),
    },
    {
      short: 'Page cache',
      chapter: 'insight',
      title: 'The tail lives in the operating system’s cache',
      body: [
        'Kafka keeps no cache of records of its own. It relies on the <span class="term">page cache</span>: spare RAM in which the operating system keeps file data that was recently written or read. The active segment and the recent tail stay there, so a caught-up consumer is served from memory.',
        'So give the JVM a modest heap, often around 6 GB, and leave the rest of the RAM to the OS. A huge heap takes memory from the cache and pays for it with long garbage collections.',
      ],
      callout: { kind: 'insight', text: 'The broker can hand cached file data straight to the network socket, without copying it through the JVM. This is called zero-copy.' },
      changes: ['~ Recent segments sit in the page cache', '~ Heap kept modest so the OS keeps the RAM', '~ A caught-up fetch does not touch the disk'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: { v: 'hit', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0({ sub: 'cold · on disk only' }),
          s1: s1({ sub: 'warm', cells: {} }),
          s2: s2(13, { cells: { '10-12': 'hot' }, sub: 'hot · in page cache' }),
          billing: billing({ tags: [tag('reading the tail', 'green')] }),
          info: info('RAM on the broker', ['# heap: a few GB, not the whole box', '> page cache: the recent tail', '+ fetch of the tail ≈ a memory read']),
        },
        {
          in: link('checkout', 's2'),
          out: link('s2', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in'], rate: 0.8 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cold read',
      chapter: 'problem',
      title: 'A replay of last week misses the cache',
      body: [
        'Analytics starts at offset 0 to rebuild a report. Those segments were closed days ago and have long left the page cache. Every byte of them has to come from disk.',
        'The replay and the live tail now share one disk, and the old data pushes recent pages out of the cache. Billing’s fetches get slower, although Billing only wants new records. A replay is correct, and expensive.',
      ],
      callout: { kind: 'warn', text: 'A consumer that falls out of retention has lost data. One that falls out of the page cache is only slow. On a lag chart they look the same.' },
      changes: ['+ Analytics replays from offset 0', '− Closed segments are not in the page cache', '~ Disk busy: Billing’s tail fetches slow down'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: { v: 'miss', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          s0: s0({ sub: 'read from disk', cells: { '0-4': 'hot' } }),
          s1: s1({ sub: 'read from disk', cells: { '5-9': 'hot' } }),
          s2: s2(13, { state: 'dim' }),
          billing: billing({ state: 'hot', load: 0.85, tags: [tag('tail slower', 'red')] }),
          analytics: box(96, 340, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'replay offset 0', w: 140, tags: [tag('cache miss', 'amber')] }),
          info: info('Two readers, one disk', ['! the replay reads cold segments', '! recent pages are pushed out of RAM', '# tail latency follows the disk']),
        },
        {
          old: link('s0', 'analytics', { tone: 'violet', label: 'replay' }),
          out: link('s2', 'billing', { tone: 'green', style: 'dashed' }),
        },
        [
          { path: ['old'], kind: 'fetch', rate: 1.4 },
          { path: ['out'], kind: 'fetch', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Flush',
      chapter: 'tradeoff',
      title: 'Durability is replication, not a flush per record',
      body: [
        'The page cache is not the disk. A broker acknowledges a record before the OS has written it out, and Kafka forces no flush per message: <code>log.flush.interval.messages</code> is effectively unset. A broker that loses power can lose its unflushed tail.',
        'Another replica in the ISR still has those records. That is the bet <code>acks=all</code> makes. Flushing on every write would turn each cheap append into a disk sync. It only helps if every in-sync broker loses power at the same moment.',
      ],
      callout: { kind: 'insight', text: 'Replication covers a dead machine. It does not cover a whole data centre losing power with every replica’s cache unwritten. That is rarer, and far more expensive to guard against.' },
      changes: ['~ Default kept: no flush per record', '~ One broker’s power loss is covered by the ISR', '~ Flush on every write rejected for orders'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: 'hit' },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0(),
          s1: s1(),
          s2: s2(14, { cells: { 13: 'hot' }, sub: 'acked, maybe not on disk' }),
          peer: box(694, 200, 'Broker 2', { icon: 'broker', tone: 'slate', sub: 'replica has it', w: 140, tags: [tag('ISR', 'green')] }),
          info: info('Flush settings', ['# log.flush.interval.ms: not set', '+ an ISR replica holds the record', '! all ISR brokers lose power: tail lost']),
        },
        {
          in: link('checkout', 's2'),
          rep: link('s2', 'peer', { tone: 'teal', label: 'replicate' }),
        },
        [
          { path: ['in'], rate: 0.7 },
          { path: ['rep'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'File count',
      chapter: 'tradeoff',
      title: 'Small segments make many files. Large ones delay deletion.',
      body: [
        'Roll every 50 MB and a busy partition becomes thousands of files: a <code>.log</code>, an <code>.index</code> and a <code>.timeindex</code> per segment. The broker holds them open and can run out of file descriptors.',
        'Keep the defaults and deletion gets coarse. Retention removes a segment only when its <em>newest</em> record is old enough. A slow topic fills no gigabyte, so its segment stays active for the 7 days of <code>log.roll.hours</code>. With 7 days of retention, its first records live about 14 days.',
      ],
      callout: { kind: 'tip', text: 'If expired data must be gone within the hour, segments must roll at least hourly: that is <code>segment.ms</code>. The byte limit still caps the file under load.' },
      changes: ['~ segment.ms set so orders rolls often enough to delete', '~ segment.bytes left at 1 GB as a ceiling', '~ File count stays far below the descriptor limit'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: 'hit' },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0(),
          s1: s1(),
          s2: s2(13),
          info: info('Roll size', ['# too small: 3 files per segment, × 1000s', '# too big: one file open for 7 days', '> segment.ms, with 1 GB as the ceiling']),
        },
        { in: link('checkout', 's2', { label: 'append' }) },
        [{ path: ['in'], rate: 0.6 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A partition is a directory of <b>segments</b>. Only the active one receives appends. It rolls at <code>log.segment.bytes</code> (1 GB) or <code>log.roll.hours</code> (7 days).</li>
          <li>The <b>offset index</b> maps offset to file position about every 4 KB. A fetch binary-searches it, then scans a short stretch.</li>
          <li>The <b>time index</b> turns a timestamp into an offset for <code>offsetsForTimes</code>.</li>
          <li>Kafka uses the OS <b>page cache</b>, not a large heap. The live tail stays in memory. A replay of old segments reads from disk and slows the others.</li>
          <li>A broker crash is covered by replication, not by a flush per record. Segment size trades file count against how soon retention can delete.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Retention & Compaction</b>. Closed segments are what retention deletes, and what compaction rewrites.' },
      changes: ['~ Three segments: two closed, one active and in the page cache', '+ Billing reads the tail again'],
      metrics: { segs: 3, active: 20, scan: '≈ 4 KB', cache: 'hit' },
      scene: scene(
        {
          checkout: checkout(),
          s0: s0(),
          s1: s1({ sub: 'closed · indexed' }),
          s2: s2(13, { sub: 'active · in page cache' }),
          billing: billing({ tags: [tag('tail', 'green')] }),
        },
        {
          in: link('checkout', 's2'),
          out: link('s2', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in'], rate: 0.6 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
        ],
      ),
    },
  ],
};
