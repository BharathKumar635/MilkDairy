import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { BackendClient } from '../services/backendClient.js';
import { dashboardTools } from './dashboardTools.js';
import { milkProductTools } from './milkProductTools.js';
import { farmerTools } from './farmerTools.js';
import { animalTools } from './animalTools.js';
import { medicineTools } from './medicineTools.js';
import { feedProductTools } from './feedProductTools.js';
import { productManagementTools } from './productManagementTools.js';

export interface ToolModule {
  name: string;
  tools: string[];
  register: (server: McpServer, client: BackendClient) => void;
}

const toolModules: ToolModule[] = [
  dashboardTools,
  milkProductTools,
  farmerTools,
  animalTools,
  medicineTools,
  feedProductTools,
  productManagementTools,
];

export function getRegisteredToolNames(): string[] {
  return toolModules.flatMap((mod) => mod.tools);
}

export function registerTools(server: McpServer, client: BackendClient): string[] {
  const registered: string[] = [];

  for (const mod of toolModules) {
    mod.register(server, client);
    registered.push(mod.name);
  }

  return registered;
}
