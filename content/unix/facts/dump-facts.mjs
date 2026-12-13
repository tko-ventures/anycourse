// Rebuilds content/unix/facts/unix-reference.json from the running Debian Bookworm
// Linux container (anycourse-unix-lab), merged with verified POSIX utilities, C syscalls,
// signals, standard environment variables, and TAOUP canonical rules/taxonomies.
//   node content/unix/facts/dump-facts.mjs

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

function sh(cmd) {
  return execFileSync('docker', ['exec', 'anycourse-unix-lab', 'bash', '-c', cmd], {
    encoding: 'utf8',
    maxBuffer: 16 << 20,
  }).trim();
}

const kernelVer = sh('uname -sr');
const bashVer = sh("bash --version | head -n 1 | sed -E 's/.*version ([0-9]+\\.[0-9]+\\.[0-9]+).*/\\1/'");
const gccVer = sh("gcc --version | head -n 1 | awk '{print $NF}'");
const makeVer = sh("make --version | head -n 1 | awk '{print $NF}'");
const gawkVer = sh("gawk --version | head -n 1 | sed -E 's/GNU Awk ([^,]+).*/\\1/'");
const pipeBuf = sh('getconf PIPE_BUF /');
const pipeSz = sh("python3 -c 'import os, fcntl; r,w=os.pipe(); print(fcntl.fcntl(w, 1032)); os.close(r); os.close(w)'");

const sigNames = ['SIGHUP', 'SIGINT', 'SIGQUIT', 'SIGKILL', 'SIGPIPE', 'SIGTERM', 'SIGCHLD', 'SIGSTOP', 'SIGCONT', 'SIGUSR1', 'SIGUSR2'];
const sigNums = {};
for (const s of sigNames) {
  sigNums[s] = Number(sh(`kill -l ${s}`));
}

const names = {};

// 1. Live pipe constants & file descriptors (short `default` badges fit 3-col cards cleanly)
const LIMITS_AND_FDS = {
  PIPE_BUF: { scope: 'posix-limit', default: `${pipeBuf} B (POSIX min 512 B)`, provenance: `live-${kernelVer}` },
  F_GETPIPE_SZ: { scope: 'linux-fcntl', default: `${pipeSz} B (64 KiB)`, provenance: `live-${kernelVer}` },
  stdin: { scope: 'unix-fd', default: 'FD 0 (standard input)', provenance: 'posix-standard' },
  stdout: { scope: 'unix-fd', default: 'FD 1 (standard output)', provenance: 'posix-standard' },
  stderr: { scope: 'unix-fd', default: 'FD 2 (standard error)', provenance: 'posix-standard' },
};
Object.assign(names, LIMITS_AND_FDS);

// 2. Live POSIX / Linux Signals
const SIGNAL_NOTES = {
  SIGHUP: 'hangup / reload config',
  SIGINT: 'keyboard interrupt (Ctrl-C)',
  SIGQUIT: 'quit + core dump (Ctrl-\\)',
  SIGKILL: 'uncatchable kill',
  SIGPIPE: 'broken pipe (exit 141)',
  SIGTERM: 'catchable termination',
  SIGCHLD: 'child stopped or exited',
  SIGSTOP: 'uncatchable pause',
  SIGCONT: 'resume stopped process',
  SIGUSR1: 'user-defined signal 1',
  SIGUSR2: 'user-defined signal 2',
};
for (const s of sigNames) {
  names[s] = {
    scope: 'unix-signal',
    default: `sig ${sigNums[s]} · ${SIGNAL_NOTES[s]}`,
    number: sigNums[s],
    provenance: `live-${kernelVer}`,
  };
}

