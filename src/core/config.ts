import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ToolId } from '../adapters/types.js';
import { CONFIG_FILE } from './paths.js';

export interface EnglyConfig {
  version: string;
  language: string;
  reviewEnglish: boolean;
  enabled: boolean;
  tools: ToolId[];
}

export function defaultConfig(version: string): EnglyConfig {
  return {
    version,
    language: 'auto',
    reviewEnglish: true,
    enabled: true,
    tools: [],
  };
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export function configPath(home: string): string {
  return join(home, CONFIG_FILE);
}

export async function readConfig(home: string, version: string): Promise<EnglyConfig | null> {
  let raw: string;
  try {
    raw = await readFile(configPath(home), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ConfigError(`${CONFIG_FILE} is not valid JSON.`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ConfigError(`${CONFIG_FILE} must contain a JSON object.`);
  }

  return validateConfig({ ...defaultConfig(version), ...(parsed as Partial<EnglyConfig>) });
}

export async function writeConfig(home: string, config: EnglyConfig): Promise<void> {
  const path = configPath(home);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(validateConfig(config), null, 2)}\n`, 'utf8');
}

export function validateConfig(config: EnglyConfig): EnglyConfig {
  if (config.language !== 'auto' && !/^[a-z]{2,3}$/.test(config.language)) {
    throw new ConfigError(`Invalid language "${config.language}". Use "auto" or a language code like "es".`);
  }
  if (typeof config.enabled !== 'boolean' || typeof config.reviewEnglish !== 'boolean') {
    throw new ConfigError('"enabled" and "reviewEnglish" must be true or false.');
  }
  if (!Array.isArray(config.tools)) {
    throw new ConfigError('"tools" must be a list.');
  }
  return config;
}
