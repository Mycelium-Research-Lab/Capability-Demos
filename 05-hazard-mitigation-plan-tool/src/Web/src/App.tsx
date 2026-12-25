import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Map as MapIcon,
  Table as TableIcon,
  Hammer,
  ClipboardList,
  ShieldCheck,
  FileSpreadsheet,
  FileText,
  LogOut,
  Shield,
  Users,
  GitCompare,
  BarChart3,
  BookOpen
} from 'lucide-react';
import { useAuth } from './auth/AuthContext';
import { api, downloadExportFile } from './api/client';
import {
  CountySummary,
  HAZARD_OPTIONS,
  MapMetric,
  NcCountyFeatureCollection,
  StatewideStats
} from './types';
import { formatNumber, formatUsd, operatorError } from './utils/formatters';
import { SignInScreen } from './components/SignInScreen';
import { ClassificationStrip } from './components/ClassificationStrip';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EmptyState } from './components/EmptyState';
import { NorthCarolinaMap } from './components/NorthCarolinaMap';
import { CountyTableView } from './components/CountyTableView';
import { CountyDetailDrawer } from './components/CountyDetailDrawer';
import { MitigationTracker } from './components/MitigationTracker';
import { AuditLogView } from './components/AuditLogView';
import { AdminRoleView } from './components/AdminRoleView';
import { CountyComparisonView } from './components/CountyComparisonView';
import { AnalyticsView } from './components/AnalyticsView';
import { CountyPlanView } from './components/CountyPlanView';
import { ThemeToggle } from './components/ThemeToggle';

type NavTab = 'explorer' | 'plan' | 'compare' | 'analytics' | 'projects' | 'audit' | 'admin';

