import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as p from '@clack/prompts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runInit } from '../src/commands/init.js';
import { runRemove } from '../src/commands/remove.js';
import { setEnabled } from '../src/commands/set-enabled.js';
import { runStatus } from '../src/commands/status.js';
import { runUpdate } from '../src/commands/update.js';
import { warnIfProjectInstall } from '../src/core/legacy.js';
import { packageVersion } from '../src/core/paths.js';
import { projectScope, userScope } from '../src/core/scope.js';

vi.mock('@clack/prompts');

const RULE = '.claude/rules/engly.md';
const CODEX = '.codex/AGENTS.md';
const OPENCODE = '.config/opencode/AGENTS.md';
const COACH = 'Engly – English coach';
const USER_TEXT = '# My preferences\n\nUse tabs.\n';

let home: string;
let isTTY: PropertyDescriptor | undefined;

beforeEach(async () => {
  vi.clearAllMocks();
  home = await mkdtemp(join(tmpdir(), 'engly-lifecycle-'));
  isTTY = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
  Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  if (isTTY) Object.defineProperty(process.stdin, 'isTTY', isTTY);
  else Reflect.deleteProperty(process.stdin, 'isTTY');
  process.exitCode = undefined;
  await rm(home, { recursive: true, force: true });
});

const read = (file: string) => readFile(join(home, file), 'utf8');
const write = async (file: string, text: string) => {
  await mkdir(join(home, file, '..'), { recursive: true });
  await writeFile(join(home, file), text);
};
const exists = (file: string) =>
  stat(join(home, file)).then(
    () => true,
    () => false,
  );
const install = (tools = 'claude') => runInit({ tools }, home);
const config = async () => JSON.parse(await read('.engly/config.json'));
const setConfig = async (values: object) =>
  write('.engly/config.json', JSON.stringify({ ...(await config()), ...values }));
const warnings = () => vi.mocked(p.log.warn).mock.calls.join('\n');
const note = () => vi.mocked(p.note).mock.calls.join('\n');
const outro = () => vi.mocked(p.outro).mock.calls.join('\n');

describe('init', () => {
  it('asks for --tools when there is no terminal', async () => {
    await expect(runInit({}, home)).rejects.toThrow('Pass the agents with --tools');
    expect(await readdir(home)).toEqual([]);
  });

  it('installs Claude Code in its own rule file and leaves CLAUDE.md alone', async () => {
    await write('.claude/CLAUDE.md', USER_TEXT);
    await install();
    expect(await read(RULE)).toContain(COACH);
    expect(await read('.claude/CLAUDE.md')).toBe(USER_TEXT);
    expect(await config()).toMatchObject({ enabled: true, tools: ['claude'] });
  });

  it('adds the block to the global files of Codex and OpenCode', async () => {
    await write(CODEX, USER_TEXT);
    await install('codex,opencode');
    const text = await read(CODEX);
    expect(text.startsWith(USER_TEXT)).toBe(true);
    expect(text).toContain(COACH);
    expect(await read(OPENCODE)).toContain(COACH);
    expect(await exists('.agents/skills/engly-on/SKILL.md')).toBe(true);
    expect(await exists('.claude')).toBe(false);
  });

  it('uses AGENTS.override.md when Codex would read it instead of AGENTS.md', async () => {
    await write('.codex/AGENTS.override.md', USER_TEXT);
    await install('codex');
    expect(await read('.codex/AGENTS.override.md')).toContain(COACH);
    expect(await exists(CODEX)).toBe(false);
  });

  it('puts the block near the top of a long Codex file', async () => {
    await write(CODEX, 'A line of user content.\n'.repeat(1200));
    await install('codex');
    expect((await read(CODEX)).startsWith('<!-- engly:start')).toBe(true);
    expect(warnings()).toContain('near the top');
  });

  it('only asks for the agents, with the detected ones selected', async () => {
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
    await mkdir(join(home, '.claude'));
    await mkdir(join(home, '.cursor'));
    vi.mocked(p.multiselect).mockResolvedValue(['claude']);
    await runInit({}, home);
    expect(p.multiselect).toHaveBeenCalledWith(expect.objectContaining({ initialValues: ['claude'] }));
    expect(p.select).not.toHaveBeenCalled();
    expect(p.confirm).not.toHaveBeenCalled();
    expect(await read(RULE)).toContain(COACH);
  });

  it('turns the coach on again after a disable', async () => {
    await install();
    await setEnabled(home, false);
    await install();
    expect(await read(RULE)).toContain(COACH);
  });

  it('can be repeated without duplicating the block', async () => {
    await install('codex');
    const before = await read(CODEX);
    await install('codex');
    expect(await read(CODEX)).toBe(before);
  });

  it('changes nothing when the markers are broken', async () => {
    await write(CODEX, '<!-- engly:end -->\n');
    await expect(install('codex')).rejects.toThrow('~/.codex/AGENTS.md: Expected exactly one Engly block');
    expect(await exists('.engly')).toBe(false);
  });

  it('warns when OpenCode stops reading the CLAUDE.md of the user', async () => {
    await write('.claude/CLAUDE.md', USER_TEXT);
    await install('opencode');
    expect(warnings()).toContain('OpenCode reads ~/.claude/CLAUDE.md only while');
  });

  it('follows the folder variables of the agents', async () => {
    vi.stubEnv('CLAUDE_CONFIG_DIR', join(home, 'custom'));
    await install();
    expect(await exists('custom/rules/engly.md')).toBe(true);
    expect(await exists('custom/skills/engly-on/SKILL.md')).toBe(true);
    expect(await exists('.claude')).toBe(false);
  });
});

