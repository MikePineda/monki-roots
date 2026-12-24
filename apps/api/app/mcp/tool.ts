import { performance } from 'node:perf_hooks'
import { setImmediate } from 'node:timers/promises'
import type { CallToolResult, McpServer, ToolCallback } from '@modelcontextprotocol/server'
import type * as z from 'zod'
import type { OpenTree } from '#mcp/open_tree'
import { ToolError, toToolError } from '#mcp/tool_error'
import type { ToolSlots } from '#mcp/tool_slots'

/** Of the answer as JSON, which goes twice: as text too. A page of 100 persons takes about 45 KB. */
export const MAX_ANSWER_BYTES = 150_000

/** A question a model can ask. It only reads: there is no other kind. */
export interface ToolDefinition<Input extends z.ZodObject, Output extends z.ZodObject> {
  name: string
  title: string
  description: string
  input: Input
  /** Also what cuts the answer to the fields it names. */
  output: Output
  run(args: z.output<Input>, tree: OpenTree): z.input<Output> | Promise<z.input<Output>>
}

/** So that each tool gets its types from its schemas. */
export function defineTool<Input extends z.ZodObject, Output extends z.ZodObject>(
  tool: ToolDefinition<Input, Output>
): ToolDefinition<Input, Output> {
  return tool
}

export interface McpLogger {
  info(context: object, message: string): void
  error(context: object, message: string): void
}

/** The connection behind a call, and the one tree it opens. */
export interface ToolCaller {
  grantId: number
  open(): Promise<OpenTree>
}

export interface ToolServices {
  logger: McpLogger
  slots: ToolSlots
  /** Aborted when nobody waits for the answer any more. */
  signal?: AbortSignal
}

/**
 * Every tool runs behind this: it waits for a slot, answers the structured
 * content and the same JSON as text, turns a failure into one sentence, and logs
 * which tool, whose connection, how long and how it ended. Never the arguments,
 * a name or the answer.
 */
export function registerTool<Input extends z.ZodObject, Output extends z.ZodObject>(
  server: McpServer,
  caller: ToolCaller,
  { logger, slots, signal }: ToolServices,
  tool: ToolDefinition<Input, Output>
): void {
  const call = async (args: z.output<Input>): Promise<CallToolResult> => {
    const started = performance.now()
    const log = (outcome: string) =>
      logger.info(
        {
          mcp: {
            ...{ tool: tool.name, grantId: caller.grantId, outcome },
            durationMs: Math.round(performance.now() - started),
          },
        },
        'mcp tool call'
      )
    try {
      const work = async () => {
        const tree = await caller.open()
        // The work is all on the one thread: whoever waits for a page goes first.
        await setImmediate()
        if (signal?.aborted) throw ToolError.abandoned()
        const answer = tool.output.parse(await tool.run(args, tree))
        return { content: answer as Record<string, unknown>, text: withinLimit(answer) }
      }
      const { content, text } = await slots.run(caller.grantId, work, signal)
      log('ok')
      return { content: [{ type: 'text', text }], structuredContent: content }
    } catch (error) {
      const { code, message } = toToolError(error)
      if (code === 'internal') {
        // Only its kind and where: a message may quote what was read from the tree.
        const { name, stack } = error instanceof Error ? error : new Error('unknown')
        const at = stack?.split('\n').filter((line) => line.startsWith('    at '))
        logger.error(
          { mcp: { tool: tool.name, grantId: caller.grantId }, name, at },
          'mcp tool failed'
        )
      }
      log(code)
      return { isError: true, content: [{ type: 'text', text: message }] }
    }
  }

  server.registerTool(
    tool.name,
    {
      ...{ title: tool.title, description: tool.description },
      ...{ inputSchema: tool.input, outputSchema: tool.output },
      annotations: {
        title: tool.title,
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    // The SDK reads the arguments with `tool.input` before this runs.
    call as unknown as ToolCallback<Input>
  )
}

function withinLimit(answer: unknown): string {
  const text = JSON.stringify(answer)
  if (Buffer.byteLength(text) <= MAX_ANSWER_BYTES) return text
  throw new ToolError(
    'too_large',
    'The answer is too large. Ask for fewer rows with limit, or for less at once.'
  )
}
