import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { hasN8nKey } from "@/lib/ai/integration-key";
import { createToolServer } from "@/lib/ai/mcp";
import { getAiSettings } from "@/lib/dal/ai";

const refuse = (status: number, message: string) =>
  Response.json(
    { jsonrpc: "2.0", id: null, error: { code: -32000, message } },
    { status }
  );

/**
 * The MCP server for n8n. The login check does not cover /api, so the secret
 * key is checked here, before anything else is read.
 */
export async function POST(request: Request) {
  try {
    if (!(await hasN8nKey(request))) return refuse(401, "Not allowed.");
    const { enabled, documents } = await getAiSettings();
    if (!enabled) {
      return refuse(403, "AI features are switched off.");
    }
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
      maxRequestBodySize: 256 * 1024,
    });
    await createToolServer({ role: "automation" }, { documents }).connect(transport);
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("MCP request failed:", error);
    return refuse(500, "Something went wrong.");
  }
}
