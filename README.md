# LLM Utilities

Production-ready streaming and agent utilities for AI applications. Battle-tested patterns extracted from enterprise workflow automation.

## The "Oh Damn" Moment

```typescript
import { mux, streamToResponse, sse } from "@tashiscool/stream";

export async function POST(req: Request) {
  const combined = mux([
    { name: "llm", stream: getOpenAIStream() },
    { name: "tools", stream: getToolResults() },
  ], { cursor: req.headers.get("x-cursor") });

  return streamToResponse(combined, sse());
}
```

Multiplexed streams. Cursor-based resume. SSE encoding. One import.

---

## All 15 Packages

### Core Bundles
| Package | Description | Install |
|---------|-------------|---------|
| [@tashiscool/stream](./packages/stream) | All streaming utilities | `pnpm add @tashiscool/stream` |
| [@tashiscool/providers](./packages/providers) | 14+ LLM provider configs | `pnpm add @tashiscool/providers` |
| [@tashiscool/agents](./packages/agents) | All agent utilities | `pnpm add @tashiscool/agents` |
| [@tashiscool/vue](./packages/vue) | Vue 3 composables | `pnpm add @tashiscool/vue` |

### Streaming (pick what you need)
| Package | Description | Install |
|---------|-------------|---------|
| [@tashiscool/mux](./packages/mux) | Stream multiplexing + cursors | `pnpm add @tashiscool/mux` |
| [@tashiscool/sse](./packages/sse) | SSE encode/parse | `pnpm add @tashiscool/sse` |
| [@tashiscool/jsonl](./packages/jsonl) | JSONL encode/parse | `pnpm add @tashiscool/jsonl` |

### Agent Utilities (pick what you need)
| Package | Description | Install |
|---------|-------------|---------|
| [@tashiscool/tools](./packages/tools) | Tool definition + execution | `pnpm add @tashiscool/tools` |
| [@tashiscool/memory](./packages/memory) | Token-aware memory trimming | `pnpm add @tashiscool/memory` |
| [@tashiscool/conversation](./packages/conversation) | Conversation threading | `pnpm add @tashiscool/conversation` |
| [@tashiscool/session](./packages/session) | Session management | `pnpm add @tashiscool/session` |
| [@tashiscool/executor](./packages/executor) | Batch tool execution | `pnpm add @tashiscool/executor` |
| [@tashiscool/mcp](./packages/mcp) | Model Context Protocol client | `pnpm add @tashiscool/mcp` |
| [@tashiscool/oauth](./packages/oauth) | OAuth token management | `pnpm add @tashiscool/oauth` |
| [@tashiscool/langchain](./packages/langchain) | LangChain message conversion | `pnpm add @tashiscool/langchain` |

---

## Quick Start

### Install Everything
```bash
pnpm add @tashiscool/stream @tashiscool/providers @tashiscool/agents
```

### Or Just What You Need
```bash
# Just streaming
pnpm add @tashiscool/mux @tashiscool/sse

# Just tools
pnpm add @tashiscool/tools @tashiscool/memory
```

---

## Package Documentation

### @tashiscool/stream

The complete streaming toolkit. Includes all streaming utilities.

```typescript
import {
  // Multiplexing
  mux, muxSimple, createReplayableStream,
  // Cursors
  parseCursor, serializeCursor, createCursor,
  // Transforms
  mapEvents, filterEvents, accumulateDeltas,
  // HTTP Response
  streamToResponse, textStreamResponse,
  sse, jsonl, raw,
  // Parsing
  parseSSEResponse, parseJSONLResponse,
  // Helpers
  createAIEvent, toEventStream,
  // Legacy
  interceptResponseWrites, createChunkAggregator,
  streamJsonLines, parseJsonLines,
} from "@tashiscool/stream";
```

#### Stream Multiplexing
```typescript
import { mux } from "@tashiscool/stream";

const combined = mux([
  { name: "llm", stream: openaiStream },
  { name: "tools", stream: toolStream },
], {
  cursor: savedCursor,  // Resume from disconnect
  bufferSize: 100
});

for await (const event of combined) {
  console.log(event.source, event.type, event.data);
}
```

