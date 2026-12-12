import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { BackendClient } from '../services/backendClient.js';

export interface ToolModule {
  name: string;
  register: (server: McpServer, client: BackendClient) => void;
}

/**
 * Registry for domain MCP tool modules.
 * Business operation tools will be registered here in subsequent phases.
 */
const toolModules: ToolModule[] = [];

export function registerTools(server: McpServer, client: BackendClient): string[] {
  const registered: string[] = [];

  for (const mod of toolModules) {
    mod.register(server, client);
    registered.push(mod.name);
  }

  return registered;
}
