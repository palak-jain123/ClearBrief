import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Trash2,
  FileText,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Cpu,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { AnalysisSourceBadge } from '../components/StatusBadge.jsx';
import { api } from '../api/client.js';
import { EXAMPLE_REQUESTS } from '../utils/examples.js';
import { useToast } from '../components/Toast.jsx';

export function NewAnalysisPage() {
  const [rawInput, setRawInput] = useState('');
  const [sourceChannel, setSourceChannel] = useState('whatsapp');
  const [forceFallback, setForceFallback] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    api.aiStatus().then(setAiStatus).catch(() => {});
  }, []);

  const handleLoadExample = (example) => {
    setRawInput(example.text);
    setSourceChannel(example.channel);
    setError('');
  };

  const handleClear = () => {
    setRawInput('');
    setError('');
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    const trimmed = rawInput.trim();
    if (trimmed.length < 10) {
      setError('Please enter at least 10 characters describing the client request.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await api.analyze({
        rawInput: trimmed,
        sourceChannel,
        forceFallback,
      });

      // Keep latest draft in sessionStorage so refresh on /results preserves it
      sessionStorage.setItem('clearbrief_latest_analysis', JSON.stringify(response));
      showToast(
        response.analysis.analysisSource === 'ai'
          ? 'Requirement analysis complete (Gemini AI).'
          : 'Analysis complete using rule-based fallback.',
        'success'
      );
      navigate('/results', { state: { analysisPayload: response } });
    } catch (err) {
      setError(err.message || 'Could not analyse the request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="New Project Analysis">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analyse a Client Request</h1>
          <p className="page-subtitle">
            Paste a raw message copied from WhatsApp, email, Slack, or chat notes. ClearBrief extracts only what is actually stated.
          </p>
        </div>
        {aiStatus && (
          <AnalysisSourceBadge
            source={aiStatus.aiConfigured && !forceFallback ? 'ai' : 'fallback'}
            provider={aiStatus.provider}
          />
        )}
      </div>

      <div className="split-layout">
        <form onSubmit={handleAnalyze} className="card stack">
          <div className="row-between">
            <div>
              <h2 className="card-title">Client Message</h2>
              <p className="card-subtitle">Copy and paste the exact wording from your client</p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => handleLoadExample(EXAMPLE_REQUESTS[0])}
              >
                <FileText size={14} /> Load Example
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleClear}
                disabled={!rawInput}
              >
                <Trash2 size={14} /> Clear
              </button>
            </div>
          </div>

          {error && (
            <div className="banner banner-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="raw-input">Requirement Text</label>
            <textarea
              id="raw-input"
              className="textarea textarea-lg"
              placeholder='Example: "Build a modern website quickly for my business."'
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              maxLength={15000}
            />
            <div className="row-between">
              <span className="field-hint">
                Minimum 10 characters · Untrusted text is analysed strictly as data
              </span>
              <span className="field-hint">{rawInput.length} / 15,000</span>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="channel-select">Message Source</label>
              <select
                id="channel-select"
                className="select"
                value={sourceChannel}
                onChange={(e) => setSourceChannel(e.target.value)}
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
                <option value="slack">Slack / Teams</option>
                <option value="chat">Direct Message / Chat</option>
                <option value="meeting_notes">Meeting Notes</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="field">
              <span className="field-label">Analysis Mode</span>
              <label
                className="row"
                style={{
                  padding: '8px 12px',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-subtle)',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <input
                  type="checkbox"
                  checked={forceFallback}
                  onChange={(e) => setForceFallback(e.target.checked)}
                />
                <Cpu size={14} />
                <span>Use rule-based fallback mode</span>
              </label>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading || rawInput.trim().length < 10}
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="spin" /> Analysing Requirements...
                </>
              ) : (
                <>
                  <Sparkles size={17} /> Analyse Requirements
                </>
              )}
            </button>
          </div>
        </form>

        <div className="stack">
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 4 }}>Try Example Messages</h3>
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Click any sample below to load it instantly
            </p>
            <div className="stack-sm">
              {EXAMPLE_REQUESTS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleLoadExample(ex)}
                  className="card-soft"
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    width: '100%',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="row-between" style={{ marginBottom: 4 }}>
                    <span className="font-semibold text-sm">{ex.label}</span>
                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                      {ex.channel}
                    </span>
                  </div>
                  <p className="text-xs muted" style={{ lineHeight: 1.45 }}>
                    {ex.text.length > 120 ? `${ex.text.slice(0, 120)}...` : ex.text}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="card-soft">
            <div className="row" style={{ gap: 8, marginBottom: 8 }}>
              <ShieldCheck size={16} color="var(--primary)" />
              <h3 style={{ fontSize: 14.5 }}>What ClearBrief checks</h3>
            </div>
            <ul className="text-sm" style={{ color: 'var(--text-secondary)', paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <li>Confirmed vs. unclear vs. missing requirements</li>
              <li>Original source phrase for every extracted item</li>
              <li>Vague words (modern, simple, fast, ASAP, etc.)</li>
              <li>Tailored clarification questions prioritised by risk</li>
              <li>8-dimension project completeness score</li>
              <li>Structured brief with &ldquo;To be confirmed&rdquo; placeholders</li>
            </ul>
          </div>
        </div>
      </div>
    </Layout>
  );
}
