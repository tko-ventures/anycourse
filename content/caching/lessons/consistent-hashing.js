import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: the same shop as "Why Cache", but the cache is now a column of cache
// servers (Cache 0…3), each drawn as a row of the products it holds. The Database sits
// under the Product page; the top of the canvas shows the placement rule: a panel of
// hash values (mod N), or the hash ring unrolled into a row of 16 positions. The rule sits
// top-left so that a phone, which pans to the top-left of what changed, shows it.
const shoppers = (o = {}) => box(80, 275, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(240, 275, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const db = (o = {}) => box(240, 415, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });

// Illustrative hashes for the eight products. hash mod N picks a server; hash mod 16 is
// the key's position on the ring. (Real clients use 32-bit hashes.)
const HASH = { A: 63, B: 36, C: 58, D: 98, E: 70, F: 57, G: 88, H: 92 };
const RING = 16;

// One cache server: a row of the products it holds; `hot` marks keys that just arrived.
const Y = [170, 240, 310, 380];
const server = (i, keys, hot = '', o = {}) => {
  const cells = {};
  for (const k of hot) cells[keys.indexOf(k)] = 'hot';
  return log(560, Y[i], `Cache ${i}`, { slots: 8, to: keys.length, keys: keys.split(''), cells, offsets: false, tone: 'teal', ...o });
};
const down = (i) => server(i, '', '', { state: 'down', badge: { text: 'down', tone: 'red' } });

// The hash ring, unrolled: positions 0–15, each product at hash mod 16, and a mark in
// front of each server point. `points` maps a mark position to a server number.
const ring = (points, hot = '', { alternate = false, ...o } = {}) => {
  const keys = Array(RING).fill('');
  const cells = {};
  for (const [k, h] of Object.entries(HASH)) keys[h % RING] = k;
  keys.forEach((k, i) => { if (!k) cells[i] = 'gone'; else if (hot.includes(k)) cells[i] = 'hot'; });
  const marks = Object.entries(points).map(([at, s], i) => mark(Number(at), `C${s}`, 'teal', alternate && i % 2 ? 'bottom' : 'top'));
  return log(420, 70, 'ring', { slots: RING, to: RING, keys, cells, marks, tone: 'slate', sub: 'hash mod 16', labelAt: 'top', ...o });
};

const modTable = (extra = []) => panel(420, 70, 'Which server: hash(key) mod N', [
  'key    A  B  C  D  E  F  G  H',
  'hash  63 36 58 98 70 57 88 92',
  '+ mod 3  0  0  1  2  1  0  1  2',
  ...extra,
], { w: 290 });

const req = link('shoppers', 'app', { label: 'GET' });
const toC = (i, o = {}) => link('app', `c${i}`, o);
const toDb = (o = {}) => link('app', 'db', { label: 'on a miss', fromSide: 'b', toSide: 't', ...o });
const links = (live, all = live, dbo = {}) => {
  const l = { req, toDb: toDb(dbo) };
  for (const i of all) l[`toC${i}`] = toC(i, live.includes(i) ? {} : { style: 'off' });
  return l;
};

// Requests spread over the live servers: a hit comes back from the server; a miss
// comes back empty, reads the Database, then answers.
const traffic = (live, hit, rate = 3) => [{
  paths: [
    ...live.map((i) => ({ path: ['req', `toC${i}`], weight: hit / live.length })),
    ...live.map((i) => ({ path: ['req', `toC${i}`, `-toC${i}`, 'toDb'], weight: (1 - hit) / live.length })),
  ],
  pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate,
}];

const hotDb = () => db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] });

// Ring layouts. One point per server: C0 at 5, C1 at 10, C2 at 14, then C3 joins at 9.
const ring3 = { 5: 0, 10: 1, 14: 2 };
const ring4 = { 5: 0, 9: 3, 10: 1, 14: 2 };
const ring4less2 = { 5: 0, 9: 3, 10: 1 };
// Two points per server (virtual nodes).
const vnodes = { 3: 0, 5: 1, 7: 2, 9: 1, 10: 0, 11: 3, 13: 2, 16: 3 };
const vnodesLess2 = { 3: 0, 5: 1, 9: 1, 10: 0, 11: 3, 16: 3 };

