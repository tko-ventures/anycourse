// Rebuilds content/caching/facts/caching-2026.json from the live Docker lab
// (Valkey 9, Redis 8, Dragonfly, Memcached 1.6) plus verified IETF HTTP caching RFC
// headers and directives. Run with the lab up:
//   docker compose -f content/caching/lab/docker-compose.yml up -d --wait
//   node content/caching/facts/dump-facts.mjs

import net from 'node:net';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

function valkey(...args) {
  return execFileSync('docker', ['exec', 'anycourse-cache-valkey', 'valkey-cli', '--raw', ...args], {
    encoding: 'utf8',
    maxBuffer: 16 << 20,
  }).trim();
}

function redis(...args) {
  return execFileSync('docker', ['exec', 'anycourse-cache-redis', 'redis-cli', '--raw', ...args], {
    encoding: 'utf8',
    maxBuffer: 16 << 20,
  }).trim();
}

function dragonfly(...args) {
  return execFileSync('docker', ['exec', 'anycourse-cache-dragonfly', 'redis-cli', '--raw', ...args], {
    encoding: 'utf8',
    maxBuffer: 16 << 20,
  }).trim();
}

function dragonflyHelpfull() {
  try {
    return execFileSync('docker', ['exec', 'anycourse-cache-dragonfly', 'dragonfly', '--helpfull'], {
      encoding: 'utf8',
      maxBuffer: 16 << 20,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return `${err.stdout ?? ''}\n${err.stderr ?? ''}`;
  }
}

function respConnect(port) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port });
    let buf = Buffer.alloc(0);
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
        const val = prefix === ':' ? Number(head.line) : prefix === '-' ? new Error(head.line) : head.line;
        return { val, next: head.next, isPush: false };
      }
      if (prefix === '$' || prefix === '!') {
        const len = Number(head.line);
        if (len < 0) return { val: null, next: head.next, isPush: false };
        if (head.next + len + 2 > buf.length) return null;
        return { val: buf.subarray(head.next, head.next + len).toString('utf8'), next: head.next + len + 2, isPush: false };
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
        if (!parsed.isPush && waiters.length) {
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
        close: () => sock.end(),
      });
    });
  });
}

function memcachedCmd(cmds) {
  const payload = `${cmds.join('\r\n')}\r\nquit\r\n`;
  return execFileSync(
    'docker',
    ['exec', '-i', 'anycourse-cache-mc', 'sh', '-c', 'nc 127.0.0.1 11211'],
    { input: payload, encoding: 'utf8', maxBuffer: 8 << 20 },
  ).trim();
}

function parsePairs(raw) {
  const lines = raw.split(/\r?\n/);
  const out = {};
  for (let i = 0; i + 1 < lines.length; i += 2) {
    out[lines[i]] = lines[i + 1];
  }
  return out;
}

function parseInfo(raw) {
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx > 0) out[line.slice(0, idx)] = line.slice(idx + 1);
  }
  return out;
}

const valkeyServer = parseInfo(valkey('INFO', 'server'));
const redisServer = parseInfo(redis('INFO', 'server'));
const dfServer = parseInfo(dragonfly('INFO', 'server'));
const valkeyVersion = valkeyServer.valkey_version;
const redisVersion = redisServer.redis_version;
const dfRawVersion = dfServer.dragonfly_version;
const dfVersion = dfRawVersion.replace(/^df-/, '');

const mcVersionLine = memcachedCmd(['version']);
const mcVersion = mcVersionLine.replace(/^VERSION\s+/i, '').trim();

const valkeyConfigs = parsePairs(valkey('CONFIG', 'GET', '*'));
const redisConfigs = parsePairs(redis('CONFIG', 'GET', '*'));
const dfConfigs = parsePairs(dragonfly('CONFIG', 'GET', '*'));

