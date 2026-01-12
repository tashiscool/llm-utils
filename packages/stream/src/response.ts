/**
 * HTTP Response Utilities
 * Stream to Response helpers for various protocols
 */

import type { StreamEvent } from './mux.js';

/**
 * Stream protocol
 */
export type StreamProtocol = 'sse' | 'jsonl' | 'raw';

/**
 * Response options
 */
export interface StreamResponseOptions {
  /** Custom headers */
  headers?: Record<string, string>;
  /** Include cursor in response */
  includeCursor?: boolean;
  /** Cursor header name */
  cursorHeader?: string;
  /** On error callback */
  onError?: (error: Error) => void;
  /** On complete callback */
  onComplete?: () => void;
  /** Signal for abort */
  signal?: AbortSignal;
}

/**
 * Protocol encoder
 */
export interface ProtocolEncoder<T = unknown> {
  /** Content-Type header */
  contentType: string;
  /** Encode event to string/bytes */
  encode: (event: StreamEvent<T>) => string;
  /** End marker (if any) */
  end?: string;
}

/**
 * Server-Sent Events encoder
 */
export function sse<T = unknown>(): ProtocolEncoder<T> {
  return {
    contentType: 'text/event-stream',
    encode: (event: StreamEvent<T>) => {
      const lines: string[] = [];
      lines.push(`id: ${event.id}`);
      lines.push(`event: ${event.type}`);
      lines.push(`data: ${JSON.stringify(event.data)}`);
      return lines.join('\n') + '\n\n';
    },
    end: 'event: done\ndata: [DONE]\n\n',
  };
}

/**
 * JSON Lines encoder
 */
export function jsonl<T = unknown>(): ProtocolEncoder<T> {
  return {
    contentType: 'application/x-ndjson',
    encode: (event: StreamEvent<T>) => JSON.stringify(event) + '\n',
  };
}

/**
 * Raw text encoder (just the data)
 */
export function raw<T = unknown>(): ProtocolEncoder<T> {
  return {
    contentType: 'text/plain',
    encode: (event: StreamEvent<T>) => {
      if (typeof event.data === 'string') {
        return event.data;
      }
      const data = event.data as { delta?: string; text?: string; content?: string };
      return data.delta || data.text || data.content || '';
    },
  };
}

/**
 * Create a Web API Response from an async stream
 *
 * @example
 * ```typescript
 * export async function POST(req: Request) {
 *   const stream = getOpenAIStream();
 *   return streamToResponse(stream, sse());
 * }
 * ```
 */
export function streamToResponse<T>(
  stream: AsyncIterable<StreamEvent<T>>,
  encoder: ProtocolEncoder<T>,
  options: StreamResponseOptions = {}
): Response {
  const {
    headers: customHeaders = {},
    includeCursor = true,
    cursorHeader = 'x-stream-cursor',
    onError,
    onComplete,
    signal,
  } = options;

  let lastEventId = '';
  let lastPositions: Record<string, number> = {};

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (signal?.aborted) {
            break;
          }

          lastEventId = event.id;
          lastPositions[event.source] = event.seq;

          const encoded = encoder.encode(event);
          controller.enqueue(new TextEncoder().encode(encoded));
        }

        if (encoder.end) {
          controller.enqueue(new TextEncoder().encode(encoder.end));
        }

        onComplete?.();
      } catch (error) {
        onError?.(error as Error);
        controller.error(error);
      } finally {
        controller.close();
      }
    },

    cancel() {
      // Stream was cancelled (client disconnected)
    },
  });

  const responseHeaders: Record<string, string> = {
    'Content-Type': encoder.contentType,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no', // Disable nginx buffering
    ...customHeaders,
  };

  if (includeCursor && lastEventId) {
    responseHeaders[cursorHeader] = btoa(
      JSON.stringify({
        eventId: lastEventId,
        positions: lastPositions,
        timestamp: Date.now(),
      })
    );
  }

  return new Response(readable, {
    status: 200,
    headers: responseHeaders,
  });
}

/**
 * Create a simple text streaming response
 */
