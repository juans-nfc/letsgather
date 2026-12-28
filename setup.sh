#!/usr/bin/env bash
# First install, or switching address: ./setup.sh 192.168.1.50   or   ./setup.sh https://your-domain
set -euo pipefail
cd "$(dirname "$0")"

target="${1:-}"
if [[ -z "$target" ]]; then
  echo "Usage: ./setup.sh <server IP>   or   ./setup.sh https://your-domain"
  exit 1
fi
docker compose version >/dev/null 2>&1 || { echo "Docker with the compose plugin is needed first, and this user must be allowed to run it (or use sudo)."; exit 1; }

get() { sed -n "s/^$1=//p" .env | head -1; }
put() { grep -q "^$1=" .env && sed -i "s|^$1=.*|$1=$2|" .env || echo "$1=$2" >> .env; }
busy() { (exec 3<>"/dev/tcp/$1/$2") 2>/dev/null; }

if [[ ! -f .env ]]; then
  (umask 077; cp .env.example .env)
  chmod 600 .env
  put POSTGRES_PASSWORD "$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')"
  put APP_PORT ""
fi

if [[ "$target" =~ ^(http://)?([0-9]{1,3}(\.[0-9]{1,3}){3})$ ]]; then
  bind="${BASH_REMATCH[2]}"
elif [[ "$target" =~ ^https://[A-Za-z0-9.-]+/?$ ]]; then
  bind="127.0.0.1"
else
  echo "Give the server's IP, like 192.168.1.50, or a full address, like https://example.com"
  exit 1
fi

port="$(get APP_PORT)"
if [[ -z "$port" ]]; then
  for port in $(seq 3000 3050); do
    busy 127.0.0.1 "$port" || busy "$bind" "$port" || break
  done
fi
put APP_PORT "$port"
put APP_BIND "$bind"
if [[ "$bind" == "127.0.0.1" ]]; then url="${target%/}"; else url="http://$bind:$port"; fi
put APP_URL "$url"

docker compose up -d --build

printf 'Starting'
for _ in $(seq 60); do
  if docker compose exec -T app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; then
    echo
    echo "Running at $url"
    [[ "$bind" == "127.0.0.1" ]] && echo "Point your web server or tunnel for that domain at http://127.0.0.1:$port"
    [[ -z "$(get TWILIO_ACCOUNT_SID)" ]] && echo 'Sign-in codes: docker compose logs app | grep "text to"'
    exit 0
  fi
  printf '.'
  sleep 2
done
echo
echo "It didn't come up. The last log lines:"
docker compose logs --tail 40 app
exit 1
