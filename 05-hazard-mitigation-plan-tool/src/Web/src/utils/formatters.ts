export function formatUsd(amount: number): string {
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatUtcStamp(iso: string | Date | null): string {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
  );
}

export function formatDate(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const day = d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
  return `${day} UTC`;
}

export function operatorError(prefix: string, message: string): { id: string; text: string } {
  const id = `REF-${prefix}-${Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0')}`;
  return { id, text: `${message} Reference ID ${id}.` };
}

export interface RiskTierStyle {
  label: string;
  fill: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}

/**
 * 5-tier cartographic ramp: teal -> steel blue -> amber -> burnt orange -> crimson.
 * Labels travel with every swatch.
 */
export function getRiskTier(score: number): RiskTierStyle {
  if (score >= 78) {
    return {
      label: 'Very High',
      fill: 'var(--risk-vh-fill)',
      badgeBg: 'var(--crimson)',
      badgeText: 'var(--on-crimson)',
      border: 'var(--crimson)'
    };
  }
  if (score >= 60) {
    return {
      label: 'Relatively High',
      fill: 'var(--risk-rh-fill)',
      badgeBg: 'var(--orange-well)',
      badgeText: 'var(--orange)',
      border: 'var(--orange)'
    };
  }
  if (score >= 42) {
    return {
      label: 'Relatively Moderate',
      fill: 'var(--risk-mod-fill)',
      badgeBg: 'var(--amber-well)',
      badgeText: 'var(--amber)',
      border: 'var(--amber)'
    };
  }
  if (score >= 25) {
    return {
      label: 'Relatively Low',
      fill: 'var(--risk-rl-fill)',
      badgeBg: 'var(--cyan-well)',
      badgeText: 'var(--cyan)',
      border: 'var(--cyan)'
    };
  }
  return {
    label: 'Very Low',
    fill: 'var(--risk-vl-fill)',
    badgeBg: 'var(--green-well)',
    badgeText: 'var(--green)',
    border: 'var(--green)'
  };
}

export const RISK_LEGEND_TIERS = [
  { min: 78, range: '78 - 100', label: 'Very High', color: 'var(--risk-vh-fill)' },
  { min: 60, range: '60 - 77.9', label: 'Relatively High', color: 'var(--risk-rh-fill)' },
  { min: 42, range: '42 - 59.9', label: 'Relatively Moderate', color: 'var(--risk-mod-fill)' },
  { min: 25, range: '25 - 41.9', label: 'Relatively Low', color: 'var(--risk-rl-fill)' },
  { min: 0, range: '0 - 24.9', label: 'Very Low', color: 'var(--risk-vl-fill)' }
];
