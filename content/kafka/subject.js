// Apache Kafka, from a single log to whole systems: 9 modules, 35 lessons, checked
// against Kafka 4.3.1 (facts/, dumped from its config classes, and the Docker lab the
// lessons were tried on). Everything about the subject lives in this folder.

export const meta = {
  id: 'kafka', // the folder's name and the URL (#/kafka); keep it stable once published (it keys saved progress)
  title: 'Apache Kafka',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'blue',
  blurb: 'The log, partitions, producers and consumers; replication and delivery guarantees; schemas, Connect and Streams; running it in production, and when not to.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="2" y="11" width="28" height="10" rx="3" fill="var(--blue-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M9 11v10M16 11v10M23 11v10" stroke="currentColor" stroke-width="1.8"/>
  <path d="M23 4v5M20.500 6.500l2.500 2.500 2.500-2.500" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M9 23v5M6.500 25.500l2.500 2.500 2.500-2.500" fill="none" stroke="var(--green-s)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  sources: [
    {
      title: 'Apache Kafka 4.3.1 Documentation & ConfigDef',
      detail: 'Official broker, producer, consumer, Connect, and Streams configuration classes',
      url: 'https://kafka.apache.org/documentation/',
    },
    {
      title: 'Live Apache Kafka 4.3.1 Docker Lab',
      detail: 'Behavior and defaults verified against apache/kafka:4.3.1',
    },
  ],
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/kafka/<lesson>/<step>, #/kafka/<page>).
export const modules = [
  {
    "id": "foundations",
    "title": "Foundations",
    "tone": "slate",
    "blurb": "What Kafka is, and the one data structure everything else is built on.",
    "lessons": [
      {
        "id": "why-kafka",
        "title": "Why Kafka Exists"
      },
      {
        "id": "the-log",
        "title": "The Log"
      },
      {
        "id": "topics-partitions",
        "title": "Topics & Partitions"
      },
      {
        "id": "brokers-clusters",
        "title": "Brokers & Clusters"
      }
    ]
  },
  {
    "id": "producing",
    "title": "Producing",
    "tone": "orange",
    "blurb": "How a record gets from your code into a partition, and what “sent” really means.",
    "lessons": [
      {
        "id": "producer-path",
        "title": "The Producer Path"
      },
      {
        "id": "keys-partitioning",
        "title": "Keys & Partitioning"
      },
      {
        "id": "acks-durability",
        "title": "Acks & Durability"
      },
      {
        "id": "idempotent-producer",
        "title": "Retries & Idempotence"
      }
    ]
  },
  {
    "id": "consuming",
    "title": "Consuming",
    "tone": "green",
    "blurb": "Reading in parallel, remembering your place, and surviving a reshuffle.",
    "lessons": [
      {
        "id": "consumer-groups",
        "title": "Consumer Groups"
      },
      {
        "id": "offsets-commits",
        "title": "Offsets & Commits"
      },
      {
        "id": "rebalancing",
        "title": "Rebalancing"
      },
      {
        "id": "consumer-lag",
        "title": "Lag & Backpressure"
      }
    ]
  },
  {
    "id": "storage",
    "title": "Storage & Replication",
    "tone": "violet",
    "blurb": "How data survives dead brokers and full disks.",
    "lessons": [
      {
        "id": "replication-isr",
        "title": "Replication & the ISR"
      },
      {
        "id": "leader-failover",
        "title": "Leader Election & Failover"
      },
      {
        "id": "segments-indexes",
        "title": "Segments, Indexes & the Page Cache"
      },
      {
        "id": "retention-compaction",
        "title": "Retention & Compaction"
      },
      {
        "id": "kraft",
        "title": "KRaft & the Controller"
      }
    ]
  },
  {
    "id": "guarantees",
    "title": "Delivery Guarantees",
    "tone": "blue",
    "blurb": "Lost, duplicated, reordered: what can go wrong and how to rule it out.",
    "lessons": [
      {
        "id": "delivery-semantics",
        "title": "At Most, At Least, Exactly Once"
      },
      {
        "id": "transactions",
        "title": "Transactions"
      },
      {
        "id": "ordering",
        "title": "Ordering Guarantees"
      },
      {
        "id": "retries-dlq",
        "title": "Poison Pills, Retries & DLQs"
      }
    ]
  },
  {
    "id": "data",
    "title": "Data & Schemas",
    "tone": "teal",
    "blurb": "Bytes on the wire, contracts between teams, and events worth keeping.",
    "lessons": [
      {
        "id": "schema-registry",
        "title": "Serialization & Schema Registry"
      },
      {
        "id": "schema-evolution",
        "title": "Schema Evolution"
      },
      {
        "id": "event-design",
        "title": "Designing Events & Topics"
      }
    ]
  },
  {
    "id": "ecosystem",
    "title": "Connect & Streams",
    "tone": "pink",
    "blurb": "Moving data in and out without code, and processing it while it moves.",
    "lessons": [
      {
        "id": "kafka-connect",
        "title": "Kafka Connect"
      },
      {
        "id": "cdc-outbox",
        "title": "CDC & the Outbox Pattern"
      },
      {
        "id": "kafka-streams",
        "title": "Kafka Streams"
      },
      {
        "id": "stateful-streams",
        "title": "State, Windows & Joins"
      }
    ]
  },
  {
    "id": "operations",
    "title": "Operating Kafka",
    "tone": "amber",
    "blurb": "Sizing it, watching it, locking it down and keeping it up.",
    "lessons": [
      {
        "id": "sizing",
        "title": "Sizing a Cluster"
      },
      {
        "id": "monitoring",
        "title": "Monitoring"
      },
      {
        "id": "security",
        "title": "Security"
      },
      {
        "id": "multi-cluster",
        "title": "Multi-Cluster & Disaster Recovery"
      }
    ]
  },
  {
    "id": "systems",
    "title": "Whole Systems",
    "tone": "red",
    "blurb": "Everything together: three designs, and when to reach for something else.",
    "lessons": [
      {
        "id": "design-order-pipeline",
        "title": "Design an Order Pipeline"
      },
      {
        "id": "design-clickstream",
        "title": "Design Clickstream Analytics"
      },
      {
        "id": "when-not-kafka",
        "title": "When Not to Use Kafka"
      }
    ]
  }
];

/** Extra pages of this subject: #/kafka/cheatsheet, #/kafka/glossary. */
export const pages = [
  { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: 'Settings by use case: what to set on the producer, the consumer and the topic for each kind of workload, with defaults read from Kafka itself.', nav: true, card: true, load: () => import('./pages/cheatsheet.js') },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {};

/**
 * Ground truth for `npm run facts` and `npm run content`: every setting of Kafka 4.3.1,
 * dumped from its own config classes (content/kafka/facts/dump-configs.mjs;
 * the lab the lessons were tried on is content/kafka/lab).
 */
export const facts = {
  "source": "facts/kafka-4.3.1-configs.json",
  "pattern": "[a-z][a-z0-9]*(?:\\.[a-z0-9]+)+",
  "allow": [
    "allow.everyone.if.no.acl.found",
    "super.users",
    "sync.group.offsets.enabled",
    "emit.checkpoints.interval.seconds",
    "offset.lag.max",
    "auto.register.schemas",
    "insert.mode",
    "pk.mode",
    "pk.fields"
  ],
  "ignore": "^(orders|sales|billing|shipping|eu|east|west|us|tools|email|order|consumer|producer|retry|alias)\\.|\\.(log|index|timeindex|json|avro|js)$"
};

/** Facts several lessons state, written once so lessons cannot drift apart (npm run content). */
export const claims = [
  {
    "id": "full-buffer",
    "pattern": "send\\(\\)\\s+(blocks|throws|fails)",
    "value": "blocks"
  }
];
