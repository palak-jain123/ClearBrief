import { sortRequest } from "/src/sorter.js";
import { buildBrief } from "/src/brief.js";
import { rankQuestions } from "/src/questions.js";
import { toMarkdown, toPlainText } from "/src/export.js";
import { saveDraft } from "/src/storage.js";

const $ = (id) => document.getElementById(id);

const els = {
  input: $("request-input"),
  templateSelect: $("template-select"),
  aiToggle: $("ai-toggle"),
  sortBtn: $("sort-btn"),
  clearBtn: $("clear-btn"),
  status: $("status-message"),
  resultsSection: $("results-section"),
  itemsList: $("items-list"),
  vagueSection: $("vague-section"),
  vagueList: $("vague-list"),
  briefSection: $("brief-section"),
  briefSections: $("brief-sections"),
  questionsSection: $("questions-section"),
  questionsList: $("questions-list"),
  copyTextBtn: $("copy-text-btn"),
  copyMdBtn: $("copy-md-btn"),
  exportMdBtn: $("export-md-btn"),
  saveDraftBtn: $("save-draft-btn"),
  createLinkBtn: $("create-link-btn"),
  linkResult: $("link-result"),
};

/** @type {{sortResult: object|null, extraCategories: Array, acceptedExtra: Array}} */
const state = { sortResult: null, extraCategories: [], acceptedExtra: [] };

function setStatus(message) {
  els.status.textContent = message;
}

async function loadTemplateCategories(templateId) {
  if (!templateId) return [];
  const res = await fetch(`/templates/${templateId}.json`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.categories || []).map((c) => ({ ...c, keywords: c.keywords || [] }));
}

function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function renderItems(sortResult) {
  clearChildren(els.itemsList);
  for (const item of sortResult.items) {
    const li = document.createElement("li");
    li.className = "item-card";

    const badge = document.createElement("span");
    badge.className = `status-badge status-${item.status}`;
    badge.textContent = item.status;
    li.appendChild(badge);

    const label = document.createElement("span");
    label.textContent = item.categoryKey ? labelForCategory(item.categoryKey) : "General";
    li.appendChild(label);

    if (item.quote) {
      const quote = document.createElement("span");
      quote.className = "item-quote";
      quote.textContent = `"${item.quote}"`;
      li.appendChild(quote);
    }

    if (item.note) {
      const note = document.createElement("span");
      note.className = "item-note";
      note.textContent = item.note;
      li.appendChild(note);
    }

    els.itemsList.appendChild(li);
  }
  els.resultsSection.hidden = sortResult.items.length === 0;
}

const CATEGORY_LABELS = {
  scope: "Scope / Pages",
  deadline: "Deadline",
  features: "Features",
  contentOwner: "Content Owner",
  definitionOfDone: "Definition of Done",
  contactHosting: "Contact / Hosting",
  budget: "Budget",
  context: "Additional Context",
};

function labelForCategory(key) {
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  const extra = state.extraCategories.find((c) => c.key === key);
  return extra ? extra.label : key;
}

function renderVague(sortResult) {
  clearChildren(els.vagueList);
  for (const flag of sortResult.vagueFlags) {
    const li = document.createElement("li");
    li.className = "item-card";

    const quote = document.createElement("strong");
    quote.textContent = `"${flag.quote}"`;
    li.appendChild(quote);

    const question = document.createElement("span");
    question.className = "item-note";
    question.textContent = flag.question;
    li.appendChild(question);

    els.vagueList.appendChild(li);
  }
  els.vagueSection.hidden = sortResult.vagueFlags.length === 0;
}

function currentBrief() {
  return buildBrief(state.sortResult, { extraCategories: state.extraCategories });
}

function currentQuestions() {
  return rankQuestions(state.sortResult, { extraCategories: state.extraCategories });
}

