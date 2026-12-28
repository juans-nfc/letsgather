#!/usr/bin/env bash
# Puts Apache in front of the app for one domain: sudo ./deploy/apache.sh your-domain
# Run ./setup.sh https://your-domain first.
set -euo pipefail
cd "$(dirname "$0")/.."

domain="${1:-}"
[[ "$domain" =~ ^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]] || { echo "Usage: sudo ./deploy/apache.sh your-domain"; exit 1; }
[[ $EUID -eq 0 ]] || { echo "Run this with sudo."; exit 1; }
command -v a2ensite >/dev/null || { echo "Apache isn't installed here."; exit 1; }
grep -qsx "APP_URL=https://$domain" .env || { echo "Run ./setup.sh https://$domain first."; exit 1; }
port="$(sed -n 's/^APP_PORT=//p' .env | head -1)"
site="/etc/apache2/sites-available/$domain.conf"

if [[ -e "$site" ]]; then
  echo "$site already exists, so nothing was changed. Move it away first if you want a new one."
  exit 1
fi

cat > "$site" <<CONF
<VirtualHost *:80>
    ServerName $domain
    ServerAlias www.$domain
    # Everything goes to the app. There is no DocumentRoot on purpose: the project folder must never be served.
    ProxyPreserveHost On
    ProxyPass / http://127.0.0.1:$port/
    ProxyPassReverse / http://127.0.0.1:$port/
    LimitRequestBody 27262976
    ErrorLog \${APACHE_LOG_DIR}/$domain-error.log
    CustomLog \${APACHE_LOG_DIR}/$domain-access.log combined
</VirtualHost>
CONF

a2enmod -q proxy proxy_http
a2ensite -q "$domain"
if ! apache2ctl configtest; then
  a2dissite -q "$domain"
  rm "$site"
  echo "Apache didn't accept the change, so it was undone. Your other sites were not touched."
  exit 1
fi
# A restart rather than a reload, because the proxy modules may have just been switched on.
systemctl restart apache2

echo "Apache now sends $domain to the app."
echo "Next, turn on HTTPS: sudo certbot --apache -d $domain -d www.$domain --redirect"
