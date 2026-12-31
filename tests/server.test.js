import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(__dirname);
const SERVER_PATH = join(ROOT, "server", "server.js");
const DATA_FILE = join(ROOT, "data", "links.json");

function spawnServer(port, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [SERVER_PATH], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port), ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) reject(new Error("server did not start in time"));
    }, 8000);
    proc.stdout.on("data", (chunk) => {
      if (!resolved && chunk.toString().includes("listening")) {
        resolved = true;
        clearTimeout(timer);
        resolve(proc);
      }
    });
    proc.stderr.on("data", (chunk) => {
      process.stderr.write(`[server stderr] ${chunk}`);
    });
    proc.on("error", reject);
  });
}

function stopServer(proc) {
  return new Promise((resolve) => {
    proc.once("exit", resolve);
    proc.kill();
  });
}

after(() => {
  if (existsSync(DATA_FILE)) rmSync(DATA_FILE);
});

test("serves the front end and static assets", async () => {
  const port = 4601;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;

    const home = await fetch(base + "/");
    assert.equal(home.status, 200);
    assert.match(await home.text(), /ClearBrief/);

    const css = await fetch(base + "/styles.css");
    assert.equal(css.status, 200);

    const src = await fetch(base + "/src/sorter.js");
    assert.equal(src.status, 200);
    assert.match(await src.text(), /sortRequest/);

    const tmpl = await fetch(base + "/templates/shop.json");
    assert.equal(tmpl.status, 200);
    const tmplJson = await tmpl.json();
    assert.equal(tmplJson.id, "shop");

    const missing = await fetch(base + "/does-not-exist.xyz");
    assert.equal(missing.status, 404);
  } finally {
    await stopServer(proc);
  }
});

test("blocks path traversal outside the served directory", async () => {
  const port = 4602;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(base + "/../package.json");
    assert.notEqual(res.status, 200);
  } finally {
    await stopServer(proc);
  }
});

test("POST /api/ai-parse falls back to rule-based results when AI is disabled", async () => {
  const port = 4603;
  const proc = await spawnServer(port, { ENABLE_AI: "false" });
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(base + "/api/ai-parse", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Build a modern website quickly." }),
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.source, "rules");
    assert.match(data.message, /disabled/);
    assert.ok(Array.isArray(data.items) && data.items.length > 0);
  } finally {
    await stopServer(proc);
  }
});

test("POST /api/ai-parse falls back gracefully when the AI call itself fails", async () => {
  const port = 4604;
  const proc = await spawnServer(port, { ENABLE_AI: "true", AI_API_KEY: "definitely-not-a-real-key" });
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(base + "/api/ai-parse", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Build a modern website quickly." }),
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.source, "rules");
    assert.ok(Array.isArray(data.items) && data.items.length > 0);
  } finally {
    await stopServer(proc);
  }
});

test("POST /api/ai-parse rejects an empty text field", async () => {
  const port = 4605;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(base + "/api/ai-parse", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "" }),
    });
    assert.equal(res.status, 400);
  } finally {
    await stopServer(proc);
  }
});

test("client-link lifecycle: create, read, answer, owner-read, delete", async () => {
  const port = 4606;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;

    const createRes = await fetch(base + "/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        questions: [
          { question: "What is the deadline?", categoryKey: "deadline" },
          { question: "What is the budget?", categoryKey: "budget" },
        ],
      }),
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(created.ok, true);
    assert.match(created.token, /^[a-f0-9]{32}$/);
    assert.match(created.ownerKey, /^[a-f0-9]{32}$/);

    const clientRes = await fetch(`${base}/api/links/${created.token}`);
    const clientData = await clientRes.json();
    assert.equal(clientData.ok, true);
    assert.equal(clientData.link.questions.length, 2);
    assert.equal(clientData.link.ownerKeyHash, undefined);

    const answerRes = await fetch(`${base}/api/links/${created.token}/answers`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers: { 0: "June 1st", 1: "2000 dollars" } }),
    });
    const answerData = await answerRes.json();
    assert.equal(answerData.ok, true);

    const wrongOwnerRes = await fetch(`${base}/api/links/${created.token}?ownerKey=wrongkeywrongkeywrongkeywrongke`);
    assert.equal(wrongOwnerRes.status, 403);

    const ownerRes = await fetch(`${base}/api/links/${created.token}?ownerKey=${created.ownerKey}`);
    const ownerData = await ownerRes.json();
    assert.equal(ownerData.ok, true);
    assert.equal(ownerData.link.answers["0"], "June 1st");
    assert.equal(ownerData.link.answers["1"], "2000 dollars");

    const deleteRes = await fetch(`${base}/api/links/${created.token}?ownerKey=${created.ownerKey}`, {
      method: "DELETE",
    });
    const deleteData = await deleteRes.json();
    assert.equal(deleteData.ok, true);

    const afterDeleteRes = await fetch(`${base}/api/links/${created.token}`);
    assert.equal(afterDeleteRes.status, 404);
  } finally {
    await stopServer(proc);
  }
});

test("GET /api/links/:token returns 404 for an unknown token", async () => {
  const port = 4607;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(`${base}/api/links/${"a".repeat(32)}`);
    assert.equal(res.status, 404);
  } finally {
    await stopServer(proc);
  }
});

test("POST /api/links rejects an empty questions array", async () => {
  const port = 4608;
  const proc = await spawnServer(port);
  try {
    const base = `http://localhost:${port}`;
    const res = await fetch(base + "/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questions: [] }),
    });
    assert.equal(res.status, 400);
  } finally {
    await stopServer(proc);
  }
});
