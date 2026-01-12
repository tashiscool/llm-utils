import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getProvider,
  getAllProviders,
  createProviderInstance,
  ProviderRegistry,
} from './registry.js';

describe('registry', () => {
  describe('getProvider', () => {
    it('should return OpenAI config', () => {
      const provider = getProvider('openai');
      expect(provider.id).toBe('openai');
      expect(provider.name).toBe('OpenAI');
      expect(provider.baseUrl).toBe('https://api.openai.com/v1');
      expect(provider.requiredEnvVars).toContain('OPENAI_API_KEY');
    });

    it('should return Anthropic config', () => {
      const provider = getProvider('anthropic');
      expect(provider.id).toBe('anthropic');
      expect(provider.name).toBe('Anthropic');
      expect(provider.requiredEnvVars).toContain('ANTHROPIC_API_KEY');
    });

    it('should throw for unknown provider', () => {
      expect(() => getProvider('unknown' as any)).toThrow('Unknown provider');
    });
  });

  describe('getAllProviders', () => {
    it('should return all providers', () => {
      const providers = getAllProviders();
      expect(providers.length).toBeGreaterThan(10);
      expect(providers.some((p) => p.id === 'openai')).toBe(true);
      expect(providers.some((p) => p.id === 'anthropic')).toBe(true);
      expect(providers.some((p) => p.id === 'google')).toBe(true);
    });
  });

  describe('createProviderInstance', () => {
    it('should create instance with credentials', () => {
      const instance = createProviderInstance('openai', {
        apiKey: 'test-key',
      });

      expect(instance.config.id).toBe('openai');
      expect(instance.credentials.apiKey).toBe('test-key');
      expect(instance.isConfigured()).toBe(true);
    });

    it('should list models', () => {
      const instance = createProviderInstance('openai', { apiKey: 'test' });
      const models = instance.listModels();
      expect(models.length).toBeGreaterThan(0);
      expect(models.some((m) => m.id === 'gpt-4o')).toBe(true);
    });

    it('should get model by ID', () => {
      const instance = createProviderInstance('openai', { apiKey: 'test' });
      const model = instance.getModel('gpt-4o');
      expect(model?.name).toBe('GPT-4o');
    });

    it('should filter models by capability', () => {
      const instance = createProviderInstance('openai', { apiKey: 'test' });
      const visionModels = instance.listModelsWithCapability('vision');
      expect(visionModels.length).toBeGreaterThan(0);
      expect(visionModels.every((m) => m.capabilities.vision)).toBe(true);
    });
  });

  describe('ProviderRegistry', () => {
    let registry: ProviderRegistry;

    beforeEach(() => {
      registry = new ProviderRegistry();
    });

    it('should register providers', () => {
      registry.register('openai', { apiKey: 'test' });
      expect(registry.has('openai')).toBe(true);
      expect(registry.has('anthropic')).toBe(false);
    });

    it('should get registered provider', () => {
      registry.register('anthropic', { apiKey: 'test' });
      const instance = registry.get('anthropic');
      expect(instance?.config.id).toBe('anthropic');
    });

    it('should list all registered providers', () => {
      registry.register('openai', { apiKey: 'test1' });
      registry.register('anthropic', { apiKey: 'test2' });
      const all = registry.getAll();
      expect(all.length).toBe(2);
    });

    it('should find models with capability across providers', () => {
      registry.register('openai', { apiKey: 'test1' });
      registry.register('anthropic', { apiKey: 'test2' });

      const visionModels = registry.findModelsWithCapability('vision');
      expect(visionModels.length).toBeGreaterThan(0);
      expect(visionModels.some((m) => m.provider === 'openai')).toBe(true);
      expect(visionModels.some((m) => m.provider === 'anthropic')).toBe(true);
    });

    it('should find model by ID across providers', () => {
      registry.register('openai', { apiKey: 'test1' });
      registry.register('anthropic', { apiKey: 'test2' });

      const gpt4o = registry.findModel('gpt-4o');
      expect(gpt4o?.provider).toBe('openai');

      const claude = registry.findModel('claude-3-5-sonnet-20241022');
      expect(claude?.provider).toBe('anthropic');
    });
  });
});