describe('disable and enable', () => {
  it('deletes a file that only had the block and creates it again', async () => {
    await install();
    const before = await read(RULE);
    await setEnabled(home, false);
    expect(await exists(RULE)).toBe(false);
    expect((await config()).enabled).toBe(false);
    await setEnabled(home, true);
    expect(await read(RULE)).toBe(before);
  });

  it('empties and restores the block in a file with user content', async () => {
    await write(CODEX, USER_TEXT);
    await install('codex');
    const before = await read(CODEX);
    await setEnabled(home, false);
    expect(await read(CODEX)).toBe(`${USER_TEXT}\n<!-- engly:start v${packageVersion()} -->\n<!-- engly:end -->\n`);
    await setEnabled(home, true);
    expect(await read(CODEX)).toBe(before);
  });

  it('says so when nothing changes', async () => {
    await install();
    await setEnabled(home, true);
    expect(outro()).toContain('already enabled');
    await setEnabled(home, false);
    await setEnabled(home, false);
    expect(outro()).toContain('already disabled');
  });

  it('turns off agents that are no longer in the config', async () => {
    await install('claude,codex');
    await install('claude');
    await setEnabled(home, false);
    expect(await exists(CODEX)).toBe(false);
  });

  it('needs an install', async () => {
    await expect(setEnabled(home, true)).rejects.toThrow('Engly is not installed. Run "engly init" first.');
  });
});

