import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { FlightTelemetry } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { decimateTrace, isFiniteValue, tracePath, trendGroups, type TrendChannel, type TrendGroup, type TrendLane } from '../../telemetry/analytics/telemetryTrends';

interface Reference { label: string; value: number | null; color: string }
interface Event { at: number; flag: number; event: string }
const fmt = (n: number | null | undefined, digits = 1) => isFiniteValue(n) ? n.toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
const KT_TO_MS = 1852 / 3600;
const ENERGY_FACTOR = (KT_TO_MS * KT_TO_MS) / (2 * 9.80665 * 0.3048);
const energyAltOf = (p: HistoryPoint) => isFiniteValue(p.altitude) && isFiniteValue(p.tas) && p.tas >= 0 ? p.altitude + p.tas * p.tas * ENERGY_FACTOR : null;

export const TREND_INTERVALS = [[30_000, '30S'], [60_000, '1M'], [120_000, '2M'], [300_000, '5M'], [900_000, '15M']] as const;

function TrendPlot({ lane, points, first, end, focusAt, setFocus, timeAxis, showCursorTime, references, events }: {
  lane: TrendLane; points: HistoryPoint[]; first: number; end: number; focusAt: number | null;
  setFocus: (at: number | null) => void; timeAxis: boolean; showCursorTime: boolean; references: Reference[]; events: Event[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, height: 150 });
  const [hidden, setHidden] = useState<TrendChannel[]>([]);
  const [showEnergy, setShowEnergy] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width), height = Math.round(entry.contentRect.height);
      if (width > 0 && height > 0) setSize(prev => prev.width === width && prev.height === height ? prev : { width, height });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const active = lane.traces.filter(trace => !hidden.includes(trace.key));
  const scale = lane.scale ?? (lane.percent ? 100 : 1);
  const isAltLane = lane.id === 'altitude';
  const refs = references.filter(r => isFiniteValue(r.value));
  const { lo, hi, available, dataMin, dataMax } = useMemo(() => {
    const values = active.flatMap(trace => points.map(p => p[trace.key]).filter(isFiniteValue).map(n => n * scale));
    const energyVals = isAltLane && showEnergy ? points.map(energyAltOf).filter(isFiniteValue) : [];
    const all = [...values, ...energyVals, ...refs.map(r => r.value!)];
    const low = all.length ? Math.min(...all) : 0, high = all.length ? Math.max(...all) : 1;
    const pad = Math.max((high - low) * .12, Math.abs(high) * .015, .05);
    return {
      lo: low - pad,
      hi: high + pad,
      available: values.length > 0 || energyVals.length > 0,
      dataMin: values.length ? Math.min(...values) : null,
      dataMax: values.length ? Math.max(...values) : null,
    };
  }, [points, active.map(s => s.key).join(','), scale, isAltLane, showEnergy, refs.map(r => r.value).join(',')]);
  const width = Math.max(100, size.width), height = Math.max(60, size.height);
  const left = 58, right = width - 16, top = 14, bottom = Math.max(top + 14, height - (timeAxis ? 26 : 12));
  const x = (at: number) => left + ((at - first) / (end - first || 1)) * Math.max(1, right - left);
  const y = (n: number) => bottom - ((n - lo) / (hi - lo || 1)) * (bottom - top);
  const cursor = focusAt === null ? points.at(-1) : points.reduce<HistoryPoint | undefined>((closest, p) => !closest || Math.abs(p.at - focusAt) < Math.abs(closest.at - focusAt) ? p : closest, undefined);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const local = (e.clientX - r.left) / Math.max(1, r.width) * width;
    setFocus(first + Math.max(0, Math.min(1, (local - left) / Math.max(1, right - left))) * (end - first));
  };
  const ticks = height < 100 ? [0, 1] : [0, .25, .5, .75, 1];
  const digits = lane.unit === 'M' ? 3 : lane.unit === 'G' || lane.unit === 'DOT' ? 2 : lane.unit === 'KG/H' || lane.unit === 'FT MSL' || lane.unit === 'FT AGL' || lane.unit === 'FT' || lane.unit === 'FPM' || lane.unit === 'KG' ? 0 : 1;
  const showZero = available && lo < 0 && hi > 0;
  const energyPath = useMemo(() => {
    if (!isAltLane || !showEnergy) return '';
    const dec = decimateTrace(points, 'altitude', Math.max(240, Math.floor(width / 2)));
    let d = '', cont = false, prevAt: number | null = null;
    for (const p of dec) {
      const e = energyAltOf(p);
      if (e === null) { cont = false; prevAt = null; continue; }
      if (prevAt !== null && p.at - prevAt > 5000) cont = false;
      d += `${cont ? 'L' : 'M'}${x(p.at).toFixed(2)} ${y(e).toFixed(2)} `;
      cont = true; prevAt = p.at;
    }
    return d;
  }, [isAltLane, showEnergy, points, width, first, end, lo, hi, left, right, top, bottom]);
  const cursorEnergy = isAltLane && cursor ? energyAltOf(cursor) : null;
  const focusX = focusAt !== null ? Math.max(left + 32, Math.min(right - 32, x(focusAt))) : 0;

  return <div className="xmc-trend-lane">
    <div className="xmc-trend-label">
      <div className="xmc-trend-head">
        <strong>{lane.title}</strong>
        <small>{lane.unit}</small>
      </div>
      <div className="xmc-trend-series">
        {lane.traces.map(trace => {
          const value = cursor?.[trace.key];
          const shown = !hidden.includes(trace.key);
          const valText = fmt(isFiniteValue(value) ? value * scale : null, digits);
          return <button key={trace.key} type="button" aria-pressed={shown} title={shown ? 'Hide ' + trace.label : 'Show ' + trace.label}
            onClick={() => setHidden(old => shown ? [...old, trace.key] : old.filter(k => k !== trace.key))}>
            <i style={{background: trace.color}}/><span>{trace.label}</span><b className={valText === '—' ? 'xmc-dim-val' : ''}>{valText}</b>
          </button>;
        })}
        {isAltLane && <button type="button" aria-pressed={showEnergy} title={showEnergy ? 'Hide Energy Height (He)' : 'Show Energy Height (He)'}
          onClick={() => setShowEnergy(s => !s)}>
          <i style={{background: '#7dd3fc'}}/><span>HE</span><b className={cursorEnergy === null ? 'xmc-dim-val' : ''}>{fmt(cursorEnergy, 0)}</b>
        </button>}
      </div>
      {available && <div className="xmc-trend-bounds">
        <span>MIN {fmt(dataMin, digits)}</span>
        <span>MAX {fmt(dataMax, digits)}</span>
      </div>}
    </div>
    <div className="xmc-trend-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={lane.title + ' observed telemetry trend'}
        onPointerMove={onMove} onPointerLeave={() => setFocus(null)}>
        <rect x={left} y={top} width={Math.max(1, right - left)} height={Math.max(1, bottom - top)} fill="#08090c" stroke="#1e222b" strokeWidth="1"/>
        {ticks.map(f => <g key={f}><line x1={left} x2={right} y1={top + f * (bottom - top)} y2={top + f * (bottom - top)} stroke="#1e222b" strokeDasharray={f === 0 || f === 1 ? undefined : '2 4'}/>
          <text x={left - 8} y={top + f * (bottom - top) + 3.5} textAnchor="end" fill="#a1a8b6" fontSize="9.5">{available || refs.length ? fmt(hi - f * (hi - lo), Math.abs(hi - lo) < 5 ? 2 : 0) : '—'}</text></g>)}
        {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={left + f * (right - left)} x2={left + f * (right - left)} y1={top} y2={bottom} stroke="#171a22"/>
          {timeAxis && <text x={left + f * (right - left)} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'} y={height - 6} fill="#a1a8b6" fontSize="9.5">{points.length ? new Date(first + f * (end - first)).toLocaleTimeString('en-US', { hour12: false }) : '—'}</text>}</g>)}
        {showZero && <line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke="#444c5c" strokeWidth="1"/>}
        {refs.map(r => <g key={r.label}><line x1={left} x2={right} y1={y(r.value!)} y2={y(r.value!)} stroke={r.color} strokeDasharray="5 4" strokeOpacity=".8"/><text x={right - 5} y={y(r.value!) - 3} textAnchor="end" fill={r.color} fontSize="9">{r.label} {fmt(r.value,0)}</text><title>{r.label}: {fmt(r.value,1)} kt (current reference)</title></g>)}
        {events.filter(e => e.at >= first && e.at <= end).slice(-80).map((e, i) => <line key={i} x1={x(e.at)} x2={x(e.at)} y1={top} y2={bottom} stroke={e.event === 'raised' ? '#f87171' : '#7dd3fc'} strokeDasharray="2 5" opacity=".5"><title>Advisory {e.flag} · {e.event} · {new Date(e.at).toLocaleTimeString()}</title></line>)}
        {energyPath && <path d={energyPath} fill="none" stroke="#7dd3fc" strokeWidth="1.4" strokeDasharray="5 3" strokeOpacity=".85"/>}
        {active.map(trace => {
          const plot = decimateTrace(points, trace.key, Math.max(240, Math.floor(width / 2)));
          const latest = points.at(-1), v = latest?.[trace.key];
          return <g key={trace.key}><path d={tracePath(plot, trace.key, x, y, scale)} fill="none" stroke={trace.color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"/>
            {latest && isFiniteValue(v) && <circle cx={x(latest.at)} cy={y(v * scale)} r="2.6" fill={trace.color} stroke="#08090c" strokeWidth="1"/>}</g>;
        })}
        {!available && <g>
          <rect x={(left + right) / 2 - 48} y={(top + bottom) / 2 - 11} width="96" height="22" rx="3" fill="#0f1116" stroke="#242934"/>
          <text x={(left + right) / 2} y={(top + bottom) / 2 + 3.5} fill="#9aa3b2" fontSize="10" letterSpacing="1.2" textAnchor="middle">{active.length ? 'NO DATA' : 'MUTED'}</text>
        </g>}
        {focusAt !== null && <g>
          <line x1={x(focusAt)} x2={x(focusAt)} y1={top} y2={bottom} stroke="#ffffff" strokeOpacity=".75" strokeDasharray="3 3"/>
          {showCursorTime && <g>
            <rect x={focusX - 31} y={top + 2} width="62" height="15" rx="2.5" fill="#11141a" stroke="#485163"/>
            <text x={focusX} y={top + 12.5} textAnchor="middle" fill="#ffffff" fontSize="9">{new Date(focusAt).toLocaleTimeString('en-US', { hour12: false })}</text>
          </g>}
        </g>}
      </svg>
    </div>
  </div>;
}

export function TelemetryTrends({ history, telemetry, live, events, group, windowMs }: {
  history: HistoryPoint[]; telemetry: FlightTelemetry; live: boolean; events: Event[];
  group: TrendGroup; windowMs: number;
}) {
  const [focus, setFocus] = useState<number | null>(null);
  const end = history.at(-1)?.at ?? Date.now();
  const first = end - windowMs;
  const visible = useMemo(() => history.filter(p => p.at >= first && p.at <= end), [history, first, end]);
  const lanes = trendGroups[group].lanes;
  const references: Reference[] = live ? [
    { label: 'VSO', value: telemetry.speedVsoKnots, color: '#94a3b8' },
    { label: 'VS', value: telemetry.speedVsKnots, color: '#7dd3fc' },
    { label: 'VFE', value: telemetry.speedVfeKnots, color: '#fbbf24' },
    { label: 'VNO', value: telemetry.speedVnoKnots, color: '#38bdf8' },
    { label: 'VNE', value: telemetry.speedVneKnots, color: '#f87171' },
  ] : [];
  return <section className="xmc-trends" aria-label="Consolidated telemetry trends">
    <div className="xmc-trend-board" style={{ gridTemplateRows: `repeat(${lanes.length}, minmax(0, 1fr))` }}>
      {lanes.map((lane, i) => <TrendPlot key={lane.id} lane={lane} points={visible} first={first} end={end} focusAt={focus} setFocus={setFocus} timeAxis={i === lanes.length - 1} showCursorTime={i === 0} references={lane.id === 'airspeed' ? references : []} events={events}/>)}
    </div>
  </section>;
}
