/* XMC_CONTROL_INSTRUMENT_RELIABILITY_20261029 */
import { useState } from 'react';
import type { FlightTelemetry, ServerStatus } from '@xplane/shared';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { picture, pathDriven } from '../../telemetry/flightAnalytics';
import { AviationChart } from './AviationChart';
import { SpatialMonitor } from './SpatialMonitor';
import { B787PrimaryFlightDisplay } from '../mobile/B787PrimaryFlightDisplay';
import '../../styles/professional-dashboard.css';

const read=(v:number|null|undefined,digits=0)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:digits}):'—';
function Horizon({ t, live }: { t: FlightTelemetry; live: boolean }) {
 return <div className="xpd-pfd xpd-pfd-mobile-clone"><B787PrimaryFlightDisplay telemetry={t} live={live}/></div>;
}
export function ProfessionalDashboard({status,connected,history}:{status:ServerStatus;connected:boolean;history:HistoryPoint[]}){
 const [view,setView]=useState<'instruments'|'spatial'>('instruments');
 const sim=status.simulator,t=sim.telemetry,live=connected&&sim.reachable&&sim.telemetryFresh,state=picture(status,connected);
 return <main className="xpd-dashboard xmc-overview" aria-label="Flight overview">
   <div className="xmc-page-toolbar"><h2>Overview</h2><div className="xmc-segment" role="group" aria-label="Overview view">
     <button aria-pressed={view==='instruments'} onClick={()=>setView('instruments')}>Instruments</button><button aria-pressed={view==='spatial'} onClick={()=>setView('spatial')}>Spatial</button>
   </div></div>
   {pathDriven(status)&&<p role="status">External path control</p>}
   <section hidden={view!=='instruments'} className="xmc-instrument-board">
     <div className="xmc-instrument-pair">
       <div className="xmc-instrument-section"><h3>Primary flight display</h3><Horizon t={t} live={live}/></div>
       <div className="xmc-instrument-section"><h3>Navigation</h3><AviationChart history={history} t={t} live={live}/></div>
     </div>
     <div className="xmc-instrument-readout">
       {[['Aircraft',live?t.aircraftIcao??'—':'—'],['Phase',state.phase],['G load',read(live?t.normalLoadG:null,2)],['Autopilot',live&&t.autopilotServosOn!=null?(t.autopilotServosOn>.5?'Engaged':'Off'):'—'],['Fuel',read(live?t.fuelWeightKg:null)+' kg'],['Controller',connected&&status.armed?status.controlPhase:'Not armed']].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}
     </div>
     {state.evidence.length>0&&<div className="xmc-instrument-alerts" role="status">{state.evidence.map(e=><span key={e.name}><strong>{e.name}</strong> {e.observed}</span>)}</div>}
   </section>
   <div hidden={view!=='spatial'} className="xmc-spatial-detail"><SpatialMonitor status={status} connected={connected} history={history}/></div>
 </main>;
}
