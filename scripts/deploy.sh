#!/usr/bin/env bash
# Fast-forward to the latest main, rebuild and restart, then check the API is up.
# Run by the GitHub Actions deploy job through a forced command in authorized_keys.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# The repo is public, so fetch over HTTPS; the server has no GitHub SSH key.
git fetch https://github.com/MysticalWizard/electricalwizard.git main
git merge --ff-only FETCH_HEAD
echo "Deploying $(git rev-parse --short HEAD): $(git log -1 --format=%s)"

scripts/update.sh

# pm2 can report "online" while the processes crash on boot, so probe the API.
for _ in $(seq 1 15); do
  status=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:7611/auth/login || true)
  if [[ $status == 302 ]]; then
    echo 'API healthy'
    exit 0
  fi
  sleep 2
done

echo "API health check failed (last status: ${status:-none})" >&2
pm2 ls
exit 1
