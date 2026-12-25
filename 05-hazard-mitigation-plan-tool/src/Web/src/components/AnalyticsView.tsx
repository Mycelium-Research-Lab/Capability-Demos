import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { api } from '../api/client';
import { StatewideAnalytics } from '../types';
import { formatNumber, formatUsd, getRiskTier } from '../utils/formatters';

interface AnalyticsViewProps {
  onInspectCounty: (fips: string) => void;
  onNotify: (msg: string) => void;
}

export function AnalyticsView({ onInspectCounty, onNotify }: AnalyticsViewProps) {
  const [analytics, setAnalytics] = useState<StatewideAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getStatewideAnalytics()
      .then((data) => {
        if (!cancelled) setAnalytics(data);
      })
      .catch((err) => {
        if (!cancelled) onNotify(err instanceof Error ? err.message : 'Unable to load analytics');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onNotify]);

  if (loading || !analytics) {
    return (
      <section aria-labelledby="analytics-heading" className="panel-stack">
        <h2 id="analytics-heading">Statewide Risk & Disaster Analytics</h2>
        <p className="loading-msg" role="status">Computing statewide North Carolina analytics…</p>
      </section>
    );
  }

  const maxYearlyCount = Math.max(1, ...analytics.disastersByYear.map((y) => y.declarationCount));
  const maxIncidentCount = Math.max(1, ...analytics.topIncidentTypes.map((i) => i.declarationCount));
  const maxProgramCost = Math.max(1, ...analytics.mitigationByProgram.map((p) => p.totalCostUsd));

  return (
    <section aria-labelledby="analytics-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="analytics-heading">Statewide Risk, Disaster & Mitigation Analytics</h2>
          <p className="muted">
            Regional FEMA NRI breakdown across Coastal Plain, Piedmont, and Mountains alongside OpenFEMA declaration trends.
          </p>
        </div>
      </div>

      {/* Regional Risk Cards */}
      <div className="analytics-region-grid">
        {analytics.regions.map((r) => {
          const tier = getRiskTier(r.avgRiskScore);
          return (
            <article key={r.region} className="analytics-card">
              <div className="analytics-card-head">
                <div>
                  <p className="eyebrow">{r.countyCount} Counties</p>
                  <h3>{r.region}</h3>
                </div>
                <span
                  className="risk-badge"
                  style={{ backgroundColor: tier.badgeBg, color: tier.badgeText, borderColor: tier.border }}
                >
                  Avg {r.avgRiskScore.toFixed(1)}
                </span>
              </div>
              <dl className="compare-metrics">
                <div>
                  <dt>Population</dt>
                  <dd>{formatNumber(r.totalPopulation)}</dd>
                </div>
                <div>
                  <dt>Expected Annual Loss</dt>
                  <dd>{formatUsd(r.totalExpectedAnnualLossUsd)}</dd>
                </div>
                <div>
                  <dt>FEMA Declarations</dt>
                  <dd>{formatNumber(r.totalDisasters)}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>

      <div className="analytics-two-col">
        {/* Top 10 Highest-Risk Counties */}
        <article className="analytics-card">
          <div className="card-title-row">
            <BarChart3 size={18} aria-hidden="true" />
            <h3>Top 10 Highest-Risk NC Counties</h3>
          </div>
          <p className="muted small">Click any county to inspect its hazards, disaster history, and PDF export.</p>
          <div className="bar-chart-list">
            {analytics.topRiskCounties.map((c, idx) => {
              const tier = getRiskTier(c.riskScore);
              return (
                <button
                  key={c.fips}
                  type="button"
                  className="chart-bar-btn"
                  onClick={() => onInspectCounty(c.fips)}
                  aria-label={`${c.name} County, rank ${idx + 1}, Risk Score ${c.riskScore.toFixed(1)}, ${c.primaryHazard}`}
                >
                  <div className="chart-bar-meta">
                    <span>
                      <strong>#{idx + 1} {c.name}</strong> <span className="muted small">({c.region})</span>
                    </span>
                    <span>
                      <strong>{c.riskScore.toFixed(1)}</strong> · {c.primaryHazard}
                    </span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, c.riskScore)}%`, backgroundColor: tier.fill }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </article>

        {/* Top Incident Types & Mitigation Portfolio by Program */}
        <div className="panel-stack">
          <article className="analytics-card">
            <div className="card-title-row">
              <TrendingUp size={18} aria-hidden="true" />
              <h3>OpenFEMA Declarations by Incident Type</h3>
            </div>
            <div className="bar-chart-list">
              {analytics.topIncidentTypes.map((inc) => (
                <div key={inc.incidentType} className="chart-static-row">
                  <div className="chart-bar-meta">
                    <strong>{inc.incidentType}</strong>
                    <span>
                      {formatNumber(inc.declarationCount)} county decl. • {formatUsd(inc.totalObligatedUsd)}
                    </span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(inc.declarationCount / maxIncidentCount) * 100}%`,
                        backgroundColor: 'var(--cyan)'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="analytics-card">
            <div className="card-title-row">
              <BarChart3 size={18} aria-hidden="true" />
              <h3>Mitigation Portfolio by Funding Program</h3>
            </div>
            <div className="bar-chart-list">
              {analytics.mitigationByProgram.map((prog) => (
                <div key={prog.fundingProgram} className="chart-static-row">
                  <div className="chart-bar-meta">
                    <strong>{prog.fundingProgram} ({prog.projectCount} proj.)</strong>
                    <span>
                      {formatUsd(prog.totalCostUsd)} • Avg BCR {prog.avgBenefitCostRatio.toFixed(2)}
                    </span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(prog.totalCostUsd / maxProgramCost) * 100}%`,
                        backgroundColor: 'var(--green)'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>

      {/* Disaster Declarations Timeline */}
      <article className="analytics-card">
        <div className="card-title-row">
          <TrendingUp size={18} aria-hidden="true" />
          <h3>FEMA County Disaster Declarations Timeline ({analytics.disastersByYear[0]?.year}-{analytics.disastersByYear[analytics.disastersByYear.length - 1]?.year})</h3>
        </div>
        <div className="timeline-scroll" tabIndex={0} aria-label="Yearly disaster declarations chart">
          <div className="timeline-bars">
            {analytics.disastersByYear.map((y) => {
              const pct = Math.max(8, Math.round((y.declarationCount / maxYearlyCount) * 100));
              return (
                <div key={y.year} className="timeline-col" title={`${y.year}: ${y.declarationCount} county declarations (${y.distinctDisasters} events, ${formatUsd(y.totalObligatedUsd)})`}>
                  <span className="timeline-count">{y.declarationCount}</span>
                  <div className="timeline-track" aria-hidden="true">
                    <div className="timeline-fill" style={{ height: `${pct}%` }} />
                  </div>
                  <span className="timeline-year">{y.year}</span>
                </div>
              );
            })}
          </div>
        </div>
      </article>
    </section>
  );
}
