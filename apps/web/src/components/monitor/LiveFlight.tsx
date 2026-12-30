import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, Search, Square, Plane, CheckCircle2, Circle } from 'lucide-react';
import { playerProfile, type LiveAircraft, type LivePoint } from '@xplane/shared';
import type { useControlSocket } from '../../network/useControlSocket';
import { HistoricalFlight } from './HistoricalFlight';
import { AviationChart } from './AviationChart';
import '../../styles/live-flight.css';

const fmt = (x?: number | null, digits = 0) => x == null ? '—' : x.toFixed(digits);
const feet = (p?: LivePoint | null) => p ? fmt(p.mslM/.3048) : '—';
const knots = (p?: LivePoint | null) => p ? fmt(p.speedMps*3600/1852) : '—';
const utc = (ms: number) => new Date(ms).toISOString().slice(11,19)+' UTC';
export function filterFlights(aircraft: LiveAircraft[], query: string) {
  const key = query.trim().toUpperCase();
  return aircraft.filter(p => [p.callsign,p.registration,p.hex].some(s => s.toUpperCase().includes(key)));
}

export function LiveFlight({socket,visible}:{socket:ReturnType<typeof useControlSocket>;visible:boolean}) {
  const { directory, serverStatus, connected, send, notice } = socket;
  const { liveFlight: live, simulator: sim } = serverStatus;
  const [code,setCode] = useState(''), [query,setQuery] = useState(''), [hex,setHex] = useState('');
  const [view,setView]=useState<'live'|'plan'|'history'>('live');
  const [busy,setBusy] = useState(false);
  const [history,setHistory] = useState<{at:number; latitude:number; longitude:number}[]>([]);
  const running = live && !['idle','stopped'].includes(live.phase);
  const selected = directory?.aircraft.find(row => row.hex === hex);
  const aircraft = live?.source ?? (running && !live?.owner ? null : selected);
  const target = live?.target;
  const point = target ?? aircraft;
  const results = useMemo(()=>filterFlights(directory?.aircraft ?? [],query),[directory,query]);
  const tracking = live?.phase === 'tracking' || live?.phase === 'predicting';
  const profile = playerProfile(sim);
  const checks = [
    [connected && sim.transport === 'native' && sim.telemetryFresh && !!sim.livePlugin, 'Native plugin'],
    [sim.outputEnabled,'Output enabled'],
    [!profile.issue, profile.name === 'Laminar Research 737-800' ? 'B737-800 loaded' : profile.name],
    [!serverStatus.armed && sim.nativeArmed === false && sim.simPaused === false &&
      !!sim.livePlugin && !['busy','unsupported'].includes(sim.livePlugin.state), 'Controls clear'],
  ] as const;
  const ready = checks.every(([ok])=>ok);
  useEffect(()=>{setBusy(false); if(!connected) { setCode(''); setHex(''); }},[directory,connected]);
  useEffect(()=>{if(live?.paired) setCode('');},[live?.paired]);
  useEffect(()=>{setHistory([]);},[aircraft?.hex,running]);
  useEffect(()=>{
    if (!target || live?.replay) return;
    setHistory(prev => {
      const last = prev.at(-1);
      return last && target.at-last.at < 500 ? prev : [...prev.slice(-1199),{at:target.at,latitude:target.lat,longitude:target.lon}];
    });
  },[target]);
  if(!visible) return null;
  const refresh = () => {
    if (send('live-directory',{pairingCode: code.trim()})) {setBusy(true); setHex('');}
  };
  const current=running?(live?.replay?(live.replay.plannedMission?'plan':'history'):'live'):view;
  const tabs=<div className="xlf-tabs" role="group" aria-label="Flight mode">
    {([['live','LIVE'],['plan','PLAN'],['history','REPLAY']] as const).map(([key,label])=>
      <button key={key} type="button" aria-pressed={current===key} disabled={running} onClick={()=>setView(key)}>{label}</button>)}
  </div>;
  if (current!=='live') return <HistoricalFlight planning={current==='plan'} socket={socket} tabs={tabs} checks={checks} initialHex={hex}/>;
  return <main className="xlf xpd-dashboard">
    <div className="xlf-grid">
      <section className="xlf-directory">
        {tabs}
        <div className="xlf-heading"><h2>LIVE ADS-B</h2><small>{directory ? results.length+' ACTIVE' : 'adsb.lol'}</small></div>
        <form className="xmc-live-search" onSubmit={e=>{e.preventDefault();refresh();}}>
          {!connected || live?.paired ? <label><Search size={14}/><input aria-label="Filter flights" disabled={!connected} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Callsign, reg or hex"/></label>
            : <label><input aria-label="Pairing code" value={code} type="password" autoComplete="off" placeholder="Server pairing code" onChange={e=>setCode(e.target.value)}/></label>}
          <button type="submit" className="xmc-btn-sec" disabled={!connected || busy || running || (!live?.paired && !code.trim())} aria-label={!connected || live?.paired?'Refresh flights':'Find flights'}>
            {!connected || live?.paired ? <RefreshCw size={14}/> : 'Find'}</button>
        </form>
        {directory?.error && <p role="alert">{directory.error}</p>}
        {busy ? <p role="status">Querying ADS-B…</p> :
          !directory ? <p className="xmc-empty-note">{connected ? (live?.paired ? 'Click Refresh to load live traffic' : 'Enter pairing code to load live traffic') : 'Waiting for XMC server…'}</p> :
          !results.length && !directory.error ? <p className="xmc-empty-note">No matching flights</p> : null}
        {!busy && results.length>0 && <div className="xmc-seg-box">
          <div className="xlf-row"><small>CALLSIGN</small><small>ALT FT</small><small>GS KT</small></div>
          <div className="xlf-results">{results.slice(0,80).map(row =>
            <button type="button" className="xlf-row" disabled={running} aria-pressed={row.hex===aircraft?.hex} key={row.hex} onClick={()=>setHex(row.hex)}>
              <span><b>{row.callsign}</b><small>{row.registration || row.hex.toUpperCase()}</small></span>
              <span>{feet(row)}</span><span>{knots(row)}</span>
            </button>)}</div>
          <footer>{results.length>80?'Top 80 · ':''}{utc(results[0].at)}</footer>
        </div>}
      </section>
      <section className="xlf-track">
        <div className="xlf-heading"><div><h2>{aircraft?.callsign ?? 'ROUTE MAP'}</h2>
          <small>{aircraft ? [aircraft.registration,aircraft.hex.toUpperCase()].filter(Boolean).join(' · ') : 'SELECT TRAFFIC'}</small></div>
          <strong role="status" className={tracking?'xlf-confirmed':''}>{running ? live.phase.toUpperCase() : selected?'PREVIEW':live?.phase.toUpperCase() ?? 'OFFLINE'}</strong></div>
        <div className="xmc-map-stage">
          {point ? <AviationChart key={aircraft?.hex} initialMode="street" live={true} history={history}
            t={{latitudeDegrees:point.lat,longitudeDegrees:point.lon,headingDegrees:point.track,flightPathDegrees:Math.atan2(point.climbMps,point.speedMps)*180/Math.PI}}/> :
            <div className="xlf-empty"><Plane size={34} strokeWidth={1.2}/><b>Select an airborne flight</b></div>}
        </div>
        <div className="xlf-values">
          {[['ALT · FT',feet(point)],['GS · KT',knots(point)],['TRK · °',fmt(point?.track,1)],
            ['V/S · FPM', point ? fmt(point.climbMps*60/.3048) : '—']].map(([k,v])=><div key={k}><small>{k}</small><b className={v==='—'?'xmc-dim-val':''}>{v}</b></div>)}
        </div>
        {target && <footer>HDG {fmt(target.heading,1)}° · PITCH {fmt(target.pitch,1)}° · BANK {fmt(target.roll,1)}° · {live!.delayMs/1000}s DELAY{live?.ageMs != null ? ` · FIX ${fmt(live.ageMs/1000,1)}s` : ''}</footer>}
      </section>
      <section className="xlf-sync">
        <div className="xmc-sync-top">
          <div className="xlf-heading"><h2>X-PLANE 12</h2><small>{sim.livePlugin?.state.toUpperCase() ?? 'OFFLINE'}{sim.simPaused?' · PAUSED':''}</small></div>
          <div className="xlf-checks">{checks.map(([ok,label])=><span key={label} className={ok?'xlf-check':''}>
            {ok?<CheckCircle2 size={14}/>:<Circle size={14}/>}{label}</span>)}</div>
          {tracking && <div className="xlf-player">
            <small>PLAYER READBACK</small>
            <p>{fmt(sim.telemetry.latitudeDegrees,4)}° / {fmt(sim.telemetry.longitudeDegrees,4)}° · {fmt(sim.telemetry.altitudeFeet)} FT · {fmt(sim.telemetry.headingDegrees,1)}°</p>
          </div>}
          {live?.message && <p role="alert">{live.message}</p>}
          {notice && <p role="alert">{notice.message}</p>}
        </div>
        <div className="xmc-sync-bottom">
          <p className="xmc-sync-note">{!connected ? 'Server disconnected' :
            live?.phase==='buffering' ? 'Buffering…' :
            live?.phase==='positioning' ? 'Positioning…' :
            running ? 'Sync active' :
            !checks[0][0] ? 'Native plugin required' :
            !sim.outputEnabled ? 'Control output disabled' :
            !checks[2][0] ? profile.issue :
            sim.simPaused ? 'Sim paused · unpause to sync' :
            !ready ? 'Controls unavailable' :
            'Ready to sync'}</p>
          {running ? <button type="button" className="xlf-stop" disabled={!live.owner} onClick={()=>send('live-stop')}><Square size={14}/>{live.owner ? 'Stop sync' : 'In use by another console'}</button>
            : <button type="button" className="xlf-start" disabled={!ready || !selected || busy} onClick={()=>send('live-start',hex)}>Start sync <ArrowRight size={15}/></button>}
        </div>
      </section>
    </div>
  </main>;
}
