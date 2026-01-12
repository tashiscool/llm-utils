/**
 * Chunk Aggregation
 * Aggregate streaming chunks from multiple sources with lifecycle handlers
 */

/**
 * A structured chunk from a streaming source
 */
export interface StructuredChunk {
  /** Identifier for the source node */
  nodeId: string;
  /** Run index for parallel executions */
  runIndex: number;
  /** Item index within the run */
  itemIndex: number;
  /** Chunk lifecycle type */
  type: 'begin' | 'item' | 'end' | 'error';
  /** Content data (for 'item' type) */
  data?: string;
  /** Error message (for 'error' type) */
  error?: string;
}

/**
 * An aggregated message from multiple chunks
 */
export interface AggregatedMessage {
  /** Source node identifier */
  nodeId: string;
  /** Run index */
  runIndex: number;
  /** Item index */
  itemIndex: number;
  /** Accumulated content */
  content: string;
  /** Current status */
  status: 'streaming' | 'complete' | 'error';
  /** Error message if status is 'error' */
  error?: string;
  /** Timestamp when message started */
  startedAt: Date;
  /** Timestamp when message completed */
  completedAt?: Date;
}

/**
 * Handlers for chunk lifecycle events
 */
export interface ChunkHandlers {
  /** Called when a new message stream begins */
  onBegin?: (message: AggregatedMessage) => Promise<void>;
  /** Called for each content chunk */
  onItem?: (message: AggregatedMessage, delta: string) => Promise<void>;
  /** Called when a message stream ends successfully */
  onEnd?: (message: AggregatedMessage) => Promise<void>;
  /** Called when a message stream errors */
  onError?: (message: AggregatedMessage, error?: string) => Promise<void>;
}

/**
 * Chunk aggregator interface
 */
export interface ChunkAggregator {
  /** Ingest a structured chunk */
  ingest: (chunk: StructuredChunk) => Promise<AggregatedMessage>;
  /** Finalize all incomplete messages */
  finalizeAll: () => Promise<void>;
  /** Get all current messages */
  getMessages: () => Map<string, AggregatedMessage>;
  /** Get a specific message by key */
  getMessage: (
    nodeId: string,
    runIndex: number,
    itemIndex: number
  ) => AggregatedMessage | undefined;
  /** Clear all messages */
  clear: () => void;
}

/**
 * Creates a stateful chunk aggregator for multi-source streaming.
 *
 * @example
 * ```typescript
 * const aggregator = createChunkAggregator({
 *   onBegin: async (message) => {
 *     console.log(`Starting: ${message.nodeId}`);
 *   },
 *   onItem: async (message, delta) => {
 *     sendToClient(delta);
 *   },
 *   onEnd: async (message) => {
 *     await saveMessage(message);
 *   }
 * });
 *
 * for await (const chunk of stream) {
 *   await aggregator.ingest(chunk);
 * }
 * await aggregator.finalizeAll();
 * ```
 */
export function createChunkAggregator(
  handlers: ChunkHandlers = {}
): ChunkAggregator {
  const messages = new Map<string, AggregatedMessage>();

  function getKey(chunk: StructuredChunk): string {
    return `${chunk.nodeId}:${chunk.runIndex}:${chunk.itemIndex}`;
  }

  async function ingest(chunk: StructuredChunk): Promise<AggregatedMessage> {
    const key = getKey(chunk);

    switch (chunk.type) {
      case 'begin': {
        const message: AggregatedMessage = {
          nodeId: chunk.nodeId,
          runIndex: chunk.runIndex,
          itemIndex: chunk.itemIndex,
          content: '',
          status: 'streaming',
          startedAt: new Date(),
        };
        messages.set(key, message);
        await handlers.onBegin?.(message);
        return message;
      }

      case 'item': {
        let message = messages.get(key);

        // Auto-create message if 'begin' was missed
        if (!message) {
          message = {
            nodeId: chunk.nodeId,
            runIndex: chunk.runIndex,
            itemIndex: chunk.itemIndex,
            content: '',
            status: 'streaming',
            startedAt: new Date(),
          };
          messages.set(key, message);
          await handlers.onBegin?.(message);
        }

        if (chunk.data) {
          message.content += chunk.data;
          await handlers.onItem?.(message, chunk.data);
        }
        return message;
      }

      case 'end': {
        const message = messages.get(key);
        if (message) {
          message.status = 'complete';
          message.completedAt = new Date();
          await handlers.onEnd?.(message);
        }
        return message!;
      }

      case 'error': {
        let message = messages.get(key);

        // Auto-create message if 'begin' was missed
        if (!message) {
          message = {
            nodeId: chunk.nodeId,
            runIndex: chunk.runIndex,
            itemIndex: chunk.itemIndex,
            content: '',
            status: 'error',
            startedAt: new Date(),
          };
          messages.set(key, message);
        }

        message.status = 'error';
        message.error = chunk.error;
        message.completedAt = new Date();
        await handlers.onError?.(message, chunk.error);
        return message;
      }
    }
  }

  async function finalizeAll(): Promise<void> {
    for (const message of messages.values()) {
      if (message.status === 'streaming') {
        message.status = 'complete';
        message.completedAt = new Date();
        await handlers.onEnd?.(message);
      }
    }
  }

  function getMessages(): Map<string, AggregatedMessage> {
    return new Map(messages);
  }

  function getMessage(
    nodeId: string,
    runIndex: number,
    itemIndex: number
  ): AggregatedMessage | undefined {
    return messages.get(`${nodeId}:${runIndex}:${itemIndex}`);
  }

  function clear(): void {
    messages.clear();
  }

  return {
    ingest,
    finalizeAll,
    getMessages,
    getMessage,
    clear,
  };
}
