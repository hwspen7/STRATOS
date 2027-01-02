import type { FlightTelemetry, ServerStatus } from '@xplane/shared';
import { value } from '../../telemetry/analytics/flightAnalytics';
import { EMPTY_FLIGHT_TELEMETRY } from '../../telemetry/common/format';

const num = (n: number | null | undefined, unit = '', d = 1) =>
  `${value(n, d)}${typeof n === 'number' && Number.isFinite(n) ? unit : ''}`;
const onOff = (n: number | null | undefined) => (n == null ? '—' : n > 0.5 ? 'ON' : 'OFF');
const pct = (v: number | null | undefined, d = 0) => num(v == null ? null : 100 * v, '%', d);
const clampPct = (v: number | null | undefined) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0;
const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

type SynRow = { label: string; val: string; tone?: 'ok' | 'warn' | 'crit' | 'muted'; bar?: number; title?: string };

function SynRows({ rows }: { rows: SynRow[] }) {
  return (
    <div className="xmc-syn-list">
      {rows.map((r) => (
        <div key={r.label} className="xmc-syn-row" title={r.title}>
          <span className="xmc-syn-k">{r.label}</span>
          {r.bar !== undefined && (
            <span className="xmc-syn-meter"><i style={{ width: `${clampPct(r.bar)}%` }} /></span>
          )}
          <strong className={`xmc-syn-v${r.tone ? ' is-' + r.tone : ''}`}>{r.val}</strong>
        </div>
      ))}
    </div>
  );
}

