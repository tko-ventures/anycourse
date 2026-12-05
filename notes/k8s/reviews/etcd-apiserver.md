# Review: `k8s/etcd-apiserver`

Reviewed `content/k8s/lessons/etcd-apiserver.js` against kubernetes/website `main` (`flow-control.md`,
`api-concepts.md`, feature gate `ConsistentListFromCache.md`), etcd.io v3.6 (`dev-guide/limit`,
`op-guide/maintenance`), `content/k8s/facts/k8s-reference.json`, the writer's notes
(`notes/k8s/etcd-apiserver.md`) and two own labs: k3s `v1.35.11-k3s1` with `--cluster-init`
(container `rv-etcd-k3s`, 127.0.0.1:26643) and a single `quay.io/coreos/etcd:v3.6.6` (`rv-etcd-q`).
Both containers, the network and the pulled etcd image were removed afterwards.

## 1. Errors fixed

- **#6 arithmetic:** `about 175 MB a second` / card `30 × 6 MB ≈ 175 MB/s` → `about 180 MB` / `≈ 180 MB/s`.
  175 was the MiB figure (3000 × 2048 × 30 / 2^20 = 175.8) mixed with MB per LIST (6.14 MB × 30 = 184 MB).
- **#6 version:** `Since v1.34, such consistent LISTs are served from…memory` → `Since v1.31 (GA in v1.34)`.
  Feature gate `ConsistentListFromCache`: alpha 1.28–1.30, beta on by default 1.31–1.33, GA 1.34.
- **#8 framing and behaviour:** the step read as current behaviour although APF is on by default.
  Now: `Picture kube-apiserver before APF. Its only guard was two global caps…`; card title
  `No isolation` → `Without APF (illustrative)`. Also `reads … wait behind it. Once the slots are full,
  requests are refused with 429` → reads `get 429 Too Many Requests and must retry`: the old max-inflight
  filter has no queue, excess requests are rejected at once (flow-control.md; watches are not counted
  against `--max-requests-inflight`). Matching edits: changes `kubelet reads wait` → `kubelet reads get 429`,
  kubelets sub and link label `wait` → `429`, card line `…kubelets wait` → `…kubelets: 429`.
- **#10 lab count:** `rewritten 33 times` / `put #34` / `33 revisions` → `about 30 times` / `next put` /
  `~30 revisions`. My rerun (300 000 random bytes base64 = 400 000 B, 16 MiB quota) failed on put #32;
  the exact count depends on bbolt page allocation, so the lesson no longer pins it.

## 2. Learnability edits

- **#5:** resourceVersion is now `today the etcd revision of its last change, though clients must treat it
  as opaque` (api-concepts says resourceVersion is opaque), keeping the lab mod_revision = rv observation.
- **#7 card:** showed `MODIFIED rv 647` then `661` while the lab stream had 647, 651, 657, 661; now
  `rv 647, 651, 657` so the "lab:" card is not a silent subset.

## 3. Verified, unchanged

- **system:masters → exempt (#9 callout, quiz 4):** lab `kubectl get flowschema exempt` → level `exempt`,
  subjects only group `system:masters`; `probes` → `exempt` only for GET `/healthz`,`/readyz`,`/livez`.
  `prioritylevelconfiguration exempt` → `type: Exempt`, NCS 0. Docs: exempt requests "will always be
  dispatched immediately". k3s admin: `kubectl auth whoami` → groups `[system:masters system:authenticated]`.
  Quiz 4's "APF does limit … watches" matches the docs ("APF does apply to watch requests").
- **Nominal seats (#9 card):** metric `apiserver_flowcontrol_nominal_limit_seats` → node-high 98,
  workload-high 98, workload-low 245, global-default 49 (plus system 74, leader-election 25, catch-all 13;
  sum 602). Recomputed: ceil(600 × NCS / 245) gives the same numbers. 8 levels incl. exempt.
  FlowSchemas: kube-controller-manager / kube-scheduler / kube-system-service-accounts → workload-high,
  service-accounts → workload-low, system-node-high → node-high, system-nodes → system.
- **Quota (#10, #11):** etcd.io limit: "default storage size limit is 2 GiB … 8 GiB is a suggested maximum
  size". k3s log `"quota-backend-bytes":2147483648`, `"etcd-version":"3.6.14"`.
- **NOSPACE recovery (#10, #11, quiz 5):** lab: `alarm:NOSPACE`, get still answers; compact 34 + defrag:
  dbSize 16 445 440 → 421 888 B; alarm still listed and put still fails after defrag; `alarm disarm` → put OK.
- **Quorum (#3, #4, quiz 1):** `node -e` floor(n/2)+1 for n = 1…7 → 1,2,2,3,3,4,4; tolerated 0,0,1,1,2,2,3.
- **#6 numbers:** 60 / 2 = 30 LISTs/s; 3000 × 2 KiB = 6.14 MB. Marked illustrative.
- **Bookmarks / 410 (#7, quiz 3):** api-concepts: bookmarks carry only a resourceVersion, need
  `allowWatchBookmarks=true`; etcd3 clusters keep ~5 minutes of changes; too-old rv → `410 Gone`, re-LIST.
  Note the watch cache's own window can return 410 sooner; "about 5 minutes" follows the docs.

## 4. Quiz

No changes. Answers at positions [1, 0, 2, 1, 1]; each has one defensible answer; `why`s correct.

## 5. Verification

```sh
npm run validate -- k8s/etcd-apiserver   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/etcd-apiserver --all   # 0 likely mistakes (!) · 0 to review (·)
```

Shots: desktop all 12 steps (read 6, 7, 8, 9, 10 closely: the edited and busiest), phone 390×844 step 8;
no overlaps; all deleted.

## Open doubts

- Step 9 metric keeps `Full LISTs 500/s` under APF; in reality workload-low queuing (and LIST seat cost up
  to 10) would throttle the job below that. Illustrative, left as is.
- Exact compaction interval inside k3s was not read from the apiserver args (default 5m per the reference).
