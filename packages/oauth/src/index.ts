/**
 * @tashiscool/oauth
 * OAuth token manager utilities for LLM agents
 */

export {
  InMemoryTokenStorage,
  OAuthTokenManager,
  createOAuthManager,
  OAuthProviders,
} from '@tashiscool/agents';

export type {
  OAuthToken,
  OAuthProviderConfig,
  TokenStorage,
  TokenRefreshFn,
  TokenManagerOptions,
} from '@tashiscool/agents';
