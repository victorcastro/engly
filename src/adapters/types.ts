export const TOOL_IDS = ['claude', 'codex', 'opencode', 'cursor', 'copilot'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export interface SizeLimit {
  maxBytes?: number;
  maxLines?: number;
  warning: string;
}

export interface Adapter {
  id: ToolId;
  name: string;
  detect(home: string): Promise<boolean>;
  instructionFile(home: string): string | Promise<string>;
  instructionFiles: readonly string[];
  skillDirs: readonly string[];
  sizeLimit?: SizeLimit;
}