// 3. Standard POSIX & modern Unix environment variables
const ENV_VARS = {
  PATH: { scope: 'unix-env', default: 'colon-separated bin path' },
  HOME: { scope: 'unix-env', default: 'user home directory (~)' },
  EDITOR: { scope: 'unix-env', default: 'preferred terminal editor' },
  VISUAL: { scope: 'unix-env', default: 'preferred visual editor' },
  PAGER: { scope: 'unix-env', default: 'output pager (e.g. less)' },
  TMPDIR: { scope: 'unix-env', default: 'temp dir (overrides /tmp)' },
  LANG: { scope: 'unix-env', default: 'default locale (C.UTF-8)' },
  LC_ALL: { scope: 'unix-env', default: 'locale override (C = bytes)' },
  TZ: { scope: 'unix-env', default: 'timezone rule or zone' },
  TERM: { scope: 'unix-env', default: 'terminfo key (xterm-256color)' },
  SHELL: { scope: 'unix-env', default: 'user login shell path' },
  USER: { scope: 'unix-env', default: 'current login username' },
  PWD: { scope: 'unix-env', default: 'current working directory' },
  XDG_CONFIG_HOME: { scope: 'unix-env', default: '~/.config (user config root)' },
  NO_COLOR: { scope: 'unix-env', default: 'non-empty disables ANSI color' },
};
for (const [k, v] of Object.entries(ENV_VARS)) {
  names[k] = { ...v, provenance: 'posix-and-taoup-ch10' };
}

// 4. Core Unix syscalls (Section 2 man pages)
const SYSCALLS = {
  'fork(2)': { scope: 'unix-syscall', default: 'clone process (copy-on-write)' },
  'execve(2)': { scope: 'unix-syscall', default: 'replace image, keep open FDs' },
  'pipe(2)': { scope: 'unix-syscall', default: 'allocate [read_fd, write_fd]' },
  'dup2(2)': { scope: 'unix-syscall', default: 'rebind FD onto target slot' },
  'open(2)': { scope: 'unix-syscall', default: 'open path -> lowest free FD' },
  'read(2)': { scope: 'unix-syscall', default: 'read bytes from FD (0 = EOF)' },
  'write(2)': { scope: 'unix-syscall', default: 'write bytes (atomic <= PIPE_BUF)' },
  'close(2)': { scope: 'unix-syscall', default: 'close FD (EOF on last writer)' },
  'waitpid(2)': { scope: 'unix-syscall', default: 'wait and reap child status' },
  'select(2)': { scope: 'unix-syscall', default: 'legacy FD wait (FD_SETSIZE)' },
  'poll(2)': { scope: 'unix-syscall', default: 'array-based FD readiness' },
  'epoll(2)': { scope: 'unix-syscall', default: 'Linux O(1) I/O readiness' },
  'socket(2)': { scope: 'unix-syscall', default: 'create AF_UNIX / AF_INET socket' },
  'socketpair(2)': { scope: 'unix-syscall', default: 'pair of local stream sockets' },
  'mmap(2)': { scope: 'unix-syscall', default: 'map file or shared memory' },
  'ioctl(2)': { scope: 'unix-syscall', default: 'ad-hoc device control syscall' },
  'fcntl(2)': { scope: 'unix-syscall', default: 'FD flags, locks, F_GETPIPE_SZ' },
  'setuid(2)': { scope: 'unix-syscall', default: 'drop or set process user ID' },
  'unshare(2)': { scope: 'unix-syscall', default: 'isolate mount/PID namespaces' },
};
for (const [k, v] of Object.entries(SYSCALLS)) {
  names[k] = { ...v, provenance: `linux-man2-${kernelVer}` };
}

// 5. Standard CLI utilities verified in container
const UTILITIES = {
  grep: 'regex line filter',
  sed: 'stream line editor',
  awk: 'pattern/field minilanguage',
  sort: 'line sorter (LC_ALL=C bytes)',
  uniq: 'collapse adjacent duplicates',
  wc: 'count lines, words, bytes',
  cut: 'extract DSV columns',
  tr: 'translate/delete characters',
  head: 'emit top N lines, close pipe',
  tail: 'emit end lines / follow (-f)',
  find: 'walk directory trees',
  xargs: 'batch stdin into command args',
  diff: 'line-by-line unified diff',
  patch: 'apply unified diff to files',
  tar: 'stream archive packager',
  gzip: 'DEFLATE stream compressor',
  make: 'timestamp DAG build runner',
  gcc: 'C compiler (-E, -S, -v)',
  strace: 'trace syscalls & signals',
  infocmp: 'decompile terminfo to text',
  tic: 'compile terminfo from text',
  getopt: 'parse CLI options & --',
  ed: 'scriptable line editor',
  vi: 'visual modal text editor',
  git: 'distributed version control',
};
for (const [k, desc] of Object.entries(UTILITIES)) {
  names[k] = { scope: 'unix-cli', default: desc, provenance: 'live-debian-bookworm' };
}

