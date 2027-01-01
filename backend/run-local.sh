#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Create it from .env.example and fill in local database credentials." >&2
  exit 1
fi

# Export local values for Maven and the application only to this process tree.
set -a
source "$ENV_FILE"
set +a

export SPRING_PROFILES_ACTIVE=dev
export DB_HOST=localhost
export DB_PORT=5434

if ! python3 -c 'import os, sys; sys.exit(0 if len(os.environ.get("JWT_SECRET", "").encode("utf-8")) >= 32 else 1)'; then
  echo "JWT_SECRET is missing or shorter than 32 UTF-8 bytes in .env." >&2
  exit 1
fi

if [[ -x /usr/libexec/java_home ]]; then
  if ! JAVA_17_HOME="$(/usr/libexec/java_home -v 17 2>/dev/null)"; then
    echo "JDK 17 was not found. Install/select Java 17 before starting ResolveAI." >&2
    exit 1
  fi
  export JAVA_HOME="$JAVA_17_HOME"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

cd "$PROJECT_ROOT/backend"
exec mvn spring-boot:run "$@"
