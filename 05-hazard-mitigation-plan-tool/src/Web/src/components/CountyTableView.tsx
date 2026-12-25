import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { CountySummary, MapMetric } from '../types';
import { formatNumber, formatUsd, getRiskTier } from '../utils/formatters';
import { getMetricScore } from './NorthCarolinaMap';

interface CountyTableViewProps {
  counties: CountySummary[];
  selectedFips: string | null;
  metric: MapMetric;
  onSelectCounty: (fips: string) => void;
}

type SortKey = 'name' | 'region' | 'score' | 'eal' | 'population' | 'disasters';

export function CountyTableView({
  counties,
  selectedFips,
  metric,
  onSelectCounty
}: CountyTableViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortAsc, setSortAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...counties];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortKey === 'region') cmp = a.region.localeCompare(b.region);
      else if (sortKey === 'score') cmp = getMetricScore(a, metric) - getMetricScore(b, metric);
      else if (sortKey === 'eal') cmp = a.expectedAnnualLossUsd - b.expectedAnnualLossUsd;
      else if (sortKey === 'population') cmp = a.population - b.population;
      else if (sortKey === 'disasters') cmp = a.disasterCount - b.disasterCount;
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [counties, metric, sortAsc, sortKey]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'region');
    }
  };

  const renderSortBtn = (key: SortKey, label: string) => (
    <button
      type="button"
      className="th-sort-btn"
      onClick={() => toggleSort(key)}
      aria-label={`Sort by ${label} (${sortKey === key ? (sortAsc ? 'ascending' : 'descending') : 'unsorted'})`}
    >
      <span>{label}</span>
      <ArrowUpDown size={13} aria-hidden="true" />
    </button>
  );

  return (
    <div className="table-card">
      <div className="table-scroll" tabIndex={0} aria-label="County risk table">
        <table className="data-table">
          <caption className="sr-only">
            North Carolina 100 Counties Risk Assessment Table (accessible alternative to choropleth map)
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={sortKey === 'name' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('name', 'County (FIPS)')}
              </th>
              <th scope="col" aria-sort={sortKey === 'region' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('region', 'Region')}
              </th>
              <th scope="col" aria-sort={sortKey === 'score' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('score', metric === 'Composite' ? 'Risk Score' : `${metric} Score`)}
              </th>
              <th scope="col">Rating</th>
              <th scope="col">Primary Hazard</th>
              <th scope="col" aria-sort={sortKey === 'eal' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('eal', 'Expected Annual Loss')}
              </th>
              <th scope="col" aria-sort={sortKey === 'population' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('population', 'Population')}
              </th>
              <th scope="col" aria-sort={sortKey === 'disasters' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
                {renderSortBtn('disasters', 'Disasters')}
              </th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c) => {
              const score = getMetricScore(c, metric);
              const tier = getRiskTier(score);
              const isSelected = c.fips === selectedFips;
              return (
                <tr
                  key={c.fips}
                  className={isSelected ? 'selected-row' : undefined}
                  aria-selected={isSelected}
                >
                  <td>
                    <strong>{c.name}</strong> <span className="muted">({c.fips})</span>
                  </td>
                  <td>{c.region}</td>
                  <td>
                    <strong>{score.toFixed(1)}</strong>
                  </td>
                  <td>
                    <span
                      className="risk-badge"
                      style={{ backgroundColor: tier.badgeBg, color: tier.badgeText, borderColor: tier.border }}
                    >
                      {tier.label}
                    </span>
                  </td>
                  <td>{c.primaryHazard}</td>
                  <td>{formatUsd(c.expectedAnnualLossUsd)}</td>
                  <td>{formatNumber(c.population)}</td>
                  <td>{c.disasterCount}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onSelectCounty(c.fips)}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
