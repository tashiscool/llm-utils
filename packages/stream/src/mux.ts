/**
 * Stream Multiplexer
 * Merge multiple async streams with stable ordering and cursor support
 */

/**
 * Stream event with metadata
 */
export interface StreamEvent<T = unknown> {
  /** Event ID for cursor tracking */
  id: string;
  /** Source stream identifier */
  source: string;
  /** Sequence number within source */
  seq: number;
  /** Event timestamp */
  timestamp: number;
  /** Event type */
  type: 'delta' | 'tool_call' | 'tool_result' | 'json' | 'error' | 'done';
  /** Event payload */
  data: T;
}

/**
 * Cursor for stream position tracking
 */
export interface StreamCursor {
  /** Event ID to resume from */
  eventId: string;
  /** Source positions */
  positions: Record<string, number>;
  /** Timestamp */
  timestamp: number;
}

/**
 * Mux options
 */
export interface MuxOptions {
  /** Resume from cursor */
  cursor?: string | StreamCursor | null;
  /** Buffer size for ordering */
  bufferSize?: number;
  /** Timeout for out-of-order events (ms) */
  orderingTimeoutMs?: number;
  /** Generate event IDs */
  generateId?: () => string;
}

/**
 * Named async iterable
 */
export interface NamedStream<T = unknown> {
  name: string;
  stream: AsyncIterable<T>;
}

/**
 * Generate unique event ID
 */
function defaultGenerateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Parse cursor from string or object
 */
export function parseCursor(cursor: string | StreamCursor): StreamCursor {
  if (typeof cursor === 'string') {
    try {
      return JSON.parse(atob(cursor)) as StreamCursor;
    } catch {
      return {
        eventId: cursor,
        positions: {},
        timestamp: 0,
      };
    }
  }
  return cursor;
}

/**
 * Serialize cursor to string
 */
export function serializeCursor(cursor: StreamCursor): string {
  return btoa(JSON.stringify(cursor));
}

/**
 * Create cursor from current state
 */
export function createCursor(
  eventId: string,
  positions: Record<string, number>
): StreamCursor {
  return {
    eventId,
    positions,
    timestamp: Date.now(),
  };
}

/**
 * Multiplexed stream state
 */
interface MuxState {
  positions: Record<string, number>;
  lastEventId: string;
  buffer: StreamEvent[];
}

/**
 * Multiplex multiple async iterables into a single ordered stream
 *
 * @example
 * ```typescript
 * const llmStream = getOpenAIStream();
 * const toolStream = getToolResultStream();
 *
 * const combined = mux([
 *   { name: 'llm', stream: llmStream },
 *   { name: 'tools', stream: toolStream },
 * ], { cursor: request.headers.get('x-cursor') });
 *
 * for await (const event of combined) {
 *   console.log(event.source, event.data);
 * }
 * ```
 */
export async function* mux<T>(
  streams: NamedStream<T>[],
  options: MuxOptions = {}
): AsyncGenerator<StreamEvent<T>, void, unknown> {
  const {
    cursor: cursorInput,
    bufferSize = 100,
    generateId = defaultGenerateId,
  } = options;

  // Parse cursor if provided
  const cursor = cursorInput
    ? parseCursor(cursorInput as string | StreamCursor)
    : null;
  const startPositions = cursor?.positions || {};

  // State tracking
  const state: MuxState = {
    positions: {},
    lastEventId: '',
    buffer: [],
  };

  // Initialize positions
  for (const { name } of streams) {
    state.positions[name] = startPositions[name] || 0;
  }

  // Track active iterators
  const iterators = streams.map(({ name, stream }) => ({
    name,
    iterator: stream[Symbol.asyncIterator](),
    done: false,
    seq: state.positions[name] || 0,
  }));

  // Track pending next() promises for each iterator
  type IteratorState = {
    name: string;
    iterator: AsyncIterator<T>;
    done: boolean;
    seq: number;
    pending: Promise<{ name: string; value: T; seq: number } | null> | null;
  };

  const iteratorStates: IteratorState[] = iterators.map((it) => ({
    ...it,
    pending: null,
  }));

  // Start or get pending promise for an iterator
  function getOrStartNext(state: IteratorState): Promise<{ name: string; value: T; seq: number } | null> {
    if (state.pending) return state.pending;

    state.pending = (async () => {
      try {
        const result = await state.iterator.next();
        if (result.done) {
          state.done = true;
          return null;
        }
        state.seq++;
        return { name: state.name, value: result.value as T, seq: state.seq };
      } catch (error) {
        state.done = true;
        throw error;
      }
    })();

    return state.pending;
  }

  // Pull from all streams concurrently
  async function pullNext(): Promise<{
    name: string;
    value: T;
    seq: number;
  } | null> {
    while (true) {
      const pending = iteratorStates.filter((it) => !it.done);
      if (pending.length === 0) return null;

      // Create wrapper promises that identify which iterator resolved
      const promises = pending.map((state, idx) =>
        getOrStartNext(state).then((result) => ({ idx, state, result }))
      );

      const { idx, state, result } = await Promise.race(promises);

      // Clear the pending promise for the iterator that resolved
      state.pending = null;

      // If this iterator had a value, return it
      if (result !== null) {
        return result;
      }

      // Otherwise, this iterator is done, loop to race remaining iterators
    }
  }

  // Check if we should skip (for resume)
  function shouldSkip(name: string, seq: number): boolean {
    const startSeq = startPositions[name] || 0;
    return seq <= startSeq;
  }

  // Main loop
  while (true) {
    const result = await pullNext();
    if (!result) break;

    const { name, value, seq } = result;
    state.positions[name] = seq;

    // Skip if resuming and before cursor position
    if (shouldSkip(name, seq)) {
      continue;
    }

    // Create event
    const eventId = generateId();
    const event: StreamEvent<T> = {
      id: eventId,
      source: name,
      seq,
      timestamp: Date.now(),
      type: detectEventType(value),
      data: value,
    };

    state.lastEventId = eventId;

    // Buffer management
    state.buffer.push(event);
    if (state.buffer.length > bufferSize) {
      state.buffer.shift();
    }

    yield event;
  }
}

