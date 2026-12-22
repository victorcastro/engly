import { anyExists } from './detect.js';
import type { Adapter } from './types.js';

export const cursor: Adapter = {
  id: 'cursor',
  name: 'Cursor',
  detect: (home) => anyExists(home, ['.cursor']),
  instructionFile: () => '.cursor/rules/engly.mdc',
  instructionFiles: ['.cursor/rules/engly.mdc'],
  skillDirs: ['.agents/skills', '.claude/skills'],
};
