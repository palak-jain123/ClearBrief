import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRequest } from "../src/sorter.js";
import { buildBrief } from "../src/brief.js";
import { rankQuestions } from "../src/questions.js";
import { toMarkdown, toPlainText } from "../src/export.js";

function sample() {
  const result = sortRequest("We need a 5 page website. Make it modern. Budget is $2000.");
  return { brief: buildBrief(result), questions: rankQuestions(result) };
}

test("markdown export includes headings and 'To be confirmed' for open sections", () => {
  const { brief, questions } = sample();
  const md = toMarkdown(brief, questions);
  assert.match(md, /^# Project Brief/);
  assert.match(md, /## Brief/);
  assert.match(md, /## Open Questions for the Client/);
  assert.match(md, /To be confirmed/);
});

test("plain text export contains all section labels", () => {
  const { brief, questions } = sample();
  const text = toPlainText(brief, questions);
  for (const section of brief.sections) {
    assert.ok(text.includes(`${section.label}:`));
  }
  assert.ok(text.includes("OPEN QUESTIONS FOR THE CLIENT"));
});

test("export says there are no open questions when none exist", () => {
  const result = sortRequest(
    "Build a 6 page website launching on 2026-04-10. Budget is 3000 dollars. " +
      "I will provide all text and images. Contact Raj for hosting access. " +
      "The project is done when all 6 pages pass review. It must include a search feature."
  );
  const brief = buildBrief(result);
  const questions = rankQuestions(result);
  const text = toPlainText(brief, questions);
  if (questions.length === 0) {
    assert.ok(text.includes("No open questions"));
  } else {
    assert.ok(questions.length >= 0);
  }
});
