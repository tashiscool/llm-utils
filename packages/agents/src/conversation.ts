/**
 * Conversation Threading
 * Manage message threads with branching and revision history
 */

import type { Message, MessageRole } from './memory.js';

/**
 * Message with threading metadata
 */
export interface ThreadedMessage extends Message {
  /** Unique message ID */
  id: string;
  /** Parent message ID (for branching) */
  parentId?: string;
  /** Timestamp when created */
  createdAt: Date;
  /** Timestamp when last updated */
  updatedAt?: Date;
  /** Revision number (for edits) */
  revision: number;
  /** Previous revision ID (for edit history) */
  previousRevisionId?: string;
  /** Branch name or identifier */
  branch?: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Conversation thread
 */
export interface ConversationThread {
  /** Thread ID */
  id: string;
  /** Thread title */
  title?: string;
  /** Creation timestamp */
  createdAt: Date;
  /** Last activity timestamp */
  updatedAt: Date;
  /** Root message ID */
  rootMessageId?: string;
  /** Current branch name */
  currentBranch: string;
  /** Thread metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Thread storage adapter interface
 */
export interface ThreadStorageAdapter {
  /** Save a message */
  saveMessage(message: ThreadedMessage): Promise<void>;
  /** Get a message by ID */
  getMessage(id: string): Promise<ThreadedMessage | null>;
  /** Get messages by parent ID */
  getMessagesByParent(parentId: string): Promise<ThreadedMessage[]>;
  /** Get all messages in a thread */
  getThreadMessages(threadId: string): Promise<ThreadedMessage[]>;
  /** Delete a message */
  deleteMessage(id: string): Promise<void>;
  /** Save thread metadata */
  saveThread(thread: ConversationThread): Promise<void>;
  /** Get thread by ID */
  getThread(id: string): Promise<ConversationThread | null>;
}

/**
 * In-memory storage adapter
 */
export class InMemoryThreadStorage implements ThreadStorageAdapter {
  private messages = new Map<string, ThreadedMessage>();
  private threads = new Map<string, ConversationThread>();
  private messagesByThread = new Map<string, Set<string>>();

  async saveMessage(message: ThreadedMessage): Promise<void> {
    this.messages.set(message.id, message);

    // Track by thread if metadata includes threadId
    const threadId = message.metadata?.['threadId'] as string;
    if (threadId) {
      if (!this.messagesByThread.has(threadId)) {
        this.messagesByThread.set(threadId, new Set());
      }
      this.messagesByThread.get(threadId)!.add(message.id);
    }
  }

  async getMessage(id: string): Promise<ThreadedMessage | null> {
    return this.messages.get(id) || null;
  }

