import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { geminiProvider } from './geminiProvider.js';
import { runFallbackAnalysis } from './fallbackAnalyzer.js';
import { evaluateCompleteness } from '../completenessService.js';

// Modular provider registry — add future providers (openai, anthropic, etc.) here.
const providers = {
  gemini: geminiProvider,
};

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function normalizeForQuoteCheck(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201C\u201D"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function verifySourcePhrase(phrase, rawInput) {
  const normPhrase = normalizeForQuoteCheck(phrase);
  if (!normPhrase || normPhrase.length < 2) return false;
  const normInput = normalizeForQuoteCheck(rawInput);
  return normInput.includes(normPhrase);
}

function enrichAnalysisResult(rawData, rawInput, meta) {
  const confirmedRequirements = (rawData.confirmedRequirements || []).map((item) => ({
    id: makeId('req'),
    text: item.text,
    category: item.category || 'general',
    sourcePhrase: item.sourcePhrase || '',
    reason: item.reason || '',
    status: 'confirmed',
    sourceVerified: verifySourcePhrase(item.sourcePhrase, rawInput),
    updatedBy: meta.analysisSource,
  }));

  const unclearRequirements = (rawData.unclearRequirements || []).map((item) => ({
    id: makeId('req'),
    text: item.text,
    category: item.category || 'general',
    sourcePhrase: item.sourcePhrase || '',
    reason: item.reason || '',
    status: 'unclear',
    sourceVerified: verifySourcePhrase(item.sourcePhrase, rawInput),
    updatedBy: meta.analysisSource,
  }));

  const missingRequirements = (rawData.missingRequirements || []).map((item) => ({
    id: makeId('req'),
    text: item.text,
    category: item.category || 'general',
    sourcePhrase: '',
    reason: item.reason || '',
    status: 'missing',
    sourceVerified: false,
    updatedBy: meta.analysisSource,
  }));

  const vagueWords = (rawData.vagueWords || []).filter((vw) =>
    verifySourcePhrase(vw.word, rawInput) || verifySourcePhrase(vw.sourcePhrase, rawInput)
  );

  const clarificationQuestions = (rawData.clarificationQuestions || []).map((q) => ({
    id: makeId('q'),
    question: q.question,
    category: q.category || 'general',
    priority: q.priority || 'medium',
    reason: q.reason || '',
    relatedPhrase: q.relatedPhrase || '',
    status: 'open',
    clientAnswer: '',
    answeredAt: null,
  }));

  const brief = rawData.projectBrief || {};
  const ensureTbc = (val) => (val && String(val).trim() ? String(val).trim() : 'To be confirmed');
  const ensureList = (arr, fallback = []) =>
    Array.isArray(arr) && arr.length > 0 ? arr.map((s) => String(s).trim()).filter(Boolean) : fallback;

  const projectBrief = {
    projectOverview: ensureTbc(brief.projectOverview),
    projectObjectives: ensureList(brief.projectObjectives, ['To be confirmed']),
    targetAudience: ensureTbc(brief.targetAudience),
    confirmedRequirements: ensureList(
      brief.confirmedRequirements,
      confirmedRequirements.map((r) => r.text)
    ),
    unclearRequirements: ensureList(
      brief.unclearRequirements,
      unclearRequirements.map((r) => r.text)
    ),
    missingRequirements: ensureList(
      brief.missingRequirements,
      missingRequirements.map((r) => r.text)
    ),
    functionalRequirements: ensureList(brief.functionalRequirements, ['To be confirmed']),
    designRequirements: ensureList(brief.designRequirements, ['To be confirmed']),
    contentRequirements: ensureTbc(brief.contentRequirements),
    budget: ensureTbc(brief.budget),
    timeline: ensureTbc(brief.timeline),
    deliverables: ensureList(brief.deliverables, ['To be confirmed']),
    questionsRequiringConfirmation: ensureList(
      brief.questionsRequiringConfirmation,
      clarificationQuestions.map((q) => q.question)
    ),
  };

  const result = {
    suggestedTitle: rawData.suggestedTitle || 'Untitled Client Brief',
    analysisSource: meta.analysisSource,
    aiProvider: meta.aiProvider,
    aiModel: meta.aiModel,
    fallbackReason: meta.fallbackReason || '',
    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    vagueWords,
    clarificationQuestions,
    projectBrief,
  };

  result.completeness = evaluateCompleteness(result);
  return result;
}

export async function analyzeRequirements(rawInput, options = {}) {
  const cleanedInput = String(rawInput || '').trim();
  const providerKey = (options.provider || env.aiProvider || 'gemini').toLowerCase();
  const provider = providers[providerKey];

  // Attempt live AI provider first when available and not explicitly bypassed
  if (!options.forceFallback && provider && provider.isConfigured()) {
    try {
      const aiResult = await provider.analyze(cleanedInput, options);
      return enrichAnalysisResult(aiResult.data, cleanedInput, {
        analysisSource: 'ai',
        aiProvider: aiResult.provider,
        aiModel: aiResult.model,
        fallbackReason: '',
      });
    } catch (err) {
      console.warn(`[ClearBrief AI] Provider "${providerKey}" failed (${err.code || 'ERROR'}): ${err.message}`);
      const fallbackData = runFallbackAnalysis(cleanedInput);
      return enrichAnalysisResult(fallbackData, cleanedInput, {
        analysisSource: 'fallback',
        aiProvider: 'rule-based',
        aiModel: 'deterministic-v1',
        fallbackReason: err.message || 'AI service was temporarily unavailable.',
      });
    }
  }

  // Provider unconfigured or forceFallback requested -> clearly labeled fallback
  const reason = options.forceFallback
    ? 'Rule-based analysis mode was selected manually.'
    : !provider
      ? `Configured AI provider "${providerKey}" is not supported.`
      : 'GEMINI_API_KEY is not configured on the server. Using clearly labeled rule-based fallback analysis.';

  const fallbackData = runFallbackAnalysis(cleanedInput);
  return enrichAnalysisResult(fallbackData, cleanedInput, {
    analysisSource: 'fallback',
    aiProvider: 'rule-based',
    aiModel: 'deterministic-v1',
    fallbackReason: reason,
  });
}

export function getAiServiceInfo() {
  const provider = providers[env.aiProvider];
  return {
    provider: env.aiProvider,
    model: provider?.isConfigured() ? env.geminiModel : 'deterministic-v1',
    aiConfigured: Boolean(provider?.isConfigured()),
    mode: provider?.isConfigured() ? 'ai' : 'fallback',
  };
}
