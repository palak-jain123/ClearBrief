import test from 'node:test';
import assert from 'node:assert/strict';
import { runFallbackAnalysis } from '../src/services/ai/fallbackAnalyzer.js';
import { analyzeRequirements } from '../src/services/ai/index.js';
import { evaluateCompleteness } from '../src/services/completenessService.js';
import { aiAnalysisSchema } from '../src/services/ai/schema.js';
import { createApp } from '../src/app.js';

const SAMPLE_REQUEST = 'Build a modern website quickly for my business.';

test('Rule-based fallback separates confirmed, unclear, and missing requirements accurately', () => {
  const result = runFallbackAnalysis(SAMPLE_REQUEST);

  assert.ok(result.confirmedRequirements.length >= 1, 'Should detect explicit website request');
  assert.ok(
    result.confirmedRequirements.some((r) => /website/i.test(r.text)),
    'Confirmed list must mention website'
  );
  assert.ok(
    result.confirmedRequirements.every((r) => r.sourcePhrase.length > 0),
    'Every confirmed item must include a source phrase'
  );

  assert.ok(result.unclearRequirements.length >= 2, 'Should flag unclear details');
  assert.ok(result.missingRequirements.length >= 5, 'Should flag missing core dimensions');
  assert.ok(result.clarificationQuestions.length >= 5, 'Should generate relevant questions');

  // Verify zero-hallucination: unknown brief fields stay "To be confirmed"
  assert.equal(result.projectBrief.budget, 'To be confirmed');
  assert.equal(result.projectBrief.timeline, 'To be confirmed');
  assert.equal(result.projectBrief.contentRequirements, 'To be confirmed');
  assert.equal(result.projectBrief.targetAudience, 'To be confirmed');
});

test('Vague-word detector catches "modern" and "quickly" with explanation and question', () => {
  const result = runFallbackAnalysis(SAMPLE_REQUEST);
  const words = result.vagueWords.map((v) => v.word.toLowerCase());

  assert.ok(words.includes('modern'), 'Should detect "modern"');
  assert.ok(words.includes('quickly'), 'Should detect "quickly"');

  for (const vw of result.vagueWords) {
    assert.ok(vw.whyUnclear.length > 10, 'Each vague word needs an explanation');
    assert.ok(vw.suggestedQuestion.includes('?'), 'Each vague word needs a question');
  }
});

test('analyzeRequirements labels fallback explicitly and verifies verbatim quotes', async () => {
  const analysis = await analyzeRequirements(SAMPLE_REQUEST, { forceFallback: true });

  assert.equal(analysis.analysisSource, 'fallback');
  assert.equal(analysis.aiProvider, 'rule-based');
  assert.ok(analysis.completeness, 'Completeness evaluation must be attached');
  assert.equal(analysis.completeness.isReadyToBuild, false, 'Short vague request must NEVER be ready to build');
  assert.ok(analysis.completeness.score < 40, `Expected low score for vague request, got ${analysis.completeness.score}`);
  assert.ok(
    analysis.confirmedRequirements.every((r) => r.sourceVerified === true),
    'Fallback quotes must verify verbatim against original input'
  );
  assert.ok(analysis.completeness.nextRecommendedQuestions.length > 0);
});

test('Completeness checker increases accurately when client answers unresolved details', () => {
  const initial = runFallbackAnalysis(SAMPLE_REQUEST);
  const initialScore = evaluateCompleteness({
    ...initial,
    clarificationQuestions: initial.clarificationQuestions.map((q, i) => ({
      ...q,
      id: `q_${i}`,
      status: 'open',
    })),
  });

  // Simulate answering every question and filling the brief fields
  const answeredQuestions = initial.clarificationQuestions.map((q, i) => ({
    ...q,
    id: `q_${i}`,
    status: 'answered',
    clientAnswer: 'Confirmed detailed specification from client.',
  }));

  const updated = evaluateCompleteness({
    ...initial,
    unclearRequirements: [],
    missingRequirements: [],
    clarificationQuestions: answeredQuestions,
    projectBrief: {
      ...initial.projectBrief,
      projectObjectives: ['Generate qualified B2B leads for accounting services'],
      targetAudience: 'Small business owners in India',
      functionalRequirements: ['Home, About, Services, Pricing, Contact form'],
      designRequirements: ['Clean light-green minimalist style inspired by Stripe'],
      contentRequirements: 'Client will provide logo, team photos, and copy',
      budget: 'INR 80,000 - 1,00,000',
      timeline: 'Launch within 5 weeks',
      deliverables: ['Deployed website, source code, and handover guide'],
    },
  });

  assert.ok(
    updated.score > initialScore.score,
    `Completeness score should increase (${initialScore.score} -> ${updated.score})`
  );
  assert.equal(updated.isReadyToBuild, true);
  assert.equal(updated.level, 'ready');
});

test('Zod AI schema validates structured JSON correctly and catches invalid payloads', () => {
  const fallback = runFallbackAnalysis(SAMPLE_REQUEST);
  const valid = aiAnalysisSchema.safeParse(fallback);
  assert.equal(valid.success, true, 'Schema should accept valid analysis shape');

  const invalid = aiAnalysisSchema.safeParse({
    confirmedRequirements: 'not-an-array',
  });
  assert.equal(invalid.success, false, 'Schema should reject malformed response');
});

test('Express REST API routes respond properly for health, analysis, and auth guards', async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Health endpoint
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.team, 'Team Zoro');

    // Analysis endpoint
    const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawInput: SAMPLE_REQUEST,
        sourceChannel: 'whatsapp',
        forceFallback: true,
      }),
    });
    assert.equal(analyzeRes.status, 200);
    const analyzeJson = await analyzeRes.json();
    assert.equal(analyzeJson.analysis.analysisSource, 'fallback');
    assert.ok(analyzeJson.analysis.vagueWords.length >= 2);
    assert.ok(analyzeJson.analysis.clarificationQuestions.length >= 5);

    // Validation rejection on short input
    const badRes = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawInput: 'Hi' }),
    });
    assert.equal(badRes.status, 400);

    // Private projects route requires auth
    const projRes = await fetch(`${baseUrl}/api/projects`);
    assert.equal(projRes.status, 401);

    // Unknown route returns JSON 404
    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    server.close();
  }
});
