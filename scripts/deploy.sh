#!/usr/bin/env bash
# Builds the documentation and publishes it to Cloudflare Pages: project nortif-docs, custom domain docs.nortif.com.
# Until launch the site stays behind Cloudflare Access and every page answers "noindex".
# Runs on a maintainer's PC with a Wrangler login (`npx -y wrangler@4.166.0 login`) or CLOUDFLARE_API_TOKEN and
# CLOUDFLARE_ACCOUNT_ID in the environment (never in a file of the repository).
#
#   bash scripts/deploy.sh --create   create the Pages project only (no deploy): add the domain and Access first
#   bash scripts/deploy.sh            build and deploy (only once Access protects every hostname of the project)
#   bash scripts/deploy.sh --launch   build and deploy without "noindex" (only when the site goes public)
set -euo pipefail
cd "$(dirname "$0")/.."
project=nortif-docs
wrangler="npx -y wrangler@4.166.0"

if [ "${1:-}" = "--create" ]; then
  # --force: a classic Pages project. Nothing is deployed, so nothing is served.
  $wrangler pages project create "$project" --production-branch main --force
  echo "created $project: add the custom domain docs.nortif.com and the Access application, then run without --create"
  exit 0
fi

npm ci --no-audit --no-fund
npm run build
if [ "${1:-}" != "--launch" ]; then
  # Not indexed before launch.
  printf '/*\n  X-Robots-Tag: noindex, nofollow\n' >> out/_headers
fi
$wrangler pages deploy out --project-name "$project" --branch main --commit-dirty=true
echo "deployed: https://docs.nortif.com (custom domain of the Pages project $project)"
