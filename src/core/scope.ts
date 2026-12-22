import { realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { adapters, IMPLEMENTED_TOOLS } from '../adapters/index.js';
import { userLabel, userPath } from './paths.js';

export interface Scope {
  files: readonly string[];
  skillDirs: readonly string[];
  path(file: string): string;
  label(file: string): string;
}

export function userScope(home: string): Scope {
  const installed = IMPLEMENTED_TOOLS.map((tool) => adapters[tool]);
  return {
    files: [...new Set(installed.flatMap((adapter) => adapter.instructionFiles))],
    skillDirs: [...new Set(installed.flatMap((adapter) => adapter.skillDirs))],
    path: (file) => userPath(home, file),
    label: userLabel,
  };
}

export function projectScope(cwd: string): Scope {
  return {
    files: ['CLAUDE.md', 'AGENTS.md'],
    skillDirs: ['.claude/skills', '.agents/skills'],
    path: (file) => join(cwd, file),
    label: (file) => file,
  };
}

export async function isSameFolder(a: string, b: string): Promise<boolean> {
  return (await realpath(a)) === (await realpath(b));
}
