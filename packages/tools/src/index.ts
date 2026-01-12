/**
 * @tashiscool/tools
 * Tool wrapper and executor utilities for LLM agents
 */

export {
  defineTool,
  toOpenAITool,
  toAnthropicTool,
  zodToJsonSchema,
  ToolExecutor,
  createToolExecutor,
} from '@tashiscool/agents';

export type {
  JsonSchema,
  ToolDefinition,
  OpenAITool,
  AnthropicTool,
  ToolCall,
  ToolResult,
} from '@tashiscool/agents';

// Re-export zod for convenience
export { z } from '@tashiscool/agents';
