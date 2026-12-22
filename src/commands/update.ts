import { homedir } from 'node:os';
import * as p from '@clack/prompts';
import { writeConfig } from '../core/config.js';
import { installSkills } from '../core/install.js';
import { warnIfProjectInstall } from '../core/legacy.js';
import { packageVersion } from '../core/paths.js';
import { applyBlocks, configuredTools, requireConfig } from '../core/project.js';

export async function updateCommand(): Promise<void> {
  await warnIfProjectInstall(process.cwd(), homedir());
  await runUpdate(homedir());
}

export async function runUpdate(home: string): Promise<void> {
  const version = packageVersion();
  p.intro(`Engly  v${version}`);

  const config = await requireConfig(home, version);
  const previous = config.version;

  config.version = version;
  const changed = await applyBlocks(home, config);
  await installSkills(home, configuredTools(config), config);
  await writeConfig(home, config);
  p.log.success(['✓ Skills refreshed', ...changed.map((file) => `✓ ${file} updated`)].join('\n'));

  if (!config.enabled) {
    p.log.warn('Engly is disabled. Run "engly enable" to turn it on.');
  }
  p.log.info(
    'This updates the files in your user folder. To update the engly CLI itself, run: npm install -g engly@latest',
  );

  p.outro(previous === version ? `Already on v${version}.` : `Updated from v${previous} to v${version}.`);
}
