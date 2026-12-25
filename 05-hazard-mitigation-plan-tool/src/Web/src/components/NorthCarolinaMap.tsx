import { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { CountySummary, MapMetric, NcCountyFeature, NcCountyFeatureCollection } from '../types';
import { formatUsd, getRiskTier, RISK_LEGEND_TIERS } from '../utils/formatters';

interface NorthCarolinaMapProps {
  geojson: NcCountyFeatureCollection | null;
  counties: CountySummary[];
  allCountiesCount: number;
  selectedFips: string | null;
  metric: MapMetric;
  onSelectCounty: (fips: string) => void;
}

const SVG_WIDTH = 960;
const SVG_HEIGHT = 410;

// North Carolina bounds: lng [-84.42, -75.40], lat [33.75, 36.65]
const MIN_LNG = -84.42;
const MAX_LNG = -75.35;
const MIN_LAT = 33.72;
const MAX_LAT = 36.68;

// Cosine correction at NC mid-latitude (~35.3 deg) for true geographic aspect ratio
const COS_LAT = Math.cos((35.3 * Math.PI) / 180);

function projectPoint(lng: number, lat: number): [number, number] {
  const xSpan = (MAX_LNG - MIN_LNG) * COS_LAT;
  const ySpan = MAX_LAT - MIN_LAT;
  const scale = Math.min((SVG_WIDTH - 36) / xSpan, (SVG_HEIGHT - 32) / ySpan);
  const offsetX = (SVG_WIDTH - xSpan * scale) / 2;
  const offsetY = (SVG_HEIGHT - ySpan * scale) / 2;

  const x = offsetX + (lng - MIN_LNG) * COS_LAT * scale;
  const y = offsetY + (MAX_LAT - lat) * scale;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function ringToPath(ring: number[][]): string {
  return ring
    .map((pt, idx) => {
      const [x, y] = projectPoint(pt[0], pt[1]);
      return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
    })
    .join(' ') + ' Z';
}

function geometryToSvgPath(geometry: NcCountyFeature['geometry']): string {
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates as number[][][];
    return rings.map(ringToPath).join(' ');
  }
  const polys = geometry.coordinates as number[][][][];
  return polys.map((poly) => poly.map(ringToPath).join(' ')).join(' ');
}

function computeFeatureCenter(geometry: NcCountyFeature['geometry']): [number, number] {
  const pts: number[][] = [];
  const walk = (arr: unknown) => {
    if (Array.isArray(arr) && typeof arr[0] === 'number') {
      pts.push(arr as number[]);
    } else if (Array.isArray(arr)) {
      for (const item of arr) walk(item);
    }
  };
  walk(geometry.coordinates);
  let sx = 0;
  let sy = 0;
  for (const [lng, lat] of pts) {
    const [x, y] = projectPoint(lng, lat);
    sx += x;
    sy += y;
  }
  return pts.length ? [sx / pts.length, sy / pts.length] : [SVG_WIDTH / 2, SVG_HEIGHT / 2];
}

export function getMetricScore(county: CountySummary, metric: MapMetric): number {
  if (metric === 'Composite') return county.riskScore;
  if (metric === 'SocialVulnerability') return county.socialVulnerability;
  if (metric === 'CommunityResilience') return county.communityResilience;
  return county.selectedHazardScore ?? county.riskScore;
}

export function NorthCarolinaMap({
  geojson,
  counties,
  selectedFips,
  metric,
  onSelectCounty
}: NorthCarolinaMapProps) {
  const [hoveredFips, setHoveredFips] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const countyLookup = useMemo(() => {
    const map = new Map<string, CountySummary>();
    for (const c of counties) {
      map.set(c.fips, c);
    }
    return map;
  }, [counties]);

  const projectedFeatures = useMemo(() => {
    if (!geojson) return [];
    return geojson.features.map((f) => ({
      fips: f.properties.fips,
      name: f.properties.name,
      d: geometryToSvgPath(f.geometry),
      center: computeFeatureCenter(f.geometry)
    }));
  }, [geojson]);

  const hoveredCounty = hoveredFips ? countyLookup.get(hoveredFips) : null;

  return (
    <div className="map-card">
      <div className="map-toolbar">
        <div className="map-legend" aria-label="Risk Score Color Legend">
          <span className="legend-title">
            {metric === 'Composite'
              ? 'FEMA NRI Composite Score'
              : metric === 'SocialVulnerability'
              ? 'Social Vulnerability Index'
              : metric === 'CommunityResilience'
              ? 'Community Resilience Score'
              : `${metric} Risk Score`}
          </span>
          <div className="legend-swatches">
            {RISK_LEGEND_TIERS.map((tier) => (
              <span key={tier.label} className="legend-item">
                <span className="swatch" style={{ backgroundColor: tier.color }} aria-hidden="true" />
                <span>
                  {tier.label} ({tier.range})
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="zoom-controls" role="group" aria-label="Map zoom controls">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in map"
            title="Zoom in"
          >
            <ZoomIn size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out map"
            title="Zoom out"
          >
            <ZoomOut size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom(1)}
            aria-label="Reset map zoom"
            title="Reset zoom"
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="map-viewport">
        {!geojson ? (
          <div className="map-loading" role="status">
            Loading 100 North Carolina county boundaries…
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="nc-svg-map"
            role="group"
            aria-label="Interactive choropleth map of all 100 North Carolina counties colored by FEMA hazard risk score. Use Tab to focus counties and Enter to open details."
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            <g>
              {projectedFeatures
                .slice()
                .sort((a, b) => Number(a.fips === selectedFips) - Number(b.fips === selectedFips) || Number(a.fips === hoveredFips) - Number(b.fips === hoveredFips))
                .map((feat) => {
                const county = countyLookup.get(feat.fips);
                const isFilteredOut = !county;
                const score = county ? getMetricScore(county, metric) : 0;
                const tier = getRiskTier(score);
                const isSelected = selectedFips === feat.fips;
                const isHovered = hoveredFips === feat.fips;

                const fill = isFilteredOut ? 'var(--map-muted)' : tier.fill;
                const stroke = isSelected
                  ? 'var(--map-select)'
                  : isHovered
                    ? 'var(--map-select-halo)'
                    : 'var(--map-stroke)';
                const strokeWidth = isSelected ? 2.8 : isHovered ? 1.8 : 0.85;

                return (
                  <path
                    key={feat.fips}
                    d={feat.d}
                    fill={fill}
                    fillOpacity={isFilteredOut ? 0.4 : 1}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    className={`county-path ${isSelected ? 'selected' : ''}`}
                    tabIndex={isFilteredOut ? -1 : 0}
                    role={isFilteredOut ? undefined : 'button'}
                    aria-pressed={isSelected}
                    aria-label={
                      county
                        ? `${county.name} County, ${county.region} region, score ${score.toFixed(1)} (${tier.label}), primary hazard ${county.primaryHazard}, ${county.disasterCount} FEMA declarations`
                        : `${feat.name} County (filtered out)`
                    }
                    onMouseEnter={() => !isFilteredOut && setHoveredFips(feat.fips)}
                    onMouseLeave={() => setHoveredFips((cur) => (cur === feat.fips ? null : cur))}
                    onFocus={() => !isFilteredOut && setHoveredFips(feat.fips)}
                    onBlur={() => setHoveredFips((cur) => (cur === feat.fips ? null : cur))}
                    onClick={() => !isFilteredOut && onSelectCounty(feat.fips)}
                    onKeyDown={(e) => {
                      if (!isFilteredOut && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onSelectCounty(feat.fips);
                      }
                    }}
                  />
                );
              })}

              {projectedFeatures
                .filter((feat) => feat.fips === selectedFips)
                .map((feat) => (
                  <path
                    key={`halo-${feat.fips}`}
                    d={feat.d}
                    fill="none"
                    stroke="var(--map-select-halo)"
                    strokeWidth={5}
                    pointerEvents="none"
                  />
                ))}

              {projectedFeatures.map((feat) => {
                const county = countyLookup.get(feat.fips);
                if (!county || county.activeProjectCount === 0) return null;
                return (
                  <circle
                    key={`dot-${feat.fips}`}
                    cx={feat.center[0]}
                    cy={feat.center[1]}
                    r={3.4}
                    fill="var(--panel)"
                    stroke="var(--map-select-halo)"
                    strokeWidth={1.6}
                    pointerEvents="none"
                  />
                );
              })}

              {projectedFeatures.map((feat) => {
                const isSelected = selectedFips === feat.fips;
                const isHovered = hoveredFips === feat.fips;
                if (!isSelected && !isHovered) return null;
                const county = countyLookup.get(feat.fips);
                const label = county?.name ?? feat.name;
                return (
                  <text
                    key={`label-${feat.fips}`}
                    className="county-label"
                    x={feat.center[0]}
                    y={feat.center[1] - 8}
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                );
              })}
            </g>
          </svg>
        )}

        {hoveredCounty && (
          <div className="map-tooltip" role="status" aria-live="off">
            <div className="tooltip-head">
              <strong>{hoveredCounty.name} County</strong>
              <span className="tooltip-fips">FIPS {hoveredCounty.fips}</span>
            </div>
            <div className="tooltip-grid">
              <span>Score: <strong>{getMetricScore(hoveredCounty, metric).toFixed(1)}</strong></span>
              <span>Rating: <strong>{hoveredCounty.riskRating}</strong></span>
              <span>Primary: <strong>{hoveredCounty.primaryHazard}</strong></span>
              <span>EAL: <strong>{formatUsd(hoveredCounty.expectedAnnualLossUsd)}</strong></span>
              <span>Disasters: <strong>{hoveredCounty.disasterCount}</strong></span>
              <span>Mitigation: <strong>{hoveredCounty.activeProjectCount} active</strong></span>
            </div>
          </div>
        )}
      </div>

      <p className="map-footnote">
        Showing <strong>{counties.length}</strong> of 100 North Carolina counties • White markers indicate counties with active mitigation projects • Click or press <kbd>Enter</kbd> on any county for hazard & disaster history.
      </p>
    </div>
  );
}
