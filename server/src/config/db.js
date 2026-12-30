import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

export async function connectDB(uriOverride) {
  const uri = uriOverride || env.mongoUri;
  if (!uri) {
    console.warn('[ClearBrief DB] No MONGODB_URI provided. Starting without active DB connection.');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return true;
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  });

  isConnected = true;
  console.log(`[ClearBrief DB] Connected to MongoDB (${mongoose.connection.name})`);
  return true;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

export function getDbStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const stateCode = mongoose.connection.readyState;
  return {
    connected: stateCode === 1 && isConnected !== false,
    state: states[stateCode] || 'unknown',
    database: stateCode === 1 ? mongoose.connection.name : null,
  };
}
