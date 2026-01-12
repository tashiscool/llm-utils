/**
 * MCP Client
 * Model Context Protocol client for tool registration and calling
 */

import { z } from 'zod';
import type { ToolDefinition, JsonSchema } from './tools.js';
import { zodToJsonSchema } from './tools.js';

/**
 * MCP Server configuration
 */
export interface McpServerConfig {
  /** Server name */
  name: string;
  /** Server URL or command */
  url?: string;
  /** Command to spawn server */
  command?: string;
  /** Command arguments */
  args?: string[];
  /** Environment variables */
  env?: Record<string, string>;
  /** Connection timeout in ms */
  timeoutMs?: number;
}

/**
 * MCP Tool definition from server
 */
export interface McpTool {
  name: string;
  description?: string;
  inputSchema: JsonSchema;
}

/**
 * MCP Resource definition
 */
export interface McpResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

/**
 * MCP Prompt definition
 */
export interface McpPrompt {
  name: string;
  description?: string;
  arguments?: {
    name: string;
    description?: string;
    required?: boolean;
  }[];
}

/**
 * MCP Call result
 */
export interface McpCallResult {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
    uri?: string;
  }>;
  isError?: boolean;
}

/**
 * MCP Connection state
 */
export type McpConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

/**
 * MCP Client interface
 */
export interface McpClient {
  /** Get connection state */
  getState(): McpConnectionState;
  /** Connect to server */
  connect(): Promise<void>;
  /** Disconnect from server */
  disconnect(): Promise<void>;
  /** List available tools */
  listTools(): Promise<McpTool[]>;
  /** Call a tool */
  callTool(name: string, args: Record<string, unknown>): Promise<McpCallResult>;
  /** List available resources */
  listResources(): Promise<McpResource[]>;
  /** Read a resource */
  readResource(uri: string): Promise<McpCallResult>;
  /** List available prompts */
  listPrompts(): Promise<McpPrompt[]>;
  /** Get a prompt */
  getPrompt(
    name: string,
    args?: Record<string, string>
  ): Promise<{ messages: Array<{ role: string; content: string }> }>;
}

/**
 * Mock MCP client for development/testing
 */
export class MockMcpClient implements McpClient {
  private state: McpConnectionState = 'disconnected';
  private tools: McpTool[] = [];
  private resources: McpResource[] = [];
  private prompts: McpPrompt[] = [];
  private toolHandlers = new Map<
    string,
    (args: Record<string, unknown>) => Promise<McpCallResult>
  >();

  constructor(config?: McpServerConfig) {
    // Config used for identification
  }

  /**
   * Register a mock tool
   */
  registerTool(
    tool: McpTool,
    handler: (args: Record<string, unknown>) => Promise<McpCallResult>
  ): void {
    this.tools.push(tool);
    this.toolHandlers.set(tool.name, handler);
  }

  /**
   * Register a mock resource
   */
  registerResource(resource: McpResource): void {
    this.resources.push(resource);
  }

  /**
   * Register a mock prompt
   */
  registerPrompt(prompt: McpPrompt): void {
    this.prompts.push(prompt);
  }

  getState(): McpConnectionState {
    return this.state;
  }

  async connect(): Promise<void> {
    this.state = 'connecting';
    // Simulate connection delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    this.state = 'connected';
  }

  async disconnect(): Promise<void> {
    this.state = 'disconnected';
  }

  async listTools(): Promise<McpTool[]> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }
    return [...this.tools];
  }

  async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<McpCallResult> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }

    const handler = this.toolHandlers.get(name);
    if (!handler) {
      return {
        content: [{ type: 'text', text: `Unknown tool: ${name}` }],
        isError: true,
      };
    }

    return handler(args);
  }

  async listResources(): Promise<McpResource[]> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }
    return [...this.resources];
  }

  async readResource(uri: string): Promise<McpCallResult> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }
    return {
      content: [{ type: 'resource', uri, text: `Content of ${uri}` }],
    };
  }

  async listPrompts(): Promise<McpPrompt[]> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }
    return [...this.prompts];
  }

  async getPrompt(
    name: string,
    args?: Record<string, string>
  ): Promise<{ messages: Array<{ role: string; content: string }> }> {
    if (this.state !== 'connected') {
      throw new Error('Not connected to MCP server');
    }
    return {
      messages: [
        {
          role: 'user',
          content: `Prompt: ${name}, Args: ${JSON.stringify(args)}`,
        },
      ],
    };
  }
}

/**
 * MCP Tool adapter - converts MCP tools to standard ToolDefinition
 */
export class McpToolAdapter {
  private client: McpClient;
  private prefix: string;

  constructor(client: McpClient, prefix: string = '') {
    this.client = client;
    this.prefix = prefix;
  }

