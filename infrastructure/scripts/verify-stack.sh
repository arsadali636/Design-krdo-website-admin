#!/usr/bin/env bash
set -euo pipefail

# Non-destructive verification helper for DesignKardo local Docker infrastructure.
# Never deletes volumes or resets databases.

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker CLI is not installed yet."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker Desktop daemon is not running yet."
  exit 1
fi

echo "Validating docker-compose.yml..."
docker compose --profile storage config >/dev/null
echo "docker-compose.yml is valid."
