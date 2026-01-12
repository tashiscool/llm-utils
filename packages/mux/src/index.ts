/**
 * @tashiscool/mux
 * Stream multiplexing utilities
 */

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
} from '@tashiscool/stream';

export type {
  StreamEvent,
  StreamCursor,
  MuxOptions,
  NamedStream,
} from '@tashiscool/stream';
