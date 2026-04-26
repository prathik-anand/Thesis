#!/usr/bin/env bash
set -euo pipefail

# Set a timezone for this task, independent of machine TZ
export TZ="${TASK_TZ:-America/New_York}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

RUN_DATE="${RUN_DATE:-$(date +%Y-%m-%d)}"

LOG_DIR="logs/${RUN_DATE}"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/cron-run.log"

{
 echo "=== Thesis BuildX Pipeline Cron Run ==="
 echo "start: $(date -Iseconds)"
 echo "cwd: $ROOT"
} | tee -a "$LOG"

# Execute the main start script, redirecting all output to the log file
./start.sh >> "$LOG" 2>&1
