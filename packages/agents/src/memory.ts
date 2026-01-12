/**
 * Conversation Memory
 * Manage conversation history with token-aware windowing
 */

/**
 * Message role
 */
export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';

/**
 * Base message structure
 */
export interface Message {
  role: MessageRole;
  content: string;
  name?: string;
  toolCallId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Message with token count
 */
export interface TokenizedMessage extends Message {
  tokens: number;
}

/**
 * Token counter function
 */
export type TokenCounter = (text: string) => number;

/**
 * Simple token estimation (4 chars per token)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Memory configuration
 */
export interface MemoryConfig {
  /** Maximum tokens to keep in memory */
  maxTokens: number;
  /** Token counter function */
  tokenCounter?: TokenCounter;
  /** System message to always include */
  systemMessage?: string;
  /** Number of recent messages to always keep */
  preserveRecent?: number;
}

/**
 * Memory statistics
 */
export interface MemoryStats {
  messageCount: number;
  totalTokens: number;
  maxTokens: number;
  utilizationPercent: number;
}

/**
 * Conversation memory interface
 */
export interface ConversationMemory {
  /** Add a message to memory */
  add: (message: Message) => void;
  /** Add multiple messages */
  addAll: (messages: Message[]) => void;
  /** Get messages within token budget */
  getMessages: () => Message[];
  /** Get all messages without windowing */
  getAllMessages: () => Message[];
  /** Clear all messages */
  clear: () => void;
  /** Get memory statistics */
  getStats: () => MemoryStats;
  /** Set system message */
  setSystemMessage: (content: string) => void;
}

/**
 * Create a token-aware conversation memory
 */
export function createMemory(config: MemoryConfig): ConversationMemory {
  const { maxTokens, preserveRecent = 2 } = config;
  const tokenCounter = config.tokenCounter || estimateTokens;

  let messages: TokenizedMessage[] = [];
  let systemMessage: TokenizedMessage | null = null;

  if (config.systemMessage) {
    systemMessage = {
      role: 'system',
      content: config.systemMessage,
      tokens: tokenCounter(config.systemMessage),
    };
  }

  function add(message: Message): void {
    const tokens = tokenCounter(message.content);
    messages.push({ ...message, tokens });
  }

  function addAll(newMessages: Message[]): void {
    for (const message of newMessages) {
      add(message);
    }
  }

  function getMessages(): Message[] {
    // Start with system message tokens
    let availableTokens = maxTokens;
    if (systemMessage) {
      availableTokens -= systemMessage.tokens;
    }

    // Always include the most recent messages
    const recentMessages = messages.slice(-preserveRecent);
    const olderMessages = messages.slice(0, -preserveRecent);

    // Calculate tokens for recent messages
    const recentTokens = recentMessages.reduce((sum, m) => sum + m.tokens, 0);
    availableTokens -= recentTokens;

    // Add older messages from most recent, within budget
    const includedOlder: TokenizedMessage[] = [];
    for (let i = olderMessages.length - 1; i >= 0; i--) {
      const msg = olderMessages[i];
      if (msg && msg.tokens <= availableTokens) {
        includedOlder.unshift(msg);
        availableTokens -= msg.tokens;
      }
    }

    // Build final message list
    const result: Message[] = [];

    if (systemMessage) {
      result.push({
        role: systemMessage.role,
        content: systemMessage.content,
        name: systemMessage.name,
      });
    }

    for (const msg of [...includedOlder, ...recentMessages]) {
      result.push({
        role: msg.role,
        content: msg.content,
        name: msg.name,
        toolCallId: msg.toolCallId,
        metadata: msg.metadata,
      });
    }

    return result;
  }

  function getAllMessages(): Message[] {
    const result: Message[] = [];

    if (systemMessage) {
      result.push({
        role: systemMessage.role,
        content: systemMessage.content,
      });
    }

    for (const msg of messages) {
      result.push({
        role: msg.role,
        content: msg.content,
        name: msg.name,
        toolCallId: msg.toolCallId,
        metadata: msg.metadata,
      });
    }

    return result;
  }

  function clear(): void {
    messages = [];
  }

  function getStats(): MemoryStats {
    const messageTokens = messages.reduce((sum, m) => sum + m.tokens, 0);
    const systemTokens = systemMessage?.tokens || 0;
    const totalTokens = messageTokens + systemTokens;

    return {
      messageCount: messages.length + (systemMessage ? 1 : 0),
      totalTokens,
      maxTokens,
      utilizationPercent: Math.round((totalTokens / maxTokens) * 100),
    };
  }

  function setSystemMessage(content: string): void {
    systemMessage = {
      role: 'system',
      content,
      tokens: tokenCounter(content),
    };
  }

  return {
    add,
    addAll,
    getMessages,
    getAllMessages,
    clear,
    getStats,
    setSystemMessage,
  };
}

/**
 * Create a sliding window memory that keeps the last N messages
 */
export function createSlidingWindowMemory(
  windowSize: number,
  systemMessage?: string
): ConversationMemory {
  let messages: Message[] = [];
  let system: Message | null = null;

  if (systemMessage) {
    system = { role: 'system', content: systemMessage };
  }

  function add(message: Message): void {
    messages.push(message);
    if (messages.length > windowSize) {
      messages = messages.slice(-windowSize);
    }
  }

  function addAll(newMessages: Message[]): void {
    for (const message of newMessages) {
      add(message);
    }
  }

  function getMessages(): Message[] {
    if (system) {
      return [system, ...messages];
    }
    return [...messages];
  }

  function getAllMessages(): Message[] {
    return getMessages();
  }

  function clear(): void {
    messages = [];
  }

  function getStats(): MemoryStats {
    const totalTokens = messages.reduce(
      (sum, m) => sum + estimateTokens(m.content),
      0
    );
    return {
      messageCount: messages.length + (system ? 1 : 0),
      totalTokens,
      maxTokens: windowSize * 500, // Rough estimate
      utilizationPercent: Math.round((messages.length / windowSize) * 100),
    };
  }

  function setSystemMessage(content: string): void {
    system = { role: 'system', content };
  }

  return {
    add,
    addAll,
    getMessages,
    getAllMessages,
    clear,
    getStats,
    setSystemMessage,
  };
}

/**
 * Create a summary-based memory that compresses old messages
 */
export interface SummaryMemoryConfig {
  /** Maximum messages before summarization */
  maxMessages: number;
  /** Function to summarize messages */
  summarizer: (messages: Message[]) => Promise<string>;
  /** System message */
  systemMessage?: string;
}

export function createSummaryMemory(
  config: SummaryMemoryConfig
): ConversationMemory & { summarize: () => Promise<void> } {
  const { maxMessages, summarizer } = config;

  let messages: Message[] = [];
  let summary: string | null = null;
  let system: Message | null = null;

  if (config.systemMessage) {
    system = { role: 'system', content: config.systemMessage };
  }

  function add(message: Message): void {
    messages.push(message);
  }

  function addAll(newMessages: Message[]): void {
    messages.push(...newMessages);
  }

  async function summarize(): Promise<void> {
    if (messages.length <= maxMessages) return;

    const toSummarize = messages.slice(0, -maxMessages);
    const toKeep = messages.slice(-maxMessages);

    const newSummary = await summarizer(toSummarize);
    summary = summary ? `${summary}\n\n${newSummary}` : newSummary;
    messages = toKeep;
  }

  function getMessages(): Message[] {
    const result: Message[] = [];

    if (system) {
      result.push(system);
    }

    if (summary) {
      result.push({
        role: 'system',
        content: `Previous conversation summary:\n${summary}`,
      });
    }

    result.push(...messages);
    return result;
  }

  function getAllMessages(): Message[] {
    return getMessages();
  }

  function clear(): void {
    messages = [];
    summary = null;
  }

  function getStats(): MemoryStats {
    const totalTokens =
      messages.reduce((sum, m) => sum + estimateTokens(m.content), 0) +
      (summary ? estimateTokens(summary) : 0);

    return {
      messageCount: messages.length + (system ? 1 : 0) + (summary ? 1 : 0),
      totalTokens,
      maxTokens: maxMessages * 500,
      utilizationPercent: Math.round((messages.length / maxMessages) * 100),
    };
  }

  function setSystemMessage(content: string): void {
    system = { role: 'system', content };
  }

  return {
    add,
    addAll,
    getMessages,
    getAllMessages,
    clear,
    getStats,
    setSystemMessage,
    summarize,
  };
}
