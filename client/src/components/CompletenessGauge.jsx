import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export function CompletenessGauge({ completeness, compact = false }) {
  const data = completeness || {
    score: 0,
    level: 'incomplete',
    summary: 'Not evaluated yet.',
    isReadyToBuild: false,
    dimensions: [],
    unresolvedItems: [],
    nextRecommendedQuestions: [],
  };

  const score = Math.max(0, Math.min(100, Math.round(data.score || 0)));
  const color =
    score >= 85 && data.isReadyToBuild
      ? '#15803d'
      : score >= 60
        ? '#0f766e'
        : score >= 35
          ? '#d97706'
          : '#dc2626';

  const size = compact ? 76 : 112;
  const stroke = compact ? 8 : 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const levelLabel = {
    incomplete: 'Incomplete — Clarify First',
    needs_clarification: 'Needs Clarification',
    mostly_ready: 'Almost Ready',
    ready: 'Ready for Sign-Off',
  }[data.level] || 'Incomplete';

  return (
    <div className="stack">
      <div className="row" style={{ gap: 18, alignItems: 'center', flexWrap: 'nowrap' }}>
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
          <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--bg-soft)"
              strokeWidth={stroke}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.4s ease' }}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: compact ? 18 : 26, fontWeight: 700, color }}>{score}%</span>
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8, marginBottom: 4 }}>
            <span
              className={`badge ${
                data.isReadyToBuild
                  ? 'badge-confirmed'
                  : score >= 35
                    ? 'badge-unclear'
                    : 'badge-missing'
              }`}
            >
              {levelLabel}
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {data.summary}
          </p>
        </div>
      </div>

      {!compact && data.dimensions?.length > 0 && (
        <div className="stack-sm">
          {data.dimensions.map((dim) => {
            const pct = dim.weight ? Math.round((dim.score / dim.weight) * 100) : 0;
            const fill =
              dim.status === 'complete'
                ? '#15803d'
                : dim.status === 'partial'
                  ? '#d97706'
                  : '#dc2626';
            return (
              <div key={dim.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div className="row-between" style={{ gap: 8 }}>
                  <span className="row" style={{ gap: 6, fontSize: 13, fontWeight: 500 }}>
                    {dim.status === 'complete' && <CheckCircle2 size={14} color="#15803d" />}
                    {dim.status === 'partial' && <AlertTriangle size={14} color="#d97706" />}
                    {dim.status === 'missing' && <XCircle size={14} color="#dc2626" />}
                    {dim.label}
                  </span>
                  <span className="text-xs muted">
                    {dim.score}/{dim.weight} pts
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%`, background: fill }} />
                </div>
                {dim.detail && <span className="text-xs muted">{dim.detail}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