  /**
   * Convert MCP tool to ToolDefinition
   */
  private convertTool(mcpTool: McpTool): ToolDefinition {
    const toolName = this.prefix
      ? `${this.prefix}_${mcpTool.name}`
      : mcpTool.name;

    // Convert JSON Schema to Zod schema (basic conversion)
    const zodSchema = this.jsonSchemaToZod(mcpTool.inputSchema);

    return {
      name: toolName,
      description: mcpTool.description || `MCP tool: ${mcpTool.name}`,
      parameters: zodSchema,
      execute: async (params: unknown) => {
        const result = await this.client.callTool(
          mcpTool.name,
          params as Record<string, unknown>
        );

        if (result.isError) {
          throw new Error(
            result.content.find((c) => c.type === 'text')?.text || 'MCP tool error'
          );
        }

        // Extract text content
        const textContent = result.content
          .filter((c) => c.type === 'text')
          .map((c) => c.text)
          .join('\n');

        return textContent || result.content;
      },
    };
  }

  /**
   * Basic JSON Schema to Zod conversion
   */
  private jsonSchemaToZod(schema: JsonSchema): z.ZodSchema {
    if (!schema || schema.type === 'object') {
      const shape: Record<string, z.ZodSchema> = {};

      if (schema?.properties) {
        for (const [key, propSchema] of Object.entries(schema.properties)) {
          let zodProp = this.jsonSchemaToZod(propSchema);

          // Check if required
          if (!schema.required?.includes(key)) {
            zodProp = zodProp.optional();
          }

          shape[key] = zodProp;
        }
      }

      return z.object(shape);
    }

    switch (schema.type) {
      case 'string':
        if (schema.enum) {
          return z.enum(schema.enum as [string, ...string[]]);
        }
        return z.string();
      case 'number':
        return z.number();
      case 'boolean':
        return z.boolean();
      case 'array':
        return z.array(
          schema.items ? this.jsonSchemaToZod(schema.items) : z.unknown()
        );
      default:
        return z.unknown();
    }
  }

  /**
   * Get all tools as ToolDefinitions
   */
  async getTools(): Promise<ToolDefinition[]> {
    const mcpTools = await this.client.listTools();
    return mcpTools.map((t) => this.convertTool(t));
  }

  /**
   * Get a specific tool by name
   */
  async getTool(name: string): Promise<ToolDefinition | undefined> {
    const tools = await this.getTools();
    return tools.find((t) => t.name === name || t.name === `${this.prefix}_${name}`);
  }
}

/**
 * MCP Server manager for multiple servers
 */
export class McpServerManager {
  private clients = new Map<string, McpClient>();
  private adapters = new Map<string, McpToolAdapter>();

  /**
   * Add an MCP server
   */
  addServer(name: string, client: McpClient): void {
    this.clients.set(name, client);
    this.adapters.set(name, new McpToolAdapter(client, name));
  }

  /**
   * Get a client by name
   */
  getClient(name: string): McpClient | undefined {
    return this.clients.get(name);
  }

  /**
   * Connect to all servers
   */
  async connectAll(): Promise<void> {
    const promises = Array.from(this.clients.values()).map((c) => c.connect());
    await Promise.all(promises);
  }

  /**
   * Disconnect from all servers
   */
  async disconnectAll(): Promise<void> {
    const promises = Array.from(this.clients.values()).map((c) =>
      c.disconnect()
    );
    await Promise.all(promises);
  }

  /**
   * Get all tools from all servers
   */
  async getAllTools(): Promise<ToolDefinition[]> {
    const toolArrays = await Promise.all(
      Array.from(this.adapters.values()).map((a) => a.getTools())
    );
    return toolArrays.flat();
  }

  /**
   * Get tools from a specific server
   */
  async getToolsFromServer(name: string): Promise<ToolDefinition[]> {
    const adapter = this.adapters.get(name);
    if (!adapter) {
      throw new Error(`Unknown MCP server: ${name}`);
    }
    return adapter.getTools();
  }

  /**
   * List all connected servers
   */
  listServers(): { name: string; state: McpConnectionState }[] {
    return Array.from(this.clients.entries()).map(([name, client]) => ({
      name,
      state: client.getState(),
    }));
  }
}

/**
 * Create an MCP server manager
 */
export function createMcpManager(): McpServerManager {
  return new McpServerManager();
}

/**
 * Create a mock MCP client for testing
 */
export function createMockMcpClient(config?: McpServerConfig): MockMcpClient {
  return new MockMcpClient(config);
}

/**
 * Create an MCP tool adapter
 */
export function createMcpToolAdapter(
  client: McpClient,
  prefix?: string
): McpToolAdapter {
  return new McpToolAdapter(client, prefix);
}
