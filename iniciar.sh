#!/usr/bin/env bash
set -euo pipefail
projeto_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
if ! command -v python3 >/dev/null; then
    printf 'Instale Python 3 antes de iniciar o servidor local.\n' >&2
    exit 1
fi
printf 'Abra http://127.0.0.1:8080 no navegador. Para encerrar, pressione Ctrl+C.\n'
exec python3 -m http.server 8080 --bind 127.0.0.1 --directory "$projeto_dir/app"
