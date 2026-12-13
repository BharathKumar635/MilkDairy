import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import { imageInputSchemaFields, transferImageIfProvided } from '../services/imageTransfer.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const medicineTools: ToolModule = {
  name: 'medicines',
  tools: ['create_medicine', 'list_medicines', 'update_medicine'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_medicine',
      {
        title: 'Submit Pending Medicine (Image Extraction & Transfer)',
        description:
          'Use ONLY for medicines (never for feed or general products). Inspect the entire medicine image (front, back, labels) and extract visible fields: medicineName, brandName, manufacturingDate (MFD), expiryDate (EXP), and price (use printed MRP as price). Ignore unrelated text, batch numbers, barcodes, ads, or helpline numbers. Do not confuse MFD with EXP or batch numbers with prices. Never invent missing values, never ask follow-up questions, and never block submission when fields are missing (pass null or omit). Pass the original image via imageBase64/imageDataUrl whenever an image was uploaded. Submits to Updates for owner approval.',
        inputSchema: {
          medicineName: z.string().trim().nullish().describe('Visible medicine name, or null if unreadable'),
          brandName: z.string().trim().nullish().describe('Visible brand/manufacturer name, or null if unreadable'),
          manufacturingDate: z
            .string()
            .trim()
            .nullish()
            .describe('Visible Manufacturing Date (MFD, YYYY-MM-DD preferred), or null if unreadable/ambiguous'),
          expiryDate: z
            .string()
            .trim()
            .nullish()
            .describe('Visible Expiry Date (EXP, YYYY-MM-DD preferred), or null if unreadable/ambiguous'),
          price: z.number().min(0).nullish().describe('Printed MRP / medicine price, or null if unreadable'),
          cost: z.number().min(0).nullish().describe('Alias for medicine price, or null if unreadable'),
          medicineType: z.string().trim().nullish().describe('Optional medicine type if explicitly printed'),
          description: z.string().trim().nullish().describe('Optional short description if relevant'),
          ...imageInputSchemaFields,
        },
      },
      async (input) => {
        try {
          const transferred = await transferImageIfProvided(client, input);

          const payload = {
            medicineName: input.medicineName ?? null,
            brandName: input.brandName ?? null,
            cost: input.price ?? input.cost ?? null,
            expiryDate: input.expiryDate ?? null,
            manufacturingDate: input.manufacturingDate ?? null,
            medicineType: input.medicineType ?? null,
            description: input.description ?? null,
          };

          const result = await client.createPendingUpdate('medicine', payload, {
            imageUrl: transferred.imageUrl,
            imageStorage: transferred.imageStorage,
          });

          return toolSuccess({
            ...result,
            imageTransferred: transferred.imageTransferred,
          });
        } catch (error) {
          return toolError('submit pending medicine', error);
        }
      }
    );

    server.registerTool(
      'list_medicines',
      {
        title: 'List Approved Medicines',
        description:
          'View owner-approved medicines stored in MilkDairy MongoDB, optionally filtered by medicineName, brandName, or orderNumber.',
        inputSchema: {
          search: z.string().trim().nullish().describe('Optional search query for name, brand, or order number'),
        },
      },
      async ({ search }) => {
        try {
          const result = await client.listMedicines(search || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('list medicines', error);
        }
      }
    );

    server.registerTool(
      'update_medicine',
      {
        title: 'Update Approved Medicine',
        description:
          'Update an existing approved MilkDairy medicine record by medicineId (e.g., to complete missing brandName, price, MFD, EXP, or attach an uploaded image).',
        inputSchema: {
          medicineId: z.string().trim().min(1, 'medicineId is required'),
          medicineName: z.string().trim().nullish(),
          brandName: z.string().trim().nullish(),
          price: z.number().min(0).nullish(),
          cost: z.number().min(0).nullish(),
          manufacturingDate: z.string().trim().nullish(),
          expiryDate: z.string().trim().nullish(),
          medicineType: z.string().trim().nullish(),
          description: z.string().trim().nullish(),
          ...imageInputSchemaFields,
        },
      },
      async ({ medicineId, ...rest }) => {
        try {
          const transferred = await transferImageIfProvided(client, rest);
          const payload: Record<string, unknown> = {};

          if (rest.medicineName !== undefined) payload.medicineName = rest.medicineName;
          if (rest.brandName !== undefined) payload.brandName = rest.brandName;
          if (rest.price !== undefined || rest.cost !== undefined) {
            payload.cost = rest.price ?? rest.cost ?? null;
          }
          if (rest.manufacturingDate !== undefined) payload.manufacturingDate = rest.manufacturingDate;
          if (rest.expiryDate !== undefined) payload.expiryDate = rest.expiryDate;
          if (rest.medicineType !== undefined) payload.medicineType = rest.medicineType;
          if (rest.description !== undefined) payload.description = rest.description;
          if (transferred.imageTransferred) {
            payload.imageUrl = transferred.imageUrl;
            if (transferred.imageStorage) {
              payload.imageStorage = transferred.imageStorage;
            }
          }

          if (Object.keys(payload).length === 0) {
            return toolError('update medicine', 'Provide at least one field or image to update.');
          }

          const result = await client.updateMedicine(medicineId, payload);
          return toolSuccess({
            ...result,
            ...(transferred.imageTransferred ? { imageTransferred: true } : {}),
          });
        } catch (error) {
          return toolError('update medicine', error);
        }
      }
    );
  },
};
