// Browser-only persistence. Nothing is stored anywhere unless the user
// explicitly clicks "Save draft" - this module is never called on page
// load or on every keystroke, only from that one click handler in app.js.

const PREFIX = "clearbrief:draft:";

function hasLocalStorage() {
  return typeof localStorage !== "undefined";
}

export function saveDraft(id, data) {
  if (!hasLocalStorage()) throw new Error("localStorage is not available");
  const record = { id, data, savedAt: new Date().toISOString() };
  localStorage.setItem(PREFIX + id, JSON.stringify(record));
  return record;
}

export function loadDraft(id) {
  if (!hasLocalStorage()) return null;
  const raw = localStorage.getItem(PREFIX + id);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function deleteDraft(id) {
  if (!hasLocalStorage()) return;
  localStorage.removeItem(PREFIX + id);
}

export function listDrafts() {
  if (!hasLocalStorage()) return [];
  const drafts = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) {
      try {
        drafts.push(JSON.parse(localStorage.getItem(key)));
      } catch {
        // skip corrupt entry
      }
    }
  }
  return drafts.sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
}
