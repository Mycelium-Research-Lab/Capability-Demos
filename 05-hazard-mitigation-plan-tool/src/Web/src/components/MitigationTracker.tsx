import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, FileSpreadsheet, X } from 'lucide-react';
import { api, downloadExportFile } from '../api/client';
import {
  CountySummary,
  FUNDING_PROGRAMS,
  HAZARD_OPTIONS,
  MitigationProject,
  PROJECT_STATUSES,
  UserRole
} from '../types';
import { formatDate, formatUsd, operatorError } from '../utils/formatters';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';

interface MitigationTrackerProps {
  counties: CountySummary[];
  role: UserRole;
  initialCountyFips?: string;
  onNotify: (msg: string) => void;
  onDataChanged: () => void;
}

interface ProjectFormState {
  countyFips: string;
  title: string;
  description: string;
  hazardType: string;
  fundingProgram: string;
  status: string;
  estimatedCostUsd: number;
  federalShareUsd: number;
  benefitCostRatio: number;
  percentComplete: number;
  leadAgency: string;
  targetCompletionDateUtc: string;
}

export function MitigationTracker({
  counties,
  role,
  initialCountyFips,
  onNotify,
  onDataChanged
}: MitigationTrackerProps) {
  const [projects, setProjects] = useState<MitigationProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [programFilter, setProgramFilter] = useState('All');
  const [countyFilter, setCountyFilter] = useState(initialCountyFips || '');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState<ProjectFormState>({
    countyFips: initialCountyFips || counties[0]?.fips || '37183',
    title: '',
    description: '',
    hazardType: 'Riverine Flooding',
    fundingProgram: 'BRIC',
    status: 'Proposed',
    estimatedCostUsd: 2500000,
    federalShareUsd: 1875000,
    benefitCostRatio: 2.2,
    percentComplete: 0,
    leadAgency: '',
    targetCompletionDateUtc: '2028-06-30'
  });

  const canCreateOrEdit = role === 'Analyst' || role === 'Admin';
  const canDelete = role === 'Admin';
  const [deleteTarget, setDeleteTarget] = useState<MitigationProject | null>(null);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await api.getProjects({
        countyFips: countyFilter || undefined,
        status: statusFilter,
        program: programFilter,
        search: search || undefined
      });
      setProjects(data);
    } catch (err) {
      onNotify(operatorError('MIT', err instanceof Error ? err.message : 'Failed to load mitigation projects').text);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, programFilter, countyFilter]);

  useEffect(() => {
    if (!modalOpen) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [modalOpen]);

  const rememberTrigger = () => {
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };

  const openCreateModal = () => {
    rememberTrigger();
    setEditingId(null);
    setFormError(null);
    setForm({
      countyFips: countyFilter || counties[0]?.fips || '37183',
      title: '',
      description: '',
      hazardType: 'Riverine Flooding',
      fundingProgram: 'BRIC',
      status: 'Proposed',
      estimatedCostUsd: 2500000,
      federalShareUsd: 1875000,
      benefitCostRatio: 2.2,
      percentComplete: 0,
      leadAgency: '',
      targetCompletionDateUtc: '2028-06-30'
    });
    setModalOpen(true);
  };

  const openEditModal = (p: MitigationProject) => {
    rememberTrigger();
    setEditingId(p.id);
    setFormError(null);
    setForm({
      countyFips: p.countyFips,
      title: p.title,
      description: p.description,
      hazardType: p.hazardType,
      fundingProgram: p.fundingProgram,
      status: p.status,
      estimatedCostUsd: p.estimatedCostUsd,
      federalShareUsd: p.federalShareUsd,
      benefitCostRatio: p.benefitCostRatio,
      percentComplete: p.percentComplete,
      leadAgency: p.leadAgency,
      targetCompletionDateUtc: p.targetCompletionDateUtc ? p.targetCompletionDateUtc.slice(0, 10) : ''
    });
    setModalOpen(true);
  };

  useLayoutEffect(() => {
    if (!modalOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );

    focusable()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setModalOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && dialog.contains(active);
      if (!inside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      triggerRef.current?.focus();
    };
  }, [modalOpen]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const targetIso = form.targetCompletionDateUtc
        ? new Date(form.targetCompletionDateUtc).toISOString()
        : null;

      if (editingId) {
        await api.updateProject(editingId, {
          title: form.title,
          description: form.description,
          hazardType: form.hazardType,
          fundingProgram: form.fundingProgram,
          status: form.status,
          estimatedCostUsd: Number(form.estimatedCostUsd),
          federalShareUsd: Number(form.federalShareUsd),
          benefitCostRatio: Number(form.benefitCostRatio),
          percentComplete: Number(form.percentComplete),
          leadAgency: form.leadAgency,
          targetCompletionDateUtc: targetIso
        });
        onNotify(`Updated mitigation project "${form.title}".`);
      } else {
        await api.createProject({
          countyFips: form.countyFips,
          title: form.title,
          description: form.description,
          hazardType: form.hazardType,
          fundingProgram: form.fundingProgram,
          status: form.status,
          estimatedCostUsd: Number(form.estimatedCostUsd),
          federalShareUsd: Number(form.federalShareUsd),
          benefitCostRatio: Number(form.benefitCostRatio),
          percentComplete: Number(form.percentComplete),
          leadAgency: form.leadAgency,
          targetCompletionDateUtc: targetIso
        });
        onNotify(`Created mitigation project "${form.title}".`);
      }
      setModalOpen(false);
      await loadProjects();
      onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (p: MitigationProject) => {
    setDeleteTarget(p);
  };

  const confirmDelete = async () => {
    const p = deleteTarget;
    setDeleteTarget(null);
    if (!p) return;
    try {
      await api.deleteProject(p.id);
      onNotify(`Deleted mitigation project ${p.projectCode}.`);
      await loadProjects();
      onDataChanged();
    } catch (err) {
      onNotify(operatorError('MIT', err instanceof Error ? err.message : 'Delete failed').text);
    }
  };

  const totalCost = projects.reduce((sum, p) => sum + p.estimatedCostUsd, 0);
  const avgBcr = projects.length
    ? projects.reduce((sum, p) => sum + p.benefitCostRatio, 0) / projects.length
    : 0;

  return (
    <section aria-labelledby="tracker-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="tracker-heading">Hazard Mitigation Project Tracker</h2>
          <p className="muted">
            {projects.length} projects • Portfolio value {formatUsd(totalCost)} • Average BCR {avgBcr.toFixed(2)}
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              void downloadExportFile('/api/exports/projects.csv', 'nc-mitigation-projects.csv')
                .then(() => onNotify('Exported mitigation projects CSV.'))
                .catch((err) => onNotify(err instanceof Error ? err.message : 'Export failed'))
            }
          >
            <FileSpreadsheet size={16} aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          {canCreateOrEdit && (
            <button type="button" className="btn-primary" onClick={openCreateModal}>
              <Plus size={16} aria-hidden="true" />
              <span>New Mitigation Project</span>
            </button>
          )}
        </div>
      </div>

      <div className="filter-bar">
        <label className="filter-field">
          <span>Search</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadProjects()}
            placeholder="Code, title, county, agency…"
          />
        </label>

        <label className="filter-field">
          <span>County</span>
          <select value={countyFilter} onChange={(e) => setCountyFilter(e.target.value)}>
            <option value="">All 100 NC Counties</option>
            {counties.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name} ({c.fips})
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Program</span>
          <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}>
            <option value="All">All Programs</option>
            {FUNDING_PROGRAMS.map((prog) => (
              <option key={prog} value={prog}>
                {prog}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {PROJECT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <button type="button" className="btn-secondary" onClick={() => void loadProjects()}>
          Apply
        </button>
      </div>

      {!canCreateOrEdit && (
        <div className="alert-banner info" role="note">
          You are signed in as <strong>Viewer</strong>. Creating or editing mitigation projects requires Analyst or Admin permissions.
        </div>
      )}

      <div className="table-card">
        {loading ? (
          <div className="table-card" role="status">
            <span className="skeleton-line" />
            <span className="skeleton-line" />
            <p className="loading-msg">Loading mitigation projects…</p>
          </div>
        ) : projects.length === 0 ? (
          <EmptyState
            title="No mitigation projects match these filters"
            body="Search, county, program, or status filters returned 0 rows."
            actionLabel="Reset filters"
            onAction={() => {
              setSearch('');
              setCountyFilter('');
              setProgramFilter('All');
              setStatusFilter('All');
            }}
          />
        ) : (
          <div className="table-scroll" tabIndex={0} aria-label="Mitigation project table">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Project & Lead Agency</th>
                  <th scope="col">County</th>
                  <th scope="col">Hazard</th>
                  <th scope="col">Program</th>
                  <th scope="col">Status</th>
                  <th scope="col">Est. Cost / Fed Share</th>
                  <th scope="col">BCR</th>
                  <th scope="col">Target</th>
                  {(canCreateOrEdit || canDelete) && <th scope="col">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.projectCode}</strong>
                    </td>
                    <td>
                      <div className="project-title-cell">
                        <strong>{p.title}</strong>
                        <span className="muted small">{p.leadAgency}</span>
                      </div>
                    </td>
                    <td>{p.countyName}</td>
                    <td>{p.hazardType}</td>
                    <td>
                      <span className="dr-badge">{p.fundingProgram}</span>
                    </td>
                    <td>
                      <span className="status-chip">
                        {p.status} ({p.percentComplete}%)
                      </span>
                    </td>
                    <td>
                      <strong>{formatUsd(p.estimatedCostUsd)}</strong>
                      <div className="muted small">Fed: {formatUsd(p.federalShareUsd)}</div>
                    </td>
                    <td>{p.benefitCostRatio.toFixed(2)}</td>
                    <td>{formatDate(p.targetCompletionDateUtc)}</td>
                    {(canCreateOrEdit || canDelete) && (
                      <td>
                        <div className="action-row">
                          {canCreateOrEdit && (
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openEditModal(p)}
                              aria-label={`Edit ${p.projectCode}`}
                              title="Edit project"
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => void handleDelete(p)}
                              aria-label={`Delete ${p.projectCode}`}
                              title="Delete project (Admin)"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          ref={dialogRef}
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="project-modal-title">
                {editingId ? 'Edit Mitigation Project' : 'New Hazard Mitigation Project'}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {formError && (
              <div className="alert-banner error" role="alert">
                {formError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="modal-form">
              <div className="form-grid">
                <label>
                  <span>NC County</span>
                  <select
                    value={form.countyFips}
                    disabled={Boolean(editingId)}
                    onChange={(e) => setForm({ ...form, countyFips: e.target.value })}
                    required
                  >
                    {counties.map((c) => (
                      <option key={c.fips} value={c.fips}>
                        {c.name} ({c.fips})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Funding Program</span>
                  <select
                    value={form.fundingProgram}
                    onChange={(e) => setForm({ ...form, fundingProgram: e.target.value })}
                    required
                  >
                    {FUNDING_PROGRAMS.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="span-2">
                  <span>Project Title</span>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    maxLength={180}
                    placeholder="e.g., Neuse River Floodwall & Pump Retrofit"
                  />
                </label>

                <label className="span-2">
                  <span>Scope & Description</span>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                    maxLength={1000}
                  />
                </label>

                <label>
                  <span>Target Hazard</span>
                  <select
                    value={form.hazardType}
                    onChange={(e) => setForm({ ...form, hazardType: e.target.value })}
                  >
                    {HAZARD_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Estimated Cost (USD)</span>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={form.estimatedCostUsd}
                    onChange={(e) => setForm({ ...form, estimatedCostUsd: Number(e.target.value) })}
                    required
                  />
                </label>

                <label>
                  <span>Federal Share (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={form.federalShareUsd}
                    onChange={(e) => setForm({ ...form, federalShareUsd: Number(e.target.value) })}
                    required
                  />
                </label>

                <label>
                  <span>Benefit-Cost Ratio (BCR)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={50}
                    step={0.05}
                    value={form.benefitCostRatio}
                    onChange={(e) => setForm({ ...form, benefitCostRatio: Number(e.target.value) })}
                    required
                  />
                </label>

                <label>
                  <span>Percent Complete (0–100)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.percentComplete}
                    onChange={(e) => setForm({ ...form, percentComplete: Number(e.target.value) })}
                    required
                  />
                </label>

                <label>
                  <span>Lead Agency</span>
                  <input
                    type="text"
                    value={form.leadAgency}
                    onChange={(e) => setForm({ ...form, leadAgency: e.target.value })}
                    required
                    maxLength={120}
                    placeholder="e.g., Craven County Emergency Management"
                  />
                </label>

                <label>
                  <span>Target Completion Date</span>
                  <input
                    type="date"
                    value={form.targetCompletionDateUtc}
                    onChange={(e) => setForm({ ...form, targetCompletionDateUtc: e.target.value })}
                  />
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete mitigation project?"
        body={
          deleteTarget
            ? `Delete "${deleteTarget.title}" (${deleteTarget.projectCode})? This cannot be undone in the demo snapshot.`
            : ''
        }
        confirmLabel="Delete project"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}
