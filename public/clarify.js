const $ = (id) => document.getElementById(id);

const els = {
  status: $("status-message"),
  tagline: $("page-tagline"),
  questionsPanel: $("questions-panel"),
  form: $("answers-form"),
  submitBtn: $("submit-btn"),
  ownerPanel: $("owner-panel"),
  ownerAnswersList: $("owner-answers-list"),
  deleteBtn: $("delete-link-btn"),
};

const params = new URLSearchParams(location.search);
const token = params.get("token");
const ownerKey = params.get("ownerKey");

function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

async function init() {
  if (!token) {
    els.status.textContent = "No link token provided.";
    return;
  }

  if (ownerKey) {
    await loadOwnerView();
  } else {
    await loadClientView();
  }
}

async function loadClientView() {
  const res = await fetch(`/api/links/${token}`);
  const data = await res.json();
  if (!data.ok) {
    els.status.textContent = data.error === "link not found or expired"
      ? "This link has expired or no longer exists."
      : "Could not load this link.";
    return;
  }

  els.status.textContent = "";
  els.questionsPanel.hidden = false;

  clearChildren(els.form);
  data.link.questions.forEach((q) => {
    const wrap = document.createElement("div");
    wrap.className = "field-row";

    const fieldId = `answer-${q.id}`;
    const label = document.createElement("label");
    label.setAttribute("for", fieldId);
    label.textContent = q.question;
    wrap.appendChild(label);

    const input = document.createElement("input");
    input.type = "text";
    input.id = fieldId;
    input.dataset.questionId = String(q.id);
    input.value = data.link.answers[q.id] || "";
    wrap.appendChild(input);

    els.form.appendChild(wrap);
  });
}

async function submitAnswers() {
  const inputs = els.form.querySelectorAll("input[data-question-id]");
  const answers = {};
  inputs.forEach((input) => {
    if (input.value.trim()) answers[input.dataset.questionId] = input.value;
  });

  const res = await fetch(`/api/links/${token}/answers`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ answers }),
  });
  const data = await res.json();
  els.status.textContent = data.ok ? "Thanks - your answers were saved." : (data.error || "Could not save answers.");
}

async function loadOwnerView() {
  const res = await fetch(`/api/links/${token}?ownerKey=${encodeURIComponent(ownerKey)}`);
  const data = await res.json();
  if (!data.ok) {
    els.status.textContent = "Could not load this link with that owner key.";
    return;
  }

  els.status.textContent = "";
  els.tagline.textContent = "Owner view - answers submitted by the client.";
  els.ownerPanel.hidden = false;

  clearChildren(els.ownerAnswersList);
  data.link.questions.forEach((q) => {
    const li = document.createElement("li");
    li.className = "item-card";
    const strong = document.createElement("strong");
    strong.textContent = q.question;
    li.appendChild(strong);
    const answer = document.createElement("span");
    answer.className = "item-note";
    answer.textContent = data.link.answers[q.id] || "(no answer yet)";
    li.appendChild(answer);
    els.ownerAnswersList.appendChild(li);
  });
}

async function deleteLink() {
  const confirmed = confirm("Delete this link and all its questions and answers? This cannot be undone.");
  if (!confirmed) return;
  const res = await fetch(`/api/links/${token}?ownerKey=${encodeURIComponent(ownerKey)}`, { method: "DELETE" });
  const data = await res.json();
  if (data.ok) {
    els.ownerPanel.hidden = true;
    els.status.textContent = "Link deleted.";
  } else {
    els.status.textContent = data.error || "Could not delete this link.";
  }
}

els.submitBtn.addEventListener("click", submitAnswers);
els.deleteBtn.addEventListener("click", deleteLink);

init();
