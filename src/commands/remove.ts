import { rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import * as p from '@clack/prompts';
import { pathExists } from '../core/fs.js';
import { findSkills, removeSkills } from '../core/install.js';
import { ENGLY_DIR, packageVersion } from '../core/paths.js';
import { deleteBlock, findBlocks } from '../core/project.js';
import { isSameFolder, projectScope, type Scope, userScope } from '../core/scope.js';

export interface RemoveOptions {
  yes?: boolean;
  project?: boolean;
}

export async function removeCommand(options: RemoveOptions): Promise<void> {
  if (!options.project) {
    await runRemove(userScope(homedir()), options);
    return;
  }
  if (await isSameFolder(process.cwd(), homedir())) {
    throw new Error('This is your user folder, not a project. Run "engly remove" to uninstall Engly.');
  }
  await runRemove(projectScope(process.cwd()), options);
}

export async function runRemove(scope: Scope, options: RemoveOptions): Promise<void> {
  p.intro(`Engly  v${packageVersion()}`);

  const blocks = await findBlocks(scope);
  const hasEnglyDir = await pathExists(scope.path(ENGLY_DIR));
  const skills = await findSkills(scope);

  if (blocks.length === 0 && !hasEnglyDir && skills.length === 0) {
    p.outro('Nothing to remove.');
    return;
  }

  const plan = [
    ...blocks.map((block) => `The Engly block in ${block.label}`),
    ...(hasEnglyDir ? [`The ${scope.label(ENGLY_DIR)}/ folder`] : []),
    ...skills.map((skill) => `The skill ${scope.label(skill)}`),
  ];

  if (!options.yes) {
    const command = options.project ? 'engly remove --project --yes' : 'engly remove --yes';
    if (!process.stdin.isTTY) {
      throw new Error(`No interactive terminal detected. Run "${command}" to remove without asking.`);
    }
    const confirmed = await p.confirm({
      message: `Remove Engly from ${options.project ? 'this project' : 'your user folder'}?\n${plan.map((line) => `  • ${line}`).join('\n')}`,
    });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel('Cancelled. Nothing was changed.');
      process.exitCode = 1;
      return;
    }
  }

  for (const block of blocks) await deleteBlock(block);
  await removeSkills(scope);
  await rm(scope.path(ENGLY_DIR), { recursive: true, force: true });

  p.log.success(plan.map((line) => `✓ Removed: ${line}`).join('\n'));
  p.outro('Engly removed. Everything outside the Engly block was left untouched.');
}
