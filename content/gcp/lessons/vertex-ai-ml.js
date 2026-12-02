import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Data/App callers on the left, ML/Feature/RAG tiers in center, predictions/targets on the right.
const bq = (x = 96, y = 180, o = {}) => box(x, y, 'BigQuery Warehouse', { icon: 'chart', tone: 'violet', ...o });
const checkout = (x = 96, y = 180, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const shoppers = (x = 96, y = 180, o = {}) => box(x, y, 'Shopper Support', { icon: 'users', tone: 'slate', ...o });

export default {
  id: 'vertex-ai-ml',
  title: 'BigQuery ML & Vertex AI',
  summary: 'Train SQL models in BigQuery ML, serve Vertex AI endpoints with Feature Store, and ground Gemini via RAG.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'inferMs', label: 'Infer p99', unit: 'ms', better: 'lower' },
    { key: 'parity', label: 'Features' },
    { key: 'grounded', label: 'Grounded?' },
    { key: 'quota', label: 'Compute' },
  ],
  legend: [
    ['http', 'online request'],
    ['fetch', 'vector / feature'],
    ['event', 'data / sync'],
    ['ack', 'prediction ok'],
    ['denied', 'skew / fake text'],
    ['fail', 'OOM / export crash'],
  ],
  goals: [
    { text: 'Why BigQuery ML trains tabular models in SQL without exporting terabytes', step: 2 },
    { text: 'When custom neural models move to Vertex AI training, Model Registry, and Endpoints', step: 3 },
    { text: 'How Vertex AI Feature Store prevents training-serving skew across offline and online paths', step: 6 },
    { text: 'How RAG with embeddings and Vector Search stops Gemini hallucinations', step: 8 },
    { text: 'How to trade latency, token quotas, and grounding across ML options', step: 9 },
  ],
  quiz: [
    {
      q: 'Analytics wants a baseline logistic-regression churn model over 50 million tabular order rows already stored in BigQuery. What avoids exporting terabytes of CSVs?',
      options: [
        'Download the table to a local workstation GPU and save pickle files back',
        'Run CREATE MODEL in BigQuery ML to train and predict directly in SQL',
        'Stream every historical row into Gemini prompts to ask for churn scores',
      ],
      answer: 1,
      why: 'BigQuery ML trains standard tabular models like logistic regression directly inside BigQuery slots via <code>CREATE MODEL</code>, keeping data in place with zero egress.',
    },
    {
      q: 'Checkout’s fraud model uses <code>orders_7d</code> grouped by UTC calendar day during BigQuery training, yet Checkout computes a rolling 168-hour window in Go at runtime. What risk does this create?',
      options: [
        'Training-serving skew silently lowers live precision despite strong offline AUC',
        'BigQuery drops recent historical rows whenever Checkout queries an Endpoint',
        'Vertex AI Endpoints automatically rewrite Go code to match UTC boundaries',
      ],
      answer: 0,
      why: 'Computing features differently in training and serving causes training-serving skew. Vertex AI Feature Store aligns offline BigQuery training data with low-latency online serving.',
    },
    {
      q: 'Nimbus Shop’s AI support bot invents a fake “90-day free return” promise instead of citing the real 30-day policy. Which architecture fixes this cleanly?',
      options: [
        'Lower the Vertex AI temperature setting without providing any policy files',
        'Retrain Gemini’s base weights from scratch every time a policy sentence edits',
        'Index chunked policy embeddings in Vector Search and ground prompts via RAG',
      ],
      answer: 2,
      why: 'RAG retrieves current company policy chunks from Vector Search at query time and injects them into Gemini’s prompt, grounding answers in verified sources.',
    },
    {
      q: 'Checkout needs sub-35 ms fraud scoring on every payment, while daily marketing segments run once per night over millions of BigQuery rows. Which pairing fits best?',
      options: [
        'Run both Checkout fraud checks and nightly batch scoring through Gemini RAG',
        'Serve Checkout via a Vertex AI Endpoint and score nightly batches in BigQuery ML',
        'Move live Checkout transactions into nightly SQL jobs and pause payments overnight',
      ],
      answer: 1,
      why: 'Match each workload to its latency and cost tier: Vertex AI Endpoints with Feature Store serve sub-35 ms online scores, while BigQuery ML runs bulk batch SQL cheaply.',
    },
  ],
  steps: [
    {
      short: 'Data export',
      chapter: 'problem',
      title: 'Exporting terabytes to laptops stalls ML before training starts',
      body: [
        'Nimbus Shop wants churn and fraud predictions from 2 TB of order logs stored in BigQuery.',
        'Exporting CSV shards to Cloud Storage and pulling them onto a training laptop crashes with out-of-memory errors, leaving stale snapshots and unmanaged data copies.',
      ],
      callout: { kind: 'warn', text: 'Copying warehouse tables onto laptops wastes egress time, breaks IAM governance, and goes stale immediately.' },
      metrics: { inferMs: null, parity: 'laptop CSV!', grounded: 'no model', quota: { v: 'OOM crash!', tone: 'bad' } },
      scene: scene(
        {
          bq: bq(96, 180, { sub: '2 TB order history' }),
          gcs: box(384, 180, 'GCS CSV Export', { icon: 'disk', tone: 'amber', sub: 'stale snapshot copy' }),
          laptop: box(684, 180, 'Training Laptop', { icon: 'code', tone: 'red', state: 'down', sub: 'RAM exhausted!', tags: [tag('OOM crash!', 'red')] }),
          expPanel: panel(400, 412, 'Why exporting warehouse data to laptops breaks', [
            '! moving 2 TB out of BigQuery stalls pipelines and leaks copies',
            '! model weights train on stale CSVs divorced from prod SQL',
          ], { w: 555 }),
        },
        {
          b2g: link('bq', 'gcs', { tone: 'amber', label: 'export 2 TB' }),
          g2l: link('gcs', 'laptop', { style: 'fail', label: 'OOM fail' }),
        },
        [
          { path: ['b2g'], kind: 'event', rate: 0.7 },
          { path: ['g2l'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'BigQuery ML',
      chapter: 'solution',
      title: 'BigQuery ML trains SQL models directly inside the warehouse',
      body: [
        'Keep tabular training inside BigQuery with <span class="term">BigQuery ML</span> (BQML).',
        'Analysts run <code>CREATE MODEL</code> with <code>LOGISTIC_REG</code> in plain SQL to train fraud models on BigQuery slots. Then <code>ML.PREDICT</code> scores batch tables in place without exporting a byte.',
      ],
      callout: { kind: 'insight', text: 'BigQuery ML also handles XGBoost, k-means, time-series forecasting, and remote calls to Vertex AI models directly from SQL.' },
      changes: [
        '+ Data Analyst, BigQuery ML (In-Place), Orders Table, fraud_lr Model & In-place SQL training & batch scoring',
        '− BigQuery Warehouse, GCS CSV Export, Training Laptop & Why exporting warehouse data to laptops breaks',
        '~ Infer p99 unset → 450 · Features laptop CSV! → SQL in-place · Grounded? no model → SQL tabular · Compute OOM crash! → BQ slots',
      ],
      metrics: { inferMs: 450, parity: 'SQL in-place', grounded: 'SQL tabular', quota: 'BQ slots' },
      scene: scene(
        {
          analyst: box(96, 180, 'Data Analyst', { icon: 'user', tone: 'slate', sub: 'CREATE MODEL SQL' }),
          bqZone: zone(534, 180, 480, 212, 'BigQuery ML (In-Place)', { tone: 'violet', sub: 'zero data export' }),
          bqData: box(386, 184, 'Orders Table', { icon: 'disk', tone: 'teal', sub: '2 TB stays put' }),
          bqModel: box(664, 184, 'fraud_lr Model', { icon: 'chart', tone: 'violet', sub: 'LOGISTIC_REG · 450 ms', tags: [tag('SQL ML.PREDICT', 'green')] }),
          bqmlPanel: panel(400, 412, 'In-place SQL training & batch scoring', [
            '+ CREATE OR REPLACE MODEL nimbus.fraud_lr OPTIONS(...)',
            '+ trains inside Dremel slots with zero CSV copies or servers',
          ], { w: 560 }),
        },
        {
          a2d: link('analyst', 'bqData', { tone: 'violet', label: 'SQL train' }),
          d2m: link('bqData', 'bqModel', { tone: 'teal', label: 'in-place' }),
        },
        [{ path: ['a2d', 'd2m'], kind: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Vertex AI',
      chapter: 'tradeoff',
      title: 'Custom deep models move to Vertex AI training and Registry',
      body: [
        'SQL models fit batch tabular scoring well, yet custom PyTorch vision models and sub-30 ms checkout scoring need dedicated GPUs and managed MLOps.',
        'Move custom models to <span class="term">Vertex AI</span> (<code>aiplatform.googleapis.com</code>, accessed via <code>roles/aiplatform.user</code>): GPU training jobs publish versioned artifacts into <span class="term">Model Registry</span>.',
      ],
      callout: { kind: 'tip', text: 'Model Registry versions both custom Vertex AI models and BigQuery ML models in one unified governance catalog.' },
      changes: [
        '+ BigQuery Warehouse, Vertex AI (aiplatform.googleapis.com), GPU Training, Model Registry & Managed GPU training + Model Registry',
        '− Data Analyst, BigQuery ML (In-Place), Orders Table, fraud_lr Model & In-place SQL training & batch scoring',
        '~ Infer p99 450 → 28 · Features SQL in-place → custom model · Grounded? SQL tabular → tabular/deep · Compute BQ slots → Vertex GPU',
      ],
      metrics: { inferMs: { v: 28, tone: 'good' }, parity: 'custom model', grounded: 'tabular/deep', quota: 'Vertex GPU' },
      scene: scene(
        {
          bq: bq(96, 180, { sub: 'training split' }),
          vZone: zone(534, 180, 480, 212, 'Vertex AI (aiplatform.googleapis.com)', { tone: 'violet', sub: 'roles/aiplatform.user' }),
          trainer: box(386, 184, 'GPU Training', { icon: 'code', tone: 'blue', sub: 'PyTorch / XGBoost' }),
          registry: box(664, 184, 'Model Registry', { icon: 'layers', tone: 'violet', sub: 'fraud_nn v1 & v2', tags: [tag('versioned', 'green')] }),
          vPanel: panel(400, 412, 'Managed GPU training + Model Registry', [
            '+ Vertex AI provisions managed GPUs only for training runs',
            '+ Model Registry tracks v1/v2 lineage & deployment splits',
          ], { w: 560 }),
        },
        {
          b2t: link('bq', 'trainer', { tone: 'violet', label: 'train set' }),
          t2r: link('trainer', 'registry', { tone: 'green', label: 'register v2' }),
        },
        [
          { path: ['b2t'], kind: 'fetch', rate: 0.7 },
          { path: ['t2r'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Endpoints',
      chapter: 'technique',
      title: 'Vertex AI Endpoints serve low-latency online predictions',
      body: [
        'Deploy the registered model onto a <span class="term">Vertex AI Endpoint</span>, a managed HTTPS/gRPC serving cluster supporting canary traffic splits and autoscaling replicas.',
        'Checkout API calls the Endpoint synchronously during payment to score fraud risk in 28 ms p99 without blocking shoppers.',
      ],
      callout: { kind: 'insight', text: 'Traffic splits on an Endpoint let you test 10% of live checkouts on v2 before promoting it to 100%.' },
      changes: [
        '+ Checkout API, Vertex Endpoint & Low-latency online serving & traffic splits',
        '− BigQuery Warehouse, GPU Training & Managed GPU training + Model Registry',
        '~ Features custom model → endpoint v1 · Grounded? tabular/deep → endpoint v1',
      ],
      metrics: { inferMs: 28, parity: 'endpoint v1', grounded: 'endpoint v1', quota: 'Vertex GPU' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'roles/aiplatform.user' }),
          vZone: zone(524, 180, 444, 212, 'Vertex AI (aiplatform.googleapis.com)', { tone: 'violet', sub: '90% v1 · 10% v2 canary' }),
          endpoint: box(410, 184, 'Vertex Endpoint', { icon: 'chart', tone: 'violet', sub: '28 ms online p99', tags: [tag('autoscaled', 'green')] }),
          registry: box(636, 184, 'Model Registry', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'fraud_nn v1 & v2' }),
          epPanel: panel(400, 412, 'Low-latency online serving & traffic splits', [
            '+ Checkout scores each order in ~28 ms over HTTPS/gRPC',
            '+ Endpoint splits traffic across model versions safely',
          ], { w: 550 }),
        },
        {
          c2e: link('checkout', 'endpoint', { tone: 'blue', label: 'predict 28 ms' }),
          r2e: link('registry', 'endpoint', { fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'slate', label: 'deploy' }),
        },
        [{ path: ['c2e'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'Train skew',
      chapter: 'problem',
      title: 'Recomputing features in app code causes training-serving skew',
      body: [
        'In BigQuery training, <code>orders_7d</code> counts orders by UTC calendar day. At serving time, Checkout computes a rolling 168-hour window in application code.',
        'That divergence creates <span class="term">training-serving skew</span>: offline metrics show 0.94 AUC, yet live predictions silently degrade and flag valid shoppers.',
      ],
      callout: { kind: 'warn', text: 'Duplicating feature SQL in Python or Go almost always drifts over timezones, null handling, or late updates.' },
      changes: [
        '+ BigQuery Warehouse, Offline Train, Prediction Drift & Why duplicate feature logic causes skew',
        '− Vertex AI (aiplatform.googleapis.com), Model Registry & Low-latency online serving & traffic splits',
        '~ Vertex Endpoint flagged with mismatched live features',
        '~ Features endpoint v1 → skew bug! · Grounded? endpoint v1 → skewed!',
      ],
      metrics: { inferMs: 28, parity: { v: 'skew bug!', tone: 'bad' }, grounded: 'skewed!', quota: 'Vertex GPU' },
      scene: scene(
        {
          bq: bq(96, 114, { sub: 'UTC day count' }),
          trainer: box(384, 114, 'Offline Train', { icon: 'code', tone: 'violet', sub: '0.94 AUC in SQL' }),
          checkout: checkout(96, 248, { sub: 'rolling 168 h Go code' }),
          endpoint: box(384, 248, 'Vertex Endpoint', { icon: 'chart', tone: 'red', sub: 'mismatched input!', tags: [tag('skew bug!', 'red')] }),
          drift: box(684, 180, 'Prediction Drift', { icon: 'alert', tone: 'red', sub: 'false fraud declines!' }),
          skewPanel: panel(400, 412, 'Why duplicate feature logic causes skew', [
            '! BigQuery SQL uses UTC day bounds; Go app uses rolling 168 h',
            '! model scores shift silently without throwing HTTP errors',
          ], { w: 560 }),
        },
        {
          b2t: link('bq', 'trainer', { tone: 'violet', label: 'UTC days' }),
          c2e: link('checkout', 'endpoint', { tone: 'red', label: '168 h drift' }),
          t2d: link('trainer', 'drift', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'dashed', tone: 'slate', label: 'expected', mid: 0.48 }),
          e2d: link('endpoint', 'drift', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'skewed score', mid: 0.48 }),
        },
        [
          { path: ['b2t'], kind: 'fetch', rate: 0.6 },
          { path: ['c2e', 'e2d'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Feat Store',
      chapter: 'solution',
      title: 'Vertex AI Feature Store unifies offline and online features',
      body: [
        'Register shared features once in <span class="term">Vertex AI Feature Store</span>.',
        'The <span class="term">offline store</span> reads historical BigQuery tables for point-in-time training, while the synced <span class="term">online store</span> serves identical values to Endpoints in single-digit milliseconds.',
      ],
      callout: { kind: 'tip', text: 'Point-in-time lookups prevent future leakage during training while keeping online serving latency under 5 ms.' },
      changes: [
        '+ Vertex AI Feature Store, Offline Store (BQ), Online Store & Feature Store eliminates training-serving skew',
        '− BigQuery Warehouse, Offline Train, Prediction Drift & Why duplicate feature logic causes skew',
        '~ Vertex Endpoint receives synchronized identical features',
        '~ Infer p99 28 → 32 · Features skew bug! → Feature Store · Grounded? skewed! → parity ok · Compute Vertex GPU → online store',
      ],
      metrics: { inferMs: { v: 32, tone: 'good' }, parity: { v: 'Feature Store', tone: 'good' }, grounded: 'parity ok', quota: 'online store' },
      scene: scene(
        {
          checkout: checkout(88, 240, { sub: 'lookup customer_id' }),
          fsZone: zone(364, 182, 334, 244, 'Vertex AI Feature Store', { tone: 'teal', sub: 'single feature source' }),
          offStore: box(364, 122, 'Offline Store (BQ)', { icon: 'disk', tone: 'violet', sub: 'batch training history' }),
          onStore: box(364, 240, 'Online Store', { icon: 'zap', tone: 'teal', sub: '< 5 ms serving sync', tags: [tag('parity ok', 'green')] }),
          endpoint: box(702, 182, 'Vertex Endpoint', { icon: 'chart', tone: 'violet', sub: '32 ms total p99', tags: [tag('zero skew', 'green')] }),
          fsPanel: panel(400, 416, 'Feature Store eliminates training-serving skew', [
            '+ Offline Store trains models directly from BigQuery tables',
            '+ Online Store syncs exact features for < 5 ms lookups',
          ], { w: 555 }),
        },
        {
          off2on: link('offStore', 'onStore', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'sync' }),
          c2on: link('checkout', 'onStore', { tone: 'blue', label: 'entity key' }),
          on2ep: link('onStore', 'endpoint', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'green', label: 'exact feats', mid: 0.7, labelAt: 0.35 }),
          c2ep: link('offStore', 'endpoint', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'dashed', tone: 'violet', label: 'trained v2', mid: 0.7, labelAt: 0.35 }),
        },
        [
          { path: ['off2on'], kind: 'event', rate: 0.6 },
          { path: ['c2on', 'on2ep'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Hallucinate',
      chapter: 'problem',
      title: 'An ungrounded LLM invents fake Nimbus Shop return policies',
      body: [
        'Next, Nimbus Shop launches a shopper chat bot backed by Gemini on Vertex AI.',
        'Without access to Nimbus Shop’s actual 30-day return rules, the model guesses from pretraining weights. It invents a “90-day free return” promise, a classic <span class="term">hallucination</span>.',
      ],
      callout: { kind: 'warn', text: 'Foundation models freeze general knowledge at training time; never rely on parametric weights for company-specific policies.' },
      changes: [
        '+ Shopper Support, Gemini (Ungrounded), Fake 90-Day Policy & Why ungrounded LLMs fabricate facts',
        '− Checkout API, Vertex AI Feature Store, Offline Store (BQ), Online Store, Vertex Endpoint & Feature Store eliminates training-serving skew',
        '~ Infer p99 32 → 340 · Features Feature Store → no policy · Grounded? parity ok → hallucinated! · Compute online store → RPM / TPM',
      ],
      metrics: { inferMs: 340, parity: 'no policy', grounded: { v: 'hallucinated!', tone: 'bad' }, quota: 'RPM / TPM' },
      scene: scene(
        {
          shoppers: shoppers(96, 180, { sub: 'asks return window' }),
          gemini: box(386, 180, 'Gemini (Ungrounded)', { icon: 'chart', tone: 'red', sub: 'no store policy docs', tags: [tag('hallucinated!', 'red')] }),
          fakeAns: box(684, 180, 'Fake 90-Day Policy', { icon: 'alert', tone: 'red', sub: 'confident wrong claim' }),
          halPanel: panel(400, 412, 'Why ungrounded LLMs fabricate facts', [
            '! Gemini has zero visibility into private Nimbus Shop PDFs',
            '! guesses plausible-sounding "90-day free returns" anyway',
          ], { w: 555 }),
        },
        {
          s2g: link('shoppers', 'gemini', { tone: 'amber', label: 'return policy?' }),
          g2f: link('gemini', 'fakeAns', { tone: 'red', label: '90-day guess' }),
        },
        [
          { path: ['s2g', 'g2f'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Vector RAG',
      chapter: 'solution',
      title: 'RAG grounds Gemini prompts with Vector Search over policy docs',
      body: [
        'Adopt <span class="term">RAG</span> (Retrieval-Augmented Generation): chunk Nimbus Shop return PDFs into numeric <span class="term">embeddings</span> and index them in <span class="term">Vertex AI Vector Search</span>.',
        'At query time, Vector Search retrieves the top matching policy snippets and injects them into Gemini’s prompt, achieving <span class="term">grounding</span> on verified 30-day rules.',
      ],
      callout: { kind: 'insight', text: 'Updating a return rule only re-indexes the changed policy chunk instead of retraining an entire LLM.' },
      changes: [
        '+ Return Policy PDFs, Vector Search, Gemini + Grounded & Grounded RAG pipeline over company policies',
        '− Gemini (Ungrounded), Fake 90-Day Policy & Why ungrounded LLMs fabricate facts',
        '~ Infer p99 340 → 420 · Features no policy → RAG synced · Grounded? hallucinated! → yes (policy) · Compute RPM / TPM → Vector + LLM',
      ],
      metrics: { inferMs: { v: 420, tone: 'none' }, parity: { v: 'RAG synced', tone: 'good' }, grounded: { v: 'yes (policy)', tone: 'good' }, quota: 'Vector + LLM' },
      scene: scene(
        {
          docs: box(96, 114, 'Return Policy PDFs', { icon: 'file', tone: 'teal', sub: 'chunks + embeddings' }),
          shoppers: shoppers(96, 248, { sub: 'asks return window' }),
          vec: box(384, 180, 'Vector Search', { icon: 'search', tone: 'teal', sub: 'top-k policy chunks', tags: [tag('grounded context', 'green')] }),
          gemini: box(684, 180, 'Gemini + Grounded', { icon: 'chart', tone: 'violet', sub: 'cites 30-day rule', tags: [tag('yes (policy)', 'green')] }),
          ragPanel: panel(400, 412, 'Grounded RAG pipeline over company policies', [
            '+ policy chunks -> embedding vectors -> Vector Search index',
            '+ retrieved snippets ground Gemini to answer "30 days"',
          ], { w: 560 }),
        },
        {
          d2v: link('docs', 'vec', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'dashed', tone: 'teal', label: 'index', mid: 0.45 }),
          s2v: link('shoppers', 'vec', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'blue', label: 'embed ask', mid: 0.45 }),
          v2g: link('vec', 'gemini', { tone: 'green', label: 'ask + chunks' }),
        },
        [
          { path: ['d2v'], kind: 'event', rate: 0.5 },
          { path: ['s2v', 'v2g'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Match latency, token quotas, and grounding across the AI stack',
      body: [
        'Each ML tier balances speed, ops effort, and quotas differently. BigQuery ML scores tabular batches cheaply in SQL; Vertex AI Endpoints plus Feature Store hit ~32 ms for real-time fraud.',
        'Gemini with RAG handles open-ended support text at ~420 ms while consuming regional requests-per-minute (RPM) and tokens-per-minute (TPM) quotas under <code>aiplatform.googleapis.com</code>.',
      ],
      callout: { kind: 'tip', text: 'Cache common RAG answers, keep prompts concise to protect TPM quota, and use tabular ML when structured rules suffice.' },
      changes: [
        '+ Batch Churn SQL, BigQuery ML, Checkout Fraud, Endpoint + Store, Policy Chat & AI workload selection trade-offs',
        '− Return Policy PDFs, Shopper Support, Vector Search, Gemini + Grounded & Grounded RAG pipeline over company policies',
        '~ Features RAG synced → tiered stack · Grounded? yes (policy) → yes (RAG) · Compute Vector + LLM → right-sized',
      ],
      metrics: { inferMs: 420, parity: 'tiered stack', grounded: 'yes (RAG)', quota: 'right-sized' },
      scene: scene(
        {
          sBq: box(130, 70, 'Batch Churn SQL', { icon: 'disk', tone: 'teal', sub: 'millions of rows' }),
          tBq: box(616, 70, 'BigQuery ML', { icon: 'chart', tone: 'violet', sub: '450 ms · zero export' }),
          sEp: box(130, 162, 'Checkout Fraud', { icon: 'service', tone: 'blue', sub: 'live payment score' }),
          tEp: box(616, 162, 'Endpoint + Store', { icon: 'zap', tone: 'teal', sub: '32 ms · Feature Store' }),
          sRag: box(130, 254, 'Policy Chat', { icon: 'users', tone: 'slate', sub: 'open-ended text' }),
          tRag: box(616, 254, 'Gemini + Vector RAG', { icon: 'search', tone: 'violet', sub: '420 ms · RPM / TPM', tags: [tag('grounded', 'green')] }),
          cmpPanel: panel(400, 414, 'AI workload selection trade-offs', [
            '+ BigQuery ML     : lowest ops for batch SQL predictions',
            '> Endpoint+Store  : ~32 ms online ML with zero feature skew',
            '! Gemini + RAG    : grounded answers, higher ms & TPM quota',
          ], { w: 565 }),
        },
        {
          m1: link('sBq', 'tBq', { tone: 'violet', label: 'SQL CREATE MODEL' }),
          m2: link('sEp', 'tEp', { tone: 'teal', label: 'online gRPC' }),
          m3: link('sRag', 'tRag', { tone: 'green', label: 'Vector + prompt' }),
        },
        [
          { path: ['m1'], kind: 'fetch', rate: 0.6 },
          { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['m3'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Use <b>BigQuery ML</b> (<code>CREATE MODEL</code>, <code>ML.PREDICT</code>) to train and batch-score tabular models directly in SQL without exporting terabytes.</li>
          <li>Move custom deep models and sub-35 ms serving to <b>Vertex AI</b> (<code>aiplatform.googleapis.com</code>, <code>roles/aiplatform.user</code>) using <b>Model Registry</b> and <b>Endpoints</b>.</li>
          <li>Eliminate <b>training-serving skew</b> with <b>Vertex AI Feature Store</b> pairing a BigQuery <b>offline store</b> and millisecond <b>online store</b>.</li>
          <li>Stop LLM <b>hallucinations</b> using <b>RAG</b>: index chunked policy <b>embeddings</b> in <b>Vector Search</b> for prompt <b>grounding</b>.</li>
          <li>Choose the lightest tier that meets your latency, feature parity, and RPM/TPM quota requirements.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Build, Artifact Registry & Cloud Deploy</b>. Immutable digests, vulnerability scans, and safe progressive rollouts.' },
      metrics: { inferMs: 420, parity: 'tiered stack', grounded: 'yes (RAG)', quota: 'right-sized' },
      scene: scene(
        {
          sBq: box(130, 70, 'Batch Churn SQL', { icon: 'disk', tone: 'teal', sub: 'millions of rows' }),
          tBq: box(616, 70, 'BigQuery ML', { icon: 'chart', tone: 'violet', sub: '450 ms · zero export' }),
          sEp: box(130, 162, 'Checkout Fraud', { icon: 'service', tone: 'blue', sub: 'live payment score' }),
          tEp: box(616, 162, 'Endpoint + Store', { icon: 'zap', tone: 'teal', sub: '32 ms · Feature Store' }),
          sRag: box(130, 254, 'Policy Chat', { icon: 'users', tone: 'slate', sub: 'open-ended text' }),
          tRag: box(616, 254, 'Gemini + Vector RAG', { icon: 'search', tone: 'violet', sub: '420 ms · RPM / TPM', tags: [tag('grounded', 'green')] }),
          cmpPanel: panel(400, 414, 'AI workload selection trade-offs', [
            '+ BigQuery ML     : lowest ops for batch SQL predictions',
            '> Endpoint+Store  : ~32 ms online ML with zero feature skew',
            '! Gemini + RAG    : grounded answers, higher ms & TPM quota',
          ], { w: 565 }),
        },
        {
          m1: link('sBq', 'tBq', { tone: 'violet', label: 'SQL CREATE MODEL' }),
          m2: link('sEp', 'tEp', { tone: 'teal', label: 'online gRPC' }),
          m3: link('sRag', 'tRag', { tone: 'green', label: 'Vector + prompt' }),
        },
        [
          { path: ['m1'], kind: 'fetch', rate: 0.6 },
          { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['m3'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
