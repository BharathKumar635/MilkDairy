import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BackendClient, ProductSearchMatch } from '../services/backendClient.js';
import { imageInputSchemaFields, transferImageIfProvided } from '../services/imageTransfer.js';
import type { ToolModule } from './index.js';
import { toolError, toolSuccess } from './toolResponse.js';

export const productManagementTools: ToolModule = {
  name: 'product_management',
  tools: [
    'inspect_image_url',
    'create_product_with_image',
    'find_product_by_id',
    'find_product_by_name',
    'delete_product',
  ],
  register(server: McpServer, client: BackendClient) {
    server.registerTool(
      'inspect_image_url',
      {
        title: 'Securely Fetch and Inspect Remote Product Image URL',
        description:
          'When a user provides an external HTTP/HTTPS image URL, call this FIRST to securely fetch the image (with SSRF protection), validate/optimize it, store it in MilkDairy storage, and return both the actual image for visual inspection and storedImageRef (imageUrl + imageStorage) to pass into create_product_with_image.',
        inputSchema: {
          imageUrl: z
            .string()
            .trim()
            .url('Must be a valid http:// or https:// image URL'),
        },
      },
      async ({ imageUrl }) => {
        try {
          const uploaded = await client.uploadImageFromUrl(imageUrl, true);
          const content: Array<
            | { type: 'text'; text: string }
            | { type: 'image'; data: string; mimeType: string }
          > = [];

          if (uploaded.previewBase64 && uploaded.previewMimeType) {
            content.push({
              type: 'image',
              data: uploaded.previewBase64,
              mimeType: uploaded.previewMimeType,
            });
          }

          content.push({
            type: 'text',
            text: JSON.stringify(
              {
                status: 'ok',
                storedImageRef: {
                  imageUrl: uploaded.imageUrl,
                  imageStorage: {
                    provider: uploaded.storageProvider,
                    publicId: uploaded.storagePublicId,
                  },
                  mimetype: uploaded.mimetype,
                  width: uploaded.width,
                  height: uploaded.height,
                  compressed: uploaded.compressed,
                },
                instruction:
                  'Inspect the image visually without hallucinating missing fields, prioritize user-provided values, and pass storedImageRef.imageUrl and storedImageRef.imageStorage into create_product_with_image.',
              },
              null,
              2
            ),
          });

          return { content };
        } catch (error) {
          return toolError('fetch and inspect image URL', error);
        }
      }
    );

    server.registerTool(
      'create_product_with_image',
      {
        title: 'Create Product With Uploaded Image or Image URL',
        description:
          'Create and verify a MilkDairy product record (Milk Product or Cow Product) directly in MongoDB using an uploaded image (imageBase64 / imageDataUrl), an external URL (sourceImageUrl / imageUrl), or stored reference from inspect_image_url. Extract only visible label fields without hallucinating; always prioritize explicit user-provided values when resolving conflicts. Pass an idempotencyKey to prevent duplicate records on retries.',
        inputSchema: {
          productName: z.string().trim().nullish().describe('Product name (user value takes priority over label)'),
          productCategory: z
            .enum(['milk_product', 'cow_product'])
            .nullish()
            .describe("Use 'milk_product' for milk/ghee/curd/paneer/butter or 'cow_product' for cattle feed/cow supplements. Defaults to 'milk_product'."),
          productBrand: z.string().trim().nullish().describe('Visible or user-provided brand name'),
          brandName: z.string().trim().nullish().describe('Alias for productBrand'),
          price: z.number().min(0).nullish().describe('Product price / MRP (user value takes priority)'),
          cost: z.number().min(0).nullish().describe('Alias for price'),
          weight: z.string().trim().nullish().describe('Net quantity or package weight (e.g. "1 litre", "50 kg")'),
          netQuantity: z.string().trim().nullish().describe('Alias for weight'),
          numberOfKgs: z.number().min(0).nullish().describe('Explicit KG quantity for cow products'),
          numberOfCages: z.number().min(0).nullish().describe('Number of cages for cow products'),
          manufacturingDate: z.string().trim().nullish().describe('Manufacturing Date (MFD, YYYY-MM-DD preferred)'),
          expiryDate: z.string().trim().nullish().describe('Expiry Date (EXP, YYYY-MM-DD preferred)'),
          description: z.string().trim().nullish().describe('Optional readable product description'),
          idempotencyKey: z
            .string()
            .trim()
            .nullish()
            .describe('Unique key for this create request to prevent duplicate product creation on retries'),
          ...imageInputSchemaFields,
        },
      },
      async (input) => {
        try {
          const transferred = await transferImageIfProvided(client, input);

          const payload: Record<string, unknown> = {
            productCategory: input.productCategory ?? 'milk_product',
            productName: input.productName ?? '',
            productBrand: input.productBrand ?? input.brandName ?? '',
            weight: input.weight ?? input.netQuantity ?? '',
            price: input.price ?? input.cost ?? null,
            manufacturingDate: input.manufacturingDate ?? null,
            expiryDate: input.expiryDate ?? null,
            description: input.description ?? '',
            ...(input.numberOfKgs !== undefined ? { numberOfKgs: input.numberOfKgs } : {}),
            ...(input.numberOfCages !== undefined ? { numberOfCages: input.numberOfCages } : {}),
            ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
            ...(transferred.imageUrl ? { imageUrl: transferred.imageUrl } : {}),
            ...(transferred.imageStorage ? { imageStorage: transferred.imageStorage } : {}),
          };

          const created = await client.createProduct(payload);
          return toolSuccess({
            ...created,
            imageTransferred: transferred.imageTransferred,
          });
        } catch (error) {
          return toolError('create product with image', error);
        }
      }
    );

    server.registerTool(
      'find_product_by_id',
      {
        title: 'Find Product by ID',
        description:
          'Look up an existing MilkDairy product (Milk Product or Cow Product) by its productId (e.g. MPD-..., FSP-...) or 24-character MongoDB _id.',
        inputSchema: {
          id: z.string().trim().min(1, 'Product ID is required'),
          productCategory: z
            .enum(['milk_product', 'cow_product'])
            .nullish()
            .describe('Optional category filter'),
        },
      },
      async ({ id, productCategory }) => {
        try {
          const result = await client.findProductById(id, productCategory || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('find product by ID', error);
        }
      }
    );

    server.registerTool(
      'find_product_by_name',
      {
        title: 'Find Product by Name',
        description:
          'Search MilkDairy products by name across Milk Products and Cow Products, returning exactMatches and partialMatches with IDs and details for safe user confirmation before deletion.',
        inputSchema: {
          name: z.string().trim().min(1, 'Product name is required'),
          productCategory: z
            .enum(['milk_product', 'cow_product'])
            .nullish()
            .describe('Optional category filter'),
        },
      },
      async ({ name, productCategory }) => {
        try {
          const result = await client.findProductByName(name, productCategory || undefined);
          return toolSuccess(result);
        } catch (error) {
          return toolError('find product by name', error);
        }
      }
    );

    server.registerTool(
      'delete_product',
      {
        title: 'Safely Delete Product (Confirmation Required)',
        description:
          'Delete a single MilkDairy product by exact ID (productId or MongoDB _id) or unambiguous exact product name. NEVER deletes without confirm: true, NEVER deletes partial name matches, and NEVER silently deletes when multiple matches exist.',
        inputSchema: {
          id: z.string().trim().nullish().describe('Exact productId or MongoDB _id to delete'),
          name: z
            .string()
            .trim()
            .nullish()
            .describe('Exact product name (used only if id is omitted; must match exactly one record)'),
          productCategory: z
            .enum(['milk_product', 'cow_product'])
            .nullish()
            .describe('Optional category filter when disambiguating'),
          confirm: z
            .boolean()
            .default(false)
            .describe('Must be explicitly true AFTER the user confirms deleting the shown record'),
        },
      },
      async ({ id, name, productCategory, confirm }) => {
        try {
          const cleanId = id?.trim() || '';
          const cleanName = name?.trim() || '';

          if (!cleanId && !cleanName) {
            return toolError('delete product', 'Provide either id or exact product name.');
          }

          let target: ProductSearchMatch | undefined;

          if (cleanId) {
            const lookup = await client.findProductById(cleanId, productCategory || undefined);
            const matches = lookup.matches || (Array.isArray(lookup.data) ? lookup.data : [lookup.data]);
            if (matches.length > 1) {
              return toolSuccess({
                deleted: false,
                requiresSelection: true,
                message:
                  'Multiple products matched this ID across categories. Ask the user which record to delete and pass productCategory.',
                matches,
              });
            }
            target = matches[0];
          } else {
            const search = await client.findProductByName(cleanName, productCategory || undefined);
            if (search.exactCount === 0) {
              return toolSuccess({
                deleted: false,
                exactMatchFound: false,
                message:
                  search.partialCount > 0
                    ? `No exact match for '${cleanName}'. Found ${search.partialCount} partial match(es) — ask the user to confirm an exact ID before deleting.`
                    : `No product found matching '${cleanName}'.`,
                partialMatches: search.partialMatches,
              });
            }
            if (search.exactCount > 1) {
              return toolSuccess({
                deleted: false,
                requiresSelection: true,
                message: `Multiple (${search.exactCount}) products matched '${cleanName}'. Show these IDs and details to the user and ask them to select one.`,
                matches: search.exactMatches,
              });
            }
            target = search.exactMatches[0];
          }

          if (!target) {
            return toolError('delete product', 'Target product record could not be resolved.');
          }

          if (confirm !== true) {
            return toolSuccess({
              deleted: false,
              confirmationRequired: true,
              message:
                'Show these product details to the user and ask for explicit confirmation before calling delete_product again with confirm: true.',
              targetRecord: target,
            });
          }

          const deleted = await client.deleteProduct(
            target.productId || String(target._id),
            true,
            target.productCategory
          );
          return toolSuccess(deleted);
        } catch (error) {
          return toolError('delete product', error);
        }
      }
    );
  },
};
