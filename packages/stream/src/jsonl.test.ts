import { describe, it, expect } from 'vitest';
import { toJsonLine, fromJsonLine } from './jsonl.js';

describe('jsonl utilities', () => {
  describe('toJsonLine', () => {
    it('should serialize object to JSONL line', () => {
      const obj = { name: 'test', value: 123 };
      const line = toJsonLine(obj);
      expect(line).toBe('{"name":"test","value":123}\n');
    });

    it('should serialize arrays', () => {
      const arr = [1, 2, 3];
      const line = toJsonLine(arr);
      expect(line).toBe('[1,2,3]\n');
    });

    it('should serialize primitives', () => {
      expect(toJsonLine('hello')).toBe('"hello"\n');
      expect(toJsonLine(42)).toBe('42\n');
      expect(toJsonLine(true)).toBe('true\n');
      expect(toJsonLine(null)).toBe('null\n');
    });
  });

  describe('fromJsonLine', () => {
    it('should parse JSONL line to object', () => {
      const line = '{"name":"test","value":123}\n';
      const obj = fromJsonLine<{ name: string; value: number }>(line);
      expect(obj).toEqual({ name: 'test', value: 123 });
    });

    it('should handle whitespace', () => {
      const line = '  {"name":"test"}  \n';
      const obj = fromJsonLine<{ name: string }>(line);
      expect(obj).toEqual({ name: 'test' });
    });

    it('should parse arrays', () => {
      const line = '[1, 2, 3]\n';
      const arr = fromJsonLine<number[]>(line);
      expect(arr).toEqual([1, 2, 3]);
    });

    it('should throw on invalid JSON', () => {
      expect(() => fromJsonLine('not json')).toThrow();
    });
  });

  describe('roundtrip', () => {
    it('should maintain data integrity', () => {
      const original = {
        id: 'abc123',
        nested: { a: 1, b: [2, 3] },
        unicode: '日本語',
      };
      const line = toJsonLine(original);
      const parsed = fromJsonLine<typeof original>(line);
      expect(parsed).toEqual(original);
    });
  });
});
