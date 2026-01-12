# LLM Utils

Production-ready streaming and agent utilities for AI applications. Battle-tested in enterprise workflow automation.

## The "Oh Damn" Moment

```typescript
import { mux, streamToResponse, sse } from "@tashiscool/stream";

// Merge LLM + tool streams with cursor-based resume
export async function POST(req: Request) {
  const combined = mux([
    { name: "llm", stream: getOpenAIStream() },
    { name: "tools", stream: getToolResults() },
  ], { cursor: req.headers.get("x-cursor") });

  return streamToResponse(combined, sse());
}
```

That's it. Multiplexed streams. Cursor-based resume. SSE encoding. One import.

## Packages

| Package | Description |
|---------|-------------|
| [@tashiscool/stream](./packages/stream) | Stream multiplexing, SSE/JSONL encoding, cursor resume |
| [@tashiscool/providers](./packages/providers) | Unified interface for 14+ LLM providers |
| [@tashiscool/agents](./packages/agents) | Tools, memory, sessions, batch execution |
| [@tashiscool/vue](./packages/vue) | Vue 3 composables for streaming UI |

## Installation

```bash
pnpm add @tashiscool/stream @tashiscool/providers @tashiscool/agents
```

---

## @tashiscool/stream

### Stream Multiplexing with Cursors

Merge multiple async streams with stable ordering and cursor-based resume:

```typescript
import { mux, parseCursor, serializeCursor } from "@tashiscool/stream";

const combined = mux([
  { name: "llm", stream: openaiStream },
  { name: "tools", stream: toolResultStream },
], {
  cursor: request.headers.get("x-cursor"), // Resume from disconnect
  bufferSize: 100,
});

for await (const event of combined) {
  console.log(event.source, event.type, event.data);
  // llm, delta, { content: "Hello" }
  // tools, tool_result, { name: "search", result: [...] }
}
```

### HTTP Response Helpers

Turn any async stream into a proper HTTP response:

```typescript
import { streamToResponse, sse, jsonl, raw } from "@tashiscool/stream";

// Server-Sent Events (OpenAI-style)
return streamToResponse(stream, sse());

// JSON Lines (Anthropic-style)
return streamToResponse(stream, jsonl());

// Raw text chunks
return streamToResponse(stream, raw());
```

### Parse Incoming Streams

```typescript
import { parseSSEResponse, parseJSONLResponse } from "@tashiscool/stream";

// Parse OpenAI SSE response
const response = await fetch("https://api.openai.com/v1/chat/completions", { ... });
for await (const event of parseSSEResponse(response)) {
  console.log(event.data); // Parsed delta
}
```

### Replayable Streams with Buffer

```typescript
import { createReplayableStream } from "@tashiscool/stream";

const { stream, replay, getCursor } = createReplayableStream(source, 1000);

// First consumer gets live stream
for await (const event of stream()) { ... }

// Late joiners can replay from cursor
for await (const event of replay(savedCursor)) { ... }
```

### Stream Transformers

```typescript
import { mapEvents, filterEvents, accumulateDeltas } from "@tashiscool/stream";

// Transform events
const mapped = mapEvents(stream, event => ({
  ...event,
  data: { ...event.data, enriched: true }
}));

// Filter by type
const deltas = filterEvents(stream, e => e.type === 'delta');

// Accumulate text deltas
const accumulated = accumulateDeltas(stream);
for await (const event of accumulated) {
  console.log(event.data.accumulated); // Full text so far
}
```

---

## @tashiscool/providers

### Unified Provider Interface

```typescript
import { getProvider, listProviders, getModelMetadata } from "@tashiscool/providers";

// Get provider configuration
const anthropic = getProvider("anthropic");
console.log(anthropic.baseUrl); // https://api.anthropic.com/v1

// Check model capabilities
const meta = getModelMetadata("openai", "gpt-4o");
console.log(meta.capabilities);
// { functionCalling: true, vision: true, streaming: true }

// List all providers
console.log(listProviders()); // ["openai", "anthropic", "google", ...]
```

