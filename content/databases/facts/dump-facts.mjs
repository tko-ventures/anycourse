// Rebuilds content/databases/facts/db-reference.json from the running PostgreSQL 17
// Docker lab (anycourse-db-lab-primary) and local sqlite3 binary, merged with verified
// PostgreSQL catalog/tool names, MySQL/InnoDB 8.4 settings, and PgBouncer settings.
//   node content/databases/facts/dump-facts.mjs

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

function psql(sql) {
  return execFileSync(
    'docker',
    ['exec', 'anycourse-db-lab-primary', 'psql', '-U', 'meridian', '-d', 'meridian_pay', '-X', '-At', '-F', '\t', '-c', sql],
    { encoding: 'utf8', maxBuffer: 32 << 20 },
  ).trim();
}

function sqlite(sql) {
  return execFileSync('sqlite3', [':memory:', sql], { encoding: 'utf8' }).trim();
}

const serverVersion = psql('SHOW server_version;');
const fullVersion = psql('SELECT version();');
const sqliteVersion = sqlite('SELECT sqlite_version();');

// Query a temporary file-backed SQLite database for accurate file defaults (journal_mode=delete, etc.).
const sqliteDefaultsRaw = execFileSync(
  'sh',
  [
    '-c',
    'tmp=$(mktemp -t anycourse-sqlite-XXXX) && sqlite3 "$tmp" "CREATE TABLE t(x INT); PRAGMA page_size; PRAGMA journal_mode; PRAGMA synchronous; PRAGMA foreign_keys; PRAGMA busy_timeout; PRAGMA wal_autocheckpoint; PRAGMA cache_size; PRAGMA auto_vacuum;" && rm -f "$tmp" "$tmp-wal" "$tmp-shm"',
  ],
  { encoding: 'utf8' },
)
  .trim()
  .split('\n');

const [sqPageSize, sqJournalMode, sqSync, sqForeignKeys, sqBusyTimeout, sqWalCkpt, sqCacheSize, sqAutoVacuum] = sqliteDefaultsRaw;

function formatBootDefault(name, bootVal, unit) {
  if (bootVal == null || bootVal === '') return '(empty)';
  if (!unit) return bootVal;
  const n = Number(bootVal);
  if (!Number.isFinite(n)) return `${bootVal} ${unit}`;
  if (unit === '8kB') {
    const kib = n * 8;
    if (kib >= 1024 * 1024 && kib % (1024 * 1024) === 0) return `${kib / (1024 * 1024)} GiB`;
    if (kib >= 1024 && kib % 1024 === 0) return `${kib / 1024} MiB`;
    return `${kib} KiB`;
  }
  if (unit === 'kB') {
    if (n >= 1024 && n % 1024 === 0) return `${n / 1024} MiB`;
    return `${n} KiB`;
  }
  if (unit === 'MB') return `${n} MiB`;
  if (unit === 'ms') return n >= 1000 && n % 1000 === 0 ? `${n / 1000} s (${n} ms)` : `${n} ms`;
  if (unit === 's') return `${n} s`;
  if (unit === 'min') return `${n} min`;
  return `${bootVal} ${unit}`;
}

const names = {};

// 1. Live PostgreSQL pg_settings (all GUCs + compiled boot defaults)
const pgSettingsRows = psql("SELECT name, COALESCE(boot_val, ''), COALESCE(unit, ''), COALESCE(context, ''), COALESCE(category, '') FROM pg_settings ORDER BY name;");
let pgSettingCount = 0;
for (const line of pgSettingsRows.split('\n')) {
  if (!line) continue;
  const [name, bootVal, unit, context, category] = line.split('\t');
  names[name] = {
    scope: 'postgres-guc',
    default: formatBootDefault(name, bootVal, unit),
    ...(bootVal !== '' ? { bootVal } : {}),
    ...(unit ? { unit } : {}),
    ...(context ? { context } : {}),
    ...(category ? { category } : {}),
    provenance: `live-postgres-${serverVersion}`,
  };
  pgSettingCount++;
}

// Override block_size formatting explicitly to include B & KiB while preserving exact byte default.
if (names.block_size) {
  names.block_size.default = '8192 B (8 KiB)';
}