#### HTTP Response
```typescript
import { streamToResponse, sse, jsonl } from "@tashiscool/stream";

// SSE (OpenAI-style)
return streamToResponse(stream, sse());

// JSONL (Anthropic-style)
return streamToResponse(stream, jsonl());
```

---

### @tashiscool/mux

Stream multiplexing with cursor-based resume. Use this when you need to merge multiple async streams.

```typescript
import { mux, createReplayableStream, parseCursor } from "@tashiscool/mux";

// Merge streams with ordering
const combined = mux([
  { name: "llm", stream: llmStream },
  { name: "tools", stream: toolStream },
]);

// Create replayable stream for late joiners
const { stream, replay, getCursor } = createReplayableStream(source, 1000);

// Consume live
for await (const event of stream()) { ... }

// Replay from cursor
for await (const event of replay(savedCursor)) { ... }
```

---

### @tashiscool/sse

Server-Sent Events encoding and parsing.

```typescript
import { sse, streamToResponse, parseSSEResponse } from "@tashiscool/sse";

// Encode stream as SSE
const response = streamToResponse(eventStream, sse());

// Parse SSE response
const res = await fetch("/api/chat");
for await (const event of parseSSEResponse(res)) {
  console.log(event.data);
}
```

---

### @tashiscool/jsonl

JSON Lines encoding and parsing.

```typescript
import { jsonl, parseJSONLResponse, toJsonLine, fromJsonLine } from "@tashiscool/jsonl";

// Encode single line
const line = toJsonLine({ message: "hello" });

// Parse line
const obj = fromJsonLine(line);

// Parse JSONL response
for await (const event of parseJSONLResponse(response)) {
  console.log(event.data);
}
```

---

### @tashiscool/providers

Unified configuration for 14+ LLM providers.

```typescript
import { getProvider, listProviders, getModelMetadata } from "@tashiscool/providers";

// Get provider config
const anthropic = getProvider("anthropic");
console.log(anthropic.baseUrl); // https://api.anthropic.com/v1

// Check model capabilities
const meta = getModelMetadata("openai", "gpt-4o");
console.log(meta.capabilities);
// { functionCalling: true, vision: true, streaming: true }

// List all providers
listProviders();
// ["openai", "anthropic", "google", "azure", "bedrock", ...]
```

**Supported Providers:** OpenAI, Anthropic, Google (Gemini), Azure OpenAI, Amazon Bedrock, Cohere, Mistral, Groq, Ollama, HuggingFace, Perplexity, DeepSeek, Together AI, OpenRouter

---

### @tashiscool/tools

Tool definition with Zod validation and multi-format export.

```typescript
import { defineTool, toOpenAITool, toAnthropicTool, ToolExecutor } from "@tashiscool/tools";
import { z } from "@tashiscool/tools";

// Define a tool
const searchTool = defineTool({
  name: "web_search",
  description: "Search the web",
  parameters: z.object({
    query: z.string(),
    limit: z.number().optional().default(10),
  }),
  execute: async ({ query, limit }) => {
    return await searchApi(query, limit);
  },
});

// Export for different providers
const openaiFormat = toOpenAITool(searchTool);
const anthropicFormat = toAnthropicTool(searchTool);

// Execute with validation
const executor = new ToolExecutor([searchTool]);
const result = await executor.execute("web_search", { query: "AI news" });
```

---

### @tashiscool/memory

Token-aware conversation memory with trimming strategies.

```typescript
import { createMemory, createSlidingWindowMemory, estimateTokens } from "@tashiscool/memory";

// Basic memory with token limit
const memory = createMemory({
  maxTokens: 4000,
  reserveTokens: 500, // For response
});

memory.add({ role: "user", content: "Hello" });
memory.add({ role: "assistant", content: "Hi there!" });

// Get messages that fit in context
const messages = memory.getMessages();

// Sliding window memory
const sliding = createSlidingWindowMemory({
  maxTokens: 8000,
  preserveSystem: true,
});

// Estimate tokens
const count = estimateTokens("Hello, world!");
```

---

### @tashiscool/conversation

Conversation threading with branches and history.

