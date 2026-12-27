import "server-only";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { apiJson } from "@/lib/api-response";
import { authenticateBearer, readBearerToken } from "@/lib/auth/credentials";
import { getAuthOrigin } from "@/lib/auth/settings";
import { getDatabase } from "@/lib/db";
import { log } from "@/lib/logger";
import { commerceTools } from "./commerce-tools";

function protocolError(
  status: number,
  code: number,
  message: string,
  headers?: HeadersInit,
) {
  return apiJson(
    { jsonrpc: "2.0", id: null, error: { code, message } },
    { status, headers },
  );
}

export async function handleMcpRequest(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin !== null && origin !== getAuthOrigin()) {
      return protocolError(403, -32000, "This request origin is not allowed.");
    }
    const db = readBearerToken(request.headers) ? getDatabase() : null;
    const principal = db && (await authenticateBearer(db, request.headers));
    if (!db || !principal) {
      return protocolError(
        401,
        -32000,
        "A valid Twiggy bearer token is required.",
        { "WWW-Authenticate": "Bearer" },
      );
    }
    if (request.method !== "POST") {
      return protocolError(405, -32000, "Method not allowed.", {
        Allow: "POST",
      });
    }

    const server = new Server(
      { name: "twiggy-genie", version: "0.1.0" },
      { capabilities: { tools: {} } },
    );
    const tools = commerceTools(db, principal);
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: tools.map(({ tool }) => tool),
    }));
    server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      const entry = tools.find(({ tool }) => tool.name === params.name);
      if (!entry)
        throw new McpError(ErrorCode.InvalidParams, "Unknown Twiggy tool.");
      return entry.call(params.arguments);
    });
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      maxRequestBodySize: 32 * 1024,
    });
    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request);
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "no-store");
      return new Response(response.body, { status: response.status, headers });
    } finally {
      await server.close();
    }
  } catch {
    log("error", "mcp.request_failed");
    return protocolError(500, -32603, "The request could not be completed.");
  }
}
