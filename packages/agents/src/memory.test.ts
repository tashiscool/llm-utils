import { describe, it, expect } from 'vitest';
import {
  estimateTokens,
  createMemory,
  createSlidingWindowMemory,
} from './memory.js';

describe('memory', () => {
  describe('estimateTokens', () => {
    it('should estimate tokens as chars/4', () => {
      expect(estimateTokens('1234')).toBe(1);
      expect(estimateTokens('12345678')).toBe(2);
      expect(estimateTokens('hello world')).toBe(3); // 11 chars
    });
  });

  describe('createMemory', () => {
    it('should create empty memory', () => {
      const memory = createMemory({ maxTokens: 1000 });
      expect(memory.getMessages()).toEqual([]);
      expect(memory.getStats().messageCount).toBe(0);
    });

    it('should add messages', () => {
      const memory = createMemory({ maxTokens: 1000 });
      memory.add({ role: 'user', content: 'Hello' });
      memory.add({ role: 'assistant', content: 'Hi there!' });

      const messages = memory.getMessages();
      expect(messages.length).toBe(2);
      expect(messages[0].role).toBe('user');
      expect(messages[1].role).toBe('assistant');
    });

    it('should include system message', () => {
      const memory = createMemory({
        maxTokens: 1000,
        systemMessage: 'You are helpful.',
      });

      memory.add({ role: 'user', content: 'Hi' });

      const messages = memory.getMessages();
      expect(messages[0].role).toBe('system');
      expect(messages[0].content).toBe('You are helpful.');
    });

    it('should window messages when over token limit', () => {
      const memory = createMemory({
        maxTokens: 50, // Very small limit
        preserveRecent: 1,
      });

      // Add many messages
      for (let i = 0; i < 10; i++) {
        memory.add({ role: 'user', content: `Message ${i} with some content` });
      }

      const messages = memory.getMessages();
      // Should not include all 10 messages due to token limit
      expect(messages.length).toBeLessThan(10);
    });

    it('should preserve recent messages', () => {
      const memory = createMemory({
        maxTokens: 100,
        preserveRecent: 2,
      });

      memory.add({ role: 'user', content: 'First message' });
      memory.add({ role: 'user', content: 'Second message' });
      memory.add({ role: 'user', content: 'Third message' });

      const messages = memory.getMessages();
      // Last 2 should always be included
      expect(messages[messages.length - 1].content).toBe('Third message');
      expect(messages[messages.length - 2].content).toBe('Second message');
    });

    it('should clear messages', () => {
      const memory = createMemory({ maxTokens: 1000 });
      memory.add({ role: 'user', content: 'Test' });
      memory.clear();

      expect(memory.getMessages()).toEqual([]);
    });

    it('should track stats', () => {
      const memory = createMemory({
        maxTokens: 1000,
        systemMessage: 'System',
      });

      memory.add({ role: 'user', content: 'Hello' });

      const stats = memory.getStats();
      expect(stats.messageCount).toBe(2); // system + user
      expect(stats.maxTokens).toBe(1000);
      expect(stats.totalTokens).toBeGreaterThan(0);
    });

    it('should update system message', () => {
      const memory = createMemory({ maxTokens: 1000 });
      memory.setSystemMessage('New system prompt');
      memory.add({ role: 'user', content: 'Hi' });

      const messages = memory.getMessages();
      expect(messages[0].content).toBe('New system prompt');
    });
  });

  describe('createSlidingWindowMemory', () => {
    it('should keep only last N messages', () => {
      const memory = createSlidingWindowMemory(3);

      memory.add({ role: 'user', content: 'One' });
      memory.add({ role: 'user', content: 'Two' });
      memory.add({ role: 'user', content: 'Three' });
      memory.add({ role: 'user', content: 'Four' });

      const messages = memory.getMessages();
      expect(messages.length).toBe(3);
      expect(messages[0].content).toBe('Two');
      expect(messages[2].content).toBe('Four');
    });

    it('should include system message', () => {
      const memory = createSlidingWindowMemory(3, 'System prompt');

      memory.add({ role: 'user', content: 'Hi' });

      const messages = memory.getMessages();
      expect(messages[0].role).toBe('system');
      expect(messages[0].content).toBe('System prompt');
    });

    it('should clear all messages', () => {
      const memory = createSlidingWindowMemory(5);
      memory.add({ role: 'user', content: 'Test' });
      memory.clear();

      expect(memory.getMessages()).toEqual([]);
    });
  });
});
