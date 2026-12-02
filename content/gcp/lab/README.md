# The GCP Local Lab

Private, zero-billing local emulators for verifying messaging, storage, and database behavior on your own machine without touching a real Google Cloud project or incurring egress/storage charges.

```sh
docker compose -f content/gcp/lab/docker-compose.yml up -d
docker compose -f content/gcp/lab/docker-compose.yml down
```

All ports bind exclusively to `127.0.0.1` (`18085` Pub/Sub, `18080` Firestore, `19010`/`19020` Spanner gRPC/REST, `18086` Bigtable, `14443` Cloud Storage).

## Ground Truth & Provenance

`content/gcp/facts/gcp-reference.json` backs `npm run facts -- gcp` and the Cheatsheet's verified APIs, IAM roles, Org Policy constraints, and service defaults. Rebuild it from a local Google Cloud SDK installation:

```sh
node content/gcp/facts/dump-facts.mjs
npm run facts -- gcp
```

What each source covers:
- **Local `gcloud` SDK (`dump-facts.mjs`)**: 187 `*.googleapis.com` API endpoints and versions extracted directly from installed Google Cloud SDK client surfaces.
- **Primary documentation (`cloud.google.com`)**: predefined IAM roles (`roles/*`), Org Policy constraints (`constraints/*`), reserved IP ranges (LB health checks, IAP, Metadata Server), and service defaults (Cloud Run, Cloud Storage minimum durations, Pub/Sub ack/retention/DLT defaults, VPC firewall priorities).
- **Local emulators (`docker-compose.yml`)**: provided for hands-on testing of Pub/Sub fan-out/redelivery, Firestore queries, Spanner interleaved DDL, Bigtable row keys, and GCS bucket/object operations once Docker is running. Note: emulators model API semantics locally and do **not** simulate IAM, billing budgets, VPC firewalls, or regional latency.

## Experiments to Try Locally

| Claim | How to observe locally |
| --- | --- |
| Multiple Pub/Sub subscriptions each receive every message independently | Set `PUBSUB_EMULATOR_HOST=127.0.0.1:18085`, create topic `orders` and two subscriptions (`billing`, `analytics`), publish one message, and pull from both |
| Unacknowledged Pub/Sub messages redeliver after the ack deadline | Create a subscription with `--ack-deadline=10`, pull a message without acking, wait 11 s, and pull again |
| Cloud Storage buckets isolate objects with zero folder hierarchy | Target `STORAGE_EMULATOR_HOST=http://127.0.0.1:14443`, create bucket `nimbus-prod-invoices`, upload `2026/01/inv-1042.pdf`, and inspect the flat object key |
| Spanner interleaved tables co-locate child rows with parent keys | Set `SPANNER_EMULATOR_HOST=127.0.0.1:19010`, create `Orders` and `OrderItems ... INTERLEAVE IN PARENT Orders` |
