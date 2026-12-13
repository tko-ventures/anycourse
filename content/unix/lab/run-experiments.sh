#!/usr/bin/env bash
set -euo pipefail

TMP=$(mktemp -d /tmp/anycourse-unix-exp-XXXXXX)
trap 'rm -rf "$TMP"' EXIT

echo "=== Environment ==="
uname -sr
bash --version | head -n 1
gcc --version | head -n 1
make --version | head -n 1
gawk --version | head -n 1

echo ""
echo "=== 1. PIPE_BUF & Default Pipe Capacity (F_GETPIPE_SZ) ==="
echo "PIPE_BUF: $(getconf PIPE_BUF /)"
python3 - <<'PY'
import os, fcntl
F_GETPIPE_SZ = 1032
r, w = os.pipe()
print("F_GETPIPE_SZ:", fcntl.fcntl(w, F_GETPIPE_SZ))
os.close(r); os.close(w)
PY

echo ""
echo "=== 2. SIGPIPE Signal & Shell Exit Code ==="
kill -l SIGPIPE || true
bash -c 'yes | head -n 1 >/dev/null; echo "PIPESTATUS[0]=${PIPESTATUS[0]}"'

echo ""
echo "=== 3. Streaming Pipeline RSS vs Load-All RSS (32 MiB input) ==="
python3 - <<PY
with open("$TMP/stream.txt", "w") as f:
    line = "alpha\t100\tpressroom\n" * 100
    for _ in range(14000):
        f.write(line)
PY
ls -lh "$TMP/stream.txt"
for run in 1 2 3; do
  echo "-- Run $run --"
  /usr/bin/time -f "stream-pipe RSS_KB=%M elapsed=%e" bash -c "grep -F alpha '$TMP/stream.txt' | awk '{s+=\$2} END{print s}' >/dev/null" 2>&1
  /usr/bin/time -f "load-all    RSS_KB=%M elapsed=%e" bash -c "python3 -c \"data=open('$TMP/stream.txt').read().splitlines(); print(sum(int(l.split('\t')[1]) for l in data if 'alpha' in l))\" >/dev/null" 2>&1
done

echo ""
echo "=== 4. Syscall Locality: 1-byte vs 4096-byte vs 65536-byte reads (256 KiB file) ==="
head -c 262144 /dev/zero > "$TMP/blob.bin"
cat <<'EOF' > "$TMP/read_bench.c"
#include <fcntl.h>
#include <stdlib.h>
#include <unistd.h>
int main(int argc, char **argv) {
    int bs = atoi(argv[1]);
    char *buf = malloc((size_t)bs);
    int fd = open(argv[2], O_RDONLY);
    while (read(fd, buf, (size_t)bs) > 0) {}
    close(fd);
    free(buf);
    return 0;
}
EOF
gcc -O2 "$TMP/read_bench.c" -o "$TMP/read_bench"
for bs in 1 4096 65536; do
  echo "-- block_size=$bs --"
  strace -e trace=read -c "$TMP/read_bench" "$bs" "$TMP/blob.bin" 2>&1 | tail -n 5
done

echo ""
echo "=== 5. GCC Transparency (-v, -E, -S) ==="
cat <<'EOF' > "$TMP/hello.c"
#include <stdio.h>
int main(void) { puts("pressroom"); return 0; }
EOF
gcc -E "$TMP/hello.c" | wc -l | awk '{print "preprocessed_lines=" $1}'
gcc -S "$TMP/hello.c" -o "$TMP/hello.s" && head -n 8 "$TMP/hello.s"
gcc -v "$TMP/hello.c" -o "$TMP/hello" 2>&1 | grep -E "cc1|collect2" | head -n 2

echo ""
echo "=== 6. Terminfo Lossless Textualizer (infocmp / tic) ==="
infocmp -x xterm-256color > "$TMP/xterm.src"
head -n 4 "$TMP/xterm.src"
tic -x -o "$TMP/ti" "$TMP/xterm.src"
find "$TMP/ti" -type f | wc -l | awk '{print "compiled_terminfo_files=" $1}'

echo ""
echo "=== 7. Make Incremental DAG Rebuild ==="
mkdir -p "$TMP/mk"
cat <<'EOF' > "$TMP/mk/defs.h"
#define VER 1
EOF
cat <<'EOF' > "$TMP/mk/a.c"
#include "defs.h"
int fa(void) { return VER; }
EOF
cat <<'EOF' > "$TMP/mk/b.c"
int fb(void) { return 42; }
EOF
cat <<'EOF' > "$TMP/mk/main.c"
int fa(void); int fb(void);
int main(void) { return fa() + fb() - 43; }
EOF
cat <<'EOF' > "$TMP/mk/Makefile"
app: a.o b.o main.o
	gcc -o $@ $^
a.o: a.c defs.h
	gcc -c $<
b.o: b.c
	gcc -c $<
main.o: main.c
	gcc -c $<
EOF
make -C "$TMP/mk"
sleep 1
touch "$TMP/mk/defs.h"
echo "-- after touching defs.h (b.c and main.c skipped) --"
make -C "$TMP/mk"

echo ""
echo "=== 8. Standard FDs (0, 1, 2) & POSIX getopt -- ==="
ls -l /proc/self/fd
python3 - <<'PY'
import getopt
opts, args = getopt.gnu_getopt(["-v", "--", "-literal-file"], "v")
print("getopt:", opts, "args:", args)
PY

echo ""
echo "=== 9. Linux Mount Namespace (Plan 9 private namespace lineage) ==="
unshare --mount bash -c 'mkdir -p /tmp/ns_mnt && mount -t tmpfs tmpfs /tmp/ns_mnt && echo "isolated_tmpfs_mounted=yes" && grep ns_mnt /proc/self/mountinfo | head -n 1' || echo "unshare requires CAP_SYS_ADMIN"
grep -q ns_mnt /proc/self/mountinfo && echo "host_sees_ns_mnt=yes" || echo "host_sees_ns_mnt=no"
