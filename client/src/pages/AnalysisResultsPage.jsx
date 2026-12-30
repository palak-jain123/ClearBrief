import { useState, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Save,
  Copy,
  Download,
  Printer,
  ArrowLeft,
  MessageSquareQuote,
  Cpu,
  Gauge,
  FileEdit,
  Loader2,
  Quote,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import {
  AnalysisSourceBadge,
  PriorityBadge,
} from '../components/StatusBadge.jsx';
import { CompletenessGauge } from '../components/CompletenessGauge.jsx';
import { VagueWordHighlight } from '../components/VagueWordHighlight.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import {
  CATEGORY_LABELS,
  buildMarkdownBrief,
  downloadMarkdownBrief,
  printPdfBrief,
} from '../utils/exportBrief.js';

export function AnalysisResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const payload = useMemo(() => {
    if (location.state?.analysisPayload) return location.state.analysisPayload;
    try {
      const saved = sessionStorage.getItem('clearbrief_latest_analysis');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, [location.state]);

  const [tab, setTab] = useState('requirements');
  const [title, setTitle] = useState(payload?.analysis?.suggestedTitle || 'Untitled Client Brief');
  const [clientName, setClientName] = useState('');
  const [saving, setSaving] = useState(false);

  if (!payload || !payload.analysis) {
    return (
      <Layout title="Analysis Results">
        <div className="card empty-state">
          <Sparkles size={32} />
          <h3>No analysis results to display</h3>
          <p className="text-sm" style={{ marginBottom: 18 }}>
            Paste a client request message first to generate requirements, vague-word flags, and clarification questions.
          </p>
          <Link to="/analyze" className="btn btn-primary">
            Start New Analysis
          </Link>
        </div>
      </Layout>
    );
  }

  const { analysis, rawInput, sourceChannel } = payload;

  const projectShape = {
    title,
    clientName,
    rawInput,
    sourceChannel,
    analysisSource: analysis.analysisSource,
    aiProvider: analysis.aiProvider,
    aiModel: analysis.aiModel,
    fallbackReason: analysis.fallbackReason,
    confirmedRequirements: analysis.confirmedRequirements || [],
    unclearRequirements: analysis.unclearRequirements || [],
    missingRequirements: analysis.missingRequirements || [],
    vagueWords: analysis.vagueWords || [],
    clarificationQuestions: analysis.clarificationQuestions || [],
    projectBrief: analysis.projectBrief || {},
    completeness: analysis.completeness,
  };

  const handleSaveProject = async () => {
    if (!isAuthenticated) {
      showToast('Please sign in to save this brief to MongoDB.', 'info');
      navigate('/auth', { state: { from: '/results', mode: 'register' } });
      return;
    }
    setSaving(true);
    try {
      const res = await api.createProject(projectShape);
      sessionStorage.removeItem('clearbrief_latest_analysis');
      showToast('Project brief saved to MongoDB!');
      navigate(`/projects/${res.project.id}`);
    } catch (err) {
      showToast(err.message || 'Could not save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownBrief(projectShape));
      showToast('Project brief copied to clipboard.');
    } catch {
      showToast('Unable to copy to clipboard.', 'error');
    }
  };

  const handleCopyQuestions = async () => {
    const text = (analysis.clarificationQuestions || [])
      .map((q, idx) => `${idx + 1}. ${q.question}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Clarification questions copied.');
    } catch {
      showToast('Unable to copy questions.', 'error');
    }
  };

  const handleExportPdf = () => {
    try {
      printPdfBrief(projectShape);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <Layout
      title="Analysis Results"
      actions={
        <div className="row" style={{ gap: 8 }}>
          <Link to="/analyze" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> New Request
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveProject} disabled={saving}>
            {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
            {isAuthenticated ? 'Save & Edit Brief' : 'Sign In to Save'}
          </button>
        </div>
      }
    >
      {/* Clear AI vs Fallback Banner */}
      {analysis.analysisSource === 'fallback' ? (
        <div className="banner banner-fallback" style={{ marginBottom: 18 }}>
          <Cpu size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Rule-based fallback result</strong> — This analysis was generated deterministically without a live AI model.{' '}
            {analysis.fallbackReason && <span>({analysis.fallbackReason})</span>}
          </div>
        </div>
      ) : (
        <div className="banner banner-info" style={{ marginBottom: 18 }}>
          <Sparkles size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Gemini AI analysis</strong> ({analysis.aiModel}) — Every requirement is grounded with verbatim source phrases where available. Assumptions are never treated as confirmed facts.
          </div>
        </div>
      )}

      {/* Save Meta Card */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="grid-3" style={{ alignItems: 'end' }}>
          <div className="field">
            <label className="field-label" htmlFor="res-title">Project Title</label>
            <input
              id="res-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="res-client">Client Name (optional)</label>
            <input
              id="res-client"
              className="input"
              placeholder="e.g. Acme Studio"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <AnalysisSourceBadge source={analysis.analysisSource} provider={analysis.aiProvider} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyBrief}>
              <Copy size={14} /> Copy
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadMarkdownBrief(projectShape)}>
              <Download size={14} /> MD
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPdf}>
              <Printer size={14} /> PDF
            </button>
          </div>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Confirmed</span>
            <CheckCircle2 size={17} color="#15803d" />
          </div>
          <div className="kpi-value" style={{ color: '#15803d' }}>
            {analysis.confirmedRequirements?.length || 0}
          </div>
          <div className="kpi-foot">Explicitly stated</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Unclear</span>
            <AlertTriangle size={17} color="#d97706" />
          </div>
          <div className="kpi-value" style={{ color: '#b45309' }}>
            {analysis.unclearRequirements?.length || 0}
          </div>
          <div className="kpi-foot">Need clarification</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Missing</span>
            <XCircle size={17} color="#dc2626" />
          </div>
          <div className="kpi-value" style={{ color: '#b91c1c' }}>
            {analysis.missingRequirements?.length || 0}
          </div>
          <div className="kpi-foot">Not provided at all</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Completeness</span>
            <Gauge size={17} color="var(--primary)" />
          </div>
          <div className="kpi-value">{analysis.completeness?.score ?? 0}%</div>
          <div className="kpi-foot">
            {analysis.vagueWords?.length || 0} vague term(s) flagged
          </div>
        </div>
      </div>

      {/* Original Message with Highlighted Vague Words */}
      <div className="card-soft" style={{ marginBottom: 20 }}>
        <div className="row-between" style={{ marginBottom: 8 }}>
          <span className="text-xs font-semibold muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Original Client Request ({sourceChannel})
          </span>
          {analysis.vagueWords?.length > 0 && (
            <span className="badge badge-unclear">
              {analysis.vagueWords.length} vague expression{analysis.vagueWords.length > 1 ? 's' : ''} highlighted
            </span>
          )}
        </div>
        <p style={{ fontSize: 15 }}>
          <VagueWordHighlight text={rawInput} vagueWords={analysis.vagueWords} />
        </p>
      </div>

      {/* Tabs */}
      <div className="tabs" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'requirements' ? 'active' : ''}`} onClick={() => setTab('requirements')}>
          Requirements Breakdown
          <span className="tab-count">
            {(analysis.confirmedRequirements?.length || 0) +
              (analysis.unclearRequirements?.length || 0) +
              (analysis.missingRequirements?.length || 0)}
          </span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'vague' ? 'active' : ''}`} onClick={() => setTab('vague')}>
          Vague Words <span className="tab-count">{analysis.vagueWords?.length || 0}</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'questions' ? 'active' : ''}`} onClick={() => setTab('questions')}>
          Clarification Questions <span className="tab-count">{analysis.clarificationQuestions?.length || 0}</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'brief' ? 'active' : ''}`} onClick={() => setTab('brief')}>
          Project Brief
        </button>
        <button type="button" className={`tab-btn ${tab === 'completeness' ? 'active' : ''}`} onClick={() => setTab('completeness')}>
          Completeness ({analysis.completeness?.score ?? 0}%)
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'requirements' && (
        <div className="grid-3" style={{ alignItems: 'start' }}>
          <div className="card stack-sm">
            <div className="row-between">
              <h3 className="card-title" style={{ color: 'var(--confirmed-text)' }}>
                Confirmed
              </h3>
              <span className="badge badge-confirmed">{analysis.confirmedRequirements?.length || 0}</span>
            </div>
            {(analysis.confirmedRequirements || []).length === 0 ? (
              <p className="text-sm muted">No unambiguous requirements explicitly stated.</p>
            ) : (
              analysis.confirmedRequirements.map((item) => (
                <div key={item.id} className="req-item confirmed">
                  <div className="row-between">
                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    {item.sourceVerified && (
                      <span className="text-xs" style={{ color: 'var(--confirmed-text)', fontWeight: 600 }}>
                        Verified quote
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold">{item.text}</p>
                  {item.sourcePhrase && (
                    <div className="source-quote">
                      <Quote size={12} style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>&ldquo;{item.sourcePhrase}&rdquo;</span>
                    </div>
                  )}
                  {item.reason && <p className="text-xs muted">{item.reason}</p>}
                </div>
              ))
            )}
          </div>

          <div className="card stack-sm">
            <div className="row-between">
              <h3 className="card-title" style={{ color: 'var(--unclear-text)' }}>
                Unclear
              </h3>
              <span className="badge badge-unclear">{analysis.unclearRequirements?.length || 0}</span>
            </div>
            {(analysis.unclearRequirements || []).length === 0 ? (
              <p className="text-sm muted">No ambiguous statements detected.</p>
            ) : (
              analysis.unclearRequirements.map((item) => (
                <div key={item.id} className="req-item unclear">
                  <span className="badge badge-neutral" style={{ fontSize: 11, alignSelf: 'flex-start' }}>
                    {CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  <p className="text-sm font-semibold">{item.text}</p>
                  {item.sourcePhrase && (
                    <div className="source-quote">
                      <Quote size={12} style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>&ldquo;{item.sourcePhrase}&rdquo;</span>
                    </div>
                  )}
                  {item.reason && <p className="text-xs muted">{item.reason}</p>}
                </div>
              ))
            )}
          </div>

          <div className="card stack-sm">
            <div className="row-between">
              <h3 className="card-title" style={{ color: 'var(--missing-text)' }}>
                Missing
              </h3>
              <span className="badge badge-missing">{analysis.missingRequirements?.length || 0}</span>
            </div>
            {(analysis.missingRequirements || []).length === 0 ? (
              <p className="text-sm muted">All core dimensions are addressed.</p>
            ) : (
              analysis.missingRequirements.map((item) => (
                <div key={item.id} className="req-item missing">
                  <span className="badge badge-neutral" style={{ fontSize: 11, alignSelf: 'flex-start' }}>
                    {CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  <p className="text-sm font-semibold">{item.text}</p>
                  {item.reason && <p className="text-xs muted">{item.reason}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'vague' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Detected Vague Expressions</h2>
              <p className="card-subtitle">Words that create scope risk and need concrete client confirmation</p>
            </div>
          </div>
          {(analysis.vagueWords || []).length === 0 ? (
            <p className="text-sm muted">No vague expressions were detected in this message.</p>
          ) : (
            <div className="grid-2">
              {analysis.vagueWords.map((vw, idx) => (
                <div key={idx} className="req-item unclear">
                  <div className="row-between">
                    <span className="vague-highlight" style={{ fontSize: 14 }}>&ldquo;{vw.word}&rdquo;</span>
                    <span className={`badge ${vw.severity === 'high' ? 'badge-missing' : vw.severity === 'medium' ? 'badge-unclear' : 'badge-neutral'}`}>
                      {vw.severity} risk
                    </span>
                  </div>
                  <p className="text-sm">{vw.whyUnclear}</p>
                  <div className="card-soft" style={{ padding: '10px 12px' }}>
                    <span className="text-xs font-semibold" style={{ color: 'var(--primary-text)' }}>
                      Suggested question:
                    </span>
                    <p className="text-sm" style={{ marginTop: 2 }}>{vw.suggestedQuestion}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'questions' && (
        <div className="card stack">
          <div className="row-between">
            <div>
              <h2 className="card-title">AI Clarification Questions</h2>
              <p className="card-subtitle">Save this project to share these questions via a secure client link</p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyQuestions}>
                <Copy size={14} /> Copy All
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveProject} disabled={saving}>
                <Save size={14} /> Save &amp; Share with Client
              </button>
            </div>
          </div>

          <div className="stack-sm">
            {(analysis.clarificationQuestions || []).map((q, idx) => (
              <div key={q.id || idx} className="req-item" style={{ gap: 6 }}>
                <div className="row-between">
                  <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                    {CATEGORY_LABELS[q.category] || q.category}
                  </span>
                  <PriorityBadge priority={q.priority} />
                </div>
                <p style={{ fontSize: 14.5, fontWeight: 600 }}>
                  {idx + 1}. {q.question}
                </p>
                {q.reason && <p className="text-xs muted">{q.reason}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'brief' && (
        <div className="card stack">
          <div className="row-between">
            <div>
              <h2 className="card-title">Structured Project Brief</h2>
              <p className="card-subtitle">Unknown details explicitly display &ldquo;To be confirmed&rdquo;</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveProject} disabled={saving}>
              <FileEdit size={14} /> Save to Edit Brief
            </button>
          </div>

          <div className="card-soft">
            <h4 style={{ fontSize: 13, color: 'var(--primary-text)', marginBottom: 4 }}>Project Overview</h4>
            <p className="text-sm">{analysis.projectBrief?.projectOverview || 'To be confirmed'}</p>
          </div>

          <div className="grid-2">
            <div className="req-item">
              <h4 style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Target Audience</h4>
              <p className="text-sm">{analysis.projectBrief?.targetAudience || 'To be confirmed'}</p>
            </div>
            <div className="req-item">
              <h4 style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Content Requirements</h4>
              <p className="text-sm">{analysis.projectBrief?.contentRequirements || 'To be confirmed'}</p>
            </div>
            <div className="req-item">
              <h4 style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Budget</h4>
              <p className="text-sm">{analysis.projectBrief?.budget || 'To be confirmed'}</p>
            </div>
            <div className="req-item">
              <h4 style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Timeline</h4>
              <p className="text-sm">{analysis.projectBrief?.timeline || 'To be confirmed'}</p>
            </div>
          </div>

          {[
            ['Project Objectives', analysis.projectBrief?.projectObjectives],
            ['Functional Requirements', analysis.projectBrief?.functionalRequirements],
            ['Design Requirements', analysis.projectBrief?.designRequirements],
            ['Deliverables', analysis.projectBrief?.deliverables],
            ['Questions Requiring Client Confirmation', analysis.projectBrief?.questionsRequiringConfirmation],
          ].map(([heading, list]) => (
            <div key={heading} className="req-item">
              <h4 style={{ fontSize: 13.5, color: 'var(--primary-text)' }}>{heading}</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {(list?.length ? list : ['To be confirmed']).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {tab === 'completeness' && (
        <div className="split-layout">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 14 }}>Requirement Completeness Check</h2>
            <CompletenessGauge completeness={analysis.completeness} />
          </div>
          <div className="stack">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Next Recommended Questions</h3>
              <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
                {(analysis.completeness?.nextRecommendedQuestions || []).length > 0 ? (
                  analysis.completeness.nextRecommendedQuestions.map((q, i) => <li key={i}>{q}</li>)
                ) : (
                  <li style={{ listStyle: 'none', marginLeft: -18 }} className="muted">
                    No open questions remaining.
                  </li>
                )}
              </ol>
            </div>
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Unresolved Items</h3>
              {(analysis.completeness?.unresolvedItems || []).length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  {analysis.completeness.unresolvedItems.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm" style={{ color: 'var(--confirmed-text)' }}>
                  All dimensions resolved!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="row-between" style={{ marginTop: 22 }}>
        <span className="row text-xs muted" style={{ gap: 6 }}>
          <MessageSquareQuote size={14} /> Verify every source quote before sending this brief to your client.
        </span>
        <button type="button" className="btn btn-primary" onClick={handleSaveProject} disabled={saving}>
          <Save size={15} /> {isAuthenticated ? 'Save Project & Open Editor' : 'Sign In to Save Project'}
        </button>
      </div>
    </Layout>
  );
}
