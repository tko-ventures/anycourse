# The lab

A three-broker Kafka 4.3.1 cluster (KRaft) in Docker, for checking what the course
says against Kafka itself. The lessons were reviewed against it, and the numbers on
the cheatsheet were measured on it.

```sh
docker compose -f content/kafka/lab/docker-compose.yml up -d     # start (three brokers, racks az-a/b/c)
./content/kafka/lab/k topics --list                              # any Kafka CLI tool: ./content/kafka/lab/k <tool> <args>
docker compose -f content/kafka/lab/docker-compose.yml down      # stop and delete everything
```

`./content/kafka/lab/k <tool>` runs `kafka-<tool>.sh` inside the first broker and adds the
bootstrap server. From your own machine the brokers are `localhost:19092`,
`localhost:29092` and `localhost:39092`.

## Where the defaults come from

`content/facts/kafka-4.3.1-configs.json` holds every producer, consumer, broker, topic, Streams
and Connect setting with its default. It is not typed in: each config class in the
official image prints its own reference, and `content/kafka/facts/dump-configs.mjs` parses that.

```sh
node content/kafka/facts/dump-configs.mjs          # rebuild it (or pass another image tag)
npm run facts -- kafka                             # every setting named in a lesson or on the cheatsheet must exist
npm run facts -- kafka max.poll.interval.ms        # each mention of one setting, next to its real default
```

## A trap in the tools

`kafka-producer-perf-test` keeps only the **last** `--command-property` flag when you
give several; `kafka-console-producer` applies them all. With perf-test, put every setting
after one flag: `--command-property linger.ms=20 batch.size=131072`. Check with
`--print-metrics` (`batch-size-avg`, `compression-rate-avg`) that a setting took effect.
The first version of the cheatsheet's benchmarks fell into this; `content/kafka/lab/bench.sh` is the fix.

## Experiments worth repeating

The lessons draw keys `A`…`F` landing in tidy partitions. That mapping is illustrative:
real murmur2 hashes of those one-letter strings put four of them on the same partition
of a three-partition topic. Use realistic keys (order ids) when you try it.


| Claim | How to see it |
| --- | --- |
| The same key always lands in the same partition | Produce `a:1`, `b:1`, `a:2` with `console-producer --reader-property parse.key=true --reader-property key.separator=:`, read with `--formatter-property print.partition=true` |
| A group splits partitions; a fourth member of three partitions idles | Start four `console-consumer --group g` on a three-partition topic, then `./content/kafka/lab/k consumer-groups --describe --group g --members --verbose` |
| A new group starts at the end of the log | Produce, then start a consumer with a new `--group` and no `--from-beginning` |
| `acks=all` is refused when too few replicas are in sync | Create a topic with `--config min.insync.replicas=3`, `docker stop kafka-lab-3`, produce: `NOT_ENOUGH_REPLICAS` |
| A broker that leaves the ISR shows up under `Elr` | `./content/kafka/lab/k topics --describe --topic <t>` after stopping a broker |
| Idempotence needs `acks=all` and at most 5 in-flight requests | `console-producer --command-property acks=1 --command-property enable.idempotence=true` refuses to start |
| A compacted topic rejects a record without a key | Create with `--config cleanup.policy=compact` and produce a bare value |
| Share groups lend records one by one | Two `console-share-consumer --group q` on a one-partition topic; `--release` makes a record come back with a higher delivery count |
| Batching beats weaker acks for throughput | `sh content/kafka/lab/bench.sh`: every number on the cheatsheet, three runs each |
