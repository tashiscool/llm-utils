/**
 * Agent Event Stream
 * Process and handle streaming events from LLM agents
 */

/**
 * Base event types for agent execution
 */
export type AgentEventType =
  | 'agent_start'
  | 'agent_end'
  | 'agent_error'
  | 'llm_start'
  | 'llm_stream'
  | 'llm_end'
  | 'llm_error'
  | 'tool_start'
  | 'tool_end'
  | 'tool_error'
  | 'thinking_start'
  | 'thinking_end'
  | 'message_start'
  | 'message_delta'
  | 'message_end';

/**
 * Base agent event
 */
export interface AgentEvent<T = unknown> {
  /** Event type */
  type: AgentEventType;
  /** Event timestamp */
  timestamp: Date;
  /** Run ID for correlation */
  runId: string;
  /** Parent run ID (for nested operations) */
  parentRunId?: string;
  /** Event payload */
  data: T;
  /** Event metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Agent start event data
 */
export interface AgentStartData {
  agentName: string;
  input: unknown;
  tools?: string[];
}

/**
 * Agent end event data
 */
export interface AgentEndData {
  agentName: string;
  output: unknown;
  durationMs: number;
}

/**
 * LLM stream event data
 */
export interface LlmStreamData {
  model: string;
  delta: string;
  finishReason?: string;
}

/**
 * Tool call event data
 */
export interface ToolCallData {
  toolName: string;
  toolCallId: string;
  arguments: Record<string, unknown>;
  result?: unknown;
  error?: string;
}

/**
 * Event handler function
 */
export type EventHandler<T = unknown> = (
  event: AgentEvent<T>
) => void | Promise<void>;

/**
 * Event filter function
 */
export type EventFilter = (event: AgentEvent) => boolean;

/**
 * Event transformer function
 */
export type EventTransformer<TIn = unknown, TOut = unknown> = (
  event: AgentEvent<TIn>
) => AgentEvent<TOut> | null;

/**
 * Event stream processor
 */
export class EventStreamProcessor {
  private handlers = new Map<AgentEventType | '*', EventHandler[]>();
  private filters: EventFilter[] = [];
  private transformers: EventTransformer[] = [];
  private eventBuffer: AgentEvent[] = [];
  private bufferSize: number;
  private isProcessing = false;

  constructor(options: { bufferSize?: number } = {}) {
    this.bufferSize = options.bufferSize || 100;
  }

  /**
   * Subscribe to specific event type
   */
  on<T>(type: AgentEventType | '*', handler: EventHandler<T>): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    this.handlers.get(type)!.push(handler as EventHandler);

    // Return unsubscribe function
    return () => {
      const handlers = this.handlers.get(type);
      if (handlers) {
        const index = handlers.indexOf(handler as EventHandler);
        if (index !== -1) {
          handlers.splice(index, 1);
        }
      }
    };
  }

  /**
   * Subscribe to multiple event types
   */
  onMany(
    types: AgentEventType[],
    handler: EventHandler
  ): () => void {
    const unsubscribes = types.map((type) => this.on(type, handler));
    return () => unsubscribes.forEach((unsub) => unsub());
  }

  /**
   * Add event filter
   */
  addFilter(filter: EventFilter): void {
    this.filters.push(filter);
  }

  /**
   * Add event transformer
   */
  addTransformer(transformer: EventTransformer): void {
    this.transformers.push(transformer);
  }

  /**
   * Process a single event
   */
  async process(event: AgentEvent): Promise<void> {
    // Apply filters
    for (const filter of this.filters) {
      if (!filter(event)) {
        return;
      }
    }

    // Apply transformers
    let transformed: AgentEvent | null = event;
    for (const transformer of this.transformers) {
      transformed = transformer(transformed);
      if (!transformed) return;
    }

    // Buffer event
    this.eventBuffer.push(transformed);
    if (this.eventBuffer.length > this.bufferSize) {
      this.eventBuffer.shift();
    }

    // Call specific handlers
    const specificHandlers = this.handlers.get(transformed.type) || [];
    for (const handler of specificHandlers) {
      await handler(transformed);
    }

    // Call wildcard handlers
    const wildcardHandlers = this.handlers.get('*') || [];
    for (const handler of wildcardHandlers) {
      await handler(transformed);
    }
  }

  /**
   * Process multiple events
   */
  async processAll(events: AgentEvent[]): Promise<void> {
    for (const event of events) {
      await this.process(event);
    }
  }

  /**
   * Get buffered events
   */
  getBuffer(): AgentEvent[] {
    return [...this.eventBuffer];
  }

  /**
   * Get events by type from buffer
   */
  getBufferedByType(type: AgentEventType): AgentEvent[] {
    return this.eventBuffer.filter((e) => e.type === type);
  }

  /**
   * Get events by run ID
   */
  getBufferedByRun(runId: string): AgentEvent[] {
    return this.eventBuffer.filter((e) => e.runId === runId);
  }

