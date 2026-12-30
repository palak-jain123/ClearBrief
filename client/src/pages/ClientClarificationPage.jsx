import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, Send, ShieldCheck, Clock } from 'lucide-react';
import { BrandMark } from '../components/Layout.jsx';
import { api } from '../api/client.js';
import { CATEGORY_LABELS } from '../utils/exportBrief.js';

export function ClientClarificationPage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [shareData, setShareData] = useState(null);
  const [error, setError] = useState('');
  const [respondentName, setRespondentName] = useState('');
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getPublicShare(token);
        if (!active) return;
        setShareData(res.share);
        setRespondentName(res.share.clientName || '');
        const initial = {};
        for (const q of res.share.questions || []) {
          initial[q.id] = q.existingAnswer || '';
        }
        setAnswers(initial);
      } catch (err) {
        if (active) setError(err.message || 'This clarification link is invalid or expired.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formatted = Object.entries(answers)
      .map(([questionId, answer]) => ({ questionId, answer: String(answer || '').trim() }))
      .filter((entry) => entry.answer.length > 0);

    if (formatted.length === 0) {
      setError('Please answer at least one question before submitting.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitPublicShare(token, {
        respondentName: respondentName.trim(),
        answers: formatted,
      });
      setSubmitted(true);
      setSubmitMessage(res.message);
    } catch (err) {
      setError(err.message || 'Could not submit your answers. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="clarify-page">
      <div className="clarify-container stack">
        <div className="row-between">
          <Link to="/" className="row" style={{ gap: 10 }}>
            <BrandMark />
            <div>
              <span className="brand-name">ClearBrief</span>
              <span className="brand-sub">Client Clarification Form</span>
            </div>
          </Link>
          <span className="badge badge-confirmed">
            <ShieldCheck size={12} /> Secure Link
          </span>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: 54 }}>
            <Loader2 size={26} className="spin" color="var(--primary)" />
            <p className="muted" style={{ marginTop: 10 }}>Loading clarification questions...</p>
          </div>
        ) : submitted ? (
          <div className="card" style={{ textAlign: 'center', padding: '44px 28px' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'var(--confirmed-bg)',
                color: 'var(--confirmed-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              <CheckCircle2 size={30} />
            </div>
            <h1 style={{ fontSize: 24, marginBottom: 8 }}>Responses Submitted</h1>
            <p className="muted" style={{ maxWidth: 460, margin: '0 auto 20px' }}>
              {submitMessage ||
                'Thank you! Your answers have been saved directly to the project brief.'}
            </p>
            <p className="text-xs muted">You can safely close this page.</p>
          </div>
        ) : !shareData ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <AlertCircle size={32} color="var(--missing-text)" />
            <h1 style={{ fontSize: 20, margin: '12px 0 8px' }}>Link Unavailable</h1>
            <p className="muted" style={{ maxWidth: 460, margin: '0 auto' }}>
              {error}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack">
            <div className="card stack-sm">
              <div className="row-between">
                <h1 style={{ fontSize: 22 }}>{shareData.projectTitle}</h1>
                <span className="badge badge-neutral row" style={{ gap: 5 }}>
                  <Clock size={12} /> Expires {new Date(shareData.expiresAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm muted">
                Requested by <strong>{shareData.requestedBy}</strong>
              </p>
              {shareData.clientNote && (
                <div className="banner banner-info" style={{ marginTop: 6 }}>
                  {shareData.clientNote}
                </div>
              )}
              <div className="card-soft" style={{ marginTop: 6 }}>
                <span className="text-xs font-semibold muted">Reference Request</span>
                <p className="text-sm" style={{ marginTop: 4 }}>&ldquo;{shareData.originalSummary}&rdquo;</p>
              </div>
            </div>

            {error && (
              <div className="banner banner-error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="card field">
              <label className="field-label" htmlFor="c-name">Your Name</label>
              <input
                id="c-name"
                className="input"
                placeholder="Enter your name"
                value={respondentName}
                onChange={(e) => setRespondentName(e.target.value)}
              />
            </div>

            <div className="stack">
              {(shareData.questions || []).map((q, idx) => (
                <div key={q.id} className="card stack-sm">
                  <div className="row-between">
                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                      {CATEGORY_LABELS[q.category] || q.category}
                    </span>
                    <span className="text-xs muted">Question {idx + 1} of {shareData.questions.length}</span>
                  </div>
                  <label
                    htmlFor={`q-${q.id}`}
                    style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}
                  >
                    {q.question}
                  </label>
                  {q.reason && <p className="text-xs muted">{q.reason}</p>}
                  <textarea
                    id={`q-${q.id}`}
                    className="textarea"
                    style={{ minHeight: 82 }}
                    placeholder="Type your answer here..."
                    value={answers[q.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="card row-between">
              <span className="text-xs muted">
                Your answers update the project brief directly so nothing is assumed.
              </span>
              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin" /> Submitting...
                  </>
                ) : (
                  <>
                    <Send size={16} /> Submit Answers
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
