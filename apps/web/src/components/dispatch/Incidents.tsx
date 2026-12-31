import { useEffect, useState } from 'react';
import {
  failureNames,
  failureTemplates,
  observeFailure,
  failures,
    canSchedule,
  incidentCases,
  parseCase,
  resolvePlan,
  type FlightLeg,
  type FlightTelemetry,
  type IncidentCase,
  type IncidentPlan,
  type IncidentReport,
  type Trigger,
} from '@xplane/shared';
import './incidents.css';

function clock(v: number) {
  return new Date(Math.floor(v) * 1000).toISOString().slice(11, 19).replace(/^00:/, '');
}
function source(c: IncidentCase) {
  return (
    <a href={c.source} target="_blank" rel="noreferrer">
      {incidentCases.some((v) => v.id === c.id) ? 'ATSB investigation' : 'User-supplied evidence'} · {c.id} ↗
    </a>
  );
}
export function IncidentArchive({
  record,
  select,
  loadRoute,
}: {
  loadRoute?: () => void;
  record: IncidentCase;
  select: (r: IncidentCase) => void;
}) {
  const [at, seek] = useState(0),
    [playing, play] = useState(false),
    [rate, speed] = useState(30),
    [error, setError] = useState('');
  const end = record.points.at(-1)!.second;
  useEffect(() => {
    if (!playing) return;
    const start = performance.now(),
      base = at;
    const timer = setInterval(() => {
      const current = base + ((performance.now() - start) * rate) / 1000;
      seek(Math.min(end, current));
      if (current >= end) play(false);
    }, 100);
    return () => clearInterval(timer);
  }, [playing, rate, end]);
  const point = record.points.filter((p) => p.second <= at).at(-1)!;
  function load(next: IncidentCase) {
    play(false);
    seek(0);
    select(next);
    setError('');
  }
  const builtIn = incidentCases.includes(record);
  return (
    <section className="xinc xinc-archive xmc-incident-workspace">
      <h3 className="xmc-section-heading">Accident reconstruction · B738</h3>
      <div className="xinc-layout">
        <div>
          <small>INVESTIGATION TIMELINE · READ ONLY</small>
          <select
            aria-label="Investigation record"
            value={record.id}
            onChange={(e) => load(incidentCases.find((c) => c.id === e.target.value)!)}
          >
            {(!builtIn ? [record, ...incidentCases] : incidentCases).map((c) => (
              <option key={c.id} value={c.id}>
                {c.date} · {c.registration} · {c.origin} → {c.destination}
              </option>
            ))}
          </select>
          {source(record)}

          <small>Read only · ~ approximate</small>
          <label>
            Import JSON
            <input
              type="file"
              accept=".json"
              aria-label="Import incident evidence"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  if (file.size > 500000) throw Error('Maximum 500 KB');
                  load(parseCase(JSON.parse(await file.text())));
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <a
            download="incident-evidence.json"
            href={
              'data:application/json;charset=utf-8,' +
              encodeURIComponent(
                JSON.stringify(builtIn ? { ...record, id: 'Imported ' + record.id } : record, null, 2),
              )
            }
          >
            Download editable JSON
          </a>
        </div>
        <div>
          <small>
            LAST DOCUMENTED EVENT · T+{clock(at)} / {clock(end)}
          </small>
          <h3>{point.text}</h3>
          <p>
            {point.lat != null && point.lat + '°, ' + point.lon + '° · '}
            {point.altitudeFt != null && point.altitudeFt + ' ft · '}
            {point.iasKt != null && point.iasKt + ' kt'}
          </p>
          <input
            type="range"
            min={0}
            max={end}
            step="any"
            aria-label="Investigation time"
            value={at}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
          <div className="xinc-controls">
            <button
              onClick={() => {
                if (at >= end) seek(0);
                play(!playing);
              }}
            >
              {playing ? 'Pause timeline' : 'Play timeline'}
            </button>
            <select aria-label="Timeline speed" value={rate} onChange={(e) => speed(+e.target.value)}>
              {[1, 10, 30, 120, 600].map((k) => (
                <option key={k} value={k}>
                  {k}×
                </option>
              ))}
            </select>
          </div>
          <div className="xinc-events">
            {record.points.map((p) => (
              <button
                key={p.second}
                aria-pressed={p === point}
                onClick={() => {
                  seek(p.second);
                  play(false);
                }}
              >
                <strong>
                  {p.approximate ? '~' : ''}
                  {clock(p.second)}
                </strong>
                {p.text}
              </button>
            ))}
          </div>
          {builtIn && (
            <button disabled={!loadRoute} onClick={loadRoute}>
              Load simulated case route
            </button>
          )}

        </div>
      </div>
    </section>
  );
}
export function incidentIssue(plan: IncidentPlan | undefined, t: FlightTelemetry) {
  if (!plan) return '';
  try {
    const { entries } = resolvePlan(plan);
    if (
      entries.some(
        ({ trigger }) =>
          trigger.kind === 'after' &&
          trigger.when === 'response' &&
          !observeFailure(failures[trigger.channel][0], {}),
      )
    )
      return 'The parent has no independent signal. Select confirmation or a different parent.';
    if (t.incidentAvailable == null || t.incidentApplied !== 0 || t.incidentDirty !== 0)
      return 'Check native failure support and reset any unresolved session.';
    if (entries.some((e) => !canSchedule(t, e.channel)))
      return 'Selected failures are unavailable or already configured in X-Plane.';
  } catch {
    return 'Check event limits and dependencies. Each chain must reference an earlier event.';
  }
  return '';
}
const defaultTrigger: Trigger = { kind: 'stage', stage: 'Cruise' };
export function IncidentEditor({
  plan,
  change,
  record,
  leg,
  t,
  armed,
  arm,
}: {
  plan?: IncidentPlan;
  change: (v?: IncidentPlan) => void;
  record: IncidentCase;
  leg: FlightLeg;
  t: FlightTelemetry;
  armed: boolean;
  arm: (v: boolean) => void;
}) {
  const [preset, setPreset] = useState(0);
  const events = plan?.mode === 'scheduled' ? plan.events : [];
  const unused = (i: number) => !events.some((e) => e.channel === i);
  const first = failures.findIndex((_, i) => canSchedule(t, i) && unused(i));
  const next = first < 0 ? failures.findIndex((_, i) => unused(i)) : first;
  return (
    <div className="xinc">
      <small>FLIGHT SCENARIO</small>
      <select
        disabled={!!leg.scenarioId}
        aria-label="Flight scenario"
        value={!plan ? 'off' : plan.mode === 'scheduled' ? 'scheduled' : 'historical'}
        onChange={(e) => {
          change(
            e.target.value === 'off'
              ? undefined
              : e.target.value === 'scheduled'
                ? {
                    mode: 'scheduled',
                    events: failureTemplates[preset]?.events ?? [{ channel: Math.max(0, next), trigger: defaultTrigger }],
                  }
                : incidentCases.includes(record)
                  ? { mode: 'historical', caseId: record.id }
                  : { mode: 'imported', record },
          );
        }}
      >
        <option value="off">Normal flight</option>
        <option value="scheduled">Scheduled failures</option>
        {!leg.plannedMission && <option value="historical">Historical reconstruction</option>}
      </select>
      {plan && (
        <div className="xmc-inc-compact">
          {plan.mode === 'scheduled' ? (
            <>
              <select
                aria-label="Scenario template"
                value={preset}
                onChange={(e) => {
                  const idx = +e.target.value;
                  setPreset(idx);
                  change({
                    ...plan,
                    mode: 'scheduled',
                    events: failureTemplates[idx]?.events ?? plan.events,
                  });
                }}
              >
                {failureTemplates.map(({ title }, i) => (
                  <option key={title} value={i}>
                    {title}
                  </option>
                ))}
              </select>
              <label className="xmc-inc-check">
                <input
                  type="checkbox"
                  aria-label="Automatic diversion"
                  checked={!!plan.automaticDiversion}
                  onChange={(e) => change({ ...plan, automaticDiversion: e.target.checked })}
                />
                Automatic diversion
              </label>
            </>
          ) : (
            <div className="xmc-plan-chips">
              <span className="xmc-plan-chip">{record.origin} → {record.destination}</span>
              <span className="xmc-plan-chip">{record.id}</span>
            </div>
          )}
          <label className="xmc-inc-check">
            <input type="checkbox" checked={armed} onChange={(e) => arm(e.target.checked)} />
            Arm scenario ({plan.mode === 'scheduled' ? events.length : record.points.filter((v) => v.channel != null).length})
          </label>
        </div>
      )}
    </div>
  );
}
export function IncidentStatus({ report: r }: { report: IncidentReport }) {
  const activeCount = r.events.filter((e) => e.requested).length;
  return (
    <div className="xinc">
      <div className="xmc-readout-head">
        <b>SCENARIO · T+{clock(r.elapsed)}</b>
        <span className="xmc-plan-chip is-warn">{activeCount}/{r.events.length} ACTIVE</span>
      </div>
      <div className="xmc-plan-chips">
        {r.events.slice(0, 3).map((e) => (
          <span key={e.channel} className={`xmc-plan-chip${e.requested ? ' is-warn' : ''}`}>
            {failureNames[e.channel]}
          </span>
        ))}
        {r.decisions?.slice(-1).map((d, i) => (
          <span key={i} className="xmc-plan-chip is-ok">
            {d.action.toUpperCase()} {d.selected}
          </span>
        ))}
      </div>
      <div className="xmc-ro-grid">
        <div className="xmc-ro-cell"><small>PEAK BANK</small><b>{r.maxBank.toFixed(1)}°</b></div>
        <div className="xmc-ro-cell"><small>MIN IAS</small><b>{r.minIas?.toFixed(0) ?? '—'} kt</b></div>
      </div>
    </div>
  );
}