  /**
   * Clear buffer
   */
  clearBuffer(): void {
    this.eventBuffer = [];
  }

  /**
   * Remove all handlers
   */
  removeAllHandlers(): void {
    this.handlers.clear();
  }
}

/**
 * Generate run ID
 */
function generateRunId(): string {
  return `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Event emitter for agent execution
 */
export class AgentEventEmitter {
  private processor: EventStreamProcessor;
  private currentRunId: string;
  private parentRunId?: string;
  private startTime: number;

  constructor(
    processor?: EventStreamProcessor,
    parentRunId?: string
  ) {
    this.processor = processor || new EventStreamProcessor();
    this.currentRunId = generateRunId();
    this.parentRunId = parentRunId;
    this.startTime = Date.now();
  }

  /**
   * Get current run ID
   */
  get runId(): string {
    return this.currentRunId;
  }

  /**
   * Create child emitter for nested operations
   */
  child(): AgentEventEmitter {
    return new AgentEventEmitter(this.processor, this.currentRunId);
  }

  /**
   * Emit an event
   */
  async emit<T>(type: AgentEventType, data: T): Promise<void> {
    const event: AgentEvent<T> = {
      type,
      timestamp: new Date(),
      runId: this.currentRunId,
      parentRunId: this.parentRunId,
      data,
    };
    await this.processor.process(event);
  }

  /**
   * Emit agent start
   */
  async agentStart(agentName: string, input: unknown, tools?: string[]): Promise<void> {
    await this.emit<AgentStartData>('agent_start', {
      agentName,
      input,
      tools,
    });
  }

  /**
   * Emit agent end
   */
  async agentEnd(agentName: string, output: unknown): Promise<void> {
    await this.emit<AgentEndData>('agent_end', {
      agentName,
      output,
      durationMs: Date.now() - this.startTime,
    });
  }

  /**
   * Emit agent error
   */
  async agentError(error: Error): Promise<void> {
    await this.emit('agent_error', {
      message: error.message,
      stack: error.stack,
      durationMs: Date.now() - this.startTime,
    });
  }

  /**
   * Emit LLM stream delta
   */
  async llmStream(model: string, delta: string, finishReason?: string): Promise<void> {
    await this.emit<LlmStreamData>('llm_stream', {
      model,
      delta,
      finishReason,
    });
  }

  /**
   * Emit tool start
   */
  async toolStart(
    toolName: string,
    toolCallId: string,
    args: Record<string, unknown>
  ): Promise<void> {
    await this.emit<ToolCallData>('tool_start', {
      toolName,
      toolCallId,
      arguments: args,
    });
  }

  /**
   * Emit tool end
   */
  async toolEnd(
    toolName: string,
    toolCallId: string,
    args: Record<string, unknown>,
    result: unknown
  ): Promise<void> {
    await this.emit<ToolCallData>('tool_end', {
      toolName,
      toolCallId,
      arguments: args,
      result,
    });
  }

  /**
   * Emit tool error
   */
  async toolError(
    toolName: string,
    toolCallId: string,
    args: Record<string, unknown>,
    error: string
  ): Promise<void> {
    await this.emit<ToolCallData>('tool_error', {
      toolName,
      toolCallId,
      arguments: args,
      error,
    });
  }

  /**
   * Get the processor
   */
  getProcessor(): EventStreamProcessor {
    return this.processor;
  }
}

/**
 * Create an event stream processor
 */
export function createEventProcessor(
  options?: { bufferSize?: number }
): EventStreamProcessor {
  return new EventStreamProcessor(options);
}

/**
 * Create an event emitter
 */
export function createEventEmitter(
  processor?: EventStreamProcessor
): AgentEventEmitter {
  return new AgentEventEmitter(processor);
}

/**
 * Common event filters
 */
export const EventFilters = {
  /** Filter by run ID */
  byRunId: (runId: string): EventFilter => (event) => event.runId === runId,

  /** Filter by event types */
  byTypes: (types: AgentEventType[]): EventFilter => (event) =>
    types.includes(event.type),

  /** Exclude event types */
  excludeTypes: (types: AgentEventType[]): EventFilter => (event) =>
    !types.includes(event.type),

  /** Filter LLM events only */
  llmOnly: (): EventFilter => (event) =>
    event.type.startsWith('llm_'),

  /** Filter tool events only */
  toolOnly: (): EventFilter => (event) =>
    event.type.startsWith('tool_'),
};

/**
 * Common event transformers
 */
export const EventTransformers = {
  /** Add metadata to all events */
  addMetadata: (meta: Record<string, unknown>): EventTransformer => (event) => ({
    ...event,
    metadata: { ...event.metadata, ...meta },
  }),

  /** Redact sensitive data */
  redact: (keys: string[]): EventTransformer => (event) => {
    const data = { ...(event.data as Record<string, unknown>) };
    for (const key of keys) {
      if (key in data) {
        data[key] = '[REDACTED]';
      }
    }
    return { ...event, data };
  },
};
