import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// Clients on the left (Checkout, Billing, and a third slot for the stranger or the
// admin), the cluster in the middle, the orders log on the right.
const Y = [95, 185, 280];
const client = (y, label, icon, tone, o = {}) => box(110, y, label, { icon, tone, w: 172, ...o });
const checkout = (o = {}) => client(Y[0], 'Checkout', 'cart', 'orange', o);
const billing = (o = {}) => client(Y[1], 'Billing', 'card', 'green', o);
const laptop = (o = {}) => client(Y[2], 'Laptop', 'code', 'red', o);
const cluster = (o = {}) => box(400, 180, 'Cluster', { icon: 'broker', tone: 'slate', sub: '3 brokers', w: 150, ...o });
const orders = (to, o = {}) => log(650, 180, 'orders', { slots: 4, labelAt: 'top', sub: 'topic', to, ...o });
const info = (title, lines) => panel(380, 400, title, lines, { w: 460 });

const produce = (o = {}) => link('checkout', 'cluster', { toShift: -12, ...o });
const fetch = (o = {}) => link('cluster', 'billing', { tone: 'green', ...o });
const toLog = link('cluster', 'orders', { style: 'dashed' });
const third = (from, o = {}) => link(from, 'cluster', { toShift: 12, ...o });
const writes = (rate = 0.55) => ({ path: ['in'], bounce: true, rate });
const reads = (rate = 0.45) => ({ path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate });

