#!/usr/bin/env bash
# Leaves a folder on a branch of its own, where somebody can read it who cannot see the logs of a workflow.
#   tools/leave.sh <branch> <folder> <message> [keep]     keep: what is on the branch already stays there
set -euo pipefail
branch="$1" folder="$(cd "$2" && pwd)" message="$3" keep="${4:-}"
work="$(mktemp -d)"
url="$(git config --get remote.origin.url)"
header="$(git config --get-all http.https://github.com/.extraheader 2>/dev/null | tail -1 || true)"
git -C "$work" init -q
[ -z "$header" ] || git -C "$work" config http.https://github.com/.extraheader "$header"
git -C "$work" remote add origin "$url"
if [ "$keep" = keep ] && git -C "$work" fetch -q --depth 1 origin "$branch" 2>/dev/null; then
  git -C "$work" checkout -q -b notes FETCH_HEAD
else
  git -C "$work" checkout -q --orphan notes
fi
cp -r "$folder"/. "$work"/
git -C "$work" add -A
git -C "$work" -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "$message" || exit 0
git -C "$work" push -qf origin "notes:$branch"
