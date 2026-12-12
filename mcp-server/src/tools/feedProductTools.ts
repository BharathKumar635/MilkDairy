import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const feedProductTools: ToolModule = {
  name: 'feed_products',
  tools: ['create_feed_product'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_feed_product',
      {
        title: 'Submit Pending Feed & Product',
        description:
          'Submit a new Feed & Product record to the Updates queue for owner approval with productName, productBrand, numberOfCages, and price.',
        inputSchema: {
          productName: z.string().trim().min(2, 'Product name is required'),
          productBrand: z.string().trim().min(2, 'Product brand is required'),
          numberOfCages: z.number().min(0, 'Number of cages must be non-negative'),
          price: z.number().min(0, 'Price must be non-negative'),
          productType: z.enum(['Feed', 'Supplement']).optional(),
          description: z.string().trim().optional(),
        },
      },
      async (input) => {
        try {
          const result = await client.createPendingUpdate('feed_product', input);
          return toolSuccess(result);
        } catch (error) {
          return toolError('submit pending feed product', error);
        }
      }
    );
  },
};
