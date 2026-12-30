import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { aiAnalysisSchema, geminiResponseSchema } from './schema.js';
import { CLEARBRIEF_SYSTEM_INSTRUCTION, buildUserPrompt } from './promptBuilder.js';

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Gemini request timed out after ${Math.round(ms / 1000)}s.`);
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const geminiProvider = {
  name: 'gemini',
  isConfigured() {
    const key = (env.geminiApiKey || '').trim();
    if (key.length <= 10) return false;
    if (/^your_|replace_with|example|placeholder/i.test(key)) return false;
    return true;
  },

  async analyze(rawInput, options = {}) {
    if (!this.isConfigured()) {
      const err = new Error('GEMINI_API_KEY is not configured.');
      err.code = 'AI_NOT_CONFIGURED';
      throw err;
    }

    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const model = options.model || env.geminiModel || 'gemini-3.5-flash';

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: buildUserPrompt(rawInput, options.sourceChannel),
          config: {
            systemInstruction: CLEARBRIEF_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: geminiResponseSchema,
            temperature: 0.15,
          },
        }),
        env.aiTimeoutMs
      );

      const text = typeof response?.text === 'string' ? response.text.trim() : '';
      if (!text) {
        const err = new Error('Gemini returned an empty response.');
        err.code = 'AI_INVALID_RESPONSE';
        throw err;
      }

      let parsedJson;
      try {
        // Guard against stray markdown fences if a model ever wraps JSON
        const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        parsedJson = JSON.parse(cleaned);
      } catch {
        const err = new Error('Gemini returned malformed JSON that could not be parsed.');
        err.code = 'AI_INVALID_RESPONSE';
        throw err;
      }

      const validated = aiAnalysisSchema.safeParse(parsedJson);
      if (!validated.success) {
        const err = new Error(
          `Gemini response failed schema validation: ${validated.error.issues[0]?.message || 'invalid structure'}`
        );
        err.code = 'AI_INVALID_RESPONSE';
        throw err;
      }

      return {
        data: validated.data,
        provider: 'gemini',
        model,
      };
    } catch (err) {
      if (err.code) throw err;
      const status = err?.status || err?.response?.status;
      if (status === 429) {
        const rateErr = new Error('Gemini API rate limit exceeded. Using rule-based fallback.');
        rateErr.code = 'AI_RATE_LIMIT';
        throw rateErr;
      }
      if (status === 401 || status === 403) {
        const authErr = new Error('Gemini API key was rejected or lacks permission.');
        authErr.code = 'AI_AUTH_ERROR';
        throw authErr;
      }
      const wrapped = new Error(`Gemini API request failed: ${err.message || 'Unknown error'}`);
      wrapped.code = 'AI_PROVIDER_ERROR';
      throw wrapped;
    }
  },
};
