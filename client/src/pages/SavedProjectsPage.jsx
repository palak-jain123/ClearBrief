import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Sparkles,
  Trash2,
  FolderOpen,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { AnalysisSourceBadge, ProjectStatusBadge } from '../components/StatusBadge.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';

export function SavedProjectsPage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('updated');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.listProjects({ search, status, sort });
      setProjects(res.projects || []);
    } catch (err) {
      setError(err.message || 'Could not load saved projects.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, search, status, sort]);

  useEffect(() => {
    const timer = setTimeout(loadProjects, 180);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteProject(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      showToast('Project deleted.');
    } catch (err) {
      showToast(err.message || 'Could not delete project.', 'error');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <Layout title="Saved Projects">
      <div className="page-header">
        <div>
          <h1 className="page-title">Saved Project Briefs</h1>
          <p className="page-subtitle">Manage analysed client requests stored privately in MongoDB.</p>
        </div>
        <Link to="/analyze" className="btn btn-primary">
          <Sparkles size={15} /> New Analysis
        </Link>
      </div>

      {!isAuthenticated ? (
        <div className="card empty-state">
          <FolderOpen size={30} />
          <h3>Sign in to view your saved briefs</h3>
          <p className="text-sm" style={{ marginBottom: 18 }}>
            Your projects are private and protected by account authentication.
          </p>
          <Link to="/auth" className="btn btn-primary">
            Sign In / Create Account
          </Link>
        </div>
      ) : (
        <div className="stack">
          <div className="card">
            <div className="grid-3">
              <div className="field" style={{ position: 'relative' }}>
                <label className="field-label" htmlFor="search-proj">Search</label>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    id="search-proj"
                    className="input"
                    style={{ paddingLeft: 34 }}
                    placeholder="Title, client, or message..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="filter-status">Status</label>
                <select
                  id="filter-status"
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="needs_clarification">Needs Clarification</option>
                  <option value="awaiting_client">Awaiting Client</option>
                  <option value="client_responded">Client Responded</option>
                  <option value="approved">Ready / Approved</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="sort-proj">Sort By</label>
                <select
                  id="sort-proj"
                  className="select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="updated">Recently Updated</option>
                  <option value="created">Recently Created</option>
                  <option value="score_desc">Completeness (High → Low)</option>
                  <option value="score_asc">Completeness (Low → High)</option>
                  <option value="title">Title (A → Z)</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
              <Loader2 size={24} className="spin" color="var(--primary)" />
            </div>
          ) : error ? (
            <div className="banner banner-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          ) : projects.length === 0 ? (
            <div className="card empty-state">
              <FolderOpen size={30} />
              <h3>No matching projects found</h3>
              <p className="text-sm" style={{ marginBottom: 16 }}>
                Analyse a client message and save it to start building your brief library.
              </p>
              <Link to="/analyze" className="btn btn-primary btn-sm">
                Analyse Request
              </Link>
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Mode</th>
                      <th>Completeness</th>
                      <th>Breakdown</th>
                      <th>Updated</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((p) => {
                      const score = p.completeness?.score ?? 0;
                      return (
                        <tr key={p.id}>
                          <td>
                            <Link to={`/projects/${p.id}`} className="font-semibold" style={{ color: 'var(--primary-text)' }}>
                              {p.title}
                            </Link>
                            <div className="text-xs muted">
                              {p.clientName || 'No client name'} · {p.sourceChannel}
                            </div>
                          </td>
                          <td><ProjectStatusBadge status={p.status} /></td>
                          <td>
                            <AnalysisSourceBadge source={p.analysisSource} provider={p.aiProvider} />
                          </td>
                          <td style={{ minWidth: 115 }}>
                            <div className="text-xs font-semibold" style={{ marginBottom: 4 }}>
                              {score}%
                            </div>
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${score}%`,
                                  background:
                                    score >= 85 ? '#15803d' : score >= 50 ? '#d97706' : '#dc2626',
                                }}
                              />
                            </div>
                          </td>
                          <td className="text-xs muted">
                            {p.counts?.confirmed ?? 0} confirmed · {p.counts?.unclear ?? 0} unclear ·{' '}
                            {p.counts?.openQuestions ?? 0} open Q
                          </td>
                          <td className="text-xs muted">
                            {new Date(p.updatedAt).toLocaleDateString()}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                              <Link to={`/projects/${p.id}`} className="btn btn-secondary btn-sm">
                                Open
                              </Link>
                              <button
                                type="button"
                                className="btn btn-danger btn-icon"
                                onClick={() => setDeleteTarget(p)}
                                aria-label={`Delete ${p.title}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Delete "${deleteTarget?.title}"? This action cannot be undone and also revokes its share links.`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
}
