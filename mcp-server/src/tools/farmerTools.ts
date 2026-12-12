import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const farmerTools: ToolModule = {
  name: 'farmers',
  tools: ['create_farmer', 'update_farmer', 'delete_farmer', 'list_farmers'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_farmer',
      {
        title: 'Create Farmer',
        description:
          'Create a new Milk Dairy farmer with farmerName, phoneNumber, and village. Automatically generates a unique 5-digit farmerId in MongoDB.',
        inputSchema: {
          farmerName: z.string().trim().min(2, 'Farmer name must be at least 2 characters'),
          phoneNumber: z.string().trim().min(7, 'Valid phone number is required'),
          village: z.string().trim().min(2, 'Village name is required'),
          address: z.string().trim().optional(),
        },
      },
      async ({ farmerName, phoneNumber, village, address }) => {
        try {
          const result = await client.createFarmer({
            farmerName,
            phoneNumber,
            village,
            ...(address !== undefined ? { address } : {}),
          });
          return toolSuccess(result);
        } catch (error) {
          return toolError('create farmer', error);
        }
      }
    );

    server.registerTool(
      'update_farmer',
      {
        title: 'Update Farmer',
        description:
          'Update an existing Milk Dairy farmer by their 5-digit farmerId. Provide at least one field to update (farmerName, phoneNumber, village, or address).',
        inputSchema: {
          farmerId: z.string().trim().min(1, 'farmerId is required'),
          farmerName: z.string().trim().min(2).optional(),
          phoneNumber: z.string().trim().min(7).optional(),
          village: z.string().trim().min(2).optional(),
          address: z.string().trim().optional(),
        },
      },
      async ({ farmerId, farmerName, phoneNumber, village, address }) => {
        if (
          farmerName === undefined &&
          phoneNumber === undefined &&
          village === undefined &&
          address === undefined
        ) {
          return toolError(
            'update farmer',
            'Provide at least one field to update (farmerName, phoneNumber, village, or address).'
          );
        }

        try {
          const result = await client.updateFarmer(farmerId, {
            ...(farmerName !== undefined ? { farmerName } : {}),
            ...(phoneNumber !== undefined ? { phoneNumber } : {}),
            ...(village !== undefined ? { village } : {}),
            ...(address !== undefined ? { address } : {}),
          });
          return toolSuccess(result);
        } catch (error) {
          return toolError('update farmer', error);
        }
      }
    );

    server.registerTool(
      'delete_farmer',
      {
        title: 'Delete Farmer',
        description: 'Delete an existing Milk Dairy farmer from MongoDB using their 5-digit farmerId.',
        inputSchema: {
          farmerId: z.string().trim().min(1, 'farmerId is required'),
        },
      },
      async ({ farmerId }) => {
        try {
          const result = await client.deleteFarmer(farmerId);
          return toolSuccess(result);
        } catch (error) {
          return toolError('delete farmer', error);
        }
      }
    );

    server.registerTool(
      'list_farmers',
      {
        title: 'List Farmers',
        description:
          'Retrieve Milk Dairy farmers from MongoDB, optionally filtered by village name (case-insensitive).',
        inputSchema: {
          village: z.string().trim().optional(),
        },
      },
      async ({ village }) => {
        try {
          const result = await client.listFarmers(village || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('list farmers', error);
        }
      }
    );
  },
};

