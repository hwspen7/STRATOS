import type { ServerStatus } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { DesktopMonitor } from '../../views/DesktopMonitor';
import { SystemsHealth } from '../avionics/SystemsHealth';
import { FlightAnalytics } from '../analytics/FlightAnalytics';
import { SystemTopology } from '../avionics/SystemTopology';
import { FlightRecorder } from '../recorder/FlightRecorder';
import '../../styles/workspace/operations-suite.css';
import '../../styles/workspace/operations-merged.css';
import '../../styles/workspace/operations-density.css';

export type OperationsPage = 'systems' | 'analysis' | 'debrief' | 'telemetry';
interface Props { page: OperationsPage; status: ServerStatus; connected: boolean; history: HistoryPoint[]; }

export function OperationsSuite({ page, status, connected, history }: Props) {
  return (
    <div className="xmc-operations-suite xmc-operations-merged xmc-ops-compact">
      <div hidden={page !== 'systems'} className="xmc-suite-page xmc-eicas-page">
        <div className="xmc-eicas-deck">
          <SystemTopology status={status} connected={connected} />
          <SystemsHealth status={status} connected={connected} />
        </div>
      </div>
      <div hidden={page !== 'analysis'} className="xmc-suite-page"><FlightAnalytics status={status} connected={connected} history={history} /></div>
      <div hidden={page !== 'debrief'} className="xmc-suite-page"><FlightRecorder status={status} connected={connected} /></div>
      <div hidden={page !== 'telemetry'} className="xmc-suite-page xmc-suite-telemetry"><DesktopMonitor status={status} connected={connected} /></div>
    </div>
  );
}
