# Writer notes: `k8s/when-not-k8s`

Final lesson of the subject (Module 09). Harbor Shop is rewound to its 3-engineer first year:
it copies the platform from `design-saas-platform` (8 add-ons) plus a Postgres operator (9),
hits the upgrade treadmill and a Kubernetes-shaped outage, then sizes the platform to its needs:
managed Postgres → Docker Compose on one VM (and its single failure domain) → a managed container
platform → when Kubernetes earns its tax → managed Kubernetes → a portable app contract. Recap
closes the loop with **Why Kubernetes Exists** (no `next` callout).

## Deviations from the plan

- **Metrics.** Plan had `sysPods: 28`, `appPods`, `opsHrs: 18 h`. Pod counts and hours could not
  be grounded, so: `addons` (continues `design-saas-platform`'s "Add-ons to run": 8, +1 operator),
  `fee` (control-plane list price, $/mo), `ops` and `fit` (stated in step 1's callout as
  judgements, not measurements), `site` (served / failing / down).
- **Steps.** 12 instead of 10: managed DB became its own step (5), Compose got a trade-off step
  (7, host loss), plan's "Cloud Run without sidecars" dropped: Cloud Run supports sidecars.
- Illustrative: Harbor Shop's team sizes, "two years on", 12 services / 4 teams, `1.35 → 1.36`.
- `checks.ignore: continuity@step 5`: the add-on row shrinks 9 → 8 on purpose (operator removed).

## How claims were checked (primary sources fetched 2026-12-05, plus local experiments)

| Claim | Evidence |
| --- | --- |
| ~3 minor releases/yr, ~1 yr patch support | kubernetes.io/releases ("approximately 1 year"; 1.37/1.36/1.35 maintained) and /releases/release ("approximately three times per year") |
| EKS $0.10/cluster-hr standard, $0.60 extended | aws.amazon.com/eks/pricing |
| EKS 14 months standard support, then 12 months extended | docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html |
| EKS Auto Mode priced on top of EC2 | EKS pricing page |
| GKE $0.10/cluster-hr all modes; free tier $74.40/mo per billing account = one Autopilot or zonal cluster | cloud.google.com/kubernetes-engine/pricing |
| Autopilot: Google manages nodes; billed by workload requests | GKE Autopilot overview + pricing page |
| AKS has a Free tier (no SLA) | azure.microsoft.com AKS pricing (Standard-tier price not shown statically, so not stated) |
| App Runner closed to new customers April 30, 2026; AWS recommends ECS Express Mode | aws.amazon.com/apprunner, App Runner release notes, availability-change page |
| ECS Express Mode: one call → Fargate service, ALB, autoscaling; no extra charge | App Runner migration guide; ECS pricing ("no additional charge for Amazon ECS orchestration") |
| Cloud Run: replicated across zones in a region, scales to zero, sidecars, startup/liveness/readiness probes, SIGTERM 10 s before SIGKILL | cloud.google.com/run/docs: resource-model, about-instance-autoscaling, deploying#sidecars, configuring/healthchecks, container-contract |
| Azure Container Apps powered by Kubernetes, KEDA, Dapr, Envoy; no direct Kubernetes API | learn.microsoft.com container-apps compare-options + overview |
| Caddy provisions and renews TLS automatically | caddyserver.com/docs/automatic-https |
| `restart: unless-stopped` restarts on exit and after daemon restart | docs.docker.com start-containers-automatically |
| Restart policy ignores health: container stayed `running`/`unhealthy`, 0 restarts | Experiment: Docker 27.4.0, `busybox:1.36`, `--health-cmd false`, container `wnk8s-health-test` (removed) |
| `docker compose up -d` stops the old container before starting the new one | Experiment: Compose v2.31.0, project `wnk8s-test`; `docker events`: new created, old kill/die/destroy, then new start (removed with `compose down`) |
| NetworkPolicy without DNS egress → timeouts while Pods stay Ready | Lab result recorded in notes/k8s/design-saas-platform.md |
| Add-on list (8) | design-saas-platform.js step 11 card |

Arithmetic (`node -e`): 0.10 × 730 = 73; 0.60 × 730 = 438; 74.40 / 0.10 = 744 h (31 days);
8 + 1 = 9.

`npm run validate -- k8s/when-not-k8s`: 0/0. `npm run content -- k8s/when-not-k8s`: 0 likely
mistakes, 0 to review. `npm run facts -- k8s`: 0 unknown names. Screenshots read: all 12 at
1440×900; steps 3 (dark) and 10 at 390×844 (phone pans to the changed span, like other lessons).

## Doubts

- "Ops load" and "Best fit" are judgements; reviewers may want them reworded or dropped.
- GKE free tier covers one cluster *fee* per billing account; step 10 shows fee 0 on that basis.
- Managed-Postgres features (backups, PITR, standby) stated generically across Cloud SQL / RDS /
  Azure; per-product details not checked.
- Cloud Run "platform limits" left unquantified on purpose.
