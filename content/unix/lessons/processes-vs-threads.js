import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: Dispatcher on the left, four workers in the middle,
// published output or shared state on the right, and an explanation panel bottom-right.
const dispatch = (o = {}) => box(88, 245, 'Dispatcher', { icon: 'split', tone: 'blue', sub: 'front router', ...o });
const workerPos = [80, 193, 306, 419];
const workerNames = ['worker-1', 'worker-2', 'worker-3', 'worker-4'];

const workerBox = (i, o = {}) => box(295, workerPos[i], workerNames[i], { icon: 'filter', tone: 'green', ...o });
const procZone = (i, o = {}) => zone(295, workerPos[i] - 2, 192, 108, `proc ${i + 1}`, { tone: 'green', sub: 'own memory', ...o });
const mtZone = (o = {}) => zone(492, 247, 576, 474, 'press-mt (1 process)', { tone: 'amber', sub: 'shared memory', ...o });

const outBox = (o = {}) => box(690, 140, 'Published', { icon: 'file', tone: 'blue', sub: 'HTML output', ...o });
const heapBox = (o = {}) => box(695, 140, 'Shared heap', { icon: 'table', tone: 'violet', sub: 'job table', ...o });
const mutexBox = (o = {}) => box(455, 140, 'Mutex lock', { icon: 'lock', tone: 'amber', sub: '1 thread', ...o });

const partitionedScene = ({ crashed = false } = {}) => scene(
  {
    dispatch: dispatch(),
    p1: procZone(0),
    p2: procZone(1),
    p3: procZone(2, crashed ? { tone: 'amber', sub: 'restarting' } : {}),
    p4: procZone(3),
    w1: workerBox(0, { sub: 'pipe FD 0/1' }),
    w2: workerBox(1, { sub: 'pipe FD 0/1' }),
    w3: workerBox(2, crashed ? { tone: 'amber', sub: 'respawned' } : { sub: 'pipe FD 0/1' }),
    w4: workerBox(3, { sub: 'pipe FD 0/1' }),
    out: outBox(),
    board: panel(615, 390, crashed ? 'Partitioned crash recovery' : 'Separate process boundaries', crashed
      ? [
          '! worker-3 hit bad input and died',
          '+ OS killed only proc 3 (1 worker)',
          '+ proc 1, 2, 4 kept serving traffic',
          '+ supervisor respawned proc 3',
        ]
      : [
          '+ 4 separate OS processes',
          '+ kernel guards each memory map',
          '+ zero locks, zero shared globals',
          '# messages flow over pipes/sockets',
        ]),
  },
  {
    d1: link('dispatch', 'w1', { fromSide: 'r', toSide: 'l' }),
    d2: link('dispatch', 'w2', { fromSide: 'r', toSide: 'l' }),
    d3: link('dispatch', 'w3', { fromSide: 'r', toSide: 'l' }),
    d4: link('dispatch', 'w4', { fromSide: 'r', toSide: 'l' }),
    o1: link('w1', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -12 }),
    o2: link('w2', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -4 }),
    o3: link('w3', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 4, ...(crashed ? { style: 'dashed', tone: 'amber', label: 'respawn', labelAt: 0.72 } : {}) }),
    o4: link('w4', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 12 }),
  },
  crashed
    ? [
        { path: ['d1', 'o1'], kind: 'line', rate: 1 },
        { path: ['d2', 'o2'], kind: 'line', rate: 1 },
        { path: ['d4', 'o4'], kind: 'line', rate: 1 },
        { path: ['o3'], kind: 'diag', rate: 0.4 },
      ]
    : [
        { paths: [['d1', 'o1'], ['d2', 'o2'], ['d3', 'o3'], ['d4', 'o4']], kind: 'line', rate: 2 },
      ],
);

