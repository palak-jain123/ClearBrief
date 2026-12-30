import crypto from 'node:crypto';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { ShareLink } from '../models/ShareLink.js';
import { HttpError } from '../middleware/errorHandler.js';
import { evaluateCompleteness } from '../services/completenessService.js';
import { analyzeRequirements } from '../services/ai/index.js';
import { REQUIREMENT_CATEGORIES } from '../services/ai/schema.js';

const categoryEnum = z.enum(REQUIREMENT_CATEGORIES);

const reqItemInput = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(1).max(1000),
  category: categoryEnum.default('general'),
  sourcePhrase: z.string().trim().max(500).default(''),
  reason: z.string().trim().max(1000).default(''),
  status: z.enum(['confirmed', 'unclear', 'missing']).optional(),
  sourceVerified: z.boolean().optional().default(false),
  updatedBy: z.enum(['ai', 'fallback', 'owner', 'client']).optional().default('owner'),
});

const vagueWordInput = z.object({
  word: z.string().trim().min(1).max(100),
  sourcePhrase: z.string().trim().max(500).default(''),
  whyUnclear: z.string().trim().max(1000),
  suggestedQuestion: z.string().trim().max(1000),
  severity: z.enum(['high', 'medium', 'low']).default('medium'),
});

const questionInput = z.object({
  id: z.string().optional(),
  question: z.string().trim().min(1).max(1000),
  category: categoryEnum.default('general'),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  reason: z.string().trim().max(1000).default(''),
  relatedPhrase: z.string().trim().max(500).default(''),
  status: z.enum(['open', 'sent', 'answered', 'resolved', 'dismissed']).default('open'),
  clientAnswer: z.string().trim().max(4000).default(''),
  answeredAt: z.union([z.string(), z.date(), z.null()]).optional().default(null),
});

const briefInput = z.object({
  projectOverview: z.string().max(4000).default('To be confirmed'),
  projectObjectives: z.array(z.string().max(600)).default([]),
  targetAudience: z.string().max(1000).default('To be confirmed'),
  confirmedRequirements: z.array(z.string().max(800)).default([]),
  unclearRequirements: z.array(z.string().max(800)).default([]),
  missingRequirements: z.array(z.string().max(800)).default([]),
  functionalRequirements: z.array(z.string().max(800)).default([]),
  designRequirements: z.array(z.string().max(800)).default([]),
  contentRequirements: z.string().max(2000).default('To be confirmed'),
  budget: z.string().max(500).default('To be confirmed'),
  timeline: z.string().max(500).default('To be confirmed'),
  deliverables: z.array(z.string().max(800)).default([]),
  questionsRequiringConfirmation: z.array(z.string().max(800)).default([]),
});

export const createProjectSchema = z.object({
  title: z.string().trim().min(2, 'Project title is required.').max(160),
  clientName: z.string().trim().max(100).optional().default(''),
  rawInput: z.string().trim().min(10, 'Original message is required.').max(15000),
  sourceChannel: z
    .enum(['whatsapp', 'email', 'slack', 'chat', 'meeting_notes', 'other'])
    .optional()
    .default('other'),
  analysisSource: z.enum(['ai', 'fallback']).optional().default('fallback'),
  aiProvider: z.string().max(60).optional().default('rule-based'),
  aiModel: z.string().max(80).optional().default('deterministic-v1'),
  fallbackReason: z.string().max(500).optional().default(''),
  confirmedRequirements: z.array(reqItemInput).optional().default([]),
  unclearRequirements: z.array(reqItemInput).optional().default([]),
  missingRequirements: z.array(reqItemInput).optional().default([]),
  vagueWords: z.array(vagueWordInput).optional().default([]),
  clarificationQuestions: z.array(questionInput).optional().default([]),
  projectBrief: briefInput.optional(),
  ownerNotes: z.string().max(5000).optional().default(''),
});

export const updateProjectSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  clientName: z.string().trim().max(100).optional(),
  status: z
    .enum(['draft', 'needs_clarification', 'awaiting_client', 'client_responded', 'approved'])
    .optional(),
  confirmedRequirements: z.array(reqItemInput).optional(),
  unclearRequirements: z.array(reqItemInput).optional(),
  missingRequirements: z.array(reqItemInput).optional(),
  vagueWords: z.array(vagueWordInput).optional(),
  clarificationQuestions: z.array(questionInput).optional(),
  projectBrief: briefInput.optional(),
  ownerNotes: z.string().max(5000).optional(),
});

function ensureIds(items, prefix, forcedStatus) {
  return items.map((item) => ({
    ...item,
    id: item.id || `${prefix}_${crypto.randomBytes(4).toString('hex')}`,
    ...(forcedStatus ? { status: forcedStatus } : {}),
  }));
}

