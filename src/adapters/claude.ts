import { anyExists } from './detect.js';
import type { Adapter } from './types.js';

export const claude: Adapter = {
  id: 'claude',
  name: 'Claude Code',
  detect: (home) => anyExists(home, ['.claude']),
  instructionFile: () => '.claude/rules/engly.md',
  instructionFiles: ['.claude/rules/engly.md'],
  skillDirs: ['.claude/skills'],
};
