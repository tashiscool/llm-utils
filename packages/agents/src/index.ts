/**
 * @llm-utils/agents
 * Agent building blocks: tools, memory, and structured output
 */

// Tools
export {
  defineTool,
  toOpenAITool,
  toAnthropicTool,
  zodToJsonSchema,
  ToolExecutor,
  createToolExecutor,
} from './tools.js';
export type {
  JsonSchema,
  ToolDefinition,
  OpenAITool,
  AnthropicTool,
  ToolCall,
  ToolResult,
} from './tools.js';

// Memory
export {
  estimateTokens,
  createMemory,
  createSlidingWindowMemory,
  createSummaryMemory,
} from './memory.js';
export type {
  MessageRole,
  Message,
  TokenizedMessage,
  TokenCounter,
  MemoryConfig,
  MemoryStats,
  ConversationMemory,
  SummaryMemoryConfig,
} from './memory.js';

// Output Parsing
export {
  extractJson,
  parseJson,
  parseWithSchema,
  createParser,
  createSchemaParser,
  CommonSchemas,
  Parsers,
} from './output.js';
export type {
  ParseResult,
  JsonExtractionOptions,
  ParserWithRetry,
} from './output.js';

// Re-export zod for convenience
export { z } from 'zod';
