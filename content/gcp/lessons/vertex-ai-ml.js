import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Data/App callers on the left, ML/Feature/RAG tiers in center, predictions/targets on the right.
const bq = (x = 96, y = 180, o = {}) => box(x, y, 'BigQuery Warehouse', { icon: 'chart', tone: 'violet', ...o });
const checkout = (x = 96, y = 180, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const shoppers = (x = 96, y = 180, o = {}) => box(x, y, 'Shopper Support', { icon: 'users', tone: 'slate', ...o });

const compareScene = () => scene(
  {
    sBq: box(130, 70, 'Batch Churn SQL', { icon: 'disk', tone: 'teal', sub: 'millions of rows' }),
    tBq: box(616, 70, 'BigQuery ML', { icon: 'chart', tone: 'violet', sub: 'batch SQL · zero export' }),
    sEp: box(130, 162, 'Checkout Fraud', { icon: 'service', tone: 'blue', sub: 'live payment score' }),
    tEp: box(616, 162, 'Endpoint + Store', { icon: 'zap', tone: 'teal', sub: '~32 ms here' }),
    sRag: box(130, 254, 'Policy Chat', { icon: 'users', tone: 'slate', sub: 'open-ended text' }),
    tRag: box(616, 254, 'Gemini + Vector RAG', { icon: 'search', tone: 'violet', sub: '~420 ms here', tags: [tag('on policies', 'green')] }),
    cmpPanel: panel(400, 414, 'AI workload selection trade-offs', [
      '+ BigQuery ML: batch SQL (ML.PREDICT), not online',
      '> Endpoint + Store: ~32 ms here, same features',
      '! Gemini + RAG: ~420 ms here; PayGo can 429',
    ], { w: 565 }),
  },
  {
    m1: link('sBq', 'tBq', { tone: 'violet', label: 'SQL ML.PREDICT' }),
    m2: link('sEp', 'tEp', { tone: 'teal', label: 'online predict' }),
    m3: link('sRag', 'tRag', { tone: 'green', label: 'Vector + prompt' }),
  },
  [
    { path: ['m1'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.6 },
    { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['m3'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.7 },
  ],
);

export default {
  id: 'vertex-ai-ml',
  title: 'BigQuery ML & Vertex AI',
  summary: 'Train SQL models in BigQuery ML, serve Vertex AI endpoints with Feature Store, and ground Gemini via RAG.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'inferMs', label: 'Online p99', unit: 'ms', better: 'lower' },
    { key: 'dataSrc', label: 'Input source' },
    { key: 'quality', label: 'Output state' },
    { key: 'compute', label: 'Compute / Quota' },
  ],
  legend: [
    ['http', 'online request'],
    ['fetch', 'feature / vector lookup'],
    ['event', 'data / sync'],
    ['ack', 'prediction / result'],
    ['fail', 'OOM / crash'],
  ],
  goals: [
    { text: 'Why BigQuery ML trains tabular models in SQL without exporting terabytes', step: 2 },
    { text: 'When custom neural models move to Vertex AI training, Model Registry, and Endpoints', step: 3 },
    { text: 'How Vertex AI Feature Store prevents training-serving skew across offline and online paths', step: 6 },
    { text: 'How RAG grounds Gemini on the shop’s return-policy documents', step: 8 },
    { text: 'How to trade latency, quotas, and grounding across ML options', step: 9 },
  ],
  quiz: [
    {
      q: 'Analytics wants a baseline logistic-regression churn model over the 4,000 GiB <code>curated.orders</code> table in BigQuery. What avoids exporting terabytes of data?',
      options: [
        'Export orders as Parquet to Cloud Storage and run a Vertex AI custom GPU training job',
        'Run CREATE MODEL with LOGISTIC_REG in BigQuery ML to train and score in place in SQL',
        'Sync all historical orders into Vertex AI Feature Store so SQL can query online nodes',
      ],
      answer: 1,
      why: 'BigQuery ML runs <code>CREATE MODEL</code> and <code>ML.PREDICT</code> inside BigQuery slots, keeping terabytes in place with zero egress. Exporting to Cloud Storage moves all 4,000 GiB out, and Feature Store serves low-latency online lookups rather than replacing bulk SQL training.',
    },
    {
      q: 'Checkout deploys <code>fraud_nn</code> v2 to a Vertex AI Endpoint alongside v1. How do you test 10% of live traffic safely without changing Checkout’s URL?',
      options: [
        'Create a second Vertex AI Endpoint and hardcode a 10% random branch in Checkout Go code',
        'Register v2 in Model Registry with a production alias and delete v1 before deploying',
        'Update the Endpoint’s traffic split to route 90% to v1 and 10% to v2 across replicas',
      ],
      answer: 2,
      why: 'One Vertex AI Endpoint can host multiple deployed models and split incoming prediction traffic by percentage, while scaling replicas independently. Deleting v1 removes safe rollback, and a second endpoint forces app-side routing changes.',
    },
    {
      q: 'Checkout’s fraud model trained in BigQuery on <code>orders_7d</code> by UTC day, while Checkout computes a rolling 168-hour window in Go. What happens in production, and what fixes it?',
      options: [
        'Predictions succeed with 200 OK while accuracy drops from skew; serve both paths via Feature Store',
        'Vertex AI Endpoints reject mismatched inputs with HTTP 400; rewrite the Go window using UTC dates',
        'BigQuery drops older rows from the offline table at runtime; increase Endpoint GPU replica counts',
      ],
      answer: 0,
      why: 'Computing features differently in training and serving causes training-serving skew: requests return HTTP 200, yet live accuracy silently degrades. Registering features once in Vertex AI Feature Store keeps BigQuery training and Bigtable online lookups aligned. Rewriting Go logic still risks timezone or null-handling drift.',
    },
    {
      q: 'Nimbus Shop’s Gemini support bot invents a fake “90-day free return” promise instead of citing the real 30-day rule. Which change grounds the reply on the shop’s policy?',
      options: [
        'Lower Gemini’s temperature setting to zero so the model stops inventing policy claims',
        'Fine-tune Gemini’s base weights on past support tickets every time a policy changes',
        'Index chunked policy embeddings in Vector Search and ground prompts at query time via RAG',
      ],
      answer: 2,
      why: 'RAG fetches the current 30-day policy chunks from Vector Search and places them in Gemini’s prompt, so the reply is grounded on those shop documents. The model can still ignore a chunk. Temperature zero only repeats the same guess, and fine-tuning bakes in text that goes stale when a sentence changes.',
    },
    {
      q: 'Checkout needs sub-35 ms fraud scoring, nightly churn runs over millions of BigQuery rows, and Gemini RAG sometimes gets HTTP 429 on shared pay-as-you-go. Which plan fits?',
      options: [
        'Score Checkout on a Vertex Endpoint with Feature Store, batch churn in BigQuery ML, and add global endpoints or backoff for Gemini',
        'Run Checkout fraud in BigQuery ML ML.PREDICT, move nightly churn to GPU Endpoints, and raise BigQuery Editions max slots for Gemini',
        'Route both Checkout fraud and nightly churn through Gemini RAG so every prediction shares one pay-as-you-go pool for the whole shop',
      ],
      answer: 0,
      why: 'Match the job to the system. An endpoint with Feature Store is the online fraud path (about 32 ms in this example). BigQuery ML runs the nightly SQL batch. A 429 on pay-as-you-go Gemini is shared-pool contention: use the global endpoint and backoff, or buy Provisioned Throughput. BigQuery slots do not govern Gemini, and <code>ML.PREDICT</code> is not an online endpoint.',
    },
  ],
  steps: [
    {
      short: 'Data export',
      chapter: 'problem',
      title: 'Exporting terabytes to laptops stalls ML before training starts',
      body: [
        'Nimbus Shop wants churn and fraud predictions from 4,000 GiB of order history in BigQuery (<code>curated.orders</code> in project <code>nimbus-analytics</code>).',
        'Exporting files to Cloud Storage, then pulling them onto a laptop, crashes with an out-of-memory error. The CSV is a stale copy with its own permissions.',
      ],
      callout: { kind: 'warn', text: 'Copying warehouse tables onto laptops wastes time and download egress, creates stale data, and splits IAM across two stores.' },
      metrics: { inferMs: null, dataSrc: { v: 'laptop CSV!', tone: 'bad' }, quality: { v: 'OOM crash!', tone: 'bad' }, compute: { v: 'laptop RAM!', tone: 'bad' } },
      scene: scene(
        {
          bq: bq(110, 180, { sub: 'curated.orders · 4,000 GiB' }),
          gcs: box(416, 180, 'GCS CSV Export', { icon: 'disk', tone: 'amber', sub: 'stale snapshot copy' }),
          laptop: box(690, 180, 'Training Laptop', { icon: 'code', tone: 'red', state: 'down', sub: 'RAM exhausted!', tags: [tag('OOM crash!', 'red')] }),
          expPanel: panel(400, 412, 'Why exporting warehouse data to laptops breaks', [
            '! moving 4,000 GiB out of BigQuery stalls pipelines and leaks copies',
            '! model weights train on stale CSVs divorced from prod SQL',
          ], { w: 565 }),
        },
        {
          b2g: link('bq', 'gcs', { tone: 'amber', label: 'export CSVs' }),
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
        'Keep tabular training in the warehouse with <span class="term">BigQuery ML</span> (BQML), BigQuery’s SQL engine for building and scoring models.',
        'Analysts run <code>CREATE MODEL</code> with <code>LOGISTIC_REG</code> on BigQuery slots to train fraud models. Then <code>ML.PREDICT</code> scores tables as a batch SQL query, and no bytes leave BigQuery.',
      ],
      callout: { kind: 'insight', text: 'BigQuery ML also supports boosted trees (XGBoost), k-means, time-series forecasting (<code>ML.FORECAST</code>), and remote calls to Vertex AI. Note: BigQuery ML requires On-Demand, Enterprise, or Enterprise Plus.' },
      changes: [
        '+ Data Analyst, BigQuery ML (In-Place), curated.orders, curated.fraud_lr & In-place SQL training & batch scoring',
        '− BigQuery Warehouse, GCS CSV Export, Training Laptop & Why exporting warehouse data to laptops breaks',
        '~ Input source laptop CSV! → BQ tables · Output state OOM crash! → batch SQL ok · Compute / Quota laptop RAM! → BigQuery slots',
      ],
      metrics: { inferMs: null, dataSrc: { v: 'BQ tables', tone: 'good' }, quality: { v: 'batch SQL ok', tone: 'good' }, compute: 'BigQuery slots' },
      scene: scene(
        {
          analyst: box(96, 180, 'Data Analyst', { icon: 'user', tone: 'slate', sub: 'CREATE MODEL SQL' }),
          bqZone: zone(534, 180, 480, 212, 'BigQuery ML (In-Place)', { tone: 'violet', sub: 'zero data export' }),
          bqData: box(386, 184, 'curated.orders', { icon: 'disk', tone: 'teal', sub: '4,000 GiB stays put' }),
          bqModel: box(664, 184, 'curated.fraud_lr', { icon: 'chart', tone: 'violet', sub: 'LOGISTIC_REG · batch SQL', tags: [tag('SQL ML.PREDICT', 'green')] }),
          bqmlPanel: panel(400, 412, 'In-place SQL training & batch scoring', [
            '+ CREATE OR REPLACE MODEL curated.fraud_lr OPTIONS(...)',
            '+ trains and batch-scores inside BigQuery slots; no CSV copies',
          ], { w: 560 }),
        },
        {
          a2d: link('analyst', 'bqData', { tone: 'violet', label: 'SQL train' }),
          d2m: link('bqData', 'bqModel', { tone: 'teal', label: 'in-place' }),
        },
        [{ path: ['a2d', 'd2m'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Vertex AI',
      chapter: 'tradeoff',
      title: 'Custom deep models move to Vertex AI training and Registry',
      body: [
        'BigQuery ML fits batch SQL. A custom net that must answer checkout in under 35 ms needs online serving, which BigQuery ML does not do.',
        '<span class="term">Vertex AI</span> (<code>aiplatform.googleapis.com</code>) is the separate platform for custom training, online prediction, and Gemini.',
        'Nimbus trains <code>fraud_nn</code> on a managed GPU job, then uploads it to <span class="term">Model Registry</span>, a catalog of model versions and lineage.',
      ],
      callout: { kind: 'tip', text: 'Setting <code>MODEL_REGISTRY = \'VERTEX_AI\'</code> in <code>CREATE MODEL</code> registers BigQuery ML models in the same Model Registry alongside custom PyTorch models.' },
      changes: [
        '+ BigQuery Warehouse, Vertex AI (aiplatform.googleapis.com), GPU Training, Model Registry & Managed GPU training + Model Registry',
        '− Data Analyst, BigQuery ML (In-Place), curated.orders, curated.fraud_lr & In-place SQL training & batch scoring',
        '~ Input source BQ tables → BQ train split · Output state batch SQL ok → registered v2 · Compute / Quota BigQuery slots → Vertex GPU',
      ],
      metrics: { inferMs: null, dataSrc: 'BQ train split', quality: 'registered v2', compute: 'Vertex GPU' },
      scene: scene(
        {
          bq: bq(96, 180, { sub: 'training split' }),
          vZone: zone(534, 180, 480, 212, 'Vertex AI (aiplatform.googleapis.com)', { tone: 'violet', sub: 'roles/aiplatform.user' }),
          trainer: box(386, 184, 'GPU Training', { icon: 'code', tone: 'blue', sub: 'custom PyTorch' }),
          registry: box(664, 184, 'Model Registry', { icon: 'layers', tone: 'violet', sub: 'fraud_nn v1 & v2', tags: [tag('versioned', 'green')] }),
          vPanel: panel(400, 412, 'Managed GPU training + Model Registry', [
            '+ Vertex AI provisions managed GPUs only for training runs',
            '+ Model Registry tracks v1/v2 artifacts, aliases & lineage',
          ], { w: 560 }),
        },
        {
          b2t: link('bq', 'trainer', { tone: 'violet', label: 'train split' }),
          t2r: link('trainer', 'registry', { tone: 'green', label: 'register v2' }),
        },
        [
          { path: ['b2t'], kind: 'event', rate: 0.7 },
          { path: ['t2r'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Endpoints',
      chapter: 'technique',
      title: 'Vertex AI Endpoints serve low-latency online predictions',
      body: [
        'Deploy <code>fraud_nn</code> to a <span class="term">Vertex AI Endpoint</span>, a serving resource that routes requests to autoscaled replicas and a traffic split.',
        'Checkout calls it over HTTPS. Dedicated endpoints also accept gRPC. The caller uses <code>roles/aiplatform.user</code>. In this example, fraud scoring is 28 ms p99.',
      ],
      callout: { kind: 'insight', text: 'Traffic splits test 10% of checkouts on v2 before full rollout. For strict least privilege, bind a custom role with <code>aiplatform.endpoints.predict</code> instead of broad <code>roles/aiplatform.user</code>.' },
      changes: [
        '+ Checkout API, Vertex Endpoint & Low-latency online serving & traffic splits',
        '− BigQuery Warehouse, GPU Training & Managed GPU training + Model Registry',
        '~ Online p99 unset → 28 · Input source BQ train split → app payload · Output state registered v2 → 90/10 canary · Compute / Quota Vertex GPU → Endpoint nodes',
      ],
      metrics: { inferMs: { v: 28, tone: 'good' }, dataSrc: 'app payload', quality: { v: '90/10 canary', tone: 'good' }, compute: 'Endpoint nodes' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'predicts at checkout' }),
          vZone: zone(524, 180, 444, 212, 'Vertex AI (aiplatform.googleapis.com)', { tone: 'violet', sub: '90% v1 · 10% v2 canary' }),
          endpoint: box(410, 184, 'Vertex Endpoint', { icon: 'chart', tone: 'violet', sub: '28 ms online p99', tags: [tag('autoscaled', 'green')] }),
          registry: box(636, 184, 'Model Registry', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'fraud_nn v1 & v2' }),
          epPanel: panel(400, 412, 'Low-latency online serving & traffic splits', [
            '+ Checkout scores each order in ~28 ms (this example)',
            '+ Endpoint splits traffic & autoscales replicas per model',
          ], { w: 555 }),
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
        'In BigQuery training, <code>orders_7d</code> counts orders by UTC calendar day, and offline evaluation scores 0.94 AUC. At serving time, Checkout computes a rolling 168-hour window in Go.',
        'One feature computed two ways is <span class="term">training-serving skew</span>: the training value and the serving value disagree, and the endpoint still returns HTTP 200.',
      ],
      callout: { kind: 'warn', text: 'Duplicating feature SQL in Python or Go almost always drifts over timezones, null handling, or late updates.' },
      changes: [
        '+ BigQuery Warehouse, Offline Train, Prediction Drift & Why duplicate feature logic causes skew',
        '− Vertex AI (aiplatform.googleapis.com), Model Registry & Low-latency online serving & traffic splits',
        '~ Vertex Endpoint flagged with mismatched live features',
        '~ Input source app payload → skewed input! · Output state 90/10 canary → silent drift!',
      ],
      metrics: { inferMs: 28, dataSrc: { v: 'skewed input!', tone: 'bad' }, quality: { v: 'silent drift!', tone: 'bad' }, compute: 'Endpoint nodes' },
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
          { path: ['b2t'], kind: 'event', rate: 0.6 },
          { path: ['c2e', 'e2d'], kind: 'http', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Feat Store',
      chapter: 'solution',
      title: 'Vertex AI Feature Store unifies offline and online features',
      body: [
        'Register shared feature tables once in <span class="term">Vertex AI Feature Store</span>, a managed registry linking BigQuery sources to low-latency serving.',
        'BigQuery acts as the <span class="term">offline store</span> for point-in-time training via Feature Groups.',
        'A Bigtable-backed <span class="term">online store</span> syncs Feature Views and serves those values for low-latency reads. Checkout fetches features and scores in 32 ms total here.',
      ],
      callout: { kind: 'tip', text: 'BigQuery point-in-time functions like <code>ML.FEATURES_AT_TIME</code> read only values known before each order, preventing future leakage. Legacy Featurestore and Optimized online serving were deprecated in 2026 in favor of BigQuery plus Bigtable.' },
      changes: [
        '+ Vertex AI Feature Store, Offline (BigQuery), Online Store & One feature definition for train and serve',
        '− BigQuery Warehouse, Offline Train, Prediction Drift & Why duplicate feature logic causes skew',
        '~ Checkout API fetches synced features first, then calls Vertex Endpoint cleanly',
        '~ Online p99 28 → 32 · Input source skewed input! → Feature Store · Output state silent drift! → parity ok · Compute / Quota Endpoint nodes → Endpoint + Bigtable',
      ],
      metrics: { inferMs: { v: 32, tone: 'good' }, dataSrc: { v: 'Feature Store', tone: 'good' }, quality: { v: 'parity ok', tone: 'good' }, compute: 'Endpoint + Bigtable' },
      scene: scene(
        {
          fsZone: zone(400, 128, 464, 174, 'Vertex AI Feature Store', { tone: 'teal', sub: 'single feature source' }),
          offStore: box(266, 134, 'Offline (BigQuery)', { icon: 'disk', tone: 'violet', sub: 'Feature Groups · train' }),
          onStore: box(528, 134, 'Online Store', { icon: 'zap', tone: 'teal', sub: 'Bigtable · Feature View' }),
          checkout: checkout(92, 288, { sub: 'fetches + predicts' }),
          endpoint: box(696, 288, 'Vertex Endpoint', { icon: 'chart', tone: 'violet', sub: '32 ms total p99', tags: [tag('same features', 'green')] }),
          fsPanel: panel(400, 418, 'One feature definition for train and serve', [
            '+ Offline (BQ): point-in-time Feature Groups feed training',
            '+ Online Store: syncs Feature Views into Bigtable for reads',
          ], { w: 565 }),
        },
        {
          off2on: link('offStore', 'onStore', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'teal', label: 'sync' }),
          c2on: link('checkout', 'onStore', { fromSide: 't', toSide: 'b', tone: 'blue', label: 'fetch feats', mid: 0.30, labelAt: 0.42 }),
          c2ep: link('checkout', 'endpoint', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'predict + feats (32 ms)' }),
        },
        [
          { path: ['off2on'], kind: 'event', rate: 0.6 },
          { path: ['c2on'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2ep'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Hallucinate',
      chapter: 'problem',
      title: 'An ungrounded LLM invents fake Nimbus Shop return policies',
      body: [
        'Next, Nimbus Shop launches a shopper support bot backed by Gemini on Vertex AI (~340 ms p99 in this example).',
        'Without the shop’s 30-day return policy, Gemini guesses from its training weights. It invents a “90-day free return” promise. That is a <span class="term">hallucination</span>: a confident claim the shop’s documents do not support.',
      ],
      callout: { kind: 'warn', text: 'Foundation models freeze general knowledge at training time; never rely on memorized training weights for company-specific policies.' },
      changes: [
        '+ Shopper Support, Gemini (Ungrounded), Fake 90-Day Policy & Why ungrounded LLMs fabricate facts',
        '− Checkout API, Vertex AI Feature Store, Offline (BigQuery), Online Store, Vertex Endpoint & Feature Store eliminates training-serving skew',
        '~ Online p99 32 → 340 · Input source Feature Store → none (weights) · Output state parity ok → hallucinated! · Compute / Quota Endpoint + Bigtable → Gemini PayGo',
      ],
      metrics: { inferMs: { v: 340, tone: 'none' }, dataSrc: { v: 'none (weights)', tone: 'bad' }, quality: { v: 'hallucinated!', tone: 'bad' }, compute: 'Gemini PayGo' },
      scene: scene(
        {
          shoppers: shoppers(96, 180, { sub: 'asks return window' }),
          gemini: box(386, 180, 'Gemini (Ungrounded)', { icon: 'chart', tone: 'red', sub: '~340 ms · no policy docs', tags: [tag('hallucinated!', 'red')] }),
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
          { path: ['s2g'], kind: 'http', rate: 0.8 },
          { path: ['g2f'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Vector RAG',
      chapter: 'solution',
      title: 'RAG grounds Gemini prompts with Vector Search over policy docs',
      body: [
        'Adopt <span class="term">RAG</span> (Retrieval-Augmented Generation): at question time, fetch return-policy text and place it in Gemini’s prompt.',
        'Chunk the PDFs, map each chunk to an <span class="term">embedding</span> (a numeric vector), and index those vectors in <span class="term">Vertex AI Vector Search</span>, a managed similarity index.',
        'The bot fetches the closest chunks and calls Gemini (~420 ms here). <span class="term">Grounding</span> attaches retrieved shop policy text to the prompt. The model can still invent a line the chunks do not contain.',
      ],
      callout: { kind: 'insight', text: 'Updating a return rule only re-indexes the changed chunk instead of retraining an LLM. Vertex AI RAG Engine can also orchestrate chunking and retrieval for you.' },
      changes: [
        '+ Return Policy PDFs, Vector Search, Support Bot, Gemini (Grounded) & Grounded RAG pipeline over company policies',
        '− Gemini (Ungrounded), Fake 90-Day Policy & Why ungrounded LLMs fabricate facts',
        '~ Online p99 340 → 420 · Input source none (weights) → Vector Search · Output state hallucinated! → on policy docs · Compute / Quota Gemini PayGo → Vector + Gemini',
      ],
      metrics: { inferMs: { v: 420, tone: 'none' }, dataSrc: { v: 'Vector Search', tone: 'good' }, quality: { v: 'on policy docs', tone: 'good' }, compute: 'Vector + Gemini' },
      scene: scene(
        {
          docs: box(96, 114, 'Return Policy PDFs', { icon: 'file', tone: 'teal', sub: 'chunks -> embeddings' }),
          vec: box(386, 114, 'Vector Search', { icon: 'search', tone: 'teal', sub: 'IndexEndpoint · top-k' }),
          shoppers: shoppers(96, 250, { sub: 'asks return window' }),
          bot: box(386, 250, 'Support Bot', { icon: 'service', tone: 'blue', sub: 'embeds ask + prompt' }),
          gemini: box(688, 250, 'Gemini (Grounded)', { icon: 'chart', tone: 'violet', sub: 'on policy chunks · ~420 ms', tags: [tag('on policies', 'green')] }),
          ragPanel: panel(400, 412, 'Grounded RAG pipeline over company policies', [
            '+ policy chunks -> embeddings -> Vector Search IndexEndpoint',
            '+ bot puts shop policy chunks into the Gemini prompt',
          ], { w: 560 }),
        },
        {
          d2v: link('docs', 'vec', { style: 'dashed', tone: 'teal', label: 'index' }),
          s2b: link('shoppers', 'bot', { tone: 'blue', label: 'policy ask' }),
          b2v: link('bot', 'vec', { fromSide: 't', toSide: 'b', tone: 'teal', label: 'top-k chunks' }),
          b2g: link('bot', 'gemini', { tone: 'green', label: 'prompt + chunks' }),
        },
        [
          { path: ['d2v'], kind: 'event', rate: 0.5 },
          { path: ['b2v'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['s2b', 'b2g'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Match latency, quotas, and grounding across the AI stack',
      body: [
        'BigQuery ML scores tabular batches as SQL queries, not through an online endpoint. In this example, a Vertex AI Endpoint plus Feature Store scores live fraud in about 32 ms.',
        'Pay-as-you-go Gemini on <code>aiplatform.googleapis.com</code> uses <span class="term">Standard PayGo</span>, shared capacity with an organization token threshold and no fixed per-project request cap.',
        'RAG over the shop’s policy documents is about 420 ms here. A sharp burst can return HTTP 429 when that shared pool is busy.',
      ],
      callout: { kind: 'tip', text: 'Use the global endpoint and exponential backoff when Standard PayGo returns 429. Buy Provisioned Throughput when you need dedicated capacity.' },
      changes: [
        '+ Batch Churn SQL, BigQuery ML, Checkout Fraud, Endpoint + Store, Policy Chat, Gemini + Vector RAG & AI workload selection trade-offs',
        '− Return Policy PDFs, Vector Search, Shopper Support, Support Bot, Gemini (Grounded) & Grounded RAG pipeline over company policies',
        '~ Online p99 420 → unset (varies by tier) · Input source Vector Search → BQ / FS / Vector · Output state on policy docs → right-sized · Compute / Quota Vector + Gemini → slots / nodes / PayGo',
      ],
      metrics: { inferMs: null, dataSrc: 'BQ / FS / Vector', quality: 'right-sized', compute: 'slots / nodes / PayGo' },
      scene: compareScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Use <b>BigQuery ML</b> (<code>CREATE MODEL</code>, <code>ML.PREDICT</code>) to train and batch-score tabular models in SQL without exporting terabytes.</li>
          <li>Move custom deep models and sub-35 ms serving to <b>Vertex AI</b> (<code>aiplatform.googleapis.com</code>, <code>roles/aiplatform.user</code>) using <b>Model Registry</b> and <b>Endpoints</b>.</li>
          <li>Avoid <b>training-serving skew</b> by training and serving the same <b>Vertex AI Feature Store</b> features (BigQuery offline, Bigtable online).</li>
          <li>Ground Gemini on shop policy text with <b>RAG</b>: index <b>embeddings</b> in <b>Vector Search</b> and attach the retrieved chunks. That reduces inventions. It does not remove them.</li>
          <li>Match the job to the system. When <b>Standard PayGo</b> returns 429, use the global endpoint, backoff, or Provisioned Throughput.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Build, Artifact Registry & Cloud Deploy</b>. Immutable digests, vulnerability scans, and safe progressive rollouts.' },
      metrics: { inferMs: null, dataSrc: 'BQ / FS / Vector', quality: 'right-sized', compute: 'slots / nodes / PayGo' },
      scene: compareScene(),
    },
  ],
};
