/**
 * Project Completeness Checker
 * Evaluates 8 core requirement dimensions and NEVER claims a project is ready
 * while critical gaps or unresolved clarification questions remain.
 */

const DIMENSIONS = [
  { key: 'purpose', label: 'Project Purpose', weight: 15, critical: true },
  { key: 'audience', label: 'Target Audience', weight: 10, critical: false },
  { key: 'pages_features', label: 'Pages & Features', weight: 20, critical: true },
  { key: 'design', label: 'Design Expectations', weight: 12, critical: false },
  { key: 'content', label: 'Content Requirements', weight: 13, critical: true },
  { key: 'budget', label: 'Budget', weight: 10, critical: false },
  { key: 'timeline', label: 'Timeline', weight: 12, critical: true },
  { key: 'deliverables', label: 'Deliverables', weight: 8, critical: false },
];

function isConfirmedValue(val) {
  if (!val) return false;
  if (typeof val === 'string') {
    const cleaned = val.trim().toLowerCase();
    return cleaned.length > 0 && !cleaned.includes('to be confirmed') && cleaned !== 'tbc' && cleaned !== 'tbd';
  }
  if (Array.isArray(val)) {
    return val.some((item) => isConfirmedValue(item));
  }
  return false;
}

export function evaluateCompleteness(project) {
  const confirmed = project.confirmedRequirements || [];
  const unclear = project.unclearRequirements || [];
  const missing = project.missingRequirements || [];
  const questions = project.clarificationQuestions || [];
  const brief = project.projectBrief || {};

  const unresolvedItems = [];
  const dimensions = DIMENSIONS.map((dim) => {
    const confirmedInDim = confirmed.filter((r) => r.category === dim.key);
    const unclearInDim = unclear.filter((r) => r.category === dim.key);
    const missingInDim = missing.filter((r) => r.category === dim.key);
    const openQuestionsInDim = questions.filter(
      (q) => q.category === dim.key && (q.status === 'open' || q.status === 'sent')
    );
    const answeredQuestionsInDim = questions.filter(
      (q) => q.category === dim.key && (q.status === 'answered' || q.status === 'resolved')
    );

    // Check edited brief fields directly too so manual edits raise completeness accurately
    let briefFilled = false;
    if (dim.key === 'purpose') briefFilled = isConfirmedValue(brief.projectObjectives);
    if (dim.key === 'audience') briefFilled = isConfirmedValue(brief.targetAudience);
    if (dim.key === 'pages_features') briefFilled = isConfirmedValue(brief.functionalRequirements) && !brief.functionalRequirements.every((x) => /to be confirmed/i.test(x));
    if (dim.key === 'design') briefFilled = isConfirmedValue(brief.designRequirements);
    if (dim.key === 'content') briefFilled = isConfirmedValue(brief.contentRequirements);
    if (dim.key === 'budget') briefFilled = isConfirmedValue(brief.budget);
    if (dim.key === 'timeline') briefFilled = isConfirmedValue(brief.timeline);
    if (dim.key === 'deliverables') briefFilled = isConfirmedValue(brief.deliverables);

    const hasConcreteSignal = confirmedInDim.length > 0 || answeredQuestionsInDim.length > 0 || briefFilled;
    const hasBlockers = unclearInDim.length > 0 || missingInDim.length > 0 || openQuestionsInDim.length > 0;

    let ratio = 0;
    let status = 'missing';
    let detail = '';

    if (hasConcreteSignal && !hasBlockers) {
      ratio = 1;
      status = 'complete';
      detail = 'Clearly specified and no open blockers.';
    } else if (hasConcreteSignal && hasBlockers) {
      // Partial: even if client answered one part or mentioned deliverable, unresolved ambiguities lower score
      const penalty = Math.min(0.6, openQuestionsInDim.length * 0.25 + unclearInDim.length * 0.2 + missingInDim.length * 0.25);
      ratio = Math.max(0.35, Number((0.9 - penalty).toFixed(2)));
      status = 'partial';
      const reasons = [];
      if (unclearInDim.length) reasons.push(`${unclearInDim.length} unclear`);
      if (missingInDim.length) reasons.push(`${missingInDim.length} missing`);
      if (openQuestionsInDim.length) reasons.push(`${openQuestionsInDim.length} open Q`);
      detail = `Partially defined (${reasons.join(', ')}).`;
      unresolvedItems.push(`${dim.label}: ${detail}`);
    } else if (unclearInDim.length > 0) {
      ratio = 0.25;
      status = 'partial';
      detail = `Mentioned vaguely (${unclearInDim.length} unclear item${unclearInDim.length > 1 ? 's' : ''}). Needs clarification.`;
      unresolvedItems.push(`${dim.label}: Mentioned ambiguously — needs specifics.`);
    } else {
      ratio = 0;
      status = 'missing';
      detail = 'Not provided yet.';
      unresolvedItems.push(`${dim.label}: Missing from project brief.`);
    }

    const score = Math.round(dim.weight * ratio);
    return {
      key: dim.key,
      label: dim.label,
      weight: dim.weight,
      score,
      status,
      detail,
    };
  });

  const rawScore = dimensions.reduce((sum, d) => sum + d.score, 0);
  const openHighPriority = questions.filter((q) => q.priority === 'high' && (q.status === 'open' || q.status === 'sent'));
  const criticalIncomplete = dimensions.filter((d) => {
    const meta = DIMENSIONS.find((m) => m.key === d.key);
    return meta?.critical && d.status !== 'complete';
  });

  // Never report 100% if unresolved items or critical missing dimensions remain
  let score = Math.min(100, Math.max(0, rawScore));
  if ((unresolvedItems.length > 0 || openHighPriority.length > 0) && score >= 95) {
    score = 90;
  }

  const isReadyToBuild =
    score >= 85 && criticalIncomplete.length === 0 && openHighPriority.length === 0;

  let level = 'incomplete';
  let summary = '';
  if (score < 40) {
    level = 'incomplete';
    summary = 'Critical project details are missing or vague. Do not start development before getting client confirmation.';
  } else if (score < 70) {
    level = 'needs_clarification';
    summary = 'Some requirements are identified, but key scope, timeline, or content decisions still need clarification.';
  } else if (!isReadyToBuild) {
    level = 'mostly_ready';
    summary = 'Most details are captured. Resolve the remaining critical or high-priority questions before locking scope.';
  } else {
    level = 'ready';
    summary = 'Core requirements are confirmed with no open high-priority blockers. Ready for final sign-off and planning.';
  }

  // Recommend highest-impact unanswered questions (high priority first, critical dimensions first)
  const criticalKeys = new Set(DIMENSIONS.filter((d) => d.critical).map((d) => d.key));
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const nextRecommendedQuestions = questions
    .filter((q) => q.status === 'open' || q.status === 'sent')
    .sort((a, b) => {
      const pa = priorityOrder[a.priority] ?? 1;
      const pb = priorityOrder[b.priority] ?? 1;
      if (pa !== pb) return pa - pb;
      const ca = criticalKeys.has(a.category) ? 0 : 1;
      const cb = criticalKeys.has(b.category) ? 0 : 1;
      return ca - cb;
    })
    .slice(0, 4)
    .map((q) => q.question);

  return {
    score,
    level,
    summary,
    isReadyToBuild,
    dimensions,
    unresolvedItems,
    nextRecommendedQuestions,
    evaluatedAt: new Date(),
  };
}
