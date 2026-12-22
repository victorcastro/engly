import { anyExists } from './detect.js';
import type { Adapter } from './types.js';

export const copilot: Adapter = {
  id: 'copilot',
  name: 'GitHub Copilot',
  detect: (home) => anyExists(home, ['.copilot']),
  instructionFile: () => '.copilot/copilot-instructions.md',
  instructionFiles: ['.copilot/copilot-instructions.md'],
  skillDirs: ['.agents/skills', '.claude/skills'],
};
