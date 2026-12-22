import * as p from '@clack/prompts';
import { writeConfig } from '../core/config.js';
import { packageVersion } from '../core/paths.js';
import { applyBlocks, requireConfig } from '../core/project.js';

export async function setEnabled(home: string, enabled: boolean): Promise<void> {
  const version = packageVersion();
  const word = enabled ? 'enabled' : 'disabled';
  p.intro(`Engly  v${version}`);

  const config = await requireConfig(home, version);
  const wasEnabled = config.enabled;
  config.enabled = enabled;
  const changed = await applyBlocks(home, config);

  if (changed.length === 0 && wasEnabled === enabled) {
    p.outro(`Engly is already ${word}.`);
    return;
  }

  await writeConfig(home, config);
  p.log.success([`✓ Engly ${word} in every project`, ...changed.map((file) => `✓ ${file}`)].join('\n'));
  p.outro('Takes effect in your next agent session.');
}