export default {
  id: 'security',
  title: 'Security',
  summary: 'Encrypt the connection, name the caller, and deny every action you did not grant.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'tls', label: 'Encryption' },
    { key: 'auth', label: 'Login' },
    { key: 'acls', label: 'ACLs granted', better: 'higher' },
    { key: 'open', label: 'Anonymous clients', better: 'lower' },
  ],
  legend: ['record', 'ack', 'fetch', 'fail'],
  goals: [
    { text: 'Why a PLAINTEXT listener lets anyone produce and consume', step: 2 },
    { text: 'What TLS covers, including broker-to-broker traffic', step: 3 },
    { text: 'How a SASL login names a client, and why that is not yet permission', step: 5 },
    { text: 'Which ACLs a producer and a consumer actually need', step: 7 },
    { text: 'What a quota limits, and what Kafka does not encrypt', step: 9 },
  ],
  quiz: [
    {
      q: 'The shop encrypts the client listener with TLS and leaves the listener between brokers on <code>PLAINTEXT</code>. What can someone who captures traffic between two brokers read?',
      options: ['Nothing: brokers reuse the encrypted client connections', 'Every order, as replication copies it to the followers', 'Topic and partition names, but not the record payloads'],
      answer: 1,
      why: 'Replication is ordinary network traffic on the listener named by <code>inter.broker.listener.name</code>. If that listener is not encrypted, every record crosses the network in the clear once per follower.',
    },
    {
      q: 'SASL is on and every service logs in with its own user. No authorizer is configured. What can <code>User:checkout</code> do with the topic <code>payments</code>?',
      options: ['Read and write it, like every other logged-in user', 'Nothing at all, until an ACL explicitly allows it', 'Look the topic up, but not read its records'],
      answer: 0,
      why: 'Login only says who the client is. Without an authorizer nobody checks what it may do, so every authenticated user can do everything. “Deny unless allowed” starts when <code>StandardAuthorizer</code> is configured.',
    },
    {
      q: 'Billing has <code>Read</code> on topic <code>orders</code>. It starts with <code>group.id=billing</code> and fails with “Not authorized to access group”. Which rule is missing?',
      options: ['<code>Write</code> on the topic <code>__consumer_offsets</code>', '<code>IdempotentWrite</code> on the cluster', '<code>Read</code> on the group <code>billing</code>'],
      answer: 2,
      why: 'A consumer group is a resource of its own. Joining it and committing offsets need <code>Read</code> on the group. The broker writes <code>__consumer_offsets</code> itself; clients need no ACL on it.',
    },
    {
      q: 'A bug makes Checkout produce at twenty times its normal rate, and every other client slows down. Which control limits the damage while orders keep flowing?',
      options: ['Removing Checkout’s <code>Write</code> ACL on <code>orders</code>', 'A <code>producer_byte_rate</code> quota on <code>User:checkout</code>', 'A second listener that only Checkout connects to'],
      answer: 1,
      why: 'A quota makes the broker delay its responses to that principal, so the producer slows down and nothing is rejected. Removing the ACL would stop the flood, and every real order with it.',
    },
  ],
  steps: [
    {
      short: 'Open port',
      chapter: 'setup',
      title: 'Anyone who can connect can produce and consume',
      body: [
        'A broker accepts connections on a <span class="term">listener</span>: a port with a security protocol. The shop’s brokers have one listener, and its protocol is <code>PLAINTEXT</code>: no encryption and no login.',
        'Checkout produces and Billing consumes because they know the bootstrap address. So can every other process on the network that knows it.',
      ],
      callout: { kind: 'warn', text: 'PLAINTEXT is not safe because the network is “internal”. Internal networks are where the forgotten test script runs.' },
      metrics: { tls: { v: 'off', tone: 'bad' }, auth: { v: 'none', tone: 'bad' }, acls: 0, open: { v: 2, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'no login' }),
          billing: billing({ sub: 'no login' }),
          cluster: cluster({ sub: 'PLAINTEXT' }),
          orders: orders(3, { keys: 'ABC' }),
          info: info('Listeners', ['> PLAINTEXT://:9092', '! no encryption, no login', '# knowing the address is enough']),
        },
        {
          in: produce({ label: 'produce' }),
          out: fetch({ label: 'fetch' }),
          log: toLog,
        },
        [writes(0.6), reads(0.5)],
      ),
    },
    {
      short: 'Intruder',
      chapter: 'problem',
      title: 'A script on the network writes orders',
      body: [
        'Someone’s laptop points a producer at the same bootstrap servers and writes a record into <code>orders</code>. The brokers accept it. Offset 3 is not an order, and Billing will try to charge it.',
        'Nothing says who sent it, because nobody logged in. Kafka calls an identified client a <span class="term">principal</span>, such as <code>User:checkout</code>. Here there is none, so there is nobody to block.',
      ],
      callout: { kind: 'warn', text: 'A firewall in front of the brokers helps until someone opens it for a VPN or a “temporary” test. The broker itself should refuse a stranger.' },
      changes: ['+ A laptop connects, with no login', '+ It appends offset 3, which is not an order', '~ Anonymous clients 2 → 3'],
      metrics: { tls: 'off', auth: 'none', acls: 0, open: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'no login' }),
          billing: billing({ sub: 'will charge offset 3' }),
          laptop: laptop({ sub: 'no login', tags: [tag('wrote offset 3', 'red')] }),
          cluster: cluster({ sub: 'PLAINTEXT', tags: [tag('accepted', 'red')] }),
          orders: orders(4, { keys: 'ABCA', cells: { 3: 'hot' }, sub: 'offset 3: not an order' }),
          info: info('What the broker checked', ['! nothing: any client may connect', '! record appended at offset 3', '# no user to lock out']),
        },
        {
          in: produce(),
          out: fetch(),
          bad: third('laptop', { tone: 'red', label: 'produce' }),
          log: link('cluster', 'orders'),
        },
        [{ path: ['bad', 'log'], rate: 0.5 }, reads(0.4)],
      ),
    },
    {
      short: 'TLS',
      chapter: 'solution',
      title: 'TLS encrypts what travels',
      body: [
        'Replace the listener with one whose protocol is <code>SSL</code>. The name is old: it means <span class="term">TLS</span>, the encryption HTTPS uses. Order payloads are now unreadable on the wire. By default the broker asks clients for no certificate (<code>ssl.client.auth=none</code>), so the laptop still connects.',
        'Replication is traffic too. Brokers talk to each other on the listener named by <code>inter.broker.listener.name</code>. If that one stays <code>PLAINTEXT</code>, every record still crosses the network in the clear. Encrypt both. The price is CPU: the broker encrypts each fetch itself, so it loses the zero-copy send from the page cache.',
      ],
      callout: { kind: 'tip', text: 'A client checks that the broker’s host name is on its certificate. So the names in <code>advertised.listeners</code> must be on it, or every connection fails at the TLS handshake.' },
      changes: ['~ Client listener PLAINTEXT → SSL', '+ The listener between brokers is SSL too', '~ A captured packet is no longer readable', '~ The laptop can still connect: TLS asks for no login'],
      metrics: { tls: { v: 'on', tone: 'good' }, auth: { v: 'none', tone: 'warn' }, acls: 0, open: 3 },
      scene: scene(
        {
          checkout: checkout({ sub: 'TLS, no login' }),
          billing: billing({ sub: 'TLS, no login' }),
          laptop: laptop({ sub: 'TLS, no login' }),
          cluster: cluster({ sub: 'SSL', tags: [tag('encrypted', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('Listeners', ['> CLIENT://:9093   SSL', '> BROKER://:9094   SSL', '> inter.broker.listener.name = BROKER', '# PLAINTEXT listener removed']),
        },
        {
          in: produce({ label: 'TLS' }),
          out: fetch(),
          bad: third('laptop', { tone: 'red', style: 'dashed', label: 'still allowed' }),
          rep: link('cluster', 'orders', { tone: 'teal', label: 'also TLS' }),
        },
        [writes(), reads()],
      ),
    },
    {
      short: 'Login',
      chapter: 'technique',
      title: 'Each client logs in as a user',
      body: [
        'TLS encrypts, but it still lets anyone in. Kafka does logins with <span class="term">SASL</span>, a framework with several mechanisms: <code>GSSAPI</code> (Kerberos), <code>PLAIN</code>, <code>SCRAM-SHA-256</code>, <code>SCRAM-SHA-512</code> and <code>OAUTHBEARER</code>. Change the listener’s protocol to <code>SASL_SSL</code>: a SASL login inside TLS.',
        'With the <span class="term">SCRAM</span> mechanism each service has a username and a password. The cluster stores only a salted hash of it, in its metadata, and the password never crosses the wire. Checkout is now the principal <code>User:checkout</code>. The laptop has no credentials, and its connection is closed.',
      ],
      callout: { kind: 'tip', text: 'One user per service, not one for the cluster. A shared “kafka” user cannot be taken away from Checkout without breaking Billing.' },
      changes: ['~ Listener protocol SSL → SASL_SSL', '+ SCRAM users: User:checkout and User:billing', '− The laptop cannot log in: connection closed', '~ Anonymous clients 3 → 0'],
      metrics: { tls: 'on', auth: { v: 'SCRAM', tone: 'good' }, acls: 0, open: { v: 0, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'User:checkout' }),
          billing: billing({ sub: 'User:billing' }),
          laptop: laptop({ sub: 'no user', state: 'down' }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('SCRAM', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('SASL login', ['> mechanism   SCRAM-SHA-512', '+ User:checkout, User:billing   logged in', '! no credentials → connection closed']),
        },
        {
          in: produce(),
          out: fetch(),
          bad: third('laptop', { style: 'fail' }),
          log: toLog,
        },
        [writes(0.5), reads(), { path: ['bad'], kind: 'fail', rate: 0.35 }],
      ),
    },
    {
      short: 'Any user',
      chapter: 'problem',
      title: 'A logged-in user can still read payments',
      body: [
        'A login answers “who are you”. It does not answer “what may you do”. That is the job of an <span class="term">authorizer</span>, and by default none is configured: <code>authorizer.class.name</code> is empty. Every logged-in user may do everything.',
        'So <code>User:checkout</code> can read <code>payments</code>, join Billing’s consumer group or delete <code>orders</code>. Nothing checks.',
      ],
      callout: { kind: 'warn', text: 'Turning on SASL and stopping there opens every topic to every service account. The stranger is gone. The curious internal job is not.' },
      changes: ['~ The topic shown is payments, which Checkout has no reason to read','~ User:checkout fetches it anyway: nothing checks permissions', '− The laptop is gone for good'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: { v: 0, tone: 'bad' }, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'User:checkout', tags: [tag('reads payments', 'red')] }),
          billing: billing({ sub: 'User:billing' }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('no authorizer', 'amber')] }),
          pay: log(650, 180, 'payments', { slots: 4, labelAt: 'top', sub: 'readable by every user', to: 3, keys: 'ABC', cells: { '0-2': 'hot' } }),
          info: info('Logged in is not allowed', ['> SASL says who you are', '! authorizer.class.name is empty', '! every user can read every topic']),
        },
        {
          spy: link('cluster', 'checkout', { tone: 'red', label: 'fetch payments', fromShift: -12 }),
          src: link('pay', 'cluster', { tone: 'red' }),
        },
        [{ path: ['src', 'spy'], rate: 0.5 }],
      ),
    },
    {
      short: 'ACLs',
      chapter: 'solution',
      title: 'Deny by default, then allow what is needed',
      body: [
        'Set <code>authorizer.class.name</code> to <code>StandardAuthorizer</code>, the one that ships with Kafka. Every request is now checked against <span class="term">ACLs</span> (access control lists): rules that say “this principal may do this operation on this resource”. No matching rule means no.',
        'Two rules to start with. <code>User:checkout</code> may <code>Write</code> to topic <code>orders</code>. <code>User:billing</code> may <code>Read</code> it. Checkout’s fetch of <code>payments</code> now fails, and the broker’s authorizer log names the principal that was denied.',
      ],
      callout: { kind: 'insight', text: 'An ACL is narrow. “Billing may read orders” does not let Billing write orders, or read payments. (Read and Write each include Describe, which a client needs to look the topic up.)' },
      changes: ['+ StandardAuthorizer: no matching ACL means denied', '+ ACL: User:checkout may Write orders', '+ ACL: User:billing may Read orders', '− Checkout’s read of payments is denied'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: { v: 2, tone: 'good' }, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'Write orders' }),
          billing: billing({ sub: 'Read orders', tags: [tag('not started yet', 'slate')] }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('deny by default', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('ACLs on topic orders', ['+ User:checkout   Write', '+ User:billing    Read', '! everyone else, everything else: denied']),
        },
        {
          in: produce({ label: 'write' }),
          out: fetch({ style: 'dashed' }),
          log: toLog,
        },
        [writes()],
      ),
    },
    {
      short: 'Group ACL',
      chapter: 'problem',
      title: 'Billing may read the topic and still reads nothing',
      body: [
        'Billing starts and fails at once: <em>Not authorized to access group: billing</em>. A consumer group is a resource of its own. Joining it and committing offsets need <code>Read</code> on the <em>group</em>, as well as on the topic. Add that rule and Billing consumes.',
        'Checkout needs nothing more. Since Kafka 3.0, <code>Write</code> on a topic is enough for the default, idempotent producer. Older guides also grant <code>IdempotentWrite</code> on the cluster. A transactional producer needs one more rule: <code>Write</code> on its <code>transactional.id</code>.',
      ],
      callout: { kind: 'tip', text: '<code>kafka-acls.sh --consumer</code> adds the topic rule and the group rule in one command.' },
      changes: ['− Billing cannot join its group: no Read on group billing', '+ ACL: User:billing may Read group billing', '~ Billing consumes and commits'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: { v: 3, tone: 'good' }, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'Write orders' }),
          billing: billing({ sub: 'group billing', tags: [tag('joined, can commit', 'green')] }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('deny by default', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('What each client needs', ['> Checkout   Write   topic orders', '> Billing    Read    topic orders', '> Billing    Read    group billing', '# transactions: Write on the transactional.id']),
        },
        {
          in: produce(),
          out: fetch({ label: 'read' }),
          log: toLog,
        },
        [writes(0.5), reads()],
      ),
    },
    {
      short: 'Soft default',
      chapter: 'tradeoff',
      title: 'A missing ACL must not mean “allow”',
      body: [
        'The authorizer has a setting that looks like a gentle way to migrate: <code>allow.everyone.if.no.acl.found=true</code>. With it, a resource that has no ACL at all is open to every user. Each new topic starts out readable and writable by all of them.',
        'Leave it at its default, false. The other shortcut is <code>super.users</code>: principals that skip every ACL check. Keep that list to the brokers’ own principal and one admin account for emergencies. If Checkout’s user is on it, a bug in Checkout can delete any topic.',
      ],
      callout: { kind: 'warn', text: 'A super user is not a convenience for the deploy pipeline. If the pipeline may do anything, so may a bug in the pipeline.' },
      changes: ['+ Admin: the only super user, for emergencies', '~ allow.everyone.if.no.acl.found stays false', '~ A new topic is closed until it gets an ACL'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: 3, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'not a super user' }),
          billing: billing({ sub: 'not a super user' }),
          admin: client(Y[2], 'Admin', 'key', 'amber', { sub: 'super.users' }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('deny by default', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('Two shortcuts to avoid', ['! allow.everyone.if.no.acl.found = true', '+ keep the default: false', '# super.users = User:broker;User:admin']),
        },
        {
          in: produce(),
          out: fetch(),
          adm: third('admin', { tone: 'amber', label: 'emergencies only', style: 'dashed' }),
          log: toLog,
        },
        [writes(0.45), reads(0.4)],
      ),
    },
    {
      short: 'Quotas',
      chapter: 'technique',
      title: 'A quota slows a client that is allowed but too fast',
      body: [
        'ACLs decide whether a client may write, not how much. A bug makes Checkout send 200 MB/s. It is still <code>User:checkout</code>, and it is still allowed.',
        'A <span class="term">quota</span> caps the rate of one user, or of one <code>client.id</code>. Give <code>User:checkout</code> a <code>producer_byte_rate</code>. Above it, the broker delays its responses and the producer slows down. Nothing is rejected, nobody is disconnected, and Billing keeps its share of the brokers.',
      ],
      callout: { kind: 'insight', text: 'One thing none of this covers is the disk. Kafka does not encrypt stored records. Encrypt the volumes, or keep card numbers out of the log in the first place.' },
      changes: ['+ Quota on User:checkout: producer_byte_rate', '~ The runaway producer is slowed, not cut off', '− Admin not shown'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: 3, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'sends 200 MB/s', load: 0.95, tags: [tag('throttled', 'amber')] }),
          billing: billing({ sub: 'unaffected' }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('delays responses', 'amber')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('Two different controls', ['> ACL     may User:checkout write?', '> quota   how many bytes per second?', '# disks   Kafka does not encrypt them']),
        },
        { in: produce({ label: 'throttled' }), out: fetch(), log: toLog },
        [{ path: ['in'], bounce: true, rate: 0.35, speed: 80 }, reads()],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><code>PLAINTEXT</code> lets anyone who can connect produce and consume. <b>TLS</b> must cover the listener between brokers too, or replication travels in the clear.</li>
          <li><b>SASL</b> gives each service a principal of its own, for example with SCRAM. One shared user cannot be taken away from a single service.</li>
          <li>A login is not permission. With <code>StandardAuthorizer</code>, <b>ACLs</b> deny whatever no rule allows.</li>
          <li>A producer needs <code>Write</code> on its topic. A consumer needs <code>Read</code> on its topic and on its <b>group</b>.</li>
          <li>Leave <code>allow.everyone.if.no.acl.found</code> false, and keep <code>super.users</code> for emergencies.</li>
          <li><b>Quotas</b> slow a client that is allowed but too fast. Kafka does not encrypt disks.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Cluster & Disaster Recovery</b>. The cluster is locked down, but it still lives in one region. Next: what a second cluster in another region gives you, and what it cannot.' },
      changes: ['~ TLS, SASL logins, deny-by-default ACLs and a quota, together'],
      metrics: { tls: 'on', auth: 'SCRAM', acls: 3, open: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'User:checkout' }),
          billing: billing({ sub: 'User:billing' }),
          cluster: cluster({ sub: 'SASL_SSL', tags: [tag('ACLs on', 'green')] }),
          orders: orders(4, { keys: 'ABCA' }),
          info: info('The cluster now', ['+ TLS on every listener', '+ one SCRAM user per service', '+ ACLs: denied unless allowed', '+ a quota on the producer']),
        },
        { in: produce(), out: fetch(), log: toLog },
        [writes(0.5), reads()],
      ),
    },
  ],
};
