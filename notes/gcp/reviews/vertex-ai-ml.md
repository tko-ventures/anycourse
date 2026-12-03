# Review: gcp/vertex-ai-ml (BigQuery ML & Vertex AI)

First pass, 2026-12-03, by an independent reviewer (not the writer). Reviewed against
`docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`,
`content/gcp/facts/gcp-reference.json`, Module 07 review notes (`bigquery-architecture.md`,
`bigquery-modeling.md`, `dataflow-pipelines.md`), local `gcloud 499.0.0` CLI help
(read-only, no login), and Google Cloud documentation (`docs.cloud.google.com`) retrieved
on 2026-12-03 via search summaries.

Result: `npm run validate -- gcp/vertex-ai-ml` 0 errors, 0 warnings ·
`npm run content -- gcp/vertex-ai-ml --all` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.
Only `content/gcp/lessons/vertex-ai-ml.js` and this file were edited.

## Evidence used

- `content/gcp/facts/gcp-reference.json`: `aiplatform.googleapis.com`,
  `bigquery.googleapis.com`, `roles/aiplatform.user` ("use Vertex AI models, endpoints, and
  pipelines"), `roles/bigquery.jobUser`, `roles/bigquery.dataViewer`,
  `roles/bigquery.dataEditor`.
- Local SDK `gcloud 499.0.0` (read-only `--help`):
  - `gcloud ai endpoints deploy-model --help`: `--traffic-split`, `--min-replica-count`,
    `--max-replica-count`, `--autoscaling-metric-specs` (`cpu-usage`, `gpu-duty-cycle`),
    `--machine-type`, `--accelerator`.
  - `gcloud ai endpoints direct-predict --help`: online direct prediction (10 MB limit).
  - `gcloud ai models upload --help`: `--version-aliases`, `--container-grpc-ports`,
    `--container-predict-route`.
  - `gcloud ai index-endpoints --help`: `create`, `deploy-index`, `mutate-deployed-index`.
- `docs.cloud.google.com/bigquery/docs` (2026-12-03 search summaries):
  - `CREATE MODEL` supports `LOGISTIC_REG`, `BOOSTED_TREE_CLASSIFIER` /
    `BOOSTED_TREE_REGRESSOR` (XGBoost), `KMEANS`, `ARIMA_PLUS` (uses `ML.FORECAST`),
    `REMOTE WITH CONNECTION`, and `MODEL_REGISTRY = 'VERTEX_AI'` (not registered in Model
    Registry unless specified).
  - `ML.PREDICT` executes as batch SQL jobs over BigQuery slots with latency in seconds to
    minutes; for low-latency online predictions, models register/export to Vertex AI
    Endpoints. BigQuery ML is not supported in Standard edition reservations (requires
    On-Demand, Enterprise, or Enterprise Plus).
- `docs.cloud.google.com/vertex-ai/docs/general/iam`:
  - `roles/aiplatform.user` includes `aiplatform.endpoints.predict`, `endpoints.create`,
    `endpoints.deploy`, and `models.upload`; for strict least privilege on inference callers,
    docs recommend custom roles (e.g., `aiplatform.endpoints.predict`) or endpoint-level
    IAM bindings.
- `docs.cloud.google.com/vertex-ai/docs/predictions`:
  - Dedicated public endpoints and Private Service Connect endpoints support both HTTP/REST
    and gRPC (gRPC requests pass `x-vertex-ai-endpoint-id`); shared public endpoints use
    HTTP/REST.
- `docs.cloud.google.com/vertex-ai/docs/featurestore`:
  - Legacy `Featurestore` was deprecated Feb 17, 2026 (sunset Feb 17, 2027); "Optimized
    online serving" was deprecated May 17, 2026 (sunset Feb 17, 2027). Current Vertex AI
    Feature Store uses BigQuery directly as the offline store (`FeatureGroup`,
    `ML.FEATURES_AT_TIME` / `ML.ENTITY_FEATURES_AT_TIME` for point-in-time lookups) and
    syncs `FeatureView`s to a Bigtable-backed `FeatureOnlineStore` (`FetchFeatureValues`).
  - Bigtable achieves single-digit millisecond point reads under normal load; one Feature
    Store `FetchFeatureValues` benchmark cites ~30 ms server-side at ~100 QPS (+≥5 ms
    client overhead), so the lesson drops the unverified `< 5 ms` SLA claim.
- `docs.cloud.google.com/vertex-ai/docs/vector-search`:
  - `MatchingEngineIndex` + `MatchingEngineIndexEndpoint` serve ANN similarity lookups (P95
    3–10 ms in benchmarks) over embeddings from models like `text-embedding-005` or
    `gemini-embedding-001`. Vector Search does not embed text or invoke Gemini itself; an app
    backend or Vertex AI RAG Engine orchestrates embedding, retrieval, and Gemini calls.
- `docs.cloud.google.com/vertex-ai/generative-ai/docs/quotas` and `dynamic-shared-quota`:
  - Pay-as-you-go Gemini models use Dynamic Shared Quota (DSQ) from a shared pool rather
    than static per-project regional RPM/TPM quotas. Bursts can return HTTP 429; mitigations
    are global endpoints, truncated exponential backoff, or Provisioned Throughput (GSUs).

## Factual errors fixed (`#step: before → after`)

- **#1 & #2 continuity with `bigquery-architecture` and `bigquery-modeling`:** "2 TB of
  order logs" and `nimbus.fraud_lr` → `4,000 GiB` of order history in `curated.orders`
  (project `nimbus-analytics`) and `curated.fraud_lr`. Matches `orders` (4,000 GiB) and
  dataset `curated` from the earlier Module 07 lessons.
- **#2 & #9 BigQuery ML latency (`450 ms`):** `Infer p99: 450 ms` and `LOGISTIC_REG · 450 ms`
  → `Online p99: —` (`null`) and `LOGISTIC_REG · batch SQL` (`batch SQL · zero export` in
  #9). `ML.PREDICT` is a batch SQL query taking seconds to minutes, not a 450 ms online p99
  API. #9 link label `SQL CREATE MODEL` → `SQL ML.PREDICT`.
- **#3 `Online p99: 28 ms` before deployment & "vision models":** Step 3 only trains and
  registers `fraud_nn`, yet already showed `Infer p99: 28 ms` and spoke of "PyTorch vision
  models" despite `fraud_nn` and `orders_7d`. → `Online p99: —` until Step 4 deploys the
  Endpoint; text now says custom neural models (`custom PyTorch`).
- **#3 callout on Model Registry:** implied BigQuery ML models appear in Model Registry
  automatically → clarified that `MODEL_REGISTRY = 'VERTEX_AI'` in `CREATE MODEL` registers
  them alongside custom models.
- **#4 Endpoint protocols & IAM:** claimed every Vertex AI Endpoint supports HTTPS/gRPC →
  HTTPS/REST, plus gRPC on dedicated and private endpoints. Callout adds least-privilege
  note: `roles/aiplatform.user` is broad, so production callers can use a custom role with
  `aiplatform.endpoints.predict`.
- **#6 Vertex AI Feature Store architecture, `< 5 ms` claim, and diagram flow:**
  - Text/diagram described an "Offline Store (BQ)" reading BigQuery and promised `< 5 ms`
    lookups; diagram had `Online Store` calling `Vertex Endpoint` directly.
  - → BigQuery itself is the offline store (`Offline (BigQuery)` with Feature Groups and
    `ML.FEATURES_AT_TIME`), syncing Feature Views to a Bigtable-backed `Online Store`.
    Dropped `< 5 ms` claim; kept `32 ms` as this example's end-to-end total. Redrew flow so
    `Checkout API` fetches features from `Online Store` and calls `Vertex Endpoint`.
  - Callout notes that Legacy Featurestore and Optimized online serving were deprecated in
    2026 in favor of BigQuery + Bigtable.
- **#7 & #8 missing metric numbers in prose & RAG diagram flow:**
  - `340 ms` (#7) and `420 ms` (#8) appeared in `metrics` without appearing in prose or
    diagram. Now explicitly stated in #7 and #8 as illustrative figures for this example.
  - #7 flow sent `denied` packets from `Shopper Support` into `Gemini`; now sends `http` in
    and `denied` out to `Fake 90-Day Policy`.
  - #8 diagram had `Shopper Support` sending `embed ask` to `Vector Search` and `Vector
    Search` sending `ask + chunks` to `Gemini`. Added `Support Bot` orchestrator fetching
    `top-k chunks` from `Vector Search` (`IndexEndpoint`) and sending `prompt + chunks` to
    `Gemini (Grounded)`, with callout noting Vertex AI RAG Engine as the managed alternative.
- **#7 & #9 Gemini quotas (`RPM / TPM` → `DSQ`):** Pay-as-you-go Gemini models use Dynamic
  Shared Quota (DSQ) rather than fixed per-project regional RPM/TPM quotas. Updated #7, #9,
  and recap to explain DSQ 429s, global endpoints, exponential backoff, and Provisioned
  Throughput.
- **Metrics redesigned across all steps:** Replaced `Features` / `Grounded?` / `Compute`
  (which held filler like `Grounded?: endpoint v1` in #4) with `Online p99`, `Input source`,
  `Output state`, and `Compute / Quota`. Every `changes` list updated to match diffs.

## Learnability edits

- Defined terms cleanly on first use: `BigQuery ML` (#2), `Vertex AI` and `Model Registry`
  (#3), `Vertex AI Endpoint` (#4), `Vertex AI Feature Store`, `offline store`, and `online
  store` (#6), `RAG`, `embeddings`, `Vertex AI Vector Search`, and `grounding` (#8),
  `Dynamic Shared Quota` (#9).
- Replaced jargon like "parametric weights" (#7 callout) with "memorized training weights".
- Shared `compareScene()` helper between #9 and #10 instead of duplicating the scene object.
- Kept all sentences ≤ 22 words (`maxSentWords = 22`) and step bodies 41–60 words (#10 recap
  95 words).

## Quiz changes

Reworked Q1–Q4 to eliminate joke distractors (e.g., "pause payments overnight", "rewrite Go
code automatically", "stream every historical row into Gemini") and added Q5 so all 5 lesson
goals are covered:
- Q1 (goal 1, answer 1): `curated.orders` (4,000 GiB) `CREATE MODEL` vs Parquet GCS export +
  Vertex GPU job vs Feature Store online sync.
- Q2 (goal 2, answer 2, new): Endpoint canary 90/10 traffic split vs second Endpoint vs
  deleting v1.
- Q3 (goal 3, answer 0): Silent skew (HTTP 200 with accuracy drop) fixed by Feature Store vs
  HTTP 400 rejection vs adding GPU replicas.
- Q4 (goal 4, answer 2): Vector Search RAG vs `temperature = 0` vs fine-tuning base weights.
- Q5 (goal 5, answer 0): Matching workloads across Vertex Endpoint + Feature Store, BigQuery
  ML, and Gemini RAG with DSQ mitigations.
- Option lengths per question: `85/84/85`, `87/84/84`, `98/97/97`, `85/83/89`, `130/131/127`.
  Answer positions: `1, 2, 0, 2, 0`.

## Open doubts

- Server-side latency of `FetchFeatureValues` on Bigtable online serving varies by cluster
  sizing and QPS (Google's benchmark doc cites ~30 ms at 100 QPS while Bigtable docs cite
  single-digit ms point reads); the lesson's `28 ms` (Endpoint), `32 ms` (Endpoint +
  Feature Store), `~340 ms` (Gemini), and `~420 ms` (Gemini + Vector Search) are explicitly
  marked as illustrative figures for this scenario.
- Standard edition BigQuery ML unavailability and Legacy Featurestore / Optimized online
  serving 2026 deprecation dates rest on `search_web` summaries of `docs.cloud.google.com`
  rather than direct full-page fetches.

## Outside my files

- `notes/gcp/plan.md` line 80 lists this lesson's metrics as `(Metrics: Inference ms,
  Grounded?, Quota used)`; the lesson uses `Online p99`, `Input source`, `Output state`,
  `Compute / Quota`.
- `content/gcp/facts/gcp-reference.json`: optional future additions for checked defaults
  (BigQuery ML Standard edition restriction, Gemini DSQ).
- `content/gcp/lessons/design-analytics-pipeline.js` lines 294 and 307–308 describe and draw
  `Vertex Feature Store -> Vertex Endpoint ("serve")`; note that callers (or custom serving
  containers) fetch online features via `FetchFeatureValues` rather than Feature Store
  pushing directly to an Endpoint.

## Numbers recomputed & screenshots

```
node -e 'console.log(4000/1024, 28+4, 340+80)'
3.90625 32 420
```

Screenshots: all 10 steps captured at desktop (`1440×900`) and inspected; after removing two
pills on `onStore` (#6) and `vec` (#8) where bottom-entering links crossed the pills, steps
6 and 8 were re-captured and verified at `1440×900`, and steps 6 and 9 were captured and
verified at phone size (`390×844`). All temporary PNGs in `/tmp/shots-vertex-ai-ml` were
deleted.

## Second pass (2026-12-03)

Independent second pass. First-pass fixes still hold: `curated.orders` is 4,000 GiB,
`ML.PREDICT` is batch SQL (online p99 stays unset until the endpoint), `MODEL_REGISTRY = 'VERTEX_AI'`
is opt-in, gRPC is not claimed for every endpoint, Feature Store is BigQuery offline plus
Bigtable online, and 28/32/340/420 ms stay labeled as this example. No training dollar amount
is stated, so the $6.25/TiB on-demand rate was not applied. `npm run validate` 0/0,
`npm run content` 0 likely mistakes, `npm run facts -- gcp` 0 unknown names.

### Factual errors fixed (`#step: before → after`)

- **#3 GPUs required for sub-35 ms:** "custom neural models and sub-35 ms checkout scoring need dedicated GPUs and online serving" → BigQuery ML does not do online serving; Nimbus’s `fraud_nn` job uses a GPU, which is optional. `gcloud 499.0.0 ai endpoints deploy-model --help`: `--accelerator` "may also be selected"; `--machine-type` is separate.
- **#4 endpoint shape and protocols:** "a managed cluster" and "gRPC on dedicated and private endpoints" → a serving resource with autoscaled replicas and a traffic split; Checkout uses HTTPS, and dedicated endpoints also accept gRPC. `docs.cloud.google.com/vertex-ai/docs/predictions/choose-endpoint-type` (shared public is HTTP only; dedicated public and PSC private are HTTP or gRPC). `--traffic-split` still in the same gcloud help. `roles/aiplatform.user` still includes `aiplatform.endpoints.predict` (`docs.cloud.google.com/iam/docs/roles-permissions/aiplatform`, 2026-12-01).
- **#5 / #7 red packets for a completed call:** skew and the fake policy used kind `denied` (subject kind "denied / blocked"). Both calls return an answer (quiz: HTTP 200; hallucination is a bad answer, not a refusal). → `http` on the skew path, `ack` on the invented policy. `style: 'fail'` remains only on the laptop OOM.
- **#6 "millisecond lookups" and "eliminates" / "zero skew":** Bigtable point reads are low latency, but `FetchFeatureValues` is not a 1 ms SLA (first-pass benchmark note). → "low-latency reads" and "one feature definition" / tag `same features`. `ML.FEATURES_AT_TIME` rechecked: `docs.cloud.google.com/bigquery/docs/reference/standard-sql/bigqueryml-syntax-feature-time`.
- **#7 glossary:** "a classic hallucination" → "a confident claim the shop’s documents do not support."
- **#8 embeddings and grounding:** "chunk return PDFs into numeric vectors" and "achieving grounding" / goal and recap "stops hallucinations" → chunk text, then map each chunk to an embedding; grounding attaches the shop’s policy chunks to the prompt and can still leave an invented line. Grounding overview (`docs.cloud.google.com/vertex-ai/generative-ai/docs/grounding/overview`): grounding reduces inventions; it does not say they are gone. Quiz Q4 asks which change grounds the reply, and the why says the model can ignore a chunk.
- **#1 IAM:** "outside IAM controls" → a stale CSV with its own permissions (Cloud Storage is still under IAM).
- **#9 quota name:** "Dynamic Shared Quota (DSQ)" and "rather than fixed per-project RPM/TPM caps" → **Standard PayGo**, shared capacity with an organization token threshold and no fixed per-project request cap. The old DSQ URL now serves Standard PayGo (`docs.cloud.google.com/gemini-enterprise-agent-platform/models/standard-paygo`, fetched 2026-12-03): no separate RPM per tier; a 429 is shared-pool contention, not a fixed project quota; use the global endpoint and backoff, or Provisioned Throughput. No RPM number added. Compare panel no longer says "zero feature skew" or "grounded text"; the `!` line is the 429, which is a real refusal.

### Learnability

- Glossary sentences for training-serving skew, hallucination, embedding, grounding, and Standard PayGo are each one sentence that defines the term.
- #2 no longer states an unmeasured "seconds to minutes" for `ML.PREDICT`. It is a batch SQL query, not an online endpoint.
- BigQuery ML edition note kept. Rechecked `docs.cloud.google.com/bigquery/docs/bqml-introduction`: "BigQuery ML isn't available in the Standard edition." Editions table: on-demand, Enterprise, and Enterprise Plus include it.

### Quiz

- Q4 question no longer says RAG "fixes this cleanly." Why: grounding is on the policy chunks, and the model can still ignore one. Temperature and fine-tuning remain the tempting wrong answers.
- Q5 drops the DSQ name. Wrong option now says one pay-as-you-go pool (option lengths 130/131/131). Answer index unchanged (0).

### Open doubts

- Standard PayGo thresholds are org-level prioritized TPM by 30-day spend, not a hard cap, and they differ by model family. Not copied into the lesson. Priority PayGo exists and is not taught. Models outside the Standard PayGo list may still use older quotas.
- Docs now file these services under Gemini Enterprise Agent Platform. The API is still `aiplatform.googleapis.com`. The lesson keeps the Vertex AI names used by the course.
- 28 ms, 32 ms, ~340 ms, and ~420 ms are still this example, not a measured SLA.
- Shared public endpoints list a 30,000 QPM quota on the choose-endpoint page. Omitted on purpose.
- The older private-services-access endpoint is HTTP only and has no traffic split. The lesson does not use that type.
- Phone shot of step 6 (`390×844`) still clips the right of the wide canvas and the four metric chips. Desktop shots of steps 5–10 are clear: no overlap, and the 429 line is the only red warning on the compare panel.

### Experiment

```
gcloud version   # Google Cloud SDK 499.0.0
gcloud ai endpoints deploy-model --help
# --traffic-split, --min-replica-count, --machine-type
# --accelerator: "a GPU accelerator may also be selected"
```

Screenshots this pass: steps 5, 6, 7, 8, 9, 10 at `1440×900`, step 6 also at `390×844`, under `/tmp/shots-vertex-ai-ml`, then deleted.