export function EventWaterfall({ events }: { events: { at: number; flag: number; event: string }[] }) {
  const recent = events.slice(0, 80).slice().reverse();
  const start = recent[0]?.at ?? 0;
  const last = recent.at(-1)?.at ?? start;
  const duration = Math.max(1000, last - start);
  const lanes = [
    'OVERSPEED', 'LOW SPEED', 'BANK EXC', 'TERRAIN VS', 'N1 ASYM',
    'GEAR DISAG', 'BUS VOLT', 'HYDRAULIC', 'CABIN ALT', 'ICING', 'APPROACH',
  ];
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <div className="xmc-waterfall-wrap">
      <div className="xmc-wf-chart" role="img" aria-label="Alert timeline with subsystem swimlanes">
        <div className="xmc-wf-lanes">
          {lanes.map((name, idx) => {
            const laneEvents = recent.filter((e) => Math.min(10, e.flag) === idx);
            return (
              <div key={name} className="xmc-wf-lane">
                <span className="xmc-wf-name">{name}</span>
                <div className="xmc-wf-track">
                  {ticks.slice(1, -1).map((f) => (
                    <span key={f} className="xmc-wf-gridline" style={{ left: `${f * 100}%` }} />
                  ))}
                  {laneEvents.map((e, i) => {
                    const pos = Math.max(1.5, Math.min(98.5, ((e.at - start) / duration) * 100));
                    return (
                      <span
                        key={`${e.at}-${i}`}
                        className={`xmc-wf-dot ${e.event === 'raised' ? 'is-raised' : 'is-cleared'}`}
                        style={{ left: `${pos}%` }}
                        title={`${name} · ${e.event.toUpperCase()} · ${new Date(e.at).toLocaleTimeString([], { hour12: false })}`}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="xmc-wf-axis">
          {ticks.map((f) => (
            <span key={f}>
              {recent.length ? new Date(start + duration * f).toLocaleTimeString([], { hour12: false }) : '—'}
            </span>
          ))}
        </div>
      </div>
      <div className="xmc-wf-legend">
        <span><i className="is-raised" />RAISED</span>
        <span><i className="is-cleared" />CLEARED</span>
        <span className="xmc-wf-count">{events.length} EVENTS</span>
      </div>
    </div>
  );
}

function splitFlag(a: number | null | undefined, b: number | null | undefined, c: number | null | undefined, tolAB: number, tolAC?: number) {
  if (finite(a) && finite(b) && Math.abs(a - b) > tolAB) return true;
  if (tolAC != null && finite(a) && finite(c) && Math.abs(a - c) > tolAC) return true;
  return false;
}

export function SystemTopology({ status, connected }: { status: ServerStatus; connected: boolean }) {
  const live = connected && status.simulator.reachable && status.simulator.telemetryFresh;
  const t: FlightTelemetry = live ? status.simulator.telemetry : EMPTY_FLIGHT_TELEMETRY;

  const engRows: [string, string, string][] = [
    ['STATUS', t.engineRunningLeft == null ? '—' : t.engineRunningLeft > 0.5 ? 'RUN' : 'OFF', t.engineRunningRight == null ? '—' : t.engineRunningRight > 0.5 ? 'RUN' : 'OFF'],
    ['N1 (%)', value(t.n1LeftPercent, 1), value(t.n1RightPercent, 1)],
    ['N2 (%)', value(t.n2LeftPercent, 1), value(t.n2RightPercent, 1)],
    ['EGT (°C)', value(t.egtLeftC, 0), value(t.egtRightC, 0)],
    ['FF (KG/S)', value(t.fuelFlowLeftKgS, 3), value(t.fuelFlowRightKgS, 3)],
    ['OIL (PSI)', value(t.oilPressureLeftPsi, 1), value(t.oilPressureRightPsi, 1)],
  ];

  const busTone: SynRow['tone'] = t.electricalBusVolts == null ? 'muted' : t.electricalBusVolts < 23 ? 'warn' : 'ok';
  const hydTone: SynRow['tone'] = t.hydraulicFluid1Ratio == null ? 'muted' : t.hydraulicFluid1Ratio < 0.2 ? 'warn' : 'ok';
  const cabTone: SynRow['tone'] = t.cabinAltitudeFeet == null ? 'muted' : t.cabinAltitudeFeet > 10000 ? 'crit' : 'ok';
  const iceTone: SynRow['tone'] = t.wingIceRatio == null ? 'muted' : t.wingIceRatio > 0.05 ? 'warn' : 'ok';

  const elecFault = live && (busTone === 'warn' || hydTone === 'warn');
  const ecsCrit = live && cabTone === 'crit';
  const ecsIce = live && iceTone === 'warn';

  const elecHydRows: SynRow[] = [
    { label: 'GEN 1 / 2', val: `${onOff(t.generatorLeftOn)} / ${onOff(t.generatorRightOn)}`, tone: t.generatorLeftOn && t.generatorRightOn ? 'ok' : 'muted' },
    { label: 'BATTERY', val: num(t.batteryVolts, ' V', 1) },
    { label: 'MAIN BUS', val: num(t.electricalBusVolts, ' V', 1), tone: busTone },
    { label: 'HYD SYS A', val: value(t.hydraulicPressure1Raw, 1) },
    { label: 'HYD SYS B', val: value(t.hydraulicPressure2Raw, 1) },
    { label: 'HYD QTY', val: pct(t.hydraulicFluid1Ratio, 1), tone: hydTone, bar: t.hydraulicFluid1Ratio != null ? t.hydraulicFluid1Ratio * 100 : 0 },
  ];

  const ecsIceRows: SynRow[] = [
    { label: 'CABIN ALT', val: num(t.cabinAltitudeFeet, ' FT', 0), tone: cabTone },
    { label: 'CABIN V/S', val: num(t.cabinVerticalSpeedFpm, ' FPM', 0) },
    { label: 'DIFF PRESS', val: num(t.cabinDifferentialPsi, ' PSI', 2) },
    { label: 'OAT', val: num(t.outsideAirTempC, ' °C', 1) },
    { label: 'WING ICE', val: pct(t.wingIceRatio, 1), tone: iceTone, bar: t.wingIceRatio != null ? t.wingIceRatio * 100 : 0 },
    { label: 'WING A/I · PITOT', val: `${onOff(t.wingAntiIceOn)} · ${onOff(t.pitotHeatOn)}` },
  ];

  const gearBadge = (r: number | null) =>
    r == null ? '—' : r > 0.95 ? 'DN' : r < 0.05 ? 'UP' : `${Math.round(r * 100)}%`;

  const brakeStr = finite(t.leftBrakeRatio) || finite(t.rightBrakeRatio)
    ? `${pct(t.leftBrakeRatio, 0)}/${pct(t.rightBrakeRatio, 0)}`
    : pct(t.wheelBrakeRatio, 0);

  const fltCtrlRows: SynRow[] = [
    { label: 'ELEVATOR (L / R)', val: `${num(t.elevatorLeftDeg, '°', 1)} / ${num(t.elevatorRightDeg, '°', 1)}` },
    { label: 'AILERON (L / R)', val: `${num(t.aileronLeftDeg, '°', 1)} / ${num(t.aileronRightDeg, '°', 1)}` },
    { label: 'RUDDER · TRIM', val: `${num(t.rudderDeflectionDeg, '°', 1)} · ${pct(t.elevatorTrimRatio, 0)}` },
    { label: 'FLAPS · SPD BRK', val: `${pct(t.flapDeployRatio, 0)} · ${pct(t.speedbrakeRatio, 0)}` },
    { label: 'GEAR (L · N · R)', val: `${gearBadge(t.gearDeploy1Ratio)} · ${gearBadge(t.gearDeploy0Ratio)} · ${gearBadge(t.gearDeploy2Ratio)}`, tone: t.gearHandleDown != null && t.gearHandleDown > 0.5 ? 'ok' : 'muted' },
    { label: 'BRAKE · REVERSE', val: `${brakeStr} · ${onOff(t.reverseActive)}`, tone: t.reverseActive != null && t.reverseActive > 0.5 ? 'warn' : undefined },
  ];

  const adiruRows = [
    {
      label: 'IAS (KT)',
      p: value(t.pilotIasKt, 0),
      c: value(t.copilotIasKt, 0),
      s: value(t.standbyIasKt, 0),
      disagree: splitFlag(t.pilotIasKt, t.copilotIasKt, t.standbyIasKt, 5, 8),
    },
    {
      label: 'ALT (FT)',
      p: value(t.pilotAltitudeFt, 0),
      c: value(t.copilotAltitudeFt, 0),
      s: value(t.standbyAltitudeFt, 0),
      disagree: splitFlag(t.pilotAltitudeFt, t.copilotAltitudeFt, t.standbyAltitudeFt, 200, 300),
    },
    {
      label: 'BARO (HG)',
      p: value(t.pilotBaroInHg, 2),
      c: value(t.copilotBaroInHg, 2),
      s: value(t.standbyBaroInHg, 2),
      disagree: splitFlag(t.pilotBaroInHg, t.copilotBaroInHg, t.standbyBaroInHg, 0.05, 0.08),
    },
    {
      label: 'PITCH (°)',
      p: value(t.pilotPitchInstrumentDeg, 1),
      c: value(t.copilotPitchInstrumentDeg, 1),
      s: '—',
      disagree: splitFlag(t.pilotPitchInstrumentDeg, t.copilotPitchInstrumentDeg, null, 3),
    },
    {
      label: 'ROLL (°)',
      p: value(t.pilotRollInstrumentDeg, 1),
      c: value(t.copilotRollInstrumentDeg, 1),
      s: '—',
      disagree: splitFlag(t.pilotRollInstrumentDeg, t.copilotRollInstrumentDeg, null, 3),
    },
  ];
  const adiruHasData = live && (finite(t.pilotIasKt) || finite(t.pilotAltitudeFt) || finite(t.pilotBaroInHg));
  const adiruDisagree = live && adiruRows.some((r) => r.disagree);

  const fmaModes: [string, boolean][] = [
    ['AP', (t.autopilotServosOn ?? 0) > 0.5],
    ['A/T', (t.autothrottleOn ?? 0) > 0.5],
    ['FD', (t.flightDirectorMode ?? 0) > 0.5],
    ['HDG', (t.autopilotHeadingMode ?? 0) > 0.5],
    ['ALT', (t.autopilotAltitudeMode ?? 0) > 0.5],
    ['NAV', (t.autopilotNavMode ?? 0) > 0.5],
    ['APP', (t.autopilotApproachMode ?? 0) > 0.5],
  ];

  const afcsRows: SynRow[] = [
    { label: 'MCP HDG · ALT', val: `${num(t.selectedHeadingDegrees, '°', 0)} · ${num(t.selectedAltitudeFeet, ' FT', 0)}` },
    { label: 'MCP V/S', val: num(t.selectedVerticalSpeedFpm, ' FPM', 0) },
    { label: 'ILS LOC / GS', val: `${num(t.navDeviationDots, '', 2)} / ${num(t.glideslopeDeviationDots, ' DOT', 2)}` },
    {
      label: 'Vso / Vfe / Vne',
      val: `${value(t.speedVsoKnots, 0)} / ${value(t.speedVfeKnots, 0)} / ${value(t.speedVneKnots, 0)}`,
      title: `Vs ${value(t.speedVsKnots, 0)} KT · Vno ${value(t.speedVnoKnots, 0)} KT`,
    },
  ];

  return (
    <section className="xmc-synoptic-quad" aria-label="Avionics system synoptics">
      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>PROPULSION · FUEL</h3>
          <small className={live ? 'is-ok' : ''}>{live ? 'LIVE' : 'STANDBY'}</small>
        </div>
        <table className="xmc-syn-table">
          <thead>
            <tr><th>PARAM</th><th>Engine 1</th><th>Engine 2</th></tr>
          </thead>
          <tbody>
            {engRows.map(([label, a, b]) => (
              <tr key={label}><th>{label}</th><td>{a}</td><td>{b}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="xmc-syn-foot xmc-syn-foot-3">
          <div><small>Fuel mass</small><strong>{num(t.fuelWeightKg, ' KG', 0)}</strong></div>
          <div><small>Gross</small><strong>{num(t.grossWeightKg, ' KG', 0)}</strong></div>
          <div><small>CG MAC</small><strong>{num(t.cgPercentMac, '%', 1)}</strong></div>
        </div>
      </article>

      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>ELECTRICAL · HYDRAULICS</h3>
          <small className={elecFault ? 'is-warn' : live ? 'is-ok' : ''}>
            {elecFault ? 'FAULT' : live ? 'NOMINAL' : 'STANDBY'}
          </small>
        </div>
        <SynRows rows={elecHydRows} />
      </article>

      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>ECS · ANTI-ICE</h3>
          <small className={ecsCrit ? 'is-crit' : ecsIce ? 'is-warn' : live ? 'is-ok' : ''}>
            {ecsCrit ? 'HIGH CAB' : ecsIce ? 'ICING' : live ? 'NOMINAL' : 'STANDBY'}
          </small>
        </div>
        <SynRows rows={ecsIceRows} />
      </article>

      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>FLT CTRL · LDG GEAR</h3>
          <small className={live ? 'is-ok' : ''}>
            {!live ? 'STANDBY' : t.gearHandleDown != null && t.gearHandleDown > 0.5 ? 'GEAR DN' : 'GEAR UP'}
          </small>
        </div>
        <SynRows rows={fltCtrlRows} />
      </article>

      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>ADIRU · COMPARE</h3>
          <small className={adiruDisagree ? 'is-warn' : adiruHasData ? 'is-ok' : ''}>
            {adiruDisagree ? 'DISAGREE' : adiruHasData ? 'SYNC' : 'STANDBY'}
          </small>
        </div>
        <div className="xmc-adiru-grid">
          <div className="xmc-adiru-row is-head">
            <span>PARAM</span><span>PILOT</span><span>COPILOT</span><span>STBY</span>
          </div>
          {adiruRows.map((r) => (
            <div key={r.label} className={`xmc-adiru-row${r.disagree ? ' is-disagree' : ''}`}>
              <span>{r.label}</span>
              <strong>{r.p}</strong>
              <strong>{r.c}</strong>
              <strong>{r.s}</strong>
            </div>
          ))}
        </div>
      </article>

      <article className="xmc-syn-card">
        <div className="xmc-syn-head">
          <h3>AFCS · FMA &amp; LIMITS</h3>
          <small className={live && fmaModes[0][1] ? 'is-ok' : ''}>
            {!live ? 'STANDBY' : fmaModes[0][1] ? 'AP ENGAGED' : 'MANUAL'}
          </small>
        </div>
        <div className="xmc-fma-strip" aria-label="Flight mode annunciators">
          {fmaModes.map(([code, active]) => (
            <span key={code} className={`xmc-fma-pill${active ? ' is-on' : ''}`}>{code}</span>
          ))}
        </div>
        <SynRows rows={afcsRows} />
      </article>
    </section>
  );
}
