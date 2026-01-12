/**
 * @llm-utils/stream
 * Streaming utilities for real-time LLM responses
 */

// Response Interception
export { interceptResponseWrites } from './interceptor.js';
export type { InterceptOptions, ChunkTransformer } from './interceptor.js';

// Chunk Aggregation
export { createChunkAggregator } from './aggregator.js';
export type {
  StructuredChunk,
  AggregatedMessage,
  ChunkHandlers,
  ChunkAggregator,
} from './aggregator.js';

// JSONL Streaming
export { streamJsonLines, parseJsonLines, toJsonLine, fromJsonLine } from './jsonl.js';
export type { JsonLineGenerator } from './jsonl.js';

// Stream Multiplexing
export {
  mux,
  muxSimple,
  parseCursor,
  serializeCursor,
  createCursor,
  createReplayableStream,
  mapEvents,
  filterEvents,
  accumulateDeltas,
} from './mux.js';
export type {
  StreamEvent,
  StreamCursor,
  MuxOptions,
  NamedStream,
} from './mux.js';

// HTTP Response Utilities
export {
  sse,
  jsonl,
  raw,
  streamToResponse,
  textStreamResponse,
  parseSSEResponse,
  parseJSONLResponse,
  streamToNodeResponse,
  createAIEvent,
  toEventStream,
} from './response.js';
export type {
  StreamProtocol,
  StreamResponseOptions,
  ProtocolEncoder,
  NodeServerResponse,
} from './response.js';
