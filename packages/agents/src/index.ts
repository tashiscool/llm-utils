/**
 * @llm-utils/agents
 * Agent building blocks: tools, memory, conversation, and more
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

// Conversation Threading
export {
  InMemoryThreadStorage,
  ConversationManager,
  createConversationManager,
} from './conversation.js';
export type {
  ThreadedMessage,
  ConversationThread,
  ThreadStorageAdapter,
  ConversationManagerOptions,
} from './conversation.js';

// Session Management
export {
  InMemorySessionStorage,
  ChatSession,
  SessionManager,
  createSessionManager,
  createChatSession,
} from './session.js';
export type {
  SessionStatus,
  SessionConfig,
  SessionState,
  SessionEventType,
  SessionEvent,
  SessionEventHandler,
  SessionStorage,
} from './session.js';

// Agent Events
export {
  EventStreamProcessor,
  AgentEventEmitter,
  createEventProcessor,
  createEventEmitter,
  EventFilters,
  EventTransformers,
} from './events.js';
export type {
  AgentEventType,
  AgentEvent,
  AgentStartData,
  AgentEndData,
  LlmStreamData,
  ToolCallData,
  EventHandler,
  EventFilter,
  EventTransformer,
} from './events.js';

// Batch Executor
export {
  SimpleToolRouter,
  BatchExecutor,
  createBatchExecutor,
  createBatchExecutorWithRouter,
} from './executor.js';
export type {
  ExecutionPriority,
  ExecutionStrategy,
  EnhancedToolCall,
  EnhancedToolResult,
  BatchExecutionOptions,
  ProgressCallback,
  ToolRouter,
} from './executor.js';

// MCP Client
export {
  MockMcpClient,
  McpToolAdapter,
  McpServerManager,
  createMcpManager,
  createMockMcpClient,
  createMcpToolAdapter,
} from './mcp.js';
export type {
  McpServerConfig,
  McpTool,
  McpResource,
  McpPrompt,
  McpCallResult,
  McpConnectionState,
  McpClient,
} from './mcp.js';

// OAuth Token Manager
export {
  InMemoryTokenStorage,
  OAuthTokenManager,
  createOAuthManager,
  OAuthProviders,
} from './oauth.js';
export type {
  OAuthToken,
  OAuthProviderConfig,
  TokenStorage,
  TokenRefreshFn,
  TokenManagerOptions,
} from './oauth.js';

// LangChain Message Builder
export {
  toLangChainMessage,
  toLangChainMessages,
  fromLangChainMessage,
  fromLangChainMessages,
  humanMessage,
  aiMessage,
  systemMessage,
  toolMessage,
  toLangChainToolCall,
  fromLangChainToolCall,
  buildToolResultMessage,
  buildToolMessages,
  MessageBuilder,
  createMessageBuilder,
  toOpenAIMessage,
  toOpenAIMessages,
  toAnthropicMessages,
} from './langchain.js';
export type {
  LangChainMessageType,
  LangChainMessage,
  HumanMessage,
  AIMessage,
  SystemMessage,
  ToolMessage,
  LangChainToolCall,
  ConversionOptions,
  OpenAIMessage,
  AnthropicMessage,
} from './langchain.js';

// Re-export zod for convenience
export { z } from 'zod';
