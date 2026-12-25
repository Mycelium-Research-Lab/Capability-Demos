import { useEffect, useState } from 'react';
import { FileSpreadsheet, RefreshCw } from 'lucide-react';
import { api, downloadExportFile } from '../api/client';
import { AuditLogEntry } from '../types';

interface AuditLogViewProps {
  onNotify: (msg: string) => void;
}

const ACTION_OPTIONS = [
  'All',
  'UserSignedIn',
  'CountyPlanUpdated',
  'WordPlanExported',
  'MitigationProjectCreated',
  'MitigationProjectUpdated',
  'MitigationProjectDeleted',
  'CsvExported',
  'PdfExported',
  'UserRoleCreated',
  'UserRoleUpdated',
  'DatabaseSeeded'
];

export function AuditLogView({ onNotify }: AuditLogViewProps) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('All');
  const [search, setSearch] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await api.getAuditLogs({
        action: actionFilter,
        search: search || undefined,
        limit: 200
      });
      setLogs(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionFilter]);

  return (
    <section aria-labelledby="audit-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="audit-heading">Append-Only Audit Log</h2>
          <p className="muted">
            Tracks authentication events, county plan edits, mitigation changes, role updates, and CSV/PDF/Word exports.
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn-secondary" onClick={() => void loadLogs()}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              void downloadExportFile('/api/exports/audit-logs.csv', 'nc-hazard-audit-log.csv')
                .then(() => onNotify('Exported audit log CSV.'))
                .catch((err) => onNotify(err instanceof Error ? err.message : 'Export failed'))
            }
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Export Audit CSV</span>
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <label className="filter-field">
          <span>Search Actor or Summary</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadLogs()}
            placeholder="Email, entity code, summary…"
          />
        </label>

        <label className="filter-field">
          <span>Action Type</span>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            {ACTION_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>

        <button type="button" className="btn-secondary" onClick={() => void loadLogs()}>
          Apply
        </button>
      </div>

      <div className="table-card">
        {loading ? (
          <p className="loading-msg" role="status">Loading audit entries…</p>
        ) : (
          <div className="table-scroll" tabIndex={0} aria-label="Audit log table">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Timestamp (UTC)</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Role</th>
                  <th scope="col">Action</th>
                  <th scope="col">Entity</th>
                  <th scope="col">Summary</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono small">{new Date(l.timestampUtc).toISOString().replace('T', ' ').slice(0, 16).replace('Z', '')} UTC</td>
                    <td>
                      <strong>{l.actorName}</strong>
                      <div className="muted small">{l.actorEmail}</div>
                    </td>
                    <td>
                      <span className={`role-pill role-${l.actorRole.toLowerCase()}`}>{l.actorRole}</span>
                    </td>
                    <td>
                      <span className="dr-badge">{l.action}</span>
                    </td>
                    <td className="mono small">
                      {l.entityType}: {l.entityId}
                    </td>
                    <td>{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
