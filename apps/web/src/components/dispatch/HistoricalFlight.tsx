import {FlightPlanner,PlanPreview,emptyPlan,matchesPlan,missionRequest} from './FlightPlanner';
import {incidentCases} from '@xplane/shared';
import { FlightResult, PhysicsPanel, PhysicsReadout } from './PhysicsPanel';
import { FlightCatalog } from './FlightCatalog';
import { FlightReview, RouteProfile } from './FlightReview';
import { useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Circle, History, Pause, Play, Square } from 'lucide-react';
import { playerProfile, type FlightLeg, type LivePoint } from '@xplane/shared';
import type { useControlSocket } from '../../network/useControlSocket';
import { AviationChart } from '../flight-deck/AviationChart';

const utc = (at: number) => new Date(at).toISOString().slice(11, 19);
const date = (at: number) => new Date(at).toISOString().slice(0, 10);
const fmt = (value?: number, n = 0) => (value == null ? '—' : value.toFixed(n));
const minutes = (leg: FlightLeg) => Math.ceil((leg.end - leg.start) / 60000);
function state(p: LivePoint) {
  if (p.ground) return p.speedMps > 35 ? 'Runway roll' : p.speedMps > 1 ? 'Taxi' : 'Stationary';
  return p.climbMps > 1 ? 'Climb' : p.climbMps < -1 ? 'Descent' : 'Level flight';
}
interface Props {
  planning:boolean;
  socket: ReturnType<typeof useControlSocket>;
  tabs: ReactNode;
  checks: ReadonlyArray<readonly [boolean | undefined, string]>;
  initialHex: string;
}
export function HistoricalFlight({ planning, socket, tabs, checks, initialHex }: Props) {
  const {
    archive,
    conditions,
    connected,
    send,
    notice,
    serverStatus: { liveFlight: live, simulator: sim },
  } = socket;
  const [code, setCode] = useState(''),
    [hex, setHex] = useState(initialHex);
  const [sourceMode, setSourceMode] = useState<'catalog' | 'icao' | 'file'>('catalog');
  const record = incidentCases[0];
  const [draft,setDraft]=useState(emptyPlan);
  const [planToken,setPlanToken]=useState('');
  const [generated,setGenerated]=useState('');
  const [planError,setPlanError]=useState('');
  const [day, setDay] = useState(date(Date.now() - 86400000));
  const [recorderFile, setRecorderFile] = useState(''),
    [traceFile, setTraceFile] = useState('');
  const [pending, setPending] = useState(false),
    [loading, setLoading] = useState(false);
  const [id, setId] = useState(''),
    [cursor, setCursor] = useState(0);
  const [seek, setSeek] = useState<number | null>(null);
  const [rate, setRate] = useState(1),
    [weather, setWeather] = useState(false);
  const [error, setError] = useState(''),
    [filter, setFilter] = useState('');
  const [centerView, setCenterView] = useState<'map' | 'review'>('map');
  const [rightTab, setRightTab] = useState<'dispatch' | 'report'>('dispatch');
  const replay = live?.replay,
    active = !!replay,
    physics = !!replay?.physics,
    progress = replay?.progress,
    owner = live?.owner;
  const selectedId=replay?.id??(planning?generated:id);
  const leg=archive?.legs.find(l=>l.id===selectedId&&(active||(planning?matchesPlan(draft,l):!l.plannedMission)));
  const samples = conditions?.id === leg?.id ? conditions?.samples : undefined;
  const rows = archive?.legs.filter((l) => l.callsign.includes(filter.trim().toUpperCase())) ?? [];
  const at = active ? (seek ?? live?.target?.at ?? replay.start) : cursor;
  const preview = leg?.preview.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a));
  const p = physics ? progress?.actual : active && seek === null ? live?.target : preview;
  const wx =
    (physics ? live?.target?.weather : p?.weather) ??
    ((active ? replay.weather : weather)
      ? samples?.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a))
      : undefined);
  const covered = leg?.preview.filter((x) => x.ground);
  const stage =
    p &&
    leg &&
    !p.ground &&
    covered?.length &&
    p.speedMps < 110 &&
    p.climbMps > 1 &&
    covered.some((x) => x.at <= at && at - x.at < 90000)
      ? 'Takeoff'
      : p && leg && !p.ground && covered?.some((x) => x.at > at && x.at - at < 90000) && p.climbMps < 0
        ? 'Final approach'
        : p
          ? state(p)
          : '';
  const profile = playerProfile(sim);
  const ready = checks.every(([ok]) => ok) && sim.livePlugin?.replay;
  const busy = pending || !!planToken || loading || active;
  const canControl = owner && live?.phase === 'tracking';
  useEffect(() => {
    setPending(false);
    if(!archive?.planRequestId) setGenerated('');
    setFilter('');
    const only = archive?.legs.length === 1 ? archive.legs[0] : undefined;
    setId(only&&!only.plannedMission?only.id:'');
    if (only) setCursor(only.start);
    setWeather(false);
  }, [archive]);
  useEffect(() => {
    setLoading(false);
    setWeather(!!conditions?.samples);
  }, [conditions]);
  useEffect(() => {
    if(!connected){setPending(false);setLoading(false);setGenerated('');}
    if (live?.paired || !connected) setCode('');
  }, [connected, live?.paired]);
  useEffect(() => {
    if (!active) setSeek(null);
  }, [active]);
  useEffect(() => {
    setCenterView('map');
  }, [planning, leg?.id]);
  useEffect(() => {
    if (live?.evidence && !busy) setRightTab('report');
    else setRightTab('dispatch');
  }, [live?.evidence, busy, leg?.id]);
  useEffect(()=>{
    if(!planToken)return;
    if(!connected){
      setPlanError('Connection lost. Reconnect and generate the route again.');
      setPlanToken('');
      return;
    }
    if(archive?.planRequestId!==planToken)return;
    const result=archive.legs.length===1?archive.legs[0]:undefined;
    if(!archive.error&&result&&matchesPlan(draft,result)){
      setGenerated(result.id);
      setCursor(result.start);
    }else setPlanError(archive.error||'The returned route does not match this plan. Generate it again.');
    setPlanToken('');
  },[connected,archive,planToken,draft]);
  useEffect(()=>{
    if(!planToken)return;
    const timer=setTimeout(()=>{
      setPlanToken('');
      setPlanError('Planning timed out. Check the server and generate the route again.');
    },60000);
    return ()=>clearTimeout(timer);
  },[planToken]);
  function generate(){
    const token=Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('');
    setGenerated('');
    setPlanError('');
    setWeather(false);
    if(send('flight-history',{pairingCode:code.trim(),planRequestId:token,mission:missionRequest(draft)}))
      setPlanToken(token);
    else setPlanError('Could not send the plan. Check the server connection.');
  }
  function commitSeek() {
    if (active && seek != null) controls({ at: seek });
    setSeek(null);
  }
  const request = (file?: string, catalogId?: string,scenarioId?:string,recorder?:string) => {
    setError('');
    if (send('flight-history', { pairingCode: code.trim(), hex: hex.trim(), day, file, catalogId,scenarioId,recorder }))
      setPending(true);
  };
  function upload(file?: File,recorder?:string) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return setError('Choose a trace smaller than 8 MiB.');
    const reader = new FileReader();
    reader.onload = () => request(String(reader.result).split(',')[1],undefined,undefined,recorder);
    reader.onerror = () => setError('Could not read this trace.');
    reader.readAsDataURL(file);
  }
  const pair = connected && (live?.paired || !!code.trim());
  const controls = (data: object) => send('replay-control', data);

  return (
    <main className={planning?"xlf xpd-dashboard xplan":"xlf xpd-dashboard"}>
      <div className="xlf-grid">
        <section className="xlf-directory">
          {tabs}
          <div className="xlf-heading">
            <h2>{planning?'Route setup':'Flight archive'}</h2>
            <small>{planning?'RWY TO RWY':'ARCHIVE'}</small>
          </div>
          {connected && !live?.paired && (
            <label className="xmc-pair-field">
              <input
                aria-label="Pairing code"
                type="password"
                placeholder="Server pairing code"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          {planning ? (
            <FlightPlanner draft={draft} leg={leg} busy={busy} pending={!!planToken} paired={!!pair} connected={connected}
              error={planError} ready={!!leg} change={next=>{setGenerated('');setPlanError('');setDraft(next);}} generate={generate}/>
          ) : (
            <div className="xmc-replay-pane">
              <div className="xmc-subtabs" role="group" aria-label="Archive source">
                {([['catalog','CATALOG'],['icao','ICAO HEX'],['file','IMPORT FILE']] as const).map(([k,lbl])=>(
                  <button key={k} type="button" aria-pressed={sourceMode===k} onClick={()=>setSourceMode(k)}>{lbl}</button>
                ))}
              </div>
              {sourceMode !== 'file' && (
                <label className="xmc-date-field">
                  <small>UTC DATE</small>
                  <input
                    aria-label="UTC date"
                    type="date"
                    value={day}
                    max={date(Date.now())}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </label>
              )}
              {sourceMode === 'catalog' && (
                <FlightCatalog
                  socket={socket}
                  changeDay={setDay}
                  pairing={code}
                  day={day}
                  disabled={!pair || busy}
                  open={(key) => request(undefined, key)}
                />
              )}
              {sourceMode === 'icao' && (
                <div className="xmc-source-box">
                  <label>
                    <small>AIRCRAFT HEX</small>
                    <input
                      aria-label="Aircraft address"
                      placeholder="e.g. A35CFE"
                      maxLength={6}
                      value={hex}
                      onChange={(e) => setHex(e.target.value.toUpperCase())}
                    />
                  </label>
                  <button type="button" className="xlf-start" onClick={() => request()} disabled={!pair || busy || !/^[a-f0-9]{6}$/i.test(hex) || !day}>
                    Find history
                  </button>
                </div>
              )}
              {sourceMode === 'file' && (
                <div className="xmc-source-box">
                  <div className="xmc-upload-card">
                    <div className="xmc-upload-head">
                      <small>B738 RECORDER · CSV / FDR</small>
                      <a download="b738-recorder.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('time_s,lat,lon,altitude_ft,heading_deg,pitch_deg,roll_deg,ground,gs_kt,track_deg,vs_fpm,ias_kt,n1_left,n1_right,load_g\n')}>Template</a>
                    </div>
                    <label className={`xmc-file-picker${!pair || busy ? ' is-disabled' : ''}`}>
                      <span className="xmc-file-trigger">BROWSE FILE</span>
                      <span className="xmc-file-name">{recorderFile || 'No file selected'}</span>
                      <input aria-label="Open B738 recorder" type="file" disabled={!pair||busy} accept=".csv,.fdr" onChange={e=>{
                        const file=e.target.files?.[0];
                        if(file){setRecorderFile(file.name);upload(file,file.name.toLowerCase().endsWith('.fdr')?'fdr':'csv');}
                        e.target.value='';
                      }}/>
                    </label>
                  </div>
                  <div className="xmc-upload-card">
                    <small>READSB TRACE · JSON / GZ</small>
                    <label className={`xmc-file-picker${!pair || busy ? ' is-disabled' : ''}`}>
                      <span className="xmc-file-trigger">BROWSE FILE</span>
                      <span className="xmc-file-name">{traceFile || 'No file selected'}</span>
                      <input
                        aria-label="Open trace"
                        type="file"
                        disabled={!pair || busy}
                        accept=".json,.gz,.gzip"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) { setTraceFile(file.name); upload(file); }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
              {(error || (!archive?.planRequestId&&archive?.error)) && <p role="alert">{error || archive?.error}</p>}
              {pending ? (
                <p role="status">Reading trace…</p>
              ) : archive?.planRequestId || !archive?.legs.length ? (
                null
              ) : (
                <div className="xmc-seg-box">
                  <label>
                    <input
                      aria-label="Filter segments"
                      placeholder="Filter callsign"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    />
                  </label>
                  <div className="xlf-row"><small>FLIGHT</small><small>UTC</small><small>MIN</small></div>
                  <div className="xlf-results">
                    {rows.map((l) => (
                      <button
                        type="button"
                        className="xlf-row"
                        key={l.id}
                        aria-pressed={leg === l}
                        disabled={busy}
                        onClick={() => {
                          setCursor(l.start);
                          setId(l.id);
                          setWeather(false);
                        }}
                      >
                        <span><b>{l.callsign}</b><small>{l.registration || l.hex}</small></span>
                        <span>{utc(l.start).slice(0, 5)}</span>
                        <span>{minutes(l)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
        <section className="xlf-track">
          <div className="xlf-heading">
            <div>
              <h2>{leg?.callsign ?? (planning?'ROUTE MAP':live?.source?.callsign ?? 'ROUTE MAP')}</h2>
              <small>
                {leg?.plannedMission&&leg.plan
                  ? leg.plan.departure.name+' → '+leg.plan.arrival.name+' · '+Math.round(leg.plan.distanceM/1852)+' NM'
                  : leg ? date(leg.start) + ' · ' + leg.hex.toUpperCase() + ' · ' + leg.count + ' FIXES'
                  : planning ? 'DISPATCH PREVIEW' : 'ARCHIVE VIEW'}
              </small>
            </div>
            <div className="xmc-center-head-right">
              {leg && !leg.scenarioId && !leg.plannedMission && (
                <div className="xmc-center-toggle" role="group" aria-label="Center view">
                  <button type="button" aria-pressed={centerView === 'map'} onClick={() => setCenterView('map')}>MAP</button>
                  <button type="button" aria-pressed={centerView === 'review'} onClick={() => setCenterView('review')}>REVIEW</button>
                </div>
              )}
              <strong role="status" className={live?.phase === 'tracking' ? 'xlf-confirmed' : ''}>
                {active ? (replay.paused ? 'HOLDING' : live?.phase.toUpperCase()) : leg ? 'PREVIEW' : planning ? (planToken?'PLANNING':planError?'CHECK PLAN':'DRAFT') : 'ARCHIVE'}
              </strong>
            </div>
          </div>
          {progress?.faultControl&&progress.faultControl.mode!=='normal'&&<p role="alert">FAULT CONTROL · {progress.faultControl.mode.toUpperCase()} · {progress.faultControl.reasons.join(' · ')}</p>}
          {leg?.plan?.navigation&&<p className="xmc-route-strip">AIRAC {leg.plan.navigation.cycle} · {leg.plan.navigation.airways.join(' / ')} · {leg.plan.navigation.cruiseAltitudeFt} FT · MORA {leg.plan.navigation.moraMaxFt} FT</p>}
          <div className="xmc-map-stage">
            {centerView === 'review' && leg && !leg.scenarioId && !leg.plannedMission ? (
              <div className="xmc-review-scroll">
                <FlightReview leg={leg} weather={samples} jump={active ? undefined : (atMs) => { setCursor(atMs); setCenterView('map'); }} />
              </div>
            ) : p ? (
              <AviationChart
                key={leg?.id}
                initialMode="street"
                routeTrack={p.track}
                live={true}
                history={progress?.incident?.decisions?.slice().reverse().find(d=>d.track)?.track?.map((x,i)=>({at:i,latitude:x.lat,longitude:x.lon})) ?? leg?.preview.map((x) => ({ at: x.at, latitude: x.lat, longitude: x.lon })) ?? []}
                t={{
                  latitudeDegrees: p.lat,
                  longitudeDegrees: p.lon,
                  headingDegrees: p.heading ?? p.track,
                  flightPathDegrees: (Math.atan2(p.climbMps, p.speedMps) * 180) / Math.PI,
                }}
              />
            ) : planning&&!active ? <PlanPreview draft={draft} pending={!!planToken} error={planError}/> : (
              <div className="xlf-empty">
                <History size={34} strokeWidth={1.2} />
                <b>{physics ? 'Waiting for flight telemetry' : 'Choose a recorded segment'}</b>
              </div>
            )}
          </div>
          {leg && (
            <div className="xlf-timeline">
              <RouteProfile leg={leg} at={at} />
              <div>
                <small>{utc(leg.start)}</small>
                <b>{physics ? 'REF · ' : ''}{utc(at)} UTC</b>
                <small>{utc(leg.end)}</small>
              </div>
              <input
                type="range"
                aria-label={planning?'Route preview position':'Replay time'}
                min={leg.start}
                max={leg.end - 1}
                step={1}
                value={Math.min(at, leg.end - 1)}
                disabled={physics || (active && !canControl)}
                onChange={(e) => active ? setSeek(e.target.valueAsNumber) : setCursor(e.target.valueAsNumber)}
                onKeyUp={commitSeek}
                onPointerUp={commitSeek}
                onPointerCancel={() => setSeek(null)}
                onBlur={commitSeek}
              />
              <div>
                {active && !physics && (
                  <button type="button" disabled={!canControl} onClick={() => controls({ paused: !replay.paused })}>
                    {replay.paused ? <Play size={14} /> : <Pause size={14} />}
                    {replay.paused ? 'Resume' : 'Pause'}
                  </button>
                )}
                <span>{physics ? (progress?.stage ?? 'Loading runway') : stage}</span>
                {!planning&&<select
                  aria-label="Replay speed"
                  disabled={physics || (active && !canControl)}
                  value={replay?.rate ?? rate}
                  onChange={(e) => active ? controls({ rate: Number(e.target.value) }) : setRate(Number(e.target.value))}
                >
                  {[0.5, 1, 2, 4].map((n) => <option key={n} value={n}>{n}×</option>)}
                </select>}
              </div>
            </div>
          )}
          {p && (!planning||active) && (
            <div className="xlf-values">
              {[
                ['ALT · FT', p.ground ? 'GND' : fmt(p.mslM / 0.3048)],
                ['GS · KT', fmt((p.speedMps * 3600) / 1852)],
                ['TRK · °', fmt(p.track, 1)],
                ['V/S · FPM', fmt((p.climbMps * 60) / 0.3048)],
                ['HDG · °', fmt(p.heading, 1)],
                ['PITCH · °', fmt(p.pitch, 1)],
                ['BANK · °', fmt(p.roll, 1)],
                ['SRC', physics ? 'X-PLANE' : active ? 'REPLAY' : 'PREVIEW'],
              ].map(([k, v]) => (
                <div key={k}><small>{k}</small><b className={v==='—'?'xmc-dim-val':''}>{v}</b></div>
              ))}
            </div>
          )}

        </section>
        <section className="xlf-sync">
          <div className="xmc-sync-top">
            <div className="xlf-heading">
              <h2>X-PLANE 12</h2>
              <small>{sim.simPaused ? 'PAUSED' : (sim.livePlugin?.state.toUpperCase() ?? 'OFFLINE')}</small>
            </div>
            <div className="xlf-checks">
              {checks.map(([ok, label], i) => {
                const pass = ok && (i !== 0 || sim.livePlugin?.replay);
                return (
                  <span key={label} className={pass ? 'xlf-check' : ''}>
                    {pass ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                    {i === 0 && !planning ? 'Replay plugin' : label}
                  </span>
                );
              })}
            </div>
            {sim.telemetryFresh && profile.issue && <p role="alert">{profile.issue}</p>}
            {planning?<div className="xplan-launch">
              <h2>PHYSICS FLIGHT</h2>
              <small>SIM WEATHER · 1×</small>
            </div>:<div className="xlf-weather">
              <h2>ROUTE WEATHER</h2>
              {!active && (
                <button
                  type="button"
                  className="xmc-btn-sec"
                  disabled={!leg || !!leg.plannedMission || busy}
                  onClick={() => {
                    if (weather) setWeather(false);
                    else if (samples) setWeather(true);
                    else if (send('flight-weather', leg?.id)) setLoading(true);
                  }}
                >
                  {loading ? 'Loading…' : weather ? 'Use simulator weather' : 'Load historical weather'}
                </button>
              )}
              {conditions?.id === leg?.id && conditions?.error && <p role="alert">{conditions.error}</p>}
              {wx ? (
                <p>
                  {fmt(wx.qnh, 1)} hPa · {fmt(wx.seaC, 1)} °C · Wind {fmt(wx.winds[0].direction)}°/{fmt(wx.winds[0].speed * 1.94384)}kt
                </p>
              ) : (
                <p>Simulator weather</p>
              )}
            </div>}
            {leg && leg.route?.aircraft !== 'B738' && <p>Analysis only · B738 required</p>}
            {!planning && weather && !sim.livePlugin?.weather && <p role="alert">Weather control unavailable</p>}
            {live?.phase==='stopped' && !busy && !live.evidence && <>
              {!live.paired && <p>Pairing required</p>}
              <button type="button" className="xmc-btn-sec" disabled={!pair} onClick={()=>send('last-flight-report',{pairingCode:code.trim()})}>
                Last flight report
              </button>
            </>}
            {!busy && live?.evidence && leg?.route?.aircraft === 'B738' && (
              <div className="xmc-subtabs xmc-right-tabs" role="group" aria-label="Right panel view">
                <button type="button" aria-pressed={rightTab === 'dispatch'} onClick={() => setRightTab('dispatch')}>DISPATCH</button>
                <button type="button" aria-pressed={rightTab === 'report'} onClick={() => setRightTab('report')}>LAST FLIGHT</button>
              </div>
            )}
            {!live?.evidence && live?.message && <p role="alert">{live.message}</p>}
            {notice && <p role="alert">{notice.message}</p>}
            {active && !physics && (
              <p className="xmc-player-strip">
                {fmt(sim.telemetry.latitudeDegrees ?? undefined, 4)}° / {fmt(sim.telemetry.longitudeDegrees ?? undefined, 4)}° · {fmt(sim.telemetry.altitudeFeet ?? undefined)} FT
              </p>
            )}
            {physics && progress && <PhysicsReadout progress={progress} sim={sim} />}
            {!busy && live?.evidence && (rightTab === 'report' || leg?.route?.aircraft !== 'B738') && (
              <FlightResult report={live.evidence} />
            )}
            {!busy && leg?.route?.aircraft === 'B738' && (!live?.evidence || rightTab === 'dispatch') && (
              <PhysicsPanel
                key={leg.id + profile.name}
                record={record} weatherEnabled={!planning&&weather}
                leg={leg}
                sim={sim}
                ready={!!ready && (planning || !weather || !!sim.livePlugin?.weather)}
                launch={(options) => send('route-start', { id: leg.id, weather:!planning&&weather, ...options })}
              />
            )}
          </div>
          {(active || !planning) && <div className="xmc-sync-bottom">
            {(!planning||active)&&<p className="xmc-sync-note">
              {physics
                ? (progress?.stage ?? 'Loading runway')
                : live?.phase === 'positioning'
                  ? 'Positioning…'
                  : 'Ready to replay'}
            </p>}
            {physics && owner && progress?.stage === 'Final approach' && !progress.attempts && (
              <button type="button" className="xlf-goaround" onClick={() => send('route-go-around')}>
                Go around
              </button>
            )}
            {active ? (
              <button type="button" className="xlf-stop" disabled={!owner} onClick={() => send('live-stop')}>
                <Square size={14} />
                {owner ? (physics ? 'Stop flight' : 'Stop replay') : 'In use by another console'}
              </button>
            ) : !planning&&(
              <button
                type="button"
                className="xlf-start"
                disabled={
                  busy ||
                  !ready ||
                  !leg ||
                  !!leg.scenarioId || !!leg.plannedMission || leg.route?.aircraft !== 'B738' ||
                  (weather && !sim.livePlugin?.weather)
                }
                onClick={() => send('replay-start', { id, at: cursor, rate, weather })}
              >
                <Play size={15} />
                Start replay
              </button>
            )}
          </div>}
        </section>
      </div>
    </main>
  );
}
