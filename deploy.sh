#!/usr/bin/env bash
set -Eeuo pipefail

base=/srv/libram
source_dir="$base/source"
current="$base/current"

git -C "$source_dir" pull --ff-only origin main
revision=$(git -C "$source_dir" rev-parse --short HEAD)
release="$base/releases/$(date +%Y%m%d%H%M%S)-$revision"
mkdir -p "$release"
git -C "$source_dir" archive HEAD | tar -xf - -C "$release"
ln -s "$base/shared/backend.env" "$release/backend/.env"
ln -s "$base/shared/frontend.env" "$release/frontend/.env"

(cd "$release/backend" && npm ci --include=dev --no-audit --no-fund && npx prisma generate && npm run build)
(cd "$release/frontend" && npm ci --include=dev --no-audit --no-fund && npm run build)
(cd "$release/backend" && npx prisma migrate deploy)

previous=$(readlink -f "$current" || true)
previous=${previous:-$source_dir}
swapped=0

start_apps() {
  local target=$1
  pm2 delete libram-api >/dev/null 2>&1 || true
  pm2 delete libram-web >/dev/null 2>&1 || true
  (cd "$target/backend" && pm2 start dist/src/main.js --name libram-api)
  (cd "$target/frontend" && pm2 start npm --name libram-web -- start)
}

rollback() {
  local status=$?
  trap - ERR
  if [ "$swapped" -eq 1 ]; then
    ln -sfn "$previous" "$current.next"
    mv -Tf "$current.next" "$current"
    start_apps "$previous" || true
  fi
  exit "$status"
}
trap rollback ERR

ln -sfn "$release" "$current.next"
mv -Tf "$current.next" "$current"
swapped=1
start_apps "$release"

healthy=0
for attempt in {1..20}; do
  if curl -fsS http://127.0.0.1:3000/api/v1/health >/dev/null &&
     curl -fsS http://127.0.0.1:3001/sign-in >/dev/null; then
    healthy=1
    break
  fi
  sleep 2
done
if [ "$healthy" -ne 1 ]; then
  echo 'Health check failed; restoring previous release' >&2
  false
fi

pm2 save
echo "Deployed $revision"
