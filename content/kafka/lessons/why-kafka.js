import { box, log, zone, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast. Left: the services that take orders. Right: the four that need to hear about them.
// Steps 1–5 wire them together directly; from step 6 a log sits in the middle.
const W = 140;
const checkout = (y, o = {}) => box(86, y, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'takes orders', w: W, ...o });
const market = (o = {}) => box(86, 330, 'Marketplace', { icon: 'globe', tone: 'amber', sub: 'partner orders', w: W, ...o });

const CAST = {
  billing: [70, 'Billing', 'card', 'green', 'charges cards'],
  shipping: [190, 'Shipping', 'truck', 'teal', 'books parcels'],
  email: [310, 'Email', 'mail', 'pink', 'sends receipts'],
  analytics: [430, 'Analytics', 'chart', 'violet', 'dashboards'],
};
const IDS = Object.keys(CAST);

/** The four downstream services; `over` changes some of them: `{ email: { state: 'hot' } }`. */
const services = (over = {}) =>
  Object.fromEntries(
    IDS.map((id) => {
      const [y, label, icon, tone, sub] = CAST[id];
      return [id, box(700, y, label, { icon, tone, sub, w: W, ...over[id] })];
    }),
  );

/** Direct calls from one sender to all four services. Link ids: `c-billing`, `m-email`… */
const calls = (from, all = {}, over = {}) =>
  Object.fromEntries(IDS.map((id) => [`${from[0]}-${id}`, link(from, id, { tone: CAST[id][3], ...all, ...over[id] })]));
// A call: the request goes out, the caller waits, the response comes back.
const call = (id, o = {}) => ({ path: [id], kind: 'fetch', bounce: true, back: 'ack', rate: 0.6, ...o });
const callAll = (from, o = {}) => IDS.map((id) => call(`${from}-${id}`, o));
// With two senders the elbows are kept apart: Checkout turns early and arrives high, Marketplace late and low.
const fromCheckout = { mid: 0.3, toShift: -8 };
const fromMarket = { mid: 0.7, toShift: 8 };

// The log in the middle, each reader's place in it, and the links to and from it.
const orders = (from, to, marks = []) => log(420, 250, 'orders', { slots: 9, from, to, marks });
const at = {
  billing: (n) => mark(n, 'billing', 'green'),
  analytics: (n) => mark(n, 'analytics', 'violet'),
  fraud: (n) => mark(n, 'fraud', 'blue'),
  shipping: (n, tone = 'teal') => mark(n, 'shipping', tone, 'bottom'),
  email: (n) => mark(n, 'email', 'pink', 'bottom'),
};
const hub = (over = {}) => ({
  wc: link('checkout', 'orders'),
  wm: link('market', 'orders'),
  ...Object.fromEntries(IDS.map((id) => [`r-${id}`, link('orders', id, { tone: CAST[id][3], mid: 0.75, ...over[id] })])),
});
const fraud = (o = {}) => box(420, 440, 'Fraud check', { icon: 'shield', tone: 'blue', sub: 'new consumer', w: W, ...o });
const toFraud = link('orders', 'fraud', { tone: 'blue', fromShift: 15, toShift: 15 });
const kafka = zone(398, 247, 384, 150, 'Kafka', { tone: 'slate', sub: 'durable · distributed' });

const writes = (rate = 1) => ({ paths: [['wc'], ['wm']], rate });
const reads = (id, rate = 0.5) => ({ path: [`r-${id}`], rate });
const readAll = (rates = {}) => IDS.filter((id) => rates[id] !== 0).map((id) => reads(id, rates[id]));

