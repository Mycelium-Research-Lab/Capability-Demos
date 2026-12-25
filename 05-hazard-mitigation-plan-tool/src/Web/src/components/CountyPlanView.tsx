import { FormEvent, useEffect, useMemo, useState } from 'react';
import { FileText, Pencil, Save, X, Hammer } from 'lucide-react';
import { api, downloadExportFile } from '../api/client';
import {
  CountyPlanDetail,
  CountyPlanSummary,
  PLAN_STATUSES,
  PlanStatus,
  UserRole
} from '../types';
import { formatDate, formatUtcStamp, formatUsd, getRiskTier, operatorError } from '../utils/formatters';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';

interface CountyPlanViewProps {
  role: UserRole;
  initialFips?: string;
  onNotify: (msg: string) => void;
  onOpenTracker: (fips: string) => void;
}

export function CountyPlanView({
  role,
  initialFips,
  onNotify,
  onOpenTracker
}: CountyPlanViewProps) {
  const [plans, setPlans] = useState<CountyPlanSummary[]>([]);
  const [selectedFips, setSelectedFips] = useState<string>(initialFips || '37183');
  const [planDetail, setPlanDetail] = useState<CountyPlanDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [exportingWord, setExportingWord] = useState<boolean>(false);

  const [editing, setEditing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [planTitle, setPlanTitle] = useState('');
  const [planStatus, setPlanStatus] = useState<PlanStatus>('Draft');
  const [adoptionDate, setAdoptionDate] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [summary, setSummary] = useState('');

  const canEdit = role === 'Analyst' || role === 'Admin';
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [pendingFips, setPendingFips] = useState<string | null>(null);

  const dirty = useMemo(() => {
    if (!editing || !planDetail) return false;
    const adoption = planDetail.adoptionDateUtc ? planDetail.adoptionDateUtc.slice(0, 10) : '';
    const expiration = planDetail.expirationDateUtc ? planDetail.expirationDateUtc.slice(0, 10) : '';
    return (
      planTitle !== planDetail.planTitle ||
      planStatus !== planDetail.status ||
      adoptionDate !== adoption ||
      expirationDate !== expiration ||
      coordinator !== planDetail.planCoordinator ||
      summary !== planDetail.executiveSummary
    );
  }, [editing, planDetail, planTitle, planStatus, adoptionDate, expirationDate, coordinator, summary]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (initialFips) {
      setSelectedFips(initialFips);
    }
  }, [initialFips]);

  const loadPlans = async () => {
    setLoadingList(true);
    try {
      const data = await api.getCountyPlans({
        status: statusFilter,
        search: search || undefined
      });
      setPlans(data);
    } catch (err) {
      onNotify(operatorError('PLAN', err instanceof Error ? err.message : 'Unable to load county plans').text);
    } finally {
      setLoadingList(false);
    }
  };

  const loadDetail = async (fips: string) => {
    setLoadingDetail(true);
    setEditing(false);
    setFormError(null);
    try {
      const data = await api.getCountyPlan(fips);
      setPlanDetail(data);
      setPlanTitle(data.planTitle);
      setPlanStatus(data.status);
      setAdoptionDate(data.adoptionDateUtc ? data.adoptionDateUtc.slice(0, 10) : '');
      setExpirationDate(data.expirationDateUtc ? data.expirationDateUtc.slice(0, 10) : '');
      setCoordinator(data.planCoordinator);
      setSummary(data.executiveSummary);
    } catch (err) {
      onNotify(operatorError('PLAN', err instanceof Error ? err.message : 'Unable to load plan details').text);
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    void loadPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (selectedFips) {
      void loadDetail(selectedFips);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFips]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!planDetail) return;
    setSaving(true);
    setFormError(null);
    try {
      const updated = await api.updateCountyPlan(planDetail.countyFips, {
        planTitle,
        status: planStatus,
        adoptionDateUtc: adoptionDate ? new Date(adoptionDate).toISOString() : null,
        expirationDateUtc: expirationDate ? new Date(expirationDate).toISOString() : null,
        planCoordinator: coordinator,
        executiveSummary: summary
      });
      setPlanDetail(updated);
      setEditing(false);
      onNotify(`Saved ${updated.countyName} County plan (${updated.status}).`);
      await loadPlans();
    } catch (err) {
      setFormError(operatorError('PLAN', err instanceof Error ? err.message : 'Failed to save county plan').text);
    } finally {
      setSaving(false);
    }
  };

  const handleExportWord = async () => {
    if (!planDetail) return;
    setExportingWord(true);
    try {
      const slug = planDetail.countyName.toLowerCase().replace(/\s+/g, '-');
      await downloadExportFile(
        `/api/exports/counties/${planDetail.countyFips}/plan.docx`,
        `nc-${slug}-${planDetail.countyFips}-mitigation-plan.docx`
      );
      onNotify(`Exported ${planDetail.countyName} County Hazard Mitigation Plan to Word (.docx).`);
    } catch (err) {
      onNotify(operatorError('DOC', err instanceof Error ? err.message : 'Word export failed').text);
    } finally {
      setExportingWord(false);
    }
  };

  const statusBadgeClass = (st: string) => {
    if (st === 'Approved') return 'status-chip status-approved';
    if (st === 'Under Review') return 'status-chip status-under-review';
    return 'status-chip status-draft';
  };

  const approvedCount = plans.filter((p) => p.status === 'Approved').length;
  const reviewCount = plans.filter((p) => p.status === 'Under Review').length;
  const draftCount = plans.filter((p) => p.status === 'Draft').length;

  return (
    <section aria-labelledby="county-plan-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="county-plan-heading">County Hazard Mitigation Plans</h2>
          <p className="muted">
            Manage 5-year DMA 2000 county mitigation plans, adoption and expiration tracking, hazard sections, linked tracker actions, and Word (.docx) export.
          </p>
        </div>
        {planDetail && (
          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary d-inline-flex align-items-center gap-2"
              disabled={exportingWord}
              onClick={() => void handleExportWord()}
            >
              <FileText size={16} aria-hidden="true" />
              <span>{exportingWord ? 'Generating Word...' : 'Export plan to Word'}</span>
            </button>
            {canEdit && !editing && (
              <button
                type="button"
                className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                onClick={() => setEditing(true)}
              >
                <Pencil size={15} aria-hidden="true" />
                <span>Edit Plan</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="row g-3">
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <span className="kpi-label">Plans Listed</span>
            <strong className="kpi-value">{plans.length}</strong>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <span className="kpi-label">Approved Plans</span>
            <strong className="kpi-value">{approvedCount}</strong>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <span className="kpi-label">Under Review</span>
            <strong className="kpi-value">{reviewCount}</strong>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <span className="kpi-label">Draft Plans</span>
            <strong className="kpi-value">{draftCount}</strong>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <label className="filter-field">
          <span>Search County or Plan Title</span>
          <input
            type="search"
            className="form-control"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadPlans()}
            placeholder="e.g., Wake, Dare, 37183..."
          />
        </label>

        <label className="filter-field">
          <span>Plan Status</span>
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Plan Statuses</option>
            {PLAN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Select County Plan</span>
          <select
            className="form-select"
            value={selectedFips}
            onChange={(e) => {
              const next = e.target.value;
              if (dirty) {
                setPendingFips(next);
                setLeaveOpen(true);
                return;
              }
              setSelectedFips(next);
            }}
          >
            {plans.map((p) => (
              <option key={p.countyFips} value={p.countyFips}>
                {p.countyName} ({p.countyFips}) - {p.status}
              </option>
            ))}
          </select>
        </label>

        <button type="button" className="btn btn-outline-secondary" onClick={() => void loadPlans()}>
          Filter
        </button>
      </div>

      {!canEdit && (
        <div className="alert alert-info mb-0" role="note">
          Signed in as <strong>Viewer</strong>. Updating plan status or adoption/expiration dates requires Analyst or Admin permissions.
        </div>
      )}

      {loadingList && plans.length === 0 ? (
        <div className="table-card" role="status">
          <span className="skeleton-line" />
          <span className="skeleton-line" />
          <p className="loading-msg">Loading 100 county mitigation plans...</p>
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          title="No county plans match these filters"
          body="Change the status or search, or reset filters to see all 100 county plans."
          actionLabel="Reset filters"
          onAction={() => {
            setStatusFilter('All');
            setSearch('');
            void loadPlans();
          }}
        />
      ) : loadingDetail || !planDetail ? (
        <p className="loading-msg" role="status">Loading selected county plan...</p>
      ) : (
        <div className="row g-3 align-items-start">
          <div className="col-12 col-lg-7">
            <article className="card shadow-sm border-0 p-3">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 border-bottom pb-3 mb-3">
                <div>
                  <p className="eyebrow mb-1">
                    FIPS {planDetail.countyFips} | {planDetail.region} Region
                  </p>
                  <h3 className="h4 mb-1 text-navy">{planDetail.countyName} County Plan</h3>
                  <p className="muted mb-0">{planDetail.planTitle}</p>
                </div>
                <span className={statusBadgeClass(planDetail.status)}>{planDetail.status}</span>
              </div>

              {formError && (
                <div className="alert alert-danger" role="alert">
                  {formError}
                </div>
              )}

              {editing ? (
                <form onSubmit={(e) => void handleSave(e)} className="row g-3">
                  <div className="col-12">
                    <label className="form-label fw-semibold">
                      Plan Title
                      <input
                        type="text"
                        className="form-control mt-1"
                        value={planTitle}
                        onChange={(e) => setPlanTitle(e.target.value)}
                        required
                        maxLength={180}
                      />
                    </label>
                  </div>

                  <div className="col-12 col-md-4">
                    <label className="form-label fw-semibold">
                      Status
                      <select
                        className="form-select mt-1"
                        value={planStatus}
                        onChange={(e) => setPlanStatus(e.target.value as PlanStatus)}
                      >
                        {PLAN_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="col-6 col-md-4">
                    <label className="form-label fw-semibold">
                      Adoption Date
                      <input
                        type="date"
                        className="form-control mt-1"
                        value={adoptionDate}
                        onChange={(e) => setAdoptionDate(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="col-6 col-md-4">
                    <label className="form-label fw-semibold">
                      Expiration Date
                      <input
                        type="date"
                        className="form-control mt-1"
                        value={expirationDate}
                        onChange={(e) => setExpirationDate(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">
                      Plan Coordinator
                      <input
                        type="text"
                        className="form-control mt-1"
                        value={coordinator}
                        onChange={(e) => setCoordinator(e.target.value)}
                        required
                        maxLength={140}
                      />
                    </label>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">
                      Executive Summary
                      <textarea
                        rows={4}
                        className="form-control mt-1"
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        required
                        maxLength={2000}
                      />
                    </label>
                  </div>

                  <div className="col-12 d-flex justify-content-end gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                      onClick={() => setEditing(false)}
                    >
                      <X size={15} aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary d-inline-flex align-items-center gap-1"
                      disabled={saving}
                    >
                      <Save size={15} aria-hidden="true" />
                      <span>{saving ? 'Saving...' : 'Save Plan'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <dl className="row g-3 mb-3">
                    <div className="col-6 col-md-3">
                      <dt className="kpi-label">Adoption Date</dt>
                      <dd className="fw-bold mb-0">{formatDate(planDetail.adoptionDateUtc)}</dd>
                    </div>
                    <div className="col-6 col-md-3">
                      <dt className="kpi-label">Expiration Date</dt>
                      <dd className="fw-bold mb-0">{formatDate(planDetail.expirationDateUtc)}</dd>
                    </div>
                    <div className="col-6 col-md-3">
                      <dt className="kpi-label">Composite Score</dt>
                      <dd className="fw-bold mb-0">
                        {planDetail.countyRiskScore.toFixed(1)} ({planDetail.countyRiskRating})
                      </dd>
                    </div>
                    <div className="col-6 col-md-3">
                      <dt className="kpi-label">Primary Hazard</dt>
                      <dd className="fw-bold mb-0">{planDetail.primaryHazard}</dd>
                    </div>
                    <div className="col-12 col-md-6">
                      <dt className="kpi-label">Coordinator</dt>
                      <dd className="fw-semibold mb-0">{planDetail.planCoordinator}</dd>
                    </div>
                    <div className="col-12 col-md-6">
                      <dt className="kpi-label">Last Updated</dt>
                      <dd className="muted small mb-0">
                        {formatUtcStamp(planDetail.updatedAtUtc)} by {planDetail.updatedByEmail}
                      </dd>
                    </div>
                  </dl>

                  <div className="mb-3">
                    <h4 className="h6 fw-bold">Executive Planning Summary</h4>
                    <p className="mb-0">{planDetail.executiveSummary}</p>
                  </div>
                </>
              )}

              <hr />

              <div className="d-flex justify-content-between align-items-center mb-2">
                <h4 className="h6 fw-bold mb-0">
                  Linked Mitigation Actions ({planDetail.linkedMitigationActions.length})
                </h4>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                  onClick={() => onOpenTracker(planDetail.countyFips)}
                >
                  <Hammer size={14} aria-hidden="true" />
                  <span>Manage in Tracker</span>
                </button>
              </div>

              {planDetail.linkedMitigationActions.length === 0 ? (
                <p className="muted mb-0">
                  No mitigation projects linked to {planDetail.countyName} County yet. Add one in the Mitigation Tracker to link it to this plan.
                </p>
              ) : (
                <div className="table-scroll" tabIndex={0} aria-label="Linked mitigation actions table">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Code</th>
                        <th scope="col">Action Title</th>
                        <th scope="col">Hazard</th>
                        <th scope="col">Status</th>
                        <th scope="col">Est. Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {planDetail.linkedMitigationActions.map((a) => (
                        <tr key={a.id}>
                          <td><strong>{a.projectCode}</strong></td>
                          <td>{a.title}</td>
                          <td>{a.hazardType}</td>
                          <td>{a.status} ({a.percentComplete}%)</td>
                          <td>{formatUsd(a.estimatedCostUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </div>

          <div className="col-12 col-lg-5">
            <article className="card shadow-sm border-0 p-3">
              <h3 className="h5 fw-bold mb-1">Hazard Profile Sections</h3>
              <p className="muted small mb-3">
                Automatically populated from {planDetail.countyName} County's FEMA National Risk Index profile and included in the exported Word document.
              </p>
              <div className="hazard-list">
                {planDetail.hazardSections.map((h) => {
                  const tier = getRiskTier(h.riskScore);
                  return (
                    <div key={h.id} className="hazard-row">
                      <div className="hazard-row-top">
                        <strong>{h.hazardType}</strong>
                        <span>
                          <strong>{h.riskScore.toFixed(1)}</strong> | {h.riskRating}
                        </span>
                      </div>
                      <div className="progress-track" aria-hidden="true">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.min(100, h.riskScore)}%`, backgroundColor: tier.fill }}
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
            </article>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={leaveOpen}
        title="Leave unsaved plan edits?"
        body="You have unsaved county plan changes. Leave this county without saving?"
        confirmLabel="Discard changes"
        onCancel={() => {
          setLeaveOpen(false);
          setPendingFips(null);
        }}
        onConfirm={() => {
          setLeaveOpen(false);
          setEditing(false);
          if (pendingFips) setSelectedFips(pendingFips);
          setPendingFips(null);
        }}
      />
    </section>
  );
}
