/**
 * JSONL Streaming
 * Parse and serialize JSONL (JSON Lines) streams
 */

/**
 * Generator function that yields objects to stream as JSONL
 */
export type JsonLineGenerator<T> = () => AsyncIterable<T>;

/**
 * A minimal Response-like interface for parsing JSONL
 */
interface ReadableResponse {
  body: ReadableStream<Uint8Array> | null;
}

/**
 * A minimal ServerResponse-like interface for streaming JSONL
 */
interface WritableResponse {
  setHeader(name: string, value: string): void;
  write(chunk: string): boolean;
  end(): void;
}

/**
 * Streams objects as JSONL (JSON Lines) to an HTTP response.
 *
 * @example
 * ```typescript
 * app.get('/events', (req, res) => {
 *   streamJsonLines(res, async function* () {
 *     for (const event of events) {
 *       yield event;
 *     }
 *   });
 * });
 * ```
 */
export function streamJsonLines<T>(
  res: WritableResponse,
  generator: JsonLineGenerator<T>
): void {
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Transfer-Encoding', 'chunked');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  (async () => {
    try {
      for await (const item of generator()) {
        const line = JSON.stringify(item) + '\n';
        res.write(line);
      }
    } finally {
      res.end();
    }
  })();
}

/**
 * Parses a JSONL stream from a fetch Response.
 *
 * @example
 * ```typescript
 * const response = await fetch('/events');
 * for await (const event of parseJsonLines(response)) {
 *   handleEvent(event);
 * }
 * ```
 */
export async function* parseJsonLines<T = unknown>(
  response: ReadableResponse
): AsyncGenerator<T, void, unknown> {
  if (!response.body) {
    throw new Error('Response body is null');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      // Split by newlines and process complete lines
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line in buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          try {
            yield JSON.parse(trimmed) as T;
          } catch {
            // Skip invalid JSON lines
            console.warn('Invalid JSONL line:', trimmed.slice(0, 100));
          }
        }
      }
    }

    // Process any remaining content in buffer
    const trimmed = buffer.trim();
    if (trimmed) {
      try {
        yield JSON.parse(trimmed) as T;
      } catch {
        console.warn('Invalid JSONL line:', trimmed.slice(0, 100));
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Serializes an object to a JSONL line
 */
export function toJsonLine<T>(obj: T): string {
  return JSON.stringify(obj) + '\n';
}

/**
 * Parses a single JSONL line
 */
export function fromJsonLine<T>(line: string): T {
  return JSON.parse(line.trim()) as T;
}
