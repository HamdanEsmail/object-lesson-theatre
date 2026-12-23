#!/usr/bin/env bash
# A Convex backend on this machine, without an account and without keys: the partners are invented.
#
#   npm run local          starts it, puts the functions in and keeps them up to date until Ctrl-C
#   tools/local.sh start   starts it and puts the functions in once; it goes on in the background
#   tools/local.sh stop    stops it; its data stays in .local
#   tools/local.sh reset   stops it and deletes its data
#
# Ports 3410 and 3411; OBJECT_LESSON_PORT=3420 before the command moves it. The address goes into .env.local as
# VITE_CONVEX_URL, where Vite finds it.

set -euo pipefail

release="precompiled-2026-09-25-72fad67"
archive="https://github.com/convex/convex-backend/releases/download/${release}/convex-local-backend-x86_64-unknown-linux-gnu.zip"
program_sha256="2a64e165335700307cac024ee3848fba0d09ffbfbd297c3e73107c962926a5d5"

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cache="${HOME}/.cache/object-lesson"
program="${cache}/${release}/convex-local-backend"
name="object-lesson-local"
port="${OBJECT_LESSON_PORT:-3410}"
site_port=$((port + 1))
url="http://127.0.0.1:${port}"

say() { echo "local backend: $*"; }
fail() { echo "local backend: $*" >&2; exit 1; }

# The pid file can outlive its process, and the number may belong to another program since.
running_pid() {
  local pid
  pid="$(cat "${root}/.local/pid" 2>/dev/null)" || return 1
  [[ "/proc/${pid}/cwd" -ef "${root}" ]] || return 1
  grep -qa "convex-local-backend" "/proc/${pid}/cmdline" 2>/dev/null || return 1
  echo "${pid}"
}

has_right_hash() { echo "${program_sha256}  $1" | sha256sum --check --status 2>/dev/null; }

get_program() {
  if has_right_hash "${program}"; then return; fi
  say "downloading the Convex backend, ${release}"
  mkdir -p "${cache}/${release}"
  local folder
  folder="$(mktemp -d "${cache}/download.XXXXXX")"
  # shellcheck disable=SC2064 # the name is filled in now: the variable is gone when the script ends
  trap "rm -rf '${folder}'" EXIT
  curl --fail --location --silent --show-error --retry 3 --output "${folder}/backend.zip" "${archive}"
  unzip -q "${folder}/backend.zip" -d "${folder}"
  has_right_hash "${folder}/convex-local-backend" || fail "the download does not have the expected SHA-256, so it is not used"
  chmod +x "${folder}/convex-local-backend"
  mv "${folder}/convex-local-backend" "${program}"
}

launch() {
  local pid p
  for p in "${port}" "${site_port}"; do
    if (: <"/dev/tcp/127.0.0.1/${p}") 2>/dev/null; then fail "port ${p} is in use"; fi
  done
  mkdir -p .local
  [[ -s .local/secret ]] || od -An -N32 -v -tx1 /dev/urandom | tr -d ' \n' >.local/secret
  # A session of its own, so that Ctrl-C in the terminal does not reach it.
  setsid "${program}" .local/db.sqlite3 --port "${port}" --site-proxy-port "${site_port}" \
    --interface 127.0.0.1 --instance-name "${name}" --instance-secret "$(cat .local/secret)" \
    --local-storage .local/files --disable-beacon </dev/null >.local/backend.log 2>&1 &
  pid=$!
  echo "${pid}" >.local/pid
  for _ in {1..150}; do
    kill -0 "${pid}" 2>/dev/null || break
    if curl --noproxy '*' --fail --silent --output /dev/null "${url}/version"; then
      say "started (process ${pid}, port ${port})"
      return
    fi
    sleep 0.2
  done
  tail -n 20 .local/backend.log >&2
  stop
  fail "it did not start; the end of its log is above"
}

# Keeps the other lines of .env.local.
write_env() {
  local key
  key="$("${program}" keygen admin-key --instance-name "${name}" --instance-secret "$(cat .local/secret)")"
  {
    grep -vE '^(CONVEX_SELF_HOSTED_URL|CONVEX_SELF_HOSTED_ADMIN_KEY|VITE_CONVEX_URL)=' .env.local 2>/dev/null || true
    echo "CONVEX_SELF_HOSTED_URL=${url}"
    echo "CONVEX_SELF_HOSTED_ADMIN_KEY='${key}'"
    echo "VITE_CONVEX_URL=${url}"
  } >.env.local.new
  mv .env.local.new .env.local
}

start() {
  [[ "$(uname -s) $(uname -m)" == "Linux x86_64" ]] || fail "this script needs Linux on x86-64; elsewhere run \`npx convex dev\` with PARTNERS=fake."
  local pid
  cd "${root}"
  umask 077
  get_program
  if pid="$(running_pid)"; then say "already running (process ${pid}, port ${port})"; else launch; fi
  write_env
  # The address is on this machine: a proxy could not reach it.
  export NO_PROXY="127.0.0.1,localhost" no_proxy="127.0.0.1,localhost"
  npx convex env set PARTNERS fake >/dev/null
  npx convex env set DAY_LIMIT 100000 >/dev/null
  npx convex env set SHOWS_A_DEVICE 100000 >/dev/null
  npx convex dev --once
}

stop() {
  local pid
  if pid="$(running_pid)"; then
    kill "${pid}"
    for _ in {1..100}; do
      running_pid >/dev/null || break
      sleep 0.1
    done
    if running_pid >/dev/null; then kill -KILL "${pid}"; fi
    say "stopped"
  else
    say "nothing is running"
  fi
  rm -f "${root}/.local/pid"
}

case "${1:-}" in
  start) start ;;
  watch)
    start
    say "keeping the functions up to date, Ctrl-C ends it"
    npx convex dev || true
    stop
    ;;
  stop) stop ;;
  reset)
    stop
    rm -rf "${root}/.local"
    ;;
  *)
    echo "usage: tools/local.sh start|watch|stop|reset" >&2
    exit 2
    ;;
esac