export default {
  id: 'processes-vs-threads',
  title: 'Processes vs Threads: Complexity Control First',
  summary: 'Why isolated processes beat shared-memory threads for complexity control, and when modern concurrency fits.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'races', label: 'Data races', better: 'lower' },
    { key: 'lockPct', label: 'Lock wait', unit: '%', better: 'lower' },
    { key: 'blast', label: 'Crash blast', better: 'lower' },
    { key: 'rps', label: 'Throughput', unit: 'req/s', better: 'higher' },
  ],
  legend: ['line', 'cmd', 'diag', 'sig', 'fail'],
  goals: [
    { text: 'Why merging workers into one address space trades safety for raw speed', step: 2 },
    { text: 'How unsynchronized writes cause a data race and corrupt state', step: 3 },
    { text: 'Why adding mutexes creates lock contention and drops throughput', step: 4 },
    { text: 'How process partitioning isolates crashes into single worker restarts', step: 6 },
    { text: 'How Go channels and Rust ownership help tame thread races', step: 8 },
  ],
  quiz: [
    {
      q: 'Pressroom merges four worker processes into one multithreaded process. When worker-3 hits an invalid pointer and crashes, what happens to the other three workers?',
      options: [
        'The kernel kills the whole process, terminating all four workers together',
        'Only worker-3 stops while worker-1, worker-2, and worker-4 keep running',
        'The mutex automatically rolls back worker-3 without stopping other threads',
      ],
      answer: 0,
      why: 'Threads inside one OS process share one address space. A fatal fault in one thread kills the entire process, taking all four workers down together.',
    },
    {
      q: 'Why did wrapping Pressroom’s shared job table in a mutex drop throughput from 920 req/s to 420 req/s?',
      options: [
        'A mutex forces the kernel to flush every memory page to disk on each read',
        'Threads must spawn a fresh child process each time they acquire a lock',
        'Mutexes serialize access across threads, forcing workers to wait in a queue',
      ],
      answer: 2,
      why: 'A mutex guarantees mutual exclusion by blocking contending threads. When every request touches the same locked structure, parallel workers spend nearly half their time waiting.',
    },
    {
      q: 'According to TAOUP, why should system designers reach for process partitioning before multithreading?',
      options: [
        'Processes run faster than threads on multi-core Unix kernels',
        'Process boundaries contain memory bugs and keep interfaces narrow',
        'Threads add extra kernel copy overhead on every shared-heap read',
      ],
      answer: 1,
      why: 'Unix separates complexity control from performance tuning. Process boundaries give hardware memory protection and narrow IPC seams, avoiding races and whole-process crashes.',
    },
    {
      q: 'Pressroom needs to hold 10,000 idle client uploads open while running CPU rendering on four cores. Which hybrid design avoids both lock contention and 10,000 processes?',
      options: [
        'Give each client upload its own OS thread and one global mutex',
        'Replace all IPC pipes with unsynchronized shared memory across clients',
        'Use an epoll(2) event loop for I/O and dispatch jobs to partitioned workers',
      ],
      answer: 2,
      why: 'A non-blocking <code>epoll(2)</code> event loop multiplexes thousands of slow connections in one thread without locks, while isolated worker processes handle CPU work safely.',
    },
    {
      q: 'A team rewrites its multithreaded worker pool in Rust, eliminating data races in safe code at compile time. What risk from sharing one process still remains?',
      options: [
        'Rust channels automatically deadlock on every read without kernel locks',
        'An abort, OOM, or memory bug in unsafe code still brings down the whole process',
        'Compile-time ownership forces every worker thread onto a single CPU core',
      ],
      answer: 1,
      why: 'Safe Rust’s ownership model stops data races before runtime, but tasks in one process still share one crash and memory-limit blast radius.',
    },
  ],
  steps: [
    {
      short: '4 processes',
      chapter: 'setup',
      title: 'Four worker processes over pipes',
      body: [
        'Pressroom’s dispatcher fans article jobs across four independent OS worker processes. Each worker reads requests and writes output over pipes or sockets.',
        'In this illustrative workload, the pool serves 800 req/s with 0 races and 0% lock wait. Because each worker lives in its own process, any crash blasts just 1 worker.',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 7 (pp. 189–190): Unix separates <b>complexity control</b> from <b>performance tuning</b>. Start with clean process boundaries.' },
      metrics: { races: 0, lockPct: 0, blast: 1, rps: 800 },
      scene: partitionedScene(),
    },
    {
      short: 'Shared heap',
      chapter: 'problem',
      title: 'Premature tuning merges workers into threads',
      body: [
        'Hoping to skip pipe copies, an engineer merges the four workers into threads inside one <code>press-mt</code> binary. Throughput ticks up from 800 to 920 req/s.',
        'All four threads now share one <span class="term">address space</span>: a single virtual memory map where any thread can read or overwrite any pointer.',
        'Sharing one process also raises the crash blast radius from 1 worker to 4.',
      ],
      callout: { kind: 'warn', text: 'Optimizing away IPC copies before profiling trades hardware memory isolation for a modest speed bump.' },
      changes: ['− proc 1, proc 2, proc 3, proc 4, Published', '+ press-mt (1 process), Shared heap', '~ Crash blast 1 → 4 workers', '~ Throughput 800 → 920 req/s'],
      metrics: { races: 0, lockPct: 0, blast: { v: 4, tone: 'warn' }, rps: 920 },
      scene: scene(
        {
          dispatch: dispatch(),
          mt: mtZone(),
          w1: workerBox(0, { tone: 'teal', sub: 'thread 1' }),
          w2: workerBox(1, { tone: 'teal', sub: 'thread 2' }),
          w3: workerBox(2, { tone: 'teal', sub: 'thread 3' }),
          w4: workerBox(3, { tone: 'teal', sub: 'thread 4' }),
          heap: heapBox(),
          board: panel(615, 390, 'One shared memory map', [
            '+ skips pipe read/write copies',
            '! all 4 threads share globals',
            '! any pointer reaches all state',
            '! 1 process = 4-worker blast radius',
          ]),
        },
        {
          d1: link('dispatch', 'w1', { fromSide: 'r', toSide: 'l' }),
          d2: link('dispatch', 'w2', { fromSide: 'r', toSide: 'l' }),
          d3: link('dispatch', 'w3', { fromSide: 'r', toSide: 'l' }),
          d4: link('dispatch', 'w4', { fromSide: 'r', toSide: 'l' }),
          h1: link('w1', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -12 }),
          h2: link('w2', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -4 }),
          h3: link('w3', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 4 }),
          h4: link('w4', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 12 }),
        },
        [{ paths: [['d1', 'h1'], ['d2', 'h2'], ['d3', 'h3'], ['d4', 'h4']], kind: 'cmd', rate: 2.2 }],
      ),
    },
    {
      short: 'Data race',
      chapter: 'problem',
      title: 'Unsynchronized writes create a data race',
      body: [
        'Under peak load, thread 1 and thread 2 update the same job slot in the shared heap at once. Three data races corrupt active records and drop throughput to 650 req/s.',
        'A <span class="term">data race</span> occurs when two threads access the same memory location concurrently, at least one writes, and no synchronization orders them.',
      ],
      callout: { kind: 'warn', text: 'Data races create Heisenbugs: adding print statements or attaching a debugger shifts timing and hides the failure.' },
      changes: ['~ worker-1 and worker-2 race on Shared heap', '~ Data races 0 → 3', '~ Throughput 920 → 650 req/s'],
      metrics: { races: { v: 3, tone: 'bad' }, lockPct: 0, blast: { v: 4, tone: 'bad' }, rps: { v: 650, tone: 'warn' } },
      scene: scene(
        {
          dispatch: dispatch(),
          mt: mtZone({ tone: 'red' }),
          w1: workerBox(0, { tone: 'red', state: 'hot', sub: 'writing slot[7]' }),
          w2: workerBox(1, { tone: 'red', state: 'hot', sub: 'writing slot[7]' }),
          w3: workerBox(2, { tone: 'teal', sub: 'thread 3' }),
          w4: workerBox(3, { tone: 'teal', sub: 'thread 4' }),
          heap: heapBox({ tone: 'red', state: 'hot', tags: [tag('torn state', 'red')] }),
          board: panel(615, 390, 'Corrupted shared struct', [
            '! thread 1 writes slot[7].len',
            '! thread 2 overwrites slot[7].ptr',
            '! reader sees mismatched header',
            '# bug vanishes under debugger',
          ]),
        },
        {
          d1: link('dispatch', 'w1', { fromSide: 'r', toSide: 'l' }),
          d2: link('dispatch', 'w2', { fromSide: 'r', toSide: 'l' }),
          d3: link('dispatch', 'w3', { fromSide: 'r', toSide: 'l' }),
          d4: link('dispatch', 'w4', { fromSide: 'r', toSide: 'l' }),
          h1: link('w1', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -12, style: 'fail', label: 'race', labelAt: 0.3 }),
          h2: link('w2', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -4, style: 'fail', label: 'race', labelAt: 0.3 }),
          h3: link('w3', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 4 }),
          h4: link('w4', 'heap', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 12 }),
        },
        [
          { path: ['d1', 'h1'], kind: 'fail', rate: 1.5 },
          { path: ['d2', 'h2'], kind: 'fail', rate: 1.5 },
          { paths: [['d3', 'h3'], ['d4', 'h4']], kind: 'cmd', rate: 1 },
        ],
      ),
    },
    {
      short: 'Mutex wait',
      chapter: 'tradeoff',
      title: 'Adding mutexes creates lock contention',
      body: [
        'To stop the races, the engineer puts the shared heap behind a lock. A <span class="term">mutex</span> (mutual-exclusion lock) allows only one thread inside a critical section at a time.',
        'Races fall to 0, but threads now stall 48% of the time waiting for their turn. Throughput sinks to 420 req/s, slower than the original pipes.',
      ],
      callout: { kind: 'warn', text: 'Locks trade correctness bugs for queueing delays and deadlock hazards if two threads acquire locks in opposite order.' },
      changes: ['+ Mutex lock guarding Shared heap', '~ Data races 3 → 0', '~ Lock wait 0 → 48%', '~ Throughput 650 → 420 req/s'],
      metrics: { races: 0, lockPct: { v: 48, tone: 'bad' }, blast: { v: 4, tone: 'bad' }, rps: { v: 420, tone: 'bad' } },
      scene: scene(
        {
          dispatch: dispatch(),
          mt: mtZone(),
          w1: workerBox(0, { tone: 'teal', sub: 'holds lock' }),
          w2: workerBox(1, { tone: 'amber', sub: 'blocked on lock' }),
          w3: workerBox(2, { tone: 'amber', sub: 'blocked on lock' }),
          w4: workerBox(3, { tone: 'amber', sub: 'blocked on lock' }),
          mutex: mutexBox({ tags: [tag('48% wait', 'amber')] }),
          heap: heapBox(),
          board: panel(615, 390, 'Lock convoy bottleneck', [
            '+ 0 data races under single lock',
            '! threads queue single-file',
            '! threads blocked 48% of wall time',
            '! 420 req/s < 800 req/s pipes',
          ]),
        },
        {
          d1: link('dispatch', 'w1', { fromSide: 'r', toSide: 'l' }),
          d2: link('dispatch', 'w2', { fromSide: 'r', toSide: 'l' }),
          d3: link('dispatch', 'w3', { fromSide: 'r', toSide: 'l' }),
          d4: link('dispatch', 'w4', { fromSide: 'r', toSide: 'l' }),
          m1: link('w1', 'mutex', { fromSide: 'r', toSide: 'l', toShift: -12 }),
          m2: link('w2', 'mutex', { fromSide: 'r', toSide: 'l', toShift: -4, style: 'dashed', tone: 'amber' }),
          m3: link('w3', 'mutex', { fromSide: 'r', toSide: 'l', mid: 0.45, toShift: 4, style: 'dashed', tone: 'amber' }),
          m4: link('w4', 'mutex', { fromSide: 'r', toSide: 'l', mid: 0.35, toShift: 12, style: 'dashed', tone: 'amber' }),
          mh: link('mutex', 'heap', { label: 'serial' }),
        },
        [
          { path: ['d1', 'm1', 'mh'], kind: 'cmd', rate: 1.1 },
          { paths: [['m2'], ['m3'], ['m4']], kind: 'diag', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Crash blast',
      chapter: 'problem',
      title: 'One thread’s bug kills every worker',
      body: [
        'Worse still, malformed markdown triggers an out-of-bounds write inside thread 3. Because all four workers share one process, the kernel kills <code>press-mt</code> outright.',
        'Every in-flight job on threads 1, 2, and 4 vanishes with it. Throughput drops to 0 req/s until the whole service restarts.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 7 (pp. 211–212) warns that threads discard hardware memory protection between subsystems.' },
      changes: ['~ press-mt crashed by bad pointer in worker-3', '~ Lock wait 48 → 0%', '~ Throughput 420 → 0 req/s'],
      metrics: { races: 0, lockPct: 0, blast: { v: 4, tone: 'bad' }, rps: { v: 0, tone: 'bad' } },
      scene: scene(
        {
          dispatch: dispatch(),
          mt: mtZone({ tone: 'red', state: 'down', sub: 'process killed' }),
          w1: workerBox(0, { tone: 'red', state: 'down', sub: 'killed' }),
          w2: workerBox(1, { tone: 'red', state: 'down', sub: 'killed' }),
          w3: workerBox(2, { tone: 'red', state: 'down', sub: 'bad pointer!', tags: [tag('fault origin', 'red')] }),
          w4: workerBox(3, { tone: 'red', state: 'down', sub: 'killed' }),
          mutex: mutexBox({ tone: 'red', state: 'down' }),
          heap: heapBox({ tone: 'red', state: 'down' }),
          board: panel(615, 390, 'Global blast radius', [
            '! bad pointer in thread 3',
            '! OS terminates entire process',
            '! threads 1, 2, 4 die mid-request',
            '# 0 req/s until full restart',
          ]),
        },
        {
          d1: link('dispatch', 'w1', { fromSide: 'r', toSide: 'l', style: 'fail' }),
          d2: link('dispatch', 'w2', { fromSide: 'r', toSide: 'l', style: 'fail' }),
          d3: link('dispatch', 'w3', { fromSide: 'r', toSide: 'l', style: 'fail' }),
          d4: link('dispatch', 'w4', { fromSide: 'r', toSide: 'l', style: 'fail' }),
          m3: link('w3', 'mutex', { fromSide: 'r', toSide: 'l', mid: 0.45, style: 'off' }),
          mh: link('mutex', 'heap', { style: 'off' }),
        },
        [{ paths: [['d1'], ['d2'], ['d3'], ['d4']], kind: 'sig', rate: 1.5 }],
      ),
    },
    {
      short: 'Partition',
      chapter: 'solution',
      title: 'Return to process partitioning',
      body: [
        'Following TAOUP Ch. 7 (pp. 213–214), the team restores <span class="term">process partitioning</span>: splitting the system into separate OS processes that communicate only over narrow channels like pipes or <code>socket(2)</code>.',
        'When the same bad input kills worker 3, the OS reaps only <code>proc 3</code>. Workers 1, 2, and 4 keep serving at 800 req/s while the supervisor respawns worker 3.',
      ],
      callout: { kind: 'insight', text: 'Separate processes turn fatal memory corruption from a site outage into an isolated single-worker restart.' },
      changes: ['− press-mt (1 process), Mutex lock, Shared heap', '+ proc 1, proc 2, proc 3, proc 4, Published', '~ Crash blast 4 → 1', '~ Throughput 0 → 800 req/s'],
      metrics: { races: 0, lockPct: 0, blast: 1, rps: { v: 800, tone: 'good' } },
      scene: partitionedScene({ crashed: true }),
    },
    {
      short: 'Event loop',
      chapter: 'technique',
      title: 'Non-blocking I/O without shared locks',
      body: [
        'What if Pressroom must hold 10,000 slow client connections open? Spawning 10,000 OS processes wastes RAM. Meanwhile, 10,000 threads each cost a stack and scheduler overhead, and any shared state needs locks.',
        'A single-threaded event loop built on <code>epoll(2)</code> (or <code>poll(2)</code>) tracks thousands of ready file descriptors with 0% lock wait. Because workers no longer block on slow clients, the four-process CPU pool jumps to 2,400 req/s.',
      ],
      callout: { kind: 'tip', text: 'Combine an <code>epoll(2)</code> I/O loop for high connection counts with partitioned worker processes for crash-isolated CPU tasks.' },
      changes: ['− Dispatcher, Partitioned crash recovery', '+ Clients, Event loop, Event loop + worker pool', '~ worker-3 respawned → CPU render', '~ Throughput 800 → 2400 req/s'],
      metrics: { races: 0, lockPct: 0, blast: 1, rps: { v: 2400, tone: 'good' } },
      scene: scene(
        {
          clients: box(88, 115, 'Clients', { icon: 'users', tone: 'slate', sub: '10k uploads' }),
          ev: box(88, 285, 'Event loop', { icon: 'split', tone: 'blue', sub: 'epoll(2) · 1 thread', tags: [tag('non-blocking', 'green')] }),
          p1: procZone(0),
          p2: procZone(1),
          p3: procZone(2),
          p4: procZone(3),
          w1: workerBox(0, { sub: 'CPU render' }),
          w2: workerBox(1, { sub: 'CPU render' }),
          w3: workerBox(2, { sub: 'CPU render' }),
          w4: workerBox(3, { sub: 'CPU render' }),
          out: outBox(),
          board: panel(615, 390, 'Event loop + worker pool', [
            '+ 1 loop handles 10k idle sockets',
            '+ zero shared-memory mutexes',
            '+ epoll(2) wakes only ready FDs',
            '+ worker crashes stay 1-proc local',
          ]),
        },
        {
          c2e: link('clients', 'ev', { label: '10k FDs', fromSide: 'b', toSide: 't' }),
          e2w1: link('ev', 'w1', { fromSide: 'r', toSide: 'l' }),
          e2w2: link('ev', 'w2', { label: 'socket', fromSide: 'r', toSide: 'l', labelAt: 0.25 }),
          e2w3: link('ev', 'w3', { fromSide: 'r', toSide: 'l' }),
          e2w4: link('ev', 'w4', { fromSide: 'r', toSide: 'l' }),
          w1o: link('w1', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -12 }),
          w2o: link('w2', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: -4 }),
          w3o: link('w3', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 4 }),
          w4o: link('w4', 'out', { fromSide: 'r', toSide: 'l', mid: 0.25, toShift: 12 }),
        },
        [
          { paths: [['c2e', 'e2w1', 'w1o'], ['c2e', 'e2w2', 'w2o'], ['c2e', 'e2w3', 'w3o'], ['c2e', 'e2w4', 'w4o']], kind: 'line', rate: 2.8 },
        ],
      ),
    },
    {
      short: '2026 bridge',
      chapter: 'technique',
      title: 'Modern channels and compile-time ownership',
      body: [
        'Modern toolchains answer TAOUP’s thread warnings in two ways. Go channels encourage handing values between goroutines instead of sharing globals, with tiny 2% channel overhead (illustrative).',
        'Yet Go’s compiler does not forbid sharing pointers or captures, so Go relies on its runtime race detector (<code>-race</code>). Safe Rust’s ownership and <code>Send</code>/<code>Sync</code> traits reject data races at compile time.',
        'Still, tasks inside one binary share a crash blast radius of 4 unless separated at OS boundaries.',
      ],
      callout: { kind: 'insight', text: 'Go’s motto echoes Unix: “Do not communicate by sharing memory; instead, share memory by communicating.”' },
      changes: ['− Clients, Event loop, proc 1, proc 2, proc 3, proc 4, worker-1, worker-2, worker-3, worker-4, Published, Event loop + worker pool', '+ CSP channels zone, Rust ownership zone, Task 1, channel, Task 2, Compiler borrow check', '~ Data races 0 → Fewer', '~ Lock wait 0 → 2%', '~ Crash blast 1 → 4 workers', '~ Throughput 2400 → 2600 req/s'],
      metrics: { races: { v: 'Fewer', tone: 'warn' }, lockPct: 2, blast: { v: 4, tone: 'warn' }, rps: { v: 2600, tone: 'good' } },
      scene: scene(
        {
          cspZone: zone(400, 122, 730, 188, 'CSP channels (Go): share by communicating', { tone: 'teal', sub: '1 process · check with -race' }),
          t1: box(145, 130, 'Task 1', { icon: 'filter', tone: 'green', sub: 'sends value' }),
          ch: log(400, 130, 'channel', { slots: 5, to: 2, offsets: false, labelAt: 'top', tone: 'teal', sub: 'queued messages' }),
          t2: box(655, 130, 'Task 2', { icon: 'filter', tone: 'green', sub: 'receives value' }),
          rustZone: zone(400, 355, 730, 210, 'Compile-time ownership (Rust): Send / Sync', { tone: 'violet', sub: '1 process · 0 safe races' }),
          r1: box(130, 365, 'Task 1', { icon: 'filter', tone: 'teal', sub: 'moves owner' }),
          r2: box(345, 365, 'Task 2', { icon: 'filter', tone: 'teal', sub: 'exclusive access' }),
          rc: panel(605, 365, 'Compiler borrow check', [
            '+ 1 mutable owner OR N readers',
            '+ safe races rejected at compile',
            '! abort, OOM or unsafe crash all',
            '# 1 process = 4-worker blast radius',
          ]),
        },
        {
          t2c: link('t1', 'ch', { label: 'send', fromSide: 'r', toSide: 'l' }),
          c2t: link('ch', 't2', { label: 'recv', fromSide: 'r', toSide: 'l' }),
          rMove: link('r1', 'r2', { label: 'move', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['t2c'], kind: 'cmd', rate: 1.4 },
          { path: ['c2t'], kind: 'cmd', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Read-only',
      chapter: 'tradeoff',
      title: 'When shared memory earns its keep',
      body: [
        'TAOUP Ch. 7 (pp. 213–214) calls threads a last-resort performance hack, tried only after shared memory, <code>SIGIO</code>, or <code>poll(2)</code>/<code>select(2)</code>. When you do use threads, sharing only read-only data keeps the locking cost near zero.',
        'Here Pressroom isolates <code>parse</code> and <code>lint</code> as separate processes. One isolated <code>press-render</code> process runs two threads sharing an immutable font atlas at 3,200 req/s with 0% lock wait.',
      ],
      callout: { kind: 'tip', text: 'Share read-only snapshots or lock-free immutable indices inside an isolated worker process rather than mutable global state.' },
      changes: ['− CSP channels zone, Rust ownership zone, Task 1, channel, Task 2, Compiler borrow check', '+ proc 1, proc 2, press-parse, press-lint, press-render zone, render-1, render-2, Font atlas, Profiled hot path', '~ Data races Fewer → 0', '~ Lock wait 2 → 0%', '~ Crash blast 4 → 2 workers', '~ Throughput 2600 → 3200 req/s'],
      metrics: { races: 0, lockPct: 0, blast: 2, rps: { v: 3200, tone: 'good' } },
      scene: scene(
        {
          p1: procZone(0, { x: 145, y: 105, w: 195, h: 105, sub: 'isolated parse' }),
          p2: procZone(1, { x: 145, y: 245, w: 195, h: 105, sub: 'isolated lint' }),
          w1: box(145, 114, 'press-parse', { icon: 'filter', tone: 'green', sub: 'own memory' }),
          w2: box(145, 254, 'press-lint', { icon: 'filter', tone: 'green', sub: 'own memory' }),
          rz: zone(535, 175, 420, 245, 'press-render (isolated proc · 2 threads)', { tone: 'teal', sub: 'blast: 2 threads' }),
          t1: box(420, 125, 'render-1', { icon: 'gear', tone: 'teal', sub: 'read-only access' }),
          t2: box(420, 235, 'render-2', { icon: 'gear', tone: 'teal', sub: 'read-only access' }),
          atlas: box(655, 180, 'Font atlas', { icon: 'table', tone: 'violet', sub: 'immutable mmap', tags: [tag('read-only', 'green')] }),
          board: panel(400, 415, 'Profiled hot path', [
            '+ parse & lint stay 1-proc isolated',
            '+ immutable atlas: 0% lock wait',
            '+ 2 render threads hit 3,200 req/s',
            '# only use threads after profiling',
          ]),
        },
        {
          p1r: link('w1', 't1', { label: 'pipe', fromSide: 'r', toSide: 'l' }),
          p2r: link('w2', 't2', { label: 'pipe', fromSide: 'r', toSide: 'l' }),
          r1a: link('t1', 'atlas', { label: 'read', fromSide: 'r', toSide: 'l', toShift: -8 }),
          r2a: link('t2', 'atlas', { label: 'read', fromSide: 'r', toSide: 'l', toShift: 8 }),
        },
        [
          { path: ['p1r', 'r1a'], kind: 'line', rate: 1.8 },
          { path: ['p2r', 'r2a'], kind: 'line', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Complexity control before optimization',
      body: [
        `<ul class="takeaways">
          <li><b>Complexity control first:</b> Unix starts with isolated processes over narrow IPC, tuning for speed only after profiling.</li>
          <li><b>Shared address spaces fail globally:</b> unsynchronized writes cause data races, and one bad pointer kills every thread in the process.</li>
          <li><b>Mutexes have a steep tax:</b> locking eliminates races at the cost of lock contention, queueing delays, and deadlock risk.</li>
          <li><b>Process partitioning + event loops:</b> pair an <code>epoll(2)</code> I/O loop with isolated worker processes for both concurrency and fault isolation.</li>
          <li><b>Modern options, classic boundaries:</b> Go channels (checked with <code>-race</code>) and Rust ownership narrow thread races, while threads remain reserved for profiled read-mostly hot paths.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Minilanguages: Choosing the Right Power</b>. How declarative formats and domain-specific languages replace tangled code without opening scripting traps.' },
      changes: ['− press-render zone, Font atlas, Profiled hot path, render-1, render-2', '+ Dispatcher, proc 3, proc 4, worker-3, worker-4, Published, Separate process boundaries', '~ press-parse → worker-1, press-lint → worker-2', '~ Crash blast 2 → 1', '~ Throughput 3200 → 800 req/s'],
      metrics: { races: 0, lockPct: 0, blast: { v: 1, tone: 'good' }, rps: { v: 800, tone: 'good' } },
      scene: partitionedScene(),
    },
  ],
};
