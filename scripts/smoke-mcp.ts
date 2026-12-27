import { McpSmokeError, runMcpSmoke } from "./mcp-smoke";

try {
  const [target = "http://localhost:3000", ...extra] = process.argv.slice(2);
  if (extra.length)
    throw new McpSmokeError("Usage: npm run smoke:mcp -- [simulator URL]");
  await runMcpSmoke(target, console.log);
  console.log("MCP smoke passed.");
} catch (error) {
  console.error(
    error instanceof McpSmokeError
      ? error.message
      : "MCP smoke failed unexpectedly.",
  );
  process.exitCode = 1;
}
