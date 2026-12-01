#!/bin/sh
# Producer benchmarks behind the cheatsheet's "Measured, not assumed" tables.
#   docker compose -f content/kafka/lab/docker-compose.yml up -d && sh content/kafka/lab/bench.sh
#
# Each configuration runs three times; the middle result (by records/s or by average
# latency) is printed. Records are ~180-byte JSON orders, so compression numbers mean
# something; random bytes would not compress at all.
#
# Careful: kafka-producer-perf-test keeps only the LAST of several --command-property
# flags. All settings go after a single flag: --command-property a=1 b=2 c=3.
set -eu
cd "$(dirname "$0")/.."
K=./content/kafka/lab/k
RECORDS=600000

# ~180-byte JSON order events, written into the broker container
node -e '
const items=["keyboard","monitor","usb-c cable","laptop stand","webcam","headset","mouse","desk lamp"];const out=[];
for(let i=0;i<2000;i++)out.push(JSON.stringify({eventId:"evt-"+(100000+i*7919%900000),type:"OrderPlaced",orderId:1000+i,customer:"cust-"+(i*31%500),item:items[i%8],quantity:1+i%3,total:(19.9+(i*13%400)).toFixed(2),currency:"EUR",placedAt:"2026-11-30T19:"+String(i%60).padStart(2,"0")+":07.311Z"}));
process.stdout.write(out.join("\n"));' | docker exec -i kafka-lab-1 sh -c 'cat > /tmp/bench-orders.jsonl'

fresh() { # drop and recreate a topic: six partitions, replication factor 3
  $K topics --delete --topic "$1" >/dev/null 2>&1 || true
  sleep 1
  $K topics --create --topic "$1" --partitions 6 --replication-factor 3 >/dev/null
}

run() { # run <label> <topic> <throughput> <producer properties...>
  label=$1 topic=$2 rate=$3; shift 3
  for i in 1 2 3; do
    $K producer-perf-test --topic "$topic" --num-records $RECORDS --payload-file /tmp/bench-orders.jsonl \
      --throughput "$rate" --command-property "$@" 2>&1 | tail -1
  done | sed -E 's/^[0-9]+ records sent, ([0-9.]+) records\/sec \(([0-9.]+) MB\/sec\), ([0-9.]+) ms avg latency.* ([0-9]+) ms 99th.*/\1 \2 \3 \4/' \
       | sort -n -k$([ "$rate" = -1 ] && echo 1 || echo 3) | sed -n 2p \
       | awk -v l="$label" '{ printf "%-46s %10.0f rec/s %7.1f MB/s   avg %7.1f ms   p99 %5d ms\n", l, $1, $2, $3, $4 }'
}

echo "## Top speed, unthrottled (acks=all unless noted)"
fresh bench
run "warm-up"                                   bench -1 acks=all >/dev/null
run "defaults (linger 5, batch 16 KB)"          bench -1 acks=all
run "linger.ms=20 batch.size=131072"            bench -1 linger.ms=20 batch.size=131072
run "  + compression.type=lz4"                  bench -1 linger.ms=20 batch.size=131072 compression.type=lz4
run "  + compression.type=zstd"                 bench -1 linger.ms=20 batch.size=131072 compression.type=zstd
run "acks=1, otherwise defaults"                bench -1 acks=1
run "acks=0, otherwise defaults"                bench -1 acks=0

echo "## Latency at a steady 20,000 records/s"
run "acks=all linger.ms=0"                      bench 20000 acks=all linger.ms=0
run "acks=all linger.ms=5"                      bench 20000 acks=all linger.ms=5
run "acks=all linger.ms=50"                     bench 20000 acks=all linger.ms=50
run "acks=1 linger.ms=0"                        bench 20000 acks=1 linger.ms=0

echo "## Bytes on disk for the same $RECORDS records (one replica, linger 20, 128 KB batches)"
for c in none lz4 zstd; do
  fresh "bench-$c"
  $K producer-perf-test --topic "bench-$c" --num-records $RECORDS --payload-file /tmp/bench-orders.jsonl \
    --throughput -1 --command-property linger.ms=20 batch.size=131072 compression.type=$c >/dev/null 2>&1
done
$K log-dirs --describe --topic-list bench-none,bench-lz4,bench-zstd 2>/dev/null | tail -1 | node -e '
let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const b=JSON.parse(d).brokers[0];const t={};
for(const l of b.logDirs)for(const p of l.partitions){const n=p.partition.replace(/-\d+$/,"");t[n]=(t[n]||0)+p.size}
const base=t["bench-none"];for(const k of ["bench-none","bench-lz4","bench-zstd"])console.log(k.padEnd(12),(t[k]/1e6).toFixed(1).padStart(7),"MB",(base/t[k]).toFixed(1).padStart(5)+"×")})'

for t in bench bench-none bench-lz4 bench-zstd; do $K topics --delete --topic $t >/dev/null 2>&1 || true; done
