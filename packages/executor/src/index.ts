/**
 * @tashiscool/executor
 * Batch executor utilities for LLM tool calls
 */

export {
  SimpleToolRouter,
  BatchExecutor,
  createBatchExecutor,
  createBatchExecutorWithRouter,
} from '@tashiscool/agents';

export type {
  ExecutionPriority,
  ExecutionStrategy,
  EnhancedToolCall,
  EnhancedToolResult,
  BatchExecutionOptions,
  ProgressCallback,
  ToolRouter,
} from '@tashiscool/agents';
