#!/usr/bin/env bash
# Prepara, compila e inicia o serviço web (build de produção via vite preview).
#
# Uso:
#   ./start.sh              # porta 4173
#   PORT=8080 ./start.sh    # porta customizada
#   HOST=0.0.0.0 ./start.sh # expõe na rede local
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-4173}"
HOST="${HOST:-127.0.0.1}"
RUN_DIR=".run"
PID_FILE="$RUN_DIR/preview.pid"
LOG_FILE="$RUN_DIR/preview.log"
URL="http://${HOST}:${PORT}"

mkdir -p "$RUN_DIR"

# 1) Já está rodando?
if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Serviço já está em execução (PID $(cat "$PID_FILE")) em $URL"
  exit 0
fi

# 2) Dependências
if [[ ! -d node_modules ]]; then
  echo "Instalando dependências…"
  npm install
fi

# 3) Build de produção (inclui verificação de tipos)
echo "Compilando…"
npm run build

# 4) Inicia o servidor de preview em segundo plano
echo "Iniciando servidor em $URL …"
nohup npm run preview -- --host "$HOST" --port "$PORT" >"$LOG_FILE" 2>&1 &
echo $! >"$PID_FILE"

# 5) Aguarda o serviço responder
for _ in $(seq 1 60); do
  if curl -fsS "$URL" >/dev/null 2>&1; then
    echo "Serviço pronto: $URL (PID $(cat "$PID_FILE"))"
    echo "Log: $LOG_FILE"
    exit 0
  fi
  sleep 0.5
done

echo "Falha: o serviço não respondeu em $URL. Veja $LOG_FILE" >&2
exit 1
