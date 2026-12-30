import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Share2,
  Gauge,
  FileText,
  ShieldCheck,
  ArrowRight,
  MessageSquareQuote,
} from 'lucide-react';
import { BrandMark } from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)' }}>
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="row" style={{ gap: 10 }}>
            <BrandMark />
            <div>
              <span className="brand-name">ClearBrief</span>
              <span className="brand-sub">by Team Zoro</span>
            </div>
          </Link>

          <nav className="row" style={{ gap: 8 }}>
            <Link to="/analyze" className="btn btn-ghost btn-sm">
              Try Analyzer
            </Link>
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                Open Dashboard <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/auth" className="btn btn-secondary btn-sm">
                  Sign In
                </Link>
                <Link to="/analyze" className="btn btn-primary btn-sm">
                  Start Free <ArrowRight size={14} />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-container hero">
          <div>
            <div className="hero-eyebrow">
              <Sparkles size={14} /> AI-Powered Project Brief Reviewer
            </div>
            <h1 className="hero-title">
              Stop guessing what clients meant in a two-line message.
            </h1>
            <p className="hero-desc">
              Paste any messy WhatsApp, email, or chat request. ClearBrief separates{' '}
              <strong>confirmed facts</strong> from <strong>unclear phrases</strong> and{' '}
              <strong>missing requirements</strong>, generates sharp clarification questions, and
              builds a structured project brief—without inventing assumptions.
            </p>
            <div className="hero-actions">
              <Link to="/analyze" className="btn btn-primary btn-lg">
                Analyse a Client Request <ArrowRight size={17} />
              </Link>
              <Link to={isAuthenticated ? '/dashboard' : '/auth'} className="btn btn-secondary btn-lg">
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
              </Link>
            </div>
            <div className="row" style={{ marginTop: 22, gap: 18, color: 'var(--text-secondary)', fontSize: 13 }}>
              <span className="row" style={{ gap: 6 }}>
                <ShieldCheck size={15} color="#15803d" /> Zero-hallucination rule
              </span>
              <span className="row" style={{ gap: 6 }}>
                <Share2 size={15} color="#15803d" /> Secure client Q&amp;A links
              </span>
              <span className="row" style={{ gap: 6 }}>
                <FileText size={15} color="#15803d" /> Markdown &amp; PDF export
              </span>
            </div>
          </div>

          <div className="hero-preview">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <span className="text-xs font-semibold muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Live Example Preview
              </span>
              <span className="badge badge-missing">18% complete</span>
            </div>

            <div className="card-soft" style={{ marginBottom: 14, padding: '12px 14px' }}>
              <span className="text-xs muted font-semibold">Client WhatsApp Message</span>
              <p style={{ marginTop: 4, fontSize: 14.5 }}>
                &ldquo;Build a <mark className="vague-highlight">modern</mark> website{' '}
                <mark className="vague-highlight">quickly</mark> for my business.&rdquo;
              </p>
            </div>

            <div className="stack-sm">
              <div className="req-item confirmed" style={{ padding: '10px 12px' }}>
                <span className="badge badge-confirmed" style={{ alignSelf: 'flex-start' }}>
                  <CheckCircle2 size={11} /> Confirmed
                </span>
                <span className="text-sm">Client requested a website. Source: &ldquo;website&rdquo;</span>
              </div>
              <div className="req-item unclear" style={{ padding: '10px 12px' }}>
                <span className="badge badge-unclear" style={{ alignSelf: 'flex-start' }}>
                  <AlertTriangle size={11} /> Unclear
                </span>
                <span className="text-sm">
                  &ldquo;modern&rdquo; &amp; &ldquo;quickly&rdquo; need reference style and exact launch date.
                </span>
              </div>
              <div className="req-item missing" style={{ padding: '10px 12px' }}>
                <span className="badge badge-missing" style={{ alignSelf: 'flex-start' }}>
                  <XCircle size={11} /> Missing
                </span>
                <span className="text-sm">
                  Pages &amp; features, target audience, content owner, budget, and deliverables.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div className="landing-container">
            <h2 className="section-heading">Built for real client discovery workflows</h2>
            <p className="section-lead">
              Every capability enforces ClearBrief&apos;s core principle: never present assumptions as confirmed facts.
            </p>
            <div className="grid-3">
              <div className="card">
                <div className="feature-icon-box">
                  <MessageSquareQuote size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Source-Verified Analysis</h3>
                <p className="text-sm muted">
                  Every confirmed and unclear requirement quotes the exact original phrase so you can verify the AI output in seconds.
                </p>
              </div>
              <div className="card">
                <div className="feature-icon-box">
                  <AlertTriangle size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Vague-Word Detection</h3>
                <p className="text-sm muted">
                  Flags subjective terms like &ldquo;modern&rdquo;, &ldquo;simple&rdquo;, &ldquo;fast&rdquo;, and &ldquo;ASAP&rdquo; with why they are risky and what to ask next.
                </p>
              </div>
              <div className="card">
                <div className="feature-icon-box">
                  <Sparkles size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Contextual Questions</h3>
                <p className="text-sm muted">
                  Generates natural, prioritised clarification questions tailored directly to the client&apos;s request—using Gemini AI with rule-based fallback.
                </p>
              </div>
              <div className="card">
                <div className="feature-icon-box">
                  <Share2 size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Shareable Client Links</h3>
                <p className="text-sm muted">
                  Send a secure, expiring link so clients can answer open questions directly. Responses automatically update your project brief.
                </p>
              </div>
              <div className="card">
                <div className="feature-icon-box">
                  <Gauge size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Completeness Checker</h3>
                <p className="text-sm muted">
                  Scores 8 essential dimensions—purpose, audience, scope, design, content, budget, timeline, and deliverables—and highlights blockers.
                </p>
              </div>
              <div className="card">
                <div className="feature-icon-box">
                  <FileText size={20} />
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>Editable Brief &amp; Exports</h3>
                <p className="text-sm muted">
                  Refine every section, add or remove items, save to MongoDB, copy to clipboard, or export as clean Markdown or PDF.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-container" style={{ textAlign: 'center' }}>
            <div className="card-soft" style={{ padding: '40px 24px', maxWidth: 760, margin: '0 auto' }}>
              <h2 style={{ fontSize: 26, marginBottom: 10 }}>Ready to review your next client request?</h2>
              <p className="muted" style={{ maxWidth: 520, margin: '0 auto 22px' }}>
                Test ClearBrief instantly with our sample WhatsApp message or paste a real brief from your inbox.
              </p>
              <Link to="/analyze" className="btn btn-primary btn-lg">
                Try New Analysis Now <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container row-between">
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            ClearBrief — AI-Powered Project Brief Reviewer
          </span>
          <span>Built by Team Zoro · React · Express · MongoDB · Gemini API</span>
        </div>
      </footer>
    </div>
  );
}
