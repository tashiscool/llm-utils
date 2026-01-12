/**
 * @tashiscool/conversation
 * Conversation threading utilities for LLM agents
 */

export {
  InMemoryThreadStorage,
  ConversationManager,
  createConversationManager,
} from '@tashiscool/agents';

export type {
  ThreadedMessage,
  ConversationThread,
  ThreadStorageAdapter,
  ConversationManagerOptions,
} from '@tashiscool/agents';
