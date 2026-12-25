import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, FileSpreadsheet, FileText, Flame, History, Hammer, GitCompare, BookOpen } from 'lucide-react';
import { api, downloadExportFile } from '../api/client';
import { CountyDetail } from '../types';
import { formatDate, formatNumber, formatUsd, getRiskTier, operatorError } from '../utils/formatters';

interface CountyDetailDrawerProps {
  fips: string | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onNavigateToProjects: (fips: string) => void;
  onCompareCounty?: (fips: string) => void;
  onOpenCountyPlan?: (fips: string) => void;
}

type DetailTab = 'hazards' | 'disasters' | 'mitigation';

export function CountyDetailDrawer({
  fips,
  onClose,
  onNotify,
  onNavigateToProjects,
  onCompareCounty,
  onOpenCountyPlan
}: CountyDetailDrawerProps) {
  const [detail, setDetail] = useState<CountyDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<DetailTab>('hazards');
  const [exporting, setExporting] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const drawerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!fips) return;
    const active = document.activeElement;
    const previous = active instanceof HTMLElement || active instanceof SVGElement ? active : null;
    closeButtonRef.current?.focus();
    const drawer = drawerRef.current;
    const focusable = () =>
      drawer
        ? Array.from(
            drawer.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !drawer) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    drawer?.addEventListener('keydown', onKeyDown);
    return () => {
      drawer?.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [fips]);

  useEffect(() => {
    if (!fips) {
      setDetail(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .getCountyDetail(fips)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            operatorError('CTY', err instanceof Error ? err.message : 'Failed to load county details').text
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fips]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fips) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fips, onClose]);

  if (!fips) return null;

  const handleExportCsv = async () => {
    if (!detail) return;
    setExporting(true);
    try {
      await downloadExportFile(
        `/api/exports/counties/${detail.fips}.csv`,
        `nc-${detail.name.toLowerCase()}-${detail.fips}.csv`
      );
      onNotify(`Downloaded CSV risk profile for ${detail.name} County.`);
    } catch (err) {
      onNotify(operatorError('CSV', err instanceof Error ? err.message : 'CSV export failed').text);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!detail) return;
    setExporting(true);
    try {
      await downloadExportFile(
        `/api/exports/counties/${detail.fips}/report.pdf`,
        `nc-${detail.name.toLowerCase()}-${detail.fips}-report.pdf`
      );
      onNotify(`Downloaded PDF risk report for ${detail.name} County.`);
    } catch (err) {
      onNotify(operatorError('PDF', err instanceof Error ? err.message : 'PDF export failed').text);
    } finally {
      setExporting(false);
    }
  };

  const tier = detail ? getRiskTier(detail.riskScore) : null;

  return (
    <aside
      ref={drawerRef}
      className="county-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={detail ? `${detail.name} County Risk Profile` : 'County Risk Profile'}
    >
      <div className="drawer-header">
        <div>
          <p className="eyebrow">FIPS {fips} {detail ? `• ${detail.region}` : ''}</p>
          <h2>{detail ? `${detail.name} County` : 'Loading county…'}</h2>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Close county detail panel"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {loading && <p className="loading-msg" role="status">Loading FEMA risk and disaster records…</p>}
      {error && <p className="alert-banner error" role="alert">{error}</p>}

      {detail && tier && (
        <div className="drawer-body">
          <div className="drawer-export-bar">
            <button
              type="button"
              className="btn-secondary"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
            >
              <FileSpreadsheet size={15} aria-hidden="true" />
              <span>County CSV</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={exporting}
              onClick={() => void handleExportPdf()}
            >
              <FileText size={15} aria-hidden="true" />
              <span>County PDF Report</span>
            </button>
            {onCompareCounty && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onCompareCounty(detail.fips)}
              >
                <GitCompare size={15} aria-hidden="true" />
                <span>Compare</span>
              </button>
            )}
            {onOpenCountyPlan && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onOpenCountyPlan(detail.fips)}
              >
                <BookOpen size={15} aria-hidden="true" />
                <span>County Plan</span>
              </button>
            )}
          </div>

          <div className="drawer-kpi-grid">
            <div className="mini-kpi">
              <span className="kpi-label">FEMA Risk Score</span>
              <div className="kpi-value-row">
                <strong>{detail.riskScore.toFixed(1)}</strong>
                <span
                  className="risk-badge"
                  style={{ backgroundColor: tier.badgeBg, color: tier.badgeText, borderColor: tier.border }}
                >
                  {detail.riskRating}
                </span>
              </div>
            </div>
            <div className="mini-kpi">
              <span className="kpi-label">Expected Annual Loss</span>
              <strong>{formatUsd(detail.expectedAnnualLossUsd)}</strong>
              <span className="muted">Primary: {detail.primaryHazard}</span>
            </div>
            <div className="mini-kpi">
              <span className="kpi-label">Social Vulnerability</span>
              <strong>{detail.socialVulnerability.toFixed(1)} / 100</strong>
              <span className="muted">Resilience: {detail.communityResilience.toFixed(1)}</span>
            </div>
            <div className="mini-kpi">
              <span className="kpi-label">Population & Exposure</span>
              <strong>{formatNumber(detail.population)}</strong>
              <span className="muted">Bldgs: {formatUsd(detail.buildingValueUsd)}</span>
            </div>
          </div>

          <div className="drawer-tabs" role="tablist" aria-label="County detail sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'hazards'}
              className={tab === 'hazards' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setTab('hazards')}
            >
              <Flame size={14} aria-hidden="true" />
              <span>Hazards ({detail.hazards.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'disasters'}
              className={tab === 'disasters' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setTab('disasters')}
            >
              <History size={14} aria-hidden="true" />
              <span>Disasters ({detail.disasters.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'mitigation'}
              className={tab === 'mitigation' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setTab('mitigation')}
            >
              <Hammer size={14} aria-hidden="true" />
              <span>Projects ({detail.mitigationProjects.length})</span>
            </button>
          </div>

          {tab === 'hazards' && (
            <div className="hazard-list" role="tabpanel" aria-label="County Hazards">
              {detail.hazards.map((h) => {
                const hTier = getRiskTier(h.riskScore);
                return (
                  <div key={h.id} className="hazard-row">
                    <div className="hazard-row-top">
                      <strong>{h.hazardType}</strong>
                      <span>
                        <strong>{h.riskScore.toFixed(1)}</strong> · {h.riskRating}
                      </span>
                    </div>
                    <div className="progress-track" aria-hidden="true">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, h.riskScore)}%`,
                          backgroundColor: hTier.fill
                        }}
                      />
                    </div>
                    <div className="hazard-row-meta">
                      <span>EAL: {formatUsd(h.expectedAnnualLossUsd)}</span>
                      <span>Frequency: {h.annualizedFrequency.toFixed(2)} events/yr</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'disasters' && (
            <div className="disaster-list" role="tabpanel" aria-label="County Disaster History">
              {detail.disasters.length === 0 ? (
                <p className="muted">No FEMA declarations recorded in the dataset for this county.</p>
              ) : (
                detail.disasters.map((d) => (
                  <article key={d.id} className="disaster-card">
                    <div className="disaster-head">
                      <span className="dr-badge">
                        {d.declarationType}-{d.disasterNumber}
                      </span>
                      <span className="muted">{formatDate(d.declarationDateUtc)}</span>
                    </div>
                    <strong>{d.title}</strong>
                    <div className="disaster-meta">
                      <span>Incident: {d.incidentType}</span>
                      <span>Est. Obligated: {formatUsd(d.femaObligatedUsd)}</span>
                    </div>
                    <div className="program-flags">
                      {d.iaProgramDeclared && <span className="flag-chip">IA</span>}
                      {d.paProgramDeclared && <span className="flag-chip">PA</span>}
                      {d.hmProgramDeclared && <span className="flag-chip">HMGP</span>}
                      {d.ihProgramDeclared && <span className="flag-chip">IHP</span>}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'mitigation' && (
            <div className="drawer-projects" role="tabpanel" aria-label="County Mitigation Projects">
              {detail.mitigationProjects.length === 0 ? (
                <p className="muted">No mitigation projects tracked for {detail.name} County yet.</p>
              ) : (
                detail.mitigationProjects.map((p) => (
                  <article key={p.id} className="disaster-card">
                    <div className="disaster-head">
                      <span className="dr-badge">{p.projectCode}</span>
                      <span className="status-chip">{p.status}</span>
                    </div>
                    <strong>{p.title}</strong>
                    <p className="muted small">{p.description}</p>
                    <div className="disaster-meta">
                      <span>{p.fundingProgram} • {formatUsd(p.estimatedCostUsd)}</span>
                      <span>BCR {p.benefitCostRatio.toFixed(2)} • {p.percentComplete}% complete</span>
                    </div>
                  </article>
                ))
              )}
              <button
                type="button"
                className="btn-secondary full-width"
                onClick={() => onNavigateToProjects(detail.fips)}
              >
                Open in Mitigation Project Tracker
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
