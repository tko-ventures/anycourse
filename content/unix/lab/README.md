# The Unix Local Lab

Private local **Debian Bookworm (`Linux 6.10.14-linuxkit`)** container (`anycourse-unix-lab`) for empirically verifying POSIX limits, signals, pipes, streaming memory, syscall locality, compiler transparency, lossless `terminfo` round-trips, incremental `make` DAGs, and Linux mount namespaces without touching host state.

```sh
docker compose -f content/unix/lab/docker-compose.yml up -d --build --wait
docker cp content/unix/lab/run-experiments.sh anycourse-unix-lab:/tmp/run-experiments.sh
docker exec anycourse-unix-lab bash /tmp/run-experiments.sh
```

Clean up when done:

```sh
docker compose -f content/unix/lab/docker-compose.yml down -v
```

## Ground Truth & Provenance

`content/unix/facts/unix-reference.json` backs `npm run facts -- unix` and the Cheatsheet (`content/unix/pages/cheatsheet.js`). Rebuild it from the running container:

```sh
node content/unix/facts/dump-facts.mjs
npm run facts -- unix
```

## Experiments Verified on `Linux 6.10.14-linuxkit` (`bash 5.2.15`, `gcc 12.2.0`, `GNU Make 4.3`, `gawk 5.2.1`)

| Claim | Command & Observed Output |
| --- | --- |
| Linux `PIPE_BUF` atomic pipe write limit is `4096` bytes and default pipe ring buffer capacity (`F_GETPIPE_SZ`) is `65536` bytes (`64 KiB`) | `getconf PIPE_BUF /` → `4096`; `fcntl(w, 1032)` → `65536` |
| `SIGPIPE` is signal `13`, causing standard shells to report upstream exit code `141` (`128 + 13`) when downstream closes early | `kill -l SIGPIPE` → `13`; `yes \| head -n 1 >/dev/null; echo "${PIPESTATUS[0]}"` → `141` |
| Streaming pipe holds ~`2.9 MiB` RSS across a `27 MiB` text file vs ~`155 MiB` RSS for load-all (`splitlines()`) across 3 runs (median reported) | `grep -F alpha \| awk` → `RSS_KB=2984`, `elapsed=0.22` (runs: `2984`, `2984`, `2996` KB); Python `read().splitlines()` → `RSS_KB=158572`, `elapsed=0.25` (runs: `158344`, `158572`, `161348` KB) |
| Buffering I/O eliminates syscall nonlocality (`strace -e trace=read -c` over a `256 KiB` file) | `block_size=1`: `262146` `read` calls (`3.301456 s` traced); `block_size=4096`: `66` calls (`0.000878 s`); `block_size=65536`: `6` calls (`0.000134 s`) |
| `gcc` exposes intermediate stages transparently (`-E` preprocessor, `-S` assembly, `-v` sub-commands) | `gcc -E` → `744` lines; `gcc -S` → ARM64 `.s` text; `gcc -v` prints exact `cc1` and `collect2` invocations |
| `infocmp` and `tic` provide a lossless text round-trip for binary `terminfo` entries | `infocmp xterm-256color > xterm.src` (textual capabilities) → `tic -o /tmp/ti xterm.src` → `1` compiled entry |
| `make` skips unaffected targets when only one dependency changes | Initial build runs `a.c`, `b.c`, `main.c`, link; after `touch defs.h`, `make` runs only `gcc -c a.c` and `gcc -o app a.o b.o main.o` |
| Standard FDs open as `0` (`stdin`), `1` (`stdout`), `2` (`stderr`); `--` ends CLI option parsing | `ls -l /proc/self/fd` → `0`, `1`, `2`, `3`; `getopt.gnu_getopt(['-v', '--', '-literal-file'], 'v')` → `opts=[('-v', '')], args=['-literal-file']` |
| Linux `unshare --mount` gives a process private mount namespaces (Plan 9 lineage) | `unshare --mount ... mount -t tmpfs tmpfs /tmp/ns_mnt` → `isolated_tmpfs_mounted=yes` in `/proc/self/mountinfo` |
