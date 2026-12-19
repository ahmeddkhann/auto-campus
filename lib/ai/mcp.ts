import "server-only";

import { createMCPClient } from "@ai-sdk/mcp";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool as McpTool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import type { Mask } from "@/lib/ai/mask";
import { toolsFor } from "@/lib/ai/tools";
import { DOCUMENT_TOOL } from "@/lib/ai/tools/lookups";
import { callTool } from "@/lib/ai/tools/call";
import type { Caller, Tool } from "@/lib/ai/tools/types";
import type { ActionSource } from "@/lib/services/ai-actions";

type Options = {
  mask?: Mask;
  source?: ActionSource;
  /** Whether the documents are switched on. Otherwise their tool is left out. */
  documents?: boolean;
  /** Offers fewer tools than the caller's role has. Never more. */
  only?: (tool: Tool) => boolean;
};

/**
 * Leaves out what only costs tokens, and the defaults: a default in an update
 * tool would tempt the AI to send a field that nobody asked to change.
 */
function inputSchema(input: z.ZodObject) {
  const schema = z.toJSONSchema(input.strict(), {
    io: "input",
    unrepresentable: "any",
    override({ jsonSchema }) {
      delete jsonSchema.default;
      if (jsonSchema.format) delete jsonSchema.pattern;
      // "Some text, or empty" is the same as "some text" to the AI.
      const choices = jsonSchema.anyOf?.filter((item) => item.const !== "");
      if (choices?.length === 1) {
        delete jsonSchema.anyOf;
        Object.assign(jsonSchema, choices[0]);
      }
    },
  });
  delete schema.$schema;
  return schema;
}

function describeTool({ name, description, input, kind }: Tool): McpTool {
  return {
    name,
    description,
    inputSchema: inputSchema(input) as McpTool["inputSchema"],
    annotations: { readOnlyHint: kind === "read" },
  };
}

/**
 * An MCP server that offers one caller their own tools and no others. It is
 * made for each request, so two people can never share one.
 */
export function createToolServer(
  caller: Caller,
  { only = () => true, documents = false, ...options }: Options = {}
) {
  const offered = toolsFor(caller.role).filter(
    (tool) => only(tool) && (documents || tool.name !== DOCUMENT_TOOL)
  );
  const server = new Server(
    { name: "autocampus", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: offered.map(describeTool),
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const result = offered.some((tool) => tool.name === params.name)
      ? await callTool(caller, params.name, params.arguments, options)
      : ({ ok: false, error: `There is no tool called ${params.name}.` } as const);
    return {
      isError: !result.ok,
      content: [
        {
          type: "text" as const,
          text: result.ok ? JSON.stringify(result.data) : result.error,
        },
      ],
    };
  });
  return server;
}

/** Connects our own chats to the server inside the app, without the network. */
export async function openTools(caller: Caller, options: Options = {}) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = createToolServer(caller, options);
  await server.connect(serverSide);
  const client = await createMCPClient({ transport: clientSide });
  return { tools: await client.tools(), close: () => client.close() };
}
