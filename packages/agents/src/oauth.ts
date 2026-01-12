/**
 * OAuth Token Manager
 * Manage OAuth tokens with automatic refresh
 */

/**
 * OAuth token data
 */
export interface OAuthToken {
  /** Access token */
  accessToken: string;
  /** Token type (usually 'Bearer') */
  tokenType: string;
  /** Expiration timestamp */
  expiresAt: Date;
  /** Refresh token (if available) */
  refreshToken?: string;
  /** Token scope */
  scope?: string;
  /** Additional token data */
  metadata?: Record<string, unknown>;
}

/**
 * OAuth provider configuration
 */
export interface OAuthProviderConfig {
  /** Provider name */
  name: string;
  /** Authorization URL */
  authorizationUrl: string;
  /** Token URL */
  tokenUrl: string;
  /** Revocation URL */
  revocationUrl?: string;
  /** Client ID */
  clientId: string;
  /** Client secret */
  clientSecret?: string;
  /** Default scopes */
  defaultScopes?: string[];
  /** Token refresh buffer in ms (refresh before expiry) */
  refreshBufferMs?: number;
}

/**
 * Token storage interface
 */
export interface TokenStorage {
  save(key: string, token: OAuthToken): Promise<void>;
  load(key: string): Promise<OAuthToken | null>;
  delete(key: string): Promise<void>;
}

/**
 * In-memory token storage
 */
export class InMemoryTokenStorage implements TokenStorage {
  private tokens = new Map<string, OAuthToken>();

  async save(key: string, token: OAuthToken): Promise<void> {
    this.tokens.set(key, token);
  }

  async load(key: string): Promise<OAuthToken | null> {
    return this.tokens.get(key) || null;
  }

  async delete(key: string): Promise<void> {
    this.tokens.delete(key);
  }
}

/**
 * Token refresh function type
 */
export type TokenRefreshFn = (
  refreshToken: string,
  config: OAuthProviderConfig
) => Promise<OAuthToken>;

/**
 * Default token refresh implementation
 */
