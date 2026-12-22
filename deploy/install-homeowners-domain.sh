#!/usr/bin/env bash
# Move HomeOwners onto homeowners.com.ng. Run ONCE on the server, as root:
#
#   sudo bash ~/apps/homegauge/deploy-nginx/install-homeowners-domain.sh
#
# Before running:
#   1. homeowners.com.ng and www.homeowners.com.ng have A records → this server.
#   2. The app was deployed with DEPLOY_SITE_URL=https://homeowners.com.ng.
#
# Steps (each one is undone if a later check fails):
#   1. Install the homeowners.com.ng site and reload nginx.
#   2. Get an HTTPS certificate with certbot (adds HTTP → HTTPS redirect).
#   3. Swap the themobileprof.com /mortgage snippet for a redirect to the new domain.
set -euo pipefail

DOMAIN=homeowners.com.ng
HERE="$(cd "$(dirname "$0")" && pwd)"
SITE_SRC="$HERE/nginx-homeowners.conf"
REDIRECT_SRC="$HERE/nginx-mortgage-redirect.conf"
SITE_AVAIL="/etc/nginx/sites-available/$DOMAIN.conf"
SITE_ENABLED="/etc/nginx/sites-enabled/$DOMAIN.conf"
SNIPPET=/etc/nginx/snippets/mortgage.conf
STAMP="$(date +%Y%m%d-%H%M%S)"

[[ $EUID -eq 0 ]] || { echo "Run with sudo." >&2; exit 1; }
[[ -f "$SITE_SRC" && -f "$REDIRECT_SRC" ]] || { echo "Missing nginx files next to this script." >&2; exit 1; }

echo "==> Checking DNS"
server_ip="$(curl -fsS --max-time 5 https://api.ipify.org || true)"
for host in "$DOMAIN" "www.$DOMAIN"; do
  resolved="$(getent ahostsv4 "$host" | awk 'NR==1{print $1}')"
  if [[ -z "$resolved" ]]; then
    echo "ERROR: $host does not resolve yet. Add the A record and try again later." >&2
    exit 1
  fi
  if [[ -n "$server_ip" && "$resolved" != "$server_ip" ]]; then
    echo "ERROR: $host points to $resolved, but this server is $server_ip." >&2
    exit 1
  fi
  echo "    $host → $resolved"
done

echo "==> 1/3 Installing nginx site for $DOMAIN"
if [[ -f "$SITE_AVAIL" ]]; then
  echo "    $SITE_AVAIL already exists — keeping it (certbot may have edited it)."
else
  cp "$SITE_SRC" "$SITE_AVAIL"
fi
ln -sfn "$SITE_AVAIL" "$SITE_ENABLED"
if ! nginx -t; then
  echo "nginx config test failed — removing the new site." >&2
  rm -f "$SITE_ENABLED"
  exit 1
fi
systemctl reload nginx

echo "==> 2/3 Getting an HTTPS certificate"
certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --redirect

echo "==> 3/3 Redirecting themobileprof.com/mortgage → https://$DOMAIN"
cp "$SNIPPET" "$SNIPPET.bak-$STAMP"
cp "$REDIRECT_SRC" "$SNIPPET"
if ! nginx -t; then
  echo "nginx config test failed — restoring the old /mortgage snippet." >&2
  cp "$SNIPPET.bak-$STAMP" "$SNIPPET"
  nginx -t && systemctl reload nginx
  exit 1
fi
systemctl reload nginx

echo ""
echo "Done."
echo "  New site:      https://$DOMAIN"
echo "  Old snippet:   $SNIPPET.bak-$STAMP (restore it to undo the redirect)"
echo "  Paystack webhook stays at https://themobileprof.com/mortgage/api/v1/webhooks/paystack (still served)."
