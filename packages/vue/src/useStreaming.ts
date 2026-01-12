/**
 * Vue Streaming Composables
 * Reactive state management for LLM streaming
 */

import { ref, computed, shallowRef, type Ref, type ComputedRef } from 'vue';

/**
 * Streaming status
 */
export type StreamingStatus = 'idle' | 'connecting' | 'streaming' | 'complete' | 'error';

/**
 * Streaming message
 */
export interface StreamingMessage {
  /** Unique message ID */
  id: string;
  /** Message role */
  role: 'user' | 'assistant' | 'system';
  /** Current content (incrementally updated) */
  content: string;
  /** Is message still streaming */
  isStreaming: boolean;
  /** Error if any */
  error?: string;
  /** Timestamp when started */
  startedAt: Date;
  /** Timestamp when completed */
  completedAt?: Date;
}

/**
 * Streaming options
 */
export interface StreamingOptions {
  /** API endpoint */
  endpoint?: string;
  /** Request headers */
  headers?: Record<string, string>;
  /** Transform response chunks */
  transformChunk?: (chunk: string) => string;
  /** On message start */
  onStart?: (message: StreamingMessage) => void;
  /** On chunk received */
  onChunk?: (chunk: string, message: StreamingMessage) => void;
  /** On message complete */
  onComplete?: (message: StreamingMessage) => void;
  /** On error */
  onError?: (error: Error) => void;
}

/**
 * Streaming state
 */
export interface StreamingState {
  /** Current status */
  status: Ref<StreamingStatus>;
  /** All messages */
  messages: Ref<StreamingMessage[]>;
  /** Current streaming message */
  currentMessage: ComputedRef<StreamingMessage | null>;
  /** Is currently streaming */
  isStreaming: ComputedRef<boolean>;
  /** Latest error */
  error: Ref<Error | null>;
}

/**
 * Streaming actions
 */
export interface StreamingActions {
  /** Send a message and stream response */
  send: (content: string, options?: Partial<StreamingOptions>) => Promise<void>;
  /** Stream from a URL */
  streamFrom: (url: string, options?: RequestInit) => Promise<void>;
  /** Abort current stream */
  abort: () => void;
  /** Clear all messages */
  clear: () => void;
  /** Add a message manually */
  addMessage: (message: Omit<StreamingMessage, 'id' | 'startedAt'>) => void;
}

/**
 * Use streaming composable return type
 */
export interface UseStreamingReturn extends StreamingState, StreamingActions {}

/**
 * Generate message ID
 */
function generateId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Vue composable for LLM streaming
 */
export function useStreaming(
  defaultOptions: StreamingOptions = {}
): UseStreamingReturn {
  // State
  const status = ref<StreamingStatus>('idle');
  const messages = ref<StreamingMessage[]>([]);
  const error = ref<Error | null>(null);
  let abortController: AbortController | null = null;

  // Computed
  const currentMessage = computed((): StreamingMessage | null => {
    const streaming = messages.value.filter((m) => m.isStreaming);
    return streaming.length > 0 ? streaming[streaming.length - 1] ?? null : null;
  });

  const isStreaming = computed(() => status.value === 'streaming');

  /**
   * Parse SSE data
   */
  function parseSSE(line: string): string | null {
    if (line.startsWith('data: ')) {
      const data = line.slice(6);
      if (data === '[DONE]') return null;
      try {
        const parsed = JSON.parse(data);
        // Handle various response formats
        return (
          parsed.content ||
          parsed.delta?.content ||
          parsed.choices?.[0]?.delta?.content ||
          parsed.text ||
          ''
        );
      } catch {
        return data;
      }
    }
    return null;
  }

  /**
   * Stream from a URL
   */
  async function streamFrom(
    url: string,
    options: RequestInit = {}
  ): Promise<void> {
    abortController = new AbortController();
    status.value = 'connecting';
    error.value = null;

    const message: StreamingMessage = {
      id: generateId(),
      role: 'assistant',
      content: '',
      isStreaming: true,
      startedAt: new Date(),
    };
    messages.value.push(message);
    defaultOptions.onStart?.(message);

    try {
      const response = await fetch(url, {
        ...options,
        signal: abortController.signal,
        headers: {
          ...defaultOptions.headers,
          ...options.headers,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('Response body is null');
      }

      status.value = 'streaming';
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          let chunk = parseSSE(trimmed);
          if (chunk === null) continue;

          if (defaultOptions.transformChunk) {
            chunk = defaultOptions.transformChunk(chunk);
          }

          // Update message content
          const msgIndex = messages.value.findIndex((m) => m.id === message.id);
          if (msgIndex !== -1 && messages.value[msgIndex]) {
            messages.value[msgIndex]!.content += chunk;
            defaultOptions.onChunk?.(chunk, messages.value[msgIndex]!);
          }
        }
      }

      // Complete message
      const msgIndex = messages.value.findIndex((m) => m.id === message.id);
      if (msgIndex !== -1 && messages.value[msgIndex]) {
        messages.value[msgIndex]!.isStreaming = false;
        messages.value[msgIndex]!.completedAt = new Date();
        defaultOptions.onComplete?.(messages.value[msgIndex]!);
      }

      status.value = 'complete';
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        status.value = 'idle';
        return;
      }

      const errorObj = err instanceof Error ? err : new Error(String(err));
      error.value = errorObj;
      status.value = 'error';

      // Mark message as error
      const msgIndex = messages.value.findIndex((m) => m.id === message.id);
      if (msgIndex !== -1 && messages.value[msgIndex]) {
        messages.value[msgIndex]!.isStreaming = false;
        messages.value[msgIndex]!.error = errorObj.message;
      }

      defaultOptions.onError?.(errorObj);
    } finally {
      abortController = null;
    }
  }

  /**
   * Send a message and stream response
   */
  async function send(
    content: string,
    options: Partial<StreamingOptions> = {}
  ): Promise<void> {
    const endpoint = options.endpoint || defaultOptions.endpoint;
    if (!endpoint) {
      throw new Error('No endpoint configured');
    }

    // Add user message
    messages.value.push({
      id: generateId(),
      role: 'user',
      content,
      isStreaming: false,
      startedAt: new Date(),
      completedAt: new Date(),
    });

    // Stream response
    await streamFrom(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...defaultOptions.headers,
        ...options.headers,
      },
      body: JSON.stringify({
        messages: messages.value.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      }),
    });
  }

  /**
   * Abort current stream
   */
  function abort(): void {
    abortController?.abort();
    status.value = 'idle';
  }

  /**
   * Clear all messages
   */
  function clear(): void {
    messages.value = [];
    status.value = 'idle';
    error.value = null;
  }

  /**
   * Add message manually
   */
  function addMessage(
    msg: Omit<StreamingMessage, 'id' | 'startedAt'>
  ): void {
    messages.value.push({
      ...msg,
      id: generateId(),
      startedAt: new Date(),
    });
  }

  return {
    // State
    status,
    messages,
    currentMessage,
    isStreaming,
    error,
    // Actions
    send,
    streamFrom,
    abort,
    clear,
    addMessage,
  };
}

