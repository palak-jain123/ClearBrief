import { CheckCircle2, AlertTriangle, XCircle, Sparkles, Cpu } from 'lucide-react';
import { STATUS_LABELS } from '../utils/exportBrief.js';

export function RequirementBadge({ status }) {
  if (status === 'confirmed') {
    return (
      <span className="badge badge-confirmed">
        <CheckCircle2 size={12} /> Confirmed
      </span>
    );
  }
  if (status === 'unclear') {
    return (
      <span className="badge badge-unclear">
        <AlertTriangle size={12} /> Unclear
      </span>
    );
  }
  return (
    <span className="badge badge-missing">
      <XCircle size={12} /> Missing
    </span>
  );
}

export function AnalysisSourceBadge({ source, provider }) {
  if (source === 'ai') {
    return (
      <span className="badge badge-ai" title={`Analysed by ${provider || 'Gemini AI'}`}>
        <Sparkles size={12} /> AI Analysed
      </span>
    );
  }
  return (
    <span className="badge badge-fallback" title="Rule-based fallback analyzer (no AI API used)">
      <Cpu size={12} /> Rule-based Fallback
    </span>
  );
}

export function ProjectStatusBadge({ status }) {
  const cls =
    status === 'approved'
      ? 'badge-confirmed'
      : status === 'client_responded'
        ? 'badge-ai'
        : status === 'awaiting_client'
          ? 'badge-info'
          : status === 'needs_clarification'
            ? 'badge-unclear'
            : 'badge-neutral';
  return <span className={`badge ${cls}`}>{STATUS_LABELS[status] || status}</span>;
}

export function PriorityBadge({ priority }) {
  const cls =
    priority === 'high'
      ? 'badge-missing'
      : priority === 'medium'
        ? 'badge-unclear'
        : 'badge-neutral';
  return <span className={`badge ${cls}`}>{priority || 'medium'} priority</span>;
}