```typescript
import { ConversationManager, InMemoryThreadStorage } from "@tashiscool/conversation";

const manager = new ConversationManager(new InMemoryThreadStorage());

// Create thread
const thread = await manager.createThread({ title: "Debug Session" });

// Add messages
await manager.addMessage(thread.id, { role: "user", content: "Why is my code slow?" });
await manager.addMessage(thread.id, { role: "assistant", content: "Let me analyze..." });

// Branch conversation for alternative exploration
const branch = await manager.branchThread(thread.id, {
  name: "try-caching",
  fromMessageIndex: 1
});

// Get full history
const history = await manager.getMessages(thread.id);
```

---

### @tashiscool/session

Session management with expiration and auto-save.

```typescript
import { SessionManager, InMemorySessionStorage, createChatSession } from "@tashiscool/session";

const manager = new SessionManager(new InMemorySessionStorage(), {
  defaultTtlMs: 30 * 60 * 1000, // 30 minutes
});

// Create session
const session = await manager.create({ userId: "user_123" });

// Store data
session.set("context", { preferences: { theme: "dark" } });
session.set("history", []);

// Auto-extend on activity
await manager.touch(session.id);

// Create chat session with message history
const chat = createChatSession({ maxMessages: 100 });
chat.addMessage({ role: "user", content: "Hello" });
```

---

### @tashiscool/executor

Batch tool execution with concurrency, dependencies, and caching.

```typescript
import { createBatchExecutor, BatchExecutor } from "@tashiscool/executor";

const executor = createBatchExecutor(tools, {
  maxConcurrency: 5,
  strategy: "adaptive",  // Respects dependencies
  defaultRetries: 2,
  enableCache: true,
  cacheTtlMs: 60000,
});

// Execute with dependencies
const results = await executor.execute([
  { id: "1", name: "fetch_user", arguments: { id: 123 } },
  { id: "2", name: "fetch_orders", arguments: { userId: 123 }, dependsOn: ["1"] },
  { id: "3", name: "send_email", arguments: { orderId: 456 }, dependsOn: ["2"] },
], (progress) => {
  console.log(`${progress.completed}/${progress.total} complete`);
});
```

---

### @tashiscool/mcp

Model Context Protocol client for tool servers.

```typescript
import { McpServerManager, createMcpManager, McpToolAdapter } from "@tashiscool/mcp";

// Create MCP manager
const manager = createMcpManager();

// Connect to MCP servers
await manager.connect("filesystem", {
  command: "npx",
  args: ["-y", "@anthropic/mcp-server-filesystem", "/allowed/path"],
});

// List available tools
const tools = await manager.listTools("filesystem");

// Call a tool
const result = await manager.callTool("filesystem", "read_file", {
  path: "/allowed/path/file.txt"
});

// Adapt MCP tools for use with agents
const adapter = new McpToolAdapter(manager);
const agentTools = await adapter.getTools("filesystem");
```

---

### @tashiscool/oauth

OAuth token management with auto-refresh.

```typescript
import { OAuthTokenManager, createOAuthManager, OAuthProviders } from "@tashiscool/oauth";

const oauth = createOAuthManager({
  storage: customStorage, // Optional, defaults to in-memory
});

// Store token
await oauth.setToken("google", "user_123", {
  accessToken: "...",
  refreshToken: "...",
  expiresAt: Date.now() + 3600000,
});

// Get token (auto-refreshes if expired)
const token = await oauth.getToken("google", "user_123", async (refreshToken) => {
  // Your refresh logic
  return { accessToken: "new_token", expiresAt: Date.now() + 3600000 };
});

// Built-in provider configs
const googleConfig = OAuthProviders.google;
const githubConfig = OAuthProviders.github;
```

---

### @tashiscool/langchain

Convert messages between formats (LangChain, OpenAI, Anthropic).

