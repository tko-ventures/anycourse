# Review: `k8s/daemonsets-jobs`

Reviewed `content/k8s/lessons/daemonsets-jobs.js` independently against Kubernetes 1.35 primary documentation (`kubectl explain` from the API server, `cron-jobs.md`, `job.md`, `daemonset.md`, the v1.33 "Job's Backoff Limit Per Index Goes GA" blog post), `content/k8s/facts/k8s-reference.json`, `notes/k8s/plan.md`, and a throwaway `rancher/k3s:v1.35.11-k3s1` container (started, used, and removed by this review).

## 1. Facts Verified & Errors Fixed

- **Verified in the lab (unchanged):**
  - DaemonSet `updateStrategy` defaults to `RollingUpdate` with `maxUnavailable: 1` and `maxSurge: 0`.
  - The DaemonSet controller injects `nodeAffinity.requiredDuringScheduling…matchFields metadata.name In [<node>]`, and kube-scheduler binds the Pod. The tolerations it adds automatically are `not-ready`, `unreachable`, `disk-/memory-/pid-pressure`, and `unschedulable`. It adds **no** control-plane toleration, so step 3's claim that you must add one is right.
  - Step 3 callout: `maxSurge: 1` with `maxUnavailable: 1` is rejected (`may not be set when maxUnavailable is non-zero`), and `0/0` is rejected too. A surge rollout with `hostPort` leaves the new Pod `Pending` (`didn't have free ports for the requested pod ports`). The callout is correct.
  - Job defaults are `backoffLimit: 6` and `completionMode: NonIndexed`. `backoffLimit: 1` gave `status.failed: 2` and then `Failed/BackoffLimitExceeded`, so `backoffLimit: 6` means 7 failed Pods. Step 6's panel and quiz 3 ("6 retries") are right. The backoff starts at 10 s, doubles, and is capped at 6 min (`job.md`).
  - CronJob defaults are `concurrencyPolicy: Allow`, `successfulJobsHistoryLimit: 3`, `failedJobsHistoryLimit: 1`, and no `timeZone`.
- **#9 (Forbid) error:** "Forbid **skips** the 03:00 tick" → "holds back the 03:00 tick … With no deadline set, the missed 03:00 run starts when 02:00 finishes, at 03:10". `startingDeadlineSeconds` is reworded from "cap late-start window" to "drop a missed tick that cannot start in time". In the diagram, `03:00 skipped / Forbid blocked` → `03:00 held / starts at 03:10`, the link label `skip` → `held`, and the panel line is updated. Evidence from a lab CronJob (`* * * * *`, Forbid, `sleep 90`, no deadline):
  ```
  slow-29940270  start 20:30:00  done 20:31:35
  slow-29940271  start 20:31:35  done 20:33:09   # 20:31 tick ran late, right after the first finished
  slow-29940273  start 20:33:09                  # 20:32 tick dropped; only the latest missed tick runs
  ```
  This matches the `cron-jobs.md` note that "when the previous Job run finishes, `.spec.startingDeadlineSeconds` is still taken into account and may result in a new Job run".
- **#7:** the Job sub `invoice-28901` → `invoice-29939160`. CronJob Jobs are named `<cronjob>-<scheduled time in minutes since epoch>`; the lab produced `slow-29940270`, and `Date.UTC(2026,11,4,2,0)/60000 = 29939160`. The box was widened from 144 to 150 to fit.
- **#5 callout:** "until cleaned up by `ttlSecondsAfterFinished`" implied automatic cleanup. It now reads: Pods stay until the Job is deleted, or until `ttlSecondsAfterFinished` expires *if you set it* (the field has no default).
- **#1:** "A Deployment schedules Pods by available capacity" → "A Deployment promises a Pod count, not one Pod per host". The default scheduler also scores spreading (system-default topology spread), so "by capacity" overstated it. The 2-on-node-1 skew is still possible and stays illustrative.

## 2. Learnability

- **#6 callout:** "A poison shard still loops up to six retries" → "`backoffLimit` counts failures across all Pods; Indexed Jobs can set `backoffLimitPerIndex` so a poison shard fails alone" (GA since v1.33; in the lab `kubectl explain job.spec.backoffLimitPerIndex` requires Indexed + `restartPolicy: Never`). The lesson now names the real fix instead of only restating the limit.
- **#9:** the Replace sentence is split into its own paragraph so the Forbid timing reads cleanly.
- Numbers recomputed: coverage 2/3 → 4/4 → 5/5; shards 3 + 2 + 1 = 6; 02:00 + 70 min = 03:10. Metrics, `changes`, and the diagrams agree on every step. The `next` callout matches `resources-qos`.

## 3. Quiz

- **Q4 correct option:** "Forbid so the new tick skips while one runs" → "Forbid so no new Job starts while one runs" (66 chars; the other options are 67/71). The `why` now says that the missed tick runs afterwards unless `startingDeadlineSeconds` has passed, and that history limits only prune finished Jobs (the tempting wrong option).
- Q1–Q3 are unchanged. Each has one defensible answer, and the answers sit at positions `[1, 0, 2, 1]`.

## 4. Open doubts

- At 390×844 the scene shows only its left part (CronJob plus the first boxes), with the fullscreen control available. This looks like the same engine behaviour as the other wide scenes, so it is not a lesson bug.
- #7 says "02:00 UTC daily". That assumes kube-controller-manager runs in UTC, and the callout qualifies it ("usually UTC").

## 5. Verification

```sh
npm run validate -- k8s/daemonsets-jobs   # 1 lessons checked, 10 steps · 0 errors · 0 warnings
npm run content -- k8s/daemonsets-jobs --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                      # 313 mentions of known names · 0 names not in k8s/facts/k8s-reference.json
```

Desktop shots of steps 1–10 and a phone shot (390×844) of step 9 were taken before the edits; steps 6, 7, and 9 were re-shot after. All went to a private /tmp dir that has since been deleted.
