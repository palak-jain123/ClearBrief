/**
 * Renders a brief + ranked questions as plain text or Markdown for
 * copy/export. Pure string formatting - no network, no storage.
 */

export function toMarkdown(brief, questions, { title = "Project Brief" } = {}) {
  const lines = [`# ${title}`, ""];

  lines.push("## Brief", "");
  for (const section of brief.sections) {
    lines.push(`### ${section.label}`);
    lines.push(section.content === "To be confirmed" ? "_To be confirmed_" : section.content);
    lines.push("");
  }

  if (brief.additionalNotes.length > 0) {
    lines.push("### Additional notes from the request", "");
    for (const note of brief.additionalNotes) lines.push(`- ${note}`);
    lines.push("");
  }

  lines.push("## Open Questions for the Client", "");
  if (questions.length === 0) {
    lines.push("_No open questions - everything required was confirmed._");
  } else {
    questions.forEach((q, i) => {
      lines.push(`${i + 1}. **${q.categoryLabel}**: ${q.question}`);
    });
  }
  lines.push("");

  return lines.join("\n");
}

export function toPlainText(brief, questions, { title = "Project Brief" } = {}) {
  const lines = [title, "=".repeat(title.length), ""];

  lines.push("BRIEF", "");
  for (const section of brief.sections) {
    lines.push(`${section.label}:`);
    lines.push(`  ${section.content === "To be confirmed" ? "To be confirmed" : section.content}`);
    lines.push("");
  }

  if (brief.additionalNotes.length > 0) {
    lines.push("Additional notes from the request:");
    for (const note of brief.additionalNotes) lines.push(`  - ${note}`);
    lines.push("");
  }

  lines.push("OPEN QUESTIONS FOR THE CLIENT", "");
  if (questions.length === 0) {
    lines.push("No open questions - everything required was confirmed.");
  } else {
    questions.forEach((q, i) => {
      lines.push(`${i + 1}. [${q.categoryLabel}] ${q.question}`);
    });
  }
  lines.push("");

  return lines.join("\n");
}
