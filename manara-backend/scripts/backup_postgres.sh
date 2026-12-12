#!/usr/bin/env bash
# PostgreSQL Backup & Restore utility for Manara Platform (NFR-09)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$BACKEND_DIR/.env"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

ACTION="${1:-backup}"
BACKUP_FILE="${2:-}"
DRY_RUN="${DRY_RUN:-0}"
OUTPUT_DIR="${OUTPUT_DIR:-$BACKEND_DIR/backups}"
KEEP_COUNT="${KEEP_COUNT:-7}"

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-manarah_db1}"
DB_USER="${DB_USER:-postgres}"

case "$ACTION" in
  backup)
    mkdir -p "$OUTPUT_DIR"
    TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
    TARGET_FILE="${BACKUP_FILE:-$OUTPUT_DIR/manarah_${TIMESTAMP}.dump}"
    if [[ "$DRY_RUN" == "1" ]]; then
      echo "[DRY-RUN] Would run pg_dump -> $TARGET_FILE"
      exit 0
    fi
    command -v pg_dump >/dev/null 2>&1 || { echo "pg_dump not found in PATH" >&2; exit 1; }
    export PGPASSWORD="${DB_PASSWORD:-}"
    trap 'unset PGPASSWORD' EXIT
    if [[ -n "${DATABASE_URL:-}" ]]; then
      pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$TARGET_FILE"
    else
      pg_dump --format=custom --no-owner --no-privileges -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$TARGET_FILE"
    fi
    ls -1t "$OUTPUT_DIR"/manarah_*.dump 2>/dev/null | tail -n +"$((KEEP_COUNT + 1))" | xargs -r rm -f
    echo "Backup created: $TARGET_FILE"
    ;;
  restore)
    if [[ -z "$BACKUP_FILE" ]]; then
      echo "Usage: $0 restore <backup_file.dump>" >&2
      exit 1
    fi
    if [[ "$DRY_RUN" == "1" ]]; then
      echo "[DRY-RUN] Would run pg_restore from $BACKUP_FILE"
      exit 0
    fi
    [[ -f "$BACKUP_FILE" ]] || { echo "Backup file not found: $BACKUP_FILE" >&2; exit 1; }
    command -v pg_restore >/dev/null 2>&1 || { echo "pg_restore not found in PATH" >&2; exit 1; }
    export PGPASSWORD="${DB_PASSWORD:-}"
    trap 'unset PGPASSWORD' EXIT
    if [[ -n "${DATABASE_URL:-}" ]]; then
      pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" "$BACKUP_FILE"
    else
      pg_restore --clean --if-exists --no-owner --no-privileges -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" "$BACKUP_FILE"
    fi
    echo "Restored database from: $BACKUP_FILE"
    ;;
  *)
    echo "Unknown action '$ACTION'. Use 'backup' or 'restore'." >&2
    exit 1
    ;;
esac