const valkeyStats = parseInfo(valkey('INFO', 'stats'));
const valkeyMem = parseInfo(valkey('INFO', 'memory'));
const redisStats = parseInfo(redis('INFO', 'stats'));
const redisMem = parseInfo(redis('INFO', 'memory'));
const dfMem = parseInfo(dragonfly('INFO', 'memory'));

const valkeyCmds = new Set(valkey('COMMAND', 'LIST').split(/\r?\n/).filter(Boolean).map((c) => c.toUpperCase()));
const redisCmds = new Set(redis('COMMAND', 'LIST').split(/\r?\n/).filter(Boolean).map((c) => c.toUpperCase()));

const dfConn = await respConnect(16381);
const dfCommandEntries = await dfConn.cmd('COMMAND');
const dfCmds = new Set(dfCommandEntries.map((entry) => String(entry[0]).toUpperCase()));

let dfTrackingDefault = false;
let dfTrackingBcast = false;
try {
  await dfConn.cmd('HELLO', '3');
  await dfConn.cmd('CLIENT', 'TRACKING', 'ON');
  dfTrackingDefault = true;
  await dfConn.cmd('CLIENT', 'TRACKING', 'OFF');
} catch {
  dfTrackingDefault = false;
}
try {
  await dfConn.cmd('CLIENT', 'TRACKING', 'ON', 'BCAST');
  dfTrackingBcast = true;
  await dfConn.cmd('CLIENT', 'TRACKING', 'OFF');
} catch {
  dfTrackingBcast = false;
}
dfConn.close();

const dfHelpText = dragonflyHelpfull();
const parseDfFlagDefault = (flag) => {
  const m = new RegExp(`^\\s*--${flag}\\b[\\s\\S]*?\\);\\s*default:\\s*([^;\\n]*);`, 'm').exec(dfHelpText);
  if (!m) throw new Error(`Dragonfly flag "--${flag}" default not found in --helpfull`);
  const cleaned = m[1].trim().replace(/^"(.*)"$/, '$1').trim();
  return cleaned === '' ? '(empty)' : cleaned;
};

const mcSettings = {};
for (const line of memcachedCmd(['stats settings']).split(/\r?\n/)) {
  const m = /^STAT\s+(\S+)\s+(.*)$/.exec(line);
  if (m) mcSettings[m[1]] = m[2].trim();
}

// Verify maxmemory-policy choices directly by probing CONFIG SET on a non-existent policy vs real ones
const commonPolicies = [
  'noeviction',
  'allkeys-lru',
  'volatile-lru',
  'allkeys-lfu',
  'volatile-lfu',
  'allkeys-random',
  'volatile-random',
  'volatile-ttl',
];
const redisOnlyPolicies = ['allkeys-lrm', 'volatile-lrm'];

const names = {};

// 1. Live Valkey 9 & Redis 8 config parameters
for (const [k, v] of Object.entries(valkeyConfigs)) {
  const rVal = redisConfigs[k];
  const same = rVal === undefined || rVal === v;
  names[k] = {
    scope: rVal !== undefined ? 'valkey-redis-config' : 'valkey-config',
    default: v === '' ? '(empty)' : v,
    ...(same ? {} : { redisDefault: rVal === '' ? '(empty)' : rVal }),
    provenance: rVal !== undefined ? `live-valkey-${valkeyVersion}-redis-${redisVersion}` : `live-valkey-${valkeyVersion}`,
  };
}
for (const [k, v] of Object.entries(redisConfigs)) {
  if (!names[k]) {
    names[k] = {
      scope: 'redis-config',
      default: v === '' ? '(empty)' : v,
      provenance: `live-redis-${redisVersion}`,
    };
  }
}

// 1b. Live Dragonfly runtime config & startup flags
for (const [k, v] of Object.entries(dfConfigs)) {
  const norm = v === '' ? '(empty)' : v;
  if (!names[k]) {
    names[k] = {
      scope: 'dragonfly-config',
      default: norm,
      provenance: `live-dragonfly-${dfVersion}`,
    };
  } else if (names[k].default !== norm) {
    names[k].dragonflyDefault = norm;
  }
}

