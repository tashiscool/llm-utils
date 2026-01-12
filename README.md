# LLM Utils

A collection of production-ready utilities for building AI/LLM applications. Extracted from battle-tested patterns in enterprise workflow automation.

## Packages

| Package | Description | Status |
|---------|-------------|--------|
| [@llm-utils/stream](./packages/stream) | Streaming utilities for real-time LLM responses | Beta |
| [@llm-utils/providers](./packages/providers) | Unified interface across 14+ LLM providers | Beta |
| [@llm-utils/agents](./packages/agents) | Agent, tool, and memory utilities | Beta |

## Installation

```bash
# Install individual packages
pnpm add @llm-utils/stream
pnpm add @llm-utils/providers
pnpm add @llm-utils/agents

# Or install all
pnpm add @llm-utils/stream @llm-utils/providers @llm-utils/agents
```

## Quick Start

### Streaming LLM Responses

```typescript
import { interceptResponseWrites, createChunkAggregator } from '@llm-utils/stream';

const aggregator = createChunkAggregator({
  onItem: (message, delta) => console.log(delta)
});

interceptResponseWrites(res, {
  transform: (chunk) => aggregator.ingest(JSON.parse(chunk))
});
```

### Multi-Provider LLM Access

```typescript
import { getProvider, getModelMetadata } from '@llm-utils/providers';

const provider = getProvider('anthropic');
const metadata = getModelMetadata('anthropic', 'claude-3-5-sonnet');

console.log(metadata.capabilities); // { functionCalling: true, vision: true }
```

### Building Agents with Tools

```typescript
import { ToolWrapper, trimMemory, parseStructuredOutput } from '@llm-utils/agents';

const tool = new ToolWrapper({
  name: 'calculator',
  schema: z.object({ expression: z.string() }),
  execute: async ({ expression }) => eval(expression)
});

// Token-aware memory trimming
const trimmedHistory = await trimMemory(messages, tokenCounter, 4000);

// Parse LLM structured output
const result = await parseStructuredOutput(llmResponse, schema);
```

## Why These Libraries?

These patterns were extracted from [n8n](https://n8n.io), a production workflow automation platform handling millions of AI workflows. They solve real problems:

- **Streaming**: Handle real-time LLM responses without breaking HTTP semantics
- **Multi-Provider**: Switch between OpenAI, Anthropic, Google, etc. with unified interface
- **Agents**: Build reliable tool-calling agents with proper memory management

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Type check
pnpm typecheck
```

## Publishing

This repo uses [Changesets](https://github.com/changesets/changesets) for versioning:

```bash
# Create a changeset
pnpm changeset

# Version packages
pnpm version-packages

# Publish to npm
pnpm release
```

## License

MIT
