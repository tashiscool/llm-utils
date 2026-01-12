/**
 * Chat Session Management
 * Manage chat session state, context, and lifecycle
 */

/**
 * Session status
 */
export type SessionStatus = 'active' | 'idle' | 'expired' | 'closed';

/**
 * Session configuration
 */
export interface SessionConfig {
  /** Session timeout in milliseconds */
  timeoutMs?: number;
  /** Maximum messages before auto-summarization */
  maxMessages?: number;
  /** Auto-save interval in milliseconds */
  autoSaveIntervalMs?: number;
  /** Session metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Session state
 */
export interface SessionState {
  /** Session ID */
  id: string;
  /** User ID */
  userId?: string;
  /** Session status */
  status: SessionStatus;
  /** Creation timestamp */
  createdAt: Date;
  /** Last activity timestamp */
  lastActivityAt: Date;
  /** Expiration timestamp */
  expiresAt?: Date;
  /** Session configuration */
  config: SessionConfig;
  /** Custom context data */
  context: Record<string, unknown>;
  /** Message count */
  messageCount: number;
  /** Token usage */
  tokenUsage: {
    input: number;
    output: number;
    total: number;
  };
}

/**
 * Session event types
 */
export type SessionEventType =
  | 'created'
  | 'updated'
  | 'expired'
  | 'closed'
  | 'message_added'
  | 'context_changed';

/**
 * Session event
 */
export interface SessionEvent {
  type: SessionEventType;
  sessionId: string;
  timestamp: Date;
  data?: unknown;
}

/**
 * Session event handler
 */
export type SessionEventHandler = (event: SessionEvent) => void | Promise<void>;

/**
 * Session storage interface
 */
export interface SessionStorage {
  save(session: SessionState): Promise<void>;
  load(sessionId: string): Promise<SessionState | null>;
  delete(sessionId: string): Promise<void>;
  listByUser(userId: string): Promise<SessionState[]>;
  listActive(): Promise<SessionState[]>;
}

/**
 * In-memory session storage
 */
export class InMemorySessionStorage implements SessionStorage {
  private sessions = new Map<string, SessionState>();

  async save(session: SessionState): Promise<void> {
    this.sessions.set(session.id, { ...session });
  }

  async load(sessionId: string): Promise<SessionState | null> {
    const session = this.sessions.get(sessionId);
    return session ? { ...session } : null;
  }

  async delete(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
  }

  async listByUser(userId: string): Promise<SessionState[]> {
    const result: SessionState[] = [];
    for (const session of this.sessions.values()) {
      if (session.userId === userId) {
        result.push({ ...session });
      }
    }
    return result;
  }

  async listActive(): Promise<SessionState[]> {
    const result: SessionState[] = [];
    for (const session of this.sessions.values()) {
      if (session.status === 'active') {
        result.push({ ...session });
      }
    }
    return result;
  }
}

/**
 * Generate session ID
 */
function generateSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Chat session manager
 */
export class ChatSession {
  private state: SessionState;
  private storage: SessionStorage;
  private eventHandlers: SessionEventHandler[] = [];
  private autoSaveTimer?: ReturnType<typeof setInterval>;
  private expirationTimer?: ReturnType<typeof setTimeout>;

  constructor(
    config: SessionConfig = {},
    storage?: SessionStorage,
    existingState?: SessionState
  ) {
    this.storage = storage || new InMemorySessionStorage();

    if (existingState) {
      this.state = existingState;
    } else {
      const now = new Date();
      this.state = {
        id: generateSessionId(),
        status: 'active',
        createdAt: now,
        lastActivityAt: now,
        config,
        context: {},
        messageCount: 0,
        tokenUsage: { input: 0, output: 0, total: 0 },
      };

      if (config.timeoutMs) {
        this.state.expiresAt = new Date(now.getTime() + config.timeoutMs);
      }
    }

    this.setupTimers();
  }

  private setupTimers(): void {
    // Auto-save timer
    if (this.state.config.autoSaveIntervalMs) {
      this.autoSaveTimer = setInterval(
        () => this.save(),
        this.state.config.autoSaveIntervalMs
      );
    }

    // Expiration timer
    if (this.state.expiresAt) {
      const timeUntilExpiry =
        this.state.expiresAt.getTime() - Date.now();
      if (timeUntilExpiry > 0) {
        this.expirationTimer = setTimeout(
          () => this.expire(),
          timeUntilExpiry
        );
      }
    }
  }

