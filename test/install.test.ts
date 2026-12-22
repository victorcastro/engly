import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/core/config.js';
import { pathExists } from '../src/core/fs.js';
import { findSkills, installSkills, removeSkills, skillStatus } from '../src/core/install.js';
import { userScope } from '../src/core/scope.js';

let home: string;
const config = defaultConfig('1.0.0');

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'engly-install-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

describe('skills', () => {
  it('installs self-contained skills', async () => {
    await installSkills(home, ['claude'], config);
    for (const skill of ['engly-on', 'engly-off', 'engly-review']) {
      const text = await readFile(join(home, '.claude/skills', skill, 'SKILL.md'), 'utf8');
      expect(text).toContain(`name: ${skill}`);
      expect(text).not.toContain('{{');
    }
    const on = await readFile(join(home, '.claude/skills/engly-on/SKILL.md'), 'utf8');
    expect(on).toContain('Coach every message the user writes');
  });

  it('lists the skills that are missing', async () => {
    await installSkills(home, ['claude'], config);
    await rm(join(home, '.claude/skills/engly-off'), { recursive: true });
    expect(await skillStatus(home, ['claude'])).toEqual([{ dir: '~/.claude/skills', missing: ['engly-off'] }]);
  });

  it('removes the skills and the folders that end up empty', async () => {
    await installSkills(home, ['claude', 'codex'], config);
    expect(await removeSkills(userScope(home))).toHaveLength(6);
    expect(await findSkills(userScope(home))).toEqual([]);
    expect(await pathExists(join(home, '.claude'))).toBe(false);
    expect(await pathExists(join(home, '.agents'))).toBe(false);
  });

  it('leaves an empty skills folder alone when there was nothing to remove', async () => {
    await mkdir(join(home, '.claude/skills'), { recursive: true });
    expect(await removeSkills(userScope(home))).toEqual([]);
    expect(await pathExists(join(home, '.claude/skills'))).toBe(true);
  });
});
