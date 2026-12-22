import { anyExists } from './detect.js';
import type { Adapter } from './types.js';

export const opencode: Adapter = {
  id: 'opencode',
  name: 'OpenCode',
  detect: (home) => anyExists(home, ['.config/opencode']),
  instructionFile: () => '.config/opencode/AGENTS.md',
  instructionFiles: ['.config/opencode/AGENTS.md'],
  skillDirs: ['.agents/skills', '.claude/skills'],
};
