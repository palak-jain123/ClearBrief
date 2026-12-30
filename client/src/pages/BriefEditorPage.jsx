import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Save,
  Copy,
  Download,
  Printer,
  Share2,
  Trash2,
  Plus,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Link2,
  ShieldOff,
  Clock,
  ArrowLeft,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import {
  AnalysisSourceBadge,
  ProjectStatusBadge,
  PriorityBadge,
} from '../components/StatusBadge.jsx';
import { CompletenessGauge } from '../components/CompletenessGauge.jsx';
import { VagueWordHighlight } from '../components/VagueWordHighlight.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import {
  CATEGORY_LABELS,
  buildMarkdownBrief,
  downloadMarkdownBrief,
  printPdfBrief,
} from '../utils/exportBrief.js';

const LIST_SECTIONS = [
  { key: 'projectObjectives', label: 'Project Objectives' },
  { key: 'functionalRequirements', label: 'Functional Requirements' },
  { key: 'designRequirements', label: 'Design Requirements' },
  { key: 'deliverables', label: 'Deliverables' },
];

export function BriefEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [shareLinks, setShareLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('brief');
  const [dirty, setDirty] = useState(false);

  // Add requirement form
  const [newReqBucket, setNewReqBucket] = useState('confirmedRequirements');
  const [newReqText, setNewReqText] = useState('');
  const [newReqCategory, setNewReqCategory] = useState('pages_features');

  // Add question form
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionCategory, setNewQuestionCategory] = useState('pages_features');
  const [newQuestionPriority, setNewQuestionPriority] = useState('high');

  // Share link modal/form state
  const [shareLabel, setShareLabel] = useState('Client Clarification Form');
  const [shareNote, setShareNote] = useState('Hi! Please answer a few quick questions so we can finalize the project brief and give you an accurate estimate.');
  const [shareExpiry, setShareExpiry] = useState(7);
  const [creatingShare, setCreatingShare] = useState(false);
  const [latestCreatedUrl, setLatestCreatedUrl] = useState('');

  // Confirm delete / revoke modals
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getProject(id);
      setProject(data.project);
      setShareLinks(data.shareLinks || []);
      setDirty(false);
    } catch (err) {
      setError(err.message || 'Could not load this project.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const updateField = (patch) => {
    setProject((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const updateBriefField = (field, value) => {
    setProject((prev) => ({
      ...prev,
      projectBrief: {
        ...prev.projectBrief,
        [field]: value,
      },
    }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    try {
      const cleanList = (arr) =>
        (arr || []).map((item) => String(item).trim()).filter(Boolean);
      const cleanedBrief = {
        ...project.projectBrief,
        projectObjectives: cleanList(project.projectBrief?.projectObjectives),
        functionalRequirements: cleanList(project.projectBrief?.functionalRequirements),
        designRequirements: cleanList(project.projectBrief?.designRequirements),
        deliverables: cleanList(project.projectBrief?.deliverables),
      };
      const res = await api.updateProject(project.id, {
        title: project.title,
        clientName: project.clientName,
        status: project.status,
        confirmedRequirements: project.confirmedRequirements,
        unclearRequirements: project.unclearRequirements,
        missingRequirements: project.missingRequirements,
        clarificationQuestions: project.clarificationQuestions,
        projectBrief: cleanedBrief,
        ownerNotes: project.ownerNotes,
      });
      setProject(res.project);
      setDirty(false);
      showToast(`Changes saved! Completeness: ${res.project.completeness?.score ?? 0}%`);
    } catch (err) {
      showToast(err.message || 'Failed to save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRequirement = (e) => {
    e.preventDefault();
    const text = newReqText.trim();
    if (!text) return;
    const statusMap = {
      confirmedRequirements: 'confirmed',
      unclearRequirements: 'unclear',
      missingRequirements: 'missing',
    };
    const item = {
      id: `req_${Date.now()}`,
      text,
      category: newReqCategory,
      sourcePhrase: 'Added manually by project owner',
      reason: '',
      status: statusMap[newReqBucket],
      sourceVerified: false,
      updatedBy: 'owner',
    };
    updateField({
      [newReqBucket]: [...(project[newReqBucket] || []), item],
    });
    setNewReqText('');
    showToast('Requirement added — click Save Changes to persist.', 'info');
  };

  const handleRemoveRequirement = (bucket, reqId) => {
    updateField({
      [bucket]: (project[bucket] || []).filter((r) => r.id !== reqId),
    });
  };

  const handleMoveRequirement = (fromBucket, toBucket, item) => {
    const statusMap = {
      confirmedRequirements: 'confirmed',
      unclearRequirements: 'unclear',
      missingRequirements: 'missing',
    };
    updateField({
      [fromBucket]: (project[fromBucket] || []).filter((r) => r.id !== item.id),
      [toBucket]: [
        ...(project[toBucket] || []),
        { ...item, status: statusMap[toBucket], updatedBy: 'owner' },
      ],
    });
  };

  const handleAddQuestion = (e) => {
    e.preventDefault();
    const q = newQuestionText.trim();
    if (!q) return;
    const item = {
      id: `q_${Date.now()}`,
      question: q,
      category: newQuestionCategory,
      priority: newQuestionPriority,
      reason: 'Added by project owner',
      relatedPhrase: '',
      status: 'open',
      clientAnswer: '',
      answeredAt: null,
    };
    updateField({
      clarificationQuestions: [...(project.clarificationQuestions || []), item],
    });
    setNewQuestionText('');
    showToast('Question added — click Save Changes to persist.', 'info');
  };

  const handleUpdateQuestion = (qId, patch) => {
    updateField({
      clarificationQuestions: (project.clarificationQuestions || []).map((q) =>
        q.id === qId ? { ...q, ...patch } : q
      ),
    });
  };

  const handleRemoveQuestion = (qId) => {
    updateField({
      clarificationQuestions: (project.clarificationQuestions || []).filter((q) => q.id !== qId),
    });
  };

  const handleCreateShareLink = async (e) => {
    e.preventDefault();
    setCreatingShare(true);
    try {
      if (dirty) {
        const cleanList = (arr) =>
          (arr || []).map((item) => String(item).trim()).filter(Boolean);
        const saveRes = await api.updateProject(project.id, {
          title: project.title,
          clientName: project.clientName,
          status: project.status,
          confirmedRequirements: project.confirmedRequirements,
          unclearRequirements: project.unclearRequirements,
          missingRequirements: project.missingRequirements,
          clarificationQuestions: project.clarificationQuestions,
          projectBrief: {
            ...project.projectBrief,
            projectObjectives: cleanList(project.projectBrief?.projectObjectives),
            functionalRequirements: cleanList(project.projectBrief?.functionalRequirements),
            designRequirements: cleanList(project.projectBrief?.designRequirements),
            deliverables: cleanList(project.projectBrief?.deliverables),
          },
          ownerNotes: project.ownerNotes,
        });
        setProject(saveRes.project);
        setDirty(false);
      }
      const res = await api.createShareLink(project.id, {
        label: shareLabel,
        clientNote: shareNote,
        expiresInDays: Number(shareExpiry),
      });
      const fullUrl = `${window.location.origin}${res.sharePath}`;
      setLatestCreatedUrl(fullUrl);
      setShareLinks((prev) => [res.shareLink, ...prev]);
      setProject(res.project);
      showToast('Secure client clarification link created!');
    } catch (err) {
      showToast(err.message || 'Could not create share link.', 'error');
    } finally {
      setCreatingShare(false);
    }
  };

  const handleRevokeShare = async () => {
    if (!revokeTarget) return;
    try {
      const res = await api.revokeShareLink(project.id, revokeTarget.id);
      setShareLinks((prev) => prev.map((l) => (l.id === revokeTarget.id ? res.shareLink : l)));
      showToast('Share link revoked.');
    } catch (err) {
      showToast(err.message || 'Failed to revoke link.', 'error');
    } finally {
      setRevokeTarget(null);
    }
  };

  const handleReanalyze = async () => {
    setReanalyzing(true);
    try {
      const res = await api.reanalyzeProject(project.id);
      setProject(res.project);
      setDirty(false);
      showToast('Project re-analysed.');
    } catch (err) {
      showToast(err.message || 'Failed to re-analyse.', 'error');
    } finally {
      setReanalyzing(false);
    }
  };

  const handleDeleteProject = async () => {
    setDeleting(true);
    try {
      await api.deleteProject(project.id);
      showToast('Project deleted.');
      navigate('/projects', { replace: true });
    } catch (err) {
      showToast(err.message || 'Failed to delete project.', 'error');
      setDeleting(false);
    }
  };

  const handleCopyText = async (text, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast('Clipboard copy failed.', 'error');
    }
  };

  if (loading) {
    return (
      <Layout title="Project Brief">
        <div className="card" style={{ textAlign: 'center', padding: 54 }}>
          <Loader2 size={26} className="spin" color="var(--primary)" />
          <p className="muted" style={{ marginTop: 10 }}>Loading project brief...</p>
        </div>
      </Layout>
    );
  }

  if (error || !project) {
    return (
      <Layout title="Project Brief">
        <div className="banner banner-error">
          <AlertCircle size={18} />
          <span>{error || 'Project not found.'}</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <Link to="/projects" className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to Saved Projects
          </Link>
        </div>
      </Layout>
    );
  }

  const openQCount = (project.clarificationQuestions || []).filter(
    (q) => q.status === 'open' || q.status === 'sent'
  ).length;

  return (
    <Layout
      title={project.title}
      actions={
        <div className="row" style={{ gap: 8 }}>
          <Link to="/projects" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Projects
          </Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('share')}>
            <Share2 size={14} /> Share Link
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
            {dirty ? 'Save Changes *' : 'Saved'}
          </button>
        </div>
      }
    >
      {/* Header Meta */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="grid-3" style={{ alignItems: 'end', marginBottom: 14 }}>
          <div className="field">
            <label className="field-label" htmlFor="p-title">Project Title</label>
            <input
              id="p-title"
              className="input"
              value={project.title}
              onChange={(e) => updateField({ title: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="p-client">Client Name</label>
            <input
              id="p-client"
              className="input"
              placeholder="Optional client name"
              value={project.clientName || ''}
              onChange={(e) => updateField({ clientName: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="p-status">Project Status</label>
            <select
              id="p-status"
              className="select"
              value={project.status}
              onChange={(e) => updateField({ status: e.target.value })}
            >
              <option value="draft">Draft</option>
              <option value="needs_clarification">Needs Clarification</option>
              <option value="awaiting_client">Awaiting Client</option>
              <option value="client_responded">Client Responded</option>
              <option value="approved">Ready / Approved</option>
            </select>
          </div>
        </div>

        <div className="row-between">
          <div className="row" style={{ gap: 8 }}>
            <ProjectStatusBadge status={project.status} />
            <AnalysisSourceBadge source={project.analysisSource} provider={project.aiProvider} />
            <span className="badge badge-neutral">
              Completeness: {project.completeness?.score ?? 0}%
            </span>
            {dirty && <span className="badge badge-unclear">Unsaved changes</span>}
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleCopyText(buildMarkdownBrief(project), 'Brief copied to clipboard.')}
            >
              <Copy size={14} /> Copy
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => downloadMarkdownBrief(project)}
            >
              <Download size={14} /> Markdown
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                try {
                  printPdfBrief(project);
                } catch (err) {
                  showToast(err.message, 'error');
                }
              }}
            >
              <Printer size={14} /> PDF
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      {project.analysisSource === 'fallback' && (
        <div className="banner banner-fallback" style={{ marginBottom: 18 }}>
          <Cpu size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className="row-between" style={{ flex: 1 }}>
            <span>
              Analysed with <strong>rule-based fallback</strong> (not AI). {project.fallbackReason}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleReanalyze}
              disabled={reanalyzing}
            >
              {reanalyzing ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
              Re-run Analysis
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'brief' ? 'active' : ''}`} onClick={() => setTab('brief')}>
          Editable Brief
        </button>
        <button type="button" className={`tab-btn ${tab === 'requirements' ? 'active' : ''}`} onClick={() => setTab('requirements')}>
          Requirements
          <span className="tab-count">
            {(project.confirmedRequirements?.length || 0) +
              (project.unclearRequirements?.length || 0) +
              (project.missingRequirements?.length || 0)}
          </span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'questions' ? 'active' : ''}`} onClick={() => setTab('questions')}>
          Questions <span className="tab-count">{openQCount} open</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'share' ? 'active' : ''}`} onClick={() => setTab('share')}>
          Client Share Links <span className="tab-count">{shareLinks.length}</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'completeness' ? 'active' : ''}`} onClick={() => setTab('completeness')}>
          Completeness ({project.completeness?.score ?? 0}%)
        </button>
      </div>

      {/* TAB: Editable Brief */}
      {tab === 'brief' && (
        <div className="split-layout">
          <div className="card stack">
            <div className="card-soft">
              <span className="text-xs font-semibold muted" style={{ textTransform: 'uppercase' }}>
                Original Client Request
              </span>
              <p style={{ marginTop: 4, fontSize: 14 }}>
                <VagueWordHighlight text={project.rawInput} vagueWords={project.vagueWords} />
              </p>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="b-overview">Project Overview</label>
              <textarea
                id="b-overview"
                className="textarea"
                style={{ minHeight: 88 }}
                value={project.projectBrief?.projectOverview || ''}
                onChange={(e) => updateBriefField('projectOverview', e.target.value)}
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="b-audience">Target Audience</label>
                <input
                  id="b-audience"
                  className="input"
                  value={project.projectBrief?.targetAudience || ''}
                  onChange={(e) => updateBriefField('targetAudience', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="b-content">Content Requirements</label>
                <input
                  id="b-content"
                  className="input"
                  value={project.projectBrief?.contentRequirements || ''}
                  onChange={(e) => updateBriefField('contentRequirements', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="b-budget">Budget</label>
                <input
                  id="b-budget"
                  className="input"
                  value={project.projectBrief?.budget || ''}
                  onChange={(e) => updateBriefField('budget', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="b-timeline">Timeline</label>
                <input
                  id="b-timeline"
                  className="input"
                  value={project.projectBrief?.timeline || ''}
                  onChange={(e) => updateBriefField('timeline', e.target.value)}
                />
              </div>
            </div>

            {LIST_SECTIONS.map(({ key, label }) => (
              <div key={key} className="field">
                <label className="field-label" htmlFor={`b-${key}`}>
                  {label} <span className="muted" style={{ fontWeight: 400 }}>(one item per line)</span>
                </label>
                <textarea
                  id={`b-${key}`}
                  className="textarea"
                  style={{ minHeight: 82 }}
                  value={(project.projectBrief?.[key] || []).join('\n')}
                  onChange={(e) =>
                    updateBriefField(
                      key,
                      e.target.value.split('\n').map((line) => line)
                    )
                  }
                />
              </div>
            ))}

            <div className="field">
              <label className="field-label" htmlFor="b-notes">Private Owner Notes (never shared with client)</label>
              <textarea
                id="b-notes"
                className="textarea"
                style={{ minHeight: 74 }}
                placeholder="Internal estimates, risks, or meeting follow-ups..."
                value={project.ownerNotes || ''}
                onChange={(e) => updateField({ ownerNotes: e.target.value })}
              />
            </div>

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                Save Brief Changes
              </button>
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 12 }}>Completeness Snapshot</h3>
              <CompletenessGauge completeness={project.completeness} compact />
              <button
                type="button"
                className="btn btn-soft btn-sm"
                style={{ width: '100%', marginTop: 12 }}
                onClick={() => setTab('completeness')}
              >
                View Full Breakdown
              </button>
            </div>

            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Activity Log</h3>
              <div className="stack-sm">
                {[...(project.activityLog || [])]
                  .reverse()
                  .slice(0, 6)
                  .map((entry, idx) => (
                    <div key={idx} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                      <p className="text-sm">{entry.summary}</p>
                      <span className="text-xs muted">
                        {entry.actor} · {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: Requirements */}
      {tab === 'requirements' && (
        <div className="stack">
          <form onSubmit={handleAddRequirement} className="card">
            <h3 className="card-title" style={{ marginBottom: 10 }}>Add Requirement Item</h3>
            <div className="grid-3" style={{ alignItems: 'end' }}>
              <div className="field">
                <label className="field-label">Category</label>
                <select
                  className="select"
                  value={newReqCategory}
                  onChange={(e) => setNewReqCategory(e.target.value)}
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Status Bucket</label>
                <select
                  className="select"
                  value={newReqBucket}
                  onChange={(e) => setNewReqBucket(e.target.value)}
                >
                  <option value="confirmedRequirements">Confirmed</option>
                  <option value="unclearRequirements">Unclear</option>
                  <option value="missingRequirements">Missing</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary">
                <Plus size={15} /> Add Item
              </button>
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <input
                className="input"
                placeholder="Describe the requirement clearly..."
                value={newReqText}
                onChange={(e) => setNewReqText(e.target.value)}
              />
            </div>
          </form>

          <div className="grid-3" style={{ alignItems: 'start' }}>
            {[
              { key: 'confirmedRequirements', label: 'Confirmed', cls: 'confirmed', badge: 'badge-confirmed' },
              { key: 'unclearRequirements', label: 'Unclear', cls: 'unclear', badge: 'badge-unclear' },
              { key: 'missingRequirements', label: 'Missing', cls: 'missing', badge: 'badge-missing' },
            ].map((bucket) => (
              <div key={bucket.key} className="card stack-sm">
                <div className="row-between">
                  <h3 className="card-title">{bucket.label}</h3>
                  <span className={`badge ${bucket.badge}`}>{(project[bucket.key] || []).length}</span>
                </div>
                {(project[bucket.key] || []).length === 0 ? (
                  <p className="text-sm muted">No items in this bucket.</p>
                ) : (
                  project[bucket.key].map((item) => (
                    <div key={item.id} className={`req-item ${bucket.cls}`}>
                      <div className="row-between">
                        <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => handleRemoveRequirement(bucket.key, item.id)}
                          aria-label="Remove requirement"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <p className="text-sm font-semibold">{item.text}</p>
                      {item.sourcePhrase && (
                        <div className="source-quote" style={{ fontSize: 11.5 }}>
                          Source: &ldquo;{item.sourcePhrase}&rdquo;
                        </div>
                      )}
                      <div className="row" style={{ gap: 6, marginTop: 2 }}>
                        {bucket.key !== 'confirmedRequirements' && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            style={{ fontSize: 11.5, padding: '3px 8px' }}
                            onClick={() =>
                              handleMoveRequirement(bucket.key, 'confirmedRequirements', item)
                            }
                          >
                            Mark Confirmed
                          </button>
                        )}
                        {bucket.key !== 'unclearRequirements' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ fontSize: 11.5, padding: '3px 8px' }}
                            onClick={() =>
                              handleMoveRequirement(bucket.key, 'unclearRequirements', item)
                            }
                          >
                            Move to Unclear
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Questions */}
      {tab === 'questions' && (
        <div className="stack">
          <form onSubmit={handleAddQuestion} className="card">
            <h3 className="card-title" style={{ marginBottom: 10 }}>Add Clarification Question</h3>
            <div className="grid-3" style={{ alignItems: 'end' }}>
              <div className="field">
                <label className="field-label">Dimension</label>
                <select
                  className="select"
                  value={newQuestionCategory}
                  onChange={(e) => setNewQuestionCategory(e.target.value)}
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Priority</label>
                <select
                  className="select"
                  value={newQuestionPriority}
                  onChange={(e) => setNewQuestionPriority(e.target.value)}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary">
                <Plus size={15} /> Add Question
              </button>
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <input
                className="input"
                placeholder="Write a clear, client-friendly question..."
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value)}
              />
            </div>
          </form>

          <div className="card stack-sm">
            {(project.clarificationQuestions || []).map((q, idx) => (
              <div key={q.id} className="req-item">
                <div className="row-between">
                  <div className="row" style={{ gap: 6 }}>
                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                      {CATEGORY_LABELS[q.category] || q.category}
                    </span>
                    <PriorityBadge priority={q.priority} />
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <select
                      className="select"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12.5 }}
                      value={q.status}
                      onChange={(e) => handleUpdateQuestion(q.id, { status: e.target.value })}
                    >
                      <option value="open">Open</option>
                      <option value="sent">Sent to Client</option>
                      <option value="answered">Answered</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleRemoveQuestion(q.id)}
                      aria-label="Remove question"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <p style={{ fontWeight: 600, fontSize: 14.5 }}>
                  {idx + 1}. {q.question}
                </p>
                {q.clientAnswer ? (
                  <div className="banner banner-success" style={{ padding: '9px 12px' }}>
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <span className="text-xs font-semibold">Client Answer: </span>
                      <span>{q.clientAnswer}</span>
                    </div>
                  </div>
                ) : (
                  <div className="field">
                    <input
                      className="input"
                      style={{ fontSize: 13 }}
                      placeholder="Record answer manually or send a share link to the client..."
                      value={q.clientAnswer || ''}
                      onChange={(e) =>
                        handleUpdateQuestion(q.id, {
                          clientAnswer: e.target.value,
                          status: e.target.value.trim() ? 'answered' : 'open',
                        })
                      }
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Client Share Links */}
      {tab === 'share' && (
        <div className="split-layout">
          <div className="stack">
            <form onSubmit={handleCreateShareLink} className="card stack">
              <div>
                <h2 className="card-title">Generate Secure Client Clarification Link</h2>
                <p className="card-subtitle">
                  Creates a unique 256-bit token stored hashed in MongoDB. Your client can answer open questions directly—no account needed.
                </p>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="s-label">Link Label</label>
                <input
                  id="s-label"
                  className="input"
                  value={shareLabel}
                  onChange={(e) => setShareLabel(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="s-note">Message Shown to Client</label>
                <textarea
                  id="s-note"
                  className="textarea"
                  style={{ minHeight: 80 }}
                  value={shareNote}
                  onChange={(e) => setShareNote(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="s-expiry">Link Expiry</label>
                <select
                  id="s-expiry"
                  className="select"
                  value={shareExpiry}
                  onChange={(e) => setShareExpiry(e.target.value)}
                >
                  <option value={1}>Expires in 24 hours</option>
                  <option value={7}>Expires in 7 days</option>
                  <option value={14}>Expires in 14 days</option>
                  <option value={30}>Expires in 30 days</option>
                </select>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={creatingShare || openQCount === 0}
              >
                {creatingShare ? <Loader2 size={15} className="spin" /> : <Link2 size={15} />}
                Generate Shareable Link ({openQCount} open question{openQCount === 1 ? '' : 's'})
              </button>
              {openQCount === 0 && (
                <p className="text-xs muted">
                  All clarification questions are answered or resolved. Add a new open question first to create a link.
                </p>
              )}
            </form>

            {latestCreatedUrl && (
              <div className="banner banner-success" style={{ flexDirection: 'column', gap: 10 }}>
                <strong>New link ready! Copy it now (raw token is not stored in the database).</strong>
                <div className="row" style={{ width: '100%' }}>
                  <input
                    className="input"
                    readOnly
                    value={latestCreatedUrl}
                    style={{ flex: 1, fontSize: 13 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleCopyText(latestCreatedUrl, 'Client link copied!')}
                  >
                    <Copy size={14} /> Copy
                  </button>
                  <a
                    href={latestCreatedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} /> Open
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="card stack-sm">
            <h3 className="card-title">Existing Share Links</h3>
            {shareLinks.length === 0 ? (
              <p className="text-sm muted">No clarification links generated yet.</p>
            ) : (
              shareLinks.map((link) => {
                const expired = new Date(link.expiresAt).getTime() < Date.now();
                return (
                  <div key={link.id} className="req-item">
                    <div className="row-between">
                      <span className="font-semibold text-sm">{link.label}</span>
                      {link.isRevoked ? (
                        <span className="badge badge-missing">Revoked</span>
                      ) : link.submittedAt ? (
                        <span className="badge badge-confirmed">Submitted</span>
                      ) : expired ? (
                        <span className="badge badge-unclear">Expired</span>
                      ) : (
                        <span className="badge badge-info">Active</span>
                      )}
                    </div>
                    <span className="text-xs muted">
                      Token: {link.tokenPreview} · {link.includedQuestionIds?.length || 0} questions
                    </span>
                    <span className="text-xs muted row" style={{ gap: 5 }}>
                      <Clock size={12} /> Expires {new Date(link.expiresAt).toLocaleDateString()}
                    </span>
                    {link.submittedAt && (
                      <span className="text-xs" style={{ color: 'var(--confirmed-text)' }}>
                        Answered by {link.respondentName || 'Client'} on{' '}
                        {new Date(link.submittedAt).toLocaleString()}
                      </span>
                    )}
                    {!link.isRevoked && (
                      <div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setRevokeTarget(link)}
                        >
                          <ShieldOff size={13} /> Revoke Link
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: Completeness */}
      {tab === 'completeness' && (
        <div className="split-layout">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 14 }}>Intelligent Completeness Checker</h2>
            <CompletenessGauge completeness={project.completeness} />
          </div>
          <div className="stack">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Next Recommended Questions</h3>
              {(project.completeness?.nextRecommendedQuestions || []).length > 0 ? (
                <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
                  {project.completeness.nextRecommendedQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm" style={{ color: 'var(--confirmed-text)' }}>
                  No high-impact open questions remain!
                </p>
              )}
            </div>
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Unresolved Items</h3>
              {(project.completeness?.unresolvedItems || []).length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  {project.completeness.unresolvedItems.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm" style={{ color: 'var(--confirmed-text)' }}>
                  Every dimension is completely documented.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Delete Project Brief"
        message={`Are you sure you want to permanently delete "${project.title}" and all associated client share links?`}
        confirmLabel="Delete Project"
        danger
        loading={deleting}
        onConfirm={handleDeleteProject}
        onCancel={() => setDeleteOpen(false)}
      />

      <ConfirmModal
        open={Boolean(revokeTarget)}
        title="Revoke Share Link"
        message="Revoking this link immediately blocks any client from viewing or submitting answers through it."
        confirmLabel="Revoke Link"
        danger
        onConfirm={handleRevokeShare}
        onCancel={() => setRevokeTarget(null)}
      />
    </Layout>
  );
}
