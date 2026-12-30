import crypto from 'node:crypto';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { ShareLink } from '../models/ShareLink.js';
import { User } from '../models/User.js';
import { HttpError } from '../middleware/errorHandler.js';
import { evaluateCompleteness } from '../services/completenessService.js';

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export const createShareSchema = z.object({
  label: z.string().trim().max(120).optional().default('Client Clarification Link'),
  clientNote: z.string().trim().max(1000).optional().default(''),
  expiresInDays: z.number().int().min(1).max(90).optional().default(7),
  allowResubmit: z.boolean().optional().default(false),
  includedQuestionIds: z.array(z.string()).optional().default([]),
});

export const submitShareAnswersSchema = z.object({
  respondentName: z.string().trim().max(100).optional().default(''),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().trim().min(1, 'Answer cannot be empty.').max(4000),
      })
    )
    .min(1, 'Please answer at least one question before submitting.'),
});

function isTbcValue(val) {
  if (!val) return true;
  if (typeof val === 'string') return val.trim().length === 0 || /to be confirmed/i.test(val);
  if (Array.isArray(val)) return val.length === 0 || val.every((x) => /to be confirmed/i.test(x));
  return false;
}

export async function createShareLink(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) throw new HttpError(404, 'Project not found.');
    if (project.owner.toString() !== req.user._id.toString()) {
      throw new HttpError(403, 'You do not have permission to share this project.');
    }

    const { label, clientNote, expiresInDays, allowResubmit, includedQuestionIds } =
      req.validatedBody;

    const validQuestionIds = new Set(project.clarificationQuestions.map((q) => q.id));
    const selectedIds = includedQuestionIds.filter((id) => validQuestionIds.has(id));
    const finalIds =
      selectedIds.length > 0
        ? selectedIds
        : project.clarificationQuestions
            .filter((q) => q.status === 'open' || q.status === 'sent')
            .map((q) => q.id);

    if (finalIds.length === 0) {
      throw new HttpError(
        400,
        'There are no open clarification questions to share. Add a question first.'
      );
    }

    // Generate cryptographically secure 256-bit token; store ONLY its SHA-256 hash
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);
    const tokenPreview = `${rawToken.slice(0, 6)}...${rawToken.slice(-4)}`;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const shareLink = await ShareLink.create({
      project: project._id,
      owner: req.user._id,
      tokenHash,
      tokenPreview,
      label,
      clientNote,
      includedQuestionIds: finalIds,
      expiresAt,
      allowResubmit,
    });

    // Update included questions to "sent" status
    project.clarificationQuestions = project.clarificationQuestions.map((q) => {
      if (finalIds.includes(q.id) && q.status === 'open') {
        q.status = 'sent';
      }
      return q;
    });

    if (project.status === 'needs_clarification' || project.status === 'draft') {
      project.status = 'awaiting_client';
    }

    project.activityLog.push({
      action: 'share_created',
      actor: 'owner',
      summary: `Created secure clarification link "${label}" (${finalIds.length} question${finalIds.length > 1 ? 's' : ''}, expires in ${expiresInDays} day${expiresInDays > 1 ? 's' : ''}).`,
      timestamp: new Date(),
    });
    await project.save();

    return res.status(201).json({
      shareLink: shareLink.toJSON(),
      shareToken: rawToken,
      sharePath: `/clarify/${rawToken}`,
      project: project.toJSON(),
    });
  } catch (err) {
    next(err);
  }
}

export async function listShareLinks(req, res, next) {
  try {
    const project = await Project.findById(req.params.id).select('owner');
    if (!project) throw new HttpError(404, 'Project not found.');
    if (project.owner.toString() !== req.user._id.toString()) {
      throw new HttpError(403, 'You do not have permission to view share links for this project.');
    }

    const links = await ShareLink.find({ project: project._id, owner: req.user._id }).sort({
      createdAt: -1,
    });
    return res.json({ shareLinks: links.map((l) => l.toJSON()) });
  } catch (err) {
    next(err);
  }
}

