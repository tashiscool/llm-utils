/**
 * LangChain Message Builder
 * Build LangChain-compatible messages from various sources
 */

import type { Message, MessageRole } from './memory.js';
import type { ToolCall, ToolResult } from './tools.js';

/**
 * LangChain message types
 */
export type LangChainMessageType =
  | 'human'
  | 'ai'
  | 'system'
  | 'tool'
  | 'function';

/**
 * LangChain base message
 */
export interface LangChainMessage {
  type: LangChainMessageType;
  content: string;
  name?: string;
  additional_kwargs?: Record<string, unknown>;
}

/**
 * LangChain human message
 */
export interface HumanMessage extends LangChainMessage {
  type: 'human';
}

/**
 * LangChain AI message with tool calls
 */
export interface AIMessage extends LangChainMessage {
  type: 'ai';
  tool_calls?: LangChainToolCall[];
}

/**
 * LangChain system message
 */
export interface SystemMessage extends LangChainMessage {
  type: 'system';
}

/**
 * LangChain tool message
 */
export interface ToolMessage extends LangChainMessage {
  type: 'tool';
  tool_call_id: string;
}

/**
 * LangChain tool call format
 */
export interface LangChainToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

/**
 * Message conversion options
 */
export interface ConversionOptions {
  /** Include tool calls in AI messages */
  includeToolCalls?: boolean;
  /** Flatten tool results into content */
  flattenToolResults?: boolean;
  /** Custom role mapping */
  roleMapping?: Partial<Record<MessageRole, LangChainMessageType>>;
}

/**
 * Default role mapping
 */
const defaultRoleMapping: Record<MessageRole, LangChainMessageType> = {
  user: 'human',
  assistant: 'ai',
  system: 'system',
  tool: 'tool',
};

/**
 * Convert standard message to LangChain format
 */
export function toLangChainMessage(
  message: Message,
  options: ConversionOptions = {}
): LangChainMessage {
  const roleMapping = { ...defaultRoleMapping, ...options.roleMapping };
  const type = roleMapping[message.role] || 'human';

  const base: LangChainMessage = {
    type,
    content: message.content,
  };

  if (message.name) {
    base.name = message.name;
  }

  // Handle tool messages
  if (type === 'tool' && message.toolCallId) {
    return {
      ...base,
      tool_call_id: message.toolCallId,
    } as ToolMessage;
  }

  return base;
}

/**
 * Convert array of messages to LangChain format
 */
export function toLangChainMessages(
  messages: Message[],
  options: ConversionOptions = {}
): LangChainMessage[] {
  return messages.map((m) => toLangChainMessage(m, options));
}

/**
 * Convert LangChain message to standard format
 */
export function fromLangChainMessage(lcMessage: LangChainMessage): Message {
  const roleMapping: Record<LangChainMessageType, MessageRole> = {
    human: 'user',
    ai: 'assistant',
    system: 'system',
    tool: 'tool',
    function: 'tool',
  };

  const message: Message = {
    role: roleMapping[lcMessage.type] || 'user',
    content: lcMessage.content,
  };

  if (lcMessage.name) {
    message.name = lcMessage.name;
  }

  if ('tool_call_id' in lcMessage) {
    message.toolCallId = (lcMessage as ToolMessage).tool_call_id;
  }

  return message;
}

/**
 * Convert array of LangChain messages to standard format
 */
export function fromLangChainMessages(
  lcMessages: LangChainMessage[]
): Message[] {
  return lcMessages.map(fromLangChainMessage);
}

/**
 * Create a human message
 */
export function humanMessage(content: string, name?: string): HumanMessage {
  return { type: 'human', content, name };
}

/**
 * Create an AI message
 */
export function aiMessage(
  content: string,
  toolCalls?: LangChainToolCall[]
): AIMessage {
  const msg: AIMessage = { type: 'ai', content };
  if (toolCalls?.length) {
    msg.tool_calls = toolCalls;
  }
  return msg;
}

/**
 * Create a system message
 */
export function systemMessage(content: string): SystemMessage {
  return { type: 'system', content };
}

/**
 * Create a tool message
 */
export function toolMessage(
  content: string,
  toolCallId: string,
  name?: string
): ToolMessage {
  return { type: 'tool', content, tool_call_id: toolCallId, name };
}

/**
 * Convert tool call to LangChain format
 */
export function toLangChainToolCall(call: ToolCall): LangChainToolCall {
  return {
    id: call.id,
    name: call.name,
    args: call.arguments,
  };
}

/**
 * Convert LangChain tool call to standard format
 */
export function fromLangChainToolCall(lcCall: LangChainToolCall): ToolCall {
  return {
    id: lcCall.id,
    name: lcCall.name,
    arguments: lcCall.args,
  };
}

/**
 * Build tool result message
 */
export function buildToolResultMessage(result: ToolResult): ToolMessage {
  let content: string;

  if (result.error) {
    content = `Error: ${result.error}`;
  } else if (typeof result.result === 'string') {
    content = result.result;
  } else {
    content = JSON.stringify(result.result);
  }

  return toolMessage(content, result.toolCallId, result.name);
}

/**
 * Build messages from tool call + result pairs
 */
