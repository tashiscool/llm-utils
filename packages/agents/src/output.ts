/**
 * Structured Output Parsing
 * Parse and validate LLM outputs with Zod schemas
 */

import { z, type ZodSchema, type ZodError } from 'zod';

/**
 * Parse result
 */
export interface ParseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  raw?: string;
}

/**
 * JSON extraction options
 */
export interface JsonExtractionOptions {
  /** Try to fix common JSON issues */
  autoFix?: boolean;
  /** Extract from markdown code blocks */
  extractFromCodeBlock?: boolean;
}

/**
 * Extract JSON from text that may contain markdown or other content
 */
export function extractJson(
  text: string,
  options: JsonExtractionOptions = {}
): string | null {
  const { autoFix = true, extractFromCodeBlock = true } = options;

  let content = text.trim();

  // Try to extract from markdown code block
  if (extractFromCodeBlock) {
    const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch?.[1]) {
      content = codeBlockMatch[1].trim();
    }
  }

  // Try to find JSON object or array
  const jsonMatch = content.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (jsonMatch?.[1]) {
    content = jsonMatch[1];
  }

  if (autoFix) {
    // Fix trailing commas
    content = content.replace(/,(\s*[}\]])/g, '$1');

    // Fix single quotes
    content = content.replace(/'/g, '"');

    // Fix unquoted keys
    content = content.replace(/(\{|,)\s*([a-zA-Z_]\w*)\s*:/g, '$1"$2":');
  }

  return content || null;
}

/**
 * Parse JSON string safely
 */
export function parseJson<T>(
  text: string,
  options: JsonExtractionOptions = {}
): ParseResult<T> {
  try {
    const extracted = extractJson(text, options);
    if (!extracted) {
      return {
        success: false,
        error: 'No JSON found in text',
        raw: text,
      };
    }

    const data = JSON.parse(extracted) as T;
    return { success: true, data, raw: text };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'JSON parse error',
      raw: text,
    };
  }
}

/**
 * Parse and validate with Zod schema
 */
export function parseWithSchema<T>(
  text: string,
  schema: ZodSchema<T>,
  options: JsonExtractionOptions = {}
): ParseResult<T> {
  const jsonResult = parseJson<unknown>(text, options);

  if (!jsonResult.success) {
    return {
      success: false,
      error: jsonResult.error,
      raw: text,
    };
  }

  try {
    const data = schema.parse(jsonResult.data);
    return { success: true, data, raw: text };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join(', ');
      return {
        success: false,
        error: `Validation failed: ${issues}`,
        raw: text,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Validation error',
      raw: text,
    };
  }
}

/**
 * Create a parser for a specific schema
 */
export function createParser<T>(
  schema: ZodSchema<T>,
  options: JsonExtractionOptions = {}
): (text: string) => ParseResult<T> {
  return (text: string) => parseWithSchema(text, schema, options);
}

/**
 * Output parser with retry logic
 */
export interface ParserWithRetry<T> {
  parse: (text: string) => ParseResult<T>;
  parseOrThrow: (text: string) => T;
  getPromptInstructions: () => string;
}

/**
 * Create a parser with prompt instructions
 */
