import { Activity, AlertTriangle, Download, ShieldCheck } from 'lucide-react';
import { pathDriven } from '../../telemetry/flightAnalytics';
import { EventWaterfall } from './SystemTopology';
import type { ServerStatus } from '@xplane/shared';

const ALERTS = [
  { label: 'Airspeed above published Vne', severity: 'critical', group: 'Flight envelope' },
  { label: 'Airspeed near configured stall reference', severity: 'critical', group: 'Flight envelope' },
  { label: 'Bank angle exceeds 50 degrees', severity: 'caution', group: 'Flight envelope' },
  { label: 'High descent rate near terrain', severity: 'critical', group: 'Flight path' },
  { label: 'Engine N1 asymmetry', severity: 'caution', group: 'Propulsion' },
  { label: 'Gear position differs from handle', severity: 'caution', group: 'Flight controls' },
  { label: 'Electrical bus voltage low', severity: 'caution', group: 'Electrical' },
  { label: 'Hydraulic fluid quantity very low', severity: 'caution', group: 'Hydraulics' },
  { label: 'Cabin altitude above 10,000 feet', severity: 'caution', group: 'Pressurization' },
  { label: 'Wing ice with primary protection off', severity: 'caution', group: 'Anti-ice' },
  { label: 'Approach rate or bank outside advisory limits', severity: 'caution', group: 'Approach' },
] as const;

interface Props { status: ServerStatus; connected: boolean; }
const number = (value: number | null, digits = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '---';
export function SystemsHealth({ status, connected }: Props) {
  const driven=pathDriven(status);
  const live = connected && status.simulator.telemetryFresh && status.simulator.reachable && !driven;
  const t = status.simulator.telemetry;
  const events = status.simulator.advisoryEvents ?? [];
  const mask = live && t.nativeAlertFlags !== null ? Math.trunc(t.nativeAlertFlags) : null;
  const active = mask === null ? [] : ALERTS.filter((_, index) => mask & (1 << index));
  const risk = live ? t.nativeRiskScore : null;
  const metric = (value: number | null, unit = '', digits = 0) => `${number(live ? value : null, digits)}${value !== null && live ? unit : ''}`;
  const download = () => {
    const csv = ['timestamp,event,advisory', ...events.map(e =>
      `${new Date(e.at).toISOString()},${e.event.toUpperCase()},"${ALERTS[e.flag]?.label ?? 'Unknown advisory'}"`
    )].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'xplane-advisory-events.csv'; link.click();
    URL.revokeObjectURL(url);
  };
  return <section className="monitor-card systems-health-card">

    <div className="systems-summary">
      <div className="systems-risk"><span>ADVISORY RISK</span><strong>{metric(risk)}</strong><small>0–100 / heuristic</small></div>
      <div><span>ACTIVE ADVISORIES</span><strong>{mask === null ? '---' : active.length}</strong><small>3 samples to assert; gear 30 / 5 to clear</small></div>
      <div><span>ADVISORIES RAISED</span><strong>{metric(t.nativeEventCount)}</strong><small>Since native analyzer reset</small></div>
      <div><span>ROLL RMS</span><strong>{metric(t.nativeBankRmsDegrees, '°', 1)}</strong><small>Trailing 30 seconds</small></div>
      <div><span>AIRSPEED TREND</span><strong>{metric(t.nativeIasTrendKtMin, ' kt/min', 1)}</strong><small>10+ seconds observed</small></div>
      <div><span>ALTITUDE TREND</span><strong>{metric(t.nativeAltitudeTrendFpm, ' ft/min')}</strong><small>10+ seconds observed</small></div>
    </div>
    {mask === null ? <div className="systems-quiet">{driven?'Advisories suspended during external path control.':'Native advisory data unavailable.'}</div>
      : active.length === 0 ? <div className="systems-quiet"><ShieldCheck size={18}/> No active advisories based on available sensors.</div>
      : <div className="systems-active">{ALERTS.map((item, index) => mask & (1 << index) ?
        <div key={item.label} className={`systems-alert ${item.severity}`}><AlertTriangle size={17}/>
          <span><strong>{item.label}</strong><small>{item.group} · {item.severity.toUpperCase()}</small></span></div> : null)}</div>}
    <div className="xmc-risk-breakdown">{[['Handling',t.nativeHandlingRisk],['Propulsion',t.nativePropulsionRisk],['Systems',t.nativeSystemsRisk],['Approach',t.nativeApproachRisk]].map(([label,v])=><div key={String(label)}><span>{label}</span><strong>{metric(v as number|null)}</strong><div><i style={{width:`${live&&typeof v==='number'?Math.min(100,Math.max(0,v)):0}%`}}/></div></div>)}</div>
    <div className="xmc-advisory-body">
      <EventWaterfall events={events}/>
      <div className="xmc-advisory-log">
    <div className="systems-events-head"><div><strong>Event log</strong><small>Server-session transitions</small></div>
      <button type="button" onClick={download} disabled={!events.length}><Download size={15}/> Export CSV</button></div>
    {events.length === 0 ? <div className="systems-quiet"><Activity size={16}/> No advisory changes reported by the server during this session.</div>
      : <div className="systems-events">{events.map(e => <div key={e.id}><time>{new Date(e.at).toLocaleTimeString()}</time>
        <span className={e.event === 'raised' ? 'event-raised' : 'event-cleared'}>{e.event.toUpperCase()}</span><span>{ALERTS[e.flag]?.label ?? 'Unknown advisory'}</span></div>)}</div>}
      </div>
    </div>
  </section>;
}
