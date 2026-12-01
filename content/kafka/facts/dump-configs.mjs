// Rebuilds content/kafka/facts/kafka-<version>-configs.json from Kafka itself: each config class
// in the official image prints its own reference (ConfigDef.toHtml()), and this
// parses name, type and default out of it. Needs Docker.
//   node scripts/dump-configs.mjs [image]      default image: apache/kafka:4.3.1

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const image = process.argv[2] ?? 'apache/kafka:4.3.1';
const version = image.split(':')[1] ?? 'latest';
const CLASSES = {
  producer: 'org.apache.kafka.clients.producer.ProducerConfig',
  consumer: 'org.apache.kafka.clients.consumer.ConsumerConfig',
  broker: 'kafka.server.KafkaConfig',
  topic: 'org.apache.kafka.storage.internals.log.LogConfig',
  streams: 'org.apache.kafka.streams.StreamsConfig',
  connect: 'org.apache.kafka.connect.runtime.distributed.DistributedConfig',
  admin: 'org.apache.kafka.clients.admin.AdminClientConfig',
  sink: 'org.apache.kafka.connect.runtime.SinkConnectorConfig',
};

const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
const configs = {};
for (const [scope, cls] of Object.entries(CLASSES)) {
  const html = execFileSync('docker', ['run', '--rm', '--entrypoint', 'sh', image, '-c', `java -cp '/opt/kafka/libs/*' ${cls} 2>/dev/null`], { encoding: 'utf8', maxBuffer: 64 << 20 });
  let n = 0;
  for (const item of html.split(/<li>\s*(?=<h4><a id=)/).slice(1)) {
    const name = /<h4><a id="([^"]+)"/.exec(item)?.[1];
    if (!name) continue;
    const field = (label) => {
      const m = new RegExp(`<th>${label}:</th><td>([\\s\\S]*?)</td>`).exec(item);
      return m ? text(m[1]) : undefined;
    };
    const server = field('Server Default Property');
    const update = field('Update Mode');
    (configs[name] ??= {})[scope] = { default: field('Default'), type: field('Type'), ...(server ? { server } : {}), ...(update ? { update } : {}) };
    n++;
  }
  console.log(`${scope}: ${n} settings`);
}

const out = new URL(`./kafka-${version}-configs.json`, import.meta.url);
writeFileSync(out, JSON.stringify({ version, source: `ConfigDef.toHtml() of the config classes in ${image}`, configs }).replace(/\},"/g, '},\n"'));
console.log(`${Object.keys(configs).length} settings → content/kafka/facts/kafka-${version}-configs.json`);