export function createSchemaParser<T extends z.ZodRawShape>(
  name: string,
  schema: z.ZodObject<T>,
  description?: string
): ParserWithRetry<z.infer<typeof schema>> {
  type OutputType = z.infer<typeof schema>;

  function parse(text: string): ParseResult<OutputType> {
    return parseWithSchema(text, schema);
  }

  function parseOrThrow(text: string): OutputType {
    const result = parse(text);
    if (!result.success) {
      throw new Error(result.error);
    }
    return result.data!;
  }

  function getPromptInstructions(): string {
    const shape = schema.shape;
    const fields: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      const zodValue = value as ZodSchema;
      let type = 'unknown';
      let desc = '';

      if (zodValue instanceof z.ZodString) {
        type = 'string';
        desc = zodValue.description || '';
      } else if (zodValue instanceof z.ZodNumber) {
        type = 'number';
        desc = zodValue.description || '';
      } else if (zodValue instanceof z.ZodBoolean) {
        type = 'boolean';
        desc = zodValue.description || '';
      } else if (zodValue instanceof z.ZodArray) {
        type = 'array';
        desc = zodValue.description || '';
      } else if (zodValue instanceof z.ZodEnum) {
        type = `enum(${(zodValue.options as string[]).join('|')})`;
        desc = zodValue.description || '';
      } else if (zodValue instanceof z.ZodOptional) {
        type = 'optional';
        desc = '(optional) ' + (zodValue.description || '');
      }

      fields.push(`  "${key}": ${type}${desc ? ` // ${desc}` : ''}`);
    }

    return `Respond with a JSON object following this ${name} schema:
${description ? description + '\n' : ''}
{
${fields.join(',\n')}
}

Respond ONLY with valid JSON, no additional text.`;
  }

  return {
    parse,
    parseOrThrow,
    getPromptInstructions,
  };
}

/**
 * Common output schemas
 */
export const CommonSchemas = {
  /**
   * Yes/No decision with reasoning
   */
  Decision: z.object({
    decision: z.enum(['yes', 'no']).describe('The decision'),
    confidence: z
      .number()
      .min(0)
      .max(1)
      .describe('Confidence level 0-1'),
    reasoning: z.string().describe('Explanation for the decision'),
  }),

  /**
   * Sentiment analysis
   */
  Sentiment: z.object({
    sentiment: z
      .enum(['positive', 'negative', 'neutral', 'mixed'])
      .describe('Overall sentiment'),
    score: z.number().min(-1).max(1).describe('Sentiment score -1 to 1'),
    aspects: z
      .array(
        z.object({
          aspect: z.string(),
          sentiment: z.enum(['positive', 'negative', 'neutral']),
        })
      )
      .optional()
      .describe('Aspect-level sentiment'),
  }),

  /**
   * Entity extraction
   */
  Entities: z.object({
    entities: z.array(
      z.object({
        text: z.string().describe('The entity text'),
        type: z.string().describe('Entity type (person, org, location, etc)'),
        confidence: z.number().min(0).max(1).optional(),
      })
    ),
  }),

  /**
   * Classification
   */
  Classification: z.object({
    label: z.string().describe('The classification label'),
    confidence: z.number().min(0).max(1).describe('Confidence 0-1'),
    alternatives: z
      .array(
        z.object({
          label: z.string(),
          confidence: z.number(),
        })
      )
      .optional()
      .describe('Alternative classifications'),
  }),

  /**
   * Summary
   */
  Summary: z.object({
    summary: z.string().describe('The summary text'),
    keyPoints: z.array(z.string()).describe('Key points'),
    wordCount: z.number().optional().describe('Word count of summary'),
  }),

  /**
   * Action items
   */
  ActionItems: z.object({
    items: z.array(
      z.object({
        action: z.string().describe('The action to take'),
        assignee: z.string().optional().describe('Who should do it'),
        priority: z
          .enum(['high', 'medium', 'low'])
          .optional()
          .describe('Priority level'),
        dueDate: z.string().optional().describe('Due date if mentioned'),
      })
    ),
  }),
};

/**
 * Pre-built parsers for common schemas
 */
export const Parsers = {
  Decision: createSchemaParser(
    'Decision',
    CommonSchemas.Decision,
    'A yes/no decision with confidence and reasoning'
  ),
  Sentiment: createSchemaParser(
    'Sentiment',
    CommonSchemas.Sentiment,
    'Sentiment analysis result'
  ),
  Entities: createSchemaParser(
    'Entities',
    CommonSchemas.Entities,
    'Extracted entities from text'
  ),
  Classification: createSchemaParser(
    'Classification',
    CommonSchemas.Classification,
    'Classification result with confidence'
  ),
  Summary: createSchemaParser(
    'Summary',
    CommonSchemas.Summary,
    'Text summary with key points'
  ),
  ActionItems: createSchemaParser(
    'ActionItems',
    CommonSchemas.ActionItems,
    'Extracted action items'
  ),
};
