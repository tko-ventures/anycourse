// Reproducible caching lab experiments & deterministic simulations.
// Live container experiments run against content/caching/lab/docker-compose.yml:
//   Valkey 9.2.2     -> 127.0.0.1:16379
//   Redis 8.12.2     -> 127.0.0.1:16380
//   Dragonfly v2.2.0 -> 127.0.0.1:16381 (RESP), 127.0.0.1:16212 (Memcached)
//   Memcached 1.6.46 -> 127.0.0.1:16211
// Usage:
//   node content/caching/lab/run-experiments.mjs             # live + simulations
//   node content/caching/lab/run-experiments.mjs --sim-only  # deterministic sims only

import net from 'node:net';
import { execFileSync } from 'node:child_process';

const simOnly = process.argv.includes('--sim-only');

// Minimal RESP2/RESP3 helper over TCP for live CLIENT TRACKING push tests
function respConnect(port) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port });
    let buf = Buffer.alloc(0);
    const pushes = [];
    const waiters = [];

    function readLine(offset) {
      const idx = buf.indexOf('\r\n', offset);
      if (idx === -1) return null;
      return { line: buf.subarray(offset, idx).toString('utf8'), next: idx + 2 };
    }

    function parseValue(offset = 0) {
      if (offset >= buf.length) return null;
      const prefix = String.fromCharCode(buf[offset]);
      const head = readLine(offset + 1);
      if (!head) return null;
      if (prefix === '+' || prefix === '-' || prefix === ':') {
        const v = prefix === ':' ? Number(head.line) : prefix === '-' ? new Error(head.line) : head.line;
        return { val: v, next: head.next, isPush: false };
      }
      if (prefix === '$' || prefix === '!') {
        const len = Number(head.line);
        if (len < 0) return { val: null, next: head.next, isPush: false };
        if (head.next + len + 2 > buf.length) return null;
        const s = buf.subarray(head.next, head.next + len).toString('utf8');
        return { val: s, next: head.next + len + 2, isPush: false };
      }
      if (prefix === '*' || prefix === '>' || prefix === '%') {
        const rawCount = Number(head.line);
        if (rawCount < 0) return { val: null, next: head.next, isPush: false };
        const count = prefix === '%' ? rawCount * 2 : rawCount;
        let cur = head.next;
        const items = [];
        for (let i = 0; i < count; i++) {
          const item = parseValue(cur);
          if (!item) return null;
          items.push(item.val);
          cur = item.next;
        }
        if (prefix === '%') {
          const obj = {};
          for (let i = 0; i < items.length; i += 2) obj[items[i]] = items[i + 1];
          return { val: obj, next: cur, isPush: false };
        }
        return { val: items, next: cur, isPush: prefix === '>' };
      }
      return { val: head.line, next: head.next, isPush: false };
    }

    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (true) {
        const parsed = parseValue(0);
        if (!parsed) break;
        buf = buf.subarray(parsed.next);
        if (parsed.isPush) {
          pushes.push(parsed.val);
        } else if (waiters.length) {
          const { res, rej } = waiters.shift();
          if (parsed.val instanceof Error) rej(parsed.val);
          else res(parsed.val);
        }
      }
    });

    sock.on('error', reject);
    sock.on('connect', () => {
      resolve({
        cmd(...args) {
          const frame = `*${args.length}\r\n` + args.map((a) => {
            const s = String(a);
            return `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
          }).join('');
          return new Promise((res, rej) => {
            waiters.push({ res, rej });
            sock.write(frame);
          });
        },
        pushes,
        close: () => sock.end(),
      });
    });
  });
}

function runDockerCli(container, cli, args) {
  return execFileSync('docker', ['exec', container, cli, '--raw', ...args], { encoding: 'utf8' }).trim();
}

function mcSend(port, payload) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port });
    let out = '';
    sock.on('data', (c) => { out += c.toString('utf8'); });
    sock.on('end', () => resolve(out.trim()));
    sock.on('error', reject);
    sock.on('connect', () => sock.end(`${payload}quit\r\n`));
  });
}

async function runLiveExperiments() {
  console.log('=== 1. LIVE CONTAINER EXPERIMENTS (Valkey 9.2.2, Redis 8.12.2, Dragonfly v2.2.0, Memcached 1.6.46) ===');

  // Cleanup prefix helper
  const delLabPrefix = (c, cli) => {
    const keys = runDockerCli(c, cli, ['KEYS', 'lab:ac:*']).split(/\r?\n/).filter(Boolean);
    for (let i = 0; i < keys.length; i += 1000) {
      runDockerCli(c, cli, ['DEL', ...keys.slice(i, i + 1000)]);
    }
  };
  const cleanup = () => {
    for (const [c, cli] of [['anycourse-cache-valkey', 'valkey-cli'], ['anycourse-cache-redis', 'redis-cli']]) {
      delLabPrefix(c, cli);
      runDockerCli(c, cli, ['CONFIG', 'SET', 'maxmemory', '0']);
      runDockerCli(c, cli, ['CONFIG', 'SET', 'maxmemory-policy', 'noeviction']);
    }
    delLabPrefix('anycourse-cache-dragonfly', 'redis-cli');
  };
  cleanup();

  // 1a. HEXPIRE & DELEX on Valkey 9.2.2, Redis 8.12.2, and Dragonfly v2.2.0
  for (const [name, c, cli] of [
    ['Valkey', 'anycourse-cache-valkey', 'valkey-cli'],
    ['Redis', 'anycourse-cache-redis', 'redis-cli'],
    ['Dragonfly', 'anycourse-cache-dragonfly', 'redis-cli'],
  ]) {
    runDockerCli(c, cli, ['HSET', 'lab:ac:prod:A', 'price', '19.90', 'stock', '14']);
    const hexp = runDockerCli(c, cli, ['HEXPIRE', 'lab:ac:prod:A', '60', 'FIELDS', '1', 'stock']);
    const httl = runDockerCli(c, cli, ['HTTL', 'lab:ac:prod:A', 'FIELDS', '2', 'price', 'stock']).replace(/\r?\n/g, '/');
    runDockerCli(c, cli, ['SET', 'lab:ac:lock:A', 'tok-1', 'NX', 'PX', '5000']);
    const delWrong = runDockerCli(c, cli, ['DELEX', 'lab:ac:lock:A', 'IFEQ', 'tok-wrong']);
    const delRight = runDockerCli(c, cli, ['DELEX', 'lab:ac:lock:A', 'IFEQ', 'tok-1']);
    console.log(`${name}: HEXPIRE=${hexp}, HTTL(price/stock)=${httl}, DELEX(wrong)=${delWrong}, DELEX(right)=${delRight}`);
  }

  // 1b. maxmemory-policy: Valkey/Redis runtime policies vs Dragonfly startup --cache_mode
  let valkeyLrmErr = '';
  try {
    valkeyLrmErr = runDockerCli('anycourse-cache-valkey', 'valkey-cli', ['CONFIG', 'SET', 'maxmemory-policy', 'allkeys-lrm']);
  } catch (e) {
    valkeyLrmErr = String(e.stdout || e.stderr || e.message).trim().split('\n')[0];
  }
  const redisLrmOk = runDockerCli('anycourse-cache-redis', 'redis-cli', ['CONFIG', 'SET', 'maxmemory-policy', 'allkeys-lrm']);
  let dfPolicyErr = '';
  try {
    dfPolicyErr = runDockerCli('anycourse-cache-dragonfly', 'redis-cli', ['CONFIG', 'SET', 'maxmemory-policy', 'allkeys-lru']);
  } catch (e) {
    dfPolicyErr = String(e.stdout || e.stderr || e.message).trim().split('\n')[0];
  }
  const dfMemInfo = runDockerCli('anycourse-cache-dragonfly', 'redis-cli', ['INFO', 'memory']);
  const dfMode = dfMemInfo.split(/\r?\n/).find((l) => l.startsWith('cache_mode:'))?.split(':')[1] ?? '';
  const dfPolicy = dfMemInfo.split(/\r?\n/).find((l) => l.startsWith('maxmemory_policy:'))?.split(':')[1] ?? '';

  const vkConn = await respConnect(16379);
  await vkConn.cmd('CONFIG', 'SET', 'maxmemory', '2mb');
  let oomCount = 0;
  const payload2k = 'x'.repeat(2048);
  for (let i = 0; i < 1200; i++) {
    try {
      await vkConn.cmd('SET', `lab:ac:fill:${i}`, payload2k);
    } catch {
      oomCount++;
    }
  }
  await vkConn.cmd('CONFIG', 'SET', 'maxmemory-policy', 'allkeys-lru');
  let lruOk = 0;
  for (let i = 1200; i < 1500; i++) {
    await vkConn.cmd('SET', `lab:ac:fill:${i}`, payload2k);
    lruOk++;
  }
  const infoStats = await vkConn.cmd('INFO', 'stats');
  vkConn.close();
  const evictedCount = String(infoStats).split(/\r?\n/).find((l) => l.startsWith('evicted_keys:'))?.split(':')[1] ?? '0';
  console.log(`Eviction policy allkeys-lrm: Redis=${redisLrmOk}, Valkey=${valkeyLrmErr.slice(0, 72)}...`);
  console.log(`Dragonfly default mode=${dfMode}/${dfPolicy}; CONFIG SET maxmemory-policy -> ${dfPolicyErr}`);
  console.log(`Valkey maxmemory 2mb: noeviction refused ${oomCount}/1200 writes; allkeys-lru accepted ${lruOk}/300 (evicted_keys=${evictedCount})`);

  // 1c. Live RESP3 CLIENT TRACKING on Valkey (16379), Redis (16380), and Dragonfly (16381)
  for (const [name, port] of [['Valkey', 16379], ['Redis', 16380]]) {
    const reader = await respConnect(port);
    const writer = await respConnect(port);
    const hello = await reader.cmd('HELLO', '3');
    const track = await reader.cmd('CLIENT', 'TRACKING', 'ON', 'BCAST', 'PREFIX', 'lab:ac:prod:');
    await writer.cmd('SET', 'lab:ac:prod:B', '49.00', 'EX', '60');
    await reader.cmd('GET', 'lab:ac:prod:B');
    await writer.cmd('SET', 'lab:ac:prod:B', '39.00', 'EX', '60');
    await writer.cmd('DEL', 'lab:ac:prod:B');
    await new Promise((r) => setTimeout(r, 80));
    console.log(`${name} RESP3 (proto=${hello.proto}): TRACKING BCAST=${track}, pushes received=${JSON.stringify(reader.pushes)}`);
    reader.close();
    writer.close();
  }

  {
    const reader = await respConnect(16381);
    const writer = await respConnect(16381);
    const hello = await reader.cmd('HELLO', '3');
    const trackDef = await reader.cmd('CLIENT', 'TRACKING', 'ON');
    await writer.cmd('SET', 'lab:ac:prod:B', '49.00', 'EX', '60');
    await reader.cmd('GET', 'lab:ac:prod:B');
    await writer.cmd('SET', 'lab:ac:prod:B', '39.00', 'EX', '60');
    await new Promise((r) => setTimeout(r, 80));
    await reader.cmd('CLIENT', 'TRACKING', 'OFF');
    let bcastErr = '';
    try {
      await reader.cmd('CLIENT', 'TRACKING', 'ON', 'BCAST', 'PREFIX', 'lab:ac:prod:');
    } catch (e) {
      bcastErr = e.message;
    }
    console.log(`Dragonfly RESP3 (proto=${hello.proto}): TRACKING ON=${trackDef}, pushes=${JSON.stringify(reader.pushes)}, BCAST=${bcastErr}`);
    reader.close();
    writer.close();
  }

  // 1d. Live Memcached 1.6.46 Meta Protocol (ms / mg / md) + Dragonfly shared RESP/Memcached keyspace
  const mcOut = execFileSync(
    'docker',
    ['exec', '-i', 'anycourse-cache-mc', 'sh', '-c', 'nc 127.0.0.1 11211'],
    {
      input: 'ms lab:ac:prod:A 5 T60\r\n19.90\r\nmg lab:ac:prod:A v t h\r\nmd lab:ac:prod:A\r\nmg lab:ac:prod:A v\r\nquit\r\n',
      encoding: 'utf8',
    },
  ).trim().replace(/\r?\n/g, ' | ');
  console.log(`Memcached meta: ${mcOut}`);

  const dfMcOut = (await mcSend(16212, 'ms lab:ac:df:mc 5 T60\r\n24.90\r\nmg lab:ac:df:mc v t\r\n')).replace(/\r?\n/g, ' | ');
  const dfConn = await respConnect(16381);
  const dfCrossGet = await dfConn.cmd('GET', 'lab:ac:df:mc');
  console.log(`Dragonfly Memcached+RESP shared keyspace: MC=${dfMcOut} -> RESP GET=${JSON.stringify(dfCrossGet)}`);

  // 1e. Dragonfly Dash table per-key memory overhead: 50,000 16-byte keys + 20-byte values + EX 60
  const getM = (raw, k) => Number((raw.split(/\r?\n/).find((l) => l.startsWith(`${k}:`)) ?? ':0').split(':')[1]);
  const m0 = await dfConn.cmd('INFO', 'memory');
  const u0 = getM(m0, 'used_memory'), t0 = getM(m0, 'table_used_memory'), o0 = getM(m0, 'object_used_memory');
  for (let base = 0; base < 50000; base += 500) {
    const ps = [];
    for (let i = base; i < base + 500; i++) {
      ps.push(dfConn.cmd('SET', `lab:ac:k:${String(i).padStart(7, '0')}`, '12345678901234567890', 'EX', '60'));
    }
    await Promise.all(ps);
  }
  const m1 = await dfConn.cmd('INFO', 'memory');
  const u1 = getM(m1, 'used_memory'), t1 = getM(m1, 'table_used_memory'), o1 = getM(m1, 'object_used_memory');
  dfConn.close();
  console.log(
    `Dragonfly Dash table (50k 16B+20B EX60 keys): ${((u1 - u0) / 50000).toFixed(1)} B/key (table=${((t1 - t0) / 50000).toFixed(1)} B, object=${((o1 - o0) / 50000).toFixed(1)} B)`,
  );

  cleanup();
}

// =========================================================================
// 2. DETERMINISTIC SIMULATIONS (fixed LCG PRNG seed for repeatability)
// =========================================================================

function makeRng(seed = 20260101) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeZipf(n, alpha) {
  const weights = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    weights[i] = 1 / Math.pow(i + 1, alpha);
    sum += weights[i];
  }
  const cdf = new Float64Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += weights[i] / sum;
    cdf[i] = acc;
  }
  return (u) => {
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
}

// Workload: 80% Zipf(10,000 items, alpha=1.05) + 20% periodic sequential cold scans (5,000 items)
function buildWorkload(total = 200_000) {
  const rng = makeRng(424242);
  const sampleZipf = makeZipf(10_000, 1.05);
  const trace = new Int32Array(total);
  let scanCursor = 100_000;
  for (let i = 0; i < total; i++) {
    // Periodic scan bursts of 1,500 cold keys every 10,000 requests
    if (i % 10_000 >= 8_500) {
      trace[i] = scanCursor++;
    } else {
      trace[i] = sampleZipf(rng());
    }
  }
  return trace;
}

function simLRU(trace, cap) {
  const map = new Map();
  let hits = 0, listOps = 0;
  for (let i = 0; i < trace.length; i++) {
    const k = trace[i];
    if (map.has(k)) {
      hits++;
      listOps++; // promote to MRU requires list unlink+link
      map.delete(k);
      map.set(k, 1);
    } else {
      if (map.size >= cap) {
        const oldest = map.keys().next().value;
        map.delete(oldest);
      }
      map.set(k, 1);
    }
  }
  return { hitRate: (hits / trace.length) * 100, listOpsOnHit: listOps };
}

function simLFU(trace, cap) {
  // Simple aged LFU using exact counts with periodic halving
  const vals = new Set();
  const freq = new Map();
  let hits = 0;
  for (let i = 0; i < trace.length; i++) {
    if (i > 0 && i % 25_000 === 0) {
      for (const [k, v] of freq) freq.set(k, v >> 1);
    }
    const k = trace[i];
    freq.set(k, (freq.get(k) ?? 0) + 1);
    if (vals.has(k)) {
      hits++;
    } else {
      if (vals.size >= cap) {
        let victim = -1, minF = Infinity;
        for (const cand of vals) {
          const f = freq.get(cand) ?? 0;
          if (f < minF) { minF = f; victim = cand; }
        }
        vals.delete(victim);
      }
      vals.add(k);
    }
  }
  return { hitRate: (hits / trace.length) * 100 };
}

function simWTinyLFU(trace, cap) {
  // Window LRU (1% or min 20) + Main SLRU (80% protected / 20% probation) + 4-bit Count-Min Sketch
  const wCap = Math.max(10, Math.floor(cap * 0.01));
  const mCap = cap - wCap;
  const protCap = Math.floor(mCap * 0.8);
  const probCap = mCap - protCap;

  const window = new Map();
  const prob = new Map();
  const prot = new Map();

  // 4-row Count-Min Sketch (width = cap * 4)
  const width = Math.max(256, cap * 4);
  const rows = [new Uint8Array(width), new Uint8Array(width), new Uint8Array(width), new Uint8Array(width)];
  const seeds = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f];
  let ops = 0;
  const hash = (k, r) => ((Math.imul(k ^ seeds[r], 0x45d9f3b) >>> 0) % width);
  const sketchAdd = (k) => {
    ops++;
    for (let r = 0; r < 4; r++) {
      const idx = hash(k, r);
      if (rows[r][idx] < 15) rows[r][idx]++;
    }
    if (ops >= cap * 10) {
      ops = 0;
      for (let r = 0; r < 4; r++) for (let j = 0; j < width; j++) rows[r][j] >>= 1;
    }
  };
  const sketchEst = (k) => {
    let m = 15;
    for (let r = 0; r < 4; r++) {
      const v = rows[r][hash(k, r)];
      if (v < m) m = v;
    }
    return m;
  };

  let hits = 0;
  for (let i = 0; i < trace.length; i++) {
    const k = trace[i];
    sketchAdd(k);
    if (window.has(k)) {
      hits++;
      window.delete(k); window.set(k, 1);
    } else if (prot.has(k)) {
      hits++;
      prot.delete(k); prot.set(k, 1);
    } else if (prob.has(k)) {
      hits++;
      prob.delete(k);
      if (prot.size >= protCap) {
        const demoted = prot.keys().next().value;
        prot.delete(demoted);
        prob.set(demoted, 1);
      }
      prot.set(k, 1);
    } else {
      window.set(k, 1);
      if (window.size > wCap) {
        const cand = window.keys().next().value;
        window.delete(cand);
        if (prob.size + prot.size < mCap) {
          prob.set(cand, 1);
        } else {
          const vic = prob.size ? prob.keys().next().value : prot.keys().next().value;
          if (sketchEst(cand) > sketchEst(vic)) {
            if (prob.has(vic)) prob.delete(vic); else prot.delete(vic);
            prob.set(cand, 1);
          }
        }
      }
    }
  }
  return { hitRate: (hits / trace.length) * 100 };
}

function simS3FIFO(trace, cap) {
  // Small FIFO (10%), Main FIFO (90%), Ghost FIFO (90% of cap, keys only)
  const sCap = Math.max(10, Math.floor(cap * 0.1));
  const mCap = cap - sCap;
  const gCap = mCap;
  const sQueue = [];
  const mQueue = [];
  const gQueue = [];
  const sMap = new Map(); // k -> freq (0..3)
  const mMap = new Map();
  const gSet = new Set();

  let hits = 0, listOpsOnHit = 0;
  for (let i = 0; i < trace.length; i++) {
    const k = trace[i];
    if (sMap.has(k)) {
      hits++;
      sMap.set(k, Math.min(3, sMap.get(k) + 1)); // counter bump only, NO list move
    } else if (mMap.has(k)) {
      hits++;
      mMap.set(k, Math.min(3, mMap.get(k) + 1)); // counter bump only, NO list move
    } else if (gSet.has(k)) {
      // Admitted directly to Main
      gSet.delete(k);
      while (mQueue.length >= mCap) {
        const ev = mQueue.shift();
        const f = mMap.get(ev);
        if (f > 0) {
          mMap.set(ev, f - 1);
          mQueue.push(ev);
        } else {
          mMap.delete(ev);
        }
      }
      mQueue.push(k);
      mMap.set(k, 0);
    } else {
      // Insert into Small FIFO
      while (sQueue.length >= sCap) {
        const ev = sQueue.shift();
        const f = sMap.get(ev);
        sMap.delete(ev);
        if (f > 0) {
          while (mQueue.length >= mCap) {
            const mv = mQueue.shift();
            const mf = mMap.get(mv);
            if (mf > 0) {
              mMap.set(mv, mf - 1);
              mQueue.push(mv);
            } else {
              mMap.delete(mv);
            }
          }
          mQueue.push(ev);
          mMap.set(ev, 0);
        } else {
          if (gQueue.length >= gCap) {
            const oldG = gQueue.shift();
            gSet.delete(oldG);
          }
          gQueue.push(ev);
          gSet.add(ev);
        }
      }
      sQueue.push(k);
      sMap.set(k, 0);
    }
  }
  return { hitRate: (hits / trace.length) * 100, listOpsOnHit };
}

function simSIEVE(trace, cap) {
  // Single FIFO array/ring + hand cursor + 1 visited bit per slot
  const keys = [];
  const visited = [];
  const pos = new Map();
  let hand = 0;
  let hits = 0, listOpsOnHit = 0;

  for (let i = 0; i < trace.length; i++) {
    const k = trace[i];
    const idx = pos.get(k);
    if (idx !== undefined) {
      hits++;
      visited[idx] = 1; // 1-bit flip only, NO list move!
    } else {
      if (keys.length >= cap) {
        while (true) {
          if (hand >= keys.length) hand = 0;
          if (visited[hand] === 1) {
            visited[hand] = 0;
            hand++;
          } else {
            const victim = keys[hand];
            pos.delete(victim);
            keys.splice(hand, 1);
            visited.splice(hand, 1);
            for (let j = hand; j < keys.length; j++) pos.set(keys[j], j);
            break;
          }
        }
      }
      // Insert at tail (newest) with visited = 0; hand sweeps oldest -> newest
      // (Equivalent to FIFO insert at head & sweep from tail)
      pos.set(k, keys.length);
      keys.push(k);
      visited.push(0);
    }
  }
  return { hitRate: (hits / trace.length) * 100, listOpsOnHit };
}

function runEvictionSim() {
  console.log('\n=== 2. EVICTION ALGORITHM TRACE SIMULATION (200k reqs: 85% Zipf + 15% cold scan bursts) ===');
  const trace = buildWorkload(200_000);
  for (const cap of [500, 1000]) {
    const lru = simLRU(trace, cap);
    const lfu = simLFU(trace, cap);
    const wt = simWTinyLFU(trace, cap);
    const s3 = simS3FIFO(trace, cap);
    const sv = simSIEVE(trace, cap);
    console.log(`Capacity=${cap}: LRU=${lru.hitRate.toFixed(1)}% (hitListMoves=${lru.listOpsOnHit}) | LFU=${lfu.hitRate.toFixed(1)}% | W-TinyLFU=${wt.hitRate.toFixed(1)}% | S3-FIFO=${s3.hitRate.toFixed(1)}% (hitListMoves=${s3.listOpsOnHit}) | SIEVE=${sv.hitRate.toFixed(1)}% (hitListMoves=${sv.listOpsOnHit})`);
  }

  // Phase shift: first 100k items hit keys 0..499 heavily; next 100k shift to keys 500..999
  const rng = makeRng(999111);
  const shiftTrace = new Int32Array(200_000);
  const z = makeZipf(1000, 1.0);
  for (let i = 0; i < 200_000; i++) {
    const offset = i < 100_000 ? 0 : 1000;
    shiftTrace[i] = offset + z(rng());
  }
  const cap = 250;
  const lruS = simLRU(shiftTrace, cap);
  const lfuS = simLFU(shiftTrace, cap);
  const wtS = simWTinyLFU(shiftTrace, cap);
  const s3S = simS3FIFO(shiftTrace, cap);
  const svS = simSIEVE(shiftTrace, cap);
  console.log(`Phase-shift (cap=${cap}): LRU=${lruS.hitRate.toFixed(1)}% | LFU=${lfuS.hitRate.toFixed(1)}% | W-TinyLFU=${wtS.hitRate.toFixed(1)}% | S3-FIFO=${s3S.hitRate.toFixed(1)}% | SIEVE=${svS.hitRate.toFixed(1)}%`);
}

function runMrcCliffSim() {
  console.log('\n=== 3. MISS RATIO CURVE (MRC) & CACHE CLIFF SIMULATION ===');
  // 2,000 hot items accessed cyclically/uniformly + occasional warm items (working set = 2,000)
  // Under LRU, size < 2,000 triggers a dramatic cliff!
  const rng = makeRng(7777);
  const trace = new Int32Array(120_000);
  for (let i = 0; i < trace.length; i++) {
    trace[i] = rng() < 0.92 ? (i % 2000) : (2000 + Math.floor(rng() * 8000));
  }
  for (const cap of [1500, 1900, 2000, 2100, 2500, 4000]) {
    const lru = simLRU(trace, cap);
    const s3 = simS3FIFO(trace, cap);
    console.log(`Cap=${String(cap).padStart(4)} | LRU hit=${lru.hitRate.toFixed(1)}% (miss=${(100 - lru.hitRate).toFixed(1)}%) | S3-FIFO hit=${s3.hitRate.toFixed(1)}%`);
  }
}

function runBloomSim() {
  console.log('\n=== 4. BLOOM FILTER vs PENETRATION SIMULATION ===');
  const n = 10_000; // real SKUs
  const m = 100_000; // 10 bits per key = 12.21 KiB
  const k = 7;
  const bits = new Uint8Array(m);
  const mix32 = (x) => {
    let v = x >>> 0;
    v ^= v >>> 16;
    v = Math.imul(v, 0x85ebca6b) >>> 0;
    v ^= v >>> 13;
    v = Math.imul(v, 0xc2b2ae35) >>> 0;
    v ^= v >>> 16;
    return v >>> 0;
  };
  const h = (id, i) => {
    const h1 = mix32(id + 1);
    const h2 = mix32(id ^ 0x9e3779b1) | 1;
    return ((h1 + Math.imul(i, h2)) >>> 0) % m;
  };
  for (let id = 0; id < n; id++) {
    for (let j = 0; j < k; j++) bits[h(id, j)] = 1;
  }
  let fp = 0, fn = 0;
  for (let id = 0; id < n; id++) {
    let ok = true;
    for (let j = 0; j < k; j++) if (!bits[h(id, j)]) ok = false;
    if (!ok) fn++;
  }
  const probes = 100_000;
  for (let id = 1_000_000; id < 1_000_000 + probes; id++) {
    let maybe = true;
    for (let j = 0; j < k; j++) if (!bits[h(id, j)]) { maybe = false; break; }
    if (maybe) fp++;
  }
  const memKb = (m / 8 / 1024).toFixed(2);
  console.log(`Real SKUs=${n}, bits=${m} (${memKb} KiB), hashes=${k}, falseNegatives=${fn}, botProbes=${probes}, falsePositives=${fp} (${((fp / probes) * 100).toFixed(2)}% reach DB)`);
}

if (!simOnly) await runLiveExperiments();
runEvictionSim();
runMrcCliffSim();
runBloomSim();