### All 14+ Providers

OpenAI, Anthropic, Google (Gemini), Azure OpenAI, Amazon Bedrock, Cohere, Mistral, Groq, Ollama, HuggingFace, Perplexity, DeepSeek, Together AI, OpenRouter

---

## @tashiscool/agents

### Tool Definition with Validation

```typescript
import { ToolWrapper, createToolFromFunction, executeToolCall } from "@tashiscool/agents";
import { z } from "zod";

const searchTool = new ToolWrapper({
  name: "web_search",
  description: "Search the web",
  schema: z.object({
    query: z.string(),
    limit: z.number().optional().default(10),
  }),
  execute: async ({ query, limit }) => {
    return await searchApi(query, limit);
  },
});

// Execute with validation
const result = await searchTool.call({ query: "LLM streaming best practices" });
```

### Batch Execution with Dependencies

```typescript
import { createBatchExecutor } from "@tashiscool/agents";

const executor = createBatchExecutor(tools, {
  maxConcurrency: 5,
  strategy: "adaptive", // Respects dependencies
  defaultRetries: 2,
  enableCache: true,
});

const results = await executor.execute([
  { id: "1", name: "fetch_user", arguments: { id: 123 } },
  { id: "2", name: "fetch_orders", arguments: { userId: 123 }, dependsOn: ["1"] },
  { id: "3", name: "send_email", arguments: { ... }, dependsOn: ["2"] },
]);
```

### Memory Management

```typescript
import { trimMemory, TokenCounter } from "@tashiscool/agents";

const counter = new TokenCounter({ model: "gpt-4" });

// Trim history to fit context window
const trimmed = await trimMemory(messages, counter, {
  maxTokens: 4000,
  strategy: "sliding", // or "summarize"
  preserveSystem: true,
});
```

### Conversation Threading

```typescript
import { ConversationManager, InMemoryConversationStore } from "@tashiscool/agents";

const manager = new ConversationManager(new InMemoryConversationStore());

// Create conversation with branches
const conv = await manager.create({ title: "Debug session" });
await manager.addMessage(conv.id, { role: "user", content: "Why is my code slow?" });

// Branch for alternative exploration
const branch = await manager.branch(conv.id, "try-caching");
await manager.addMessage(conv.id, message, { branchId: branch.id });
```

### Session Management

```typescript
import { SessionManager, InMemorySessionStore } from "@tashiscool/agents";

const sessions = new SessionManager(new InMemorySessionStore(), {
  defaultTtlMs: 30 * 60 * 1000, // 30 minutes
  autoSave: true,
});

const session = await sessions.create({ userId: "user_123" });
session.set("context", { preferences: { ... } });

// Auto-extends on activity
await sessions.touch(session.id);
```

---

## @tashiscool/vue

### Streaming UI Composables

```typescript
import { useStreaming, useTypingIndicator } from "@tashiscool/vue";

const { messages, isStreaming, streamMessage, abort } = useStreaming({
  onChunk: (delta) => console.log(delta),
  onComplete: (fullMessage) => saveToHistory(fullMessage),
});

// Start streaming
await streamMessage(async function* () {
  const response = await fetch("/api/chat", { method: "POST", ... });
  for await (const chunk of parseSSEResponse(response)) {
    yield chunk.data.delta;
  }
});

// Show typing indicator
const { isTyping, startTyping, stopTyping } = useTypingIndicator();
```

---

## Why These Libraries?

Extracted from [n8n](https://n8n.io), handling millions of AI workflows in production:

- **Battle-tested**: Real error handling, not happy-path examples
- **TypeScript-first**: Full type inference, no `any` types
- **Zero dependencies**: Only `zod` for schema validation
- **Framework-agnostic**: Works with Next.js, Express, Hono, Bun, Deno

## Development

```bash
pnpm install
pnpm build
pnpm test
```

## License

MIT
