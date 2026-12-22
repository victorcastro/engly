import { homedir } from 'node:os';
import { setEnabled } from './set-enabled.js';

export async function enableCommand(): Promise<void> {
  await setEnabled(homedir(), true);
}
