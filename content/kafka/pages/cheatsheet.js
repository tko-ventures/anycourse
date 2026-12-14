// The cheatsheet: settings by use case. Defaults are not typed in here: they are
// looked up at run time in content/facts/kafka-4.3.1-configs.json, which was dumped
// from the Kafka binaries, so a "default" badge cannot drift from what Kafka really
// does. `npm run facts` checks that every setting named here exists in the scope it is
// shown under (factNames below), and that every lesson link points at a lesson.
//
// An anycourse page: render(host, ctx), search(), factNames(). See docs/ENGINE.md.

const FACTS = 'content/kafka/facts/kafka-4.3.1-configs.json';

// A row is [setting, value, why, scope?]. A row with no setting (null) is advice
// rather than a config key. Scope picks whose default to show; it falls back to
// the column's own.
export const useCases = [
  {
    id: 'critical',
    tone: 'green',
    title: 'Business events you cannot lose',
    when: 'Orders, payments, ledger entries, anything a customer was told “done” about.',
    goal: 'An acknowledged record survives a broker failure, retries never duplicate it, and one entity’s events stay in order.',
    producer: [
      ['acks', 'all', 'Acknowledge only when every in-sync replica has the record.'],
      ['enable.idempotence', 'true', 'A retry after a lost ack is dropped by the broker instead of written twice.'],
      ['delivery.timeout.ms', '120000', 'How long to keep retrying. When it expires, handle the error: do not drop the event.'],
      [null, 'Key = the entity id', 'All events of one order land in one partition, so they stay in order.'],
      [null, 'Publish from an outbox', 'Never write to the database and then to Kafka as two separate steps.'],
    ],
    consumer: [
      ['enable.auto.commit', 'false', 'Commit after the work is done, so a crash replays instead of skipping.'],
      ['auto.offset.reset', 'earliest', 'A new or expired group starts from the oldest record instead of silently skipping history. Use none to fail loudly.'],
      ['max.poll.records', '100', 'Size a batch so it always finishes well inside max.poll.interval.ms.'],
      ['isolation.level', 'read_committed', 'Only needed when the producers use transactions.'],
      [null, 'Idempotent handler', 'Replays will happen. Dedupe on an event id, or make the write an upsert.'],
    ],
    topic: [
      [null, 'Replication factor 3', 'Set it when creating the topic. The broker default for auto-created topics is 1.'],
      ['min.insync.replicas', '2', 'With acks=all, a write needs two copies. One broker can fail and writes continue.'],
      ['unclean.leader.election.enable', 'false', 'Stay offline rather than elect a replica that is missing acknowledged records.'],
      ['broker.rack', 'one per zone', 'Spreads the three replicas over three availability zones.', 'broker'],
      ['auto.create.topics.enable', 'false', 'A typo in a topic name should fail, not create a topic with one replica.', 'broker'],
      ['retention.ms', '604800000', 'Must be longer than the longest outage a consumer has to recover from.'],
    ],
    watch: 'Replication factor 3 with min.insync.replicas=2 keeps accepting writes with one broker down. With too few replicas in sync the producer gets NOT_ENOUGH_REPLICAS and retries: seen in the lab below.',
    lessons: ['acks-durability', 'idempotent-producer', 'offsets-commits', 'delivery-semantics', 'cdc-outbox', 'design-order-pipeline'],
  },
  {
    id: 'telemetry',
    tone: 'violet',
    title: 'High-volume telemetry',
    when: 'Clicks, page views, application logs, metrics, sensor readings.',
    goal: 'Throughput and cost first. Losing a second of data in a failure is acceptable; blocking the application is not.',
    producer: [
      ['linger.ms', '20–100', 'Wait a little so batches fill. A full batch still leaves at once.'],
      ['batch.size', '131072', 'With linger.ms=20, 128 KB batches doubled one producer’s throughput in the lab.'],
      ['compression.type', 'zstd', 'Whole batches are compressed. Use lz4 if producer CPU is tight.'],
      ['acks', 'all', 'Keep it. acks=1 silently switches the idempotent producer off. Loosen the topic instead (min.insync.replicas=1).'],
      ['max.block.ms', '1000', 'When the buffer is full, fail fast and drop or spill. Do not stall the caller for a minute.'],
      ['buffer.memory', '67108864', 'Room for a short broker hiccup at your rate. 32 MB is a third of a second at 100 MB/s.'],
      [null, 'No key, or the session id', 'No key spreads load evenly. A key keeps one session in order, and makes hot keys (bots) possible.'],
    ],
    consumer: [
      ['fetch.min.bytes', '1048576', 'Let the broker wait for 1 MB (or fetch.max.wait.ms): fewer, fuller fetches.'],
      ['fetch.max.wait.ms', '500', 'The longest a fetch waits for fetch.min.bytes to arrive.'],
      ['max.poll.records', '5000', 'Hand the application big batches to write to the warehouse in one go.'],
      ['enable.auto.commit', 'true', 'Acceptable here: a replayed click is harmless if the sink tolerates duplicates.'],
    ],
    topic: [
      [null, 'Partitions from arithmetic', 'Peak MB/s ÷ what one consumer handles, with room to grow. The count cannot be reduced later.'],
      ['min.insync.replicas', '1', 'A follower falling behind must not block the edge. An unlucky leader crash loses the unreplicated tail.'],
      ['retention.ms', '259200000', 'Three days: enough to replay a bad deploy, without paying to store an archive.'],
      ['retention.bytes', 'a cap per partition', 'A second limit so a traffic spike cannot fill the disks.'],
      ['compression.type', 'producer', 'The broker stores batches as the producer compressed them.'],
      [null, 'Quotas per client', 'producer_byte_rate keeps one misbehaving client from flooding the cluster.'],
    ],
    watch: 'Compression depends on the data. The lab’s JSON orders shrank 5× with lz4 and 14× with zstd; random bytes do not shrink at all.',
    lessons: ['producer-path', 'keys-partitioning', 'consumer-lag', 'sizing', 'design-clickstream'],
  },
  {
    id: 'latency',
    tone: 'blue',
    title: 'Low-latency messaging',
    when: 'Notifications, live prices, chat, anything where milliseconds from send to receive matter.',
    goal: 'A record reaches its consumer as fast as the cluster allows, at the price of smaller batches.',
    producer: [
      ['linger.ms', '0', 'Send as soon as the sender thread is free. In the lab: 1.5 ms average against 4.2 ms with the default 5.'],
      ['batch.size', '16384', 'Leave it. Under load records still batch while a request is in flight.'],
      ['compression.type', 'none', 'Or lz4. Heavier codecs spend CPU time on every batch.'],
      ['acks', 'all', 'Costs one replication round trip: 1.5 ms against 0.8 ms with acks=1 in the lab. Use acks=1 only if a lost record is acceptable.'],
    ],
    consumer: [
      ['fetch.min.bytes', '1', 'The broker answers a fetch as soon as one record is available.'],
      ['group.instance.id', 'stable per instance', 'Static membership: a restart does not trigger a rebalance and its pause.'],
      ['group.protocol', 'consumer', 'The newer rebalance protocol moves partitions one member at a time.'],
      [null, 'Fast handlers', 'One slow record delays every record behind it in the partition.'],
    ],
    topic: [
      [null, 'Replicas close together', 'Consumers only see a record once every in-sync replica has it, whatever acks the producer used.'],
      ['min.insync.replicas', '2', 'Durability does not have to be traded away for latency.'],
      [null, 'Headroom on brokers', 'Latency rises long before a broker is full. Watch request handler idle time and p99.'],
    ],
    watch: 'linger.ms is a ceiling, not a delay. In the lab, linger 50 measured the same as linger 5 because 16 KB batches filled first.',
    lessons: ['producer-path', 'replication-isr', 'rebalancing', 'monitoring'],
  },
  {
    id: 'queue',
    tone: 'pink',
    title: 'Job queue',
    when: 'Send this email, resize that image: independent tasks, each done by any one worker.',
    goal: 'Many workers share the work, a failed task is retried on its own, and order does not matter.',
    producer: [
      [null, 'Defaults, no key', 'Tasks are independent, so there is nothing to keep in order.'],
      ['acks', 'all', 'A job that was accepted should not be lost.'],
    ],
    consumer: [
      [null, 'A share group (Kafka 4)', 'Members are not tied to partitions. Each record is lent to one worker and acknowledged on its own.'],
      ['share.acknowledgement.mode', 'explicit', 'Accept, release (retry) or reject each record yourself.'],
      ['group.share.record.lock.duration.ms', '30000', 'A record not acknowledged in this time is delivered again. Set it above your slowest job.', 'broker'],
      ['group.share.delivery.count.limit', '5', 'After this many attempts the record is given up on. Park it in a dead letter topic yourself.', 'broker'],
      [null, 'share.auto.offset.reset = earliest', 'A group setting, latest by default: a brand-new share group ignores records already in the topic.'],
      [null, 'Or a classic group', 'Then: partitions ≥ peak workers, a small max.poll.records, retry topics and a dead letter topic.'],
    ],
    topic: [
      [null, 'Partitions: few, with a share group', 'Workers can outnumber partitions. A classic group needs one partition per worker.'],
      ['retention.ms', '86400000', 'Finished jobs stay in the log until retention removes them. Keep it short.'],
    ],
    watch: 'A share group gives per-record acknowledgement and redelivery. It gives no priorities, no per-message delay and no ordering. If the job needs those, use a message queue.',
    lessons: ['consumer-groups', 'retries-dlq', 'when-not-kafka'],
  },
  {
    id: 'state',
    tone: 'teal',
    title: 'Latest state per key',
    when: 'Customer profiles, prices, feature flags, changelogs: only the newest value per key matters.',
    goal: 'The topic can be read from the start to rebuild a full table, without keeping every old version for ever.',
    producer: [
      [null, 'Every record has a key', 'Compaction works per key. A record without one is rejected by a compacted topic.'],
      [null, 'Delete = a null value', 'A tombstone tells compaction, and every reader, that the key is gone.'],
      ['acks', 'all', 'The topic is the source of truth for the table.'],
    ],
    consumer: [
      ['auto.offset.reset', 'earliest', 'Rebuild state by reading from the beginning.'],
      [null, 'Expect old versions', 'Compaction runs later, so a reader can still see several values for one key. Last one wins.'],
      [null, 'Handle tombstones', 'A null value means: remove the key from your table.'],
    ],
    topic: [
      ['cleanup.policy', 'compact', 'Keep the latest record per key instead of deleting by age.'],
      ['min.cleanable.dirty.ratio', '0.5', 'Clean when half the log is superseded. Lower cleans sooner and costs more disk I/O.'],
      ['segment.ms', '3600000', 'The active segment is never compacted. Roll it hourly so a quiet topic still gets cleaned.'],
      ['delete.retention.ms', '86400000', 'How long a tombstone stays, so slow readers still see the delete.'],
      ['max.compaction.lag.ms', '604800000', 'An upper bound on how long an old value can survive: the knob for erasure deadlines.'],
      ['min.insync.replicas', '2', 'Same durability as any topic that holds the only copy of something.'],
    ],
    watch: 'Compaction keeps offsets, so a compacted log has gaps. Consumers must not assume offsets are consecutive.',
    lessons: ['retention-compaction', 'stateful-streams', 'event-design'],
  },
  {
    id: 'eos',
    tone: 'amber',
    title: 'Exactly-once processing inside Kafka',
    when: 'Read a topic, compute, write another topic: enrichment, aggregation, payments derived from orders.',
    goal: 'The output records and the consumed offsets are committed together or not at all.',
    producer: [
      ['transactional.id', 'unique and stable per instance', 'Lets a restarted instance fence the old one, so a zombie cannot write.'],
      ['transaction.timeout.ms', '60000', 'An open transaction holds back read_committed readers until it ends or this expires.'],
      ['enable.idempotence', 'true', 'Required by transactions, and already the default.'],
    ],
    consumer: [
      ['isolation.level', 'read_committed', 'Downstream readers must opt in, or they see records of aborted transactions.'],
      ['enable.auto.commit', 'false', 'Offsets are committed through the transaction (sendOffsetsToTransaction), not by the consumer.'],
      ['processing.guarantee', 'exactly_once_v2', 'Kafka Streams runs the whole loop for you.', 'streams'],
      ['num.standby.replicas', '1', 'Kafka Streams: a warm copy of each state store, so failover does not replay the changelog.', 'streams'],
    ],
    topic: [
      ['transaction.state.log.replication.factor', '3', 'The transaction coordinator’s own log. A cluster with fewer than three brokers must lower it.', 'broker'],
      ['transaction.state.log.min.isr', '2', 'Same idea as min.insync.replicas, for the transaction log.', 'broker'],
      ['min.insync.replicas', '2', 'On the input and output topics.'],
    ],
    watch: 'A transaction covers Kafka reads and writes only. An email, an HTTP call or a database write inside the loop still happens again on a retry: give those an idempotency key.',
    lessons: ['transactions', 'delivery-semantics', 'kafka-streams', 'stateful-streams'],
  },
  {
    id: 'integration',
    tone: 'orange',
    title: 'Moving data in and out with Connect',
    when: 'Database changes into Kafka (CDC), topics into a warehouse, a search index or object storage.',
    goal: 'No hand-written glue, nothing committed is missed, and one bad record does not stop the pipeline.',
    producer: [
      [null, 'Source: read the database’s log', 'Change data capture publishes every committed change, in commit order.'],
      ['exactly.once.source.support', 'enabled', 'Worker setting: source records and source offsets commit in one transaction, for connectors that support it.', 'connect'],
      [null, 'Key = the primary key', 'Keeps changes to one row in order, and makes the topic compactable.'],
      [null, 'Outbox table for domain events', 'Publish events you designed, not the shape of your internal tables.'],
    ],
    consumer: [
      ['tasks.max', 'up to the partition count', 'Sink tasks are consumers in one group: more than partitions adds nothing.', 'sink'],
      ['errors.tolerance', 'all', 'Skip a record that cannot be converted instead of failing the task.', 'sink'],
      ['errors.deadletterqueue.topic.name', 'a topic you watch', 'Where the skipped records go. Without it they are only logged.', 'sink'],
      ['errors.deadletterqueue.context.headers.enable', 'true', 'Adds the error and the original topic, partition and offset as headers.', 'sink'],
      [null, 'Sinks upsert by key', 'Delivery is at least once, so a write must be safe to repeat.'],
    ],
    topic: [
      ['cleanup.policy', 'compact', 'For table-shaped topics a new consumer should be able to load in full.'],
      [null, 'Schemas with compatibility checks', 'A breaking change is rejected when it is registered, before any record is written.'],
      [null, 'Connect’s own topics: replication 3', 'Config, offsets and status live in Kafka topics. Losing them loses the connectors’ positions.'],
    ],
    watch: 'A source connector’s first run usually snapshots existing rows. Plan for that load and for the time it takes.',
    lessons: ['kafka-connect', 'cdc-outbox', 'schema-registry', 'schema-evolution'],
  },
  {
    id: 'ordering',
    tone: 'slate',
    title: 'Strict order per entity',
    when: 'Account balances, order state machines, anything where applying events out of order is a bug.',
    goal: 'Events of one entity are written, stored and processed in the order they happened.',
    producer: [
      [null, 'Key = the entity', 'Order exists only inside a partition, and the key picks the partition.'],
      ['enable.idempotence', 'true', 'Without it, a retried batch can land behind a later one.'],
      ['max.in.flight.requests.per.connection', '5', 'Up to 5 keeps order with idempotence on. Higher is refused at startup.'],
      [null, 'One partitioner everywhere', 'Every producer of the topic must map keys the same way.'],
    ],
    consumer: [
      [null, 'One record at a time per key', 'A thread pool breaks order. If you parallelise, queue per key.'],
      [null, 'Commit only what is finished in order', 'Never commit past a record that is still being processed.'],
      [null, 'Tolerate replays', 'After a rebalance some records come again. Carry a version and ignore stale ones.'],
    ],
    topic: [
      [null, 'Never add partitions', 'Adding partitions sends existing keys to different partitions. Create a new topic and migrate.'],
      [null, 'Total order = one partition', 'It caps the topic at one partition’s throughput and one consumer.'],
      ['message.timestamp.type', 'CreateTime', 'Timestamps come from the producer’s clock. Order is the offset, not the timestamp.'],
    ],
    watch: 'Kafka promises order inside one partition and nothing across partitions. Two entities that must stay in order relative to each other need the same key.',
    lessons: ['topics-partitions', 'keys-partitioning', 'ordering', 'idempotent-producer'],
  },
  {
    id: 'slow',
    tone: 'red',
    title: 'Slow or uneven consumers',
    when: 'Each record triggers a call to an external API, a model, or a database that is sometimes slow.',
    goal: 'The consumer is not thrown out of its group for being slow, and a restart does not reshuffle everyone.',
    producer: [[null, 'Nothing special', 'The log is the buffer between a fast producer and a slow consumer.']],
    consumer: [
      ['max.poll.records', '10–50', 'A smaller batch finishes sooner. The default 500 at one second each is over eight minutes.'],
      ['max.poll.interval.ms', '300000', 'The time allowed between two poll() calls. Raise it only if a batch honestly needs longer.'],
      ['group.instance.id', 'stable per instance', 'Static membership: a restart within session.timeout.ms causes no rebalance.'],
      ['session.timeout.ms', '45000', 'How long a silent member keeps its partitions. Longer than a normal restart.'],
      ['partition.assignment.strategy', 'CooperativeStickyAssignor', 'A rebalance pauses only the partitions that move. Or use group.protocol=consumer.'],
      [null, 'pause() while downstream is down', 'Keep calling poll() with the partitions paused, so the member stays in the group.'],
    ],
    topic: [
      [null, 'Partitions ≥ the consumers you may need', 'A group cannot use more members than there are partitions.'],
      ['retention.ms', 'longer than the worst backlog', 'Lag that outlives retention is data deleted unread.'],
    ],
    watch: 'Records per poll × worst time per record must stay well under max.poll.interval.ms. Alert on lag that keeps growing, not on one large number.',
    lessons: ['rebalancing', 'consumer-lag', 'retries-dlq'],
  },
  {
    id: 'history',
    tone: 'blue',
    title: 'Long retention and replay',
    when: 'Audit trails, rebuilding a search index, backfilling a new service from years of events.',
    goal: 'History stays readable for as long as it is useful, without sizing broker disks for all of it.',
    producer: [[null, 'Nothing special', 'Retention is a property of the topic, not of who writes to it.']],
    consumer: [
      ['auto.offset.reset', 'earliest', 'A new service starts from the oldest record and catches up.'],
      ['fetch.min.bytes', '1048576', 'Catch-up reads are bulk reads: fewer, larger fetches.'],
      [null, 'A separate group for backfills', 'Its lag and its restarts stay out of the live consumers’ way.'],
      [null, 'A fetch quota for the backfill', 'consumer_byte_rate stops a replay from evicting hot data from the page cache.'],
    ],
    topic: [
      ['retention.ms', '-1', 'Keep for ever, or set the real requirement in milliseconds.'],
      ['remote.storage.enable', 'true', 'Tiered storage: closed segments move to object storage.'],
      ['local.retention.ms', '86400000', 'Brokers keep one day on local disk. Older reads come from the remote tier.'],
      ['remote.log.storage.system.enable', 'true', 'The cluster-side switch. It also needs a remote storage plugin for your object store.', 'broker'],
    ],
    watch: 'A consumer that reads old data competes with everyone for disk and page cache. Throttle it.',
    lessons: ['the-log', 'segments-indexes', 'sizing', 'retention-compaction'],
  },
  {
    id: 'regions',
    tone: 'green',
    title: 'Surviving a zone or a region',
    when: 'The data centre can fail and the business must keep running.',
    goal: 'A zone failure loses nothing. A region failure loses only what had not been copied yet.',
    producer: [
      ['acks', 'all', 'With min.insync.replicas=2 across zones, an acknowledged record is already in two zones.'],
      [null, 'Region failover: producers switch clusters', 'Point them at the surviving cluster. What the dead one had not mirrored is lost.'],
    ],
    consumer: [
      ['client.rack', 'the consumer’s zone', 'With the broker’s rack-aware replica selector, fetch from a replica in the same zone.'],
      [null, 'Idempotent handlers', 'After a region failover consumers resume from translated offsets and reprocess some records.'],
      [null, 'Read local and mirrored topics', 'Active–active: orders and east.orders together are the full stream.'],
    ],
    topic: [
      ['broker.rack', 'one per zone', 'One replica of each partition per zone, with replication factor 3.', 'broker'],
      ['min.insync.replicas', '2', 'Survives the loss of one zone without losing data or stopping writes.'],
      ['replica.selector.class', 'org.apache.kafka.common.replica.RackAwareReplicaSelector', 'Lets consumers fetch from the nearest in-sync replica.', 'broker'],
      [null, 'MirrorMaker 2 between regions', 'Asynchronous. Topics arrive as <source>.<topic>. sync.group.offsets.enabled=true carries group offsets over, rounded down to the last exact sync, so some records are read again.'],
    ],
    watch: 'A stretched cluster needs low latency between zones, so it does not span regions. Between regions replication is asynchronous: expect to lose the last moments and to see duplicates. Rehearse the failover.',
    lessons: ['leader-failover', 'multi-cluster', 'brokers-clusters'],
  },
];

