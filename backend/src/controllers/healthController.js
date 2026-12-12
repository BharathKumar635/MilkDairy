import { getDatabaseStatus } from '../config/db.js';
import env from '../config/env.js';

export function getHealth(req, res) {
  const database = getDatabaseStatus();

  res.status(200).json({
    status: 'ok',
    service: 'milk-dairy-backend',
    environment: env.nodeEnv,
    database,
    mcpServerUrl: env.mcpServerUrl,
    timestamp: new Date().toISOString(),
  });
}
