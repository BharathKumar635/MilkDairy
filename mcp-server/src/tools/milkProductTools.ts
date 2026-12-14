import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import { imageInputSchemaFields, transferImageIfProvided } from '../services/imageTransfer.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const milkProductTools: ToolModule = {
  name: 'milk_products',
  tools: ['create_milk_product', 'list_milk_products', 'update_milk_product'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_milk_product',
      {
        title: 'Submit Pending Milk Product (Image Extraction & Transfer)',
        description:
          'Use ONLY for Milk Products (dairy products for consumption such as milk, curd, paneer, ghee, butter, buttermilk — never for veterinary medicines or cow feed/cow products). Inspect the entire packaging/label and extract visible fields: productName, manufacturingDate (MFD), expiryDate (EXP), and price (printed MRP). Ignore ads, batch numbers, barcodes, nutritional tables, and unrelated dates. Do not confuse MFD with EXP or batch numbers with prices. Never invent missing values, never ask follow-up questions, and never block submission when fields are missing (pass null or omit). Pass the original image via imageBase64/imageDataUrl whenever an image was uploaded. Submits to Updates for owner approval.',
        inputSchema: {
          productName: z.string().trim().nullish().describe('Visible milk product name, or null if unreadable'),
          productBrand: z.string().trim().nullish().describe('Visible or user-provided brand name'),
          weight: z.string().trim().nullish().describe('Visible net quantity or weight (e.g. "1 litre", "500 g")'),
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
          price: z.number().min(0).nullish().describe('Printed MRP / milk product price, or null if unreadable'),
          cost: z.number().min(0).nullish().describe('Alias for milk product price, or null if unreadable'),
          ...imageInputSchemaFields,
        },
      },
      async (input) => {
        try {
          const transferred = await transferImageIfProvided(client, input);

          const payload = {
            productName: input.productName ?? null,
            productBrand: input.productBrand ?? null,
            weight: input.weight ?? null,
            manufacturingDate: input.manufacturingDate ?? null,
            expiryDate: input.expiryDate ?? null,
            price: input.price ?? input.cost ?? null,
          };

          const result = await client.createPendingUpdate('milk_product', payload, {
            imageUrl: transferred.imageUrl,
            imageStorage: transferred.imageStorage,
          });

          return toolSuccess({
            ...result,
            imageTransferred: transferred.imageTransferred,
          });
        } catch (error) {
          return toolError('submit pending milk product', error);
        }
      }
    );

    server.registerTool(
      'list_milk_products',
      {
        title: 'List Approved Milk Products',
        description:
          'View owner-approved milk products stored in MilkDairy MongoDB, optionally filtered by productName or productId.',
        inputSchema: {
          search: z.string().trim().nullish().describe('Optional search query for milk product name or ID'),
        },
      },
      async ({ search }) => {
        try {
          const result = await client.listMilkProducts(search || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('list milk products', error);
        }
      }
    );

    server.registerTool(
      'update_milk_product',
      {
        title: 'Update Approved Milk Product',
        description:
          'Update an existing approved MilkDairy milk product record by productId (e.g., to complete missing productName, manufacturingDate, expiryDate, price, or attach an uploaded image).',
        inputSchema: {
          productId: z.string().trim().min(1, 'productId is required'),
          productName: z.string().trim().nullish(),
          manufacturingDate: z.string().trim().nullish(),
          expiryDate: z.string().trim().nullish(),
          price: z.number().min(0).nullish(),
          cost: z.number().min(0).nullish(),
          ...imageInputSchemaFields,
        },
      },
      async ({ productId, ...rest }) => {
        try {
          const transferred = await transferImageIfProvided(client, rest);
          const payload: Record<string, unknown> = {};

          if (rest.productName !== undefined) payload.productName = rest.productName;
          if (rest.manufacturingDate !== undefined) payload.manufacturingDate = rest.manufacturingDate;
          if (rest.expiryDate !== undefined) payload.expiryDate = rest.expiryDate;
          if (rest.price !== undefined || rest.cost !== undefined) {
            payload.price = rest.price ?? rest.cost ?? null;
          }
          if (transferred.imageTransferred) {
            payload.imageUrl = transferred.imageUrl;
            if (transferred.imageStorage) {
              payload.imageStorage = transferred.imageStorage;
            }
          }

          if (Object.keys(payload).length === 0) {
            return toolError('update milk product', 'Provide at least one field or image to update.');
          }

          const result = await client.updateMilkProduct(productId, payload);
          return toolSuccess({
            ...result,
            ...(transferred.imageTransferred ? { imageTransferred: true } : {}),
          });
        } catch (error) {
          return toolError('update milk product', error);
        }
      }
    );
  },
};