/**
 * Detect event type from data
 */
function detectEventType<T>(data: T): StreamEvent['type'] {
  if (data === null || data === undefined) {
    return 'done';
  }

  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if ('error' in obj) return 'error';
    if ('tool_call' in obj || 'function_call' in obj) return 'tool_call';
    if ('tool_result' in obj || 'function_result' in obj) return 'tool_result';
    if (typeof obj === 'object' && !('delta' in obj) && !('text' in obj)) {
      return 'json';
    }
  }

  return 'delta';
}

/**
 * Simple array-based multiplexer for basic use cases
 */
export async function* muxSimple<T>(
  ...streams: AsyncIterable<T>[]
): AsyncGenerator<T, void, unknown> {
  type IterState = {
    iterator: AsyncIterator<T>;
    done: boolean;
    pending: Promise<{ value: T } | null> | null;
  };

  const iterators: IterState[] = streams.map((s) => ({
    iterator: s[Symbol.asyncIterator](),
    done: false,
    pending: null,
  }));

  function getOrStartNext(state: IterState): Promise<{ value: T } | null> {
    if (state.pending) return state.pending;

    state.pending = (async () => {
      const result = await state.iterator.next();
      if (result.done) {
        state.done = true;
        return null;
      }
      return { value: result.value as T };
    })();

    return state.pending;
  }

  while (true) {
    const pending = iterators.filter((it) => !it.done);
    if (pending.length === 0) break;

    const promises = pending.map((state) =>
      getOrStartNext(state).then((result) => ({ state, result }))
    );

    const { state, result } = await Promise.race(promises);
    state.pending = null;

    if (result !== null) {
      yield result.value;
    }
    // If result is null, the iterator is done, loop continues with remaining
  }
}

/**
 * Create a replayable stream with buffer
 */
export function createReplayableStream<T>(
  source: AsyncIterable<T>,
  bufferSize: number = 1000
): {
  stream: () => AsyncGenerator<StreamEvent<T>>;
  replay: (cursor: string | StreamCursor) => AsyncGenerator<StreamEvent<T>>;
  getBuffer: () => StreamEvent<T>[];
  getCursor: () => string;
} {
  const buffer: StreamEvent<T>[] = [];
  let seq = 0;
  let consumed = false;

  async function* stream(): AsyncGenerator<StreamEvent<T>> {
    if (consumed) {
      throw new Error('Stream already consumed. Use replay() instead.');
    }
    consumed = true;

    for await (const data of source) {
      seq++;
      const event: StreamEvent<T> = {
        id: `${Date.now()}-${seq}`,
        source: 'main',
        seq,
        timestamp: Date.now(),
        type: detectEventType(data),
        data,
      };

      buffer.push(event);
      if (buffer.length > bufferSize) {
        buffer.shift();
      }

      yield event;
    }
  }

  async function* replay(
    cursor: string | StreamCursor
  ): AsyncGenerator<StreamEvent<T>> {
    const parsed = parseCursor(cursor);
    const startSeq = parsed.positions['main'] || 0;

    for (const event of buffer) {
      if (event.seq > startSeq) {
        yield event;
      }
    }
  }

  function getBuffer(): StreamEvent<T>[] {
    return [...buffer];
  }

  function getCursor(): string {
    if (buffer.length === 0) return '';
    const lastEvent = buffer[buffer.length - 1]!;
    return serializeCursor(
      createCursor(lastEvent.id, { main: lastEvent.seq })
    );
  }

  return { stream, replay, getBuffer, getCursor };
}

/**
 * Transform stream events
 */
export async function* mapEvents<T, U>(
  stream: AsyncIterable<StreamEvent<T>>,
  fn: (event: StreamEvent<T>) => StreamEvent<U> | null
): AsyncGenerator<StreamEvent<U>> {
  for await (const event of stream) {
    const mapped = fn(event);
    if (mapped) yield mapped;
  }
}

/**
 * Filter stream events
 */
export async function* filterEvents<T>(
  stream: AsyncIterable<StreamEvent<T>>,
  predicate: (event: StreamEvent<T>) => boolean
): AsyncGenerator<StreamEvent<T>> {
  for await (const event of stream) {
    if (predicate(event)) yield event;
  }
}

/**
 * Combine delta events into complete messages
 */
export async function* accumulateDeltas<T extends { delta?: string; text?: string }>(
  stream: AsyncIterable<StreamEvent<T>>
): AsyncGenerator<StreamEvent<T & { accumulated: string }>> {
  let accumulated = '';

  for await (const event of stream) {
    if (event.type === 'delta') {
      const delta =
        (event.data as { delta?: string; text?: string }).delta ||
        (event.data as { delta?: string; text?: string }).text ||
        '';
      accumulated += delta;
    }

    yield {
      ...event,
      data: {
        ...event.data,
        accumulated,
      },
    };
  }
}
