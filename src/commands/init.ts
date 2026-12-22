import { homedir } from 'node:os';
import * as p from '@clack/prompts';
import { adapters, detectTools, IMPLEMENTED_TOOLS, TOOL_IDS, type ToolId } from '../adapters/index.js';
import { defaultConfig, readConfig, writeConfig } from '../core/config.js';
import { pathExists } from '../core/fs.js';
import { installSkills } from '../core/install.js';
import { SKILL_NAMES } from '../core/instructions.js';
import { warnIfProjectInstall } from '../core/legacy.js';
import { packageVersion, userLabel, userPath } from '../core/paths.js';
import { applyBlocks, findBlocks, inspectAgentFile, sizeReport, targetFiles } from '../core/project.js';
import { userScope } from '../core/scope.js';

export interface InitOptions {
  tools?: string;
}

class CancelledError extends Error {}

function guard<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) throw new CancelledError();
  return value as Exclude<T, symbol>;
}

export async function initCommand(options: InitOptions): Promise<void> {
  try {
    await runInit(options);
    await warnIfProjectInstall(process.cwd(), homedir());
  } catch (error) {
    if (error instanceof CancelledError) {
      p.cancel('Cancelled. Nothing was changed.');
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

export async function runInit(options: InitOptions, home: string = homedir()): Promise<void> {
  const version = packageVersion();
  const interactive = Boolean(process.stdin.isTTY);

  if (!interactive && !options.tools) {
    throw new Error(
      'No interactive terminal detected. Pass the agents with --tools, e.g. "engly init --tools claude,codex".',
    );
  }

  p.intro(`Engly  v${version} – your English coach for AI prompts`);

  const config = (await readConfig(home, version)) ?? defaultConfig(version);
  config.version = version;
  config.enabled = true;

  config.tools = await chooseTools(home, options);
  if (config.tools.length === 0) {
    throw new Error(`No supported tool selected. Supported today: ${IMPLEMENTED_TOOLS.join(', ')}.`);
  }
  await findBlocks(userScope(home));

  await warnAboutFiles(home, await targetFiles(home, config.tools));

  const changed = await applyBlocks(home, config);
  await installSkills(home, config.tools, config);
  await writeConfig(home, config);

  p.log.success([...changed.map((file) => `✓ ${file}`), `✓ Skills installed: ${SKILL_NAMES.join(', ')}`].join('\n'));
  p.outro('Done! Your next agent session will be coached, in every project. Say "engly off" to turn it off.');
}

async function warnAboutFiles(home: string, files: readonly string[]): Promise<void> {
  const scope = userScope(home);
  for (const name of files) {
    const file = await inspectAgentFile(scope, name);
    const size = file.state === 'no-block' ? sizeReport(file) : null;
    if (size) p.log.warn(`${file.label} is ${size.label}\n⚠ ${size.warning}\nThe Engly block goes near the top.`);

    const fallback = '.claude/CLAUDE.md';
    if (
      adapters.opencode.instructionFiles.includes(name) &&
      file.state === 'missing' &&
      (await pathExists(userPath(home, fallback)))
    ) {
      p.log.warn(
        `OpenCode reads ${userLabel(fallback)} only while ${file.label} does not exist, and Engly creates it.\n` +
          `Copy into ${file.label} anything OpenCode still needs from there.`,
      );
    }
  }
}

async function chooseTools(home: string, options: InitOptions): Promise<ToolId[]> {
  if (options.tools) {
    const requested = options.tools
      .split(',')
      .map((tool) => tool.trim().toLowerCase())
      .filter(Boolean);
    const unknown = requested.filter((tool) => !(TOOL_IDS as readonly string[]).includes(tool));
    if (unknown.length > 0) {
      throw new Error(`Unknown tool(s): ${unknown.join(', ')}. Use: ${TOOL_IDS.join(', ')}.`);
    }
    return keepImplemented(requested as ToolId[]);
  }

  const detected = await detectTools(home);

  return guard(
    await p.multiselect<ToolId>({
      message: 'Which AI tools do you use?',
      options: TOOL_IDS.map((id) => ({
        value: id,
        label: adapters[id].name,
        hint: !IMPLEMENTED_TOOLS.includes(id) ? 'coming soon' : detected.includes(id) ? 'detected' : undefined,
        disabled: !IMPLEMENTED_TOOLS.includes(id),
      })),
      initialValues: detected.filter((id) => IMPLEMENTED_TOOLS.includes(id)),
      required: true,
    }),
  );
}

function keepImplemented(tools: ToolId[]): ToolId[] {
  const skipped = tools.filter((tool) => !IMPLEMENTED_TOOLS.includes(tool));
  if (skipped.length > 0) {
    p.log.warn(`Not supported yet, skipped: ${skipped.map((tool) => adapters[tool].name).join(', ')}`);
  }
  return tools.filter((tool) => IMPLEMENTED_TOOLS.includes(tool));
}
