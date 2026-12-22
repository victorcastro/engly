import { pathExists } from '../core/fs.js';
import { userPath } from '../core/paths.js';

export async function anyExists(home: string, paths: string[]): Promise<boolean> {
  for (const path of paths) {
    if (await pathExists(userPath(home, path))) return true;
  }
  return false;
}
