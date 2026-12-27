#!/usr/bin/env bash
# Sobe o projeto com as senhas vindas do Vault. Uso: scripts/up.sh [opções do docker compose up]
set -euo pipefail
cd "$(dirname "$0")/.."
path="${VAULT_SECRET_PATH:-secret/chiaro}"

command -v vault >/dev/null || { echo "Instale o CLI do Vault." >&2; exit 1; }
vault token lookup >/dev/null || { echo "Defina VAULT_ADDR e faça login no Vault." >&2; exit 1; }

status=0
vault kv get "$path" >/dev/null 2>&1 || status=$?
if [ "$status" -eq 2 ]; then
  # Primeira vez: gera as senhas. Vão por stdin para não aparecer na lista de processos.
  printf '{"admin_password":"%s","owner_password":"%s","app_password":"%s","jwt_secret":"%s"}' \
    "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" \
    "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" |
    vault kv put -cas=0 "$path" - >/dev/null
elif [ "$status" -ne 0 ]; then
  echo "Não foi possível ler $path no Vault." >&2
  exit 1
fi

read_secret() { vault kv get -field="$1" "$path"; }
POSTGRES_ADMIN_PASSWORD="$(read_secret admin_password)"
DB_OWNER_PASSWORD="$(read_secret owner_password)"
DB_APP_PASSWORD="$(read_secret app_password)"
JWT_SECRET="$(read_secret jwt_secret)"
export POSTGRES_ADMIN_PASSWORD DB_OWNER_PASSWORD DB_APP_PASSWORD JWT_SECRET
export COOKIE_SECURE="${COOKIE_SECURE:-false}" # uso local, sem HTTPS

exec docker compose up --build "$@"