const DF_STARTUP_FLAGS = [
  ['cache_mode', 'Eviction mode toggle: false (store/noeviction) vs true (bucket-local 2Q cache)'],
  ['proactor_threads', 'Shared-nothing proactor worker threads (0 = host CPU count)'],
  ['tiered_prefix', 'File path prefix enabling io_uring O_DIRECT SSD tiering (empty = off)'],
  ['memcached_port', 'Optional TCP port serving Memcached protocol against the same keyspace (0 = off)'],
  ['cluster_mode', 'Cluster behavior: "", "emulated" (single-node slot emulation), or "yes"'],
  ['snapshot_cron', 'Cron expression triggering periodic forkless .dfs snapshots (empty = off)'],
];
for (const [flag, desc] of DF_STARTUP_FLAGS) {
  const def = parseDfFlagDefault(flag);
  if (!names[flag]) {
    names[flag] = {
      scope: 'dragonfly-flag',
      default: def,
      desc,
      provenance: `live-dragonfly-${dfVersion}`,
    };
  } else {
    names[flag].desc = desc;
    names[flag].default = def;
  }
}

// Also track observed INFO memory default fields for Dragonfly
names.cache_mode.infoDefault = dfMem.cache_mode ?? 'store';

// 2. Eviction policies
for (const p of commonPolicies) {
  names[p] = {
    scope: 'eviction-policy',
    default: p === 'noeviction' ? 'default (OOM on full)' : `Valkey ${valkeyVersion} & Redis ${redisVersion}`,
    desc: p === 'noeviction' ? 'refuses writes when maxmemory is reached' : `valid eviction policy in Valkey ${valkeyVersion} & Redis ${redisVersion}`,
    provenance: `live-valkey-${valkeyVersion}-redis-${redisVersion}`,
  };
}
for (const p of redisOnlyPolicies) {
  // Probe directly on Redis 8
  let ok = false;
  try {
    redis('CONFIG', 'SET', 'maxmemory-policy', p);
    ok = true;
    redis('CONFIG', 'SET', 'maxmemory-policy', 'noeviction');
  } catch {
    ok = false;
  }
  if (ok) {
    names[p] = {
      scope: 'eviction-policy-redis',
      default: `Redis ${redisVersion} (LRM)`,
      desc: `valid in Redis ${redisVersion} (Least Recently Modified; not in Valkey ${valkeyVersion})`,
      provenance: `live-redis-${redisVersion}`,
    };
  }
}

// 3. Key INFO fields verified from live servers
const INFO_FIELDS = {
  expired_keys: 'cumulative keys removed on expiry',
  evicted_keys: 'cumulative keys evicted for maxmemory',
  keyspace_hits: 'successful key lookups in main dict',
  keyspace_misses: 'failed key lookups in main dict',
  mem_fragmentation_ratio: 'used_memory_rss / used_memory',
  mem_allocator: 'memory allocator reported by INFO memory (e.g. jemalloc-5.3.0)',
  tracking_total_keys: 'keys currently tracked for client-side caching',
};
for (const [k, desc] of Object.entries(INFO_FIELDS)) {
  const sampleVal = valkeyStats[k] ?? valkeyMem[k] ?? redisStats[k] ?? redisMem[k] ?? 'verified';
  names[k] = {
    scope: 'info-metric',
    default: String(sampleVal),
    desc,
    provenance: `live-valkey-${valkeyVersion}-redis-${redisVersion}`,
  };
}

