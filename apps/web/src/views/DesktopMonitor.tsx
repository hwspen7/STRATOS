import { useState } from 'react';
import type { ServerStatus } from '@xplane/shared';
import { TelemetryGrid } from '../components/monitor/TelemetryGrid';
import { SignalPanel } from '../components/monitor/SignalPanel';
import '../styles/monitor-operations.css';
export function DesktopMonitor({status,connected}:{status:ServerStatus;connected:boolean}){
 const [tab,setTab]=useState<'parameters'|'link'>('parameters');
 const sim=status.simulator,live=connected&&sim.reachable&&sim.telemetryFresh;
 return <section className="xmc-diagnostics">
   <div className="xmc-page-toolbar"><h2>Telemetry</h2><div className="xmc-segment" role="group" aria-label="Telemetry view"><button aria-pressed={tab==='parameters'} onClick={()=>setTab('parameters')}>Parameters</button><button aria-pressed={tab==='link'} onClick={()=>setTab('link')}>Data link & controls</button></div><span role="status" className="xmc-inline-status">{live?'Live':'Unavailable'}</span></div>
   <div hidden={tab!=='parameters'} className="xmc-fixed-content"><TelemetryGrid telemetry={sim.telemetry} live={live}/></div>
   <div hidden={tab!=='link'} className="xmc-local-scroll"><SignalPanel status={status} connected={connected}/></div>
 </section>;
}
