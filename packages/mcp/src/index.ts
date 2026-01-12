/**
 * @tashiscool/mcp
 * MCP (Model Context Protocol) client utilities
 */

export {
  MockMcpClient,
  McpToolAdapter,
  McpServerManager,
  createMcpManager,
  createMockMcpClient,
  createMcpToolAdapter,
} from '@tashiscool/agents';

export type {
  McpServerConfig,
  McpTool,
  McpResource,
  McpPrompt,
  McpCallResult,
  McpConnectionState,
  McpClient,
} from '@tashiscool/agents';
