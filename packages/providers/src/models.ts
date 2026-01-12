/**
 * Model Definitions
 * Comprehensive model metadata for major LLM providers
 */

import type { ModelMetadata, ModelCapabilities } from './types.js';

/**
 * Default capabilities (all false)
 */
const defaultCapabilities: ModelCapabilities = {
  chat: false,
  vision: false,
  toolCalling: false,
  jsonMode: false,
  structuredOutput: false,
  streaming: false,
  embeddings: false,
  imageGeneration: false,
  audio: false,
};

/**
 * Helper to create capabilities with overrides
 */
function capabilities(
  overrides: Partial<ModelCapabilities>
): ModelCapabilities {
  return { ...defaultCapabilities, ...overrides };
}

/**
 * OpenAI Models
 */
export const openaiModels: ModelMetadata[] = [
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 16384,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      structuredOutput: true,
      streaming: true,
      audio: true,
    }),
    pricing: {
      inputPerMillion: 2.5,
      outputPerMillion: 10,
      cachedInputPerMillion: 1.25,
    },
    releaseDate: '2024-05-13',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 16384,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      structuredOutput: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      cachedInputPerMillion: 0.075,
    },
    releaseDate: '2024-07-18',
  },
  {
    id: 'gpt-4-turbo',
    name: 'GPT-4 Turbo',
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 4096,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 10,
      outputPerMillion: 30,
    },
    releaseDate: '2024-04-09',
  },
  {
    id: 'gpt-4',
    name: 'GPT-4',
    provider: 'openai',
    contextWindow: 8192,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 30,
      outputPerMillion: 60,
    },
    releaseDate: '2023-03-14',
  },
  {
    id: 'gpt-3.5-turbo',
    name: 'GPT-3.5 Turbo',
    provider: 'openai',
    contextWindow: 16385,
    maxOutputTokens: 4096,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.5,
      outputPerMillion: 1.5,
    },
    releaseDate: '2023-11-06',
  },
  {
    id: 'o1',
    name: 'o1',
    provider: 'openai',
    contextWindow: 200000,
    maxOutputTokens: 100000,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      structuredOutput: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 15,
      outputPerMillion: 60,
      cachedInputPerMillion: 7.5,
    },
    releaseDate: '2024-12-17',
  },
  {
    id: 'o1-mini',
    name: 'o1 Mini',
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 65536,
    capabilities: capabilities({
      chat: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 3,
      outputPerMillion: 12,
      cachedInputPerMillion: 1.5,
    },
    releaseDate: '2024-09-12',
  },
  {
    id: 'text-embedding-3-large',
    name: 'Text Embedding 3 Large',
    provider: 'openai',
    contextWindow: 8191,
    capabilities: capabilities({
      embeddings: true,
    }),
    pricing: {
      inputPerMillion: 0.13,
      outputPerMillion: 0,
    },
  },
  {
    id: 'text-embedding-3-small',
    name: 'Text Embedding 3 Small',
    provider: 'openai',
    contextWindow: 8191,
    capabilities: capabilities({
      embeddings: true,
    }),
    pricing: {
      inputPerMillion: 0.02,
      outputPerMillion: 0,
    },
  },
  {
    id: 'dall-e-3',
    name: 'DALL-E 3',
    provider: 'openai',
    contextWindow: 4000,
    capabilities: capabilities({
      imageGeneration: true,
    }),
  },
];

/**
 * Anthropic Models
 */
export const anthropicModels: ModelMetadata[] = [
  {
    id: 'claude-3-5-sonnet-20241022',
    name: 'Claude 3.5 Sonnet',
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 3,
      outputPerMillion: 15,
      cachedInputPerMillion: 0.3,
    },
    releaseDate: '2024-10-22',
  },
  {
    id: 'claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.8,
      outputPerMillion: 4,
      cachedInputPerMillion: 0.08,
    },
    releaseDate: '2024-10-22',
  },
  {
    id: 'claude-3-opus-20240229',
    name: 'Claude 3 Opus',
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 15,
      outputPerMillion: 75,
      cachedInputPerMillion: 1.5,
    },
    releaseDate: '2024-02-29',
  },
  {
    id: 'claude-3-sonnet-20240229',
    name: 'Claude 3 Sonnet',
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 3,
      outputPerMillion: 15,
    },
    releaseDate: '2024-02-29',
  },
  {
    id: 'claude-3-haiku-20240307',
    name: 'Claude 3 Haiku',
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.25,
      outputPerMillion: 1.25,
      cachedInputPerMillion: 0.03,
    },
    releaseDate: '2024-03-07',
  },
];

/**
 * Google Models
 */