export function textStreamResponse(
  stream: AsyncIterable<string>,
  options: Omit<StreamResponseOptions, 'includeCursor'> = {}
): Response {
  const { headers: customHeaders = {}, onError, onComplete, signal } = options;

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          if (signal?.aborted) break;
          controller.enqueue(new TextEncoder().encode(chunk));
        }
        onComplete?.();
      } catch (error) {
        onError?.(error as Error);
        controller.error(error);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      ...customHeaders,
    },
  });
}

/**
 * Parse SSE stream from Response
 */
export async function* parseSSEResponse<T = unknown>(
  response: Response
): AsyncGenerator<StreamEvent<T>> {
  if (!response.body) {
    throw new Error('Response body is null');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent: Partial<StreamEvent<T>> = {};

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('id: ')) {
          currentEvent.id = line.slice(4);
        } else if (line.startsWith('event: ')) {
          currentEvent.type = line.slice(7) as StreamEvent['type'];
        } else if (line.startsWith('data: ')) {
          const dataStr = line.slice(6);
          if (dataStr === '[DONE]') {
            currentEvent.type = 'done';
            currentEvent.data = null as T;
          } else {
            try {
              currentEvent.data = JSON.parse(dataStr) as T;
            } catch {
              currentEvent.data = dataStr as T;
            }
          }
        } else if (line === '') {
          // End of event
          if (currentEvent.data !== undefined) {
            yield {
              id: currentEvent.id || `${Date.now()}`,
              source: 'sse',
              seq: 0,
              timestamp: Date.now(),
              type: currentEvent.type || 'delta',
              data: currentEvent.data,
            };
          }
          currentEvent = {};
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Parse JSONL stream from Response
 */
export async function* parseJSONLResponse<T = unknown>(
  response: Response
): AsyncGenerator<StreamEvent<T>> {
  if (!response.body) {
    throw new Error('Response body is null');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let seq = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        try {
          const parsed = JSON.parse(trimmed) as StreamEvent<T>;
          seq++;
          yield {
            ...parsed,
            seq: parsed.seq || seq,
          };
        } catch {
          // Skip invalid lines
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Node.js ServerResponse adapter
 */
export interface NodeServerResponse {
  writeHead(statusCode: number, headers: Record<string, string>): void;
  write(chunk: string): boolean;
  end(): void;
  on(event: 'close', listener: () => void): void;
}

/**
 * Stream to Node.js ServerResponse
 */
export async function streamToNodeResponse<T>(
  stream: AsyncIterable<StreamEvent<T>>,
  res: NodeServerResponse,
  encoder: ProtocolEncoder<T>,
  options: StreamResponseOptions = {}
): Promise<void> {
  const { headers: customHeaders = {}, onError, onComplete } = options;

  let closed = false;
  res.on('close', () => {
    closed = true;
  });

  res.writeHead(200, {
    'Content-Type': encoder.contentType,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    ...customHeaders,
  });

  try {
    for await (const event of stream) {
      if (closed) break;
      res.write(encoder.encode(event));
    }

    if (encoder.end && !closed) {
      res.write(encoder.end);
    }

    onComplete?.();
  } catch (error) {
    onError?.(error as Error);
  } finally {
    res.end();
  }
}

/**
 * Create AI-compatible event from various formats
 */
export function createAIEvent<T>(
  data: T,
  options: {
    source?: string;
    type?: StreamEvent['type'];
    id?: string;
  } = {}
): StreamEvent<T> {
  return {
    id: options.id || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    source: options.source || 'ai',
    seq: 0,
    timestamp: Date.now(),
    type: options.type || 'delta',
    data,
  };
}

/**
 * Convert simple async string stream to event stream
 */
export async function* toEventStream(
  stream: AsyncIterable<string>,
  source: string = 'text'
): AsyncGenerator<StreamEvent<{ delta: string }>> {
  let seq = 0;
  for await (const chunk of stream) {
    seq++;
    yield {
      id: `${Date.now()}-${seq}`,
      source,
      seq,
      timestamp: Date.now(),
      type: 'delta',
      data: { delta: chunk },
    };
  }
}
