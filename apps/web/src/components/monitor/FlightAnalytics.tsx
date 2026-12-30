import { totalFuel, engine, engines } from '../../telemetry/airframe';
import { useState } from 'react';
import { energyHeight, windComponents } from '../../telemetry/engineering';
import type { ServerStatus } from '@xplane/shared';
import { pathDriven, value } from '../../telemetry/flightAnalytics';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { trendGroups, type TrendGroup } from '../../telemetry/telemetryTrends';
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
import '../../styles/flight-analytics.css';

const finite = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x);

type AnalyticsTab = TrendGroup | 'performance';
const groupTabs: { id: AnalyticsTab; label: string }[] = [
  ...(Object.keys(trendGroups) as TrendGroup[]).map(id => ({ id, label: trendGroups[id].label })),
  { id: 'performance', label: 'ENVELOPE · PERF' },
];

const CHECK_LABEL_MAP: Record<string, string> = {
  'Airspeed trend': 'IAS TREND',
  'Stall-speed reference': 'STALL REF',
  'Altitude select': 'ALT SEL',
  'Landing gear': 'LDG GEAR',
  'Flap tracking': 'FLAP TRK',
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
    .map(a => ({ ...a, shortName: CHECK_LABEL_MAP[a.name] }));
  const count = valid ? (engines(t) ?? 2) : 2;
  const keys = count > 2 ? (['engThrottle', 'engRPM', 'engN1', 'engThrust', 'engPower', 'engEgt', 'engFlow'] as const) : (['engThrottle', 'engRPM', 'engThrust', 'engPower'] as const);
  const isPerf = tab === 'performance';
  const activeGroup: TrendGroup = isPerf ? 'path' : tab;
  const pts = driven ? [] : history;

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
        ['LIFT · N', valid && finite(t.liftN) ? Math.round(t.liftN).toLocaleString('en-US') : '—'],
        ['DRAG · N', valid && finite(t.dragN) ? Math.round(t.dragN).toLocaleString('en-US') : '—'],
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
          <div className="xmc-table-scroll"><table><thead><tr><th>ENG</th><th>TLA</th><th>RPM</th>{count > 2 && <th>N1 %</th>}<th>THRUST N</th><th>PWR W</th>{count > 2 && <><th>EGT °C</th><th>FF KG/H</th></>}</tr></thead>
            <tbody>{Array.from({ length: count }, (_, i) => <tr key={i}><td>{i + 1}</td>{keys.map(k => {
              const raw = valid ? engine(t, k, i) : null;
              const v = k === 'engFlow' ? value(finite(raw) ? raw * 3600 : null, 0) : value(raw, 2);
              return <td key={k} className={v === '—' ? 'xmc-dim-val' : ''}>{v}</td>;
            })}</tr>)}</tbody></table></div>
          <div className="xmc-check-strip">{(extraAssessment.length > 0 ? extraAssessment : [
            { shortName: 'IAS TREND', state: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'STALL REF', state: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'ALT SEL', state: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'LDG GEAR', state: 'STANDBY', status: 'ok', detail: '' },
            { shortName: 'FLAP TRK', state: 'STANDBY', status: 'ok', detail: '' },
          ]).map(a => <div key={a.shortName} title={a.detail}><small>{a.shortName}</small><strong className={a.status === 'watch' ? 'xmc-watch' : a.state === 'STANDBY' ? 'xmc-dim-val' : ''}>{a.state}</strong></div>)}</div>
        </article>
      </div>
    </div>
  </section>;
}
