import { homedir } from 'node:os';
import * as p from '@clack/prompts';
import { adapters } from '../adapters/index.js';
import { ConfigError, type EnglyConfig, readConfig } from '../core/config.js';
import { findSkills, type SkillFolderStatus, skillStatus } from '../core/install.js';
import { renderInstructions } from '../core/instructions.js';
import { warnIfProjectInstall } from '../core/legacy.js';
import { CONFIG_FILE, packageVersion } from '../core/paths.js';
import {
  type AgentFile,
  configuredTools,
  inspectAgentFiles,
  isOutdated,
  sizeReport,
  targetFiles,
} from '../core/project.js';
import { userScope } from '../core/scope.js';

export async function statusCommand(): Promise<void> {
  await warnIfProjectInstall(process.cwd(), homedir());
  await runStatus(homedir());
}

export async function runStatus(home: string): Promise<void> {
  const version = packageVersion();
  p.intro(`Engly  v${version}`);

  let config: EnglyConfig | null = null;
  let configError: string | null = null;
  try {
    config = await readConfig(home, version);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    configError = error.message;
  }

  const scope = userScope(home);
  const tools = configuredTools(config);
  const files = await inspectAgentFiles(scope);
  const targets = await targetFiles(home, tools);
  const withBlock = files.filter((file) => ['active', 'inactive', 'broken'].includes(file.state));
  const skills = config ? await skillStatus(home, tools) : [];

  const installed =
    config !== null || configError !== null || withBlock.length > 0 || (await findSkills(scope)).length > 0;
  if (!installed) {
    p.outro('Engly is not installed. Run "engly init".');
    return;
  }

  const active = files.some((file) => file.state === 'active');
  const rows: [string, string][] = [['Status', active ? 'enabled' : 'disabled']];
  if (config) {
    rows.push(
      ['Version', config.version],
      ['Style', config.style],
      ['Level', config.level],
      ['Language', config.language],
      ['Tools', tools.map((tool) => adapters[tool].name).join(', ')],
    );
  }
  const shown = files.filter((file) => withBlock.includes(file) || targets.includes(file.file));
  rows.push(['Files', shown.map(fileLine).join('\n')]);
  if (skills.length > 0) {
    rows.push([
      'Skills',
      skills.map((folder) => `${folder.dir} ${folder.missing.length === 0 ? '✓' : '✗'}`).join('\n'),
    ]);
  }
  p.note(formatRows(rows), 'Engly status');

  const warnings = await collectWarnings({ version, config, configError, files, targets, skills });
  for (const warning of warnings) p.log.warn(warning);

  p.outro(warnings.length === 0 ? 'All good.' : `${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`);
}

interface WarningInput {
  version: string;
  config: EnglyConfig | null;
  configError: string | null;
  files: AgentFile[];
  targets: string[];
  skills: SkillFolderStatus[];
}

async function collectWarnings(input: WarningInput): Promise<string[]> {
  const { version, config, configError, files, targets, skills } = input;
  const warnings: string[] = [];

  if (configError) {
    warnings.push(`${configError} Fix it by hand, or delete it and run "engly init".`);
  } else if (!config) {
    warnings.push(`~/${CONFIG_FILE} is missing. Run "engly init" to write it again.`);
  } else if (config.version !== version) {
    warnings.push(`Your files are from Engly v${config.version} and the CLI is v${version}. Run "engly update".`);
  }

  const instructions = config ? await renderInstructions(config) : null;
  for (const file of files) {
    if (file.state === 'broken') {
      warnings.push(`${file.label}: ${file.error}`);
      continue;
    }
    if (config?.enabled && file.state !== 'active' && targets.includes(file.file)) {
      warnings.push(`Engly is enabled, but ${file.label} has no active block. Run "engly enable".`);
    }
    if (config && !config.enabled && file.state === 'active') {
      warnings.push(`Engly is disabled, but the block in ${file.label} is active. Run "engly disable".`);
    }
    if (config?.enabled && instructions !== null && isOutdated(file, instructions)) {
      warnings.push(`The Engly block in ${file.label} does not match your settings. Run "engly update".`);
    }
    const size = file.state === 'active' ? sizeReport(file) : null;
    if (size) warnings.push(`${file.label} is ${size.label}. ${size.warning.replace(/\n/g, ' ')}`);
  }

  for (const folder of skills) {
    if (folder.missing.length > 0) {
      warnings.push(`Missing skills in ${folder.dir}: ${folder.missing.join(', ')}. Run "engly update".`);
    }
  }

  return warnings;
}

function fileLine(file: AgentFile): string {
  switch (file.state) {
    case 'active':
      return `${file.label} ✓ (coach on)`;
    case 'broken':
      return `${file.label} ✗ (broken markers)`;
    default:
      return `${file.label} – (coach off)`;
  }
}

function formatRows(rows: [string, string][]): string {
  const width = Math.max(...rows.map(([label]) => label.length)) + 2;
  return rows
    .map(([label, value]) =>
      value
        .split('\n')
        .map((line, index) => `${index === 0 ? `${label}:`.padEnd(width) : ' '.repeat(width)}${line}`)
        .join('\n'),
    )
    .join('\n');
}