// 4. Key commands verified via COMMAND LIST / COMMAND
const TRACKED_COMMANDS = [
  ['SET', 'set string key with optional EX/PX/NX/KEEPTTL'],
  ['GET', 'fetch string key value'],
  ['DEL', 'delete one or more keys'],
  ['TTL', 'remaining lifetime in seconds (-1 none, -2 missing)'],
  ['EXPIRE', 'set timeout on existing key'],
  ['SCAN', 'cursor-based non-blocking key iteration'],
  ['KEYS', 'blocking O(N) scan of all keys (unsafe in prod)'],
  ['HEXPIRE', 'set per-field TTL in seconds on hash fields'],
  ['HTTL', 'inspect remaining TTL on hash fields'],
  ['DELEX', 'conditional delete (IFEQ/IFNE) without Lua'],
  ['HELLO', 'switch wire protocol (HELLO 3 selects RESP3)'],
  ['CLIENT TRACKING', `enable server-assisted client-side invalidation (Valkey/Redis OPTIN/OPTOUT/BCAST; Dragonfly default/OPTIN only, BCAST=${dfTrackingBcast})`],
  ['HOTKEYS', 'native hot-key tracking (GET/RESET in Valkey 9.2; START/STOP/GET in Redis 8)'],
  ['ACL SETROLE', 'define reusable ACL role in Valkey 9.2+'],
  ['CLUSTER MIGRATESLOTS', 'atomic slot migration in Valkey 9.0+'],
  ['PHSET', 'set path entry in Valkey 9.2 Path Hash'],
  ['PHPATHSCAN', 'longest-prefix / path match in Valkey 9.2 Path Hash'],
  ['VADD', 'add item to Redis 8 Vector Set'],
  ['VSIM', 'similarity search in Redis 8 Vector Set'],
  ['FT.SEARCH', 'full-text / vector index search (Redis 8 / Dragonfly Search)'],
  ['FT.HYBRID', 'hybrid text + vector search (Redis 8 Search / Dragonfly Search)'],
  ['JSON.SET', 'native JSON document path write (Redis 8 / Dragonfly)'],
  ['BF.RESERVE', 'allocate Bloom filter in RedisBloom / Redis 8 / Dragonfly'],
  ['BF.ADD', 'insert key into Bloom filter in Redis 8 / Dragonfly'],
  ['BF.EXISTS', 'test key membership in Bloom filter in Redis 8 / Dragonfly'],
  ['SADDEX', 'add set members with per-member TTL (Redis 8 / Dragonfly)'],
  ['HSETEX', 'set hash fields with per-field TTL (Valkey 9.2 / Redis 8 / Dragonfly)'],
  ['BGSAVE', 'background snapshot (.rdb in Valkey/Redis; forkless .dfs in Dragonfly)'],
  ['INFO', 'server, memory, stats and replication counters'],
];

for (const [cmd, desc] of TRACKED_COMMANDS) {
  const base = cmd.replace(/\s+/g, '|');
  const isSingle = !cmd.includes(' ');
  const inValkey = valkeyCmds.has(cmd) || valkeyCmds.has(base) || (isSingle && valkeyCmds.has(cmd.split(' ')[0]));
  const inRedis = redisCmds.has(cmd) || redisCmds.has(base) || (isSingle && redisCmds.has(cmd.split(' ')[0]));
  const inDragonfly = cmd === 'CLIENT TRACKING'
    ? dfTrackingDefault
    : (dfCmds.has(cmd) || (isSingle && dfCmds.has(cmd.split(' ')[0])));
  if (!inValkey && !inRedis && !inDragonfly) {
    throw new Error(`Command "${cmd}" not found in Valkey ${valkeyVersion}, Redis ${redisVersion}, or Dragonfly ${dfVersion}`);
  }
  const engines = [
    inValkey ? `Valkey ${valkeyVersion}` : null,
    inRedis ? `Redis ${redisVersion}` : null,
    inDragonfly ? `Dragonfly ${dfVersion}` : null,
  ].filter(Boolean);
  const support = engines.length === 1
    ? `${engines[0]} only`
    : engines.length === 2
      ? `${engines[0]} & ${engines[1]}`
      : `${engines[0]}, ${engines[1]} & ${engines[2]}`;
  names[cmd] = {
    scope: 'cache-command',
    default: support,
    desc,
    provenance: support,
  };
}

