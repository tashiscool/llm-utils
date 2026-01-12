import { describe, it, expect } from 'vitest';

describe('useStreaming', () => {
  it('exports composable functions', async () => {
    const module = await import('./useStreaming.js');
    expect(typeof module.useStreaming).toBe('function');
    expect(typeof module.useChunkBuffer).toBe('function');
    expect(typeof module.useTypingIndicator).toBe('function');
    expect(typeof module.useMessageHistory).toBe('function');
  });
});