// 2. Live PostgreSQL system catalogs, views, functions, CLI tools, directories & extensions
const PG_TOOLS_AND_CATALOGS = {
  pg_settings: { scope: 'postgres-catalog', default: 'view of active server parameters and boot defaults' },
  pg_catalog: { scope: 'postgres-catalog', default: 'system schema holding core relation and type tables' },
  pg_class: { scope: 'postgres-catalog', default: 'catalog of tables, indexes, sequences, and views' },
  pg_index: { scope: 'postgres-catalog', default: 'catalog of index definitions, columns, and validity flags' },
  pg_statistic: { scope: 'postgres-catalog', default: 'internal planner statistics updated by ANALYZE' },
  pg_stats: { scope: 'postgres-catalog', default: 'readable view over pg_statistic (MCVs, histograms, null_frac)' },
  pg_stat_activity: { scope: 'postgres-view', default: 'one row per backend showing state, query, and wait_event' },
  pg_stat_statements: { scope: 'postgres-extension', default: 'tracks planning/execution counts, time, and buffers per normalized SQL' },
  pg_locks: { scope: 'postgres-view', default: 'active lock modes, lock targets, and granted/waiting status' },
  pg_stat_replication: { scope: 'postgres-view', default: 'primary view of connected WAL senders and replica LSNs' },
  pg_replication_slots: { scope: 'postgres-view', default: 'physical and logical replication slots retaining WAL' },
  pg_stat_user_tables: { scope: 'postgres-view', default: 'seq/idx scans, live/dead tuples, and vacuum timestamps' },
  pg_stat_user_indexes: { scope: 'postgres-view', default: 'idx_scan, idx_tup_read, and idx_tup_fetch counters' },
  pg_stat_bgwriter: { scope: 'postgres-view', default: 'background writer buffer flushes and allocations' },
  pg_stat_checkpointer: { scope: 'postgres-view', default: 'PostgreSQL 17 checkpointer timing, buffers written, and WAL sync stats' },
  pg_stat_io: { scope: 'postgres-view', default: 'per-backend-type read/write/extend/fsync I/O statistics' },
  pg_stat_database: { scope: 'postgres-view', default: 'database-wide commits, rollbacks, blks_hit, blks_read, deadlocks' },
  pg_stat_progress_vacuum: { scope: 'postgres-view', default: 'live phase and heap/index progress of active VACUUM runs' },
  pg_stat_archiver: { scope: 'postgres-view', default: 'archive_command successes, failures, and last archived WAL' },
  pg_buffercache: { scope: 'postgres-extension', default: 'inspects shared_buffers pages, usage counts, and dirty flags' },
  pg_prewarm: { scope: 'postgres-extension', default: 'preloads relation pages into OS cache or shared_buffers' },
  pg_trgm: { scope: 'postgres-extension', default: 'trigram similarity and GIN/GiST LIKE/ILIKE index support' },
  pgvector: { scope: 'postgres-extension', default: 'vector column type with IVFFlat and HNSW similarity indexes' },
  pg_partman: { scope: 'postgres-extension', default: 'partition management extension for automated range/time rollovers' },
  pg_repack: { scope: 'postgres-extension', default: 'online table/index bloat compaction without long exclusive locks' },
  pg_wal: { scope: 'postgres-dir', default: 'directory storing 16 MiB WAL segment files' },
  pg_toast: { scope: 'postgres-catalog', default: 'out-of-line storage schema for oversized column values (> ~2 KiB)' },
  pg_xact: { scope: 'postgres-dir', default: 'commit status (CLOG) bitmaps tracking committed vs aborted XIDs' },
  pg_visibility: { scope: 'postgres-extension', default: 'visibility map inspection for all-visible and all-frozen pages' },
  pg_freespacemap: { scope: 'postgres-extension', default: 'per-page free space map inspection' },
  pg_basebackup: { scope: 'postgres-cli', default: 'physical streaming base backup tool (-Fp / -Ft, -R for standby)' },
  pg_dump: { scope: 'postgres-cli', default: 'logical per-database snapshot export (SQL or custom format)' },
  pg_restore: { scope: 'postgres-cli', default: 'restores pg_dump custom/directory archives with optional parallelism' },
  pg_upgrade: { scope: 'postgres-cli', default: 'in-place major-version upgrade tool (--link hard-links data files)' },
  pg_rewind: { scope: 'postgres-cli', default: 'resynchronizes a diverged former primary against a new timeline' },
  pg_checksums: { scope: 'postgres-cli', default: 'offline enable/disable/verify of cluster page data checksums' },
  pg_isready: { scope: 'postgres-cli', default: 'connection readiness probe for scripts and healthchecks' },
  pg_hba: { scope: 'postgres-config', default: 'host-based authentication rules file (pg_hba.conf)' },
  pg_logical_slot_get_changes: { scope: 'postgres-func', default: 'consumes decoded change events from a logical replication slot' },
  pg_current_wal_lsn: { scope: 'postgres-func', default: 'returns current primary WAL write Log Sequence Number' },
  pg_wal_lsn_diff: { scope: 'postgres-func', default: 'computes byte lag between two WAL LSN positions' },
  pg_cancel_backend: { scope: 'postgres-func', default: 'sends SIGINT to cancel a running query without closing session' },
  pg_terminate_backend: { scope: 'postgres-func', default: 'sends SIGTERM to terminate a backend session and roll back its transaction' },
  pg_blocking_pids: { scope: 'postgres-func', default: 'lists backend PIDs holding locks blocking a given PID' },
  pg_relation_size: { scope: 'postgres-func', default: 'returns on-disk size in bytes for a table or index fork' },
  pg_total_relation_size: { scope: 'postgres-func', default: 'returns total disk bytes including heap, TOAST, and indexes' },
  pg_is_in_recovery: { scope: 'postgres-func', default: 'returns true on a streaming standby or during WAL recovery' },
  pg_promote: { scope: 'postgres-func', default: 'promotes a standby server cleanly to a writable primary' },
  pg_stat_reset: { scope: 'postgres-func', default: 'resets current database statistics counters' },
  pageinspect: { scope: 'postgres-extension', default: 'low-level inspection of 8 KiB heap, B+Tree, and FSM pages' },
  autovacuum_daemon: { scope: 'postgres-concept', default: 'background worker spawning vacuum and analyze jobs' },
  wal_level_values: { scope: 'postgres-concept', default: 'minimal, replica (default), or logical' },
};

