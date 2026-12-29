import { useState } from 'react';
import { LayoutGrid, Rows3 } from 'lucide-react';
import type { ServerStatus } from '@xplane/shared';
import { DesktopMonitor } from '../../views/DesktopMonitor';
import { SystemsHealth } from './SystemsHealth';
import { FlightAnalytics } from './FlightAnalytics';
import { SystemTopology } from './SystemTopology';
import { FlightRecorder } from './FlightRecorder';
import '../../styles/operations-suite.css';
import '../../styles/operations-merged.css';
import '../../styles/operations-density.css';

export type OperationsPage = 'systems' | 'analysis' | 'debrief' | 'telemetry';

interface Props {
  page: OperationsPage;
  status: ServerStatus;
  connected: boolean;
  onMobile: () => void;
}

/** Retain recorder and analytics state when changing desktop workspace. */
export function OperationsSuite({ page, status, connected, onMobile }: Props) {
  const [compact, setCompact] = useState(true);
  const DensityIcon = compact ? LayoutGrid : Rows3;
  return <div className={`xmc-operations-suite xmc-operations-merged ${compact ? 'xmc-ops-compact' : 'xmc-ops-comfortable'}`}>
    <div className="xmc-operation-toolbar">
      <button type="button" className="xmc-density-button" aria-label={compact ? 'Switch to comfortable layout' : 'Switch to compact layout'}
        title={compact ? 'Switch to comfortable layout' : 'Switch to compact layout'}
        aria-pressed={!compact} onClick={() => setCompact(value => !value)}>
        <DensityIcon size={16} aria-hidden="true"/>
      </button>
    </div>
    <div hidden={page !== 'systems'} className="xmc-suite-page">
      <SystemsHealth status={status} connected={connected}/>
      <SystemTopology status={status} connected={connected}/>
    </div>
    <div hidden={page !== 'analysis'} className="xmc-suite-page">
      <FlightAnalytics status={status} connected={connected}/>
    </div>
    <div hidden={page !== 'debrief'} className="xmc-suite-page">
      <FlightRecorder status={status} connected={connected}/>
    </div>
    {page === 'telemetry' && <div className="xmc-suite-page xmc-suite-telemetry" aria-label="Telemetry diagnostics">
      <div className="xmc-suite-telemetry-heading">
        <strong>Telemetry diagnostics</strong>
        <span role="status">{connected && status.simulator.telemetryFresh && status.simulator.reachable ? 'Live' : 'Unavailable'}</span>
      </div>
      <DesktopMonitor status={status} connected={connected} onMobile={onMobile}/>
    </div>}
  </div>;
}
