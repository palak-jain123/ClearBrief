import mongoose from 'mongoose';

const responseItemSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true, trim: true, maxlength: 4000 },
  },
  { _id: false }
);

const shareLinkSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tokenPreview: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      default: 'Client Clarification Link',
      trim: true,
      maxlength: 120,
    },
    clientNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    includedQuestionIds: {
      type: [String],
      default: [],
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    allowResubmit: {
      type: Boolean,
      default: false,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    submissionCount: {
      type: Number,
      default: 0,
    },
    respondentName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    lastResponses: {
      type: [responseItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.project = ret.project ? ret.project.toString() : null;
        ret.owner = ret.owner ? ret.owner.toString() : null;
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        return ret;
      },
    },
  }
);

shareLinkSchema.methods.isUsable = function isUsable() {
  if (this.isRevoked) return { ok: false, reason: 'This clarification link has been revoked by the project owner.' };
  if (this.expiresAt.getTime() < Date.now()) {
    return { ok: false, reason: 'This clarification link has expired.' };
  }
  if (this.submittedAt && !this.allowResubmit) {
    return { ok: false, reason: 'Responses have already been submitted through this link.', alreadySubmitted: true };
  }
  return { ok: true };
};

export const ShareLink = mongoose.model('ShareLink', shareLinkSchema);
