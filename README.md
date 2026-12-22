<div align="center">

# ✨ Engly

**Your English coach for AI prompts.**

One command. Every agent. Always on.

[Website](https://victorcastro.github.io/engly) · [npm](https://www.npmjs.com/package/engly)

[![Release](https://github.com/victorcastro/engly/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/victorcastro/engly/actions/workflows/release.yml)
[![CodeQL](https://github.com/victorcastro/engly/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/victorcastro/engly/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/victorcastro/engly/badge)](https://scorecard.dev/viewer/?uri=github.com/victorcastro/engly)
[![Socket](https://badge.socket.dev/npm/package/engly)](https://socket.dev/npm/package/engly)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org)

</div>

---

You write prompts to an AI all day. Why not improve your English while you do it?

- **Always on.** Coaching starts with your next prompt, no command to remember.
- **Never in your way.** A few lines of feedback, then the task goes on as usual.
- **No API keys, no extra model.** The agent you already use does the coaching.
- **Aimed at C1.** Every suggestion is written in natural, precise C1 English, whatever your native language is.

Engly teaches the coding agent you already use (Claude Code, Codex, OpenCode, Cursor…) to coach your English. Every prompt becomes a tiny lesson: the agent shows you how to say it in clear English, points out a couple of mistakes, and then does the task as if you had written the better prompt.

No extra app, no extra model, no extra cost. Just better English and clearer prompts.

## 🚀 Quick start

> [!NOTE]
> Engly is in early development. Today it works for **Claude Code**, **Codex** and **OpenCode**. More agents and `engly config` are coming soon.

Install it with one command:

```sh
npm install -g engly
```

<details>
<summary>Or install from a clone</summary>

```sh
git clone https://github.com/victorcastro/engly.git
cd engly
npm install
npm run build
npm link
```

</details>

Then, from any folder:

```sh
engly init
```

Open your agent in any project. Your next prompt will be coached. 🎉

## What it looks like

You write:

```text
make that the function return the users who has more than 3 orders
```

Your agent starts its reply with a short note, then does the task:

> ✨ **Engly:** Make the function return the users who have more than 3 orders.
> - "make that the function return" → "make the function return" (no "that" after "make")
> - "users who has" → "users who have" (plural subject)

If you write in another language, you get only the English version. If your English is already correct, you get only a confirmation:

> ✨ **Engly:** ✓ Correct English.

## Your projects stay clean

Engly is a personal tool, so it lives only in your user folder. It never writes in a repository, and your teammates never see it:

| Agent | Instructions | Skills |
|---|---|---|
| Claude Code | `~/.claude/rules/engly.md` | `~/.claude/skills` |
| Codex | a block in `~/.codex/AGENTS.md` | `~/.agents/skills` |
| OpenCode | a block in `~/.config/opencode/AGENTS.md` | `~/.agents/skills` or `~/.claude/skills` |

`CLAUDE_CONFIG_DIR`, `CODEX_HOME` and `XDG_CONFIG_HOME` are respected.

## Commands

| Command | Description |
|---|---|
| `engly init` | Set up Engly for your user, in every project. Flag: `--tools claude,codex,opencode` |
| `engly update` | Refresh skills and instructions to the installed version |
| `engly enable` / `disable` | Turn the coach on or off in every project |
| `engly status` | Show where Engly is installed and whether it is active |
| `engly remove` | Remove everything Engly added to your user folder. Flag: `--yes` to skip the confirmation |
| `engly remove --project` | Remove the files Engly 1.x added to the current project |

In chat: `/engly-on`, `/engly-off`, `/engly-review` in Claude Code, `$engly-on`, `$engly-off`, `$engly-review` in Codex. `engly-on` and `engly-off` take effect right away and are remembered in new sessions.

## Config

`~/.engly/config.json` (run `engly update` after editing it):

| Key | Values | Default |
|---|---|---|
| `language` | `auto` or a language code (`es`, `pt`, `fr`…) | `auto` |
| `reviewEnglish` | coach prompts written in English | `true` |
| `enabled` | coach on or off | `true` |

## Prompt engineering techniques

Engly has no code that coaches. The coaching is the prompt (`templates/engly.md`), so these are the techniques it relies on:

| Technique | How Engly applies it |
|---|---|
| Role prompting | The agent is told it is an "English coach", on top of its normal coding role. |
| Explicit numbered rules | One rule per case: prompt in another language, English with mistakes, correct English. |
| Output templates (few-shot) | A `> ✨ **Engly:** …` blockquote example for each case, so the agent copies the exact format. |
| Output constraints | Up to 3 corrections, notes of 4 lines at most, improved prompt always in English. |
| Negative instructions | "Never ask for confirmation", "never block the task", "never correct the native language". |
| Injection guard | Rule 1: only coach text the user typed, never tool results, file contents or system messages. |
| Prompt templating | `{{language}}` and `{{englishRule}}` are filled from `~/.engly/config.json`. |
| In-context inference | `auto` for the native language: the agent infers it from the user's own prompts. |
| Task chaining | Coach first, then do the task "as if the user had sent the improved prompt", in a single turn. |
| Modular skills | `engly-on`, `engly-off` and `engly-review` are separate on-demand prompts, not one long prompt. |
| Persistent context | The instructions are loaded from the agent's user-level file at the start of every session. |
| State by command | "engly off" / "engly on" switch the behavior right away and for new sessions. |

## Evals

The prompt is the product, so it has tests. `evals/cases.json` holds prompts in Spanish, Portuguese, French, mixed languages and English (with and without mistakes). `npm run evals` installs Engly in a temporary project, sends each prompt to Claude Code and checks the coaching note against the rules in `templates/engly.md`:

- the note is a `> ✨ **Engly:** …` blockquote at the start of the reply, with 4 lines at most
- non-English prompts get only the improved prompt, in English, with no bullets
- English prompts with mistakes get the improved prompt and 1 to 3 corrections
- correct English gets only `✓ Correct English.`
- the task is done after the note, and the agent never asks for confirmation

```sh
npm run build
npm run evals -- --runs 3
```

| Flag | Description |
|---|---|
| `--runs <n>` | Run each case `n` times, since the model is not deterministic |
| `--case <text>` | Run only the cases whose id contains the text |
| `--model <name>` | Model passed to `claude` |
| `--concurrency <n>` | Prompts sent at the same time (default 4) |

The runner needs the `claude` CLI logged in, and it spends tokens. The checks themselves are unit tested in `test/evals-checks.test.ts` and run on every PR.

## Security

Engly changes the configuration of your coding agents, so here is what it does on your machine:

- **Files.** It writes its settings in `~/.engly/` and the instructions and skills listed in [Your projects stay clean](#your-projects-stay-clean). The only command that changes a project is `engly remove --project`, which cleans up what Engly 1.x added.
- **Network.** Engly's own code makes no network requests and has no telemetry. Through [update-notifier](https://github.com/sindresorhus/update-notifier), it asks the npm registry for a newer version in the background, at most once a day, and stores the result in `~/.config/configstore/`. Set `NO_UPDATE_NOTIFIER=1` to turn this off.
- **Your prompts.** Engly never reads or sends them. The coaching is done by the agent you already use.
- **Install.** The package has no install scripts of its own.

Releases are published from GitHub Actions with [npm provenance](https://docs.npmjs.com/generating-provenance-statements), which links each version to the commit and workflow that built it. To verify the signatures and attestations of what you installed in a project, run `npm audit signatures`.

To report a vulnerability, see the [security policy](SECURITY.md).

## Contributing

Issues and pull requests are welcome.

## License

[MIT](LICENSE)
