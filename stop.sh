#!/usr/bin/env bash
# Para o serviço web iniciado por start.sh.
set -euo pipefail

cd "$(dirname "$0")"

RUN_DIR=".run"
PID_FILE="$RUN_DIR/preview.pid"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Nenhum PID registrado em $PID_FILE — serviço não está em execução."
  exit 0
fi

PID="$(cat "$PID_FILE")"

if ! kill -0 "$PID" 2>/dev/null; then
  echo "Processo $PID não está mais ativo. Removendo PID obsoleto."
  rm -f "$PID_FILE"
  exit 0
fi

# Encerra o processo e seus filhos (npm → vite)
pkill -TERM -P "$PID" 2>/dev/null || true
kill -TERM "$PID" 2>/dev/null || true

for _ in $(seq 1 20); do
  if ! kill -0 "$PID" 2>/dev/null; then
    break
  fi
  sleep 0.25
done

if kill -0 "$PID" 2>/dev/null; then
  pkill -KILL -P "$PID" 2>/dev/null || true
  kill -KILL "$PID" 2>/dev/null || true
fi

rm -f "$PID_FILE"
echo "Serviço parado (PID $PID)."