```typescript
import {
  MessageBuilder,
  toLangChainMessages,
  toOpenAIMessages,
  toAnthropicMessages,
  humanMessage, aiMessage, systemMessage, toolMessage
} from "@tashiscool/langchain";

// Build messages fluently
const builder = new MessageBuilder()
  .system("You are a helpful assistant")
  .human("What is 2+2?")
  .ai("The answer is 4")
  .tool({ name: "calculator", result: "4" });

// Export to different formats
const langchainMsgs = builder.toLangChain();
const openaiMsgs = builder.toOpenAI();
const anthropicMsgs = builder.toAnthropic();

// Or convert directly
const messages = [
  { role: "user", content: "Hello" },
  { role: "assistant", content: "Hi!" },
];

const lcFormat = toLangChainMessages(messages);
const oaiFormat = toOpenAIMessages(messages);
const anthropicFormat = toAnthropicMessages(messages);
```

---

### @tashiscool/vue

Vue 3 composables for streaming UI.

```typescript
import { useStreaming, useTypingIndicator, useMessageHistory } from "@tashiscool/vue";

// In your component
const { messages, isStreaming, streamMessage, abort } = useStreaming({
  onChunk: (delta) => console.log(delta),
  onComplete: (message) => saveToHistory(message),
  onError: (error) => showError(error),
});

// Start streaming
await streamMessage(async function* () {
  const response = await fetch("/api/chat", { method: "POST" });
  for await (const chunk of parseSSEResponse(response)) {
    yield chunk.data.delta;
  }
});

// Typing indicator
const { isTyping, startTyping, stopTyping } = useTypingIndicator({
  timeout: 3000,
});

// Message history with persistence
const { messages, addMessage, clearHistory } = useMessageHistory({
  storageKey: "chat-history",
  maxMessages: 100,
});
```

---

## How It All Works Together

### Complete Chat API Example

```typescript
import { mux, streamToResponse, sse } from "@tashiscool/stream";
import { getProvider } from "@tashiscool/providers";
import { defineTool, ToolExecutor } from "@tashiscool/tools";
import { createMemory } from "@tashiscool/memory";
import { SessionManager, InMemorySessionStorage } from "@tashiscool/session";

// Setup
const sessions = new SessionManager(new InMemorySessionStorage());
const memory = createMemory({ maxTokens: 8000 });
const tools = [
  defineTool({
    name: "search",
    description: "Search the web",
    parameters: z.object({ query: z.string() }),
    execute: async ({ query }) => searchWeb(query),
  }),
];
const executor = new ToolExecutor(tools);

// API Route
export async function POST(req: Request) {
  const { sessionId, message } = await req.json();

  // Get or create session
  const session = await sessions.getOrCreate(sessionId);

  // Add to memory
  memory.add({ role: "user", content: message });

  // Create LLM stream
  async function* llmStream() {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: "gpt-4",
        messages: memory.getMessages(),
        tools: tools.map(t => toOpenAITool(t)),
        stream: true,
      }),
    });

    for await (const event of parseSSEResponse(response)) {
      yield event.data;
    }
  }

  // Create tool stream
  async function* toolStream() {
    // Tool results would be yielded here
  }

  // Multiplex and return
  const combined = mux([
    { name: "llm", stream: llmStream() },
    { name: "tools", stream: toolStream() },
  ], { cursor: req.headers.get("x-cursor") });

  return streamToResponse(combined, sse());
}
```

### Vue Frontend

```vue
<script setup>
import { useStreaming } from "@tashiscool/vue";
import { parseSSEResponse } from "@tashiscool/sse";

const { messages, isStreaming, streamMessage } = useStreaming();

async function sendMessage(text) {
  await streamMessage(async function* () {
    const response = await fetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: text }),
    });

    for await (const event of parseSSEResponse(response)) {
      if (event.source === "llm") {
        yield event.data.delta;
      }
    }
  });
}
</script>

<template>
  <div v-for="msg in messages" :key="msg.id">
    {{ msg.content }}
  </div>
  <div v-if="isStreaming">Thinking...</div>
</template>
```

---

## Why These Libraries?

Extracted from [n8n](https://n8n.io), handling millions of AI workflows in production:

- **Battle-tested**: Real error handling, not happy-path examples
- **TypeScript-first**: Full type inference, no `any` types
- **Tree-shakeable**: Import only what you need
- **Zero lock-in**: Each package works standalone
- **Framework-agnostic**: Works with Next.js, Express, Hono, Bun, Deno

---

## Development

```bash
pnpm install
pnpm build
pnpm test
```

## License

MIT
