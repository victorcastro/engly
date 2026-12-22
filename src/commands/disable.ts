import { homedir } from 'node:os';
import { setEnabled } from './set-enabled.js';

export async function disableCommand(): Promise<void> {
  await setEnabled(homedir(), false);
}
