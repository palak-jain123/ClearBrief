import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  clientUrls: parseOrigins(process.env.CLIENT_URL),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'clearbrief-dev-only-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 25000,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  aiRateLimitMax: Number(process.env.AI_RATE_LIMIT_MAX) || 30,
};

export function validateEnv() {
  const warnings = [];
  if (!env.mongoUri) {
    warnings.push('MONGODB_URI is not set. Database operations will fail until configured.');
  }
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    warnings.push('JWT_SECRET is missing or too short (minimum 16 characters required).');
  }
  if (!env.geminiApiKey) {
    warnings.push(
      'GEMINI_API_KEY is not set. ClearBrief will use the clearly labeled rule-based fallback analyzer.'
    );
  }
  if (env.isProd && !env.jwtSecret) {
    throw new Error('JWT_SECRET must be defined in production environment.');
  }
  return warnings;
}
