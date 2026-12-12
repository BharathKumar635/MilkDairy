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
        title: 'Submit Pending Farmer',
        description:
          'Submit a new farmer record to the Updates queue for owner approval with farmerName, phoneNumber, and village. Automatically assigns a unique 5-digit Farmer ID. Does not become permanent until approved by the owner.',
        inputSchema: {
          farmerName: z.string().trim().min(2, 'Farmer name must be at least 2 characters'),
          phoneNumber: z.string().trim().min(7, 'Valid phone number is required'),
          village: z.string().trim().min(2, 'Village name is required'),
          address: z.string().trim().optional(),
        },
      },
      async ({ farmerName, phoneNumber, village, address }) => {
        try {
          const result = await client.createPendingUpdate('farmer', {
            farmerName,
            phoneNumber,
            village,
            ...(address !== undefined ? { address } : {}),
          });
          return toolSuccess(result);
        } catch (error) {
          return toolError('submit pending farmer', error);
        }
      }
    );

    server.registerTool(
      'update_farmer',
      {
        title: 'Update Approved Farmer',
        description:
          'Update an existing approved Milk Dairy farmer by their 5-digit farmerId.',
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
        title: 'Delete Approved Farmer',
        description: 'Delete an existing approved Milk Dairy farmer using their 5-digit farmerId.',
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
        title: 'List Approved Farmers',
        description:
          'Retrieve approved Milk Dairy farmers from MongoDB, optionally filtered by village name (case-insensitive).',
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
