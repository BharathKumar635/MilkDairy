import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const medicineTools: ToolModule = {
  name: 'medicines',
  tools: ['create_medicine'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_medicine',
      {
        title: 'Submit Pending Medicine',
        description:
          'Submit a new medicine record to the Updates queue for owner approval with medicineName, brandName, expiryDate (YYYY-MM-DD), and cost. An Order Number is automatically assigned when approved.',
        inputSchema: {
          medicineName: z.string().trim().min(2, 'Medicine name is required'),
          brandName: z.string().trim().min(2, 'Medicine brand name is required'),
          expiryDate: z.string().trim().min(4, 'Valid expiry date (e.g. 2027-12-31) is required'),
          cost: z.number().min(0, 'Cost must be a non-negative number'),
          medicineType: z.string().trim().optional(),
          description: z.string().trim().optional(),
        },
      },
      async (input) => {
        try {
          const result = await client.createPendingUpdate('medicine', input);
          return toolSuccess(result);
        } catch (error) {
          return toolError('submit pending medicine', error);
        }
      }
    );
  },
};