export function buildToolMessages(
  calls: ToolCall[],
  results: ToolResult[]
): LangChainMessage[] {
  const messages: LangChainMessage[] = [];

  // AI message with tool calls
  const aiMsg = aiMessage('', calls.map(toLangChainToolCall));
  messages.push(aiMsg);

  // Tool result messages
  for (const result of results) {
    messages.push(buildToolResultMessage(result));
  }

  return messages;
}

/**
 * Message builder for complex conversations
 */
export class MessageBuilder {
  private messages: LangChainMessage[] = [];

  /**
   * Add system message
   */
  system(content: string): this {
    this.messages.push(systemMessage(content));
    return this;
  }

  /**
   * Add human message
   */
  human(content: string, name?: string): this {
    this.messages.push(humanMessage(content, name));
    return this;
  }

  /**
   * Add AI message
   */
  ai(content: string, toolCalls?: LangChainToolCall[]): this {
    this.messages.push(aiMessage(content, toolCalls));
    return this;
  }

  /**
   * Add tool result message
   */
  tool(content: string, toolCallId: string, name?: string): this {
    this.messages.push(toolMessage(content, toolCallId, name));
    return this;
  }

  /**
   * Add tool call and result
   */
  toolCallAndResult(call: ToolCall, result: ToolResult): this {
    this.ai('', [toLangChainToolCall(call)]);
    this.messages.push(buildToolResultMessage(result));
    return this;
  }

  /**
   * Add multiple messages
   */
  addMany(messages: Message[]): this {
    for (const msg of messages) {
      this.messages.push(toLangChainMessage(msg));
    }
    return this;
  }

  /**
   * Build the message array
   */
  build(): LangChainMessage[] {
    return [...this.messages];
  }

  /**
   * Build as standard messages
   */
  buildStandard(): Message[] {
    return this.messages.map(fromLangChainMessage);
  }

  /**
   * Clear builder
   */
  clear(): this {
    this.messages = [];
    return this;
  }

  /**
   * Get message count
   */
  get length(): number {
    return this.messages.length;
  }
}

/**
 * Create a message builder
 */
export function createMessageBuilder(): MessageBuilder {
  return new MessageBuilder();
}

/**
 * OpenAI message format conversion
 */
export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  name?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

/**
 * Convert to OpenAI message format
 */
export function toOpenAIMessage(message: LangChainMessage): OpenAIMessage {
  const roleMap: Record<LangChainMessageType, OpenAIMessage['role']> = {
    human: 'user',
    ai: 'assistant',
    system: 'system',
    tool: 'tool',
    function: 'tool',
  };

  const msg: OpenAIMessage = {
    role: roleMap[message.type],
    content: message.content,
  };

  if (message.name) {
    msg.name = message.name;
  }

  if ('tool_call_id' in message) {
    msg.tool_call_id = (message as ToolMessage).tool_call_id;
  }

  if ('tool_calls' in message && (message as AIMessage).tool_calls) {
    msg.tool_calls = (message as AIMessage).tool_calls!.map((tc) => ({
      id: tc.id,
      type: 'function' as const,
      function: {
        name: tc.name,
        arguments: JSON.stringify(tc.args),
      },
    }));
    msg.content = msg.content || null;
  }

  return msg;
}

/**
 * Convert array to OpenAI format
 */
export function toOpenAIMessages(
  messages: LangChainMessage[]
): OpenAIMessage[] {
  return messages.map(toOpenAIMessage);
}

/**
 * Anthropic message format conversion
 */
export interface AnthropicMessage {
  role: 'user' | 'assistant';
  content:
    | string
    | Array<{
        type: 'text' | 'tool_use' | 'tool_result';
        text?: string;
        id?: string;
        name?: string;
        input?: Record<string, unknown>;
        tool_use_id?: string;
        content?: string;
      }>;
}

/**
 * Convert to Anthropic message format
 */
export function toAnthropicMessages(
  messages: LangChainMessage[]
): { system?: string; messages: AnthropicMessage[] } {
  let system: string | undefined;
  const result: AnthropicMessage[] = [];

  for (const msg of messages) {
    if (msg.type === 'system') {
      system = msg.content;
      continue;
    }

    if (msg.type === 'human') {
      result.push({ role: 'user', content: msg.content });
    } else if (msg.type === 'ai') {
      const aiMsg = msg as AIMessage;
      if (aiMsg.tool_calls?.length) {
        const content: AnthropicMessage['content'] = [];
        if (aiMsg.content) {
          content.push({ type: 'text', text: aiMsg.content });
        }
        for (const tc of aiMsg.tool_calls) {
          content.push({
            type: 'tool_use',
            id: tc.id,
            name: tc.name,
            input: tc.args,
          });
        }
        result.push({ role: 'assistant', content });
      } else {
        result.push({ role: 'assistant', content: aiMsg.content });
      }
    } else if (msg.type === 'tool') {
      const toolMsg = msg as ToolMessage;
      // Merge with previous user message or create new one
      const lastMsg = result[result.length - 1];
      if (lastMsg?.role === 'user' && Array.isArray(lastMsg.content)) {
        lastMsg.content.push({
          type: 'tool_result',
          tool_use_id: toolMsg.tool_call_id,
          content: toolMsg.content,
        });
      } else {
        result.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: toolMsg.tool_call_id,
              content: toolMsg.content,
            },
          ],
        });
      }
    }
  }

  return { system, messages: result };
}
