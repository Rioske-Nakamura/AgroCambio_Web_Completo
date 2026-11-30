#!/usr/bin/env bash
# Registra saidas reais da VM. As capturas de tela devem ser feitas pelo aluno.
set -euo pipefail
script_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
destino_dir="$script_dir/evidencias"
mkdir -p "$destino_dir"
arquivo="$destino_dir/evidencias-$(date +%Y%m%d-%H%M%S).txt"

{
    printf 'AGROCAMBIO WEB - EVIDENCIAS REAIS DA VM\n'
    date --iso-8601=seconds
    printf '\nSISTEMA\n'
    uname -a
    printf '\n1 PROCESSO E SERVICO\n'
    systemctl --no-pager --full status agrocambio.service || true
    ps -eo pid,user,%cpu,%mem,args | awk 'NR == 1 || /[p]ython3 -m http.server/'
    printf '\n2 MEMORIA\n'
    free -h
    printf '\n3 ARQUIVOS E DIRETORIOS\n'
    ls -lah /var/www/agrocambio /var/www/agrocambio/assets
    printf '\n4 PERMISSOES\n'
    stat -c '%A %a %U:%G %n' /var/www/agrocambio /var/www/agrocambio/index.html /var/www/agrocambio/app.js
    printf '\n5 PORTA DE REDE E ENDERECOS\n'
    ss -ltnp 'sport = :8080'
    ip -br address
    printf '\nVERIFICACAO HTTP LOCAL\n'
    python3 - <<'PY'
from urllib.request import urlopen
with urlopen('http://127.0.0.1:8080/', timeout=5) as resposta:
    print('HTTP', resposta.status)
    print('Servidor:', resposta.headers.get('Server'))
PY
    printf '\nAnexe tambem capturas do site aberto pelo IP real da VM.\n'
} 2>&1 | tee "$arquivo"
printf '\nRegistro salvo em: %s\n' "$arquivo"
