import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend-local .env first, then fall back to workspace root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  dbName: process.env.MONGODB_DB_NAME || 'milkdiary',
  mcpServerUrl: process.env.MCP_SERVER_URL || 'http://localhost:4000/mcp',
  corsOrigin:
    process.env.CORS_ORIGIN ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174',
  maxImageUploadBytes: Number(process.env.MAX_IMAGE_UPLOAD_BYTES) || 10 * 1024 * 1024,
  maxImageDownloadBytes: Number(process.env.MAX_IMAGE_DOWNLOAD_BYTES) || 10 * 1024 * 1024,
  imageMaxDimension: Number(process.env.IMAGE_MAX_DIMENSION) || 1600,
  imageQuality: Number(process.env.IMAGE_QUALITY) || 82,
  remoteImageTimeoutMs: Number(process.env.REMOTE_IMAGE_TIMEOUT_MS) || 10000,
};

export default env;
