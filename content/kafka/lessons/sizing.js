import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// The layout: the arithmetic on top (the workload on the left, the sum being worked
// out next to it), the cluster underneath with Checkout feeding it and the readers
// draining it. The cluster is drawn three ways: as three copies of a week of data,
// as brokers with a load meter, and as partitions with their consumers.

const workload = panel(112, 86, 'Workload', ['peak write      50 MB/s', 'daily average   25 MB/s', 'replication     3', 'retention       7 days', 'consumer groups 3']);
const math = (title, lines) => panel(500, 86, title, lines);

const checkout = box(62, 340, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producers' });
const consumers = box(735, 340, 'Consumers', { icon: 'users', tone: 'green', sub: '3 groups' });
const cluster = (o = {}) => zone(397, 340, 412, 296, 'Cluster', { tone: 'slate', ...o });

const feed = (o = {}) => link('checkout', 'cluster', o);
const drain = (o = {}) => link('cluster', 'consumers', { tone: 'green', ...o });
const traffic = [
  { path: ['in'], rate: 1.6 },
  { path: ['out'], rate: 3 },
];

// One week of data, one cell per day, stored three times.
const COPY_Y = [262, 340, 418];
const copy = (i, sub, o = {}) => log(428, COPY_Y[i], `copy ${i + 1}`, { slots: 7, to: 7, offsets: false, sub, ...o });
const week = (size, o = {}) => ({
  c1: copy(0, `follower · ${size}`, { marks: [mark(0, '7 days ago', 'slate'), mark(7, 'now', 'slate')], ...o }),
  c2: copy(1, `leader · ${size}`, o),
  c3: copy(2, `follower · ${size}`, o),
});

// Brokers: three columns (later: three zones), one or two rows.
const COL = [263, 397, 531];
const AZ = ['a', 'b', 'c'];
const broker = (n, y, mbs, pct, o = {}) =>
  box(COL[(n - 1) % 3], y, `Broker ${n}`, {
    icon: 'broker',
    w: 112,
    sub: `${mbs} MB/s`,
    load: pct / 100,
    tags: [tag(`${pct}% of limit`, pct > 85 ? 'red' : pct > 60 ? 'amber' : 'green')],
    ...(pct > 85 ? { state: 'hot' } : {}),
    ...o,
  });
const dead = (n, y) => box(COL[(n - 1) % 3], y, `Broker ${n}`, { icon: 'broker', w: 112, sub: 'offline', state: 'down', tags: [tag('down', 'red')] });
const az = (i, o = {}) => zone(COL[i], 352, 128, 256, `zone ${AZ[i]}`, { tone: 'blue', ...o });
const zones = (downAt = -1) => Object.fromEntries(AZ.map((z, i) => [`az${z}`, az(i, i === downAt ? { state: 'down' } : {})]));
/** Six brokers in two rows. `downAt` is the index of a zone that has failed. */
const six = (mbs, pct, downAt = -1, o = {}) =>
  Object.fromEntries(
    [1, 2, 3, 4, 5, 6].map((n) => {
      const y = n <= 3 ? 284 : 392;
      return [`b${n}`, (n - 1) % 3 === downAt ? dead(n, y) : broker(n, y, mbs, pct, o)];
    }),
  );

// Partitions of `orders`, and the Billing instances that read them.
const PART_Y = [250, 300, 380, 430];
const part = (i, to, sub) => log(420, PART_Y[i], `orders-${i}`, { slots: 6, to, sub, offsets: false });
const group = zone(730, 340, 132, 296, 'Billing', { tone: 'green', sub: 'group' });
const worker = (n, y) => box(730, y, `Billing ${n}`, { icon: 'card', tone: 'green', w: 120, sub: '3.3 MB/s', load: 0.67, tags: [tag('67% busy', 'green')] });

export default {
  id: 'sizing',
  title: 'Sizing a Cluster',
  summary: 'Work out disk, network, brokers, memory and partitions from the workload, with the arithmetic shown.',
  minutes: 13,
  level: 'advanced',
  metrics: [
    { key: 'disk', label: 'Broker disk, total', unit: ' TB', better: 'lower' },
    { key: 'brokers', label: 'Brokers' },
    { key: 'load', label: 'Busiest broker', unit: '%', better: 'lower' },
    { key: 'ram', label: 'RAM per broker', unit: ' GB' },
    { key: 'parts', label: 'Partitions' },
  ],
  legend: ['record', 'repl', ['batch', 'segment upload']],
  goals: [
    { text: 'Disk from write rate, retention and replication, plus headroom', step: 2 },
    { text: 'How many times each byte crosses the network', step: 3 },
    { text: 'Counting brokers for the day one of them, or a whole zone, is gone', step: 7 },
    { text: 'What broker memory is for, and how much of it you need', step: 8 },
    { text: 'Choosing a partition count, and why more is not free', step: 9 },
    { text: 'How tiered storage takes retention out of the disk sum', step: 11 },
  ],
  quiz: [
    {
      q: 'A second topic, <code>clicks</code>, averages 10 MB/s, is kept for 3 days and has replication factor 3. How much broker disk does it need if disks may be at most 70% full?',
      options: ['About 2.6 TB', 'About 7.8 TB', 'About 11 TB'],
      answer: 2,
      why: '10 MB/s × 86,400 s = 0.86 TB a day. × 3 days = 2.6 TB, × 3 replicas = 7.8 TB, ÷ 0.7 = 11.1 TB. 2.6 TB forgets replication; 7.8 TB leaves no headroom.',
    },
    {
      q: 'Three brokers each run at 67% of their limit in the peak hour, and nothing is failing. Why is this cluster too small?',
      options: ['When one broker dies, the other two are at 100% and still have to rebuild it', 'Replication factor 3 needs at least four brokers to place its replicas', 'A broker above 50% of its limit is already dropping produce requests'],
      answer: 0,
      why: 'Size for the day something is broken. With one of three gone, each survivor leads 25 MB/s, exactly its limit, with no room for a spike or for re-replication. Three brokers are enough to <em>place</em> three replicas.',
    },
    {
      q: 'To be safe, someone gives each 64 GB broker a 40 GB heap instead of 6 GB. What changes?',
      options: ['Brokers hold more records in memory, so consumers read faster', 'The page cache shrinks, so a consumer 20 minutes behind now reads from disk', 'Nothing: the broker only uses the heap it needs and returns the rest'],
      answer: 1,
      why: 'A broker serves recent data from the operating system’s page cache, not from its heap. With 40 GB of heap about 22 GB are left for the cache: under 15 minutes of writes at 25 MB/s, not 30.',
    },
    {
      q: '<code>orders</code> has 30 partitions and one Billing instance handles 5 MB/s. Traffic grows to 200 MB/s. Billing adds instances. What happens?',
      options: ['Kafka splits busy partitions so that every new instance gets a share', 'Each new instance takes load, as long as the brokers have capacity', 'Past 30 instances the extra ones sit idle, and 30 × 5 MB/s is not enough'],
      answer: 2,
      why: 'Within a group one partition is read by one consumer, so 30 partitions cap Billing at 30 working instances: 150 MB/s. The partition count has to be raised, and that changes which partition a key lands on.',
    },
  ],
  steps: [
    {
      short: 'Workload',
      chapter: 'setup',
      title: 'Start from the workload, not the broker count',
      body: [
        'The shop is moving its order pipeline to a new cluster, and the first question in the meeting is the usual one: how many brokers?',
        'That is the last number you work out. Start with what the cluster has to carry. In the busiest hour Checkout writes <b>50 MB/s</b>; over a whole day it averages 25 MB/s. Topics have replication factor 3, records are kept for 7 days, and three consumer groups read everything.',
      ],
      callout: { kind: 'tip', text: 'Measure bytes <b>after compression</b>: that is what brokers store and send. Keep both rates. The peak sizes network and CPU; the daily average sizes disk.' },
      metrics: { disk: null, brokers: null, load: null, ram: null, parts: null },
      scene: scene(
        {
          workload,
          checkout,
          consumers,
          cluster: cluster(),
          q: box(397, 340, 'How many brokers?', { icon: 'broker', state: 'dim', sub: 'how much disk, memory, network?' }),
        },
        { in: feed(), out: drain() },
        traffic,
      ),
    },
    {
      short: 'Disk',
      chapter: 'technique',
      title: 'Disk: rate × retention × replicas',
      body: [
        'Disk is the easiest number. The log grows at the <em>average</em> rate: a quiet night counts as much as a busy noon. 25 MB/s × 86,400 seconds is 2.16 TB a day. (Units here are decimal: 1 TB is 1,000,000 MB.)',
        'Retention keeps seven days of it: 15.1 TB. Replication factor 3 stores every byte three times: 45.4 TB.',
        'Then add headroom. A broker whose disk fills up goes offline, and moving replicas between brokers needs spare room. Planning to be at most 70% full gives <b>65 TB</b> across the cluster.',
      ],
      callout: { kind: 'tip', text: 'Retention deletes whole segments, so every partition holds up to one segment more than its limit (<code>log.segment.bytes</code> is 1 GiB by default). That is part of what the headroom is for.' },
      changes: ['+ One week of data, one cell per day: 2.16 TB each', '+ Three copies of it: 3 × 15.1 TB', '~ Disk needed, with headroom: 65 TB'],
      metrics: { disk: 65, brokers: null, load: null, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('Disk', ['25 MB/s × 86,400 s  =  2.16 TB/day', '× 7 days retention  = 15.1 TB', '× 3 replicas        = 45.4 TB', '> ÷ 0.7, at most 70% full = 65 TB', '# 1 TB = 1,000,000 MB']),
          checkout,
          consumers,
          cluster: cluster(),
          ...week('15.1 TB'),
        },
        { in: feed(), out: drain() },
        traffic,
      ),
    },
    {
      short: 'Network',
      chapter: 'technique',
      title: 'Network: every byte travels several times',
      body: [
        'Now the peak. Producers send 50 MB/s to the leaders. Each leader’s two followers fetch the same bytes: another 100 MB/s between brokers. Three consumer groups each read all of it: 150 MB/s out.',
        'To carry 50 MB/s of orders, the cluster moves <b>300 MB/s</b>. Whatever the broker count turns out to be, every broker takes an even share of that, as long as leaders are spread evenly.',
      ],
      callout: { kind: 'tip', text: 'Compare a broker’s share with its link. Split over three brokers, each would send 83 MB/s: nothing on a 10 Gbit/s link (about 1,250 MB/s), two thirds of a 1 Gbit/s one.' },
      changes: ['+ In: 50 MB/s from producers', '+ Between brokers: 2 × 50 MB/s of replication', '+ Out: 3 × 50 MB/s to consumer groups'],
      metrics: { disk: 65, brokers: null, load: null, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('Network at peak', ['producers in            50 MB/s', 'replication   2 × 50 = 100 MB/s', 'consumers out 3 × 50 = 150 MB/s', '> moved in total        300 MB/s']),
          checkout,
          consumers,
          cluster: cluster(),
          ...week('15.1 TB'),
        },
        {
          in: link('checkout', 'c2', { label: '50 MB/s' }),
          out: link('c2', 'consumers', { tone: 'green', label: '150 MB/s' }),
          up: link('c2', 'c1', { fromCell: 6, toCell: 6, tone: 'teal', label: '50 MB/s' }),
          down: link('c2', 'c3', { fromCell: 6, toCell: 6, tone: 'teal', label: '50 MB/s' }),
        },
        [
          { path: ['in'], rate: 1.4 },
          { path: ['up'], kind: 'repl', rate: 1.4 },
          { path: ['down'], kind: 'repl', rate: 1.4 },
          { path: ['out'], rate: 4 },
        ],
      ),
    },
    {
      short: '3 brokers',
      chapter: 'technique',
      title: 'Three brokers carry a normal day',
      body: [
        'Replication factor 3 needs at least three brokers, so try three. First find out what one can carry: load-test the machine you plan to run. Say its latency holds while it leads up to <b>25 MB/s</b> of writes, with replication and three consumer groups attached. That is its limit.',
        'With leaders balanced, each broker leads 50 ÷ 3 = 16.7 MB/s: 67% of the limit at peak. Each holds one full copy of the data, 15.1 TB, on a 22 TB disk. On an ordinary day, three brokers are enough.',
      ],
      callout: { kind: 'insight', text: 'The limit is a number you measure, not one you look up. It moves with record size, batching, compression, TLS, the disks, and how far behind your consumers read.' },
      changes: ['+ Three brokers, each with a 22 TB disk', '+ Each leads 16.7 MB/s at peak', '~ Busiest broker: 67% of its limit'],
      metrics: { disk: 65, brokers: 3, load: { v: 67, tone: 'warn' }, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('Three brokers, peak hour', ['limit   leads 25 MB/s (load test)', 'leads   50 ÷ 3 = 16.7 MB/s each', '> load    16.7 ÷ 25 = 67%', 'disk    15.1 of 22 TB = 69% full']),
          checkout,
          consumers,
          cluster: cluster({ sub: 'replication 100 MB/s' }),
          b1: broker(1, 340, '16.7', 67),
          b2: broker(2, 340, '16.7', 67),
          b3: broker(3, 340, '16.7', 67),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
    {
      short: 'One dies',
      chapter: 'problem',
      title: 'The day a broker dies',
      body: [
        'Broker 3 fails in the busiest hour. Its leaderships move to brokers 1 and 2, which now lead 25 MB/s each: <b>100% of the limit</b>, with nothing left for a spike.',
        'Every partition is down to two replicas and there is no fourth broker to rebuild the third on. With the usual <code>min.insync.replicas=2</code>, one more failure stops all writes.',
        'The replacement starts empty and has to copy 15.1 TB. At 100 MB/s that is 42 hours, and the copying is extra work for two brokers that are already full.',
      ],
      callout: { kind: 'warn', text: 'Size for the day something is broken. A cluster that is only big enough while every broker is healthy is too small.' },
      changes: ['− Broker 3 down', '~ Brokers 1 and 2 lead 16.7 → 25 MB/s each', '~ Busiest broker: 67% → 100%', '~ Rebuilding broker 3: 42 hours'],
      metrics: { disk: 65, brokers: { v: '2 of 3', tone: 'bad' }, load: { v: 100, tone: 'bad' }, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('One broker down', ['leads   50 ÷ 2 = 25 MB/s each', '! load    25 ÷ 25 = 100%', 'rebuild 15.1 TB ÷ 100 MB/s', '!         = 151,200 s = 42 hours']),
          checkout,
          consumers,
          cluster: cluster({ sub: 'every partition: 2 of 3 replicas' }),
          b1: broker(1, 340, '25', 100),
          b2: broker(2, 340, '25', 100),
          b3: dead(3, 340),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
    {
      short: '6 brokers',
      chapter: 'solution',
      title: 'Six smaller brokers in three zones',
      body: [
        'Same total disk, cut differently: six brokers with 11 TB each, two in each of three availability zones. Rack awareness (<code>broker.rack</code>) puts one replica of every partition in each zone.',
        'Each broker now leads 50 ÷ 6 = 8.3 MB/s, a third of its limit, and holds 7.6 TB. Losing one moves a sixth of the traffic instead of a third, and its replacement copies half as much: 21 hours.',
      ],
      callout: { kind: 'tip', text: 'A third looks wasteful. The spare capacity is what pays for failures, for catch-up replication, and for next year’s traffic.' },
      changes: ['+ Brokers 4, 5 and 6', '+ Three availability zones, two brokers in each', '~ Disk per broker: 22 → 11 TB', '~ Busiest broker: 33% of its limit'],
      metrics: { disk: 65, brokers: 6, load: { v: 33, tone: 'good' }, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('Six brokers, peak hour', ['leads   50 ÷ 6 = 8.3 MB/s each', '> load    8.3 ÷ 25 = 33%', 'disk    7.6 of 11 TB = 69% full', 'rebuild 7.6 TB ÷ 100 MB/s = 21 h']),
          checkout,
          consumers,
          cluster: cluster({ sub: 'one replica per zone' }),
          ...zones(),
          ...six('8.3', 33),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
    {
      short: 'Zone fails',
      chapter: 'insight',
      title: 'The test: lose a whole zone at peak',
      body: [
        'Zone b loses power and takes brokers 2 and 5 with it. Every partition still has two replicas in the other zones, so <code>acks=all</code> writes are still accepted and no committed record is lost.',
        'The four survivors lead 50 ÷ 4 = 12.5 MB/s each: 50% of the limit, at peak, with a third of the cluster gone. That is the test a broker count has to pass.',
      ],
      callout: { kind: 'insight', text: 'Count the survivors first. To stay under 70% you need 50 ÷ (25 × 0.7) ≈ 3 of them. A zone failure leaves two thirds of the brokers, so you need at least 5, and 6 divides evenly over three zones.' },
      changes: ['− Zone b down: brokers 2 and 5', '~ Four brokers lead 12.5 MB/s each', '~ Busiest broker: 33% → 50%, still under the limit'],
      metrics: { disk: 65, brokers: { v: '4 of 6', tone: 'warn' }, load: { v: 50, tone: 'good' }, ram: null, parts: null },
      scene: scene(
        {
          workload,
          math: math('Zone b down, peak hour', ['survivors  4 of 6', 'leads   50 ÷ 4 = 12.5 MB/s each', '+ load    12.5 ÷ 25 = 50%', '+ replicas left: 2 of 3, writes go on']),
          checkout,
          consumers,
          cluster: cluster({ sub: 'one replica per zone' }),
          ...zones(1),
          ...six('12.5', 50, 1),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
    {
      short: 'Memory',
      chapter: 'technique',
      title: 'Memory is for the page cache',
      body: [
        'A broker serves recent data from the operating system’s page cache, not from its own heap. A consumer that keeps up reads bytes that are still in memory. One that has fallen behind makes the broker read from disk, which slows down everyone on that broker.',
        'Decide how far behind a consumer may be and still be served from memory: say 30 minutes. At peak the cluster writes 50 MB/s × 3 replicas = 150 MB/s, so each of the six brokers writes 25 MB/s. 30 minutes of that is 45 GB. Add a 6 GB heap and room for the OS: a <b>64 GB</b> machine.',
      ],
      callout: { kind: 'tip', text: 'More heap is not better. A broker needs a few gigabytes of heap, and every gigabyte beyond that is taken away from the page cache.' },
      changes: ['+ Zoom into broker 1: its last 100 minutes of writes', '+ The newest 30 minutes (45 GB) fit in the page cache', '~ Billing reads from memory; Analytics, 80 minutes behind, reads from disk'],
      metrics: { disk: 65, brokers: 6, load: { v: 33, tone: 'good' }, ram: 64, parts: null },
      scene: scene(
        {
          workload,
          math: math('Memory per broker', ['writes  50 × 3 ÷ 6 = 25 MB/s peak','window  30 minutes in memory', 'cache   25 × 1,800 s = 45 GB', '+ heap  6 GB, + the OS', '> RAM     64 GB']),
          checkout,
          zoom: zone(397, 340, 412, 296, 'Broker 1, close up', { tone: 'slate', sub: '64 GB RAM' }),
          tail: log(397, 345, 'Broker 1 log', {
            labelAt: 'top',
            sub: 'one cell = 10 min = 15 GB',
            slots: 10,
            to: 10,
            offsets: false,
            cells: { '0-6': 'dim', '7-9': 'hot' },
            marks: [mark(7, 'in page cache →', 'teal'), mark(10, 'billing', 'green', 'bottom'), mark(2, 'analytics', 'violet', 'bottom')],
          }),
          billing: box(735, 262, 'Billing', { icon: 'card', tone: 'green', w: 120, tags: [tag('from memory', 'green')] }),
          analytics: box(735, 418, 'Analytics', { icon: 'chart', tone: 'violet', w: 120, tags: [tag('from disk', 'amber')] }),
        },
        {
          in: link('checkout', 'zoom'),
          rb: link('tail', 'billing', { tone: 'green', fromShift: -6 }),
          ra: link('tail', 'analytics', { tone: 'violet', fromShift: 6, style: 'dashed' }),
        },
        [
          { path: ['in'], rate: 1.6 },
          { path: ['rb'], rate: 1.6 },
          { path: ['ra'], rate: 0.6, speed: 90 },
        ],
      ),
    },
    {
      short: 'Partitions',
      chapter: 'technique',
      title: 'Partitions: from the slowest reader, with room to grow',
      body: [
        'Partitions cap parallel reading: within a consumer group, one partition is read by one consumer. Billing is the slowest reader. One instance handles 5 MB/s, so the peak needs 50 ÷ 5 = 10 of them, and at least 10 partitions.',
        'Then leave room. You can add partitions later but never remove them, and adding them changes which partition a key lands on. Tripling for growth gives <b>30</b>: 1.7 MB/s per partition, and 15 Billing instances with two partitions each run at 67%.',
      ],
      callout: { kind: 'tip', text: 'Pick a number with many divisors. 30 splits evenly over 6 brokers, and over 2, 3, 5, 6, 10 or 15 consumers.' },
      changes: ['+ orders gets 30 partitions, 1.7 MB/s each', '+ 15 Billing instances, two partitions each', '~ Each instance: 3.3 of its 5 MB/s'],
      metrics: { disk: 65, brokers: 6, load: { v: 33, tone: 'good' }, ram: 64, parts: 30 },
      scene: scene(
        {
          workload,
          math: math('Partitions for orders', ['one Billing instance    5 MB/s', 'at peak    50 ÷ 5 = 10 at least', 'room to grow   × 3 = 30', '> 30 partitions, 1.7 MB/s each', '15 instances × 2 = 3.3 MB/s each']),
          checkout,
          cluster: cluster({ sub: '6 brokers' }),
          p0: part(0, 5, '1.7 MB/s'),
          p1: part(1, 4, '1.7 MB/s'),
          p2: part(2, 5, '1.7 MB/s'),
          p3: part(3, 4, '1.7 MB/s'),
          more: note(420, 472, '+ 26 more partitions'),
          group,
          w1: worker(1, 275),
          w2: worker(2, 405),
          more2: note(730, 472, '+ 13 more'),
        },
        {
          in: feed({ label: '50 MB/s' }),
          r0: link('p0', 'w1', { tone: 'green', toShift: -8 }),
          r1: link('p1', 'w1', { tone: 'green', toShift: 8 }),
          r2: link('p2', 'w2', { tone: 'green', toShift: -8 }),
          r3: link('p3', 'w2', { tone: 'green', toShift: 8 }),
        },
        [
          { path: ['in'], rate: 1.6 },
          { paths: [['r0'], ['r1']], rate: 1.4 },
          { paths: [['r2'], ['r3']], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Too many',
      chapter: 'tradeoff',
      title: 'Why not 6,000 partitions, to be safe?',
      body: [
        'Because every partition costs each broker something, whether or not it carries data. With 6,000 partitions the same 50 MB/s is spread over 18,000 replicas, 3,000 per broker.',
        'Each replica is at least one open segment file and two memory-mapped indexes. When a broker dies, 1,000 partitions need a new leader at once. And producers batch per partition: at 8 KB/s each, a batch holds one record and there is nothing to compress.',
        'KRaft removed the old metadata bottleneck, so a cluster can hold far more partitions than it could with ZooKeeper. The costs on each broker stayed.',
      ],
      callout: { kind: 'warn', text: 'Look at the load meters: they have not moved. The bytes are the same. What grew is everything that is counted per partition.' },
      changes: ['~ Partitions: 30 → 6,000', '~ Replicas per broker: 15 → 3,000', '~ Traffic per broker unchanged: 8.3 MB/s'],
      metrics: { disk: 65, brokers: 6, load: { v: 33, tone: 'good' }, ram: 64, parts: { v: '6,000', tone: 'bad' } },
      scene: scene(
        {
          workload,
          math: math('6,000 partitions × 3 replicas', ['! 3,000 replicas per broker', '! 9,000+ files open or mapped', '! 1,000 leaders to re-elect', '! 8 KB/s each: 1-record batches', '# same 50 MB/s as before']),
          checkout,
          consumers,
          cluster: cluster({ sub: '18,000 replicas' }),
          ...zones(),
          ...six('8.3', 33, -1, { tags: [tag('3,000 replicas', 'red')] }),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
    {
      short: 'Tiered',
      chapter: 'solution',
      title: 'Tiered storage: old data leaves the brokers',
      body: [
        'Back to 30 partitions, and to the 65 TB. Six days out of seven are old segments that almost nobody reads. <span class="term">Tiered storage</span>, production-ready since Kafka 3.9, lets brokers copy closed segments to object storage and delete their local copies early.',
        'Set <code>remote.storage.enable=true</code> on the topic and <code>local.retention.ms</code> to one day. The brokers now keep 2.16 × 3 = 6.5 TB between them. With headroom that is 9.3 TB of disk instead of 65.',
        '<code>retention.ms</code> still says seven days. A consumer that asks for an old offset still gets it from the broker, only more slowly. A replacement broker copies 1.1 TB instead of 7.6: 3 hours, not 21.',
      ],
      callout: { kind: 'tip', text: 'Brokers need <code>remote.log.storage.system.enable=true</code> and a <code>RemoteStorageManager</code> plugin for your object store: Kafka ships the mechanism, not the driver. Compacted topics cannot be tiered.' },
      changes: ['~ Partitions: back to 30', '− Days 1 to 6 deleted from the brokers’ disks', '+ One copy of all seven days in object storage', '~ Broker disk: 65 → 9.3 TB, 1.5 TB per broker'],
      metrics: { disk: { v: 9.3, tone: 'good' }, brokers: 6, load: { v: 33, tone: 'good' }, ram: 64, parts: 30 },
      scene: scene(
        {
          workload,
          math: math('Tiered storage, topic orders', ['remote.storage.enable = true', 'local.retention.ms = 86400000', '# 1 day local, retention.ms 7 days', 'local   2.16 × 1 × 3 = 6.5 TB', '> disk    6.5 ÷ 0.7 = 9.3 TB']),
          checkout,
          cluster: cluster({ sub: '6 brokers' }),
          c1: copy(0, 'follower · 2.2 TB', { cells: { '0-5': 'gone' }, marks: [mark(0, '7 days ago', 'slate'), mark(6, 'local: 1 day', 'teal')] }),
          c2: copy(1, 'leader · 2.2 TB', { cells: { '0-5': 'gone' } }),
          c3: copy(2, 'follower · 2.2 TB', { cells: { '0-5': 'gone' } }),
          store: box(722, 340, 'Object store', { icon: 'cloud', tone: 'violet', tags: [tag('7 days · 15.1 TB', 'violet')] }),
        },
        {
          in: link('checkout', 'c2', { label: '50 MB/s' }),
          up: link('c2', 'c1', { fromCell: 6, toCell: 6, tone: 'teal' }),
          down: link('c2', 'c3', { fromCell: 6, toCell: 6, tone: 'teal' }),
          tier: link('c2', 'store', { tone: 'violet', label: 'upload' }),
        },
        [
          { path: ['in'], rate: 1.4 },
          { path: ['up'], kind: 'repl', rate: 1.4 },
          { path: ['down'], kind: 'repl', rate: 1.4 },
          { path: ['tier'], kind: 'batch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Start from the <b>workload</b>: peak and average write rate, retention, replication, and who reads.</li>
          <li><b>Disk</b> = average rate × retention × replicas, plus headroom. <b>Network</b> follows the peak, and every byte crosses it several times.</li>
          <li>Count <b>brokers</b> after the failure you plan to survive: one broker or a whole zone gone, the rest still under their limit.</li>
          <li><b>Memory</b> is page cache: enough to hold the window your consumers read from.</li>
          <li><b>Partitions</b> come from the slowest reader, with room to grow. They cannot be removed, and each one has a cost.</li>
          <li><b>Tiered storage</b> moves old segments to object storage, so retention no longer decides broker disk.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Monitoring</b>. The cluster is sized. Now learn to tell from the outside when it is in trouble.' },
      changes: ['~ Back to the six brokers, now with a 2 TB disk each (1.5 TB needed)'],
      metrics: { disk: 9.3, brokers: 6, load: { v: 33, tone: 'good' }, ram: 64, parts: 30 },
      scene: scene(
        {
          workload,
          math: math('The plan', ['brokers     6, in 3 zones', 'disk        2 TB each + object store', 'memory      64 GB each', 'partitions  30 for orders', '+ a zone can fail at peak: 50% load']),
          checkout,
          consumers,
          cluster: cluster({ sub: 'one replica per zone' }),
          ...zones(),
          ...six('8.3', 33),
        },
        { in: feed({ label: '50 MB/s' }), out: drain({ label: '150 MB/s' }) },
        traffic,
      ),
    },
  ],
};