export async function revokeShareLink(req, res, next) {
  try {
    const link = await ShareLink.findOne({
      _id: req.params.shareId,
      project: req.params.id,
      owner: req.user._id,
    });
    if (!link) throw new HttpError(404, 'Share link not found.');

    link.isRevoked = true;
    link.revokedAt = new Date();
    await link.save();

    const project = await Project.findById(req.params.id);
    if (project) {
      project.activityLog.push({
        action: 'share_revoked',
        actor: 'owner',
        summary: `Revoked share link "${link.label}".`,
        timestamp: new Date(),
      });
      await project.save();
    }

    return res.json({ shareLink: link.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function getPublicShare(req, res, next) {
  try {
    const rawToken = req.params.token;
    if (!rawToken || rawToken.length < 16) {
      throw new HttpError(400, 'Invalid clarification link token.');
    }

    const shareLink = await ShareLink.findOne({ tokenHash: hashToken(rawToken) });
    if (!shareLink) {
      throw new HttpError(404, 'This clarification link does not exist or has been removed.');
    }

    const usability = shareLink.isUsable();
    if (!usability.ok) {
      return res.status(usability.alreadySubmitted ? 409 : 410).json({
        error: usability.reason,
        alreadySubmitted: Boolean(usability.alreadySubmitted),
        isRevoked: shareLink.isRevoked,
        isExpired: shareLink.expiresAt.getTime() < Date.now(),
        submittedAt: shareLink.submittedAt,
      });
    }

    const project = await Project.findById(shareLink.project).select(
      'title clientName rawInput sourceChannel clarificationQuestions projectBrief owner'
    );
    if (!project) {
      throw new HttpError(404, 'The project associated with this link is no longer available.');
    }

    const owner = await User.findById(project.owner).select('name');
    const idSet = new Set(shareLink.includedQuestionIds);
    const questions = project.clarificationQuestions
      .filter((q) => idSet.size === 0 || idSet.has(q.id))
      .map((q) => ({
        id: q.id,
        question: q.question,
        category: q.category,
        priority: q.priority,
        reason: q.reason,
        relatedPhrase: q.relatedPhrase,
        existingAnswer: q.clientAnswer || '',
      }));

    return res.json({
      share: {
        label: shareLink.label,
        clientNote: shareLink.clientNote,
        expiresAt: shareLink.expiresAt,
        allowResubmit: shareLink.allowResubmit,
        projectTitle: project.title,
        clientName: project.clientName,
        requestedBy: owner?.name || 'Project Team',
        originalSummary: project.rawInput.slice(0, 600),
        projectOverview: project.projectBrief?.projectOverview || '',
        questions,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitPublicShare(req, res, next) {
  try {
    const rawToken = req.params.token;
    const shareLink = await ShareLink.findOne({ tokenHash: hashToken(rawToken) });
    if (!shareLink) {
      throw new HttpError(404, 'This clarification link does not exist or has been removed.');
    }

    const usability = shareLink.isUsable();
    if (!usability.ok) {
      return res.status(usability.alreadySubmitted ? 409 : 410).json({
        error: usability.reason,
      });
    }

    const project = await Project.findById(shareLink.project);
    if (!project) {
      throw new HttpError(404, 'Associated project could not be found.');
    }

    const { respondentName, answers } = req.validatedBody;
    const answerMap = new Map(answers.map((a) => [a.questionId, a.answer.trim()]));
    const allowedIds = new Set(shareLink.includedQuestionIds);
    const appliedResponses = [];
    const answeredCategories = new Set();

    for (const q of project.clarificationQuestions) {
      if (allowedIds.size > 0 && !allowedIds.has(q.id)) continue;
      if (!answerMap.has(q.id)) continue;

      const reply = answerMap.get(q.id);
      if (!reply) continue;

      q.clientAnswer = reply;
      q.status = 'answered';
      q.answeredAt = new Date();
      answeredCategories.add(q.category);

      appliedResponses.push({
        questionId: q.id,
        question: q.question,
        answer: reply,
      });

      // Add a confirmed requirement backed by the client's explicit clarification response
      const existingIdx = project.confirmedRequirements.findIndex(
        (r) => r.updatedBy === 'client' && r.text.includes(q.question.slice(0, 35))
      );
      const itemText = `${reply}`;
      if (existingIdx >= 0) {
        project.confirmedRequirements[existingIdx].text = itemText;
        project.confirmedRequirements[existingIdx].sourcePhrase = `Client reply to: "${q.question}"`;
        project.confirmedRequirements[existingIdx].sourceVerified = true;
      } else {
        project.confirmedRequirements.push({
          id: `req_${crypto.randomBytes(4).toString('hex')}`,
          text: itemText,
          category: q.category,
          sourcePhrase: `Client reply to: "${q.question}"`,
          reason: `Provided directly by ${respondentName || 'client'} via clarification link.`,
          status: 'confirmed',
          sourceVerified: true,
          updatedBy: 'client',
        });
      }

      // Safely fill empty / "To be confirmed" brief fields with direct client answers
      if (q.category === 'audience' && isTbcValue(project.projectBrief.targetAudience)) {
        project.projectBrief.targetAudience = reply;
      }
      if (q.category === 'content' && isTbcValue(project.projectBrief.contentRequirements)) {
        project.projectBrief.contentRequirements = reply;
      }
      if (q.category === 'budget' && isTbcValue(project.projectBrief.budget)) {
        project.projectBrief.budget = reply;
      }
      if (q.category === 'timeline' && isTbcValue(project.projectBrief.timeline)) {
        project.projectBrief.timeline = reply;
      }
      if (q.category === 'purpose' && isTbcValue(project.projectBrief.projectObjectives)) {
        project.projectBrief.projectObjectives = [reply];
      }
      if (q.category === 'pages_features') {
        const clean = (project.projectBrief.functionalRequirements || []).filter(
          (x) => !/to be confirmed/i.test(x)
        );
        if (!clean.includes(reply)) {
          project.projectBrief.functionalRequirements = [...clean, reply];
        }
      }
      if (q.category === 'design') {
        const clean = (project.projectBrief.designRequirements || []).filter(
          (x) => !/to be confirmed/i.test(x)
        );
        if (!clean.includes(reply)) {
          project.projectBrief.designRequirements = [...clean, reply];
        }
      }
      if (q.category === 'deliverables') {
        const clean = (project.projectBrief.deliverables || []).filter(
          (x) => !/to be confirmed/i.test(x)
        );
        if (!clean.includes(reply)) {
          project.projectBrief.deliverables = [...clean, reply];
        }
      }
    }

    if (appliedResponses.length === 0) {
      throw new HttpError(400, 'No valid answers matched the questions in this clarification link.');
    }

    // Remove missing/unclear items in categories that now have answered responses
    // (only when no open/sent questions remain in that category)
    for (const cat of answeredCategories) {
      const stillOpenInCat = project.clarificationQuestions.some(
        (q) => q.category === cat && (q.status === 'open' || q.status === 'sent')
      );
      if (!stillOpenInCat) {
        project.missingRequirements = project.missingRequirements.filter((m) => m.category !== cat);
        project.unclearRequirements = project.unclearRequirements.filter((u) => u.category !== cat);
      }
    }

    // Keep brief requirement lists synced
    project.projectBrief.confirmedRequirements = project.confirmedRequirements.map((r) => r.text);
    project.projectBrief.unclearRequirements = project.unclearRequirements.map((r) => r.text);
    project.projectBrief.missingRequirements = project.missingRequirements.map((r) => r.text);
    project.projectBrief.questionsRequiringConfirmation = project.clarificationQuestions
      .filter((q) => q.status === 'open' || q.status === 'sent')
      .map((q) => q.question);

    project.completeness = evaluateCompleteness(project);
    project.status = project.completeness.isReadyToBuild ? 'approved' : 'client_responded';

    project.activityLog.push({
      action: 'client_responded',
      actor: 'client',
      summary: `${respondentName || 'Client'} answered ${appliedResponses.length} question${appliedResponses.length > 1 ? 's' : ''}. Completeness is now ${project.completeness.score}%.`,
      timestamp: new Date(),
    });

    await project.save();

    shareLink.submittedAt = new Date();
    shareLink.submissionCount += 1;
    shareLink.respondentName = respondentName || shareLink.respondentName;
    shareLink.lastResponses = appliedResponses;
    await shareLink.save();

    return res.json({
      message: 'Thank you! Your clarification answers have been saved to the project brief.',
      answeredCount: appliedResponses.length,
      submittedAt: shareLink.submittedAt,
    });
  } catch (err) {
    next(err);
  }
}
