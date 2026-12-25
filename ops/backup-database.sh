#!/usr/bin/env bash
# Copies the database, encrypts it, and sends it to Google Drive.
# Runs every night on the database server. Setup and restore: ops/README.md
set -euo pipefail

source "${BACKUP_CONFIG:-/etc/huevos-backup.conf}"
: "${DB_NAME:?}" "${PUBLIC_KEY:?}" "${REMOTE:?}"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
file="$DB_NAME-$(date +%Y-%m-%d-%H%M%S).sql.gz.age"

# --single-transaction: a consistent copy without stopping the site
mysqldump ${MYSQL_OPTIONS:-} --single-transaction --routines --no-tablespaces "$DB_NAME" \
    | gzip \
    | age --recipient "$PUBLIC_KEY" > "$work/$file"

rclone copy "$work/$file" "$REMOTE"

# Old copies go only after the new one is in Drive, with the same size
sent=$(rclone lsf --format s "$REMOTE/$file")
[ "$sent" = "$(stat -c %s "$work/$file")" ] || { echo "The copy in $REMOTE is not complete" >&2; exit 1; }
rclone delete --min-age "${KEEP_DAYS:-30}d" --include "$DB_NAME-*.sql.gz.age" "$REMOTE"

# Optional: tells healthchecks.io that it worked. It emails when no backup arrives.
[ -z "${PING_URL:-}" ] || curl -fsS -m 10 --retry 3 -o /dev/null "$PING_URL"

echo "$(date -Is) $file ($sent bytes)"
