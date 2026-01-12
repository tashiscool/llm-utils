/**
 * Provider Registry
 * Central registry for managing LLM providers and their configurations
 */

import type {
  ProviderId,
  ProviderConfig,
  ProviderCredentials,
  ProviderInstance,
  ModelMetadata,
  ModelCapabilities,
} from './types.js';
import {
  openaiModels,
  anthropicModels,
  googleModels,
  mistralModels,
  groqModels,
  deepseekModels,
  xaiModels,
} from './models.js';

/**
 * Provider configurations
 */
const providerConfigs: Record<ProviderId, Omit<ProviderConfig, 'id'>> = {
  openai: {
    name: 'OpenAI',
    description: 'OpenAI GPT models including GPT-4o and o1 series',
    baseUrl: 'https://api.openai.com/v1',
    requiredEnvVars: ['OPENAI_API_KEY'],
    optionalEnvVars: ['OPENAI_ORG_ID', 'OPENAI_PROJECT_ID'],
    supportsStreaming: true,
    docsUrl: 'https://platform.openai.com/docs',
    models: openaiModels,
  },
  anthropic: {
    name: 'Anthropic',
    description: 'Claude models including Claude 3.5 Sonnet and Opus',
    baseUrl: 'https://api.anthropic.com',
    requiredEnvVars: ['ANTHROPIC_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://docs.anthropic.com',
    models: anthropicModels,
  },
  'azure-openai': {
    name: 'Azure OpenAI',
    description: 'OpenAI models hosted on Microsoft Azure',
    baseUrl: 'https://{resource}.openai.azure.com',
    requiredEnvVars: ['AZURE_OPENAI_API_KEY', 'AZURE_OPENAI_ENDPOINT'],
    optionalEnvVars: ['AZURE_OPENAI_API_VERSION'],
    supportsStreaming: true,
    docsUrl: 'https://learn.microsoft.com/azure/ai-services/openai/',
    models: openaiModels.map((m) => ({ ...m, provider: 'azure-openai' as const })),
  },
  google: {
    name: 'Google AI',
    description: 'Gemini models from Google',
    baseUrl: 'https://generativelanguage.googleapis.com/v1',
    requiredEnvVars: ['GOOGLE_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://ai.google.dev/docs',
    models: googleModels,
  },
  'aws-bedrock': {
    name: 'AWS Bedrock',
    description: 'Foundation models on AWS Bedrock',
    baseUrl: 'https://bedrock-runtime.{region}.amazonaws.com',
    requiredEnvVars: ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'],
    optionalEnvVars: ['AWS_REGION', 'AWS_SESSION_TOKEN'],
    supportsStreaming: true,
    docsUrl: 'https://docs.aws.amazon.com/bedrock/',
    models: [...anthropicModels, ...mistralModels].map((m) => ({
      ...m,
      provider: 'aws-bedrock' as const,
    })),
  },
  mistral: {
    name: 'Mistral AI',
    description: 'Mistral models including Mistral Large and Codestral',
    baseUrl: 'https://api.mistral.ai/v1',
    requiredEnvVars: ['MISTRAL_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://docs.mistral.ai/',
    models: mistralModels,
  },
  cohere: {
    name: 'Cohere',
    description: 'Cohere Command and Embed models',
    baseUrl: 'https://api.cohere.ai/v1',
    requiredEnvVars: ['COHERE_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://docs.cohere.com/',
    models: [],
  },
  groq: {
    name: 'Groq',
    description: 'Ultra-fast inference for open models',
    baseUrl: 'https://api.groq.com/openai/v1',
    requiredEnvVars: ['GROQ_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://console.groq.com/docs',
    models: groqModels,
  },
  ollama: {
    name: 'Ollama',
    description: 'Local LLM inference with Ollama',
    baseUrl: 'http://localhost:11434/api',
    requiredEnvVars: [],
    optionalEnvVars: ['OLLAMA_HOST'],
    supportsStreaming: true,
    docsUrl: 'https://ollama.com/',
    models: [],
  },
  huggingface: {
    name: 'Hugging Face',
    description: 'Hugging Face Inference API',
    baseUrl: 'https://api-inference.huggingface.co',
    requiredEnvVars: ['HUGGINGFACE_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://huggingface.co/docs/api-inference',
    models: [],
  },
  'together-ai': {
    name: 'Together AI',
    description: 'Together AI inference platform',
    baseUrl: 'https://api.together.xyz/v1',
    requiredEnvVars: ['TOGETHER_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://docs.together.ai/',
    models: [],
  },
  replicate: {
    name: 'Replicate',
    description: 'Replicate model hosting platform',
    baseUrl: 'https://api.replicate.com/v1',
    requiredEnvVars: ['REPLICATE_API_TOKEN'],
    supportsStreaming: true,
    docsUrl: 'https://replicate.com/docs',
    models: [],
  },
  deepseek: {
    name: 'DeepSeek',
    description: 'DeepSeek AI models including V3 and R1',
    baseUrl: 'https://api.deepseek.com',
    requiredEnvVars: ['DEEPSEEK_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://platform.deepseek.com/docs',
    models: deepseekModels,
  },
  xai: {
    name: 'xAI',
    description: 'Grok models from xAI',
    baseUrl: 'https://api.x.ai/v1',
    requiredEnvVars: ['XAI_API_KEY'],
    supportsStreaming: true,
    docsUrl: 'https://docs.x.ai/',
    models: xaiModels,
  },
};

/**
 * Get provider configuration by ID
 */
export function getProvider(id: ProviderId): ProviderConfig {
  const config = providerConfigs[id];
  if (!config) {
    throw new Error(`Unknown provider: ${id}`);
  }
  return { id, ...config };
}

/**
 * Get all provider configurations
 */
export function getAllProviders(): ProviderConfig[] {
  return Object.entries(providerConfigs).map(([id, config]) => ({
    id: id as ProviderId,
    ...config,
  }));
}

/**
 * Check if provider credentials are configured from environment
 */
export function isProviderConfigured(id: ProviderId): boolean {
  const config = getProvider(id);
  return config.requiredEnvVars.every((envVar) => !!process.env[envVar]);
}

/**
 * Get credentials from environment for a provider
 */
export function getCredentialsFromEnv(id: ProviderId): ProviderCredentials {
  const config = getProvider(id);
  const credentials: ProviderCredentials = {};

  // Map common env var patterns to credentials
  for (const envVar of [
    ...config.requiredEnvVars,
    ...(config.optionalEnvVars || []),
  ]) {
    const value = process.env[envVar];
    if (!value) continue;

    if (envVar.includes('API_KEY') || envVar.includes('API_TOKEN')) {
      credentials.apiKey = value;
    } else if (envVar.includes('ENDPOINT') || envVar.includes('BASE_URL')) {
      credentials.baseUrl = value;
    } else if (envVar.includes('ORG')) {
      credentials.organizationId = value;
    } else if (envVar.includes('PROJECT')) {
      credentials.projectId = value;
    } else if (envVar.includes('REGION')) {
      credentials.region = value;
    }
  }

  return credentials;
}

/**
 * Create a provider instance with credentials
 */
export function createProviderInstance(
  id: ProviderId,
  credentials?: ProviderCredentials
): ProviderInstance {
  const config = getProvider(id);
  const creds = credentials || getCredentialsFromEnv(id);

  return {
    config,
    credentials: creds,

    isConfigured(): boolean {
      return config.requiredEnvVars.length === 0 || !!creds.apiKey;
    },

    getModel(modelId: string): ModelMetadata | undefined {
      return config.models.find((m) => m.id === modelId);
    },

    listModels(): ModelMetadata[] {
      return [...config.models];
    },

    listModelsWithCapability(
      capability: keyof ModelCapabilities
    ): ModelMetadata[] {
      return config.models.filter((m) => m.capabilities[capability]);
    },
  };
}

/**
 * Provider registry class for managing multiple providers
 */
export class ProviderRegistry {
  private instances = new Map<ProviderId, ProviderInstance>();

  /**
   * Register a provider with credentials
   */
  register(id: ProviderId, credentials?: ProviderCredentials): void {
    this.instances.set(id, createProviderInstance(id, credentials));
  }

  /**
   * Register all providers with credentials from environment
   */
  registerFromEnv(): void {
    for (const id of Object.keys(providerConfigs) as ProviderId[]) {
      if (isProviderConfigured(id)) {
        this.register(id);
      }
    }
  }

  /**
   * Get a provider instance
   */
  get(id: ProviderId): ProviderInstance | undefined {
    return this.instances.get(id);
  }

  /**
   * Get all registered providers
   */
  getAll(): ProviderInstance[] {
    return Array.from(this.instances.values());
  }

  /**
   * Check if a provider is registered
   */
  has(id: ProviderId): boolean {
    return this.instances.has(id);
  }

  /**
   * Find models across all providers with a capability
   */
  findModelsWithCapability(
    capability: keyof ModelCapabilities
  ): ModelMetadata[] {
    const models: ModelMetadata[] = [];
    for (const instance of this.instances.values()) {
      models.push(...instance.listModelsWithCapability(capability));
    }
    return models;
  }

  /**
   * Find a model by ID across all providers
   */
  findModel(modelId: string): ModelMetadata | undefined {
    for (const instance of this.instances.values()) {
      const model = instance.getModel(modelId);
      if (model) return model;
    }
    return undefined;
  }
}

/**
 * Default global registry instance
 */
export const defaultRegistry = new ProviderRegistry();
