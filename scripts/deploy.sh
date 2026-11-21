#!/usr/bin/env bash
# Fast-forward to a commit on main, rebuild and restart, then check the API is up.
# Run by the GitHub Actions deploy job through a forced command in authorized_keys,
# which passes the commit that passed CI as the ssh command ($SSH_ORIGINAL_COMMAND).
# Run by hand without one, it deploys the tip of main.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# The repo is public, so fetch over HTTPS; the server has no GitHub SSH key.
git fetch https://github.com/MysticalWizard/electricalwizard.git main

target=${SSH_ORIGINAL_COMMAND:-FETCH_HEAD}
if [[ $target != FETCH_HEAD ]]; then
  if [[ ! $target =~ ^[0-9a-f]{40}$ ]]; then
    echo 'Expected a full commit SHA' >&2
    exit 2
  fi
  if ! git merge-base --is-ancestor "$target" FETCH_HEAD; then
    echo "$target is not on main" >&2
    exit 1
  fi
fi
# Fast-forward only: a commit older than HEAD leaves the checkout as it is.
git merge --ff-only "$target"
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
