/**
 * @tashiscool/langchain
 * LangChain message builder utilities
 */

export {
  toLangChainMessage,
  toLangChainMessages,
  fromLangChainMessage,
  fromLangChainMessages,
  humanMessage,
  aiMessage,
  systemMessage,
  toolMessage,
  toLangChainToolCall,
  fromLangChainToolCall,
  buildToolResultMessage,
  buildToolMessages,
  MessageBuilder,
  createMessageBuilder,
  toOpenAIMessage,
  toOpenAIMessages,
  toAnthropicMessages,
} from '@tashiscool/agents';

export type {
  LangChainMessageType,
  LangChainMessage,
  HumanMessage,
  AIMessage,
  SystemMessage,
  ToolMessage,
  LangChainToolCall,
  ConversionOptions,
  OpenAIMessage,
  AnthropicMessage,
} from '@tashiscool/agents';
