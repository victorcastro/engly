import * as p from '@clack/prompts';
import { pathExists } from './fs.js';
import { findSkills } from './install.js';
import { ENGLY_DIR } from './paths.js';
import { inspectAgentFiles } from './project.js';
import { isSameFolder, projectScope } from './scope.js';

export async function warnIfProjectInstall(cwd: string, home: string): Promise<void> {
  if (await isSameFolder(cwd, home)) return;

  const scope = projectScope(cwd);
  const files = await inspectAgentFiles(scope);
  const leftovers = [
    ...files.filter((file) => ['active', 'inactive', 'broken'].includes(file.state)).map((file) => file.label),
    ...((await pathExists(scope.path(ENGLY_DIR))) ? [`${ENGLY_DIR}/`] : []),
    ...(await findSkills(scope)),
  ];
  if (leftovers.length === 0) return;

  p.log.warn(
    `This project still has files from Engly 1.x: ${leftovers.join(', ')}.\n` +
      'Engly no longer needs them. Run "engly remove --project" to clean them up.',
  );
}
