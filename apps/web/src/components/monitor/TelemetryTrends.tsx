import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { FlightTelemetry } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { decimateTrace, isFiniteValue, tracePath, trendGroups, type TrendChannel, type TrendGroup, type TrendLane } from '../../telemetry/telemetryTrends';

interface Reference { label: string; value: number | null; color: string }
interface Event { at: number; flag: number; event: string }
const fmt = (n: number | null | undefined, digits = 1) => isFiniteValue(n) ? n.toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
const intervals = [[30_000, '30s'], [60_000, '1m'], [120_000, '2m'], [300_000, '5m'], [900_000, '15m']] as const;
const groupIds = Object.keys(trendGroups) as TrendGroup[];

function TrendPlot({ lane, points, first, end, focusAt, setFocus, timeAxis, references, events }: {
  lane: TrendLane; points: HistoryPoint[]; first: number; end: number; focusAt: number | null;
  setFocus: (at: number | null) => void; timeAxis: boolean; references: Reference[]; events: Event[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, height: 130 });
  const [hidden, setHidden] = useState<TrendChannel[]>([]);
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
  const scale = lane.percent ? 100 : 1;
  const refs = references.filter(r => isFiniteValue(r.value));
  const { lo, hi, available } = useMemo(() => {
    const values = active.flatMap(trace => points.map(p => p[trace.key]).filter(isFiniteValue).map(n => n * scale));
    const all = [...values, ...refs.map(r => r.value!)];
    const low = all.length ? Math.min(...all) : 0, high = all.length ? Math.max(...all) : 1;
    const pad = Math.max((high - low) * .1, Math.abs(high) * .01, .05);
    return { lo: low - pad, hi: high + pad, available: values.length > 0 };
  }, [points, active.map(s => s.key).join(','), scale, refs.map(r => r.value).join(',')]);
  const width = Math.max(100, size.width), height = Math.max(50, size.height);
  const left = 58, right = width - 14, top = 12, bottom = Math.max(top + 12, height - (timeAxis ? 25 : 12));
  const x = (at: number) => left + ((at - first) / (end - first || 1)) * Math.max(1, right - left);
  const y = (n: number) => bottom - ((n - lo) / (hi - lo || 1)) * (bottom - top);
  const cursor = focusAt === null ? points.at(-1) : points.reduce<HistoryPoint | undefined>((closest, p) => !closest || Math.abs(p.at - focusAt) < Math.abs(closest.at - focusAt) ? p : closest, undefined);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const local = (e.clientX - r.left) / Math.max(1, r.width) * width;
    setFocus(first + Math.max(0, Math.min(1, (local - left) / Math.max(1, right - left))) * (end - first));
  };
  const ticks = height < 95 ? [0, 1] : [0, .5, 1];
  return <div className="xmc-trend-lane">
    <div className="xmc-trend-label">
      <strong>{lane.title}</strong><small>{lane.unit}</small>
      <div className="xmc-trend-series">{lane.traces.map(trace => {
        const value = cursor?.[trace.key];
        const shown = !hidden.includes(trace.key);
        return <button key={trace.key} type="button" aria-pressed={shown} title={shown ? 'Hide ' + trace.label : 'Show ' + trace.label}
          onClick={() => setHidden(old => shown ? [...old, trace.key] : old.filter(k => k !== trace.key))}>
          <i style={{background: trace.color}}/><span>{trace.label}</span><b>{fmt(isFiniteValue(value) ? value * scale : null, lane.unit === 'g' || lane.unit === 'kg/s' ? 2 : 1)}</b>
        </button>;
      })}</div>
    </div>
    <div className="xmc-trend-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={lane.title + ' observed telemetry trend'}
        onPointerMove={onMove} onPointerLeave={() => setFocus(null)}>
        {ticks.map(f => <g key={f}><line x1={left} x2={right} y1={top + f * (bottom - top)} y2={top + f * (bottom - top)} stroke="#383e48" strokeDasharray="3 4"/>
          <text x={left - 7} y={top + f * (bottom - top) + 4} textAnchor="end" fill="#9aa2ae" fontSize="10">{available || refs.length ? fmt(hi - f * (hi - lo), Math.abs(hi - lo) < 5 ? 2 : 0) : '—'}</text></g>)}
        {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={left + f * (right - left)} x2={left + f * (right - left)} y1={top} y2={bottom} stroke="#2b3038"/>
          {timeAxis && <text x={left + f * (right - left)} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'} y={height - 5} fill="#9aa2ae" fontSize="10">{points.length ? new Date(first + f * (end - first)).toLocaleTimeString('en-US', { hour12: false }) : '—'}</text>}</g>)}
        {refs.map(r => <g key={r.label}><line x1={left} x2={right} y1={y(r.value!)} y2={y(r.value!)} stroke={r.color} strokeDasharray="5 4"/><text x={right - 4} y={y(r.value!) - 3} textAnchor="end" fill={r.color} fontSize="9">{r.label} {fmt(r.value,0)}</text><title>{r.label}: {fmt(r.value,1)} kt (current reference)</title></g>)}
        {events.filter(e => e.at >= first && e.at <= end).slice(-80).map((e, i) => <line key={i} x1={x(e.at)} x2={x(e.at)} y1={top} y2={bottom} stroke={e.event === 'raised' ? '#f17e8a' : '#61d9aa'} strokeDasharray="2 5" opacity=".48"><title>Advisory {e.flag} · {e.event} · {new Date(e.at).toLocaleTimeString()}</title></line>)}
        {active.map(trace => {
          const plot = decimateTrace(points, trace.key, Math.max(240, Math.floor(width / 2)));
          const latest = points.at(-1), v = latest?.[trace.key];
          return <g key={trace.key}><path d={tracePath(plot, trace.key, x, y, scale)} fill="none" stroke={trace.color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round"/>
            {latest && isFiniteValue(v) && <circle cx={x(latest.at)} cy={y(v * scale)} r="2.3" fill={trace.color}/>}</g>;
        })}
        {!available && <text x={(left + right) / 2} y={(top + bottom) / 2} fill="#9aa2ae" fontSize="12" textAnchor="middle">{active.length ? 'No samples' : 'No visible channels'}</text>}
        {focusAt !== null && <line x1={x(focusAt)} x2={x(focusAt)} y1={top} y2={bottom} stroke="#edf0f3" strokeDasharray="3 4"/>}
      </svg>
    </div>
  </div>;
}

export function TelemetryTrends({ history, telemetry, live, events }: { history: HistoryPoint[]; telemetry: FlightTelemetry; live: boolean; events: Event[] }) {
  const [group, setGroup] = useState<TrendGroup>('path');
  const [windowMs, setWindowMs] = useState(300000);
  const [focus, setFocus] = useState<number | null>(null);
  const end = history.at(-1)?.at ?? Date.now();
  const first = end - windowMs;
  const visible = useMemo(() => history.filter(p => p.at >= first && p.at <= end), [history, first, end]);
  const lanes = trendGroups[group].lanes;
  const references: Reference[] = live ? [
    { label: 'VSO', value: telemetry.speedVsoKnots, color: '#b3a6f7' },
    { label: 'VS', value: telemetry.speedVsKnots, color: '#61d9aa' },
    { label: 'VFE', value: telemetry.speedVfeKnots, color: '#efba72' },
    { label: 'VNO', value: telemetry.speedVnoKnots, color: '#61cbe8' },
    { label: 'VNE', value: telemetry.speedVneKnots, color: '#f17e8a' },
  ] : [];
  return <section className="xmc-trends" aria-label="Consolidated telemetry trends">
    <div className="xmc-trend-toolbar">
      <div className="xmc-segment" role="group" aria-label="Trend group">
        {groupIds.map(id => <button key={id} type="button" aria-pressed={group === id} onClick={() => { setGroup(id); setFocus(null); }}>{trendGroups[id].label}</button>)}
      </div>
      <div className="xmc-segment" role="group" aria-label="Time window">
        {intervals.map(([ms, label]) => <button key={ms} type="button" aria-pressed={windowMs === ms} onClick={() => { setWindowMs(ms); setFocus(null); }}>{label}</button>)}
      </div>
    </div>
    <div className="xmc-trend-board" style={{ gridTemplateRows: `repeat(${lanes.length}, minmax(0, 1fr))` }}>
      {lanes.map((lane, i) => <TrendPlot key={lane.id} lane={lane} points={visible} first={first} end={end} focusAt={focus} setFocus={setFocus} timeAxis={i === lanes.length - 1} references={lane.id === 'airspeed' ? references : []} events={events}/>)}
    </div>
    <div className="xmc-trend-footer"><span>{visible.length.toLocaleString()} samples · {focus === null ? (live ? 'Latest' : 'Last received') : new Date(focus).toLocaleTimeString('en-US', {hour12:false})}</span><span>Observed data · no interpolation · advisory event markers</span></div>
  </section>;
}
