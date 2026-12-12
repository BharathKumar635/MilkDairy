import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const animalTools: ToolModule = {
  name: 'animals',
  tools: ['create_animal', 'update_animal', 'delete_animal'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_animal',
      {
        title: 'Submit Pending Cow / Animal',
        description:
          'Submit a new cow or animal record to the Updates queue for owner approval with respective farmerName and mobileNumber. Automatically assigns a unique 5-digit Animal ID. Does not become permanent until approved by the owner.',
        inputSchema: {
          farmerName: z.string().trim().min(2, 'Farmer name must be at least 2 characters'),
          mobileNumber: z.string().trim().min(7, 'Valid mobile number is required'),
          animalType: z.enum(['Cow', 'Buffalo']).optional(),
          animalName: z.string().trim().optional(),
          breed: z.string().trim().optional(),
          age: z.number().min(0).max(50).optional(),
          gender: z.enum(['Female', 'Male']).optional(),
          village: z.string().trim().optional(),
        },
      },
      async (input) => {
        try {
          const result = await client.createPendingUpdate('animal', input);
          return toolSuccess(result);
        } catch (error) {
          return toolError('submit pending animal', error);
        }
      }
    );

    server.registerTool(
      'update_animal',
      {
        title: 'Update Approved Cow / Animal',
        description:
          'Update an existing approved cow or animal record in MongoDB using its 5-digit animalId.',
        inputSchema: {
          animalId: z.string().trim().min(1, 'animalId is required'),
          farmerName: z.string().trim().min(2).optional(),
          mobileNumber: z.string().trim().min(7).optional(),
          animalType: z.enum(['Cow', 'Buffalo']).optional(),
          animalName: z.string().trim().optional(),
          breed: z.string().trim().optional(),
          age: z.number().min(0).max(50).optional(),
          gender: z.enum(['Female', 'Male']).optional(),
          village: z.string().trim().optional(),
        },
      },
      async ({ animalId, ...updates }) => {
        const hasAnyUpdate = Object.values(updates).some((v) => v !== undefined);
        if (!hasAnyUpdate) {
          return toolError(
            'update animal',
            'Provide at least one field to update (e.g., farmerName, mobileNumber, animalType, breed, age, gender, or village).'
          );
        }

        try {
          const result = await client.updateAnimal(animalId, updates);
          return toolSuccess(result);
        } catch (error) {
          return toolError('update animal', error);
        }
      }
    );

    server.registerTool(
      'delete_animal',
      {
        title: 'Delete Approved Cow / Animal',
        description:
          'Delete an existing approved cow or animal record from MongoDB using its 5-digit animalId.',
        inputSchema: {
          animalId: z.string().trim().min(1, 'animalId is required'),
        },
      },
      async ({ animalId }) => {
        try {
          const result = await client.deleteAnimal(animalId);
          return toolSuccess(result);
        } catch (error) {
          return toolError('delete animal', error);
        }
      }
    );
  },
};