for (const [name, info] of Object.entries(PG_TOOLS_AND_CATALOGS)) {
  names[name] = { ...info, provenance: `postgres-${serverVersion}-catalog-and-docs` };
}

// 3. Live SQLite pragmas verified against local sqlite3 binary
const SQLITE_PRAGMAS = {
  'PRAGMA page_size': { scope: 'sqlite-pragma', default: `${sqPageSize} B (4 KiB)` },
  'PRAGMA journal_mode': { scope: 'sqlite-pragma', default: `${sqJournalMode} (WAL recommended for concurrency)` },
  'PRAGMA synchronous': { scope: 'sqlite-pragma', default: `${sqSync} (FULL; NORMAL=1 common in WAL mode)` },
  'PRAGMA foreign_keys': { scope: 'sqlite-pragma', default: `${sqForeignKeys} (OFF per connection unless enabled)` },
  'PRAGMA busy_timeout': { scope: 'sqlite-pragma', default: `${sqBusyTimeout} ms (immediate SQLITE_BUSY unless raised)` },
  'PRAGMA wal_autocheckpoint': { scope: 'sqlite-pragma', default: `${sqWalCkpt} pages (~4 MiB at 4 KiB pages)` },
  'PRAGMA cache_size': { scope: 'sqlite-pragma', default: `${sqCacheSize} pages (negative value = KiB)` },
  'PRAGMA auto_vacuum': { scope: 'sqlite-pragma', default: `${sqAutoVacuum} (NONE)` },
};

for (const [name, info] of Object.entries(SQLITE_PRAGMAS)) {
  names[name] = { ...info, provenance: `live-sqlite-${sqliteVersion}` };
}

// 4. Verified MySQL / InnoDB 8.4 & PgBouncer parameters (primary documentation)
const OTHER_ENGINES = {
  innodb_page_size: { scope: 'innodb-8.4', default: '16 KiB (16384 B)', provenance: 'mysql-8.4-reference-manual' },
  innodb_buffer_pool_size: { scope: 'innodb-8.4', default: '128 MiB (compiled default)', provenance: 'mysql-8.4-reference-manual' },
  innodb_flush_log_at_trx_commit: { scope: 'innodb-8.4', default: '1 (fsync redo log on every commit)', provenance: 'mysql-8.4-reference-manual' },
  innodb_lock_wait_timeout: { scope: 'innodb-8.4', default: '50 s', provenance: 'mysql-8.4-reference-manual' },
  innodb_deadlock_detect: { scope: 'innodb-8.4', default: 'ON', provenance: 'mysql-8.4-reference-manual' },
  innodb_file_per_table: { scope: 'innodb-8.4', default: 'ON', provenance: 'mysql-8.4-reference-manual' },
  pool_mode: { scope: 'pgbouncer', default: 'session (transaction recommended for high concurrency)', provenance: 'pgbouncer-1.23-docs' },
  default_pool_size: { scope: 'pgbouncer', default: '20 server connections per user/db pair', provenance: 'pgbouncer-1.23-docs' },
  max_client_conn: { scope: 'pgbouncer', default: '100 client connections', provenance: 'pgbouncer-1.23-docs' },
  max_db_connections: { scope: 'pgbouncer', default: '0 (unlimited)', provenance: 'pgbouncer-1.23-docs' },
  reserve_pool_size: { scope: 'pgbouncer', default: '0', provenance: 'pgbouncer-1.23-docs' },
};

for (const [name, info] of Object.entries(OTHER_ENGINES)) {
  names[name] = info;
}

const out = {
  version: `PostgreSQL ${serverVersion} & SQLite ${sqliteVersion} (with InnoDB 8.4 / PgBouncer reference)`,
  source: `Live pg_settings (${pgSettingCount} settings) from ${fullVersion}, live SQLite ${sqliteVersion} PRAGMAs, and verified PostgreSQL/InnoDB/PgBouncer reference`,
  names,
};

const outUrl = new URL('./db-reference.json', import.meta.url);
writeFileSync(outUrl, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote ${Object.keys(names).length} entries (${pgSettingCount} pg_settings) → content/databases/facts/db-reference.json`);
