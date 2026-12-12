import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load mcp-server-local .env first, then fall back to workspace root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function resolvePort(): number {
  if (process.env.MCP_PORT) {
    return Number(process.env.MCP_PORT);
  }
  if (process.env.PORT) {
    return Number(process.env.PORT);
  }
  if (process.env.MCP_SERVER_URL) {
    try {
      const parsed = new URL(process.env.MCP_SERVER_URL);
      if (parsed.port) {
        return Number(parsed.port);
      }
    } catch {
      // Ignore malformed URL and use default port
    }
  }
  return 4000;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: resolvePort(),
  backendApiUrl: process.env.BACKEND_API_URL || 'http://localhost:5000/api',
};