async function getOwnedProject(projectId, userId) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new HttpError(404, 'Project not found.');
  }
  if (project.owner.toString() !== userId.toString()) {
    throw new HttpError(403, 'You do not have permission to access this project.');
  }
  return project;
}

export async function listProjects(req, res, next) {
  try {
    const { search, status, sort = 'updated' } = req.query;
    const query = { owner: req.user._id };

    if (status && status !== 'all') {
      query.status = String(status);
    }

    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ title: regex }, { clientName: regex }, { rawInput: regex }];
    }

    const sortMap = {
      updated: { updatedAt: -1 },
      created: { createdAt: -1 },
      score_asc: { 'completeness.score': 1 },
      score_desc: { 'completeness.score': -1 },
      title: { title: 1 },
    };

    const projects = await Project.find(query)
      .sort(sortMap[sort] || sortMap.updated)
      .select(
        'title clientName sourceChannel status analysisSource aiProvider aiModel completeness confirmedRequirements unclearRequirements missingRequirements clarificationQuestions vagueWords createdAt updatedAt'
      );

    return res.json({
      projects: projects.map((p) => {
        const json = p.toJSON();
        return {
          id: json.id,
          title: json.title,
          clientName: json.clientName,
          sourceChannel: json.sourceChannel,
          status: json.status,
          analysisSource: json.analysisSource,
          aiProvider: json.aiProvider,
          aiModel: json.aiModel,
          completeness: json.completeness,
          counts: {
            confirmed: json.confirmedRequirements?.length || 0,
            unclear: json.unclearRequirements?.length || 0,
            missing: json.missingRequirements?.length || 0,
            vagueWords: json.vagueWords?.length || 0,
            openQuestions:
              json.clarificationQuestions?.filter(
                (q) => q.status === 'open' || q.status === 'sent'
              ).length || 0,
            answeredQuestions:
              json.clarificationQuestions?.filter(
                (q) => q.status === 'answered' || q.status === 'resolved'
              ).length || 0,
          },
          createdAt: json.createdAt,
          updatedAt: json.updatedAt,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function getStats(req, res, next) {
  try {
    const projects = await Project.find({ owner: req.user._id }).select(
      'status analysisSource completeness clarificationQuestions missingRequirements unclearRequirements title clientName updatedAt'
    );

    const totalProjects = projects.length;
    const awaitingClient = projects.filter((p) => p.status === 'awaiting_client').length;
    const clientResponded = projects.filter((p) => p.status === 'client_responded').length;
    const readyProjects = projects.filter((p) => p.completeness?.isReadyToBuild).length;
    const openQuestions = projects.reduce(
      (sum, p) =>
        sum +
        (p.clarificationQuestions || []).filter((q) => q.status === 'open' || q.status === 'sent')
          .length,
      0
    );
    const avgCompleteness =
      totalProjects > 0
        ? Math.round(
            projects.reduce((sum, p) => sum + (p.completeness?.score || 0), 0) / totalProjects
          )
        : 0;
    const aiAnalyzedCount = projects.filter((p) => p.analysisSource === 'ai').length;

    const recentProjects = [...projects]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        clientName: p.clientName,
        status: p.status,
        completenessScore: p.completeness?.score || 0,
        openQuestions: (p.clarificationQuestions || []).filter(
          (q) => q.status === 'open' || q.status === 'sent'
        ).length,
        analysisSource: p.analysisSource,
        updatedAt: p.updatedAt,
      }));

    return res.json({
      stats: {
        totalProjects,
        awaitingClient,
        clientResponded,
        readyProjects,
        openQuestions,
        avgCompleteness,
        aiAnalyzedCount,
      },
      recentProjects,
    });
  } catch (err) {
    next(err);
  }
}

export async function createProject(req, res, next) {
  try {
    const data = req.validatedBody;
    const confirmed = ensureIds(data.confirmedRequirements, 'req', 'confirmed');
    const unclear = ensureIds(data.unclearRequirements, 'req', 'unclear');
    const missing = ensureIds(data.missingRequirements, 'req', 'missing');
    const questions = ensureIds(data.clarificationQuestions, 'q');

    const projectPayload = {
      owner: req.user._id,
      title: data.title,
      clientName: data.clientName,
      rawInput: data.rawInput,
      sourceChannel: data.sourceChannel,
      analysisSource: data.analysisSource,
      aiProvider: data.aiProvider,
      aiModel: data.aiModel,
      fallbackReason: data.fallbackReason,
      confirmedRequirements: confirmed,
      unclearRequirements: unclear,
      missingRequirements: missing,
      vagueWords: data.vagueWords,
      clarificationQuestions: questions,
      projectBrief: data.projectBrief || {
        projectOverview: 'To be confirmed',
        projectObjectives: ['To be confirmed'],
        targetAudience: 'To be confirmed',
        confirmedRequirements: confirmed.map((r) => r.text),
        unclearRequirements: unclear.map((r) => r.text),
        missingRequirements: missing.map((r) => r.text),
        functionalRequirements: ['To be confirmed'],
        designRequirements: ['To be confirmed'],
        contentRequirements: 'To be confirmed',
        budget: 'To be confirmed',
        timeline: 'To be confirmed',
        deliverables: ['To be confirmed'],
        questionsRequiringConfirmation: questions.map((q) => q.question),
      },
      ownerNotes: data.ownerNotes,
      activityLog: [
        {
          action: 'created',
          actor: 'owner',
          summary: `Project saved from ${
            data.analysisSource === 'ai' ? 'Gemini AI analysis' : 'rule-based fallback analysis'
          }.`,
          timestamp: new Date(),
        },
      ],
    };

    projectPayload.completeness = evaluateCompleteness(projectPayload);
    projectPayload.status = projectPayload.completeness.isReadyToBuild
      ? 'approved'
      : 'needs_clarification';

    const project = await Project.create(projectPayload);
    return res.status(201).json({ project: project.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function getProject(req, res, next) {
  try {
    const project = await getOwnedProject(req.params.id, req.user._id);
    const shareLinks = await ShareLink.find({ project: project._id, owner: req.user._id }).sort({
      createdAt: -1,
    });
    return res.json({
      project: project.toJSON(),
      shareLinks: shareLinks.map((s) => s.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(req, res, next) {
  try {
    const project = await getOwnedProject(req.params.id, req.user._id);
    const data = req.validatedBody;

    if (data.title !== undefined) project.title = data.title;
    if (data.clientName !== undefined) project.clientName = data.clientName;
    if (data.status !== undefined) project.status = data.status;
    if (data.ownerNotes !== undefined) project.ownerNotes = data.ownerNotes;

    if (data.confirmedRequirements !== undefined) {
      project.confirmedRequirements = ensureIds(data.confirmedRequirements, 'req', 'confirmed');
    }
    if (data.unclearRequirements !== undefined) {
      project.unclearRequirements = ensureIds(data.unclearRequirements, 'req', 'unclear');
    }
    if (data.missingRequirements !== undefined) {
      project.missingRequirements = ensureIds(data.missingRequirements, 'req', 'missing');
    }
    if (data.vagueWords !== undefined) {
      project.vagueWords = data.vagueWords;
    }
    if (data.clarificationQuestions !== undefined) {
      project.clarificationQuestions = ensureIds(data.clarificationQuestions, 'q').map((q) => ({
        ...q,
        answeredAt: q.answeredAt ? new Date(q.answeredAt) : q.clientAnswer ? new Date() : null,
      }));
    }
    if (data.projectBrief !== undefined) {
      project.projectBrief = data.projectBrief;
    }

    project.completeness = evaluateCompleteness(project);

    project.activityLog.push({
      action: 'updated',
      actor: 'owner',
      summary: `Project brief updated (completeness: ${project.completeness.score}%).`,
      timestamp: new Date(),
    });
    if (project.activityLog.length > 50) {
      project.activityLog = project.activityLog.slice(-50);
    }

    await project.save();
    return res.json({ project: project.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const project = await getOwnedProject(req.params.id, req.user._id);
    await ShareLink.deleteMany({ project: project._id });
    await project.deleteOne();
    return res.json({ message: 'Project deleted successfully.', id: project.id });
  } catch (err) {
    next(err);
  }
}

export async function reanalyzeProject(req, res, next) {
  try {
    const project = await getOwnedProject(req.params.id, req.user._id);
    const forceFallback = Boolean(req.body?.forceFallback);
    const result = await analyzeRequirements(project.rawInput, {
      sourceChannel: project.sourceChannel,
      forceFallback,
    });

    project.analysisSource = result.analysisSource;
    project.aiProvider = result.aiProvider;
    project.aiModel = result.aiModel;
    project.fallbackReason = result.fallbackReason;
    project.confirmedRequirements = result.confirmedRequirements;
    project.unclearRequirements = result.unclearRequirements;
    project.missingRequirements = result.missingRequirements;
    project.vagueWords = result.vagueWords;
    project.clarificationQuestions = result.clarificationQuestions;
    project.projectBrief = result.projectBrief;
    project.completeness = evaluateCompleteness(project);

    project.activityLog.push({
      action: 'reanalyzed',
      actor: 'owner',
      summary: `Re-analysed with ${result.analysisSource === 'ai' ? 'Gemini AI' : 'rule-based fallback'} (completeness: ${project.completeness.score}%).`,
      timestamp: new Date(),
    });

    await project.save();
    return res.json({ project: project.toJSON() });
  } catch (err) {
    next(err);
  }
}
