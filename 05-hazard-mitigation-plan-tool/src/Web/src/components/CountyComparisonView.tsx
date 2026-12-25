import { useEffect, useState } from 'react';
import { GitCompare, ArrowRightLeft } from 'lucide-react';
import { api } from '../api/client';
import { CountyDetail, CountySummary, HAZARD_OPTIONS } from '../types';
import { formatNumber, formatUsd, getRiskTier } from '../utils/formatters';

interface CountyComparisonViewProps {
  counties: CountySummary[];
  initialPrimaryFips?: string;
  onInspectCounty: (fips: string) => void;
  onNotify: (msg: string) => void;
}

const SERIES_COLORS = ['var(--accent)', 'var(--orange)', 'var(--green)'];

export function CountyComparisonView({
  counties,
  initialPrimaryFips,
  onInspectCounty,
  onNotify
}: CountyComparisonViewProps) {
  const [fipsA, setFipsA] = useState(initialPrimaryFips || '37055'); // Dare (Coastal)
  const [fipsB, setFipsB] = useState('37021'); // Buncombe (Mountains)
  const [fipsC, setFipsC] = useState('37183'); // Wake (Piedmont)
  const [details, setDetails] = useState<CountyDetail[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!initialPrimaryFips) return;
    setFipsA(initialPrimaryFips);
    setFipsB((curB) => (curB === initialPrimaryFips ? (initialPrimaryFips === '37055' ? '37021' : '37055') : curB));
    setFipsC((curC) => (curC === initialPrimaryFips ? (initialPrimaryFips === '37129' ? '37183' : '37129') : curC));
  }, [initialPrimaryFips]);

  useEffect(() => {
    const selected = [fipsA, fipsB, fipsC].filter(Boolean);
    const unique = Array.from(new Set(selected));
    if (unique.length === 0) return;

    let cancelled = false;
    setLoading(true);
    api
      .compareCounties(unique)
      .then((data) => {
        if (!cancelled) setDetails(data);
      })
      .catch((err) => {
        if (!cancelled) onNotify(err instanceof Error ? err.message : 'Unable to compare counties');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fipsA, fipsB, fipsC, onNotify]);

  const swapFirstTwo = () => {
    setFipsA(fipsB);
    setFipsB(fipsA);
  };

  return (
    <section aria-labelledby="compare-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="compare-heading">Side-by-Side County Risk Comparison</h2>
          <p className="muted">
            Compare FEMA risk scores, Expected Annual Loss, resilience, disaster history, and all 10 hazards across up to 3 NC counties.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={swapFirstTwo}>
          <ArrowRightLeft size={15} aria-hidden="true" />
          <span>Swap County A & B</span>
        </button>
      </div>

      <div className="filter-bar">
        <label className="filter-field">
          <span>County A (Cyan)</span>
          <select className="compare-select" value={fipsA} onChange={(e) => setFipsA(e.target.value)}>
            {counties.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name} ({c.region}) - {c.riskScore.toFixed(1)}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>County B (Orange)</span>
          <select className="compare-select" value={fipsB} onChange={(e) => setFipsB(e.target.value)}>
            {counties.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name} ({c.region}) - {c.riskScore.toFixed(1)}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>County C (Nominal Green - Optional)</span>
          <select className="compare-select" value={fipsC} onChange={(e) => setFipsC(e.target.value)}>
            <option value="">None (Compare 2 Counties)</option>
            {counties.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name} ({c.region}) - {c.riskScore.toFixed(1)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && details.length === 0 ? (
        <p className="loading-msg" role="status">Loading county comparison…</p>
      ) : (
        <>
          <div className="compare-summary-grid">
            {details.map((county, idx) => {
              const tier = getRiskTier(county.riskScore);
              return (
                <article
                  key={county.fips}
                  className="compare-card"
                  style={{ borderTopColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                >
                  <div className="compare-card-head">
                    <div>
                      <p className="eyebrow">FIPS {county.fips} • {county.region}</p>
                      <h3>{county.name} County</h3>
                    </div>
                    <span
                      className="risk-badge"
                      style={{ backgroundColor: tier.badgeBg, color: tier.badgeText, borderColor: tier.border }}
                    >
                      {county.riskScore.toFixed(1)} · {county.riskRating}
                    </span>
                  </div>

                  <dl className="compare-metrics">
                    <div>
                      <dt>Expected Annual Loss</dt>
                      <dd>{formatUsd(county.expectedAnnualLossUsd)}</dd>
                    </div>
                    <div>
                      <dt>Primary Hazard</dt>
                      <dd>{county.primaryHazard}</dd>
                    </div>
                    <div>
                      <dt>Social Vulnerability</dt>
                      <dd>{county.socialVulnerability.toFixed(1)} / 100</dd>
                    </div>
                    <div>
                      <dt>Community Resilience</dt>
                      <dd>{county.communityResilience.toFixed(1)} / 100</dd>
                    </div>
                    <div>
                      <dt>Population</dt>
                      <dd>{formatNumber(county.population)}</dd>
                    </div>
                    <div>
                      <dt>FEMA Disasters / Projects</dt>
                      <dd>{county.disasters.length} decl. / {county.mitigationProjects.length} proj.</dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    className="btn-secondary full-width"
                    onClick={() => onInspectCounty(county.fips)}
                  >
                    <GitCompare size={15} aria-hidden="true" />
                    <span>Open Full {county.name} Profile</span>
                  </button>
                </article>
              );
            })}
          </div>

          <div className="table-card">
            <div className="card-subhead">
              <h3>10-Hazard Risk Score Matrix</h3>
              <div className="legend-swatches">
                {details.map((c, idx) => (
                  <span key={c.fips} className="legend-item">
                    <span className="swatch" style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }} aria-hidden="true" />
                    <strong>{c.name}</strong>
                  </span>
                ))}
              </div>
            </div>
            <div className="table-scroll" tabIndex={0} aria-label="Hazard comparison table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">FEMA Hazard</th>
                    {details.map((c) => (
                      <th key={c.fips} scope="col">{c.name} Score & EAL</th>
                    ))}
                    <th scope="col">Visual Comparison (0-100)</th>
                  </tr>
                </thead>
                <tbody>
                  {HAZARD_OPTIONS.map((hazard) => (
                    <tr key={hazard}>
                      <td><strong>{hazard}</strong></td>
                      {details.map((c) => {
                        const h = c.hazards.find((item) => item.hazardType === hazard);
                        const score = h?.riskScore ?? 0;
                        return (
                          <td key={`${c.fips}-${hazard}`}>
                            <strong>{score.toFixed(1)}</strong>{' '}
                            <span className="muted small">({formatUsd(h?.expectedAnnualLossUsd ?? 0)})</span>
                          </td>
                        );
                      })}
                      <td>
                        <div className="compare-bar-stack" aria-hidden="true">
                          {details.map((c, idx) => {
                            const h = c.hazards.find((item) => item.hazardType === hazard);
                            const score = h?.riskScore ?? 0;
                            return (
                              <div key={`${c.fips}-bar-${hazard}`} className="compare-bar-row">
                                <div
                                  className="compare-bar-fill"
                                  style={{
                                    width: `${Math.min(100, score)}%`,
                                    backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length]
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
