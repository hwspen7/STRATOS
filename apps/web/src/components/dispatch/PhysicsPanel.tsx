import {IncidentEditor,IncidentStatus,incidentIssue} from './Incidents';
import type {IncidentPlan,IncidentCase} from '@xplane/shared';
import { useState } from 'react';
import { PlaneTakeoff } from 'lucide-react';
import type { FlightEvidence, FlightLeg, SimulatorStatus, RouteProgress } from '@xplane/shared';

const n = (v?: number | null, digits = 0) => (v == null ? '—' : v.toFixed(digits));
const percent = (v?: number | null) => (v == null ? '—' : n(v * 100) + '%');
export function PhysicsPanel({
  leg,
  sim,
  ready,
  launch,record,weatherEnabled,
}: {
  leg: FlightLeg;
  sim: SimulatorStatus;
  ready: boolean;
  record:IncidentCase;weatherEnabled?:boolean;
  launch: (options: { armedFailures?:boolean; incident?:IncidentPlan; initialize: boolean; historicalTime: boolean; native: boolean; fms: boolean }) => void;
}) {
  const [incident,setIncident]=useState<IncidentPlan|undefined>(leg.scenarioId?{mode:'historical',caseId:leg.scenarioId}:undefined),[armed,arm]=useState(false);
  const [setup, setSetup] = useState(false);
  const [historicalTime,setHistoricalTime] = useState(false),
    [native, setNative] = useState(false),
    [fms, setFms] = useState(true);
  const caps = sim.telemetry.routeFeatures ?? 0;
  const autoDiversion=incident?.mode==='scheduled' && incident.automaticDiversion;
  const canLoad = !autoDiversion && !!(caps & 1) && !!leg.fms?.length;
  const t = sim.telemetry,
    plan = leg.plan;
  const initialize = t.routeCapability === 2 && setup;
  const missingFeedback=t.routeHold==null||t.routeClockReady!==1||t.routeSimTimeSec==null||
    t.routeSceneryStatus==null||t.routeTrimReady==null||t.routeMcpReady!==1;
  const issue = (autoDiversion&&weatherEnabled?"Switch to simulator weather before starting.":"") || (leg.scenarioId&&leg.scenarioId!==record.id?'Load the new case route or reselect its record.':'') || incidentIssue(incident,t) || (incident&&!armed?"Arm the selected scenario before starting.":"") || (
    t.routeChecks == null
      ? 'Update the simulator plugin to enable flight verification.'
      : missingFeedback
        ? 'Waiting for protocol 7 physics feedback and MCP readiness.'
      : t.rollOverrideState||t.pitchOverrideState||t.rudderOverrideState
        ? 'Another controller owns the flight controls.'
      : (t.routeChecks & 25) !== 17
        ? 'Check simulator input and flight path overrides.'
        : !t.routeCapability
          ? 'Install the current plugin and connect X-Plane.'
          : t.autopilotServosOn !== 0 || t.autothrottleOn !== 0
            ? 'Check telemetry. Turn off autopilot and autothrottle.'
            : !initialize && (t.onGround !== 1 || (t.groundSpeedKnots ?? 4) >= 4)
              ? 'Stop on the departure runway.'
              : '');
  const sc = leg.sceneryCoverage;
  const scPresent = sc ? sc.checked - sc.missing.length : 0;
  return (
    <div className="xlf-physics">
      {!plan ? (
        <p className="xmc-phys-err">{leg.planError ?? 'No matching runway pair.'}</p>
      ) : (
        <>
          <div className="xmc-phys-body">
            <div className="xlf-pair">
              {[plan.departure, plan.arrival].map((r, i) => (
                <div key={i}>
                  <small>{i ? 'ARRIVE' : 'DEPART'}</small>
                  <b>{r.name}</b>
                  <small>
                    {n(r.course, 1)}°T · {n(r.length)} m
                  </small>
                </div>
              ))}
            </div>
            <div className="xlf-options xmc-phys-opts">
              <label>
                <input
                  type="checkbox"
                  disabled={!canLoad}
                  checked={fms && canLoad}
                  onChange={(e) => {
                    setFms(e.target.checked);
                    if (!e.target.checked) setNative(false);
                  }}
                />
                Load FMS / ND route
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={!!incident || !canLoad || !(caps & 2)}
                  checked={native}
                  onChange={(e) => {
                    setNative(e.target.checked);
                    if (e.target.checked) setFms(true);
                  }}
                />
                Native LNAV / VNAV
              </label>
              {t.routeCapability === 2 && (
                <label>
                  <input type="checkbox" checked={setup} onChange={(e) => setSetup(e.target.checked)} />
                  Load departure runway
                </label>
              )}
              {!leg.plannedMission && (
                <label>
                  <input type="checkbox" disabled={t.routeEnvironmentReady !== 1} checked={historicalTime} onChange={(e) => setHistoricalTime(e.target.checked)} />
                  Historical UTC daylight
                </label>
              )}
              {!canLoad && !autoDiversion && <span className="xmc-plan-chip is-warn">FMS PLUGIN REQ</span>}
              {!leg.plannedMission && sc && (
                <span className={`xmc-plan-chip${sc.missing.length ? ' is-warn' : ' is-ok'}`} title={sc.scope}>
                  DSF {scPresent}/{sc.checked} TILES
                </span>
              )}
              {!leg.plannedMission && leg.fms && (
                <div className="xmc-plan-summary xmc-replay-fixes">
                  <div className="xmc-plan-chips"><span className="xmc-plan-chip">{leg.fms.length} FIXES</span></div>
                  <ol className="xmc-plan-fixes">
                    {leg.fms.map((fix, i) => (
                      <li key={i}>
                        <span>{i + 1}. {fix.ident ? fix.ident + ' · ' : ''}{n(fix.lat, 3)}°, {n(fix.lon, 3)}°</span>
                        <b>{fix.altitude} ft</b>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
            <IncidentEditor record={record} leg={leg} t={t} plan={incident} armed={armed} arm={arm} change={next=>{
              setIncident(next);arm(false);if(next)setNative(false);
            }}/>
          </div>
          <div className="xmc-phys-foot">
            {autoDiversion && <p role="alert">Sim weather required</p>}
            {issue && <p role="alert">{issue}</p>}
            <button
              className="xlf-start"
              disabled={
                !ready || !!issue || (native && (!canLoad || !(caps & 2)))
              }
              onClick={() => {
                arm(false);launch({ incident,armedFailures:armed,initialize, historicalTime:!leg.plannedMission&&historicalTime, native: native && canLoad, fms: fms && canLoad });
                setSetup(false);
              }}
            >
              <PlaneTakeoff size={16} />
              Fly route
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function PhysicsReadout({ progress: p, sim }: { progress: RouteProgress; sim: SimulatorStatus }) {
  const t = sim.telemetry;
  const bits = t.routeNavBits ?? 0;
  const mode = (bit: number) => (bits & bit ? 'CAPTURED' : p.apRequested ? 'REQ' : 'OFF');
  const vMode =
    t.routeVertical === 3
      ? 'ALT HOLD'
      : t.routeVertical === 1
        ? 'VNAV PTH'
        : t.routeVertical === 2
          ? 'VNAV SPD'
          : p.apRequested
            ? 'REQ'
            : 'OFF';
  const elapsed = `${Math.floor(p.elapsed / 60)}:${String(Math.floor(p.elapsed % 60)).padStart(2, '0')}`;
  const alerts = [
    ...(p.approachChecks ?? []),
    ...(p.aircraftHealth?.flags ?? []),
    ...(p.recovery ? [`RETRY ${p.recovery}`] : []),
    ...(p.fmsOriginalOnly ? ['FMS RETAINED'] : []),
    ...(!!p.fmsCount && t.routeFmsVerticalBlocked === 1 ? ['VNAV INHIBITED'] : []),
  ];
  const groups: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, string]>]> = [
    [
      'GUIDANCE',
      [
        ['REM', `${n(p.remainingM / 1852, 1)} NM`],
        ['XTK', `${n(p.lateralM)} m`],
        ['V-ERR', `${n(p.verticalM / 0.3048)} ft`],
        ['TGT IAS', `${n(p.targetKt)} kt`],
        ['LNAV', mode(1)],
        ['VNAV', vMode],
        ['A/T', bits & 4 ? 'ACTIVE' : mode(4)],
        ['FMS', p.fmsCount ? `${t.routeLoaded ?? 0}/${p.fmsCount} · L${t.routeLeg || '—'}` : 'OFF'],
      ],
    ],
    [
      'AIRCRAFT',
      [
        ['IAS', `${n(t.indicatedAirspeedKnots)} kt`],
        ['AGL', `${n(t.aglFeet)} ft`],
        ['N1 L/R', `${n(t.n1LeftPercent, 0)}/${n(t.n1RightPercent, 0)}%`],
        ['FUEL', `${n(t.fuelWeightKg)} kg`],
        ['FLAPS', percent(t.flapDeployRatio)],
        ['GEAR', t.gearDeploy0Ratio === 1 ? 'DOWN' : t.gearDeploy0Ratio === 0 ? 'UP' : percent(t.gearDeploy0Ratio)],
      ],
    ],
  ];
  return (
    <div className="xlf-physics xmc-readout">
      <div className="xmc-readout-head">
        <b>{p.stage.toUpperCase()}</b>
        <span>{elapsed}</span>
      </div>
      <progress aria-label="Route progress" max={Math.max(1, p.distanceM + p.remainingM)} value={p.distanceM} />
      {alerts.length > 0 && (
        <div className="xmc-plan-chips">
          {alerts.slice(0, 3).map((a) => (
            <span key={a} role="alert" className="xmc-plan-chip is-warn">{a}</span>
          ))}
        </div>
      )}
      {p.incident && <IncidentStatus report={p.incident} />}
      <div className="xmc-readout-scroll">
        {groups.map(([title, rows]) => (
          <div key={title} className="xmc-ro-group">
            <small className="xmc-ro-title">{title}</small>
            <div className="xmc-ro-grid">
              {rows.map(([k, v]) => (
                <div key={k} className="xmc-ro-cell">
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FlightResult({ report: r }: { report: FlightEvidence }) {
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
    a.download = 'flight-' + r.session + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const feedback = r.feedbackDiagnostics;
  const td = r.flightQuality?.touchdown;
  const statusLabel = r.completed ? 'COMPLETED' : 'STOPPED';
  const kpis: ReadonlyArray<readonly [string, string]> = [
    ...(td
      ? ([
          ['TD SINK', `${n(td.sinkFpm)} fpm`],
          ['TD LOAD', `${n(td.normalG, 2)} G`],
          ['TD PITCH', `${n(td.pitchDeg, 1)}°`],
          ['TD BANK', `${n(td.bankDeg, 1)}°`],
        ] as const)
      : []),
    ['HANDOVER', r.pilotHandoverConfirmed ? 'PILOT' : r.stopConfirmed ? 'STOPPED' : 'MANUAL'],
    ['PEAK ACK', `${Math.max(r.maxAckMs, feedback?.peakAckAgeMs ?? 0)} ms`],
    ['SAMPLES', `${r.samples}`],
    ['NATIVE AP', `${r.nativeSeconds.toFixed(1)} s`],
  ];
  return (
    <section className="xlf-physics xmc-report" aria-label="Last flight report">
      <div className="xmc-readout-head">
        <b>{r.departure} → {r.arrival}</b>
        <span className={`xmc-plan-chip${r.completed ? ' is-ok' : ''}`}>{statusLabel}</span>
      </div>
      <div className="xmc-readout-scroll">
        <div className="xmc-ro-grid">
          {kpis.map(([k, v]) => (
            <div key={k} className="xmc-ro-cell">
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {r.incident && <IncidentStatus report={r.incident} />}
        {r.stages.length > 0 && (
          <ol className="xmc-plan-fixes xmc-report-stages">
            {r.stages.slice(-6).map((s, i) => (
              <li key={i}>
                <span>{s.name}</span>
                <b>{(s.time / 1000).toFixed(1)} s</b>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="xmc-phys-foot">
        <button type="button" className="xmc-btn-sec" onClick={download}>
          Download flight report
        </button>
      </div>
    </section>
  );
}
