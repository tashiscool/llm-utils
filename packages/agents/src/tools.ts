/**
 * Tool Definition
 * Define and manage LLM tools/functions in a type-safe way
 */

import { z, type ZodSchema, type ZodObject, type ZodRawShape } from 'zod';

/**
 * JSON Schema representation for tool parameters
 */
export interface JsonSchema {
  type: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: string[];
  description?: string;
  default?: unknown;
}

/**
 * Tool definition
 */
export interface ToolDefinition<TParams = unknown, TResult = unknown> {
  /** Tool name */
  name: string;
  /** Tool description for the LLM */
  description: string;
  /** Zod schema for parameters */
  parameters: ZodSchema<TParams>;
  /** Tool execution function */
  execute: (params: TParams) => Promise<TResult>;
}

/**
 * Tool in OpenAI function calling format
 */
export interface OpenAITool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: JsonSchema;
  };
}

/**
 * Tool in Anthropic format
 */
export interface AnthropicTool {
  name: string;
  description: string;
  input_schema: JsonSchema;
}

/**
 * Tool call from LLM response
 */
export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

/**
 * Tool execution result
 */
export interface ToolResult {
  toolCallId: string;
  name: string;
  result: unknown;
  error?: string;
}

/**
 * Convert Zod schema to JSON Schema
 */
export function zodToJsonSchema(schema: ZodSchema): JsonSchema {
  // Handle ZodObject
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as ZodRawShape;
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      const zodValue = value as ZodSchema;
      properties[key] = zodToJsonSchema(zodValue);

      // Check if required (not optional)
      if (!(zodValue instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined,
    };
  }

  // Handle ZodString
  if (schema instanceof z.ZodString) {
    return { type: 'string', description: schema.description };
  }

  // Handle ZodNumber
  if (schema instanceof z.ZodNumber) {
    return { type: 'number', description: schema.description };
  }

  // Handle ZodBoolean
  if (schema instanceof z.ZodBoolean) {
    return { type: 'boolean', description: schema.description };
  }

  // Handle ZodArray
  if (schema instanceof z.ZodArray) {
    return {
      type: 'array',
      items: zodToJsonSchema(schema.element),
      description: schema.description,
    };
  }

  // Handle ZodEnum
  if (schema instanceof z.ZodEnum) {
    return {
      type: 'string',
      enum: schema.options as string[],
      description: schema.description,
    };
  }

  // Handle ZodOptional
  if (schema instanceof z.ZodOptional) {
    return zodToJsonSchema(schema.unwrap());
  }

  // Handle ZodDefault
  if (schema instanceof z.ZodDefault) {
    const inner = zodToJsonSchema(schema._def.innerType);
    return { ...inner, default: schema._def.defaultValue() };
  }

  // Handle ZodNullable
  if (schema instanceof z.ZodNullable) {
    return zodToJsonSchema(schema.unwrap());
  }

  // Fallback
  return { type: 'object' };
}

/**
 * Define a tool with type-safe parameters
 */
export function defineTool<TParams, TResult>(
  config: ToolDefinition<TParams, TResult>
): ToolDefinition<TParams, TResult> {
  return config;
}

/**
 * Convert tool definition to OpenAI format
 */
export function toOpenAITool(tool: ToolDefinition): OpenAITool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: zodToJsonSchema(tool.parameters),
    },
  };
}

/**
 * Convert tool definition to Anthropic format
 */
export function toAnthropicTool(tool: ToolDefinition): AnthropicTool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: zodToJsonSchema(tool.parameters),
  };
}

/**
 * Tool executor for handling tool calls
 */
export class ToolExecutor {
  private tools = new Map<string, ToolDefinition>();

  /**
   * Register a tool
   */
  register<TParams, TResult>(tool: ToolDefinition<TParams, TResult>): void {
    this.tools.set(tool.name, tool as ToolDefinition);
  }

  /**
   * Register multiple tools
   */
  registerAll(tools: ToolDefinition[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  /**
   * Get a tool by name
   */
  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  /**
   * List all registered tools
   */
  list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get tools in OpenAI format
   */
  toOpenAI(): OpenAITool[] {
    return this.list().map(toOpenAITool);
  }

  /**
   * Get tools in Anthropic format
   */
  toAnthropic(): AnthropicTool[] {
    return this.list().map(toAnthropicTool);
  }

  /**
   * Execute a tool call
   */
  async execute(call: ToolCall): Promise<ToolResult> {
    const tool = this.tools.get(call.name);

    if (!tool) {
      return {
        toolCallId: call.id,
        name: call.name,
        result: null,
        error: `Unknown tool: ${call.name}`,
      };
    }

    try {
      // Validate parameters
      const params = tool.parameters.parse(call.arguments);

      // Execute tool
      const result = await tool.execute(params);

      return {
        toolCallId: call.id,
        name: call.name,
        result,
      };
    } catch (error) {
      return {
        toolCallId: call.id,
        name: call.name,
        result: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Execute multiple tool calls
   */
  async executeAll(calls: ToolCall[]): Promise<ToolResult[]> {
    return Promise.all(calls.map((call) => this.execute(call)));
  }
}

/**
 * Create a new tool executor
 */
export function createToolExecutor(tools?: ToolDefinition[]): ToolExecutor {
  const executor = new ToolExecutor();
  if (tools) {
    executor.registerAll(tools);
  }
  return executor;
}
