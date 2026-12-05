# Review: `k8s/when-not-k8s`

Reviewed `content/k8s/lessons/when-not-k8s.js` independently on 2026-12-05 against provider docs and pricing pages, kubernetes.io, local Docker experiments, `content/k8s/subject.js`, `why-k8s.js`, `design-saas-platform.js`, `docs/REVIEW.md` and `docs/AUTHORING.md`.

## 1. Facts & Arithmetic Verified

- **EKS (docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html):** standard support "for the first 14 months", then extended support for 12 months; "Extended support is enabled by default" (upgrade policy `EXTENDED`), so step 2's "moves to extended support" is right. $0.10 / $0.60 per cluster-hour are the published standard / extended rates (pricing page is JS-rendered; not re-scraped).
- **GKE (cloud.google.com/kubernetes-engine/pricing, curl):** "$74.40 in monthly credits per billing account, which is equivalent to one free Autopilot or zonal Standard cluster per month"; fee $0.10/hour per cluster. Step 10 fee 0 is right for Harbor Shop's single cluster.
- **App Runner / ECS Express Mode:** App Runner closed to new customers April 30, 2026, existing customers unaffected; AWS points to ECS Express Mode (App Runner availability-change page, release notes). Express Mode docs: "a Fargate-based ECS service with a unique accessible URL, load balancer with SSL/TLS, auto scaling policies"; "no additional charge". Step 8 matches.
- **Cloud Run (docs.cloud.google.com/run/docs):** startup, liveness **and readiness** probes over HTTP (configuring/healthchecks), so "Cloud Run's probes ... call the same endpoints" holds; container contract: "SIGTERM ... start of a 10 second period ... SIGKILL". Sidecars supported (writer's evidence).
- **Docker restart policy vs health (re-run):** `docker run --restart unless-stopped --health-cmd false --health-retries 3 busybox:1.36 sleep 600` → after 8 s `running unhealthy restarts=0` (Docker 27.4.0). Container `wnk8s-rev-health`, removed.
- **`docker compose up -d` recreate (re-run, Compose v2.31.0, project `wnk8s-rev`):** after an env change, `docker events`: `create new · kill/stop/die/destroy old · rename new · start new`. Old stops before new starts → step 7 callout is right. Project removed with `compose down`.
- **Arithmetic (`node -e`):** 0.10 × 730 = 73; 0.60 × 730 = 438; 74.40 / 0.10 = 744 h = 31 days; 8 + 1 = 9. Metrics, text, `changes` and diagrams agree on every step.
- **Continuity:** the 8 add-ons named in step 1 match `design-saas-platform.js` step 11's card exactly (Gateway controller, metrics-server, Karpenter, Calico/Cilium, External Secrets, Argo CD, Prometheus, kube-state-metrics). The "DNS egress forgotten, Pods stay Ready" trap matches design-saas step 6. why-k8s's 3 AM page, port clash and drift are referenced correctly. All 7 cited lesson titles exist verbatim in `subject.js`, and every one is earlier in the order.
- **Balance:** not anti-Kubernetes. Step 5 says teams on Kubernetes also move the DB out; step 9 says when the cluster pays; step 10 recommends managed Kubernetes; step 11 makes the runtime reversible.

## 2. Fixes

- **Step 1 callout:** "the other metrics are counts and list prices" → "counts, list prices and whether shoppers are served" (Shoppers is a status, not a count). "Ops load" / "Best fit" stay framed as judgements here; kept.
- **Step 8 `changes`:** added missing "Best fit Compose → managed" (metric changed but was not listed).
- **Step 9:** "Web, batch and GPU work share nodes" → "share one cluster" (GPU work normally gets its own tainted node pool; it shares the cluster, not the nodes).
- **Step 11:** body opens "Back to the first year: whatever Harbor Shop runs on today…" and `changes` says "Back to today's small shop: Add-ons to run 8 → 0 …", so the metrics dropping from step 10's 4-team GKE cluster to 0 add-ons is explained rather than unexplained.

## 3. Quiz

No changes. Answers at [1, 0, 2, 1]; option lengths (tags stripped) [60,52,53], [63,64,61], [53,53,63], [63,68,63]; one defensible answer each; `why`s correct (Q4's "probe the same HTTP endpoints" holds: Cloud Run has HTTP readiness/liveness/startup probes; Compose uses a command such as `curl`).

## 4. Open doubts

- Step 9's Team box says "5 teams" while the zone says "shared · 4 teams": 4 app teams + the platform team. Consistent with the body, but a reader may pause.
- Step 9's signs (batch, GPU) alone also fit Cloud Run jobs/GPUs; the callout correctly puts the weight on many teams sharing one platform.
- EKS $0.10 / $0.60 not re-scraped (JS page); widely published and unchanged.
- Managed-Postgres features (backups, PITR, standby) stated generically, as the writer noted.

## 5. Verification

```sh
npm run validate -- k8s/when-not-k8s        # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/when-not-k8s --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                        # 0 names not in k8s/facts/k8s-reference.json
```

Screenshots in a fresh `/tmp/shots-review-wnk8s.*`: all 12 steps at 1440×900 (read 1, 3, 7, 8, 9, 11), step 7 at 390×844 and step 9 at 390×844 dark (phone pans to the scene's left, as other lessons do). No overlaps; deleted afterwards.