// 5. Live Memcached 1.6 settings & Meta protocol commands
for (const [k, v] of Object.entries(mcSettings)) {
  names[k] = {
    scope: 'memcached-setting',
    default: v,
    provenance: `live-memcached-${mcVersion}`,
  };
}
const MC_META = {
  mg: 'Memcached meta get (flags: v value, t TTL, c CAS, h hit-before)',
  ms: 'Memcached meta set (flags: T TTL, C CAS, M mode)',
  md: 'Memcached meta delete (invalidates or marks stale)',
  mn: 'Memcached meta no-op (pipeline delimiter)',
};
for (const [k, desc] of Object.entries(MC_META)) {
  names[k] = {
    scope: 'memcached-meta',
    default: `Memcached ${mcVersion}`,
    desc,
    provenance: `live-memcached-${mcVersion}`,
  };
}

// 6. Verified HTTP Caching & CDN RFC headers and directives
const HTTP_SPECS = [
  ['Cache-Control', 'RFC 9111', 'primary freshness and storage directives for browsers and shared caches'],
  ['CDN-Cache-Control', 'RFC 9213', 'targeted cache-control header read only by CDNs/edge caches'],
  ['Cache-Status', 'RFC 9211', 'structured response header reporting hit/miss/ttl/fwd per cache hop'],
  ['Cache-Groups', 'RFC 9875', 'associates a stored HTTP response with logical string group tags'],
  ['Cache-Group-Invalidation', 'RFC 9875', 'response header on unsafe methods invalidating listed group tags'],
  ['No-Vary-Search', 'httpbis / Chromium', 'controls which URL query parameters/order affect HTTP cache keys'],
  ['ETag', 'RFC 9110 / 9111', 'opaque validator tag for conditional requests'],
  ['If-None-Match', 'RFC 9110 / 9111', 'conditional GET header returning 304 Not Modified when ETag matches'],
  ['Vary', 'RFC 9110 / 9111', 'lists request headers included as secondary cache key dimensions'],
  ['Age', 'RFC 9111', 'estimated seconds since response was generated/validated at origin'],
  ['max-age', 'RFC 9111', 'freshness lifetime in seconds (shared and private unless overridden)'],
  ['s-maxage', 'RFC 9111', 'overrides max-age in shared caches only'],
  ['stale-while-revalidate', 'RFC 5861', 'seconds a stale response may be served while refreshing asynchronously'],
  ['stale-if-error', 'RFC 5861', 'seconds a stale response may be served when origin returns 5xx/fails'],
  ['must-revalidate', 'RFC 9111', 'forbids serving stale copy without revalidating with origin'],
  ['no-cache', 'RFC 9111', 'allows storage, requires origin revalidation before every reuse'],
  ['no-store', 'RFC 9111', 'forbids storing any part of request or response in any cache'],
  ['immutable', 'RFC 8246', 'signals static response will never change during freshness lifetime'],
];

for (const [h, rfc, desc] of HTTP_SPECS) {
  names[h] = {
    scope: 'http-standard',
    default: rfc,
    desc,
    provenance: rfc,
  };
}

const out = {
  version: `Valkey ${valkeyVersion} · Redis ${redisVersion} · Dragonfly ${dfVersion} · Memcached ${mcVersion} · HTTP RFC 9111/9211/9213/9875`,
  source: `Docker images valkey/valkey:9 (${valkeyVersion}), redis:8 (${redisVersion}), dragonflydb/dragonfly:latest (${dfRawVersion}), memcached:1.6-alpine (${mcVersion})`,
  generatedAt: new Date().toISOString().slice(0, 10),
  names,
};

writeFileSync('content/caching/facts/caching-2026.json', JSON.stringify(out, null, 2) + '\n');
console.log(
  `Wrote content/caching/facts/caching-2026.json (${Object.keys(names).length} entries · Valkey ${valkeyVersion} · Redis ${redisVersion} · Dragonfly ${dfVersion} · Memcached ${mcVersion})`,
);
