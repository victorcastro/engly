#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
workspace="$(mktemp -d)"
trap 'rm -rf "$workspace"' EXIT

engly() { node "$root/dist/cli.js" "$@"; }

fail() {
  echo "::error::$*"
  exit 1
}

assert_file() { [[ -f "$1" ]] || fail "Expected file $1"; }
assert_missing() { [[ ! -e "$1" ]] || fail "Unexpected path $1"; }
assert_contains() { grep -q -- "$2" "$1" || fail "Expected \"$2\" in $1"; }
assert_not_contains() {
  assert_file "$1"
  if grep -q -- "$2" "$1"; then fail "Unexpected \"$2\" in $1"; fi
}

scenario_claude() {
  engly --version
  engly init --tools claude
  assert_file .engly/config.json
  assert_file .engly/engly.md
  assert_file .claude/skills/engly-review/SKILL.md
  assert_contains CLAUDE.md '@.engly/engly.md'
}

scenario_agents_md() {
  engly init --tools "$1"
  assert_file .agents/skills/engly-review/SKILL.md
  assert_missing CLAUDE.md
  assert_contains AGENTS.md 'Engly – English coach'
  assert_not_contains AGENTS.md '@.engly/engly.md'
  engly remove --yes
  assert_missing .agents
}

scenario_codex() { scenario_agents_md codex; }
scenario_opencode() { scenario_agents_md opencode; }

scenario_lifecycle() {
  printf '# My project\n' > CLAUDE.md
  cp CLAUDE.md original.md
  engly status > status.txt
  assert_contains status.txt 'not installed'
  engly init --tools claude
  engly status
  engly disable
  assert_not_contains CLAUDE.md '@.engly/engly.md'
  assert_contains CLAUDE.md 'engly:start'
  engly enable
  assert_contains CLAUDE.md '@.engly/engly.md'
  engly update
  engly remove --yes
  assert_missing .engly
  assert_missing .claude
  cmp CLAUDE.md original.md || fail 'CLAUDE.md was not restored'
}

scenario="${1:-}"
case "$scenario" in
  claude | codex | opencode | lifecycle) ;;
  *) fail "Usage: smoke-test.sh claude|codex|opencode|lifecycle" ;;
esac

cd "$workspace"
"scenario_$scenario"
echo "Smoke test passed: $scenario"