describe('update', () => {
  it('refreshes the instructions, the skills and the version', async () => {
    await install();
    await setConfig({ version: '0.0.1', language: 'es' });
    await write('.claude/skills/engly-on/SKILL.md', 'old');
    await runUpdate(home);
    expect(await read(RULE)).toContain('Native language: es');
    expect(await read('.claude/skills/engly-on/SKILL.md')).toContain('Native language: es');
    expect((await config()).version).toBe(packageVersion());
  });

  it('keeps the coach off', async () => {
    await install();
    await setEnabled(home, false);
    await runUpdate(home);
    expect(await exists(RULE)).toBe(false);
  });

  it('keeps the CRLF line endings', async () => {
    await write(CODEX, USER_TEXT.replace(/\n/g, '\r\n'));
    await install('codex');
    await setConfig({ language: 'es' });
    await runUpdate(home);
    expect((await read(CODEX)).replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('needs an install', async () => {
    await expect(runUpdate(home)).rejects.toThrow('Engly is not installed');
  });
});

describe('remove', () => {
  const remove = () => runRemove(userScope(home), { yes: true });

  it('leaves the user files exactly as they were', async () => {
    await write(CODEX, USER_TEXT);
    await write('.claude/skills/mine/SKILL.md', 'mine');
    await install('claude,codex');
    await remove();
    expect(await read(CODEX)).toBe(USER_TEXT);
    expect(await read('.claude/skills/mine/SKILL.md')).toBe('mine');
    expect(await readdir(join(home, '.claude/skills'))).toEqual(['mine']);
    for (const path of [RULE, '.agents', '.engly']) expect(await exists(path)).toBe(false);
  });

  it('works with an invalid config', async () => {
    await install();
    await write('.engly/config.json', '{ not json');
    await remove();
    expect(await exists('.engly')).toBe(false);
  });

  it('can be repeated', async () => {
    await install();
    await remove();
    await remove();
    expect(outro()).toContain('Nothing to remove');
  });

  it('asks for --yes when there is no terminal', async () => {
    await install();
    await expect(runRemove(userScope(home), {})).rejects.toThrow('Run "engly remove --yes"');
    expect(await exists(RULE)).toBe(true);
  });
});

describe('projects with Engly 1.x', () => {
  const BLOCK = '<!-- engly:start v1.10.0 -->\n@.engly/engly.md\n<!-- engly:end -->\n';
  const project = () => join(home, 'app');

  beforeEach(async () => {
    await write('app/CLAUDE.md', `# App\n\n${BLOCK}`);
    await write('app/AGENTS.md', BLOCK);
    await write('app/.engly/config.json', '{}');
    await write('app/.claude/skills/engly-on/SKILL.md', '');
    await write('app/.claude/settings.json', '{}');
  });

  it('warns about the old files, and not in a clean project or in the user folder', async () => {
    await warnIfProjectInstall(project(), home);
    expect(warnings()).toContain('CLAUDE.md, AGENTS.md, .engly/, .claude/skills/engly-on');
    expect(warnings()).toContain('engly remove --project');

    vi.clearAllMocks();
    await install();
    await mkdir(join(home, 'clean'));
    await warnIfProjectInstall(join(home, 'clean'), home);
    await warnIfProjectInstall(home, home);
    expect(p.log.warn).not.toHaveBeenCalled();
  });

  it('cleans the project and keeps the user install', async () => {
    await install();
    await runRemove(projectScope(project()), { yes: true, project: true });
    expect(await read('app/CLAUDE.md')).toBe('# App\n');
    expect((await readdir(project())).sort()).toEqual(['.claude', 'CLAUDE.md']);
    expect(await readdir(join(project(), '.claude'))).toEqual(['settings.json']);
    expect(await read(RULE)).toContain(COACH);
  });
});

describe('status', () => {
  it('says so when Engly is not installed', async () => {
    await write(CODEX, USER_TEXT);
    await runStatus(home);
    expect(outro()).toContain('not installed');
  });

  it('shows the state without warnings', async () => {
    await install();
    await runStatus(home);
    expect(note()).toContain('Status:   enabled');
    expect(note()).toContain('~/.claude/rules/engly.md ✓ (coach on)');
    await setEnabled(home, false);
    await runStatus(home);
    expect(note()).toContain('Status:   disabled');
    expect(warnings()).toBe('');
  });

  it('warns about old files, other settings and missing skills', async () => {
    await install();
    await setConfig({ version: '0.0.1', language: 'es' });
    await rm(join(home, '.claude/skills/engly-review'), { recursive: true });
    await runStatus(home);
    expect(warnings()).toContain('Your files are from Engly v0.0.1');
    expect(warnings()).toContain('does not match your settings');
    expect(warnings()).toContain('Missing skills in ~/.claude/skills: engly-review');
  });

  it('warns when the config and the files disagree', async () => {
    await install();
    await setConfig({ enabled: false });
    await runStatus(home);
    expect(warnings()).toContain('Run "engly disable"');
    await setConfig({ enabled: true });
    await rm(join(home, RULE));
    await runStatus(home);
    expect(warnings()).toContain('Run "engly enable"');
  });

  it('reports broken markers and an invalid config instead of failing', async () => {
    await write(CODEX, '<!-- engly:end -->\n');
    await write('.engly/config.json', '{ not json');
    await runStatus(home);
    expect(warnings()).toContain('is not valid JSON');
    expect(warnings()).toContain('~/.codex/AGENTS.md: Expected exactly one Engly block');
    expect(note()).toContain('broken markers');
  });
});
