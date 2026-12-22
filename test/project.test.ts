import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/core/config.js';
import { configuredTools, findBlocks, inspectAgentFile, isOutdated } from '../src/core/project.js';
import { projectScope } from '../src/core/scope.js';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'engly-project-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('inspectAgentFile', () => {
  it.each([
    ['no-block', '# Only user content\n'],
    ['active', '<!-- engly:start v1.0.0 -->\ntext\n<!-- engly:end -->\n'],
    ['inactive', '<!-- engly:start v1.0.0 -->\n<!-- engly:end -->\n'],
    ['broken', '<!-- engly:start v1.0.0 -->\n'],
  ])('reports %s', async (state, text) => {
    await writeFile(join(root, 'CLAUDE.md'), text);
    expect((await inspectAgentFile(projectScope(root), 'CLAUDE.md')).state).toBe(state);
  });

  it('reports a missing file', async () => {
    expect((await inspectAgentFile(projectScope(root), 'CLAUDE.md')).state).toBe('missing');
  });
});

describe('findBlocks', () => {
  it('names the file with broken markers', async () => {
    await writeFile(join(root, 'AGENTS.md'), '<!-- engly:end -->\n');
    await expect(findBlocks(projectScope(root))).rejects.toThrow(/^AGENTS\.md: Expected exactly one Engly block/);
  });
});

describe('isOutdated', () => {
  it('compares an active block with the expected content, ignoring line endings', async () => {
    await writeFile(join(root, 'AGENTS.md'), '<!-- engly:start v1.0.0 -->\r\none\r\ntwo\r\n<!-- engly:end -->\r\n');
    const file = await inspectAgentFile(projectScope(root), 'AGENTS.md');
    expect(isOutdated(file, 'one\ntwo\n')).toBe(false);
    expect(isOutdated(file, 'one\n')).toBe(true);
    expect(isOutdated({ ...file, state: 'inactive' }, 'one\n')).toBe(false);
  });
});

describe('configuredTools', () => {
  it('keeps the implemented tools and falls back to all of them', () => {
    expect(configuredTools({ ...defaultConfig('1.0.0'), tools: ['claude', 'cursor'] })).toEqual(['claude']);
    expect(configuredTools(null)).toEqual(['claude', 'codex', 'opencode']);
  });
});
