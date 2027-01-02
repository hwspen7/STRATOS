import { totalFuel, engine, engines } from '../../telemetry/instruments/airframe';
import { useState } from 'react';
import { energyHeight, windComponents } from '../../telemetry/analytics/engineering';
import type { ServerStatus } from '@xplane/shared';
import { pathDriven, value } from '../../telemetry/analytics/flightAnalytics';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { trendGroups, type TrendGroup } from '../../telemetry/analytics/telemetryTrends';
import { assessFlight } from './FlightAssessment';
import { TelemetryTrends, TREND_INTERVALS } from './TelemetryTrends';
import {
  AltitudeAirspeedProfile,
  AoaAirspeedPlot,
  EgtOperatingLinePlot,
  EngineCrossplot,
  VnEnvelopePlot,
  WindVectorRose,
} from './FlightEnvelopePlots';
import '../../styles/analytics/flight-analytics.css';

const finite = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x);

type AnalyticsTab = TrendGroup | 'performance';
const groupTabs: { id: AnalyticsTab; label: string }[] = [
  ...(Object.keys(trendGroups) as TrendGroup[]).map(id => ({ id, label: trendGroups[id].label })),
  { id: 'performance', label: 'ENVELOPE' },
];

const CHECK_LABEL_MAP: Record<string, string> = {
  'Airspeed trend': 'IAS TREND',
  'Stall-speed reference': 'STALL REF',
  'Altitude select': 'ALT SEL',
  'Landing gear': 'LDG GEAR',
  'Flap tracking': 'FLAP TRK',
};

const shortCheckState = (state: string): string => {
  switch (state) {
    case 'DOWN / POSITION MATCH': return 'DN · OK';
    case 'UP / POSITION MATCH': return 'UP · OK';
    case 'DOWN / UNVERIFIED': return 'DN · UNV';
    case 'UP / UNVERIFIED': return 'UP · UNV';
    case 'TRANSITION / DISAGREEMENT': return 'TRANSIT';
    case 'POSITION TRACKING': return 'TRACK';
    case 'IN TRANSIT / OFFSET': return 'OFFSET';
    case 'UNAVAILABLE': return 'N/A';
    case 'NO LIVE DATA': return 'STANDBY';
    default: return state;
  }
};

