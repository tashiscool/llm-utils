import { describe, it, expect } from 'vitest';
import {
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

describe('mux', () => {
  it('multiplexes multiple streams', async () => {
    async function* stream1() {
      yield 'a';
      yield 'b';
    }
    async function* stream2() {
      yield 'x';
      yield 'y';
    }

    const events: string[] = [];
    const combined = mux([
      { name: 's1', stream: stream1() },
      { name: 's2', stream: stream2() },
    ]);

    for await (const event of combined) {
      events.push(`${event.source}:${event.data}`);
    }

    expect(events.length).toBe(4);
    expect(events).toContain('s1:a');
    expect(events).toContain('s1:b');
    expect(events).toContain('s2:x');
    expect(events).toContain('s2:y');
  });

  it('assigns sequence numbers', async () => {
    async function* stream1() {
      yield 'a';
      yield 'b';
    }

    const seqs: number[] = [];
    for await (const event of mux([{ name: 's1', stream: stream1() }])) {
      seqs.push(event.seq);
    }

    expect(seqs).toEqual([1, 2]);
  });
});

describe('muxSimple', () => {
  it('merges streams without metadata', async () => {
    async function* stream1() {
      yield 1;
      yield 2;
    }
    async function* stream2() {
      yield 3;
      yield 4;
    }

    const values: number[] = [];
    for await (const v of muxSimple(stream1(), stream2())) {
      values.push(v);
    }

    expect(values.sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('cursor functions', () => {
  it('creates and serializes cursors', () => {
    const cursor = createCursor('event-123', { s1: 5, s2: 3 });
    expect(cursor.eventId).toBe('event-123');
    expect(cursor.positions).toEqual({ s1: 5, s2: 3 });

    const serialized = serializeCursor(cursor);
    expect(typeof serialized).toBe('string');

    const parsed = parseCursor(serialized);
    expect(parsed.eventId).toBe('event-123');
    expect(parsed.positions).toEqual({ s1: 5, s2: 3 });
  });

  it('parses plain string cursor', () => {
    const parsed = parseCursor('simple-id');
    expect(parsed.eventId).toBe('simple-id');
    expect(parsed.positions).toEqual({});
  });
});

describe('createReplayableStream', () => {
  it('allows replay from cursor', async () => {
    async function* source() {
      yield 'a';
      yield 'b';
      yield 'c';
    }

    const { stream, replay, getBuffer, getCursor } = createReplayableStream(source());

    // Consume stream
    const events = [];
    for await (const e of stream()) {
      events.push(e.data);
    }
    expect(events).toEqual(['a', 'b', 'c']);

    // Get buffer
    const buffer = getBuffer();
    expect(buffer.length).toBe(3);

    // Replay from position 1
    const cursor = createCursor('', { main: 1 });
    const replayed = [];
    for await (const e of replay(cursor)) {
      replayed.push(e.data);
    }
    expect(replayed).toEqual(['b', 'c']);
  });
});

describe('mapEvents', () => {
  it('transforms events', async () => {
    async function* source() {
      yield { id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta' as const, data: 1 };
      yield { id: '2', source: 'test', seq: 2, timestamp: 0, type: 'delta' as const, data: 2 };
    }

    const results = [];
    for await (const e of mapEvents(source(), (e) => ({ ...e, data: e.data * 10 }))) {
      results.push(e.data);
    }
    expect(results).toEqual([10, 20]);
  });
});

describe('filterEvents', () => {
  it('filters events', async () => {
    async function* source() {
      yield { id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta' as const, data: 1 };
      yield { id: '2', source: 'test', seq: 2, timestamp: 0, type: 'error' as const, data: 2 };
      yield { id: '3', source: 'test', seq: 3, timestamp: 0, type: 'delta' as const, data: 3 };
    }

    const results = [];
    for await (const e of filterEvents(source(), (e) => e.type === 'delta')) {
      results.push(e.data);
    }
    expect(results).toEqual([1, 3]);
  });
});

describe('accumulateDeltas', () => {
  it('accumulates delta text', async () => {
    async function* source() {
      yield { id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta' as const, data: { delta: 'Hello' } };
      yield { id: '2', source: 'test', seq: 2, timestamp: 0, type: 'delta' as const, data: { delta: ' ' } };
      yield { id: '3', source: 'test', seq: 3, timestamp: 0, type: 'delta' as const, data: { delta: 'World' } };
    }

    const results = [];
    for await (const e of accumulateDeltas(source())) {
      results.push(e.data.accumulated);
    }
    expect(results).toEqual(['Hello', 'Hello ', 'Hello World']);
  });
});