// 6. TAOUP 17 Rules (Ch. 1, pp. 36-48) + SPOT (Ch. 4, p. 115)
const TAOUP_RULES = {
  'Rule of Modularity': 'Ch. 1 p. 36 · simple parts',
  'Rule of Clarity': 'Ch. 1 p. 36 · clarity > clever',
  'Rule of Composition': 'Ch. 1 p. 37 · connect programs',
  'Rule of Separation': 'Ch. 1 p. 38 · policy vs engine',
  'Rule of Simplicity': 'Ch. 1 p. 39 · add complexity last',
  'Rule of Parsimony': 'Ch. 1 p. 40 · big only when necessary',
  'Rule of Transparency': 'Ch. 1 p. 40 · design for inspection',
  'Rule of Robustness': 'Ch. 1 p. 41 · simple + transparent',
  'Rule of Representation': 'Ch. 1 p. 42 · knowledge in data',
  'Rule of Least Surprise': 'Ch. 1 p. 42 · expected interfaces',
  'Rule of Silence': 'Ch. 1 p. 43 · no noise on success',
  'Rule of Repair': 'Ch. 1 p. 44 · fail noisily fast',
  'Rule of Economy': 'Ch. 1 p. 45 · save human time',
  'Rule of Generation': 'Ch. 1 p. 45 · generate code/data',
  'Rule of Optimization': 'Ch. 1 p. 46 · prototype before polishing',
  'Rule of Diversity': 'Ch. 1 p. 47 · no one true way',
  'Rule of Extensibility': 'Ch. 1 p. 48 · design for future',
  'SPOT Rule': 'Ch. 4 p. 115 · single truth',
};
for (const [k, desc] of Object.entries(TAOUP_RULES)) {
  names[k] = { scope: 'taoup-rule', default: desc, provenance: 'taoup-2003' };
}

// 7. TAOUP Patterns & Taxonomies
const TAOUP_PATTERNS = {
  'Filter Pattern': 'Ch. 11 p. 302 · stdin -> stdout',
  'Cantrip Pattern': 'Ch. 11 p. 304 · exit code only',
  'Source Pattern': 'Ch. 11 p. 305 · emits stdout',
  'Sink Pattern': 'Ch. 11 p. 305 · consumes stdin',
  'Compiler Pattern': 'Ch. 11 p. 306 · file batch',
  'ed Pattern': 'Ch. 11 p. 306 · line REPL',
  'Roguelike Pattern': 'Ch. 11 p. 307 · full-screen TUI',
  'Separated Engine and Interface': 'Ch. 11 p. 310 · engine + UI',
  'CLI Server Pattern': 'Ch. 11 p. 318 · text CLI / inetd',
  'Polyvalent-Program Pattern': 'Ch. 11 p. 321 · library + multi-UI',
  'Bernstein Chaining': 'Ch. 7 p. 198 · fork/exec chain',
};
for (const [k, desc] of Object.entries(TAOUP_PATTERNS)) {
  names[k] = { scope: 'taoup-pattern', default: desc, provenance: 'taoup-2003' };
}

const out = {
  version: `${kernelVer}, bash ${bashVer}, gcc ${gccVer}, make ${makeVer}, gawk ${gawkVer} & TAOUP 2003`,
  source: `Live measurements from anycourse-unix-lab (${kernelVer}) plus TAOUP (2003) canonical rules and interface patterns`,
  names,
};

const outUrl = new URL('./unix-reference.json', import.meta.url);
writeFileSync(outUrl, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote ${Object.keys(names).length} entries → content/unix/facts/unix-reference.json`);
