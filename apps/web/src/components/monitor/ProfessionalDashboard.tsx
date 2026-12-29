/* XMC_CONTROL_INSTRUMENT_RELIABILITY_20261029 */
import { useState, type ReactNode } from 'react';
import type { FlightTelemetry, ServerStatus } from '@xplane/shared';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { picture, pathDriven } from '../../telemetry/flightAnalytics';
import { AviationChart } from './AviationChart';
import { SpatialMonitor } from './SpatialMonitor';
import { B787PrimaryFlightDisplay } from '../mobile/B787PrimaryFlightDisplay';
import '../../styles/professional-dashboard.css';

const C = { cyan: '#51c9f2', green: '#48dfb3', amber: '#efb75d', red: '#f07175', violet: '#b1a4fa' };
const okay = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const read = (v: number | null | undefined, digits = 0) => okay(v) ? v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—';
const signed = (v: number | null | undefined, digits = 1) => okay(v) ? `${v >= 0 ? '+' : ''}${read(v, digits)}` : '—';
const visibleValue = (v: number | null | undefined, live: boolean) => live && okay(v) ? v : null;

function Section({ title, sub, className = '', children }: { title: string; sub?: string; className?: string; children: ReactNode }) {
  return <section className={`xpd-card ${className}`}><div className="xpd-title" title={sub}><strong>{title}</strong>{sub && className === 'xpd-chart' && <small>{sub}</small>}</div>{children}</section>;
}
function Metric({ label, value, unit, className = '' }: { label: string; value: string; unit?: string; className?: string }) {
  return <div className={`xpd-metric ${className}`}><small>{label}</small><div><strong>{value}</strong>{unit && <em>{unit}</em>}</div></div>;
}
function Line({ label, value, unit, positive }: { label: string; value: string; unit?: string; positive?: boolean }) {
  return <div className="xpd-line"><span>{label}</span><strong className={positive ? 'xpd-positive' : ''}>{value}{unit && <small> {unit}</small>}</strong></div>;
}
function Gauge({ label, value, max = 100, unit = '%', accent = C.green }: { label: string; value: number | null; max?: number; unit?: string; accent?: string }) {
  const pct = okay(value) ? Math.min(100, Math.max(0, value / max * 100)) : 0;
  return <div className="xpd-gauge"><div><span>{label}</span><strong>{read(value, 1)}<small> {unit}</small></strong></div><div className="xpd-gauge-track"><i style={{ width: `${pct}%`, background: accent }} /></div></div>;
}
function Horizon({ t, live }: { t: FlightTelemetry; live: boolean }) {
  // Both screens use the same flight data and identical PFD rendering code.
  return <div className="xpd-pfd xpd-pfd-mobile-clone">
    <B787PrimaryFlightDisplay telemetry={t} live={live} />
  </div>;
}
export function ProfessionalDashboard({status,connected,history}:{status:ServerStatus;connected:boolean;history:HistoryPoint[]}){
 const [view,setView]=useState<'instruments'|'spatial'>('instruments');
 const sim=status.simulator,t=sim.telemetry,live=connected&&sim.reachable&&sim.telemetryFresh;
 const state=picture(status,connected);
 const get=(v:number|null|undefined)=>visibleValue(v,live);
 return <main className="xpd-dashboard xmc-overview" aria-label="Flight overview">
   <div className="xmc-page-toolbar"><h2>Overview</h2><div className="xmc-segment" role="group" aria-label="Overview view">
     <button aria-pressed={view==='instruments'} onClick={()=>setView('instruments')}>Instruments</button><button aria-pressed={view==='spatial'} onClick={()=>setView('spatial')}>Spatial</button>
   </div></div>
   {pathDriven(status)&&<p role="status">External path control active · derived channels may be frozen.</p>}
   <div hidden={view!=='instruments'} className="xmc-overview-grid">
     <Section title="Primary flight display" className="xpd-pfd-panel"><Horizon t={t} live={live}/></Section>
     <Section title="Navigation" className="xpd-track-panel"><AviationChart history={history} t={t} live={live}/></Section>
     <Section title="Flight condition" className="xmc-overview-detail">
       <div className="xmc-current-condition"><strong>{state.phase}</strong><span className={`xpd-condition-${state.condition.toLowerCase()}`}>{state.condition}</span></div>
       <Line label="AIRCRAFT" value={live?t.aircraftIcao??'UNKNOWN':'—'}/>
       <Line label="G LOAD" value={read(get(t.normalLoadG),2)} unit="g"/><Line label="AUTOPILOT" value={get(t.autopilotServosOn)==null?'—':t.autopilotServosOn!>.5?'ENGAGED':'OFF'}/>
       <div className="xpd-advisories">{state.evidence.length?state.evidence.map(e=><div key={e.name}><span className={`xpd-alert-dot xpd-${e.level.toLowerCase()}`}/><strong title={e.context}>{e.name}</strong><span>{e.observed}</span></div>):<p>{live?'No observed advisory conditions':'Telemetry unavailable'}</p>}</div>
     </Section>
     <Section title="Engines & fuel" className="xmc-overview-detail">
       <div className="xpd-engine-labels"><span>ENGINE 1</span><span>ENGINE 2</span></div>
       <div className="xpd-engine-pair"><Gauge label="N1" value={get(t.n1LeftPercent)}/><Gauge label="N1" value={get(t.n1RightPercent)} accent={C.cyan}/></div>
       <div className="xpd-engine-pair"><Metric label="EGT 1" value={read(get(t.egtLeftC))} unit="°C"/><Metric label="EGT 2" value={read(get(t.egtRightC))} unit="°C"/></div>
       <Line label="FUEL MASS" value={read(get(t.fuelWeightKg))} unit="kg"/><Line label="GROSS MASS" value={read(get(t.grossWeightKg))} unit="kg"/>
     </Section>
     <Section title="Mobile controller" className="xmc-overview-detail">
       <div className="xmc-current-condition"><strong>{connected&&status.armed?status.controlPhase.toUpperCase():'NOT ARMED'}</strong><span>{status.ownedByYou?'LOCAL':'REMOTE / UNCLAIMED'}</span></div>
       <Line label="SENSOR" value={connected&&status.armed?read(status.control.sensorRateHz):'—'} unit="Hz"/>
       <Line label="COMMAND" value={connected&&status.armed?read(status.control.inputRateHz):'—'} unit="Hz"/>
       <Line label="FRAME AGE" value={connected&&status.armed?read(status.control.lastFrameAgeMs):'—'} unit="ms"/>
       <Line label="ROLL / PITCH INPUT" value={connected&&status.armed?`${signed(status.control.inputRoll==null?null:status.control.inputRoll*100,0)}% / ${signed(status.control.inputPitch==null?null:status.control.inputPitch*100,0)}%`:'—'}/>
       <Line label="ACKED SEQUENCE" value={connected?read(sim.nativeDiagnostics?.lastAckSequence):'—'}/>
       <Line label="NATIVE OVERRIDE" value={connected&&sim.transport==='native'?(sim.nativeArmed===true?'CONFIRMED':sim.nativeArmed===false?'NOT ARMED':'UNKNOWN'):'—'}/>
     </Section>
   </div>
   <div hidden={view!=='spatial'} className="xmc-local-scroll xmc-spatial-detail"><SpatialMonitor status={status} connected={connected} history={history}/></div>
 </main>;
}
