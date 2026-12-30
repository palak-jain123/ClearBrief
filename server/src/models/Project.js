import mongoose from 'mongoose';

const requirementItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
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
      ],
      default: 'general',
    },
    sourcePhrase: { type: String, default: '', trim: true },
    reason: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['confirmed', 'unclear', 'missing'],
      required: true,
    },
    sourceVerified: { type: Boolean, default: false },
    updatedBy: { type: String, enum: ['ai', 'fallback', 'owner', 'client'], default: 'owner' },
  },
  { _id: false }
);

const vagueWordSchema = new mongoose.Schema(
  {
    word: { type: String, required: true, trim: true },
    sourcePhrase: { type: String, default: '', trim: true },
    whyUnclear: { type: String, required: true, trim: true },
    suggestedQuestion: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
  },
  { _id: false }
);

const clarificationQuestionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    question: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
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
      ],
      default: 'general',
    },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    reason: { type: String, default: '', trim: true },
    relatedPhrase: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['open', 'sent', 'answered', 'resolved', 'dismissed'],
      default: 'open',
    },
    clientAnswer: { type: String, default: '', trim: true },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const projectBriefSchema = new mongoose.Schema(
  {
    projectOverview: { type: String, default: 'To be confirmed' },
    projectObjectives: { type: [String], default: [] },
    targetAudience: { type: String, default: 'To be confirmed' },
    confirmedRequirements: { type: [String], default: [] },
    unclearRequirements: { type: [String], default: [] },
    missingRequirements: { type: [String], default: [] },
    functionalRequirements: { type: [String], default: [] },
    designRequirements: { type: [String], default: [] },
    contentRequirements: { type: String, default: 'To be confirmed' },
    budget: { type: String, default: 'To be confirmed' },
    timeline: { type: String, default: 'To be confirmed' },
    deliverables: { type: [String], default: [] },
    questionsRequiringConfirmation: { type: [String], default: [] },
  },
  { _id: false }
);

const completenessDimensionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    weight: { type: Number, required: true },
    score: { type: Number, required: true },
    status: { type: String, enum: ['complete', 'partial', 'missing'], required: true },
    detail: { type: String, default: '' },
  },
  { _id: false }
);

const completenessSchema = new mongoose.Schema(
  {
    score: { type: Number, default: 0, min: 0, max: 100 },
    level: {
      type: String,
      enum: ['incomplete', 'needs_clarification', 'mostly_ready', 'ready'],
      default: 'incomplete',
    },
    summary: { type: String, default: '' },
    isReadyToBuild: { type: Boolean, default: false },
    dimensions: { type: [completenessDimensionSchema], default: [] },
    unresolvedItems: { type: [String], default: [] },
    nextRecommendedQuestions: { type: [String], default: [] },
    evaluatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const activityEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actor: { type: String, enum: ['owner', 'client', 'system'], default: 'system' },
    summary: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: [160, 'Project title cannot exceed 160 characters'],
    },
    clientName: {
      type: String,
      trim: true,
      maxlength: [100, 'Client name cannot exceed 100 characters'],
      default: '',
    },
    rawInput: {
      type: String,
      required: [true, 'Original client message is required'],
      maxlength: [15000, 'Input message cannot exceed 15,000 characters'],
    },
    sourceChannel: {
      type: String,
      enum: ['whatsapp', 'email', 'slack', 'chat', 'meeting_notes', 'other'],
      default: 'other',
    },
    status: {
      type: String,
      enum: ['draft', 'needs_clarification', 'awaiting_client', 'client_responded', 'approved'],
      default: 'needs_clarification',
    },
    analysisSource: {
      type: String,
      enum: ['ai', 'fallback'],
      required: true,
      default: 'fallback',
    },
    aiProvider: { type: String, default: 'rule-based' },
    aiModel: { type: String, default: 'none' },
    fallbackReason: { type: String, default: '' },
    confirmedRequirements: { type: [requirementItemSchema], default: [] },
    unclearRequirements: { type: [requirementItemSchema], default: [] },
    missingRequirements: { type: [requirementItemSchema], default: [] },
    vagueWords: { type: [vagueWordSchema], default: [] },
    clarificationQuestions: { type: [clarificationQuestionSchema], default: [] },
    projectBrief: { type: projectBriefSchema, default: () => ({}) },
    completeness: { type: completenessSchema, default: () => ({}) },
    ownerNotes: { type: String, default: '', maxlength: 5000 },
    activityLog: { type: [activityEntrySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.owner = ret.owner ? ret.owner.toString() : null;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ owner: 1, updatedAt: -1 });
projectSchema.index({ owner: 1, status: 1 });

export const Project = mongoose.model('Project', projectSchema);
