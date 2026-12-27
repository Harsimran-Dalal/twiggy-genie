import { handleMcpRequest } from "@/lib/mcp/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export {
  handleMcpRequest as POST,
  handleMcpRequest as GET,
  handleMcpRequest as DELETE,
  handleMcpRequest as HEAD,
  handleMcpRequest as OPTIONS,
  handleMcpRequest as PUT,
  handleMcpRequest as PATCH,
};