export const googleModels: ModelMetadata[] = [
  {
    id: 'gemini-2.0-flash-exp',
    name: 'Gemini 2.0 Flash',
    provider: 'google',
    contextWindow: 1048576,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      structuredOutput: true,
      streaming: true,
      audio: true,
    }),
    releaseDate: '2024-12-11',
  },
  {
    id: 'gemini-1.5-pro',
    name: 'Gemini 1.5 Pro',
    provider: 'google',
    contextWindow: 2097152,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      structuredOutput: true,
      streaming: true,
      audio: true,
    }),
    pricing: {
      inputPerMillion: 1.25,
      outputPerMillion: 5,
    },
    releaseDate: '2024-02-15',
  },
  {
    id: 'gemini-1.5-flash',
    name: 'Gemini 1.5 Flash',
    provider: 'google',
    contextWindow: 1048576,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      structuredOutput: true,
      streaming: true,
      audio: true,
    }),
    pricing: {
      inputPerMillion: 0.075,
      outputPerMillion: 0.3,
    },
    releaseDate: '2024-05-14',
  },
  {
    id: 'gemini-1.0-pro',
    name: 'Gemini 1.0 Pro',
    provider: 'google',
    contextWindow: 32760,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.5,
      outputPerMillion: 1.5,
    },
    releaseDate: '2023-12-06',
  },
];

/**
 * Mistral Models
 */
export const mistralModels: ModelMetadata[] = [
  {
    id: 'mistral-large-latest',
    name: 'Mistral Large',
    provider: 'mistral',
    contextWindow: 128000,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 2,
      outputPerMillion: 6,
    },
  },
  {
    id: 'mistral-small-latest',
    name: 'Mistral Small',
    provider: 'mistral',
    contextWindow: 32000,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.2,
      outputPerMillion: 0.6,
    },
  },
  {
    id: 'codestral-latest',
    name: 'Codestral',
    provider: 'mistral',
    contextWindow: 32000,
    capabilities: capabilities({
      chat: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.2,
      outputPerMillion: 0.6,
    },
  },
  {
    id: 'open-mistral-nemo',
    name: 'Mistral Nemo',
    provider: 'mistral',
    contextWindow: 128000,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.15,
    },
  },
];

/**
 * Groq Models
 */
export const groqModels: ModelMetadata[] = [
  {
    id: 'llama-3.3-70b-versatile',
    name: 'Llama 3.3 70B',
    provider: 'groq',
    contextWindow: 128000,
    maxOutputTokens: 32768,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.59,
      outputPerMillion: 0.79,
    },
  },
  {
    id: 'llama-3.1-8b-instant',
    name: 'Llama 3.1 8B',
    provider: 'groq',
    contextWindow: 128000,
    maxOutputTokens: 8000,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.08,
    },
  },
  {
    id: 'mixtral-8x7b-32768',
    name: 'Mixtral 8x7B',
    provider: 'groq',
    contextWindow: 32768,
    capabilities: capabilities({
      chat: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.24,
      outputPerMillion: 0.24,
    },
  },
  {
    id: 'gemma2-9b-it',
    name: 'Gemma 2 9B',
    provider: 'groq',
    contextWindow: 8192,
    capabilities: capabilities({
      chat: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.2,
      outputPerMillion: 0.2,
    },
  },
];

/**
 * DeepSeek Models
 */
export const deepseekModels: ModelMetadata[] = [
  {
    id: 'deepseek-chat',
    name: 'DeepSeek V3',
    provider: 'deepseek',
    contextWindow: 64000,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      toolCalling: true,
      jsonMode: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.27,
      outputPerMillion: 1.1,
      cachedInputPerMillion: 0.07,
    },
  },
  {
    id: 'deepseek-reasoner',
    name: 'DeepSeek R1',
    provider: 'deepseek',
    contextWindow: 64000,
    maxOutputTokens: 8192,
    capabilities: capabilities({
      chat: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 0.55,
      outputPerMillion: 2.19,
      cachedInputPerMillion: 0.14,
    },
  },
];

/**
 * xAI Models
 */
export const xaiModels: ModelMetadata[] = [
  {
    id: 'grok-2-latest',
    name: 'Grok 2',
    provider: 'xai',
    contextWindow: 131072,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 2,
      outputPerMillion: 10,
    },
  },
  {
    id: 'grok-2-vision-latest',
    name: 'Grok 2 Vision',
    provider: 'xai',
    contextWindow: 32768,
    capabilities: capabilities({
      chat: true,
      vision: true,
      toolCalling: true,
      streaming: true,
    }),
    pricing: {
      inputPerMillion: 2,
      outputPerMillion: 10,
    },
  },
];

/**
 * All models combined
 */
export const allModels: ModelMetadata[] = [
  ...openaiModels,
  ...anthropicModels,
  ...googleModels,
  ...mistralModels,
  ...groqModels,
  ...deepseekModels,
  ...xaiModels,
];

/**
 * Get models by provider
 */
export function getModelsByProvider(
  provider: ModelMetadata['provider']
): ModelMetadata[] {
  return allModels.filter((m) => m.provider === provider);
}

/**
 * Get model by ID
 */
export function getModelById(id: string): ModelMetadata | undefined {
  return allModels.find((m) => m.id === id);
}

/**
 * Get models with specific capability
 */
export function getModelsWithCapability(
  capability: keyof ModelCapabilities
): ModelMetadata[] {
  return allModels.filter((m) => m.capabilities[capability]);
}
