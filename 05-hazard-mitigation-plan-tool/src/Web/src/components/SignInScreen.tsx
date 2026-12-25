import { Shield, Lock, UserCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ThemeToggle } from './ThemeToggle';
import { operatorError } from '../utils/formatters';

export function SignInScreen() {
  const {
    devPersonas,
    isLoading,
    error,
    entraConfigured,
    devAuthEnabled,
    signInWithMicrosoft,
    signInAsDevPersona
  } = useAuth();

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
      <main id="main-content" className="signin-card" aria-labelledby="signin-title" tabIndex={-1}>
        <div className="signin-brand">
          <div className="brand-crest" aria-hidden="true">
            <Shield size={28} />
          </div>
          <div>
            <p className="eyebrow">.NET 10, React 18, EF Core 10, SQL Server 2022</p>
            <h1 id="signin-title">Hazard Risk Explorer (Full Stack Demo)</h1>
          </div>
        </div>

        <p className="signin-subtitle">
          Statewide FEMA National Risk Index analytics, 100-county disaster declaration history,
          and mitigation project governance.
        </p>
        {import.meta.env.VITE_STATIC_DEMO === 'true' && (
          <p className="helper-text">
            This published copy reads the public county seed in the browser. Word and PDF reports download from this page. SQL Server, Entra ID, and edits run on the local stack.
          </p>
        )}

        {error && (
          <div className="alert-banner error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{operatorError('AUTH', error).text}</span>
          </div>
        )}

        <section className="signin-section" aria-label="Microsoft Entra ID Sign In">
          <button
            type="button"
            className="btn-microsoft"
            onClick={() => void signInWithMicrosoft()}
            disabled={isLoading}
          >
            <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true">
              <rect x="1" y="1" width="9" height="9" fill="#f25022" />
              <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
              <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
              <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
            </svg>
            <span>Sign in with Microsoft</span>
          </button>
          <p className="helper-text">
            {entraConfigured
              ? 'Microsoft Entra ID authentication is active for your organization.'
              : 'Microsoft Entra ID SSO ready - configure VITE_AZURE_CLIENT_ID & VITE_AZURE_TENANT_ID for live tenant login.'}
          </p>
        </section>

        {devAuthEnabled && devPersonas.length > 0 && (
          <section className="signin-section dev-personas" aria-labelledby="dev-persona-heading">
            <div className="section-divider">
              <Lock size={14} aria-hidden="true" />
              <h2 id="dev-persona-heading">Local Development Role Personas</h2>
            </div>
            <p className="helper-text">
              Development personas stand in for Microsoft Entra ID on this machine. Explore
              role-based permissions immediately in development mode:
            </p>
            <div className="persona-grid">
              {devPersonas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`persona-card role-${p.role.toLowerCase()}`}
                  onClick={() => void signInAsDevPersona(p.email)}
                  disabled={isLoading}
                >
                  <div className="persona-header">
                    <span className={`role-pill role-${p.role.toLowerCase()}`}>{p.role}</span>
                    <UserCheck size={16} aria-hidden="true" />
                  </div>
                  <strong>{p.displayName}</strong>
                  <span className="persona-email">{p.email}</span>
                  <span className="persona-desc">
                    {p.role === 'Viewer' && 'Read 100-county map, hazards, disaster history & export CSV/PDF.'}
                    {p.role === 'Analyst' && 'All Viewer access + create/update mitigation projects & inspect audit log.'}
                    {p.role === 'Admin' && 'Full governance: delete projects, manage user roles & export audit trails.'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <footer className="signin-footer">
          <strong>Capability demo.</strong>
        </footer>
      </main>
    </div>
  );
}
