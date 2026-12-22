import { rm } from 'node:fs/promises';
import { adapters, IMPLEMENTED_TOOLS, type ToolId } from '../adapters/index.js';
import { BlockError, readBlock, removeBlock, upsertBlock } from './block.js';
import { type EnglyConfig, readConfig } from './config.js';
import { readTextIfExists, writeText } from './fs.js';
import { renderInstructions } from './instructions.js';
import { type Scope, userScope } from './scope.js';
import { checkSize, type SizeReport } from './size.js';

export type AgentFileState = 'missing' | 'no-block' | 'active' | 'inactive' | 'broken';

export interface AgentFile {
  file: string;
  label: string;
  path: string;
  text: string;
  state: AgentFileState;
  error?: string;
}

export function isOutdated(file: AgentFile, expected: string): boolean {
  if (file.state !== 'active') return false;
  const normalize = (text: string) => text.replace(/\r\n/g, '\n').trim();
  return normalize(readBlock(file.text) ?? '') !== normalize(expected);
}

export async function inspectAgentFile(scope: Scope, file: string): Promise<AgentFile> {
  const path = scope.path(file);
  const base = { file, path, label: scope.label(file) };
  const text = await readTextIfExists(path);
  if (text === null) return { ...base, text: '', state: 'missing' };

  try {
    const content = readBlock(text);
    if (content === null) return { ...base, text, state: 'no-block' };
    return { ...base, text, state: content.trim() === '' ? 'inactive' : 'active' };
  } catch (error) {
    if (error instanceof BlockError) return { ...base, text, state: 'broken', error: error.message };
    throw error;
  }
}

export async function targetFiles(home: string, tools: readonly ToolId[]): Promise<string[]> {
  const files = new Set<string>();
  for (const tool of tools) files.add(await adapters[tool].instructionFile(home));
  return [...files];
}

export async function inspectAgentFiles(scope: Scope): Promise<AgentFile[]> {
  return Promise.all(scope.files.map((file) => inspectAgentFile(scope, file)));
}

export async function findBlocks(scope: Scope): Promise<AgentFile[]> {
  const files = await inspectAgentFiles(scope);
  for (const file of files) {
    if (file.state === 'broken') throw new BlockError(`${file.label}: ${file.error}`);
  }
  return files.filter((file) => file.state === 'active' || file.state === 'inactive');
}

export async function deleteBlock(file: AgentFile): Promise<void> {
  const { text } = removeBlock(file.text);
  if (text === '') await rm(file.path);
  else await writeText(file.path, text);
}

export async function applyBlocks(home: string, config: EnglyConfig): Promise<string[]> {
  const scope = userScope(home);
  const blocks = await findBlocks(scope);
  const changed: string[] = [];

  if (!config.enabled) {
    for (const block of blocks) {
      if (removeBlock(block.text).text === '') {
        await rm(block.path);
      } else {
        const { text } = upsertBlock(block.text, '', { version: config.version });
        if (text === block.text) continue;
        await writeText(block.path, text);
      }
      changed.push(block.label);
    }
    return changed;
  }

  const content = await renderInstructions(config);
  const files = new Set([...blocks.map((block) => block.file), ...(await targetFiles(home, configuredTools(config)))]);
  for (const name of files) {
    const file = await inspectAgentFile(scope, name);
    const position = sizeReport(file) ? 'top' : 'end';
    const { text } = upsertBlock(file.text, content, { version: config.version, position });
    if (text === file.text) continue;
    await writeText(file.path, text);
    changed.push(file.label);
  }
  return changed;
}

export function sizeReport(file: AgentFile): SizeReport | null {
  for (const tool of IMPLEMENTED_TOOLS) {
    const adapter = adapters[tool];
    if (!adapter.instructionFiles.includes(file.file)) continue;
    const report = checkSize(file.text, adapter.sizeLimit);
    if (report) return report;
  }
  return null;
}

export async function requireConfig(home: string, version: string): Promise<EnglyConfig> {
  const config = await readConfig(home, version);
  if (!config) throw new Error('Engly is not installed. Run "engly init" first.');
  return config;
}

export function configuredTools(config: EnglyConfig | null): ToolId[] {
  const tools = config?.tools.filter((tool) => IMPLEMENTED_TOOLS.includes(tool)) ?? [];
  return tools.length > 0 ? tools : [...IMPLEMENTED_TOOLS];
}
