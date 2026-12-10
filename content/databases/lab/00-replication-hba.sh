#!/bin/sh
set -eu
echo "host replication all 0.0.0.0/0 scram-sha-256" >> "$PGDATA/pg_hba.conf"
echo "host replication all ::/0 scram-sha-256" >> "$PGDATA/pg_hba.conf"