/**
 * Chunk buffer composable for aggregating streaming chunks
 */
export interface UseChunkBufferReturn {
  /** Current buffered content */
  content: Ref<string>;
  /** Append a chunk */
  append: (chunk: string) => void;
  /** Clear buffer */
  clear: () => void;
  /** Get content and clear */
  flush: () => string;
}

export function useChunkBuffer(): UseChunkBufferReturn {
  const content = ref('');

  function append(chunk: string): void {
    content.value += chunk;
  }

  function clear(): void {
    content.value = '';
  }

  function flush(): string {
    const result = content.value;
    content.value = '';
    return result;
  }

  return { content, append, clear, flush };
}

/**
 * Typing indicator composable
 */
export interface UseTypingIndicatorReturn {
  /** Is typing */
  isTyping: Ref<boolean>;
  /** Start typing */
  start: () => void;
  /** Stop typing */
  stop: () => void;
  /** Auto-stop after delay */
  startWithTimeout: (ms: number) => void;
}

export function useTypingIndicator(): UseTypingIndicatorReturn {
  const isTyping = ref(false);
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  function start(): void {
    isTyping.value = true;
  }

  function stop(): void {
    isTyping.value = false;
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  }

  function startWithTimeout(ms: number): void {
    start();
    timeoutId = setTimeout(stop, ms);
  }

  return { isTyping, start, stop, startWithTimeout };
}

/**
 * Message history composable with persistence
 */
export interface UseMessageHistoryOptions {
  /** Storage key */
  storageKey?: string;
  /** Max messages to keep */
  maxMessages?: number;
  /** Use session storage instead of local */
  sessionStorage?: boolean;
}

export interface UseMessageHistoryReturn {
  /** Messages */
  messages: Ref<StreamingMessage[]>;
  /** Add message */
  add: (message: Omit<StreamingMessage, 'id' | 'startedAt'>) => void;
  /** Remove message */
  remove: (id: string) => void;
  /** Clear all */
  clear: () => void;
  /** Load from storage */
  load: () => void;
  /** Save to storage */
  save: () => void;
}

export function useMessageHistory(
  options: UseMessageHistoryOptions = {}
): UseMessageHistoryReturn {
  const {
    storageKey = 'llm-utils-messages',
    maxMessages = 100,
    sessionStorage: useSession = false,
  } = options;

  const messages = ref<StreamingMessage[]>([]);

  const storage =
    typeof window !== 'undefined'
      ? useSession
        ? window.sessionStorage
        : window.localStorage
      : null;

  function add(msg: Omit<StreamingMessage, 'id' | 'startedAt'>): void {
    messages.value.push({
      ...msg,
      id: generateId(),
      startedAt: new Date(),
    });

    // Trim if needed
    if (messages.value.length > maxMessages) {
      messages.value = messages.value.slice(-maxMessages);
    }

    save();
  }

  function remove(id: string): void {
    messages.value = messages.value.filter((m) => m.id !== id);
    save();
  }

  function clear(): void {
    messages.value = [];
    save();
  }

  function load(): void {
    if (!storage) return;
    try {
      const stored = storage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        messages.value = parsed.map((m: StreamingMessage) => ({
          ...m,
          startedAt: new Date(m.startedAt),
          completedAt: m.completedAt ? new Date(m.completedAt) : undefined,
        }));
      }
    } catch {
      // Ignore parse errors
    }
  }

  function save(): void {
    if (!storage) return;
    try {
      storage.setItem(storageKey, JSON.stringify(messages.value));
    } catch {
      // Ignore storage errors
    }
  }

  // Auto-load on init
  load();

  return { messages, add, remove, clear, load, save };
}
