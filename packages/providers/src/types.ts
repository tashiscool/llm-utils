/**
 * LLM Provider Types
 * Core type definitions for providers, models, and capabilities
 */

/**
 * Supported LLM provider identifiers
 */
export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'azure-openai'
  | 'google'
  | 'aws-bedrock'
  | 'mistral'
  | 'cohere'
  | 'groq'
  | 'ollama'
  | 'huggingface'
  | 'together-ai'
  | 'replicate'
  | 'deepseek'
  | 'xai';

/**
 * Model capabilities
 */
export interface ModelCapabilities {
  /** Supports text generation */
  chat: boolean;
  /** Supports vision/image input */
  vision: boolean;
  /** Supports function/tool calling */
  toolCalling: boolean;
  /** Supports JSON mode output */
  jsonMode: boolean;
  /** Supports structured output with schemas */
  structuredOutput: boolean;
  /** Supports streaming responses */
  streaming: boolean;
  /** Supports embeddings generation */
  embeddings: boolean;
  /** Supports image generation */
  imageGeneration: boolean;
  /** Supports audio input/output */
  audio: boolean;
}

/**
 * Token pricing information
 */
export interface TokenPricing {
  /** Cost per 1M input tokens in USD */
  inputPerMillion: number;
  /** Cost per 1M output tokens in USD */
  outputPerMillion: number;
  /** Cost per 1M cached input tokens (if supported) */
  cachedInputPerMillion?: number;
}

/**
 * Model metadata
 */
export interface ModelMetadata {
  /** Unique model identifier */
  id: string;
  /** Display name */
  name: string;
  /** Provider this model belongs to */
  provider: ProviderId;
  /** Maximum context window in tokens */
  contextWindow: number;
  /** Maximum output tokens (if different from context) */
  maxOutputTokens?: number;
  /** Model capabilities */
  capabilities: ModelCapabilities;
  /** Token pricing (if available) */
  pricing?: TokenPricing;
  /** Whether this model is deprecated */
  deprecated?: boolean;
  /** Recommended replacement model if deprecated */
  replacement?: string;
  /** Release date */
  releaseDate?: string;
  /** Additional model-specific metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Provider configuration
 */
export interface ProviderConfig {
  /** Provider identifier */
  id: ProviderId;
  /** Display name */
  name: string;
  /** Provider description */
  description: string;
  /** Base API URL */
  baseUrl: string;
  /** Required environment variables */
  requiredEnvVars: string[];
  /** Optional environment variables */
  optionalEnvVars?: string[];
  /** Whether provider supports streaming */
  supportsStreaming: boolean;
  /** API documentation URL */
  docsUrl?: string;
  /** Available models for this provider */
  models: ModelMetadata[];
}

/**
 * Credential configuration for a provider
 */
export interface ProviderCredentials {
  /** API key or token */
  apiKey?: string;
  /** Base URL override */
  baseUrl?: string;
  /** Organization ID (for providers that support it) */
  organizationId?: string;
  /** Project ID (for providers that support it) */
  projectId?: string;
  /** Region (for cloud providers) */
  region?: string;
  /** Additional provider-specific options */
  options?: Record<string, unknown>;
}

/**
 * Provider instance with credentials
 */
export interface ProviderInstance {
  /** Provider configuration */
  config: ProviderConfig;
  /** Active credentials */
  credentials: ProviderCredentials;
  /** Check if provider is properly configured */
  isConfigured: () => boolean;
  /** Get a specific model by ID */
  getModel: (modelId: string) => ModelMetadata | undefined;
  /** List all available models */
  listModels: () => ModelMetadata[];
  /** List models with specific capability */
  listModelsWithCapability: (
    capability: keyof ModelCapabilities
  ) => ModelMetadata[];
}
