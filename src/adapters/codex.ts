import { readTextIfExists } from '../core/fs.js';
import { userPath } from '../core/paths.js';
import { anyExists } from './detect.js';
import type { Adapter } from './types.js';

const AGENTS_FILE = '.codex/AGENTS.md';
const OVERRIDE_FILE = '.codex/AGENTS.override.md';

export const codex: Adapter = {
  id: 'codex',
  name: 'Codex',
  detect: (home) => anyExists(home, ['.codex']),
  instructionFile: async (home) => {
    const override = await readTextIfExists(userPath(home, OVERRIDE_FILE));
    return override?.trim() ? OVERRIDE_FILE : AGENTS_FILE;
  },
  instructionFiles: [AGENTS_FILE, OVERRIDE_FILE],
  skillDirs: ['.agents/skills'],
  sizeLimit: {
    maxBytes: 24 * 1024,
    warning: 'Codex may stop reading long instruction files.\nThe Engly block could be cut off.',
  },
};
