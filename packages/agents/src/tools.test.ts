import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import {
  defineTool,
  toOpenAITool,
  toAnthropicTool,
  zodToJsonSchema,
  createToolExecutor,
} from './tools.js';

describe('tools', () => {
  describe('zodToJsonSchema', () => {
    it('should convert string schema', () => {
      const schema = z.string();
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('string');
    });

    it('should convert number schema', () => {
      const schema = z.number();
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('number');
    });

    it('should convert boolean schema', () => {
      const schema = z.boolean();
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('boolean');
    });

    it('should convert object schema', () => {
      const schema = z.object({
        name: z.string(),
        age: z.number(),
      });
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('object');
      expect(jsonSchema.properties?.name.type).toBe('string');
      expect(jsonSchema.properties?.age.type).toBe('number');
      expect(jsonSchema.required).toContain('name');
      expect(jsonSchema.required).toContain('age');
    });

    it('should convert array schema', () => {
      const schema = z.array(z.string());
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('array');
      expect(jsonSchema.items?.type).toBe('string');
    });

    it('should convert enum schema', () => {
      const schema = z.enum(['a', 'b', 'c']);
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.type).toBe('string');
      expect(jsonSchema.enum).toEqual(['a', 'b', 'c']);
    });

    it('should handle optional fields', () => {
      const schema = z.object({
        required: z.string(),
        optional: z.string().optional(),
      });
      const jsonSchema = zodToJsonSchema(schema);
      expect(jsonSchema.required).toContain('required');
      expect(jsonSchema.required).not.toContain('optional');
    });
  });

  describe('defineTool', () => {
    it('should create a tool definition', () => {
      const tool = defineTool({
        name: 'test_tool',
        description: 'A test tool',
        parameters: z.object({ input: z.string() }),
        execute: async ({ input }) => `Result: ${input}`,
      });

      expect(tool.name).toBe('test_tool');
      expect(tool.description).toBe('A test tool');
    });
  });

  describe('toOpenAITool', () => {
    it('should convert to OpenAI format', () => {
      const tool = defineTool({
        name: 'weather',
        description: 'Get weather',
        parameters: z.object({ city: z.string() }),
        execute: async () => ({ temp: 20 }),
      });

      const openaiTool = toOpenAITool(tool);

      expect(openaiTool.type).toBe('function');
      expect(openaiTool.function.name).toBe('weather');
      expect(openaiTool.function.description).toBe('Get weather');
      expect(openaiTool.function.parameters.type).toBe('object');
    });
  });

  describe('toAnthropicTool', () => {
    it('should convert to Anthropic format', () => {
      const tool = defineTool({
        name: 'weather',
        description: 'Get weather',
        parameters: z.object({ city: z.string() }),
        execute: async () => ({ temp: 20 }),
      });

      const anthropicTool = toAnthropicTool(tool);

      expect(anthropicTool.name).toBe('weather');
      expect(anthropicTool.description).toBe('Get weather');
      expect(anthropicTool.input_schema.type).toBe('object');
    });
  });

  describe('ToolExecutor', () => {
    it('should register and list tools', () => {
      const tool = defineTool({
        name: 'test',
        description: 'Test',
        parameters: z.object({}),
        execute: async () => 'ok',
      });

      const executor = createToolExecutor([tool]);
      expect(executor.list().length).toBe(1);
      expect(executor.get('test')).toBeDefined();
    });

    it('should execute tool calls', async () => {
      const tool = defineTool({
        name: 'add',
        description: 'Add numbers',
        parameters: z.object({
          a: z.number(),
          b: z.number(),
        }),
        execute: async ({ a, b }) => a + b,
      });

      const executor = createToolExecutor([tool]);

      const result = await executor.execute({
        id: 'call_1',
        name: 'add',
        arguments: { a: 2, b: 3 },
      });

      expect(result.toolCallId).toBe('call_1');
      expect(result.result).toBe(5);
      expect(result.error).toBeUndefined();
    });

    it('should return error for unknown tool', async () => {
      const executor = createToolExecutor();

      const result = await executor.execute({
        id: 'call_1',
        name: 'unknown',
        arguments: {},
      });

      expect(result.error).toBe('Unknown tool: unknown');
    });

    it('should return error for invalid parameters', async () => {
      const tool = defineTool({
        name: 'test',
        description: 'Test',
        parameters: z.object({
          required: z.string(),
        }),
        execute: async () => 'ok',
      });

      const executor = createToolExecutor([tool]);

      const result = await executor.execute({
        id: 'call_1',
        name: 'test',
        arguments: {}, // Missing required field
      });

      expect(result.error).toBeDefined();
    });

    it('should execute multiple calls', async () => {
      const tool = defineTool({
        name: 'echo',
        description: 'Echo',
        parameters: z.object({ msg: z.string() }),
        execute: async ({ msg }) => msg,
      });

      const executor = createToolExecutor([tool]);

      const results = await executor.executeAll([
        { id: '1', name: 'echo', arguments: { msg: 'hello' } },
        { id: '2', name: 'echo', arguments: { msg: 'world' } },
      ]);

      expect(results.length).toBe(2);
      expect(results[0].result).toBe('hello');
      expect(results[1].result).toBe('world');
    });

    it('should convert to provider formats', () => {
      const tool = defineTool({
        name: 'test',
        description: 'Test',
        parameters: z.object({ x: z.string() }),
        execute: async () => null,
      });

      const executor = createToolExecutor([tool]);

      const openai = executor.toOpenAI();
      const anthropic = executor.toAnthropic();

      expect(openai.length).toBe(1);
      expect(openai[0].type).toBe('function');
      expect(anthropic.length).toBe(1);
      expect(anthropic[0].name).toBe('test');
    });
  });
});