export default {
  id: 'why-kafka',
  title: 'Why Kafka Exists',
  summary: 'Services that call each other directly drag each other down. A shared log in the middle sets them free.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'latency', label: 'Checkout latency', unit: 'ms', better: 'lower' },
    { key: 'integrations', label: 'Integrations', better: 'lower' },
    { key: 'lost', label: 'Orders failed/lost', better: 'lower' },
    { key: 'behind', label: 'Furthest behind', unit: 'orders' },
  ],
  legend: [['fetch', 'request'], ['ack', 'response'], ['fail', 'timeout'], 'record'],
  goals: [
    { text: 'What goes wrong when services call each other directly', step: 2 },
    { text: 'Why the wiring between services grows as N × M', step: 4 },
    { text: 'How a log in the middle separates writers from readers', step: 6 },
    { text: 'How the log absorbs slow readers, outages and spikes', step: 8 },
    { text: 'What Kafka is, and what it is used for', step: 11 },
  ],
  quiz: [
    {
      q: 'Checkout calls Billing, Shipping, Email and Analytics one after another and waits for each answer. Email starts taking 2 seconds. What does a customer notice?',
      options: ['Nothing: only the receipt arrives late', 'Every order takes over 2 seconds to confirm', 'Orders fail until Email has recovered'],
      answer: 1,
      why: 'A caller that waits is as slow as the slowest service it calls. With a log in between, Checkout would not wait for Email at all, and only the receipt would be late.',
    },
    {
      q: 'Two services take orders and four need to hear about them, all wired with direct calls. A fraud check is added as a fifth listener. Who has to change?',
      options: ['Only the new fraud check', 'All six existing services', 'Both senders, to call the new service'],
      answer: 2,
      why: 'With direct calls every sender must know every receiver: 2 × 4 becomes 2 × 5. With a log, the fraud check just starts reading and nobody upstream changes.',
    },
    {
      q: 'With the log in the middle, Shipping is down for ten minutes. What happens to the orders placed in that time?',
      options: ['Checkout holds them back and retries until Shipping answers', 'They are skipped: Shipping starts again with new orders', 'They stay in the log, and Shipping reads them when it is back'],
      answer: 2,
      why: 'Checkout only writes to the log and never talks to Shipping. Shipping’s place in the log stays where it stopped, so it carries on from there and misses nothing.',
    },
    {
      q: 'Checkout must know whether the card was accepted before it shows “order confirmed”. Why is writing an event to the log not enough for that?',
      options: ['A log announces what happened; it does not bring back an answer', 'A log is too slow for anything a customer waits for', 'Billing might read the event before Checkout has written it'],
      answer: 0,
      why: 'Writing to the log tells Checkout only that the record is stored, not what a consumer did with it. When the caller needs a reply right now, a direct call is still the tool.',
    },
  ],
  steps: [
    {
      short: 'Calls',
      chapter: 'setup',
      title: 'Checkout tells everyone itself',
      body: [
        'An online shop. When a customer pays, the Checkout service has to tell four others: Billing charges the card, Shipping books the parcel, Email sends the receipt, Analytics updates the sales dashboard.',
        'Checkout calls each of them directly and waits for every answer before it shows “order confirmed”. About 20 ms of its own work plus four calls of 40 ms each: 180 ms.',
      ],
      callout: { kind: 'tip', text: 'This is the simplest design there is, and for a small system it is fine. Watch what happens as the shop grows.' },
      metrics: { latency: 180, integrations: 4, lost: 0, behind: null },
      scene: scene({ checkout: checkout(250), ...services() }, calls('checkout'), callAll('c')),
    },
    {
      short: 'Slow',
      chapter: 'problem',
      title: 'One slow service slows every order',
      body: [
        'Email’s mail provider has a bad afternoon. Sending a receipt now takes 2 seconds instead of 40 ms.',
        'Checkout waits for that call like for any other. Every customer watches a spinner for more than two seconds, because of a receipt nobody would miss for a minute.',
      ],
      callout: { kind: 'warn', text: 'Services that call each other and wait are <b>coupled in time</b>: the caller is only as fast as the slowest thing it calls.' },
      changes: ['~ Email answers in 2 s instead of 40 ms', '~ Checkout latency 180 → 2140 ms'],
      metrics: { latency: { v: 2140, tone: 'bad' }, integrations: 4, lost: 0, behind: null },
      scene: scene(
        { checkout: checkout(250, { tags: [tag('waiting on Email', 'red')] }), ...services({ email: { state: 'hot', tags: [tag('2 s per call', 'red')] } }) },
        calls('checkout'),
        [call('c-billing'), call('c-shipping'), call('c-email', { speed: 45, rate: 0.5 }), call('c-analytics')],
      ),
    },
    {
      short: 'Down',
      chapter: 'problem',
      title: 'One dead service stops the shop',
      body: [
        'Shipping is redeployed and the new version crashes on start. For ten minutes nothing answers.',
        'Checkout’s call hangs until its 1-second timeout, and then there is no good choice. <b>Fail the order</b>: customers cannot buy because the parcel service is restarting. Or <b>ignore the error</b>: the order goes through, but Shipping never hears of it, and nobody resends it later.',
      ],
      callout: { kind: 'warn', text: 'Checkout is up only when all four services are up. Every service added to the chain makes the whole less reliable.' },
      changes: ['~ Email has recovered', '− Shipping is down', '~ 37 orders fail or never reach Shipping'],
      metrics: { latency: { v: 1140, tone: 'bad' }, integrations: 4, lost: { v: 37, tone: 'bad' }, behind: null },
      scene: scene(
        { checkout: checkout(250), ...services({ shipping: { state: 'down', tags: [tag('down for 10 min', 'red')] } }) },
        calls('checkout', {}, { shipping: { style: 'fail' } }),
        [call('c-billing'), { path: ['c-shipping'], kind: 'fetch', rate: 0.9 }, call('c-email'), call('c-analytics')],
      ),
    },
    {
      short: 'N × M',
      chapter: 'problem',
      title: 'Every new service multiplies the wiring',
      body: [
        'The shop starts selling through a partner marketplace. A new Marketplace service takes those orders and must tell the same four services, with its own copy of the calls, timeouts and retries.',
        'Two senders × four receivers = 8 integrations. Add a fifth receiver, say fraud checks, and both senders must change: 10. The wiring grows as N × M.',
      ],
      callout: { kind: 'insight', text: 'Senders must know every receiver. Whoever takes orders has to change code each time another team wants to hear about them.' },
      changes: ['+ Marketplace also takes orders', '~ Integrations 4 → 8', '~ Shipping is back; its 37 orders are not'],
      metrics: { latency: 180, integrations: { v: 8, tone: 'bad' }, lost: 37, behind: null },
      scene: scene(
        { checkout: checkout(170), market: market(), ...services() },
        { ...calls('checkout', fromCheckout), ...calls('market', fromMarket) },
        [...callAll('c', { rate: 0.45 }), ...callAll('m', { rate: 0.45 })],
      ),
    },
    {
      short: 'Spike',
      chapter: 'problem',
      title: 'A spike hits everyone at once',
      body: [
        'Sale day. Orders arrive ten times faster than usual. Because every order is four direct calls, all four services get ten times the load in the same second, whether they can take it or not.',
        'Billing’s card processor cannot. Its answers slow to seconds, Checkout’s requests pile up waiting for them, and customers start seeing timeouts.',
      ],
      callout: { kind: 'warn', text: 'With direct calls there is nowhere for work to wait. Every service must be sized for the worst minute of the year, or it drags the others down with it.' },
      changes: ['~ Traffic ×10', '~ Billing is overloaded and slow', '~ Checkout latency 180 → 3200 ms; orders time out'],
      metrics: { latency: { v: 3200, tone: 'bad' }, integrations: 8, lost: { v: 249, tone: 'bad' }, behind: null },
      scene: scene(
        {
          checkout: checkout(170, { tags: [tag('requests piling up', 'red')] }),
          market: market(),
          ...services({
            billing: { state: 'hot', load: 1, tags: [tag('overloaded', 'red')] },
            shipping: { load: 0.8 },
            email: { load: 0.85 },
            analytics: { load: 0.7 },
          }),
        },
        { ...calls('checkout', fromCheckout), ...calls('market', fromMarket) },
        [
          ...callAll('c', { rate: 1.8 }),
          ...callAll('m', { rate: 1.2 }),
          { path: ['-c-billing'], kind: 'fail', rate: 1.1, speed: 110 },
          { path: ['-m-billing'], kind: 'fail', rate: 0.7, speed: 110 },
        ],
      ),
    },
    {
      short: 'A log',
      chapter: 'solution',
      title: 'Write it down once, in the middle',
      body: [
        'Turn it around. Checkout stops telling each service. It writes down what happened, <em>order 1042 placed</em>, in one shared place and moves on: 25 ms. Marketplace does the same.',
        'That place is a <span class="term">log</span>: a list of records that only grows at the end. Whoever writes to it is a <span class="term">producer</span>; whoever reads it is a <span class="term">consumer</span>. The four services each read the log and do their work.',
      ],
      callout: { kind: 'insight', text: 'Six integrations, not eight, and the count grows as N + M: every service connects to the log, never to another service.' },
      changes: ['+ A log of orders in the middle', '− All 8 direct calls; integrations → 6', '~ Checkout latency 3200 → 25 ms'],
      metrics: { latency: { v: 25, tone: 'good' }, integrations: { v: 6, tone: 'good' }, lost: 0, behind: 0 },
      scene: scene({ checkout: checkout(170), market: market(), orders: orders(0, 4), ...services() }, hub(), [writes(), ...readAll()]),
    },
    {
      short: 'Own pace',
      chapter: 'solution',
      title: 'Everyone reads at their own pace',
      body: [
        'Each consumer keeps its own place in the log and moves on when it has finished a record. Billing and Shipping are at the end. Analytics loads in batches and is two behind.',
        'Email’s provider is slow again: Email is four orders behind. Those orders are not lost and nobody waits on them. They sit in the log until Email gets to them.',
      ],
      callout: { kind: 'tip', text: 'The numbers and markers on the log are the next lesson’s subject. For now: a marker shows how far that consumer has read.' },
      changes: ['+ A marker for each consumer’s place in the log', '~ Email is slow: 4 orders behind', '~ Checkout latency unchanged: 25 ms'],
      metrics: { latency: 25, integrations: 6, lost: 0, behind: 4 },
      scene: scene(
        {
          checkout: checkout(170),
          market: market(),
          orders: orders(0, 7, [at.billing(7), at.analytics(5), at.shipping(7), at.email(3)]),
          ...services({ email: { tags: [tag('slow: 4 behind', 'amber')] } }),
        },
        hub(),
        [writes(), ...readAll({ email: 0.25 })],
      ),
    },
    {
      short: 'Outage',
      chapter: 'solution',
      title: 'A dead consumer misses nothing',
      body: [
        'Shipping crashes again. This time nothing upstream notices: Checkout keeps appending, the other three keep reading.',
        'Shipping’s place stays where it stopped, at order 7. When it restarts it carries on from there, through everything that arrived meanwhile. No order fails, none is skipped, and nobody wrote retry code.',
      ],
      callout: { kind: 'insight', text: 'The log is a <b>buffer</b>: a record stays in it after it is written, so each consumer can pick it up whenever it is ready.' },
      changes: ['− Shipping is down', '~ Its place stays at 7; the log grows to 9', '~ Email has caught up'],
      metrics: { latency: 25, integrations: 6, lost: { v: 0, tone: 'good' }, behind: 2 },
      scene: scene(
        {
          checkout: checkout(170),
          market: market(),
          orders: orders(0, 9, [at.billing(9), at.analytics(7), at.shipping(7, 'red'), at.email(9)]),
          ...services({ shipping: { state: 'down', tags: [tag('down: resumes at 7', 'red')] } }),
        },
        hub({ shipping: { style: 'off' } }),
        [writes(), ...readAll({ shipping: 0 })],
      ),
    },
    {
      short: 'Buffer',
      chapter: 'solution',
      title: 'A spike fills the log, not the services',
      body: [
        'Sale day again, ten times the orders. Appending is cheap, so the log takes them as fast as Checkout and Marketplace can write.',
        'Each consumer keeps working at the speed it can manage. Billing is at its limit and falls a few orders behind, and so do the others. Nothing times out. When the rush is over, they catch up.',
      ],
      callout: { kind: 'tip', text: 'Consumers can be sized for the average load instead of the peak. The price is delay: during the spike a receipt may arrive a minute late.' },
      changes: ['~ Traffic ×10', '~ Shipping is back and carried on from 7', '~ All four are behind; none is failing'],
      metrics: { latency: 25, integrations: 6, lost: 0, behind: 7 },
      scene: scene(
        {
          checkout: checkout(170),
          market: market(),
          orders: orders(9, 18, [at.billing(15), at.analytics(11), at.shipping(14), at.email(12)]),
          ...services({
            billing: { load: 0.8, tags: [tag('3 behind', 'amber')] },
            shipping: { load: 0.7, tags: [tag('4 behind', 'amber')] },
            email: { load: 0.75, tags: [tag('6 behind', 'amber')] },
            analytics: { load: 0.6, tags: [tag('7 behind', 'amber')] },
          }),
        },
        hub(),
        [writes(3.6), ...readAll({ billing: 1.1, shipping: 1, email: 0.8, analytics: 0.8 })],
      ),
    },
    {
      short: 'Newcomer',
      chapter: 'solution',
      title: 'A new consumer, and nothing upstream changes',
      body: [
        'The fraud team wants to score every order. They deploy a Fraud check service and point it at the log. That is the whole project: no change to Checkout, no change to Marketplace, no deploy for either team.',
        'The orders written before Fraud check existed are still in the log, so it can start with the oldest one and work through history.',
      ],
      callout: { kind: 'insight', text: 'Reading uses nothing up. The same records serve all five consumers, each from its own place.' },
      changes: ['+ Fraud check reads the same log', '~ Integrations 6 → 7 (its own)', '~ Checkout and Marketplace: untouched'],
      metrics: { latency: 25, integrations: 7, lost: 0, behind: 6 },
      scene: scene(
        {
          checkout: checkout(170),
          market: market(),
          orders: orders(18, 27, [at.billing(27), at.analytics(25), at.fraud(21), at.shipping(27), at.email(25)]),
          ...services(),
          fraud: fraud({ tags: [tag('reading history', 'blue')] }),
        },
        { ...hub(), rf: toFraud },
        [writes(), ...readAll(), { path: ['rf'], rate: 1.4 }],
      ),
    },
    {
      short: 'Kafka',
      chapter: 'insight',
      title: 'That log is Kafka',
      body: [
        '<span class="term">Apache Kafka</span> is this log as a product: many producers write to it, many consumers read from it. <b>Durable</b>: records stay on disk for a set time, read or not. <b>Distributed</b>: it runs on several servers, so it survives losing one and grows by adding more.',
        'It is used for:',
        `<ul>
          <li><b>Messaging</b> between services, as here</li>
          <li><b>Activity tracking</b>: clicks, page views</li>
          <li><b>Data integration</b>: feeding other systems</li>
          <li><b>Stream processing</b>: computing on live events</li>
        </ul>`,
      ],
      callout: { kind: 'warn', text: 'The trade: Checkout gets no answer back. A log announces what happened. For a reply right now, a direct call is still the tool.' },
      changes: ['+ The log in the middle gets its name'],
      metrics: { latency: 25, integrations: 7, lost: 0, behind: 4 },
      scene: scene(
        {
          kafka,
          checkout: checkout(170),
          market: market(),
          orders: orders(20, 29, [at.billing(29), at.analytics(27), at.fraud(25), at.shipping(29), at.email(27)]),
          ...services(),
          fraud: fraud(),
        },
        { ...hub(), rf: toFraud },
        [writes(), ...readAll(), { path: ['rf'], rate: 1 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Direct calls <b>couple services in time</b>: the caller is as slow, and as often down, as whatever it calls.</li>
          <li>Direct wiring grows as <b>N × M</b>. Through a log it grows as N + M.</li>
          <li>A <b>producer</b> writes each event once and does not know who reads it.</li>
          <li>Each <b>consumer</b> reads at its own pace. The log buffers slow readers, outages and spikes.</li>
          <li><b>Kafka</b> is that log, durable and distributed: for messaging, activity tracking, data integration and stream processing.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>The Log</b>. What that row of numbered records really is.' },
      metrics: { latency: 25, integrations: 7, lost: 0, behind: 2 },
      scene: scene(
        {
          kafka,
          checkout: checkout(170),
          market: market(),
          orders: orders(22, 31, [at.billing(31), at.shipping(31), at.analytics(31), at.email(31), at.fraud(29)]),
          ...services(),
          fraud: fraud(),
        },
        { ...hub(), rf: toFraud },
        [writes(), ...readAll(), { path: ['rf'], rate: 0.6 }],
      ),
    },
  ],
};
