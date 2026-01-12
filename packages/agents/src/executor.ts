/**
 * Batch Executor
 * Execute multiple tool calls with routing, concurrency control, and error handling
 */

import type { ToolDefinition, ToolCall, ToolResult } from './tools.js';

/**
 * Execution priority
 */
export type ExecutionPriority = 'high' | 'normal' | 'low';

/**
 * Execution strategy
 */
export type ExecutionStrategy = 'parallel' | 'sequential' | 'adaptive';

/**
 * Tool call with execution metadata
 */
export interface EnhancedToolCall extends ToolCall {
  /** Execution priority */
  priority?: ExecutionPriority;
  /** Timeout in milliseconds */
  timeoutMs?: number;
  /** Number of retries on failure */
  retries?: number;
  /** Dependencies (tool call IDs that must complete first) */
  dependsOn?: string[];
}

/**
 * Enhanced tool result
 */
export interface EnhancedToolResult extends ToolResult {
  /** Execution duration in milliseconds */
  durationMs: number;
  /** Number of retries attempted */
  retriesAttempted: number;
  /** Whether result is from cache */
  cached: boolean;
}

/**
 * Batch execution options
 */
export interface BatchExecutionOptions {
  /** Maximum concurrent executions */
  maxConcurrency?: number;
  /** Default timeout per tool call */
  defaultTimeoutMs?: number;
  /** Default number of retries */
  defaultRetries?: number;
  /** Execution strategy */
  strategy?: ExecutionStrategy;
  /** Stop on first error */
  stopOnError?: boolean;
  /** Cache results */
  enableCache?: boolean;
  /** Cache TTL in milliseconds */
  cacheTtlMs?: number;
}

/**
 * Execution progress callback
 */
export type ProgressCallback = (progress: {
  completed: number;
  total: number;
  current?: EnhancedToolCall;
  result?: EnhancedToolResult;
}) => void;

/**
 * Tool router for dynamic tool selection
 */
export interface ToolRouter {
  /** Route a tool call to the appropriate tool */
  route(call: ToolCall): ToolDefinition | undefined;
  /** Check if a tool is available */
  hasRoute(toolName: string): boolean;
  /** List all available routes */
  listRoutes(): string[];
}

/**
 * Simple tool router implementation
 */
export class SimpleToolRouter implements ToolRouter {
  private tools = new Map<string, ToolDefinition>();
  private aliases = new Map<string, string>();

  /**
   * Register a tool
   */
  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  /**
   * Register multiple tools
   */
  registerAll(tools: ToolDefinition[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  /**
   * Add an alias for a tool
   */
  addAlias(alias: string, toolName: string): void {
    this.aliases.set(alias, toolName);
  }

  route(call: ToolCall): ToolDefinition | undefined {
    // Check direct match
    if (this.tools.has(call.name)) {
      return this.tools.get(call.name);
    }

    // Check aliases
    const aliasedName = this.aliases.get(call.name);
    if (aliasedName && this.tools.has(aliasedName)) {
      return this.tools.get(aliasedName);
    }

    return undefined;
  }

  hasRoute(toolName: string): boolean {
    return this.tools.has(toolName) || this.aliases.has(toolName);
  }

  listRoutes(): string[] {
    return [...this.tools.keys(), ...this.aliases.keys()];
  }
}

/**
 * Result cache
 */
class ResultCache {
  private cache = new Map<
    string,
    { result: EnhancedToolResult; expiresAt: number }
  >();
  private ttlMs: number;

  constructor(ttlMs: number = 60000) {
    this.ttlMs = ttlMs;
  }

  private getKey(call: ToolCall): string {
    return `${call.name}:${JSON.stringify(call.arguments)}`;
  }

  get(call: ToolCall): EnhancedToolResult | undefined {
    const key = this.getKey(call);
    const entry = this.cache.get(key);

    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }

    return { ...entry.result, cached: true };
  }

  set(call: ToolCall, result: EnhancedToolResult): void {
    const key = this.getKey(call);
    this.cache.set(key, {
      result,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  clear(): void {
    this.cache.clear();
  }

  cleanup(): number {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }
    return cleaned;
  }
}

/**
 * Execute a single tool call with timeout
 */
async function executeWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  return Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Tool execution timeout')), timeoutMs)
    ),
  ]);
}

