function listToMd(items) {
  if (!items || items.length === 0) return '- To be confirmed';
  return items.map((item) => `- ${item}`).join('\n');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMarkdownBrief(project) {
  const b = project.projectBrief || {};
  const lines = [
    `# ${project.title || 'Project Brief'}`,
    '',
    `> Generated with **ClearBrief** (Team Zoro) — Analysis mode: ${
      project.analysisSource === 'ai'
        ? `AI (${project.aiProvider || 'gemini'} / ${project.aiModel || ''})`
        : 'Rule-based fallback'
    }`,
    project.clientName ? `> **Client:** ${project.clientName}` : null,
    project.completeness ? `> **Completeness Score:** ${project.completeness.score}% (${project.completeness.level.replace(/_/g, ' ')})` : null,
    '',
    '## Original Client Request',
    `> ${(project.rawInput || '').replace(/\n/g, '\n> ')}`,
    '',
    '## 1. Project Overview',
    b.projectOverview || 'To be confirmed',
    '',
    '## 2. Project Objectives',
    listToMd(b.projectObjectives),
    '',
    '## 3. Target Audience',
    b.targetAudience || 'To be confirmed',
    '',
    '## 4. Confirmed Requirements',
    listToMd(b.confirmedRequirements),
    '',
    '## 5. Unclear Requirements (Needs Clarification)',
    listToMd(b.unclearRequirements),
    '',
    '## 6. Missing Requirements',
    listToMd(b.missingRequirements),
    '',
    '## 7. Functional Requirements',
    listToMd(b.functionalRequirements),
    '',
    '## 8. Design Requirements',
    listToMd(b.designRequirements),
    '',
    '## 9. Content Requirements',
    b.contentRequirements || 'To be confirmed',
    '',
    '## 10. Budget',
    b.budget || 'To be confirmed',
    '',
    '## 11. Timeline',
    b.timeline || 'To be confirmed',
    '',
    '## 12. Deliverables',
    listToMd(b.deliverables),
    '',
    '## 13. Questions Requiring Client Confirmation',
    ...(project.clarificationQuestions?.length
      ? project.clarificationQuestions.map((q, idx) => {
          const answerPart = q.clientAnswer ? `\n   - **Client Answer:** ${q.clientAnswer}` : '';
          return `${idx + 1}. [${q.status.toUpperCase()}] ${q.question}${answerPart}`;
        })
      : (b.questionsRequiringConfirmation || ['To be confirmed']).map((q, idx) => `${idx + 1}. ${q}`)),
    '',
    '---',
    '*Notice: ClearBrief never presents assumptions as confirmed facts. Any section marked "To be confirmed" requires client sign-off before development begins.*',
  ].filter((line) => line !== null);

  return lines.join('\n');
}

export function downloadMarkdownBrief(project) {
  const md = buildMarkdownBrief(project);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = (project.title || 'clearbrief-project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'project-brief'}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printPdfBrief(project) {
  const b = project.projectBrief || {};
  const listHtml = (items) => {
    const arr = items && items.length ? items : ['To be confirmed'];
    return `<ul>${arr.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
  };

  const questionsHtml = project.clarificationQuestions?.length
    ? `<ol>${project.clarificationQuestions
        .map(
          (q) =>
            `<li><strong>[${escapeHtml(q.status.toUpperCase())}]</strong> ${escapeHtml(q.question)}${
              q.clientAnswer
                ? `<div class="answer">Client answer: ${escapeHtml(q.clientAnswer)}</div>`
                : ''
            }</li>`
        )
        .join('')}</ol>`
    : listHtml(b.questionsRequiringConfirmation);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(project.title || 'Project Brief')} — ClearBrief</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #102419; max-width: 820px; margin: 0 auto; padding: 32px; line-height: 1.5; font-size: 13px; }
    .header { border-bottom: 2px solid #15803d; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { margin: 0; font-size: 24px; color: #102419; }
    .meta { font-size: 11.5px; color: #435b4e; margin-top: 4px; }
    .pill { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #dcfce7; color: #166534; font-weight: 600; font-size: 11.5px; }
    h2 { font-size: 14px; color: #166534; border-bottom: 1px solid #d8e5dc; padding-bottom: 4px; margin: 18px 0 8px; }
    p, ul, ol { margin: 6px 0; }
    ul, ol { padding-left: 20px; }
    li { margin-bottom: 4px; }
    .quote { background: #f4f8f5; border-left: 3px solid #15803d; padding: 10px 14px; font-style: italic; margin: 8px 0 16px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .box { border: 1px solid #d8e5dc; border-radius: 8px; padding: 10px 12px; background: #fafcfa; }
    .box strong { display: block; font-size: 11.5px; color: #435b4e; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 4px; }
    .answer { margin-top: 4px; padding: 5px 8px; background: #dcfce7; border-radius: 4px; color: #14532d; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #d8e5dc; font-size: 11px; color: #687f73; }
    @media print { body { padding: 12px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(project.title || 'Project Brief')}</h1>
      <div class="meta">
        ClearBrief Project Brief (Team Zoro)
        ${project.clientName ? ` · Client: ${escapeHtml(project.clientName)}` : ''}
        · Mode: ${project.analysisSource === 'ai' ? 'Gemini AI' : 'Rule-based Fallback'}
      </div>
    </div>
    ${
      project.completeness
        ? `<div class="pill">Completeness: ${project.completeness.score}%</div>`
        : ''
    }
  </div>

  <h2>Original Client Message</h2>
  <div class="quote">${escapeHtml(project.rawInput || '')}</div>

  <h2>Project Overview</h2>
  <p>${escapeHtml(b.projectOverview || 'To be confirmed')}</p>

  <div class="grid">
    <div class="box"><strong>Target Audience</strong>${escapeHtml(b.targetAudience || 'To be confirmed')}</div>
    <div class="box"><strong>Content Requirements</strong>${escapeHtml(b.contentRequirements || 'To be confirmed')}</div>
    <div class="box"><strong>Budget</strong>${escapeHtml(b.budget || 'To be confirmed')}</div>
    <div class="box"><strong>Timeline</strong>${escapeHtml(b.timeline || 'To be confirmed')}</div>
  </div>

  <h2>Project Objectives</h2>
  ${listHtml(b.projectObjectives)}

  <h2>Confirmed Requirements</h2>
  ${listHtml(b.confirmedRequirements)}

  <h2>Unclear Requirements</h2>
  ${listHtml(b.unclearRequirements)}

  <h2>Missing Requirements</h2>
  ${listHtml(b.missingRequirements)}

  <h2>Functional Requirements</h2>
  ${listHtml(b.functionalRequirements)}

  <h2>Design Requirements</h2>
  ${listHtml(b.designRequirements)}

  <h2>Deliverables</h2>
  ${listHtml(b.deliverables)}

  <h2>Questions Requiring Client Confirmation</h2>
  ${questionsHtml}

  <div class="footer">
    Generated by ClearBrief (Team Zoro). ClearBrief never presents assumptions as confirmed facts — any item marked "To be confirmed" requires client verification before development begins.
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    throw new Error('Popup blocked. Please allow popups to export as PDF.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export const CATEGORY_LABELS = {
  purpose: 'Project Purpose',
  audience: 'Target Audience',
  pages_features: 'Pages & Features',
  design: 'Design Expectations',
  content: 'Content Requirements',
  budget: 'Budget',
  timeline: 'Timeline',
  deliverables: 'Deliverables',
  technical: 'Technical',
  general: 'General',
};

export const STATUS_LABELS = {
  draft: 'Draft',
  needs_clarification: 'Needs Clarification',
  awaiting_client: 'Awaiting Client',
  client_responded: 'Client Responded',
  approved: 'Ready / Approved',
};
