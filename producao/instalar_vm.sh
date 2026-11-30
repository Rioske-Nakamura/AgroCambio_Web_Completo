#!/usr/bin/env bash
# Instala os arquivos estaticos na VM Ubuntu/Debian e inicia o servico do projeto.
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
projeto_dir="$(dirname -- "$script_dir")"
site_dir="/var/www/agrocambio"

if [[ "$EUID" -ne 0 ]]; then
    printf 'Execute dentro da VM: sudo bash producao/instalar_vm.sh\n' >&2
    exit 1
fi
if [[ ! -d /run/systemd/system ]]; then
    printf 'Este instalador deve ser executado no Linux da VM, iniciado com systemd.\n' >&2
    exit 1
fi
for arquivo in index.html style.css regras.js app.js assets/marca.svg; do
    if [[ ! -f "$projeto_dir/app/$arquivo" ]]; then
        printf 'Arquivo ausente: app/%s. Extraia o ZIP inteiro antes de instalar.\n' "$arquivo" >&2
        exit 1
    fi
done
if ! command -v python3 >/dev/null; then
    if ! command -v apt-get >/dev/null; then
        printf 'Instale Python 3 no Linux ou utilize Ubuntu/Debian conforme o guia.\n' >&2
        exit 1
    fi
    apt-get update
    apt-get install -y python3
fi
if ! getent passwd www-data >/dev/null; then
    printf 'A conta www-data nao existe. Use Ubuntu/Debian ou ajuste o servico.\n' >&2
    exit 1
fi
if command -v ss >/dev/null && [[ -n "$(ss -H -ltn 'sport = :8080')" ]]; then
    if ! systemctl is-active --quiet agrocambio.service; then
        printf 'A porta 8080 ja esta ocupada. Confira com: sudo ss -ltnp "sport = :8080"\n' >&2
        printf 'Encerre o servidor de teste correspondente antes de instalar.\n' >&2
        exit 1
    fi
fi

install -d -o root -g www-data -m 0755 "$site_dir" "$site_dir/assets"
for arquivo in index.html style.css regras.js app.js assets/marca.svg; do
    install -o root -g www-data -m 0644 "$projeto_dir/app/$arquivo" "$site_dir/$arquivo"
done
install -o root -g root -m 0644 "$script_dir/agrocambio.service" /etc/systemd/system/agrocambio.service
systemctl daemon-reload
systemctl enable agrocambio.service
systemctl restart agrocambio.service

# Confirma a resposta local; nao confunde a criacao do servico com site acessivel.
pronto=false
for tentativa in 1 2 3 4 5; do
    if systemctl is-active --quiet agrocambio.service && python3 - <<'PY' 2>/dev/null
from urllib.request import urlopen
with urlopen('http://127.0.0.1:8080/index.html', timeout=2) as resposta:
    assert resposta.status == 200
PY
    then
        pronto=true
        break
    fi
    sleep 1
done
if [[ "$pronto" != true ]]; then
    journalctl -u agrocambio.service -n 25 --no-pager
    printf 'O servidor nao respondeu. Confira o log acima e a porta 8080.\n' >&2
    exit 1
fi
systemctl --no-pager --full status agrocambio.service
printf '\nSite instalado. Enderecos da VM:\n'
hostname -I
printf '\nAbra http://IP-DA-VM:8080 no navegador do Windows.\n'
printf 'Use o IP da placa host-only ou bridge, conforme o guia.\n'
printf 'O instalador mantem as regras de firewall existentes.\n'