export function App() {
  const { user, devPersonas, isLoading, devAuthEnabled, signInAsDevPersona, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>('explorer');
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const [geojson, setGeojson] = useState<NcCountyFeatureCollection | null>(null);
  const [counties, setCounties] = useState<CountySummary[]>([]);
  const [stats, setStats] = useState<StatewideStats | null>(null);
  const [selectedFips, setSelectedFips] = useState<string | null>(null);
  const [planFips, setPlanFips] = useState<string | undefined>(undefined);
  const [comparePrimaryFips, setComparePrimaryFips] = useState<string | undefined>(undefined);
  const [projectFilterFips, setProjectFilterFips] = useState<string | undefined>(undefined);

  const [regionFilter, setRegionFilter] = useState('All');
  const [metric, setMetric] = useState<MapMetric>('Composite');
  const [search, setSearch] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastSynced] = useState(() => new Date());
  const [idleOpen, setIdleOpen] = useState(false);

  const notify = useCallback((msg: string) => {
    setAnnouncement(msg);
  }, []);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL || '/'}data/nc-counties.geojson`)
      .then((r) => r.json())
      .then((data: NcCountyFeatureCollection) => setGeojson(data))
      .catch(() => notify(operatorError('MAP', 'Failed to load North Carolina county boundaries.').text));
  }, [notify]);

  const loadExplorerData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setLoadError(null);
    try {
      const [countyData, statsData] = await Promise.all([
        api.getCounties({
          hazard:
            metric !== 'Composite' &&
            metric !== 'SocialVulnerability' &&
            metric !== 'CommunityResilience'
              ? metric
              : undefined
        }),
        api.getStatewideStats()
      ]);
      setCounties(countyData);
      setStats(statsData);
    } catch (err) {
      const fail = operatorError('RISK', err instanceof Error ? err.message : 'Unable to load risk data');
      setLoadError(fail.text);
      notify(fail.text);
    } finally {
      setDataLoading(false);
    }
  }, [user, metric, notify]);

  useEffect(() => {
    void loadExplorerData();
  }, [loadExplorerData]);

  useEffect(() => {
    let timer = 0;
    const warn = () => setIdleOpen(true);
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(warn, 15 * 60 * 1000);
    };
    arm();
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, []);

  // Reset privileged tabs if user switches to a lower role
  useEffect(() => {
    if (!user) return;
    if (activeTab === 'admin' && user.role !== 'Admin') {
      setActiveTab('explorer');
    } else if (activeTab === 'audit' && user.role === 'Viewer') {
      setActiveTab('explorer');
    }
  }, [user, activeTab]);

  const filteredCounties = useMemo(() => {
    return counties.filter((c) => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return c.name.toLowerCase().includes(q) || c.fips.includes(q);
      }
      return true;
    });
  }, [counties, regionFilter, search]);

  if (isLoading && !user) {
    return (
      <div className="signin-shell">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <header className="command-bar">
          <div className="command-bar-brand">
            <span className="micro-label">MYC / NCEM · DEMO-05</span>
            <strong>Hazard Risk Explorer (Full Stack Demo)</strong>
            <p className="command-bar-class">
              <span className="class-mark">SIMULATED DATA</span>
              <span aria-hidden="true"> · </span>
              <span className="class-role">Capability Demo | Sign-in</span>
            </p>
          </div>
          <div className="command-bar-tools">
            <p className="sync-status">Offline-ready</p>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <p className="loading-msg" role="status">Initializing Hazard Risk Explorer (Full Stack Demo)…</p>
        </main>
        <div className="kpi-strip" aria-hidden="true">
          <div className="kpi-card skeleton-card">
            <span className="skeleton-line" />
            <span className="skeleton-line" />
          </div>
          <div className="kpi-card skeleton-card">
            <span className="skeleton-line" />
            <span className="skeleton-line" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const canViewAudit = user.role === 'Analyst' || user.role === 'Admin';
  const canViewAdmin = user.role === 'Admin';

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-badge" aria-hidden="true">
            <Shield size={20} />
          </div>
          <div>
            <span className="topbar-eyebrow">.NET 10, React 18, EF Core 10, SQL Server 2022</span>
            <h1 className="topbar-title">Hazard Risk Explorer (Full Stack Demo)</h1>
            {import.meta.env.VITE_STATIC_DEMO === 'true' && (
              <p className="muted">
                This published copy reads the public county seed in the browser. Word and PDF reports download from this page. SQL Server, Entra ID, and edits run on the local stack.
              </p>
            )}
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary sections">
          <button
            type="button"
            className={activeTab === 'explorer' ? 'nav-btn active' : 'nav-btn'}
            aria-current={activeTab === 'explorer' ? 'page' : undefined}
            onClick={() => setActiveTab('explorer')}
          >
            <MapIcon size={16} aria-hidden="true" />
            <span>100-County Risk Map</span>
          </button>

          <button
            type="button"
            className={activeTab === 'plan' ? 'nav-btn active' : 'nav-btn'}
            aria-current={activeTab === 'plan' ? 'page' : undefined}
            onClick={() => setActiveTab('plan')}
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>County Plan</span>
          </button>

          <button
            type="button"
            className={activeTab === 'compare' ? 'nav-btn active' : 'nav-btn'}
            aria-current={activeTab === 'compare' ? 'page' : undefined}
            onClick={() => setActiveTab('compare')}
          >
            <GitCompare size={16} aria-hidden="true" />
            <span>Compare Counties</span>
          </button>

          <button
            type="button"
            className={activeTab === 'analytics' ? 'nav-btn active' : 'nav-btn'}
            aria-current={activeTab === 'analytics' ? 'page' : undefined}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart3 size={16} aria-hidden="true" />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            className={activeTab === 'projects' ? 'nav-btn active' : 'nav-btn'}
            aria-current={activeTab === 'projects' ? 'page' : undefined}
            onClick={() => {
              setProjectFilterFips(undefined);
              setActiveTab('projects');
            }}
          >
            <Hammer size={16} aria-hidden="true" />
            <span>Mitigation Tracker</span>
          </button>

          {canViewAudit && (
            <button
              type="button"
              className={activeTab === 'audit' ? 'nav-btn active' : 'nav-btn'}
              aria-current={activeTab === 'audit' ? 'page' : undefined}
              onClick={() => setActiveTab('audit')}
            >
              <ClipboardList size={16} aria-hidden="true" />
              <span>Audit Log</span>
            </button>
          )}

          {canViewAdmin && (
            <button
              type="button"
              className={activeTab === 'admin' ? 'nav-btn active' : 'nav-btn'}
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              onClick={() => setActiveTab('admin')}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Role Admin</span>
            </button>
          )}
        </nav>

        <div className="topbar-user">
          <ThemeToggle />
          {devAuthEnabled && devPersonas.length > 0 && (
            <label className="persona-switcher" title="Switch development RBAC persona">
              <Users size={14} aria-hidden="true" />
              <span className="sr-only">Switch Role Persona</span>
              <select
                aria-label="Switch development role persona"
                value={user.email}
                onChange={(e) => {
                  const next = e.target.value;
                  void signInAsDevPersona(next).then(() =>
                    notify(`Switched session to ${next}.`)
                  );
                }}
              >
                {devPersonas.map((p) => (
                  <option key={p.id} value={p.email}>
                    {p.role}: {p.displayName}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="user-badge">
            <span className={`role-pill role-${user.role.toLowerCase()}`}>{user.role}</span>
            <span className="user-name">{user.displayName}</span>
          </div>

          <button
            type="button"
            className="icon-btn light"
            onClick={() => void signOut()}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <ClassificationStrip
        roleLabel={`${user.role} View`}
        operatorName={user.displayName}
        lastSynced={lastSynced}
      />

      {announcement && (
        <div className="toast-bar" role="status">
          <span>{announcement}</span>
          <button type="button" className="btn-link" onClick={() => setAnnouncement('')}>
            Dismiss
          </button>
        </div>
      )}

      {loadError && (
        <div className="error-banner" role="alert">
          <strong>Risk data did not load.</strong>
          <p>{loadError}</p>
        </div>
      )}

      <ConfirmDialog
        open={idleOpen}
        title="Simulated session idle"
        body="This simulated operator session has been idle for 15 minutes. Continue to stay signed in."
        confirmLabel="Continue working"
        onConfirm={() => setIdleOpen(false)}
        onCancel={() => setIdleOpen(false)}
      />

      <main id="main-content" className="main-container" tabIndex={-1}>
        {stats && (
          <section className="kpi-strip" aria-label="North Carolina Statewide Risk Summary">
            <div className="kpi-card">
              <span className="kpi-label">NC Counties Indexed</span>
              <strong className="kpi-value">{stats.totalCounties} / 100</strong>
              <span className="kpi-sub">Pop. {formatNumber(stats.totalPopulation)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Statewide Avg Risk Score</span>
              <strong className="kpi-value">{stats.averageRiskScore.toFixed(1)}</strong>
              <span className="kpi-sub">
                {stats.veryHighRiskCounties} Very High • {stats.relativelyHighRiskCounties} High
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Expected Annual Loss</span>
              <strong className="kpi-value">{formatUsd(stats.totalExpectedAnnualLossUsd)}</strong>
              <span className="kpi-sub">{formatNumber(stats.totalDisasterDeclarations)} FEMA Declarations</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Mitigation Portfolio</span>
              <strong className="kpi-value">{stats.totalMitigationProjects} Projects</strong>
              <span className="kpi-sub">{formatUsd(stats.totalMitigationFundingUsd)} total cost</span>
            </div>
          </section>
        )}

        {activeTab === 'explorer' && (
          <section aria-labelledby="explorer-heading" className="panel-stack">
            <div className="section-header-bar">
              <div>
                <h2 id="explorer-heading">North Carolina 100-County Hazard Risk Explorer</h2>
                <p className="muted">
                  Inspect FEMA National Risk Index scores, 10 hazard profiles, and historical FEMA disaster declarations.
                </p>
              </div>
              <div className="action-row">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    void downloadExportFile('/api/exports/counties.csv', 'nc-hazard-risk-100-counties.csv')
                      .then(() => notify('Exported 100-county risk summary CSV.'))
                      .catch((err) =>
                        notify(operatorError('CSV', err instanceof Error ? err.message : 'Export failed').text)
                      )
                  }
                >
                  <FileSpreadsheet size={16} aria-hidden="true" />
                  <span>Statewide CSV</span>
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    void downloadExportFile('/api/exports/statewide-report.pdf', 'nc-statewide-hazard-risk-report.pdf')
                      .then(() => notify('Generated statewide 100-county PDF report.'))
                      .catch((err) =>
                        notify(operatorError('PDF', err instanceof Error ? err.message : 'PDF export failed').text)
                      )
                  }
                >
                  <FileText size={16} aria-hidden="true" />
                  <span>Statewide PDF Report</span>
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <label className="filter-field">
                <span>Search County or FIPS</span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g., Wake, Dare, Buncombe, 37183…"
                />
              </label>

              <label className="filter-field">
                <span>NC Region</span>
                <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
                  <option value="All">All Regions (100 Counties)</option>
                  <option value="Coastal Plain">Coastal Plain</option>
                  <option value="Piedmont">Piedmont</option>
                  <option value="Mountains">Mountains</option>
                </select>
              </label>

              <label className="filter-field">
                <span>Risk Layer / Hazard</span>
                <select value={metric} onChange={(e) => setMetric(e.target.value as MapMetric)}>
                  <option value="Composite">FEMA NRI Composite Score</option>
                  <option value="SocialVulnerability">Social Vulnerability (SoVI)</option>
                  <option value="CommunityResilience">Community Resilience</option>
                  <optgroup label="Individual Hazards">
                    {HAZARD_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>

              <div className="view-toggle" role="group" aria-label="Display mode">
                <button
                  type="button"
                  className={viewMode === 'map' ? 'toggle-btn active' : 'toggle-btn'}
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                >
                  <MapIcon size={15} aria-hidden="true" />
                  <span>Map</span>
                </button>
                <button
                  type="button"
                  className={viewMode === 'table' ? 'toggle-btn active' : 'toggle-btn'}
                  aria-pressed={viewMode === 'table'}
                  onClick={() => setViewMode('table')}
                >
                  <TableIcon size={15} aria-hidden="true" />
                  <span>Table (Accessible)</span>
                </button>
              </div>
            </div>

            <div className={selectedFips ? 'explorer-split' : 'explorer-single'}>
              <div>
                {dataLoading && counties.length === 0 ? (
                  <div className="table-card" role="status" aria-label="Loading counties">
                    <span className="skeleton-line" />
                    <span className="skeleton-line" />
                    <span className="skeleton-line" />
                    <p className="loading-msg">Loading 100 North Carolina counties…</p>
                  </div>
                ) : filteredCounties.length === 0 ? (
                  <EmptyState
                    title="No counties match these filters"
                    body="Search and region filters returned 0 of 100 North Carolina counties."
                    actionLabel="Reset filters"
                    onAction={() => {
                      setSearch('');
                      setRegionFilter('All');
                      notify('Filters reset. Showing all 100 counties.');
                    }}
                  />
                ) : viewMode === 'map' ? (
                  <NorthCarolinaMap
                    geojson={geojson}
                    counties={filteredCounties}
                    allCountiesCount={counties.length}
                    selectedFips={selectedFips}
                    metric={metric}
                    onSelectCounty={(fips) => {
                      setSelectedFips(fips);
                      const found = counties.find((c) => c.fips === fips);
                      if (found) notify(`Selected ${found.name} County (Risk Score ${found.riskScore.toFixed(1)}).`);
                    }}
                  />
                ) : (
                  <CountyTableView
                    counties={filteredCounties}
                    selectedFips={selectedFips}
                    metric={metric}
                    onSelectCounty={(fips) => {
                      setSelectedFips(fips);
                      const found = counties.find((c) => c.fips === fips);
                      if (found) notify(`Selected ${found.name} County (Risk Score ${found.riskScore.toFixed(1)}).`);
                    }}
                  />
                )}
              </div>

              {selectedFips && (
                <CountyDetailDrawer
                  fips={selectedFips}
                  onClose={() => setSelectedFips(null)}
                  onNotify={notify}
                  onNavigateToProjects={(fips) => {
                    setProjectFilterFips(fips);
                    setActiveTab('projects');
                  }}
                  onCompareCounty={(fips) => {
                    setComparePrimaryFips(fips);
                    setActiveTab('compare');
                  }}
                  onOpenCountyPlan={(fips) => {
                    setPlanFips(fips);
                    setActiveTab('plan');
                  }}
                />
              )}
            </div>
          </section>
        )}

        {activeTab === 'plan' && (
          <CountyPlanView
            role={user.role}
            initialFips={planFips}
            onNotify={notify}
            onOpenTracker={(fips) => {
              setProjectFilterFips(fips);
              setActiveTab('projects');
            }}
          />
        )}

        {activeTab === 'compare' && (
          <CountyComparisonView
            counties={counties}
            initialPrimaryFips={comparePrimaryFips}
            onInspectCounty={(fips) => {
              setSelectedFips(fips);
              setActiveTab('explorer');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            onInspectCounty={(fips) => {
              setSelectedFips(fips);
              setActiveTab('explorer');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'projects' && (
          <MitigationTracker
            counties={counties}
            role={user.role}
            initialCountyFips={projectFilterFips}
            onNotify={notify}
            onDataChanged={() => void loadExplorerData()}
          />
        )}

        {activeTab === 'audit' && canViewAudit && <AuditLogView onNotify={notify} />}

        {activeTab === 'admin' && canViewAdmin && <AdminRoleView onNotify={notify} />}
      </main>

      <footer className="app-footer">
        <p className="mb-0">
          <strong>Capability demo.</strong>{' '}
          <span className="muted">
            Built for Section 508, the NC Digital Accessibility and Usability Standard, and WCAG 2.1 AA.
          </span>
        </p>
      </footer>
    </div>
  );
}

export default App;