const lostScene = scene(
  { shoppers: shoppers(), app: app(), db: db({ load: 0.45 }), c0: server(0, 'DF'), c1: server(1, 'BEG', 'E'), c2: down(2), c3: server(3, 'ACH', 'H'), ring: ring(vnodesLess2, 'EH', { alternate: true }) },
  links([0, 1, 3], [0, 1, 2, 3]),
  traffic([0, 1, 3], 0.71),
);

const { ring: _ring, ...lostNoRing } = lostScene.nodes;
const slots = panel(420, 70, 'Valkey & Redis Cluster: hash slots', [
  'HASH_SLOT = CRC16(key) mod 16384',
  'each primary owns a set of slots',
  'new node: move some slots to it',
  '+ Valkey 9: CLUSTER MIGRATESLOTS',
  '# wrong node → MOVED <slot> <ip>',
], { w: 300 });

export default {
  id: 'consistent-hashing',
  title: 'Consistent Hashing',
  summary: 'Spread a cache over many servers so that adding or losing one moves only a small share of the keys.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'servers', label: 'Cache servers' },
    { key: 'moved', label: 'Keys moved', unit: '%', better: 'lower' },
    { key: 'hit', label: 'Hit rate', unit: '%', better: 'higher' },
    { key: 'db', label: 'Database load', unit: 'q/s', better: 'lower' },
    { key: 'busiest', label: 'Busiest server', unit: 'of 8 keys', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
  ],
  goals: [
    { text: 'Why one cache server stops being enough', step: 2 },
    { text: 'How hash(key) mod N spreads keys, and why changing N moves most of them', step: 4 },
    { text: 'The hash ring: a new server takes only its own arc', step: 6 },
    { text: 'Virtual nodes: many points per server for an even load', step: 8 },
    { text: 'What memcached clients and Valkey or Redis Cluster actually do', step: 10 },
  ],
  quiz: [
    {
      q: 'The shop runs 10 cache servers placed with <code>hash(key) mod 10</code> and adds an eleventh. About how many cached keys now sit on the wrong server?',
      options: ['About 9%: only the new server’s share', 'About 90%: almost every key changes server', 'None: keys only move when they expire'],
      answer: 1,
      why: 'mod 11 gives a different answer from mod 10 for about 10 keys in 11 (the simulation measured 90.8%). A ring, or Redis Cluster’s fixed slots, limits the move to the new server’s share, about 1/11.',
    },
    {
      q: 'On a ring with one point per server, Cache 1 crashes. Where do its keys go?',
      options: ['All of them to the next server clockwise', 'Evenly over every server that is left', 'Nowhere: they are lost until Cache 1 returns'],
      answer: 0,
      why: 'Each key goes to the first server point after it. All of Cache 1’s keys sat on one arc, so they all fall to the one server after that arc. Virtual nodes are what spread them.',
    },
    {
      q: 'Why do virtual nodes even out the load between servers?',
      options: ['They space each server’s points exactly evenly', 'They move hot keys to the least busy server', 'Each share is the sum of many random arcs'],
      answer: 2,
      why: 'The points are still placed by a hash, so each arc is random. But a server with 160 small arcs gets their sum, and sums of many random pieces land close to the average.',
    },
    {
      q: 'A Redis Cluster of three primaries gets a fourth. Which keys move to it?',
      options: ['Every key whose CRC16 mod 4 is 3', 'The keys in the slots that are moved to it', 'The keys on the arc just before its ring point'],
      answer: 1,
      why: 'Keys map to 16384 fixed slots, and that never changes. Adding a node means moving some slots to it; only the keys in those slots change owner.',
    },
  ],
  checks: {
    // Each server row shows the keys it holds now, so rows grow, shrink and change keys on purpose.
    ignore: ['continuity@step 3', 'continuity@step 5', 'continuity@step 7', 'continuity@step 9', 'goal-step@goal 5'],
  },
  steps: [
    {
      short: 'One server',
      chapter: 'setup',
      title: 'One cache server holds the hot products',
      body: [
        'The shop from the first lesson takes 600 requests a second. The Product page looks each product up in one cache server, <b>Cache 0</b>, before it asks the Database. With 95% hits, the Database gets 30 reads a second.',
        'Cache 0 is one process with a fixed amount of memory. Here it holds products A to H; a real one holds many thousands.',
      ],
      metrics: { servers: 1, moved: null, hit: 95, db: 30, busiest: 8 },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.08 }), c0: server(0, 'ABCDEFGH') },
        links([0]),
        traffic([0], 0.95),
      ),
    },
    {
      short: 'Full',
      chapter: 'problem',
      title: 'The hot products outgrow one server',
      body: [
        'The catalogue grows, and more products are popular at the same time. Their copies no longer fit in Cache 0’s memory, so it evicts entries the shop still needs.',
        'In this example the hit rate slips to 80% and the Database load quadruples, to 120 reads a second. A bigger machine buys time, but memory per machine has a ceiling.',
      ],
      changes: ['~ Cache 0 memory full', '+ Entries evicted', '~ Hit rate 95 → 80%', '~ Database load 30 → 120 q/s'],
      metrics: { servers: 1, moved: null, hit: { v: 80, tone: 'warn' }, db: { v: 120, tone: 'warn' }, busiest: 8 },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.3 }), c0: server(0, 'ABCDEFGH', '', { cells: { 2: 'gone', 5: 'gone' }, badge: { text: 'memory full', tone: 'amber' } }) },
        links([0]),
        traffic([0], 0.8),
      ),
    },
    {
      short: 'mod N',
      chapter: 'solution',
      title: 'Spread the products over three servers',
      body: [
        'Add two servers and give each product to exactly one of them. Every app server must pick the same one without asking anybody, so the rule is arithmetic. A <span class="term">hash function</span> turns a key into a number that looks random but is always the same for the same key.',
        'Then <code>hash(key) mod 3</code> names the server. A hashes to 63, and 63 mod 3 = 0, so A lives on Cache 0. Each server holds about a third of the products, and they fit again.',
      ],
      callout: { kind: 'tip', text: 'The hashes here are illustrative two-digit numbers, to keep the arithmetic readable. Real clients use 32-bit hashes.' },
      changes: ['+ Cache 1 and Cache 2', '+ hash(key) mod 3', '~ Hit rate 80 → 95%', '~ Database load 120 → 30 q/s'],
      metrics: { servers: 3, moved: null, hit: 95, db: 30, busiest: 3 },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.08 }), c0: server(0, 'ABF'), c1: server(1, 'CEG'), c2: server(2, 'DH'), table: modTable() },
        links([0, 1, 2]),
        traffic([0, 1, 2], 0.95),
      ),
    },
    {
      short: 'Add one',
      chapter: 'problem',
      title: 'A fourth server moves almost every key',
      body: [
        'Traffic grows and Cache 3 joins. The rule becomes <code>hash(key) mod 4</code>, and the answer changes for most keys. 63 mod 4 = 3, so A now belongs on Cache 3, which has never seen it.',
        'Six of the eight products move, and each moved key misses the next time it is read. In a simulation with 100,000 keys, going from 3 to 4 servers moved 75.2% of them. In general, N to N+1 moves about N/(N+1). This flood of misses is a <span class="term">miss storm</span>.',
        'In this example the hit rate falls to about 24%, and the Database gets 456 reads a second, past the 400 it can serve.',
      ],
      callout: { kind: 'warn', text: 'Losing a server is just as bad: in the same simulation, going from 4 servers back to 3 also moved 75.2% of the keys.' },
      changes: ['+ Cache 3', '~ mod 3 → mod 4', '~ 6 of 8 keys moved', '~ Hit rate 95 → 24%', '~ Database load 30 → 456 q/s, overloaded'],
      metrics: { servers: 4, moved: { v: 75, tone: 'bad' }, hit: { v: 24, tone: 'bad' }, db: { v: 456, tone: 'bad' }, busiest: 3 },
      scene: scene(
        {
          shoppers: shoppers(), app: app(), db: hotDb(),
          c0: server(0, 'BGH', 'GH'), c1: server(1, 'F', 'F'), c2: server(2, 'CDE', 'CE'), c3: server(3, 'A', 'A'),
          table: modTable(['! mod 4  3  0  2  2  2  1  0  0']),
        },
        links([0, 1, 2, 3], [0, 1, 2, 3], { tone: 'red' }),
        traffic([0, 1, 2, 3], 0.24, 3.5),
      ),
    },
    {
      short: 'Ring',
      chapter: 'solution',
      title: 'Put keys and servers on a ring',
      body: [
        'Back to three servers, placed a new way. Lay every hash value around a circle, the <span class="term">hash ring</span>. Hash each server onto it too, at a point of its own. A key belongs to the first server point clockwise from it.',
        'Here, a ring of 16 positions is unrolled into a row: clockwise is left to right, and the end wraps to the start. B at 4 goes to C0; A at 15 is past the last point, so it wraps round to C0 too. This scheme is <span class="term">consistent hashing</span>.',
      ],
      changes: ['− Cache 3', '− Which server: hash(key) mod N', '+ Hash ring, 16 positions', '~ Keys moved, hit rate and Database load back to normal'],
      metrics: { servers: 3, moved: null, hit: 95, db: 30, busiest: 3 },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.08 }), c0: server(0, 'ABD'), c1: server(1, 'EFG'), c2: server(2, 'CH'), ring: ring(ring3) },
        links([0, 1, 2]),
        traffic([0, 1, 2], 0.95),
      ),
    },
    {
      short: 'Add on ring',
      chapter: 'technique',
      title: 'A new server takes keys from one neighbour',
      body: [
        'Cache 3 joins and hashes to the point in front of position 9. Only the keys between the point before it (C0, at 5) and C3 change owner: E and G move from Cache 1 to Cache 3. Every other key stays put.',
        'Two of eight keys moved. Over 200 random layouts in the simulation, adding a fourth server moved 23.9% of the keys on average, close to the ideal 1/(N+1) = 25%. In this example the hit rate dips to about 71% while those keys refill.',
      ],
      changes: ['+ Cache 3, at 9 on the ring', '~ E, G: Cache 1 → Cache 3', '~ 2 of 8 keys moved', '~ Hit rate 95 → 71%', '~ Database load 30 → 174 q/s'],
      metrics: { servers: 4, moved: { v: 25, tone: 'good' }, hit: 71, db: 174, busiest: 3 },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.45 }), c0: server(0, 'ABD'), c1: server(1, 'F'), c2: server(2, 'CH'), c3: server(3, 'EG', 'EG'), ring: ring(ring4, 'EG') },
        links([0, 1, 2, 3]),
        traffic([0, 1, 2, 3], 0.71),
      ),
    },
    {
      short: 'Lose one',
      chapter: 'tradeoff',
      title: 'A lost server’s keys all land on one neighbour',
      body: [
        'Cache 2 crashes. Its keys, C and H, go to the next point clockwise: past 15 the ring wraps, so both land on Cache 0. Nothing else moves.',
        'That is the good news. The bad news: Cache 0 now holds five of the eight keys and all their traffic, while Cache 1 holds one. With one point per server, the length of each arc is luck.',
      ],
      callout: { kind: 'insight', text: 'In the simulation, with one point for each of 4 servers, the busiest held 52.8% of the keys on average. A fair share is 25%; the least busy held 6.2%.' },
      changes: ['− Cache 2 down', '~ C, H: Cache 2 → Cache 0', '~ Busiest server 3 → 5 keys'],
      metrics: { servers: 3, moved: 25, hit: 71, db: 174, busiest: { v: 5, tone: 'bad' } },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.45 }), c0: server(0, 'ABCDH', 'CH', { badge: { text: '5 of 8', tone: 'amber' } }), c1: server(1, 'F'), c2: down(2), c3: server(3, 'EG'), ring: ring(ring4less2, 'CH') },
        links([0, 1, 3], [0, 1, 2, 3]),
        traffic([0, 1, 3], 0.71),
      ),
    },
    {
      short: 'Vnodes',
      chapter: 'solution',
      title: 'Give every server many points',
      body: [
        'Hash each server onto the ring many times, under names like <code>cache-0#1</code>, <code>cache-0#2</code>. Each point is a <span class="term">virtual node</span>. Arcs are still random, but a server’s share is now the sum of many arcs, and that comes out close to even.',
        'Here each of four servers has two points, and each holds two keys. Real clients use a hundred or more. Busiest of 4 servers, from the simulation:',
        '<table><tr><th>points per server</th><th>busiest</th><th>least busy</th></tr><tr><td>1</td><td>52.8%</td><td>6.2%</td></tr><tr><td>10</td><td>33.5%</td><td>17.5%</td></tr><tr><td>160</td><td>27.1%</td><td>22.9%</td></tr></table>',
      ],
      changes: ['+ Cache 2 back', '+ Two points per server', '~ Busiest server 5 → 2 keys', '~ Hit rate 71 → 95%', '~ Database load 174 → 30 q/s'],
      metrics: { servers: 4, moved: null, hit: 95, db: 30, busiest: { v: 2, tone: 'good' } },
      scene: scene(
        { shoppers: shoppers(), app: app(), db: db({ load: 0.08 }), c0: server(0, 'DF'), c1: server(1, 'BG'), c2: server(2, 'EH'), c3: server(3, 'AC'), ring: ring(vnodes, '', { alternate: true }) },
        links([0, 1, 2, 3]),
        traffic([0, 1, 2, 3], 0.95),
      ),
    },
    {
      short: 'Spread',
      chapter: 'technique',
      title: 'A lost server’s keys spread over the rest',
      body: [
        'Cache 2 crashes again. Both its points go, and each of its keys moves to whatever point comes next: E to Cache 1, H to Cache 3. The load of the lost server is shared instead of dumped on one neighbour.',
        'In the simulation with 160 points per server, the survivor that took the most got 39.5% of the lost server’s keys on average. An even split is a third. With one point per server, one survivor got all of them.',
      ],
      changes: ['− Cache 2 down', '~ E → Cache 1, H → Cache 3', '~ 2 of 8 keys moved', '~ Hit rate 95 → 71%', '~ Database load 30 → 174 q/s', '~ Busiest server 2 → 3 keys'],
      metrics: { servers: 3, moved: 25, hit: 71, db: 174, busiest: 3 },
      scene: lostScene,
    },
    {
      short: 'In practice',
      chapter: 'insight',
      title: 'Who does the hashing in real systems',
      body: [
        'memcached servers do not know about each other: the client library picks the server. <span class="term">Ketama</span>, published by Last.fm in 2007, is this ring with many points per server. The libmemcached client has a ketama mode with 100 or 160 points per server, depending on its settings.',
        'Valkey Cluster and Redis Cluster map keys with <code>CRC16(key) mod 16384</code> to 16384 fixed <span class="term">hash slots</span>, owned across primaries. Adding a node moves slots to it; asking the wrong node returns a <code>MOVED</code> reply naming the right one.',
        'Valkey 9.0+ adds atomic slot migration (<code>CLUSTER MIGRATESLOTS</code>). It streams whole slots cleanly instead of migrating key-by-key and stalling on large or hot keys.',
      ],
      callout: { kind: 'insight', text: 'Both avoid mod N over servers. Valkey and Redis Cluster keep a fixed slot count, so only the slots that are moved change owner.' },
      changes: ['− Hash ring', '+ Valkey & Redis Cluster hash slots'],
      metrics: { servers: 3, moved: 25, hit: 71, db: 174, busiest: 3 },
      scene: scene({ ...lostNoRing, slots }, lostScene.links, lostScene.flows),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Spreading a cache without a miss storm',
      body: [
        '<ul class="takeaways"><li>One cache server has a memory ceiling; past it, the hit rate and the database pay.</li><li><code>hash(key) mod N</code> spreads keys evenly, but changing N moves about N/(N+1) of them: a miss storm.</li><li>On a hash ring, a key goes to the next server point clockwise, so a new server takes only its own arc.</li><li>A lost server’s keys go to the next point; with one point per server, that is all on one neighbour.</li><li>Virtual nodes, many points per server, even out the shares and spread a lost server’s keys.</li><li>memcached clients use ketama rings; Valkey and Redis Cluster use 16384 fixed hash slots instead.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Stampedes &amp; Hot Keys</b>. What happens when many requests miss the same key at once, and when one key is too hot for any one server.' },
      metrics: { servers: 3, moved: 25, hit: 71, db: 174, busiest: 3 },
      scene: scene({ ...lostNoRing, slots }, lostScene.links, lostScene.flows),
    },
  ],
};