// Defaults worth knowing by heart: [setting, scope, what it decides].
export const reference = [
  {
    title: 'Producer',
    rows: [
      ['acks', 'producer', 'How many replicas must have the record before the send succeeds.'],
      ['enable.idempotence', 'producer', 'Broker-side dedupe of retried batches. Needs acks=all.'],
      ['linger.ms', 'producer', 'Longest wait for a batch to fill. 0 before Kafka 4.0.'],
      ['batch.size', 'producer', 'Upper bound of one batch, per partition, in bytes.'],
      ['compression.type', 'producer', 'Codec for whole batches: none, gzip, snappy, lz4, zstd.'],
      ['buffer.memory', 'producer', 'Memory for records waiting to be sent.'],
      ['max.block.ms', 'producer', 'How long send() blocks when that memory is full.'],
      ['delivery.timeout.ms', 'producer', 'Total time for one record, retries included.'],
      ['request.timeout.ms', 'producer', 'Wait for one reply before retrying.'],
      ['retries', 'producer', 'Effectively unlimited: delivery.timeout.ms is the real limit.'],
      ['max.in.flight.requests.per.connection', 'producer', 'Unanswered requests per broker. At most 5 with idempotence.'],
      ['max.request.size', 'producer', 'Largest request, and so the largest record, the producer will send.'],
      ['transaction.timeout.ms', 'producer', 'After this the coordinator aborts an open transaction.'],
    ],
  },
  {
    title: 'Consumer',
    rows: [
      ['enable.auto.commit', 'consumer', 'Commit offsets in the background during poll().'],
      ['auto.commit.interval.ms', 'consumer', 'How often auto-commit runs.'],
      ['auto.offset.reset', 'consumer', 'Where to start with no committed offset: latest, earliest, none.'],
      ['max.poll.records', 'consumer', 'Most records one poll() returns.'],
      ['max.poll.interval.ms', 'consumer', 'Longest gap between polls before the member is removed.'],
      ['session.timeout.ms', 'consumer', 'Missing heartbeats for this long means dead (classic protocol).'],
      ['heartbeat.interval.ms', 'consumer', 'How often the consumer heartbeats (classic protocol).'],
      ['fetch.min.bytes', 'consumer', 'Broker waits for this much data before answering a fetch.'],
      ['fetch.max.wait.ms', 'consumer', 'Unless this much time has passed.'],
      ['max.partition.fetch.bytes', 'consumer', 'Most data per partition in one fetch.'],
      ['isolation.level', 'consumer', 'read_committed hides open and aborted transactions.'],
      ['group.protocol', 'consumer', 'classic, or consumer for the broker-driven rebalance protocol.'],
      ['partition.assignment.strategy', 'consumer', 'Assignors for the classic protocol.'],
    ],
  },
  {
    title: 'Topic',
    rows: [
      ['cleanup.policy', 'topic', 'delete by age and size, compact by key, or both.'],
      ['retention.ms', 'topic', 'Age at which closed segments are deleted.'],
      ['retention.bytes', 'topic', 'Size per partition at which old segments are deleted. −1: no limit.'],
      ['segment.bytes', 'topic', 'The active segment rolls at this size.'],
      ['segment.ms', 'topic', 'Or at this age.'],
      ['min.insync.replicas', 'topic', 'Fewest in-sync replicas for an acks=all write to succeed.'],
      ['unclean.leader.election.enable', 'topic', 'Allow an out-of-sync replica to lead, losing data.'],
      ['max.message.bytes', 'topic', 'Largest record batch the topic accepts.'],
      ['min.cleanable.dirty.ratio', 'topic', 'How dirty a compacted log gets before cleaning.'],
      ['delete.retention.ms', 'topic', 'How long tombstones are kept.'],
      ['message.timestamp.type', 'topic', 'CreateTime (producer clock) or LogAppendTime (broker clock).'],
    ],
  },
  {
    title: 'Broker and cluster',
    rows: [
      ['num.partitions', 'broker', 'Partitions of an auto-created topic.'],
      ['default.replication.factor', 'broker', 'Replicas of an auto-created topic.'],
      ['auto.create.topics.enable', 'broker', 'Create a topic on first use.'],
      ['offsets.topic.replication.factor', 'broker', 'Replicas of __consumer_offsets.'],
      ['offsets.retention.minutes', 'broker', 'An empty group’s offsets are forgotten after this (7 days).'],
      ['replica.lag.time.max.ms', 'broker', 'A follower this far behind leaves the ISR.'],
      ['broker.session.timeout.ms', 'broker', 'A broker silent for this long is fenced and loses its leaderships.'],
      ['message.max.bytes', 'broker', 'Largest record batch the broker accepts.'],
      ['log.retention.check.interval.ms', 'broker', 'How often retention is checked.'],
      ['group.consumer.session.timeout.ms', 'broker', 'Session timeout for the newer consumer protocol, set on the broker.'],
      ['group.share.record.lock.duration.ms', 'broker', 'Share groups: how long a record is lent to one consumer.'],
      ['group.share.delivery.count.limit', 'broker', 'Share groups: delivery attempts per record.'],
    ],
  },
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A default as Kafka prints it ("120000 (2 minutes)") in a form worth reading. */
function pretty(raw) {
  if (raw == null || raw === '' || raw === 'null' || raw === '""') return 'not set';
  if (raw === '9223372036854775807' || raw === '2147483647') return `${raw === '2147483647' ? '2147483647' : 'no limit'}`;
  const m = /^(\S+) \((.+)\)$/.exec(raw);
  if (m) return `${m[1]} (${m[2].replace('mebibytes', 'MiB').replace('mebibyte', 'MiB').replace('kibibytes', 'KiB').replace('gibibyte', 'GiB')})`;
  return raw.replace(/class org\.apache\.kafka\.clients\.consumer\./g, '');
}

const FALLBACK = { producer: ['producer'], consumer: ['consumer', 'streams', 'sink', 'connect'], topic: ['topic', 'broker'] };

function lookup(configs, name, column, scope) {
  const entry = configs?.[name];
  if (!entry) return undefined;
  for (const s of scope ? [scope] : FALLBACK[column]) if (entry[s]) return entry[s].default ?? '';
  return undefined;
}

function settingRow(configs, column, [name, value, why, scope]) {
  if (!name) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const def = lookup(configs, name, column, scope);
  const same = def !== undefined && String(def).split(' ')[0] === String(value).split(' ')[0];
  const badge = def === undefined ? '' : same ? '<span class="set__def set__def--same">default</span>' : `<span class="set__def" title="Default in Kafka 4.3.1">default ${esc(pretty(def))}</span>`;
  return `<li class="set"><div class="set__head"><code>${esc(name)}</code><span class="set__eq">=</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (configs, key, title, rows) => `<section class="uc__col"><h3>${title}</h3><ul>${rows.map((r) => settingRow(configs, key, r)).join('')}</ul></section>`;

// One run on a laptop (three brokers in Docker, six partitions, replication factor 3,
// 600,000 JSON order records of ~180 bytes) with kafka-producer-perf-test.
const MEASURED = `
  <div class="cheat__grid2">
    <figure class="card cheat__table">
      <figcaption>Top speed of one producer, <code>acks=all</code> unless noted</figcaption>
      <table>
        <thead><tr><th>Producer settings</th><th>records/s</th><th>MB/s</th></tr></thead>
        <tbody>
          <tr><td>Defaults (linger 5 ms, batch 16 KB)</td><td>369,000</td><td>65</td></tr>
          <tr><td><code>linger.ms=20</code>, <code>batch.size=131072</code></td><td>740,000</td><td>130</td></tr>
          <tr><td>… plus <code>compression.type=lz4</code></td><td>778,000</td><td>137</td></tr>
          <tr><td>… plus <code>compression.type=zstd</code></td><td>664,000</td><td>117</td></tr>
          <tr><td>Defaults with <code>acks=1</code></td><td>562,000</td><td>99</td></tr>
          <tr><td>Defaults with <code>acks=0</code></td><td>508,000</td><td>90</td></tr>
        </tbody>
      </table>
      <p>Bigger batches doubled throughput; <code>acks=1</code> gave 1.5× and gives up durability. <code>acks=0</code> was no faster than <code>acks=1</code> here.</p>
    </figure>
    <figure class="card cheat__table">
      <figcaption>Send-to-ack latency at a steady 20,000 records/s</figcaption>
      <table>
        <thead><tr><th>Producer settings</th><th>average</th><th>p99</th></tr></thead>
        <tbody>
          <tr><td><code>acks=all</code>, <code>linger.ms=0</code></td><td>1.5 ms</td><td>11 ms</td></tr>
          <tr><td><code>acks=all</code>, <code>linger.ms=5</code></td><td>4.2 ms</td><td>12 ms</td></tr>
          <tr><td><code>acks=all</code>, <code>linger.ms=50</code></td><td>4.4 ms</td><td>20 ms</td></tr>
          <tr><td><code>acks=1</code>, <code>linger.ms=0</code></td><td>0.8 ms</td><td>6 ms</td></tr>
        </tbody>
      </table>
      <p>Linger 50 matched linger 5. At 3.6 MB/s the sticky partitioner fills one partition’s 16 KB batch in about 4.5 ms, so the batch leaves full before either limit runs out.</p>
    </figure>
    <figure class="card cheat__table">
      <figcaption>Disk used by the same 600,000 records, one replica</figcaption>
      <table>
        <thead><tr><th><code>compression.type</code></th><th>on disk</th><th>ratio</th></tr></thead>
        <tbody>
          <tr><td><code>none</code></td><td>116.8 MB</td><td>1×</td></tr>
          <tr><td><code>lz4</code></td><td>23.5 MB</td><td>5×</td></tr>
          <tr><td><code>zstd</code></td><td>8.2 MB</td><td>14×</td></tr>
        </tbody>
      </table>
      <p>Repetitive JSON compresses very well. Already-compressed or random payloads do not.</p>
    </figure>
    <figure class="card cheat__table">
      <figcaption>Behaviour checked on the same cluster</figcaption>
      <table>
        <tbody>
          <tr><td><code>acks=1</code> with <code>enable.idempotence=true</code></td><td>The producer refuses to start: “Must set acks to all in order to use the idempotent producer.”</td></tr>
          <tr><td><code>max.in.flight.requests.per.connection=6</code></td><td>Refused at startup: at most 5 with idempotence.</td></tr>
          <tr><td>Two of three replicas in sync, <code>min.insync.replicas=3</code></td><td><code>NOT_ENOUGH_REPLICAS</code>, retried until the delivery timeout. Nothing is written.</td></tr>
          <tr><td>Two share consumers, one partition</td><td>Both are assigned the partition. A released record came back with delivery count 2.</td></tr>
          <tr><td>Fourth member of a group on three partitions</td><td>It is assigned nothing and waits as a standby.</td></tr>
        </tbody>
      </table>
    </figure>
  </div>`;

const RULES = [
  ['Partitions', 'peak write rate ÷ what one consumer can process, then add room to grow', 'You can add partitions later, but not remove them, and adding them moves keys.'],
  ['Disk', 'average write rate × retention × replication factor ÷ 0.7', 'The division leaves 30% headroom. 50 MB/s for 7 days at replication 3 is about 91 TB raw, 130 TB with headroom.'],
  ['Brokers', 'enough that the load still fits with one broker (or one zone) gone', 'Size for the bad day, not the average one.'],
  ['Failures tolerated for writes', 'replication factor − min.insync.replicas', '3 − 2 = 1 broker can be down while acks=all writes still succeed.'],
  ['Copies behind an ack', 'at least min.insync.replicas', 'With acks=all. That many brokers must fail together before an acknowledged record is lost.'],
  ['Consumer batch', 'max.poll.records × worst time per record < max.poll.interval.ms', '500 × 1 s is 500 s against a 300 s limit: the member is removed mid-batch.'],
  ['Lag in time', 'lag in records ÷ consume rate', 'If the result exceeds retention, records are deleted before they are read.'],
  ['Producer buffer', 'buffer.memory ÷ write rate = seconds of outage absorbed', '32 MB at 100 MB/s is a third of a second.'],
];

const LAB = [
  ['Start three brokers', 'docker compose -f content/kafka/lab/docker-compose.yml up -d'],
  ['Create a topic the safe way', './content/kafka/lab/k topics --create --topic orders --partitions 3 --replication-factor 3 --config min.insync.replicas=2'],
  ['See leaders, replicas and the ISR', './content/kafka/lab/k topics --describe --topic orders'],
  ['Produce keyed records', './content/kafka/lab/k console-producer --topic orders --reader-property parse.key=true --reader-property key.separator=:'],
  ['Read them, with partition and offset', './content/kafka/lab/k console-consumer --topic orders --from-beginning --group billing --formatter-property print.partition=true --formatter-property print.offset=true --formatter-property print.key=true'],
  ['Watch a group’s lag', './content/kafka/lab/k consumer-groups --describe --group billing'],
  ['Kill a broker and look again', 'docker stop kafka-lab-3 && ./content/kafka/lab/k topics --describe --topic orders'],
  ['Measure your own settings', './content/kafka/lab/k producer-perf-test --topic orders --num-records 500000 --record-size 200 --throughput -1 --command-property linger.ms=20 batch.size=131072'],
  ['Rerun the numbers on this page', 'sh content/kafka/lab/bench.sh'],
  ['Ask Kafka for a default', 'npm run facts -- kafka linger.ms'],
];

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>Settings by use case</h1><p>Loading the Kafka 4.3.1 defaults…</p></section>';
  let configs = null;
  let version = '4.3.1';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    configs = data.configs;
    version = data.version;
  } catch {}

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Settings by use case</h1>
      <p>Pick the row that looks like your workload. Each one lists what to set on the producer, the consumer and the topic or cluster, and why. Every default shown is read from the Kafka ${esc(version)} binaries, and the numbers further down were measured on the three-broker lab cluster that ships with this course.</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/kafka/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${configs ? '' : '<p class="cheat__warn">The defaults file could not be loaded, so default badges are missing.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(configs, 'producer', 'Producer', u.producer)}
          ${column(configs, 'consumer', 'Consumer', u.consumer)}
          ${column(configs, 'topic', 'Topic and cluster', u.topic)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map((id) => `<a href="#/kafka/${id}/1">${esc(findLesson(id)?.title ?? id)}</a>`).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Measured, not assumed</h2>
      <p class="cheat__lead">The middle of three runs of <code>kafka-producer-perf-test</code> on a laptop (<code>content/kafka/lab/bench.sh</code>): three brokers in Docker, six partitions, replication factor 3, 600,000 JSON order records of about 180 bytes. Read the ratios, not the absolute numbers: on another day the same defaults run measured 40% slower.</p>
      ${MEASURED}
    </section>

    <section class="cheat__section">
      <h2>Rules of thumb</h2>
      <div class="card cheat__table"><table>
        <thead><tr><th>For</th><th>Work it out as</th><th>Because</th></tr></thead>
        <tbody>${RULES.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>

    <section class="cheat__section">
      <h2>Defaults worth knowing</h2>
      <p class="cheat__lead">Kafka ${esc(version)}. Topic settings fall back to a broker-wide default with a <code>log.</code> prefix when the topic does not set them.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Default</th><th>Decides</th></tr></thead>
              <tbody>${group.rows.map(([name, scope, what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(pretty(configs?.[name]?.[scope]?.default))}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it yourself</h2>
      <p class="cheat__lead">The <a href="https://github.com/tko-ventures/anycourse/tree/main/content/kafka/lab">anycourse repository</a> has a three-broker cluster in <code>content/kafka/lab/</code> (Docker) and a wrapper, <code>./content/kafka/lab/k</code>, that runs Kafka’s own command-line tools inside it.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per use case. */
export function search() {
  return [
    { title: 'Cheatsheet: settings by use case', text: 'cheatsheet settings config defaults use case' },
    ...useCases.map((u) => ({ title: u.title, text: `${u.title} ${u.when} ${[...u.producer, ...u.consumer, ...u.topic].map((r) => r[0] ?? r[1]).join(' ')}`, anchor: u.id })),
  ];
}

/**
 * Names this page shows, for `npm run facts`. A setting must exist in the scope it is
 * shown under: one that exists only elsewhere is reported as "<name> (not a <scope>
 * setting)", which is never in the ground truth. Lesson links must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const named = (name, scopes, where) => out.push([!truth[name] || scopes.some((sc) => truth[name][sc]) ? name : `${name} (not a ${scopes.join('/')} setting)`, where]);
  for (const u of useCases) {
    for (const col of ['producer', 'consumer', 'topic']) for (const [name, , , scope] of u[col]) if (name) named(name, scope ? [scope] : FALLBACK[col], u.id);
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) named(name, [scope], 'reference');
  return out;
}
