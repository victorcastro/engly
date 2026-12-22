import { rm, rmdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { skillTargets, type ToolId } from '../adapters/index.js';
import type { EnglyConfig } from './config.js';
import { pathExists, writeText } from './fs.js';
import { renderSkill, SKILL_NAMES } from './instructions.js';
import { type Scope, userScope } from './scope.js';

export async function installSkills(home: string, tools: readonly ToolId[], config: EnglyConfig): Promise<void> {
  const scope = userScope(home);
  for (const dir of skillTargets(tools)) {
    for (const skill of SKILL_NAMES) {
      await writeText(scope.path(`${dir}/${skill}/SKILL.md`), await renderSkill(skill, config));
    }
  }
}

export interface SkillFolderStatus {
  dir: string;
  missing: string[];
}

export async function skillStatus(home: string, tools: readonly ToolId[]): Promise<SkillFolderStatus[]> {
  const scope = userScope(home);
  const folders: SkillFolderStatus[] = [];
  for (const dir of skillTargets(tools)) {
    const missing: string[] = [];
    for (const skill of SKILL_NAMES) {
      if (!(await pathExists(scope.path(`${dir}/${skill}/SKILL.md`)))) missing.push(skill);
    }
    folders.push({ dir: scope.label(dir), missing });
  }
  return folders;
}

export async function findSkills(scope: Scope): Promise<string[]> {
  const found: string[] = [];
  for (const dir of scope.skillDirs) {
    for (const skill of SKILL_NAMES) {
      if (await pathExists(scope.path(`${dir}/${skill}`))) found.push(`${dir}/${skill}`);
    }
  }
  return found;
}

export async function removeSkills(scope: Scope): Promise<string[]> {
  const found = await findSkills(scope);
  for (const skill of found) await rm(scope.path(skill), { recursive: true, force: true });
  for (const dir of new Set(found.map((skill) => dirname(skill)))) await removeEmptyDirs(scope, dir);
  return found;
}

async function removeEmptyDirs(scope: Scope, dir: string): Promise<void> {
  for (const folder of [dir, dirname(dir)]) {
    try {
      await rmdir(scope.path(folder));
    } catch {
      return;
    }
  }
}
