import { z } from 'zod';
import { Type } from '@google/genai';

export const REQUIREMENT_CATEGORIES = [
  'purpose',
  'audience',
  'pages_features',
  'design',
  'content',
  'budget',
  'timeline',
  'deliverables',
  'technical',
  'general',
];

const requirementSchema = z.object({
  text: z.string().min(1),
  category: z.enum(REQUIREMENT_CATEGORIES).catch('general'),
  sourcePhrase: z.string().default(''),
  reason: z.string().default(''),
});

const vagueWordSchema = z.object({
  word: z.string().min(1),
  sourcePhrase: z.string().default(''),
  whyUnclear: z.string().min(1),
  suggestedQuestion: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']).catch('medium'),
});

const clarificationQuestionSchema = z.object({
  question: z.string().min(1),
  category: z.enum(REQUIREMENT_CATEGORIES).catch('general'),
  priority: z.enum(['high', 'medium', 'low']).catch('medium'),
  reason: z.string().default(''),
  relatedPhrase: z.string().default(''),
});

const projectBriefSchema = z.object({
  projectOverview: z.string().default('To be confirmed'),
  projectObjectives: z.array(z.string()).default([]),
  targetAudience: z.string().default('To be confirmed'),
  confirmedRequirements: z.array(z.string()).default([]),
  unclearRequirements: z.array(z.string()).default([]),
  missingRequirements: z.array(z.string()).default([]),
  functionalRequirements: z.array(z.string()).default([]),
  designRequirements: z.array(z.string()).default([]),
  contentRequirements: z.string().default('To be confirmed'),
  budget: z.string().default('To be confirmed'),
  timeline: z.string().default('To be confirmed'),
  deliverables: z.array(z.string()).default([]),
  questionsRequiringConfirmation: z.array(z.string()).default([]),
});

export const aiAnalysisSchema = z.object({
  suggestedTitle: z.string().min(1).max(160).catch('Untitled Client Project'),
  confirmedRequirements: z.array(requirementSchema).default([]),
  unclearRequirements: z.array(requirementSchema).default([]),
  missingRequirements: z.array(requirementSchema).default([]),
  vagueWords: z.array(vagueWordSchema).default([]),
  clarificationQuestions: z.array(clarificationQuestionSchema).default([]),
  projectBrief: projectBriefSchema.default({}),
});

// Gemini structured output JSON schema using @google/genai Type enum
export const geminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    suggestedTitle: {
      type: Type.STRING,
      description: 'Short factual title derived only from the client message, e.g. "Business Website Request".',
    },
    confirmedRequirements: {
      type: Type.ARRAY,
      description: 'Facts explicitly stated by the client with exact quotes from the input.',
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          category: { type: Type.STRING, enum: REQUIREMENT_CATEGORIES },
          sourcePhrase: {
            type: Type.STRING,
            description: 'Exact verbatim substring copied from the client message.',
          },
          reason: { type: Type.STRING },
        },
        required: ['text', 'category', 'sourcePhrase', 'reason'],
      },
    },
    unclearRequirements: {
      type: Type.ARRAY,
      description: 'Aspects mentioned by the client that are ambiguous, subjective, or underspecified.',
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          category: { type: Type.STRING, enum: REQUIREMENT_CATEGORIES },
          sourcePhrase: {
            type: Type.STRING,
            description: 'Exact verbatim substring copied from the client message.',
          },
          reason: { type: Type.STRING },
        },
        required: ['text', 'category', 'sourcePhrase', 'reason'],
      },
    },
    missingRequirements: {
      type: Type.ARRAY,
      description: 'Important project details completely absent from the client message.',
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          category: { type: Type.STRING, enum: REQUIREMENT_CATEGORIES },
          sourcePhrase: {
            type: Type.STRING,
            description: 'Leave empty string because missing details are not in the message.',
          },
          reason: { type: Type.STRING },
        },
        required: ['text', 'category', 'sourcePhrase', 'reason'],
      },
    },
    vagueWords: {
      type: Type.ARRAY,
      description: 'Subjective or vague words/phrases found directly in the client message.',
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          sourcePhrase: { type: Type.STRING },
          whyUnclear: { type: Type.STRING },
          suggestedQuestion: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['word', 'sourcePhrase', 'whyUnclear', 'suggestedQuestion', 'severity'],
      },
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      description: 'Specific, natural, context-aware questions addressing missing and unclear items.',
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          category: { type: Type.STRING, enum: REQUIREMENT_CATEGORIES },
          priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          reason: { type: Type.STRING },
          relatedPhrase: { type: Type.STRING },
        },
        required: ['question', 'category', 'priority', 'reason', 'relatedPhrase'],
      },
    },
    projectBrief: {
      type: Type.OBJECT,
      description: 'Structured project brief using "To be confirmed" wherever information is unavailable.',
      properties: {
        projectOverview: { type: Type.STRING },
        projectObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        targetAudience: { type: Type.STRING },
        confirmedRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        unclearRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        missingRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        functionalRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        designRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        contentRequirements: { type: Type.STRING },
        budget: { type: Type.STRING },
        timeline: { type: Type.STRING },
        deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
        questionsRequiringConfirmation: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'projectOverview',
        'projectObjectives',
        'targetAudience',
        'confirmedRequirements',
        'unclearRequirements',
        'missingRequirements',
        'functionalRequirements',
        'designRequirements',
        'contentRequirements',
        'budget',
        'timeline',
        'deliverables',
        'questionsRequiringConfirmation',
      ],
    },
  },
  required: [
    'suggestedTitle',
    'confirmedRequirements',
    'unclearRequirements',
    'missingRequirements',
    'vagueWords',
    'clarificationQuestions',
    'projectBrief',
  ],
};