async function defaultRefreshToken(
  refreshToken: string,
  config: OAuthProviderConfig
): Promise<OAuthToken> {
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: config.clientId,
  });

  if (config.clientSecret) {
    params.set('client_secret', config.clientSecret);
  }

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token refresh failed: ${error}`);
  }

  const data = await response.json();

  return {
    accessToken: data.access_token,
    tokenType: data.token_type || 'Bearer',
    expiresAt: new Date(Date.now() + data.expires_in * 1000),
    refreshToken: data.refresh_token || refreshToken,
    scope: data.scope,
  };
}

/**
 * OAuth token manager options
 */
export interface TokenManagerOptions {
  /** Token storage */
  storage?: TokenStorage;
  /** Custom refresh function */
  refreshFn?: TokenRefreshFn;
  /** Auto-refresh enabled */
  autoRefresh?: boolean;
  /** Refresh buffer in ms (refresh before expiry) */
  refreshBufferMs?: number;
}

/**
 * OAuth token manager
 */
export class OAuthTokenManager {
  private providers = new Map<string, OAuthProviderConfig>();
  private storage: TokenStorage;
  private refreshFn: TokenRefreshFn;
  private autoRefresh: boolean;
  private refreshBufferMs: number;
  private refreshTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private refreshPromises = new Map<string, Promise<OAuthToken>>();

  constructor(options: TokenManagerOptions = {}) {
    this.storage = options.storage || new InMemoryTokenStorage();
    this.refreshFn = options.refreshFn || defaultRefreshToken;
    this.autoRefresh = options.autoRefresh ?? true;
    this.refreshBufferMs = options.refreshBufferMs ?? 60000; // 1 minute default
  }

  /**
   * Register an OAuth provider
   */
  registerProvider(config: OAuthProviderConfig): void {
    this.providers.set(config.name, config);
  }

  /**
   * Get provider config
   */
  getProvider(name: string): OAuthProviderConfig | undefined {
    return this.providers.get(name);
  }

  /**
   * Generate storage key
   */
  private getStorageKey(provider: string, userId?: string): string {
    return userId ? `${provider}:${userId}` : provider;
  }

  /**
   * Store a token
   */
  async storeToken(
    provider: string,
    token: OAuthToken,
    userId?: string
  ): Promise<void> {
    const key = this.getStorageKey(provider, userId);
    await this.storage.save(key, token);

    // Setup auto-refresh if enabled
    if (this.autoRefresh && token.refreshToken) {
      this.scheduleRefresh(provider, key, token);
    }
  }

  /**
   * Schedule token refresh
   */
  private scheduleRefresh(
    provider: string,
    key: string,
    token: OAuthToken
  ): void {
    // Clear existing timer
    const existingTimer = this.refreshTimers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Calculate time until refresh
    const config = this.providers.get(provider);
    const bufferMs = config?.refreshBufferMs ?? this.refreshBufferMs;
    const refreshAt = token.expiresAt.getTime() - bufferMs;
    const delay = Math.max(0, refreshAt - Date.now());

    // Schedule refresh
    const timer = setTimeout(async () => {
      try {
        await this.refreshToken(provider, key.split(':')[1]);
      } catch (error) {
        console.error(`Auto-refresh failed for ${key}:`, error);
      }
    }, delay);

    this.refreshTimers.set(key, timer);
  }

  /**
   * Get a valid token, refreshing if necessary
   */
  async getToken(provider: string, userId?: string): Promise<OAuthToken | null> {
    const key = this.getStorageKey(provider, userId);
    const token = await this.storage.load(key);

    if (!token) {
      return null;
    }

    // Check if token is expired or about to expire
    const config = this.providers.get(provider);
    const bufferMs = config?.refreshBufferMs ?? this.refreshBufferMs;
    const isExpired = token.expiresAt.getTime() - bufferMs < Date.now();

    if (isExpired && token.refreshToken) {
      return this.refreshToken(provider, userId);
    }

    return token;
  }

  /**
   * Refresh a token
   */
  async refreshToken(
    provider: string,
    userId?: string
  ): Promise<OAuthToken> {
    const key = this.getStorageKey(provider, userId);

    // Check for in-flight refresh
    const existingPromise = this.refreshPromises.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const config = this.providers.get(provider);
    if (!config) {
      throw new Error(`Unknown OAuth provider: ${provider}`);
    }

    const currentToken = await this.storage.load(key);
    if (!currentToken?.refreshToken) {
      throw new Error('No refresh token available');
    }

    // Create refresh promise
    const refreshPromise = (async () => {
      try {
        const newToken = await this.refreshFn(
          currentToken.refreshToken!,
          config
        );
        await this.storeToken(provider, newToken, userId);
        return newToken;
      } finally {
        this.refreshPromises.delete(key);
      }
    })();

    this.refreshPromises.set(key, refreshPromise);
    return refreshPromise;
  }

  /**
   * Revoke a token
   */
  async revokeToken(provider: string, userId?: string): Promise<void> {
    const key = this.getStorageKey(provider, userId);
    const config = this.providers.get(provider);
    const token = await this.storage.load(key);

    if (config?.revocationUrl && token) {
      try {
        const params = new URLSearchParams({
          token: token.accessToken,
          client_id: config.clientId,
        });

        if (config.clientSecret) {
          params.set('client_secret', config.clientSecret);
        }

        await fetch(config.revocationUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
      } catch (error) {
        console.error('Token revocation failed:', error);
      }
    }

    // Clear timer and storage
    const timer = this.refreshTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.refreshTimers.delete(key);
    }

    await this.storage.delete(key);
  }

  /**
   * Check if a valid token exists
   */
  async hasValidToken(provider: string, userId?: string): Promise<boolean> {
    const token = await this.getToken(provider, userId);
    return token !== null;
  }

  /**
   * Get authorization URL for OAuth flow
   */
  getAuthorizationUrl(
    provider: string,
    options: {
      redirectUri: string;
      state?: string;
      scopes?: string[];
      codeChallenge?: string;
      codeChallengeMethod?: 'S256' | 'plain';
    }
  ): string {
    const config = this.providers.get(provider);
    if (!config) {
      throw new Error(`Unknown OAuth provider: ${provider}`);
    }

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: config.clientId,
      redirect_uri: options.redirectUri,
    });

    const scopes = options.scopes || config.defaultScopes;
    if (scopes?.length) {
      params.set('scope', scopes.join(' '));
    }

    if (options.state) {
      params.set('state', options.state);
    }

    if (options.codeChallenge) {
      params.set('code_challenge', options.codeChallenge);
      params.set('code_challenge_method', options.codeChallengeMethod || 'S256');
    }

    return `${config.authorizationUrl}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for tokens
   */
  async exchangeCode(
    provider: string,
    code: string,
    redirectUri: string,
    codeVerifier?: string
  ): Promise<OAuthToken> {
    const config = this.providers.get(provider);
    if (!config) {
      throw new Error(`Unknown OAuth provider: ${provider}`);
    }

    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: config.clientId,
    });

    if (config.clientSecret) {
      params.set('client_secret', config.clientSecret);
    }

    if (codeVerifier) {
      params.set('code_verifier', codeVerifier);
    }

    const response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      tokenType: data.token_type || 'Bearer',
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
      refreshToken: data.refresh_token,
      scope: data.scope,
    };
  }

  /**
   * Cleanup all refresh timers
   */
  cleanup(): void {
    for (const timer of this.refreshTimers.values()) {
      clearTimeout(timer);
    }
    this.refreshTimers.clear();
  }
}

/**
 * Create an OAuth token manager
 */
export function createOAuthManager(
  options?: TokenManagerOptions
): OAuthTokenManager {
  return new OAuthTokenManager(options);
}

/**
 * Common OAuth provider configurations
 */
export const OAuthProviders = {
  google: (clientId: string, clientSecret?: string): OAuthProviderConfig => ({
    name: 'google',
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    revocationUrl: 'https://oauth2.googleapis.com/revoke',
    clientId,
    clientSecret,
    defaultScopes: ['openid', 'email', 'profile'],
  }),

  github: (clientId: string, clientSecret?: string): OAuthProviderConfig => ({
    name: 'github',
    authorizationUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    clientId,
    clientSecret,
    defaultScopes: ['read:user', 'user:email'],
  }),

  microsoft: (clientId: string, clientSecret?: string): OAuthProviderConfig => ({
    name: 'microsoft',
    authorizationUrl:
      'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    clientId,
    clientSecret,
    defaultScopes: ['openid', 'email', 'profile', 'offline_access'],
  }),

  slack: (clientId: string, clientSecret?: string): OAuthProviderConfig => ({
    name: 'slack',
    authorizationUrl: 'https://slack.com/oauth/v2/authorize',
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    revocationUrl: 'https://slack.com/api/auth.revoke',
    clientId,
    clientSecret,
  }),

  notion: (clientId: string, clientSecret?: string): OAuthProviderConfig => ({
    name: 'notion',
    authorizationUrl: 'https://api.notion.com/v1/oauth/authorize',
    tokenUrl: 'https://api.notion.com/v1/oauth/token',
    clientId,
    clientSecret,
    defaultScopes: [],
  }),
};
