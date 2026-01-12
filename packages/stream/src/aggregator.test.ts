import { describe, it, expect, vi } from 'vitest';
import { createChunkAggregator, type StructuredChunk } from './aggregator.js';

describe('createChunkAggregator', () => {
  it('should create an aggregator with default handlers', () => {
    const aggregator = createChunkAggregator();
    expect(aggregator).toBeDefined();
    expect(typeof aggregator.ingest).toBe('function');
    expect(typeof aggregator.finalizeAll).toBe('function');
    expect(typeof aggregator.getMessages).toBe('function');
  });

  it('should handle begin chunk', async () => {
    const onBegin = vi.fn();
    const aggregator = createChunkAggregator({ onBegin });

    const chunk: StructuredChunk = {
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    };

    const message = await aggregator.ingest(chunk);

    expect(message.nodeId).toBe('node1');
    expect(message.status).toBe('streaming');
    expect(message.content).toBe('');
    expect(onBegin).toHaveBeenCalledWith(message);
  });

  it('should aggregate item chunks', async () => {
    const onItem = vi.fn();
    const aggregator = createChunkAggregator({ onItem });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: 'Hello',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: ' World',
    });

    expect(onItem).toHaveBeenCalledTimes(2);

    const finalMessage = aggregator.getMessage('node1', 0, 0);
    expect(finalMessage?.content).toBe('Hello World');
  });

  it('should handle end chunk', async () => {
    const onEnd = vi.fn();
    const aggregator = createChunkAggregator({ onEnd });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: 'Test content',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'end',
    });

    expect(onEnd).toHaveBeenCalled();
    const message = aggregator.getMessage('node1', 0, 0);
    expect(message?.status).toBe('complete');
    expect(message?.completedAt).toBeDefined();
  });

  it('should handle error chunk', async () => {
    const onError = vi.fn();
    const aggregator = createChunkAggregator({ onError });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'error',
      error: 'Something went wrong',
    });

    expect(onError).toHaveBeenCalled();
    const message = aggregator.getMessage('node1', 0, 0);
    expect(message?.status).toBe('error');
    expect(message?.error).toBe('Something went wrong');
  });

  it('should auto-create message if begin was missed', async () => {
    const onBegin = vi.fn();
    const aggregator = createChunkAggregator({ onBegin });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: 'Direct content',
    });

    expect(onBegin).toHaveBeenCalled();
    const message = aggregator.getMessage('node1', 0, 0);
    expect(message?.content).toBe('Direct content');
  });

  it('should finalize all streaming messages', async () => {
    const onEnd = vi.fn();
    const aggregator = createChunkAggregator({ onEnd });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node2',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.finalizeAll();

    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it('should clear all messages', async () => {
    const aggregator = createChunkAggregator();

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    expect(aggregator.getMessages().size).toBe(1);

    aggregator.clear();

    expect(aggregator.getMessages().size).toBe(0);
  });

  it('should track multiple concurrent streams', async () => {
    const aggregator = createChunkAggregator();

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node2',
      runIndex: 0,
      itemIndex: 0,
      type: 'begin',
    });

    await aggregator.ingest({
      nodeId: 'node1',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: 'Node 1 content',
    });

    await aggregator.ingest({
      nodeId: 'node2',
      runIndex: 0,
      itemIndex: 0,
      type: 'item',
      data: 'Node 2 content',
    });

    expect(aggregator.getMessages().size).toBe(2);
    expect(aggregator.getMessage('node1', 0, 0)?.content).toBe('Node 1 content');
    expect(aggregator.getMessage('node2', 0, 0)?.content).toBe('Node 2 content');
  });
});