  private clearTimers(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
    }
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
    }
  }

  private async emit(type: SessionEventType, data?: unknown): Promise<void> {
    const event: SessionEvent = {
      type,
      sessionId: this.state.id,
      timestamp: new Date(),
      data,
    };

    for (const handler of this.eventHandlers) {
      await handler(event);
    }
  }

  /**
   * Get session ID
   */
  get id(): string {
    return this.state.id;
  }

  /**
   * Get session status
   */
  get status(): SessionStatus {
    return this.state.status;
  }

  /**
   * Check if session is active
   */
  get isActive(): boolean {
    return this.state.status === 'active';
  }

  /**
   * Get session state
   */
  getState(): SessionState {
    return { ...this.state };
  }

  /**
   * Update last activity timestamp
   */
  touch(): void {
    this.state.lastActivityAt = new Date();

    // Reset expiration timer
    if (this.state.config.timeoutMs) {
      this.clearTimers();
      this.state.expiresAt = new Date(
        Date.now() + this.state.config.timeoutMs
      );
      this.setupTimers();
    }
  }

  /**
   * Set context value
   */
  setContext(key: string, value: unknown): void {
    this.state.context[key] = value;
    this.touch();
    this.emit('context_changed', { key, value });
  }

  /**
   * Get context value
   */
  getContext<T>(key: string): T | undefined {
    return this.state.context[key] as T | undefined;
  }

  /**
   * Get all context
   */
  getAllContext(): Record<string, unknown> {
    return { ...this.state.context };
  }

  /**
   * Clear context
   */
  clearContext(): void {
    this.state.context = {};
    this.emit('context_changed', { cleared: true });
  }

  /**
   * Record message added
   */
  recordMessage(inputTokens: number = 0, outputTokens: number = 0): void {
    this.state.messageCount++;
    this.state.tokenUsage.input += inputTokens;
    this.state.tokenUsage.output += outputTokens;
    this.state.tokenUsage.total += inputTokens + outputTokens;
    this.touch();
    this.emit('message_added', {
      messageCount: this.state.messageCount,
      tokenUsage: this.state.tokenUsage,
    });
  }

  /**
   * Set user ID
   */
  setUserId(userId: string): void {
    this.state.userId = userId;
  }

  /**
   * Subscribe to session events
   */
  on(handler: SessionEventHandler): () => void {
    this.eventHandlers.push(handler);
    return () => {
      const index = this.eventHandlers.indexOf(handler);
      if (index !== -1) {
        this.eventHandlers.splice(index, 1);
      }
    };
  }

  /**
   * Save session to storage
   */
  async save(): Promise<void> {
    await this.storage.save(this.state);
  }

  /**
   * Mark session as expired
   */
  async expire(): Promise<void> {
    this.state.status = 'expired';
    this.clearTimers();
    await this.save();
    await this.emit('expired');
  }

  /**
   * Close session
   */
  async close(): Promise<void> {
    this.state.status = 'closed';
    this.clearTimers();
    await this.save();
    await this.emit('closed');
  }

  /**
   * Delete session
   */
  async delete(): Promise<void> {
    this.clearTimers();
    await this.storage.delete(this.state.id);
  }
}

/**
 * Session manager for handling multiple sessions
 */
export class SessionManager {
  private storage: SessionStorage;
  private activeSessions = new Map<string, ChatSession>();
  private defaultConfig: SessionConfig;

  constructor(
    storage?: SessionStorage,
    defaultConfig: SessionConfig = {}
  ) {
    this.storage = storage || new InMemorySessionStorage();
    this.defaultConfig = defaultConfig;
  }

  /**
   * Create a new session
   */
  async create(
    config?: SessionConfig,
    userId?: string
  ): Promise<ChatSession> {
    const mergedConfig = { ...this.defaultConfig, ...config };
    const session = new ChatSession(mergedConfig, this.storage);

    if (userId) {
      session.setUserId(userId);
    }

    await session.save();
    this.activeSessions.set(session.id, session);

    return session;
  }

  /**
   * Load an existing session
   */
  async load(sessionId: string): Promise<ChatSession | null> {
    // Check active cache
    if (this.activeSessions.has(sessionId)) {
      return this.activeSessions.get(sessionId)!;
    }

    // Load from storage
    const state = await this.storage.load(sessionId);
    if (!state) return null;

    const session = new ChatSession(state.config, this.storage, state);
    if (session.isActive) {
      this.activeSessions.set(sessionId, session);
    }

    return session;
  }

  /**
   * Get or create session for user
   */
  async getOrCreate(userId: string, config?: SessionConfig): Promise<ChatSession> {
    // Find existing active session
    const userSessions = await this.storage.listByUser(userId);
    const activeSession = userSessions.find((s) => s.status === 'active');

    if (activeSession) {
      return this.load(activeSession.id) as Promise<ChatSession>;
    }

    // Create new session
    return this.create(config, userId);
  }

  /**
   * List active sessions
   */
  async listActive(): Promise<SessionState[]> {
    return this.storage.listActive();
  }

  /**
   * List sessions for user
   */
  async listByUser(userId: string): Promise<SessionState[]> {
    return this.storage.listByUser(userId);
  }

  /**
   * Close all sessions for user
   */
  async closeAllForUser(userId: string): Promise<void> {
    const sessions = await this.storage.listByUser(userId);
    for (const state of sessions) {
      if (state.status === 'active') {
        const session = await this.load(state.id);
        if (session) {
          await session.close();
        }
      }
    }
  }

  /**
   * Cleanup expired sessions
   */
  async cleanup(): Promise<number> {
    const active = await this.storage.listActive();
    let cleaned = 0;

    for (const state of active) {
      if (state.expiresAt && state.expiresAt < new Date()) {
        const session = await this.load(state.id);
        if (session) {
          await session.expire();
          cleaned++;
        }
      }
    }

    return cleaned;
  }
}

/**
 * Create a session manager
 */
export function createSessionManager(
  storage?: SessionStorage,
  defaultConfig?: SessionConfig
): SessionManager {
  return new SessionManager(storage, defaultConfig);
}

/**
 * Create a single chat session
 */
export function createChatSession(
  config?: SessionConfig,
  storage?: SessionStorage
): ChatSession {
  return new ChatSession(config, storage);
}
