import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';

export const dashboardTools: ToolModule = {
  name: 'dashboard',
  tools: ['get_dashboard_stats'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'get_dashboard_stats',
      {
        title: 'Get Milk Dairy Dashboard Statistics',
        description:
          'Fetch live Milk Dairy organization statistics for approved records: registeredFarmers, totalDoctors, animalsTreated, registeredVillages, and totalAnimals.',
      },
      async () => {
        try {
          const stats = await client.getDashboardStats();
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(stats, null, 2),
              },
            ],
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch dashboard stats';
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Error fetching dashboard statistics: ${message}`,
              },
            ],
          };
        }
      }
    );
  },
};
