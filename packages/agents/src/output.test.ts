import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  extractJson,
  parseJson,
  parseWithSchema,
  createSchemaParser,
  Parsers,
} from './output.js';

describe('output', () => {
  describe('extractJson', () => {
    it('should extract JSON from plain text', () => {
      const text = '{"name": "test"}';
      expect(extractJson(text)).toBe('{"name": "test"}');
    });

    it('should extract from markdown code block', () => {
      const text = '```json\n{"name": "test"}\n```';
      expect(extractJson(text)).toBe('{"name": "test"}');
    });

    it('should extract from code block without json tag', () => {
      const text = '```\n{"value": 123}\n```';
      expect(extractJson(text)).toBe('{"value": 123}');
    });

    it('should find JSON in mixed content', () => {
      const text = 'Here is the result: {"data": true} and more text';
      expect(extractJson(text)).toBe('{"data": true}');
    });

    it('should fix trailing commas', () => {
      const text = '{"a": 1,}';
      expect(extractJson(text)).toBe('{"a": 1}');
    });

    it('should extract arrays', () => {
      const text = '[1, 2, 3]';
      expect(extractJson(text)).toBe('[1, 2, 3]');
    });
  });

  describe('parseJson', () => {
    it('should parse valid JSON', () => {
      const result = parseJson<{ name: string }>('{"name": "test"}');
      expect(result.success).toBe(true);
      expect(result.data?.name).toBe('test');
    });

    it('should fail on invalid JSON', () => {
      const result = parseJson('not json at all');
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should extract JSON from markdown', () => {
      const result = parseJson<{ value: number }>('```json\n{"value": 42}\n```');
      expect(result.success).toBe(true);
      expect(result.data?.value).toBe(42);
    });
  });

  describe('parseWithSchema', () => {
    it('should parse and validate with schema', () => {
      const schema = z.object({
        name: z.string(),
        age: z.number(),
      });

      const result = parseWithSchema('{"name": "John", "age": 30}', schema);
      expect(result.success).toBe(true);
      expect(result.data?.name).toBe('John');
      expect(result.data?.age).toBe(30);
    });

    it('should fail on schema mismatch', () => {
      const schema = z.object({
        name: z.string(),
        age: z.number(),
      });

      const result = parseWithSchema('{"name": "John"}', schema);
      expect(result.success).toBe(false);
      expect(result.error).toContain('age');
    });

    it('should coerce types when possible', () => {
      const schema = z.object({
        value: z.number(),
      });

      // JSON numbers should work
      const result = parseWithSchema('{"value": 42}', schema);
      expect(result.success).toBe(true);
    });
  });

  describe('createSchemaParser', () => {
    it('should create reusable parser', () => {
      const parser = createSchemaParser(
        'TestOutput',
        z.object({
          result: z.string(),
        })
      );

      const result = parser.parse('{"result": "success"}');
      expect(result.success).toBe(true);
      expect(result.data?.result).toBe('success');
    });

    it('should provide parseOrThrow', () => {
      const parser = createSchemaParser(
        'Test',
        z.object({
          value: z.number(),
        })
      );

      const data = parser.parseOrThrow('{"value": 123}');
      expect(data.value).toBe(123);

      expect(() => parser.parseOrThrow('invalid')).toThrow();
    });

    it('should generate prompt instructions', () => {
      const parser = createSchemaParser(
        'Analysis',
        z.object({
          sentiment: z.enum(['positive', 'negative']),
          score: z.number(),
        }),
        'Analyze the text'
      );

      const instructions = parser.getPromptInstructions();
      expect(instructions).toContain('Analysis');
      expect(instructions).toContain('sentiment');
      expect(instructions).toContain('score');
      expect(instructions).toContain('enum');
    });
  });

  describe('Parsers', () => {
    it('should parse Decision', () => {
      const result = Parsers.Decision.parse(`{
        "decision": "yes",
        "confidence": 0.9,
        "reasoning": "The evidence supports this."
      }`);

      expect(result.success).toBe(true);
      expect(result.data?.decision).toBe('yes');
      expect(result.data?.confidence).toBe(0.9);
    });

    it('should parse Sentiment', () => {
      const result = Parsers.Sentiment.parse(`{
        "sentiment": "positive",
        "score": 0.8
      }`);

      expect(result.success).toBe(true);
      expect(result.data?.sentiment).toBe('positive');
    });

    it('should parse Entities', () => {
      const result = Parsers.Entities.parse(`{
        "entities": [
          {"text": "John", "type": "person"},
          {"text": "NYC", "type": "location"}
        ]
      }`);

      expect(result.success).toBe(true);
      expect(result.data?.entities.length).toBe(2);
    });

    it('should parse Summary', () => {
      const result = Parsers.Summary.parse(`{
        "summary": "A brief overview",
        "keyPoints": ["Point 1", "Point 2"]
      }`);

      expect(result.success).toBe(true);
      expect(result.data?.keyPoints.length).toBe(2);
    });
  });
});
