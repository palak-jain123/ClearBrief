import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { BrandMark } from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

export function AuthPage() {
  const location = useLocation();
  const initialMode = location.state?.mode === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('freelancer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const returnTo = location.state?.from || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ name, email, password, role });
        showToast('Account created! Welcome to ClearBrief.');
      } else {
        await login({ email, password });
        showToast('Signed in successfully.');
      }
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="row" style={{ gap: 10, justifyContent: 'center', marginBottom: 22 }}>
          <BrandMark />
          <div>
            <span className="brand-name">ClearBrief</span>
            <span className="brand-sub">by Team Zoro</span>
          </div>
        </Link>

        <h1 style={{ fontSize: 22, textAlign: 'center', marginBottom: 6 }}>
          {mode === 'login' ? 'Sign in to your workspace' : 'Create your ClearBrief account'}
        </h1>
        <p className="text-sm muted" style={{ textAlign: 'center', marginBottom: 22 }}>
          {mode === 'login'
            ? 'Access saved project briefs and client clarification links.'
            : 'Save analyses privately to MongoDB and share secure Q&A links.'}
        </p>

        {error && (
          <div className="banner banner-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack">
          {mode === 'register' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                className="input"
                placeholder="e.g. Priya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 8 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </div>

          {mode === 'register' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-role">Role</label>
              <select
                id="auth-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="freelancer">Freelancer</option>
                <option value="team_member">Development Team Member</option>
                <option value="agency">Agency / Studio</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={16} className="spin" />
                {mode === 'login' ? 'Signing in...' : 'Creating account...'}
              </>
            ) : (
              <>
                {mode === 'login' ? 'Sign In' : 'Create Account'}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <hr className="divider" />

        <div style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          {mode === 'login' ? (
            <>
              New to ClearBrief?{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--primary)', fontWeight: 600, padding: '2px 6px' }}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--primary)', fontWeight: 600, padding: '2px 6px' }}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <Link to="/analyze" className="text-xs muted">
            Or try the requirement analyzer without signing in &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
