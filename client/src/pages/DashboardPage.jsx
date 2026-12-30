import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Gauge,
  MessageSquareMore,
  Send,
  Sparkles,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { AnalysisSourceBadge, ProjectStatusBadge } from '../components/StatusBadge.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentProjects, setRecentProjects] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const aiRes = await api.aiStatus().catch(() => null);
        if (active && aiRes) setAiStatus(aiRes);

        if (isAuthenticated) {
          const data = await api.getStats();
          if (active) {
            setStats(data.stats);
            setRecentProjects(data.recentProjects || []);
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  return (
    <Layout title="Dashboard">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isAuthenticated ? `Welcome back, ${user?.name?.split(' ')[0]}` : 'ClearBrief Workspace'}
          </h1>
          <p className="page-subtitle">
            Track requirement clarity, open client questions, and ready-to-build briefs.
          </p>
        </div>
        <div className="row">
          {aiStatus && (
            <AnalysisSourceBadge
              source={aiStatus.aiConfigured ? 'ai' : 'fallback'}
              provider={aiStatus.provider}
            />
          )}
          <Link to="/analyze" className="btn btn-primary">
            <Sparkles size={15} /> New Analysis
          </Link>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="card-soft" style={{ padding: '32px 24px', textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>Sign in to manage saved projects</h2>
          <p className="muted" style={{ maxWidth: 500, margin: '0 auto 20px' }}>
            You can run requirement analyses right away without an account, or sign in to persist briefs in MongoDB and send shareable client clarification links.
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link to="/analyze" className="btn btn-primary">
              <Sparkles size={15} /> Try New Analysis
            </Link>
            <Link to="/auth" className="btn btn-secondary">
              Sign In / Create Account
            </Link>
          </div>
        </div>
      ) : loading ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <Loader2 size={24} className="spin" color="var(--primary)" />
          <p className="muted" style={{ marginTop: 10 }}>Loading workspace summary...</p>
        </div>
      ) : error ? (
        <div className="banner banner-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      ) : (
        <div className="stack">
          <div className="grid-4">
            <div className="kpi-card">
              <div className="kpi-top">
                <span>Saved Projects</span>
                <div className="kpi-icon"><FolderKanban size={18} /></div>
              </div>
              <div className="kpi-value">{stats?.totalProjects ?? 0}</div>
              <div className="kpi-foot">
                {stats?.readyProjects ?? 0} ready for sign-off
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Avg. Completeness</span>
                <div className="kpi-icon"><Gauge size={18} /></div>
              </div>
              <div className="kpi-value">{stats?.avgCompleteness ?? 0}%</div>
              <div className="kpi-foot">Across all saved briefs</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Open Questions</span>
                <div className="kpi-icon"><MessageSquareMore size={18} /></div>
              </div>
              <div className="kpi-value">{stats?.openQuestions ?? 0}</div>
              <div className="kpi-foot">Awaiting clarification</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Awaiting Client</span>
                <div className="kpi-icon"><Send size={18} /></div>
              </div>
              <div className="kpi-value">{stats?.awaitingClient ?? 0}</div>
              <div className="kpi-foot">
                {stats?.clientResponded ?? 0} client responded
              </div>
            </div>
          </div>

          <div className="split-layout">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Recent Projects</h2>
                  <p className="card-subtitle">Your latest analysed client requests</p>
                </div>
                <Link to="/projects" className="btn btn-soft btn-sm">
                  View All <ArrowRight size={14} />
                </Link>
              </div>

              {recentProjects.length === 0 ? (
                <div className="empty-state">
                  <Sparkles size={28} />
                  <h3>No saved projects yet</h3>
                  <p className="text-sm" style={{ marginBottom: 16 }}>
                    Paste your first client message to generate a structured project brief.
                  </p>
                  <Link to="/analyze" className="btn btn-primary btn-sm">
                    Analyse First Request
                  </Link>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Status</th>
                        <th>Completeness</th>
                        <th>Open Qs</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentProjects.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="font-semibold">{p.title}</div>
                            <div className="text-xs muted">
                              {p.clientName || 'No client name'} ·{' '}
                              {p.analysisSource === 'ai' ? 'AI' : 'Rule-based'}
                            </div>
                          </td>
                          <td><ProjectStatusBadge status={p.status} /></td>
                          <td>
                            <div style={{ minWidth: 96 }}>
                              <div className="text-xs font-semibold" style={{ marginBottom: 4 }}>
                                {p.completenessScore}%
                              </div>
                              <div className="progress-track">
                                <div
                                  className="progress-fill"
                                  style={{
                                    width: `${p.completenessScore}%`,
                                    background:
                                      p.completenessScore >= 85
                                        ? '#15803d'
                                        : p.completenessScore >= 50
                                          ? '#d97706'
                                          : '#dc2626',
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td>{p.openQuestions}</td>
                          <td style={{ textAlign: 'right' }}>
                            <Link to={`/projects/${p.id}`} className="btn btn-secondary btn-sm">
                              Open
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="stack">
              <div className="card">
                <h2 className="card-title" style={{ marginBottom: 6 }}>Quick Actions</h2>
                <p className="card-subtitle" style={{ marginBottom: 14 }}>
                  Jump straight into your workflow
                </p>
                <div className="stack-sm">
                  <Link to="/analyze" className="btn btn-primary" style={{ justifyContent: 'space-between' }}>
                    <span>Paste new client message</span>
                    <ArrowRight size={15} />
                  </Link>
                  <Link to="/projects" className="btn btn-secondary" style={{ justifyContent: 'space-between' }}>
                    <span>Browse saved briefs</span>
                    <FolderKanban size={15} />
                  </Link>
                </div>
              </div>

              <div className="card-soft">
                <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                  <CheckCircle2 size={16} color="var(--primary)" />
                  <h3 style={{ fontSize: 14.5 }}>ClearBrief Core Rule</h3>
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Assumptions are never shown as confirmed facts. Missing sections stay marked as{' '}
                  <strong>&ldquo;To be confirmed&rdquo;</strong> until verified by you or answered by your client through a shared link.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
