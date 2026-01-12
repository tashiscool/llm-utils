import { describe, it, expect } from 'vitest';
import {
  openaiModels,
  anthropicModels,
  googleModels,
  allModels,
  getModelById,
  getModelsByProvider,
  getModelsWithCapability,
} from './models.js';

describe('models', () => {
  describe('model collections', () => {
    it('should have OpenAI models', () => {
      expect(openaiModels.length).toBeGreaterThan(0);
      expect(openaiModels.every((m) => m.provider === 'openai')).toBe(true);
    });

    it('should have Anthropic models', () => {
      expect(anthropicModels.length).toBeGreaterThan(0);
      expect(anthropicModels.every((m) => m.provider === 'anthropic')).toBe(true);
    });

    it('should have Google models', () => {
      expect(googleModels.length).toBeGreaterThan(0);
      expect(googleModels.every((m) => m.provider === 'google')).toBe(true);
    });

    it('should combine all models', () => {
      expect(allModels.length).toBeGreaterThan(
        openaiModels.length + anthropicModels.length
      );
    });
  });

  describe('getModelById', () => {
    it('should find GPT-4o', () => {
      const model = getModelById('gpt-4o');
      expect(model).toBeDefined();
      expect(model?.name).toBe('GPT-4o');
      expect(model?.provider).toBe('openai');
    });

    it('should find Claude 3.5 Sonnet', () => {
      const model = getModelById('claude-3-5-sonnet-20241022');
      expect(model).toBeDefined();
      expect(model?.provider).toBe('anthropic');
    });

    it('should return undefined for unknown model', () => {
      const model = getModelById('unknown-model');
      expect(model).toBeUndefined();
    });
  });

  describe('getModelsByProvider', () => {
    it('should return only OpenAI models', () => {
      const models = getModelsByProvider('openai');
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.provider === 'openai')).toBe(true);
    });

    it('should return only Anthropic models', () => {
      const models = getModelsByProvider('anthropic');
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.provider === 'anthropic')).toBe(true);
    });
  });

  describe('getModelsWithCapability', () => {
    it('should find models with vision', () => {
      const models = getModelsWithCapability('vision');
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.capabilities.vision)).toBe(true);
    });

    it('should find models with tool calling', () => {
      const models = getModelsWithCapability('toolCalling');
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.capabilities.toolCalling)).toBe(true);
    });

    it('should find embedding models', () => {
      const models = getModelsWithCapability('embeddings');
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.capabilities.embeddings)).toBe(true);
    });
  });

  describe('model metadata', () => {
    it('should have context window for all models', () => {
      for (const model of allModels) {
        expect(model.contextWindow).toBeGreaterThan(0);
      }
    });

    it('should have capabilities object for all models', () => {
      for (const model of allModels) {
        expect(model.capabilities).toBeDefined();
        expect(typeof model.capabilities.chat).toBe('boolean');
        expect(typeof model.capabilities.streaming).toBe('boolean');
      }
    });

    it('GPT-4o should have expected capabilities', () => {
      const gpt4o = getModelById('gpt-4o');
      expect(gpt4o?.capabilities.chat).toBe(true);
      expect(gpt4o?.capabilities.vision).toBe(true);
      expect(gpt4o?.capabilities.toolCalling).toBe(true);
      expect(gpt4o?.capabilities.streaming).toBe(true);
      expect(gpt4o?.capabilities.jsonMode).toBe(true);
    });
  });
});
