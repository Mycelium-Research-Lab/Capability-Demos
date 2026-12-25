import { formatUtcStamp } from '../utils/formatters';

interface ClassificationStripProps {
  roleLabel: string;
  operatorName?: string;
  lastSynced: Date;
}

export function ClassificationStrip({ roleLabel, operatorName, lastSynced }: ClassificationStripProps) {
  return (
    <div className="class-strip" role="status">
      <span className="class-mark">SIMULATED DATA</span>
      <span aria-hidden="true">·</span>
      <span>
        Capability Demo | {roleLabel}
        {operatorName ? ` · ${operatorName}` : ''}
      </span>
      <span className="sync-status">Offline-ready · Last synced {formatUtcStamp(lastSynced)}</span>
    </div>
  );
}
