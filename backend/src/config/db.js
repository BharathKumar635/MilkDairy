import mongoose from 'mongoose';
import env from './env.js';
import dns from 'node:dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('disconnected', () => {
    console.warn('[Database] MongoDB connection lost (disconnected).');
  });

  mongoose.connection.on('reconnected', () => {
    console.log(`[Database] MongoDB reconnected: ${mongoose.connection.name}`);
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[Database] MongoDB connection error: ${error.message}`);
  });
}

function isPlaceholderUri(uri) {
  return !uri || uri.includes('<username>') || uri.includes('<password>') || uri.includes('<cluster-url>');
}

export async function connectDatabase() {
  if (isPlaceholderUri(env.mongodbUri)) {
    console.warn('[Database] MONGODB_URI is not configured with real credentials. Running without an active DB connection.');
    return { connected: false, status: 'not_configured', dbName: env.dbName };
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(env.mongodbUri, {
      dbName: env.dbName,
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[Database] Connected to MongoDB database: ${mongoose.connection.name}`);
    return { connected: true, status: 'connected', dbName: mongoose.connection.name };
  } catch (error) {
    console.error(`[Database] MongoDB connection failed: ${error.message}`);
    return { connected: false, status: 'error', dbName: env.dbName, error: error.message };
  }
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    status: isPlaceholderUri(env.mongodbUri) && readyState === 0
      ? 'not_configured'
      : READY_STATE_LABELS[readyState] || 'unknown',
    name: mongoose.connection.name || env.dbName,
    host: mongoose.connection.host || null,
  };
}
