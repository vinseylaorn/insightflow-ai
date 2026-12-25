#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -e .env ]; then
  echo "Existing .env preserved"
  exit 0
fi
umask 077
set -C
password=$(openssl rand -hex 32)
sed "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$password/" .env.example > .env
echo "Created local .env"
