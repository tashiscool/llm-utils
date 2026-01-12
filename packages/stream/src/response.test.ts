import { describe, it, expect } from 'vitest';
import {
  sse,
  jsonl,
  raw,
  streamToResponse,
  textStreamResponse,
  createAIEvent,
  toEventStream,
} from './response.js';
import type { StreamEvent } from './mux.js';

describe('sse encoder', () => {
  it('encodes events as SSE format', () => {
    const encoder = sse();
    expect(encoder.contentType).toBe('text/event-stream');

    const event: StreamEvent<{ content: string }> = {
      id: 'evt-1',
      source: 'test',
      seq: 1,
      timestamp: Date.now(),
      type: 'delta',
      data: { content: 'Hello' },
    };

    const encoded = encoder.encode(event);
    expect(encoded).toContain('id: evt-1');
    expect(encoded).toContain('event: delta');
    expect(encoded).toContain('data: {"content":"Hello"}');
    expect(encoded).toMatch(/\n\n$/);
  });

  it('has done marker', () => {
    const encoder = sse();
    expect(encoder.end).toContain('[DONE]');
  });
});

describe('jsonl encoder', () => {
  it('encodes events as JSONL', () => {
    const encoder = jsonl();
    expect(encoder.contentType).toBe('application/x-ndjson');

    const event: StreamEvent<string> = {
      id: 'evt-1',
      source: 'test',
      seq: 1,
      timestamp: 12345,
      type: 'delta',
      data: 'hello',
    };

    const encoded = encoder.encode(event);
    expect(encoded).toBe('{"id":"evt-1","source":"test","seq":1,"timestamp":12345,"type":"delta","data":"hello"}\n');
  });

  it('has no end marker', () => {
    const encoder = jsonl();
    expect(encoder.end).toBeUndefined();
  });
});

describe('raw encoder', () => {
  it('extracts delta/text/content from data', () => {
    const encoder = raw();
    expect(encoder.contentType).toBe('text/plain');

    expect(encoder.encode({
      id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta',
      data: { delta: 'Hello' }
    })).toBe('Hello');

    expect(encoder.encode({
      id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta',
      data: { text: 'World' }
    })).toBe('World');

    expect(encoder.encode({
      id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta',
      data: { content: 'Test' }
    })).toBe('Test');

    expect(encoder.encode({
      id: '1', source: 'test', seq: 1, timestamp: 0, type: 'delta',
      data: 'Plain string'
    })).toBe('Plain string');
  });
});

describe('streamToResponse', () => {
  it('creates Response with correct headers', async () => {
    async function* events(): AsyncGenerator<StreamEvent<string>> {
      yield {
        id: '1',
        source: 'test',
        seq: 1,
        timestamp: Date.now(),
        type: 'delta',
        data: 'hello',
      };
    }

    const response = streamToResponse(events(), sse());
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/event-stream');
    expect(response.headers.get('Cache-Control')).toContain('no-cache');
    expect(response.body).toBeTruthy();
  });
});

describe('textStreamResponse', () => {
  it('creates text streaming response', async () => {
    async function* chunks() {
      yield 'Hello ';
      yield 'World';
    }

    const response = textStreamResponse(chunks());
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
  });
});

describe('createAIEvent', () => {
  it('creates event with defaults', () => {
    const event = createAIEvent({ message: 'test' });
    expect(event.id).toBeTruthy();
    expect(event.source).toBe('ai');
    expect(event.type).toBe('delta');
    expect(event.data).toEqual({ message: 'test' });
  });

  it('allows custom options', () => {
    const event = createAIEvent('data', {
      source: 'custom',
      type: 'tool_result',
      id: 'custom-id',
    });
    expect(event.id).toBe('custom-id');
    expect(event.source).toBe('custom');
    expect(event.type).toBe('tool_result');
  });
});

describe('toEventStream', () => {
  it('converts string stream to events', async () => {
    async function* strings() {
      yield 'a';
      yield 'b';
    }

    const events = [];
    for await (const e of toEventStream(strings(), 'mySource')) {
      events.push(e);
    }

    expect(events.length).toBe(2);
    expect(events[0]?.source).toBe('mySource');
    expect(events[0]?.type).toBe('delta');
    expect(events[0]?.data).toEqual({ delta: 'a' });
    expect(events[1]?.data).toEqual({ delta: 'b' });
  });
});