export function FlightAnalytics({ status, connected, history }: { status: ServerStatus; connected: boolean; history: HistoryPoint[] }) {
  const [tab, setTab] = useState<AnalyticsTab>('path');
  const [windowMs, setWindowMs] = useState<number>(300_000);
  const t = status.simulator.telemetry, live = connected && status.simulator.reachable && status.simulator.telemetryFresh;
  const driven = pathDriven(status), paused = status.simulator.simPaused;
  const valid = live && !driven && !paused;
  const wind = valid ? windComponents(t, t.headingDegrees) : null;
  const power = valid ? energyHeight(t) : null;
  const ld = valid && finite(t.liftN) && finite(t.dragN) && Math.abs(t.dragN) > 1 ? t.liftN / t.dragN : null;
  const native = status.simulator.advisoryEvents ?? [];
  const extraAssessment = assessFlight(status, valid, history)
    .filter(a => a.name in CHECK_LABEL_MAP)
    .map(a => ({ ...a, shortName: CHECK_LABEL_MAP[a.name], shortState: shortCheckState(a.state) }));
  const count = valid ? (engines(t) ?? 2) : 2;
  const isPerf = tab === 'performance';
  const activeGroup: TrendGroup = isPerf ? 'path' : tab;
  const pts = driven ? [] : history;

  const engineRow = (i: number) => {
    if (!valid) return ['—', '—', '—', '—', '—'];
    const tla = engine(t, 'engThrottle', i);
    const n1 = engine(t, 'engN1', i) ?? (i === 0 ? t.n1LeftPercent : i === 1 ? t.n1RightPercent : null);
    const egt = engine(t, 'engEgt', i) ?? (i === 0 ? t.egtLeftC : i === 1 ? t.egtRightC : null);
    const thrust = engine(t, 'engThrust', i);
    const flow = engine(t, 'engFlow', i) ?? (i === 0 ? t.fuelFlowLeftKgS : i === 1 ? t.fuelFlowRightKgS : null);
    return [
      finite(tla) ? `${Math.round(tla * 100)}` : '—',
      value(n1, 1),
      value(egt, 0),
      finite(thrust) ? (thrust / 1000).toFixed(1) : '—',
      finite(flow) ? Math.round(flow * 3600).toLocaleString('en-US') : '—',
    ];
  };

  return <section className="xmc-pro-suite xmc-live-analysis" aria-label="Live analytics">
    <div className="xmc-trend-toolbar">
      <div className="xmc-segment" role="group" aria-label="Analytics view">
        {groupTabs.map(({ id, label }) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {!isPerf && <div className="xmc-segment" role="group" aria-label="Time window">
        {TREND_INTERVALS.map(([ms, label]) => <button key={ms} type="button" aria-pressed={windowMs === ms} onClick={() => setWindowMs(ms)}>{label}</button>)}
      </div>}
    </div>
    {(driven || paused) && <p role="status">{driven ? 'EXT PATH · SUSPENDED' : 'SIM PAUSED'}</p>}
    <div hidden={isPerf} className="xmc-trends-wrap"><TelemetryTrends history={pts} telemetry={t} live={valid} events={native} group={activeGroup} windowMs={windowMs}/></div>
    <div hidden={!isPerf} className="xmc-performance xmc-perf-full">
      <div className="xmc-pro-kpis xmc-perf-kpis">{[
        ['ENERGY ALT · FT', value(power)],
        ['L/D RATIO', value(ld, 2)],
        ['LIFT · kN', valid && finite(t.liftN) ? (t.liftN / 1000).toFixed(1) : '—'],
        ['DRAG · kN', valid && finite(t.dragN) ? (t.dragN / 1000).toFixed(1) : '—'],
        ['TOTAL FF · KG/H', valid && totalFuel(t) != null ? value(3600 * totalFuel(t)!) : '—'],
        ['AIR DENSITY', valid && finite(t.airDensity) ? `${t.airDensity.toFixed(3)} kg/m³` : '—'],
      ].map(([k, v]) => <div key={k}><small>{k}</small><strong className={v === '—' ? 'xmc-dim-val' : ''}>{v}</strong></div>)}</div>
      <div className="xmc-perf-matrix">
        <VnEnvelopePlot points={pts} telemetry={t} valid={valid}/>
        <AltitudeAirspeedProfile points={pts} telemetry={t} valid={valid}/>
        <AoaAirspeedPlot points={pts} telemetry={t} valid={valid}/>
        <EngineCrossplot points={pts}/>
        <EgtOperatingLinePlot points={pts}/>
        <article className="xmc-quad-card xmc-engine-data">
          <div className="xmc-quad-head">
            <div><b>{(valid && t.aircraftIcao ? `${t.aircraftIcao} · ` : '') + 'WIND · PROPULSION'}</b></div>
            <span className="xmc-quad-stat">{valid ? `${count} ENG` : 'STANDBY'}</span>
          </div>
          <WindVectorRose
            windDir={valid ? (t.windFromTrueDegrees ?? null) : null}
            windKt={valid ? (t.windSpeedKnots ?? null) : null}
            hdg={valid ? (t.headingDegrees ?? null) : null}
            head={wind?.head ?? null}
            cross={wind?.cross ?? null}
          />
          <div className="xmc-table-scroll"><table><thead><tr><th>ENG</th><th>TLA %</th><th>N1 %</th><th>EGT °C</th><th>THR kN</th><th>FF KG/H</th></tr></thead>
            <tbody>{Array.from({ length: count }, (_, i) => <tr key={i}><td>{i + 1}</td>{engineRow(i).map((v, col) =>
              <td key={col} className={v === '—' ? 'xmc-dim-val' : ''}>{v}</td>
            )}</tr>)}</tbody></table></div>
          <div className="xmc-check-strip">{(extraAssessment.length > 0 ? extraAssessment : [
            { shortName: 'IAS TREND', shortState: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'STALL REF', shortState: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'ALT SEL', shortState: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'LDG GEAR', shortState: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'FLAP TRK', shortState: 'STANDBY', status: 'ok', detail: '' },
          ]).map(a => <div key={a.shortName} title={a.detail}><small>{a.shortName}</small><strong className={a.status === 'watch' ? 'xmc-watch' : a.shortState === 'STANDBY' ? 'xmc-dim-val' : ''}>{a.shortState}</strong></div>)}</div>
        </article>
      </div>
    </div>
  </section>;
}