/**
 * Batch executor for tool calls
 */
export class BatchExecutor {
  private router: ToolRouter;
  private options: Required<BatchExecutionOptions>;
  private cache?: ResultCache;

  constructor(router: ToolRouter, options: BatchExecutionOptions = {}) {
    this.router = router;
    this.options = {
      maxConcurrency: options.maxConcurrency ?? 5,
      defaultTimeoutMs: options.defaultTimeoutMs ?? 30000,
      defaultRetries: options.defaultRetries ?? 0,
      strategy: options.strategy ?? 'parallel',
      stopOnError: options.stopOnError ?? false,
      enableCache: options.enableCache ?? false,
      cacheTtlMs: options.cacheTtlMs ?? 60000,
    };

    if (this.options.enableCache) {
      this.cache = new ResultCache(this.options.cacheTtlMs);
    }
  }

  /**
   * Execute a single tool call
   */
  async executeOne(call: EnhancedToolCall): Promise<EnhancedToolResult> {
    const startTime = Date.now();
    const timeoutMs = call.timeoutMs ?? this.options.defaultTimeoutMs;
    const maxRetries = call.retries ?? this.options.defaultRetries;

    // Check cache
    if (this.cache) {
      const cached = this.cache.get(call);
      if (cached) return cached;
    }

    // Find tool
    const tool = this.router.route(call);
    if (!tool) {
      return {
        toolCallId: call.id,
        name: call.name,
        result: null,
        error: `No route found for tool: ${call.name}`,
        durationMs: Date.now() - startTime,
        retriesAttempted: 0,
        cached: false,
      };
    }

    // Execute with retries
    let lastError: string | undefined;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        // Validate parameters
        const params = tool.parameters.parse(call.arguments);

        // Execute with timeout
        const result = await executeWithTimeout(
          () => tool.execute(params),
          timeoutMs
        );

        const enhancedResult: EnhancedToolResult = {
          toolCallId: call.id,
          name: call.name,
          result,
          durationMs: Date.now() - startTime,
          retriesAttempted: attempt,
          cached: false,
        };

        // Cache result
        if (this.cache) {
          this.cache.set(call, enhancedResult);
        }

        return enhancedResult;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        // Continue to retry unless it's the last attempt
      }
    }

    return {
      toolCallId: call.id,
      name: call.name,
      result: null,
      error: lastError,
      durationMs: Date.now() - startTime,
      retriesAttempted: maxRetries,
      cached: false,
    };
  }

  /**
   * Execute multiple tool calls
   */
  async execute(
    calls: EnhancedToolCall[],
    onProgress?: ProgressCallback
  ): Promise<EnhancedToolResult[]> {
    if (calls.length === 0) return [];

    // Sort by priority
    const sorted = [...calls].sort((a, b) => {
      const priorityOrder = { high: 0, normal: 1, low: 2 };
      const aPriority = priorityOrder[a.priority ?? 'normal'];
      const bPriority = priorityOrder[b.priority ?? 'normal'];
      return aPriority - bPriority;
    });

    switch (this.options.strategy) {
      case 'sequential':
        return this.executeSequential(sorted, onProgress);
      case 'parallel':
        return this.executeParallel(sorted, onProgress);
      case 'adaptive':
        return this.executeAdaptive(sorted, onProgress);
    }
  }

  /**
   * Execute sequentially
   */
  private async executeSequential(
    calls: EnhancedToolCall[],
    onProgress?: ProgressCallback
  ): Promise<EnhancedToolResult[]> {
    const results: EnhancedToolResult[] = [];

    for (let i = 0; i < calls.length; i++) {
      const call = calls[i]!;
      onProgress?.({ completed: i, total: calls.length, current: call });

      const result = await this.executeOne(call);
      results.push(result);

      onProgress?.({
        completed: i + 1,
        total: calls.length,
        current: call,
        result,
      });

      if (this.options.stopOnError && result.error) {
        break;
      }
    }

    return results;
  }

  /**
   * Execute in parallel with concurrency limit
   */
  private async executeParallel(
    calls: EnhancedToolCall[],
    onProgress?: ProgressCallback
  ): Promise<EnhancedToolResult[]> {
    const results: EnhancedToolResult[] = new Array(calls.length);
    let completed = 0;
    let stopped = false;

    // Process in batches
    const batches: EnhancedToolCall[][] = [];
    for (let i = 0; i < calls.length; i += this.options.maxConcurrency) {
      batches.push(calls.slice(i, i + this.options.maxConcurrency));
    }

    for (const batch of batches) {
      if (stopped) break;

      const batchPromises = batch.map(async (call, batchIndex) => {
        const globalIndex = calls.indexOf(call);
        const result = await this.executeOne(call);
        results[globalIndex] = result;

        completed++;
        onProgress?.({
          completed,
          total: calls.length,
          current: call,
          result,
        });

        if (this.options.stopOnError && result.error) {
          stopped = true;
        }

        return result;
      });

      await Promise.all(batchPromises);
    }

    return results.filter(Boolean);
  }

  /**
   * Adaptive execution based on dependencies
   */
  private async executeAdaptive(
    calls: EnhancedToolCall[],
    onProgress?: ProgressCallback
  ): Promise<EnhancedToolResult[]> {
    const results = new Map<string, EnhancedToolResult>();
    const pending = new Map(calls.map((c) => [c.id, c]));
    let completed = 0;

    while (pending.size > 0) {
      // Find calls with satisfied dependencies
      const ready: EnhancedToolCall[] = [];
      for (const call of pending.values()) {
        const deps = call.dependsOn ?? [];
        if (deps.every((depId) => results.has(depId))) {
          ready.push(call);
        }
      }

      if (ready.length === 0 && pending.size > 0) {
        // Circular dependency or missing dependency
        for (const call of pending.values()) {
          results.set(call.id, {
            toolCallId: call.id,
            name: call.name,
            result: null,
            error: 'Unresolvable dependencies',
            durationMs: 0,
            retriesAttempted: 0,
            cached: false,
          });
        }
        break;
      }

      // Execute ready calls in parallel (up to concurrency limit)
      const batch = ready.slice(0, this.options.maxConcurrency);
      const batchResults = await Promise.all(
        batch.map((call) => this.executeOne(call))
      );

      for (let i = 0; i < batch.length; i++) {
        const call = batch[i]!;
        const result = batchResults[i]!;
        results.set(call.id, result);
        pending.delete(call.id);

        completed++;
        onProgress?.({
          completed,
          total: calls.length,
          current: call,
          result,
        });

        if (this.options.stopOnError && result.error) {
          // Mark remaining as skipped
          for (const remaining of pending.values()) {
            results.set(remaining.id, {
              toolCallId: remaining.id,
              name: remaining.name,
              result: null,
              error: 'Skipped due to previous error',
              durationMs: 0,
              retriesAttempted: 0,
              cached: false,
            });
          }
          pending.clear();
          break;
        }
      }
    }

    // Return in original order
    return calls.map((c) => results.get(c.id)!);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache?.clear();
  }

  /**
   * Cleanup expired cache entries
   */
  cleanupCache(): number {
    return this.cache?.cleanup() ?? 0;
  }
}

/**
 * Create a batch executor
 */
export function createBatchExecutor(
  tools: ToolDefinition[],
  options?: BatchExecutionOptions
): BatchExecutor {
  const router = new SimpleToolRouter();
  router.registerAll(tools);
  return new BatchExecutor(router, options);
}

/**
 * Create a batch executor with custom router
 */
export function createBatchExecutorWithRouter(
  router: ToolRouter,
  options?: BatchExecutionOptions
): BatchExecutor {
  return new BatchExecutor(router, options);
}
