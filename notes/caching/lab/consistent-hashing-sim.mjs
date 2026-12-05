// Fraction of keys moved, and load spread: mod-N vs hash ring (with/without virtual nodes).
import { createHash } from 'node:crypto';
const h32 = (s) => createHash('md5').update(s).digest().readUInt32BE(0);
const KEYS = 100000;
const keys = Array.from({ length: KEYS }, (_, i) => `product:${i}`);
const kh = keys.map(h32);

const modOwner = (n) => kh.map((h) => h % n);
function ring(servers, v, salt) {
  const pts = [];
  for (const s of servers) for (let i = 0; i < v; i++) pts.push([h32(`${salt}-${s}-${i}`), s]);
  pts.sort((a, b) => a[0] - b[0]);
  const hs = pts.map((p) => p[0]);
  return kh.map((h) => { // first point >= h, wrap
    let lo = 0, hi = hs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (hs[m] >= h) hi = m; else lo = m + 1; }
    return pts[lo % pts.length][1];
  });
}
const moved = (a, b) => a.reduce((n, x, i) => n + (x !== b[i]), 0) / a.length;
const shares = (own, servers) => { const c = Object.fromEntries(servers.map((s) => [s, 0])); own.forEach((s) => c[s]++); return servers.map((s) => c[s] / own.length); };
const pct = (x) => (100 * x).toFixed(1) + '%';
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

console.log('== mod N ==');
for (const [a, b] of [[3, 4], [4, 3], [4, 5], [10, 11], [10, 9]]) console.log(`mod ${a} -> mod ${b}: moved ${pct(moved(modOwner(a), modOwner(b)))}  (N/(N+1) or (N-1)/N = ${pct(Math.max(a, b) === b ? a / b : b / a)})`);
console.log('mod 3 shares', shares(modOwner(3), [0, 1, 2]).map(pct).join(' '));

const S3 = ['cache-1', 'cache-2', 'cache-3'], S4 = [...S3, 'cache-4'];
for (const v of [1, 10, 100, 160, 1000]) {
  const T = 200; const addM = [], remM = [], max4 = [], min4 = [], recv = [];
  for (let t = 0; t < T; t++) {
    const salt = `run${t}`;
    const r3 = ring(S3, v, salt), r4 = ring(S4, v, salt);
    addM.push(moved(r3, r4));
    const sh = shares(r4, S4); max4.push(Math.max(...sh)); min4.push(Math.min(...sh));
    // remove cache-2 from 4: where do its keys go?
    const r4m = ring(S4.filter((s) => s !== 'cache-2'), v, salt);
    remM.push(moved(r4, r4m));
    const dest = {}; r4.forEach((s, i) => { if (s === 'cache-2') dest[r4m[i]] = (dest[r4m[i]] || 0) + 1; });
    const tot = Object.values(dest).reduce((x, y) => x + y, 0);
    recv.push(Math.max(...Object.values(dest)) / tot);
  }
  console.log(`== ring, ${v} point(s) per server, ${T} random layouts ==`);
  console.log(`  add 4th to 3: moved mean ${pct(mean(addM))} median ${pct(median(addM))} min ${pct(Math.min(...addM))} max ${pct(Math.max(...addM))}`);
  console.log(`  remove 1 of 4: moved mean ${pct(mean(remM))} median ${pct(median(remM))}`);
  console.log(`  4 servers: busiest share mean ${pct(mean(max4))} median ${pct(median(max4))} worst ${pct(Math.max(...max4))}; smallest share mean ${pct(mean(min4))}`);
  console.log(`  removed server's keys: biggest single receiver gets mean ${pct(mean(recv))}`);
}