function renderBrief() {
  clearChildren(els.briefSections);
  const brief = currentBrief();

  for (const section of brief.sections) {
    const wrap = document.createElement("div");
    wrap.className = "brief-section";

    const heading = document.createElement("h3");
    heading.textContent = section.label;
    wrap.appendChild(heading);

    const fieldId = `brief-field-${section.key}`;
    const label = document.createElement("label");
    label.setAttribute("for", fieldId);
    label.textContent = `${section.label} details`;
    wrap.appendChild(label);

    const textarea = document.createElement("textarea");
    textarea.id = fieldId;
    textarea.dataset.sectionKey = section.key;
    textarea.value = section.content;
    wrap.appendChild(textarea);

    if (section.status === "open") {
      const noteEl = document.createElement("p");
      noteEl.className = "open-note";
      const questions = section.openItems.map((i) => i.note).filter(Boolean).join(" ");
      noteEl.textContent = questions || "Open - no confirmed detail yet.";
      wrap.appendChild(noteEl);
    }

    els.briefSections.appendChild(wrap);
  }

  if (brief.additionalNotes.length > 0) {
    const wrap = document.createElement("div");
    wrap.className = "brief-section";
    const heading = document.createElement("h3");
    heading.textContent = "Additional notes from the request";
    wrap.appendChild(heading);
    const ul = document.createElement("ul");
    for (const note of brief.additionalNotes) {
      const li = document.createElement("li");
      li.textContent = note;
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
    els.briefSections.appendChild(wrap);
  }

  els.briefSection.hidden = false;
}

function editedBrief() {
  const brief = currentBrief();
  const textareas = els.briefSections.querySelectorAll("textarea[data-section-key]");
  const edited = new Map();
  textareas.forEach((ta) => edited.set(ta.dataset.sectionKey, ta.value));
  return {
    ...brief,
    sections: brief.sections.map((s) => ({ ...s, content: edited.get(s.key) ?? s.content })),
  };
}

function renderQuestions() {
  clearChildren(els.questionsList);
  const questions = currentQuestions();
  for (const q of questions) {
    const li = document.createElement("li");
    const label = document.createElement("strong");
    label.textContent = `${q.categoryLabel}: `;
    li.appendChild(label);
    const text = document.createElement("span");
    text.textContent = q.question;
    li.appendChild(text);
    els.questionsList.appendChild(li);
  }
  els.questionsSection.hidden = false;
}

async function runSort() {
  const text = els.input.value;
  if (!text.trim()) {
    setStatus("Paste a request first.");
    return;
  }

  state.extraCategories = await loadTemplateCategories(els.templateSelect.value);

  if (els.aiToggle.checked) {
    setStatus("Asking the AI parser...");
    try {
      const res = await fetch("/api/ai-parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      setStatus(data.message || "Done.");
    } catch {
      setStatus("AI request failed; showing rule-based results.");
    }
  } else {
    setStatus("Sorted using rule-based analysis.");
  }

  state.sortResult = sortRequest(text, { extraCategories: state.extraCategories });
  renderItems(state.sortResult);
  renderVague(state.sortResult);
  renderBrief();
  renderQuestions();
  els.linkResult.textContent = "";
}

function clearAll() {
  els.input.value = "";
  state.sortResult = null;
  setStatus("");
  els.resultsSection.hidden = true;
  els.vagueSection.hidden = true;
  els.briefSection.hidden = true;
  els.questionsSection.hidden = true;
  els.linkResult.textContent = "";
}

async function copyToClipboard(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus(successMessage);
  } catch {
    setStatus("Could not copy automatically - select and copy the text manually.");
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function handleSaveDraft() {
  if (!state.sortResult) return;
  const brief = editedBrief();
  const questions = currentQuestions();
  const id = `draft-${Date.now()}`;
  saveDraft(id, { raw: state.sortResult.raw, brief, questions });
  setStatus("Draft saved to this browser's local storage.");
}

async function handleCreateLink() {
  if (!state.sortResult) return;
  const questions = currentQuestions().map((q) => ({ question: q.question, categoryKey: q.categoryKey }));
  if (questions.length === 0) {
    els.linkResult.textContent = "There are no open questions to share.";
    return;
  }
  try {
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questions }),
    });
    const data = await res.json();
    clearChildren(els.linkResult);
    if (!data.ok) {
      els.linkResult.textContent = data.error || "Could not create a link.";
      return;
    }
    const p1 = document.createElement("p");
    p1.textContent = "Client link (expires in 14 days):";
    const code1 = document.createElement("code");
    code1.textContent = new URL(data.url, location.origin).toString();
    p1.appendChild(document.createElement("br"));
    p1.appendChild(code1);

    const p2 = document.createElement("p");
    p2.textContent = "Owner key (shown once - save it now, it cannot be recovered):";
    const code2 = document.createElement("code");
    code2.textContent = data.ownerKey;
    p2.appendChild(document.createElement("br"));
    p2.appendChild(code2);

    els.linkResult.appendChild(p1);
    els.linkResult.appendChild(p2);
  } catch {
    els.linkResult.textContent = "Could not reach the server to create a link.";
  }
}

els.sortBtn.addEventListener("click", runSort);
els.clearBtn.addEventListener("click", clearAll);
els.copyTextBtn.addEventListener("click", () => {
  if (!state.sortResult) return;
  copyToClipboard(toPlainText(editedBrief(), currentQuestions()), "Copied as plain text.");
});
els.copyMdBtn.addEventListener("click", () => {
  if (!state.sortResult) return;
  copyToClipboard(toMarkdown(editedBrief(), currentQuestions()), "Copied as Markdown.");
});
els.exportMdBtn.addEventListener("click", () => {
  if (!state.sortResult) return;
  downloadFile("project-brief.md", toMarkdown(editedBrief(), currentQuestions()), "text/markdown");
});
els.saveDraftBtn.addEventListener("click", handleSaveDraft);
els.createLinkBtn.addEventListener("click", handleCreateLink);
