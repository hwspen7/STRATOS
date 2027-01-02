import { useState } from 'react';
import { Activity, AlertTriangle, Download, ShieldCheck } from 'lucide-react';
import { pathDriven } from '../../telemetry/analytics/flightAnalytics';
import { EventWaterfall } from './SystemTopology';
import type { ServerStatus } from '@xplane/shared';

const ALERTS = [
  { label: 'Airspeed above published Vne', severity: 'critical', group: 'ENVELOPE' },
  { label: 'Airspeed near stall reference', severity: 'critical', group: 'ENVELOPE' },
  { label: 'Bank angle exceeds 50 deg', severity: 'caution', group: 'ENVELOPE' },
  { label: 'High descent rate near terrain', severity: 'critical', group: 'PATH' },
  { label: 'Engine N1 asymmetry', severity: 'caution', group: 'PROPULSION' },
  { label: 'Gear position disagree', severity: 'caution', group: 'FLT CTL' },
  { label: 'Electrical bus voltage low', severity: 'caution', group: 'ELEC' },
  { label: 'Hydraulic quantity low', severity: 'caution', group: 'HYD' },
  { label: 'Cabin altitude above 10,000 ft', severity: 'caution', group: 'ECS' },
  { label: 'Wing ice with protection off', severity: 'caution', group: 'ANTI-ICE' },
  { label: 'Approach rate or bank limit', severity: 'caution', group: 'APPROACH' },
] as const;

interface Props { status: ServerStatus; connected: boolean; }
const fmt = (value: number | null, digits = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '—';

export function SystemsHealth({ status, connected }: Props) {
  const [logView, setLogView] = useState<'waterfall' | 'log'>('waterfall');
  const driven = pathDriven(status);
  const live = connected && status.simulator.telemetryFresh && status.simulator.reachable && !driven;
  const t = status.simulator.telemetry;
  const events = status.simulator.advisoryEvents ?? [];
  const mask = live && t.nativeAlertFlags !== null ? Math.trunc(t.nativeAlertFlags) : null;
  const active = mask === null ? [] : ALERTS.filter((_, index) => mask & (1 << index));
  const warningCount = active.filter((item) => item.severity === 'critical').length;
  const cautionCount = active.filter((item) => item.severity === 'caution').length;
  const clearedCount = events.filter((e) => e.event === 'cleared').length;
  const risk = live ? t.nativeRiskScore : null;
  const metric = (value: number | null, unit = '', digits = 0) =>
    `${fmt(live ? value : null, digits)}${value !== null && live ? unit : ''}`;

  const download = () => {
    const csv = [
      'timestamp,event,advisory',
      ...events.map((e) =>
        `${new Date(e.at).toISOString()},${e.event.toUpperCase()},"${ALERTS[e.flag]?.label ?? 'Unknown advisory'}"`
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'xplane-advisory-events.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const riskTone = risk == null ? '' : risk >= 60 ? ' is-crit' : risk >= 30 ? ' is-warn' : ' is-ok';

  return (
    <section className="xmc-cas-panel" aria-label="Crew alerting and risk">
      <div className="xmc-syn-head">
        <h3>CREW ALERTING (CAS)</h3>
        <small className={live ? (active.length ? 'is-warn' : 'is-ok') : ''}>
          {live ? (active.length ? `${active.length} ACTIVE` : 'NORMAL') : driven ? 'EXTERNAL PATH' : 'OFFLINE'}
        </small>
      </div>

      <div className="xmc-cas-kpis">
        <div><small>RISK INDEX</small><strong className={riskTone}>{metric(risk)}</strong></div>
        <div><small>ACTIVE</small><strong className={mask === null ? '' : active.length ? 'is-warn' : 'is-ok'}>{mask === null ? '—' : active.length}</strong></div>
        <div><small>RAISED</small><strong>{metric(t.nativeEventCount)}</strong></div>
        <div><small>WARNING</small><strong className={mask === null ? '' : warningCount ? 'is-crit' : 'is-ok'}>{mask === null ? '—' : warningCount}</strong></div>
        <div><small>CAUTION</small><strong className={mask === null ? '' : cautionCount ? 'is-warn' : 'is-ok'}>{mask === null ? '—' : cautionCount}</strong></div>
        <div><small>CLEARED</small><strong className={clearedCount ? 'is-ok' : ''}>{live || events.length ? clearedCount : '—'}</strong></div>
      </div>

      <div className="xmc-cas-risks">
        {[
          ['HANDLING', t.nativeHandlingRisk],
          ['PROPULSION', t.nativePropulsionRisk],
          ['SYSTEMS', t.nativeSystemsRisk],
          ['APPROACH', t.nativeApproachRisk],
        ].map(([label, v]) => {
          const pct = live && typeof v === 'number' ? Math.min(100, Math.max(0, v)) : 0;
          return (
            <div key={String(label)} className="xmc-cas-risk-item">
              <div className="xmc-cas-risk-head"><span>{label}</span><strong>{metric(v as number | null)}</strong></div>
              <div className="xmc-cas-risk-bar"><i style={{ width: `${pct}%` }} className={pct >= 60 ? 'is-crit' : pct >= 30 ? 'is-warn' : ''} /></div>
            </div>
          );
        })}
      </div>

      <div className="xmc-cas-alerts">
        {mask === null ? (
          <div className="xmc-cas-quiet">
            {driven ? 'CAS suspended (external path).' : 'CAS stream offline.'}
          </div>
        ) : active.length === 0 ? (
          <div className="xmc-cas-quiet is-ok"><ShieldCheck size={15} /> No active advisories</div>
        ) : (
          <div className="xmc-cas-alert-list">
            {ALERTS.map((item, index) =>
              mask & (1 << index) ? (
                <div key={item.label} className={`xmc-cas-alert is-${item.severity}`}>
                  <AlertTriangle size={14} />
                  <span className="xmc-cas-alert-text">{item.label}</span>
                  <small>{item.group}</small>
                </div>
              ) : null
            )}
          </div>
        )}
      </div>

      <div className="xmc-cas-stage">
        <div className="xmc-cas-stage-head">
          <div className="xmc-subtabs xmc-cas-tabs" role="group" aria-label="Advisory timeline mode">
            <button type="button" aria-pressed={logView === 'waterfall'} onClick={() => setLogView('waterfall')}>LIFECYCLE</button>
            <button type="button" aria-pressed={logView === 'log'} onClick={() => setLogView('log')}>EVENT LOG</button>
          </div>
          <button type="button" className="xmc-btn-sec xmc-csv-btn" onClick={download} disabled={!events.length}>
            <Download size={12} /> CSV
          </button>
        </div>

        {logView === 'waterfall' ? (
          <EventWaterfall events={events} />
        ) : (
          <div className="xmc-cas-log">
            {events.length === 0 ? (
              <div className="xmc-cas-quiet"><Activity size={14} /> No session transitions recorded</div>
            ) : (
              events.map((e) => (
                <div key={e.id} className="xmc-cas-log-row">
                  <time>{new Date(e.at).toLocaleTimeString([], { hour12: false })}</time>
                  <span className={e.event === 'raised' ? 'is-raised' : 'is-cleared'}>{e.event.toUpperCase()}</span>
                  <span className="xmc-cas-log-msg">{ALERTS[e.flag]?.label ?? 'Unknown advisory'}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
