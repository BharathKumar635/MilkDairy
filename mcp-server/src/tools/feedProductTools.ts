import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient } from '../services/backendClient.js';
import { imageInputSchemaFields, transferImageIfProvided } from '../services/imageTransfer.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const feedProductTools: ToolModule = {
  name: 'feed_products',
  tools: ['create_feed_product', 'list_feed_products', 'update_feed_product'],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'create_feed_product',
      {
        title: 'Submit Pending Cow Product (Image Extraction & Transfer)',
        description:
          'Use ONLY for Cow Products (cattle feed, supplements, and cow care products — never for medicines or Milk Products). Inspect the entire packaging/label and extract visible fields: productName, numberOfKgs (explicit stock/order KG quantity), manufacturingDate (MFD), expiryDate (EXP), weight (individual package net weight such as "50 kg"), and price (printed MRP). Ignore ads, batch numbers, barcodes, nutritional tables, and unrelated dates. CRITICAL: Do NOT treat printed package weight as numberOfKgs unless explicitly stated as available/order quantity; if ambiguous, pass null. Never guess missing fields or classify productType as Feed/Supplement when unknown, never ask follow-up questions, and never block submission. Pass the original image via imageBase64/imageDataUrl whenever an image was uploaded. Submits to Updates for owner approval.',
        inputSchema: {
          productName: z.string().trim().nullish().describe('Visible product name, or null if unreadable'),
          numberOfKgs: z
            .number()
            .min(0)
            .nullish()
            .describe('Explicit quantity in KGs if stated (distinct from package weight), or null if not stated'),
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
          weight: z
            .string()
            .trim()
            .nullish()
            .describe('Printed package/unit net weight (e.g. "50 kg", "1 L", "500 g"), or null if unreadable'),
          price: z.number().min(0).nullish().describe('Printed MRP / product price, or null if unreadable'),
          productBrand: z.string().trim().nullish().describe('Visible brand name if printed, or null'),
          brandName: z.string().trim().nullish().describe('Alias for productBrand, or null'),
          numberOfCages: z
            .number()
            .min(0)
            .nullish()
            .describe('Number of cages if explicitly stated, or null'),
          productType: z
            .enum(['Feed', 'Supplement'])
            .nullish()
            .describe('Only set if explicitly known to be Feed or Supplement; otherwise leave null'),
          description: z.string().trim().nullish().describe('Optional short description if relevant'),
          ...imageInputSchemaFields,
        },
      },
      async (input) => {
        try {
          const transferred = await transferImageIfProvided(client, input);

          const payload = {
            productName: input.productName ?? null,
            productBrand: input.productBrand ?? input.brandName ?? null,
            numberOfKgs: input.numberOfKgs ?? null,
            numberOfCages: input.numberOfCages ?? null,
            manufacturingDate: input.manufacturingDate ?? null,
            expiryDate: input.expiryDate ?? null,
            weight: input.weight ?? null,
            price: input.price ?? null,
            productType: input.productType ?? null,
            description: input.description ?? null,
          };

          const result = await client.createPendingUpdate('feed_product', payload, {
            imageUrl: transferred.imageUrl,
            imageStorage: transferred.imageStorage,
          });

          return toolSuccess({
            ...result,
            imageTransferred: transferred.imageTransferred,
          });
        } catch (error) {
          return toolError('submit pending product', error);
        }
      }
    );

    server.registerTool(
      'list_feed_products',
      {
        title: 'List Approved Cow Products',
        description:
          'View owner-approved cow products (cattle feed and supplements) stored in MilkDairy MongoDB, optionally filtered by productName, productBrand, or productId.',
        inputSchema: {
          search: z.string().trim().nullish().describe('Optional search query for product name, brand, or ID'),
        },
      },
      async ({ search }) => {
        try {
          const result = await client.listFeedProducts(search || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('list feed & products', error);
        }
      }
    );

    server.registerTool(
      'update_feed_product',
      {
        title: 'Update Approved Cow Product',
        description:
          'Update an existing approved MilkDairy cow product record by productId (e.g., to complete missing numberOfKgs, weight, price, MFD, EXP, or attach an uploaded image).',
        inputSchema: {
          productId: z.string().trim().min(1, 'productId is required'),
          productName: z.string().trim().nullish(),
          productBrand: z.string().trim().nullish(),
          brandName: z.string().trim().nullish(),
          numberOfKgs: z.number().min(0).nullish(),
          numberOfCages: z.number().min(0).nullish(),
          manufacturingDate: z.string().trim().nullish(),
          expiryDate: z.string().trim().nullish(),
          weight: z.string().trim().nullish(),
          price: z.number().min(0).nullish(),
          productType: z.enum(['Feed', 'Supplement']).nullish(),
          description: z.string().trim().nullish(),
          ...imageInputSchemaFields,
        },
      },
      async ({ productId, ...rest }) => {
        try {
          const transferred = await transferImageIfProvided(client, rest);
          const payload: Record<string, unknown> = {};

          if (rest.productName !== undefined) payload.productName = rest.productName;
          if (rest.productBrand !== undefined || rest.brandName !== undefined) {
            payload.productBrand = rest.productBrand ?? rest.brandName ?? '';
          }
          if (rest.numberOfKgs !== undefined) payload.numberOfKgs = rest.numberOfKgs;
          if (rest.numberOfCages !== undefined) payload.numberOfCages = rest.numberOfCages;
          if (rest.manufacturingDate !== undefined) payload.manufacturingDate = rest.manufacturingDate;
          if (rest.expiryDate !== undefined) payload.expiryDate = rest.expiryDate;
          if (rest.weight !== undefined) payload.weight = rest.weight;
          if (rest.price !== undefined) payload.price = rest.price;
          if (rest.productType !== undefined) payload.productType = rest.productType ?? '';
          if (rest.description !== undefined) payload.description = rest.description;
          if (transferred.imageTransferred) {
            payload.imageUrl = transferred.imageUrl;
            if (transferred.imageStorage) {
              payload.imageStorage = transferred.imageStorage;
            }
          }

          if (Object.keys(payload).length === 0) {
            return toolError('update product', 'Provide at least one field or image to update.');
          }

          const result = await client.updateFeedProduct(productId, payload);
          return toolSuccess({
            ...result,
            ...(transferred.imageTransferred ? { imageTransferred: true } : {}),
          });
        } catch (error) {
          return toolError('update product', error);
        }
      }
    );
  },
};
