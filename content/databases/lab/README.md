# The Databases Local Lab

Private local **PostgreSQL 17.12** primary + streaming physical standby cluster (`postgres:17-alpine`) alongside local **SQLite 3.51.0** for empirically verifying pages, WAL, query plans, locks, MVCC, vacuum, replication, and default settings without touching external infrastructure.

```sh
docker compose -f content/databases/lab/docker-compose.yml up -d --wait
docker exec anycourse-db-lab-primary psql -U meridian -d meridian_pay -c "SELECT version();"
docker exec anycourse-db-lab-standby psql -U meridian -d meridian_pay -c "SELECT pg_is_in_recovery(), count(*) FROM transactions;"
```

Ports bind strictly to loopback:
- Primary (`anycourse-db-lab-primary`): `127.0.0.1:15432`
- Standby (`anycourse-db-lab-standby`): `127.0.0.1:15433`

Clean up when done:

```sh
docker compose -f content/databases/lab/docker-compose.yml down -v
```

## Ground Truth & Provenance

`content/databases/facts/db-reference.json` backs `npm run facts -- databases` and the Cheatsheet (`content/databases/pages/cheatsheet.js`). Rebuild it from the running PostgreSQL 17 container and local `sqlite3` binary:

```sh
node content/databases/facts/dump-facts.mjs
npm run facts -- databases
```

## Experiments Verified on PostgreSQL 17.12 & SQLite 3.51.0

| Claim | Command & Observed Output |
| --- | --- |
| PostgreSQL 17 default page size is `8192` bytes (`8 KiB`) and `data_checksums` boot default is `off` (enabled explicitly via `--data-checksums`) | `SHOW block_size;` → `8192`; `SELECT boot_val FROM pg_settings WHERE name = 'data_checksums';` → `off` |
| Slotted page header starts at 24 bytes; 6 tuples add 24 bytes of 4-byte line pointers (`lower = 48`), while tuples grow backward (`upper = 7808`) | `SELECT lower, upper, special, pagesize, version FROM page_header(get_raw_page('accounts', 0));` → `lower=48, upper=7808, special=8192, pagesize=8192, version=4` |
| Default `deadlock_timeout` is `1 s`, `synchronous_commit` is `on`, `full_page_writes` is `on`, isolation is `read committed`, and `autovacuum_freeze_max_age` is `200000000` | `SHOW deadlock_timeout;` → `1s`; `SHOW synchronous_commit;` → `on`; `SHOW full_page_writes;` → `on`; `SHOW default_transaction_isolation;` → `read committed`; `SHOW autovacuum_freeze_max_age;` → `200000000` |
| Default memory & planner knobs: `shared_buffers = 128 MB`, `work_mem = 4 MB`, `max_connections = 100`, `random_page_cost = 4`, `seq_page_cost = 1`, `default_statistics_target = 100` | Queried from `pg_settings` (`boot_val` + `unit`) on `PostgreSQL 17.12` |
| Index-Only Scan avoids heap fetches once `VACUUM` marks pages all-visible in the visibility map | `VACUUM ANALYZE transactions; EXPLAIN (ANALYZE, BUFFERS) SELECT merchant_id, created_at FROM transactions WHERE merchant_id = 1 ORDER BY created_at DESC LIMIT 20;` → `Heap Fetches: 0`, `Buffers: shared hit=4 read=2`, `Execution Time: 0.074 ms` |
| Streaming physical replication sends WAL continuously to standby (`pg_is_in_recovery() = t`) | `SELECT state, sync_state, sent_lsn, replay_lsn FROM pg_stat_replication;` → `streaming | async | 0/3000000 | 0/3000000`; standby `tx_count = 5000` |
| SQLite 3.51.0 defaults: 4 KiB page (`4096`), `delete` journal mode on files, `synchronous = 2` (`FULL`), `foreign_keys = 0` (`OFF`), `busy_timeout = 0`, `wal_autocheckpoint = 1000` pages | `sqlite3 test.db "PRAGMA page_size; PRAGMA journal_mode; PRAGMA synchronous; PRAGMA foreign_keys; PRAGMA busy_timeout; PRAGMA wal_autocheckpoint;"` → `4096 / delete / 2 / 0 / 0 / 1000` |
