import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const doctorTools: ToolModule = {
  name: 'doctors',
  tools: ['create_doctor', 'update_doctor', 'delete_doctor'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_doctor',
      {
        title: 'Submit Pending Doctor',
        description:
          'Submit a new doctor record to the Updates queue for owner approval with doctorName and phoneNumber. Automatically assigns a unique 5-digit Doctor ID. Does not become permanent until approved by the owner.',
        inputSchema: {
          doctorName: z.string().trim().min(2, 'Doctor name must be at least 2 characters'),
          phoneNumber: z.string().trim().min(7, 'Valid phone number is required'),
          professionalDetails: z.string().trim().optional(),
        },
      },
      async ({ doctorName, phoneNumber, professionalDetails }) => {
        try {
          const result = await client.createPendingUpdate('doctor', {
            doctorName,
            phoneNumber,
            ...(professionalDetails !== undefined ? { professionalDetails } : {}),
          });
          return toolSuccess(result);
        } catch (error) {
          return toolError('submit pending doctor', error);
        }
      }
    );

    server.registerTool(
      'update_doctor',
      {
        title: 'Update Approved Doctor',
        description:
          'Update an existing approved Milk Dairy doctor by their 5-digit doctorId.',
        inputSchema: {
          doctorId: z.string().trim().min(1, 'doctorId is required'),
          doctorName: z.string().trim().min(2).optional(),
          phoneNumber: z.string().trim().min(7).optional(),
          professionalDetails: z.string().trim().optional(),
        },
      },
      async ({ doctorId, doctorName, phoneNumber, professionalDetails }) => {
        if (
          doctorName === undefined &&
          phoneNumber === undefined &&
          professionalDetails === undefined
        ) {
          return toolError(
            'update doctor',
            'Provide at least one field to update (doctorName, phoneNumber, or professionalDetails).'
          );
        }

        try {
          const result = await client.updateDoctor(doctorId, {
            ...(doctorName !== undefined ? { doctorName } : {}),
            ...(phoneNumber !== undefined ? { phoneNumber } : {}),
            ...(professionalDetails !== undefined ? { professionalDetails } : {}),
          });
          return toolSuccess(result);
        } catch (error) {
          return toolError('update doctor', error);
        }
      }
    );

    server.registerTool(
      'delete_doctor',
      {
        title: 'Delete Approved Doctor',
        description: 'Delete an existing approved Milk Dairy doctor using their 5-digit doctorId.',
        inputSchema: {
          doctorId: z.string().trim().min(1, 'doctorId is required'),
        },
      },
      async ({ doctorId }) => {
        try {
          const result = await client.deleteDoctor(doctorId);
          return toolSuccess(result);
        } catch (error) {
          return toolError('delete doctor', error);
        }
      }
    );
  },
};
