import { z } from 'zod';
import { analyzeRequirements, getAiServiceInfo } from '../services/ai/index.js';

export const analyzeSchema = z.object({
  rawInput: z
    .string()
    .trim()
    .min(10, 'Please paste at least 10 characters describing the client request.')
    .max(15000, 'Client message cannot exceed 15,000 characters.'),
  sourceChannel: z
    .enum(['whatsapp', 'email', 'slack', 'chat', 'meeting_notes', 'other'])
    .optional()
    .default('other'),
  forceFallback: z.boolean().optional().default(false),
});

export async function analyze(req, res, next) {
  try {
    const { rawInput, sourceChannel, forceFallback } = req.validatedBody;
    const result = await analyzeRequirements(rawInput, {
      sourceChannel,
      forceFallback,
    });
    return res.json({
      analysis: result,
      rawInput,
      sourceChannel,
      aiService: getAiServiceInfo(),
    });
  } catch (err) {
    next(err);
  }
}

export function getAiStatus(_req, res) {
  return res.json(getAiServiceInfo());
}
