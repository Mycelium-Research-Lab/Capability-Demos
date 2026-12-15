export function formatUsd(amount: number): string {
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatDate(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export interface RiskTierStyle {
  label: string;
  fill: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}

/**
 * Colorblind-safe sequential civic risk palette (deuteranopia/protanopia tested)
 * paired with explicit numeric thresholds and text ratings for WCAG 2.1 AA.
 */
export function getRiskTier(score: number): RiskTierStyle {
  if (score >= 78) {
    return {
      label: 'Very High',
      fill: '#991B1B',
      badgeBg: '#FEE2E2',
      badgeText: '#7F1D1D',
      border: '#991B1B'
    };
  }
  if (score >= 60) {
    return {
      label: 'Relatively High',
      fill: '#D95F02',
      badgeBg: '#FFEDD5',
      badgeText: '#7C2D12',
      border: '#C2410C'
    };
  }
  if (score >= 42) {
    return {
      label: 'Relatively Moderate',
      fill: '#E6AB02',
      badgeBg: '#FEF3C7',
      badgeText: '#78350F',
      border: '#B45309'
    };
  }
  if (score >= 25) {
    return {
      label: 'Relatively Low',
      fill: '#4393C3',
      badgeBg: '#E0F2FE',
      badgeText: '#0C4A6E',
      border: '#0369A1'
    };
  }
  return {
    label: 'Very Low',
    fill: '#2166AC',
    badgeBg: '#DBEAFE',
    badgeText: '#1E3A8A',
    border: '#1D4ED8'
  };
}

export const RISK_LEGEND_TIERS = [
  { min: 78, range: '78 - 100', label: 'Very High', color: '#991B1B' },
  { min: 60, range: '60 - 77.9', label: 'Relatively High', color: '#D95F02' },
  { min: 42, range: '42 - 59.9', label: 'Relatively Moderate', color: '#E6AB02' },
  { min: 25, range: '25 - 41.9', label: 'Relatively Low', color: '#4393C3' },
  { min: 0, range: '0 - 24.9', label: 'Very Low', color: '#2166AC' }
];
