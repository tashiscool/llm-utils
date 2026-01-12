/**
 * HTTP Response Interception
 * Transform streaming responses without breaking HTTP semantics
 */

import type { ServerResponse } from 'node:http';

/**
 * Transform function for stream chunks
 * Return undefined to skip the chunk
 */
export type ChunkTransformer = (text: string) => Promise<string | undefined>;

/**
 * Options for response interception
 */
export interface InterceptOptions {
  /** Transform each chunk before sending */
  transform: ChunkTransformer;
  /** Called when stream finishes */
  onFinish?: () => Promise<void>;
  /** Called on error */
  onError?: (error: Error) => void;
}

/**
 * Intercepts HTTP response writes for transformation.
 * Preserves Express/Node response API compatibility.
 *
 * @example
 * ```typescript
 * interceptResponseWrites(res, {
 *   transform: async (chunk) => {
 *     const data = JSON.parse(chunk);
 *     return JSON.stringify({ ...data, timestamp: Date.now() }) + '\n';
 *   },
 *   onFinish: async () => {
 *     await saveConversation();
 *   }
 * });
 * ```
 */
export function interceptResponseWrites<T extends ServerResponse>(
  res: T,
  options: InterceptOptions
): T {
  const { transform, onFinish, onError } = options;

  // Store original methods
  const originalWrite = res.write.bind(res) as typeof res.write;
  const originalEnd = res.end.bind(res) as typeof res.end;

  // Buffer for incomplete chunks
  let buffer = '';

  // Override write
  res.write = function (
    chunk: Buffer | string,
    encodingOrCallback?: BufferEncoding | ((error?: Error | null) => void),
    callback?: (error?: Error | null) => void
  ): boolean {
    const encoding =
      typeof encodingOrCallback === 'string' ? encodingOrCallback : 'utf8';
    const cb =
      typeof encodingOrCallback === 'function' ? encodingOrCallback : callback;

    const text = typeof chunk === 'string' ? chunk : chunk.toString(encoding);
    buffer += text;

    // Process complete lines
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // Keep incomplete line in buffer

    // Process each complete line
    (async () => {
      try {
        for (const line of lines) {
          if (line.trim()) {
            const transformed = await transform(line);
            if (transformed !== undefined) {
              originalWrite(transformed + '\n', encoding);
            }
          }
        }
        cb?.(null);
      } catch (error) {
        onError?.(error as Error);
        cb?.(error as Error);
      }
    })();

    return true;
  } as typeof res.write;

  // Override end
  res.end = function (
    chunkOrCallback?: Buffer | string | (() => void),
    encodingOrCallback?: BufferEncoding | (() => void),
    callback?: () => void
  ): T {
    const chunk =
      typeof chunkOrCallback === 'function' ? undefined : chunkOrCallback;
    const cb =
      typeof chunkOrCallback === 'function'
        ? chunkOrCallback
        : typeof encodingOrCallback === 'function'
          ? encodingOrCallback
          : callback;

    (async () => {
      try {
        // Process any remaining chunk
        if (chunk) {
          const text =
            typeof chunk === 'string' ? chunk : chunk.toString('utf8');
          buffer += text;
        }

        // Process remaining buffer
        if (buffer.trim()) {
          const transformed = await transform(buffer);
          if (transformed !== undefined) {
            originalWrite(transformed);
          }
        }

        // Call finish handler
        await onFinish?.();

        // End the response
        originalEnd(cb);
      } catch (error) {
        onError?.(error as Error);
        originalEnd(cb);
      }
    })();

    return res;
  } as typeof res.end;

  return res;
}
