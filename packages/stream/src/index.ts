/**
 * @llm-utils/stream
 * Streaming utilities for real-time LLM responses
 */

export { interceptResponseWrites } from './interceptor.js';
export type { InterceptOptions, ChunkTransformer } from './interceptor.js';

export { createChunkAggregator } from './aggregator.js';
export type {
  StructuredChunk,
  AggregatedMessage,
  ChunkHandlers,
  ChunkAggregator,
} from './aggregator.js';

export { streamJsonLines, parseJsonLines } from './jsonl.js';
export type { JsonLineGenerator } from './jsonl.js';
