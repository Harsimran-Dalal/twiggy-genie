import "server-only";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError } from "@/lib/errors";
import {
  cartOutput,
  commerceErrorOutput,
  menuOutput,
  orderOutput,
  placeOutput,
  previewOutput,
  restaurantSearchOutput,
} from "@/lib/commerce/output";

const outputs = {
  search_restaurants: restaurantSearchOutput,
  get_menu: menuOutput,
  add_to_cart: cartOutput,
  view_cart: cartOutput,
  preview_order: previewOutput,
  place_order: placeOutput,
  track_order: orderOutput,
  cancel_order: orderOutput,
};
export type ToolName = keyof typeof outputs;
export type ToolOutput<N extends ToolName> = z.output<(typeof outputs)[N]>;
export const modelToolNames = [
  "search_restaurants",
  "get_menu",
  "view_cart",
] as const;
export type ModelTool = (typeof modelToolNames)[number];
const limit = 7_000;
let staticMetadata:
  | {
      origin: string;
      expires: number;
      descriptions: Record<ModelTool, string | undefined>;
    }
  | undefined;

export async function connectGenieMcp(
  origin: string,
  token: string,
  signal: AbortSignal,
) {
  // Origin is server configuration, never derived from request headers or model output.
  const endpoint = new URL("/mcp", origin);
  const client = new Client({ name: "twiggy-genie-chat", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: (input, init) => fetch(input, { ...init, redirect: "error" }),
  });
  try {
    await client.connect(transport, { signal, timeout: limit });
    // Cache only the static names and descriptions. Every turn still authenticates
    // and creates its own SDK client, connection and tool executions.
    let metadata = staticMetadata;
    if (
      !metadata ||
      metadata.origin !== origin ||
      metadata.expires <= Date.now()
    ) {
      const { tools } = await client.listTools(undefined, {
        signal,
        timeout: limit,
      });
      const discovered = new Map(tools.map((tool) => [tool.name, tool]));
      if (Object.keys(outputs).some((name) => !discovered.has(name)))
        throw new ApiError(
          "MCP_TOOLS_UNAVAILABLE",
          503,
          "Genie could not load the ordering tools.",
        );
      const descriptions = Object.fromEntries(
        modelToolNames.map((name) => [name, discovered.get(name)?.description]),
      ) as Record<ModelTool, string | undefined>;
      metadata = { origin, expires: Date.now() + 300_000, descriptions };
      staticMetadata = metadata;
    }
    return {
      descriptions: metadata.descriptions,
      async call<N extends ToolName>(
        name: N,
        args: Record<string, unknown> = {},
      ): Promise<ToolOutput<N>> {
        signal.throwIfAborted();
        let raw;
        try {
          raw = await client.callTool({ name, arguments: args }, undefined, {
            signal,
            timeout: limit,
          });
        } catch {
          throw new ApiError(
            "MCP_CALL_FAILED",
            503,
            "The ordering tool did not respond. Check the cart or order before trying again.",
          );
        }
        const result = CallToolResultSchema.parse(raw);
        if (result.isError) {
          const failure = commerceErrorOutput.parse(
            result.structuredContent,
          ).error;
          throw new ApiError(failure.code, 422, failure.message);
        }
        return outputs[name].parse(result.structuredContent) as ToolOutput<N>;
      },
      close: () => client.close(),
    };
  } catch {
    await client.close().catch(() => {});
    throw new ApiError(
      "MCP_UNAVAILABLE",
      503,
      "Genie could not connect to the ordering tools.",
    );
  }
}
export type GenieMcp = Awaited<ReturnType<typeof connectGenieMcp>>;
