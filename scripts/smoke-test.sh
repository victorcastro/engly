#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
workspace="$(mktemp -d)"
trap 'rm -rf "$workspace"' EXIT

export HOME="$workspace/home"
unset CLAUDE_CONFIG_DIR CODEX_HOME XDG_CONFIG_HOME
project="$workspace/project"
mkdir -p "$HOME" "$project"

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

assert_project_untouched() {
  [[ -z "$(ls -A "$project")" ]] || fail "Engly wrote in the project: $(ls -A "$project")"
}

scenario_claude() {
  engly --version
  engly init --tools claude
  assert_file ~/.engly/config.json
  assert_file ~/.claude/skills/engly-review/SKILL.md
  assert_contains ~/.claude/rules/engly.md 'Engly – English coach'
  assert_missing ~/.claude/CLAUDE.md
  assert_project_untouched
}

scenario_agents_md() {
  engly init --tools "$1"
  assert_file ~/.agents/skills/engly-review/SKILL.md
  assert_missing ~/.claude
  assert_contains "$2" 'Engly – English coach'
  assert_project_untouched
  engly remove --yes
  assert_missing ~/.agents
  assert_missing "$2"
}

scenario_codex() { scenario_agents_md codex ~/.codex/AGENTS.md; }
scenario_opencode() { scenario_agents_md opencode ~/.config/opencode/AGENTS.md; }

scenario_lifecycle() {
  mkdir -p ~/.codex
  printf '# My preferences\n' > ~/.codex/AGENTS.md
  cp ~/.codex/AGENTS.md "$workspace/original.md"
  engly status > "$workspace/status.txt"
  assert_contains "$workspace/status.txt" 'not installed'
  engly init --tools claude,codex
  engly status
  engly disable
  assert_missing ~/.claude/rules/engly.md
  assert_not_contains ~/.codex/AGENTS.md 'Engly – English coach'
  engly enable
  assert_contains ~/.claude/rules/engly.md 'Engly – English coach'
  assert_contains ~/.codex/AGENTS.md 'Engly – English coach'
  engly update
  assert_project_untouched

  printf '<!-- engly:start v1.10.0 -->\n@.engly/engly.md\n<!-- engly:end -->\n' > CLAUDE.md
  mkdir .engly
  engly status > "$workspace/status.txt"
  assert_contains "$workspace/status.txt" 'engly remove --project'
  engly remove --project --yes
  assert_project_untouched
  assert_file ~/.claude/rules/engly.md

  engly remove --yes
  assert_missing ~/.engly
  assert_missing ~/.claude/skills
  cmp ~/.codex/AGENTS.md "$workspace/original.md" || fail 'AGENTS.md was not restored'
}

scenario="${1:-}"
case "$scenario" in
  claude | codex | opencode | lifecycle) ;;
  *) fail "Usage: smoke-test.sh claude|codex|opencode|lifecycle" ;;
esac

cd "$project"
"scenario_$scenario"
echo "Smoke test passed: $scenario"