  async getMessagesByParent(parentId: string): Promise<ThreadedMessage[]> {
    const result: ThreadedMessage[] = [];
    for (const msg of this.messages.values()) {
      if (msg.parentId === parentId) {
        result.push(msg);
      }
    }
    return result.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async getThreadMessages(threadId: string): Promise<ThreadedMessage[]> {
    const messageIds = this.messagesByThread.get(threadId);
    if (!messageIds) return [];

    const messages: ThreadedMessage[] = [];
    for (const id of messageIds) {
      const msg = this.messages.get(id);
      if (msg) messages.push(msg);
    }
    return messages.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async deleteMessage(id: string): Promise<void> {
    const msg = this.messages.get(id);
    if (msg) {
      const threadId = msg.metadata?.['threadId'] as string;
      if (threadId) {
        this.messagesByThread.get(threadId)?.delete(id);
      }
      this.messages.delete(id);
    }
  }

  async saveThread(thread: ConversationThread): Promise<void> {
    this.threads.set(thread.id, thread);
  }

  async getThread(id: string): Promise<ConversationThread | null> {
    return this.threads.get(id) || null;
  }
}

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Conversation manager options
 */
export interface ConversationManagerOptions {
  /** Storage adapter */
  storage?: ThreadStorageAdapter;
  /** Default branch name */
  defaultBranch?: string;
}

/**
 * Conversation manager for threaded messages
 */
export class ConversationManager {
  private storage: ThreadStorageAdapter;
  private defaultBranch: string;
  private currentThread: ConversationThread | null = null;

  constructor(options: ConversationManagerOptions = {}) {
    this.storage = options.storage || new InMemoryThreadStorage();
    this.defaultBranch = options.defaultBranch || 'main';
  }

  /**
   * Create a new conversation thread
   */
  async createThread(title?: string): Promise<ConversationThread> {
    const thread: ConversationThread = {
      id: generateId(),
      title,
      createdAt: new Date(),
      updatedAt: new Date(),
      currentBranch: this.defaultBranch,
    };

    await this.storage.saveThread(thread);
    this.currentThread = thread;
    return thread;
  }

  /**
   * Load an existing thread
   */
  async loadThread(threadId: string): Promise<ConversationThread | null> {
    const thread = await this.storage.getThread(threadId);
    if (thread) {
      this.currentThread = thread;
    }
    return thread;
  }

  /**
   * Add a message to the current thread
   */
  async addMessage(
    role: MessageRole,
    content: string,
    options: {
      parentId?: string;
      branch?: string;
      metadata?: Record<string, unknown>;
    } = {}
  ): Promise<ThreadedMessage> {
    if (!this.currentThread) {
      await this.createThread();
    }

    const message: ThreadedMessage = {
      id: generateId(),
      role,
      content,
      parentId: options.parentId,
      createdAt: new Date(),
      revision: 1,
      branch: options.branch || this.currentThread!.currentBranch,
      metadata: {
        ...options.metadata,
        threadId: this.currentThread!.id,
      },
    };

    await this.storage.saveMessage(message);

    // Update thread timestamp
    this.currentThread!.updatedAt = new Date();
    if (!this.currentThread!.rootMessageId) {
      this.currentThread!.rootMessageId = message.id;
    }
    await this.storage.saveThread(this.currentThread!);

    return message;
  }

  /**
   * Edit a message (creates a new revision)
   */
  async editMessage(
    messageId: string,
    newContent: string
  ): Promise<ThreadedMessage | null> {
    const original = await this.storage.getMessage(messageId);
    if (!original) return null;

    const edited: ThreadedMessage = {
      ...original,
      id: generateId(),
      content: newContent,
      revision: original.revision + 1,
      previousRevisionId: original.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.storage.saveMessage(edited);
    return edited;
  }

  /**
   * Create a branch from a message
   */
  async createBranch(
    fromMessageId: string,
    branchName: string
  ): Promise<string> {
    const message = await this.storage.getMessage(fromMessageId);
    if (!message) {
      throw new Error(`Message not found: ${fromMessageId}`);
    }

    if (this.currentThread) {
      this.currentThread.currentBranch = branchName;
      await this.storage.saveThread(this.currentThread);
    }

    return branchName;
  }

  /**
   * Get messages in the current thread as a linear conversation
   */
  async getLinearHistory(branch?: string): Promise<ThreadedMessage[]> {
    if (!this.currentThread) return [];

    const allMessages = await this.storage.getThreadMessages(
      this.currentThread.id
    );

    // Filter by branch
    const targetBranch = branch || this.currentThread.currentBranch;
    const branchMessages = allMessages.filter(
      (m) => !m.branch || m.branch === targetBranch
    );

    // Build linear history from root
    const messageMap = new Map(branchMessages.map((m) => [m.id, m]));
    const result: ThreadedMessage[] = [];

    // Find root message
    let current = branchMessages.find((m) => !m.parentId);
    while (current) {
      result.push(current);
      // Find next message (child of current)
      const children = branchMessages.filter((m) => m.parentId === current!.id);
      current = children[0]; // Take first child (most recent)
    }

    return result;
  }

  /**
   * Get all branches from a message
   */
  async getBranches(messageId: string): Promise<ThreadedMessage[]> {
    return this.storage.getMessagesByParent(messageId);
  }

  /**
   * Get revision history for a message
   */
  async getRevisionHistory(messageId: string): Promise<ThreadedMessage[]> {
    const revisions: ThreadedMessage[] = [];
    let current = await this.storage.getMessage(messageId);

    while (current) {
      revisions.unshift(current);
      if (current.previousRevisionId) {
        current = await this.storage.getMessage(current.previousRevisionId);
      } else {
        break;
      }
    }

    return revisions;
  }

  /**
   * Convert to simple Message array for LLM calls
   */
  async toMessages(branch?: string): Promise<Message[]> {
    const history = await this.getLinearHistory(branch);
    return history.map((m) => ({
      role: m.role,
      content: m.content,
      name: m.name,
      toolCallId: m.toolCallId,
    }));
  }

  /**
   * Get current thread
   */
  getThread(): ConversationThread | null {
    return this.currentThread;
  }
}

/**
 * Create a conversation manager
 */
export function createConversationManager(
  options?: ConversationManagerOptions
): ConversationManager {
  return new ConversationManager(options);
}
