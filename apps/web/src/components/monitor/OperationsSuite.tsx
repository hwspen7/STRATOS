import { useState } from 'react';
import type { ServerStatus } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { DesktopMonitor } from '../../views/DesktopMonitor';
import { SystemsHealth } from './SystemsHealth';
import { FlightAnalytics } from './FlightAnalytics';
import { SystemTopology } from './SystemTopology';
import { FlightRecorder } from './FlightRecorder';
import '../../styles/operations-suite.css';
import '../../styles/operations-merged.css';
import '../../styles/operations-density.css';
export type OperationsPage = 'systems' | 'analysis' | 'debrief' | 'telemetry';
interface Props { page: OperationsPage; status: ServerStatus; connected: boolean; history: HistoryPoint[]; }
export function OperationsSuite({page,status,connected,history}:Props) {
 const [systems,setSystems]=useState<'subsystems'|'advisories'>('subsystems');
 return <div className="xmc-operations-suite xmc-operations-merged xmc-ops-compact">
   <div hidden={page!=='systems'} className="xmc-suite-page">
     <div className="xmc-page-toolbar"><h2>Aircraft systems</h2><div className="xmc-segment" role="group" aria-label="Systems view"><button aria-pressed={systems==='subsystems'} onClick={()=>setSystems('subsystems')}>Subsystems</button><button aria-pressed={systems==='advisories'} onClick={()=>setSystems('advisories')}>Advisories</button></div></div>
     <div hidden={systems!=='subsystems'} className="xmc-fixed-content"><SystemTopology status={status} connected={connected}/></div>
     <div hidden={systems!=='advisories'} className="xmc-fixed-content"><SystemsHealth status={status} connected={connected}/></div>
   </div>
   <div hidden={page!=='analysis'} className="xmc-suite-page"><FlightAnalytics status={status} connected={connected} history={history}/></div>
   <div hidden={page!=='debrief'} className="xmc-suite-page"><FlightRecorder status={status} connected={connected}/></div>
   <div hidden={page!=='telemetry'} className="xmc-suite-page xmc-suite-telemetry"><DesktopMonitor status={status} connected={connected}/></div>
 </div>;
}
