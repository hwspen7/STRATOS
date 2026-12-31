import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { FlightTelemetry } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';

const C = { cyan: '#38bdf8', gold: '#fbbf24', green: '#7dd3fc', red: '#f87171', purple: '#94a3b8' };
const finite = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function usePlotSize(defaultW = 420, defaultH = 220) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: defaultW, height: defaultH });
  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width > 20 && height > 20) {
        setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
      }
    });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return { ref, width: Math.max(180, size.width), height: Math.max(110, size.height) };
}

function useHoverCoord(L: number, R: number, T: number, B: number, width: number, height: number) {
  const [hover, setHover] = useState<{ fx: number; fy: number; x: number; y: number } | null>(null);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * width;
    const y = ((e.clientY - r.top) / Math.max(1, r.height)) * height;
    if (x < L || x > R || y < T || y > B) { setHover(null); return; }
    setHover({ fx: (x - L) / Math.max(1, R - L), fy: 1 - (y - T) / Math.max(1, B - T), x, y });
  };
  return { hover, onMove, onLeave: () => setHover(null) };
}

export function VnEnvelopePlot({ points, telemetry, valid }: { points: HistoryPoint[]; telemetry: FlightTelemetry; valid: boolean }) {
  const { ref, width, height } = usePlotSize();
  const L = 44, R = width - 12, T = 14, B = height - 24;
  const { hover, onMove, onLeave } = useHoverCoord(L, R, T, B, width, height);
  const pairs = points.filter(p => finite(p.ias) && finite(p.gload));
  const vne = valid && finite(telemetry.speedVneKnots) && telemetry.speedVneKnots > 100 ? telemetry.speedVneKnots : null;
  const vno = valid && finite(telemetry.speedVnoKnots) && telemetry.speedVnoKnots > 80 ? telemetry.speedVnoKnots : null;
  const vs = valid && finite(telemetry.speedVsKnots) && telemetry.speedVsKnots > 30 ? telemetry.speedVsKnots : null;
  const maxObsIas = pairs.length ? Math.max(...pairs.map(p => p.ias!)) : 0;
  const maxIas = Math.max(360, Math.ceil(Math.max(maxObsIas, vne ?? 0) / 40) * 40);
  const gMin = -1.5, gMax = 3.0;
  const toX = (ias: number) => L + (clamp(ias, 0, maxIas) / maxIas) * (R - L);
  const toY = (g: number) => B - ((clamp(g, gMin, gMax) - gMin) / (gMax - gMin)) * (B - T);
  const iasTicks = [0, .25, .5, .75, 1].map(f => Math.round(f * maxIas));
  const gTicks = [-1, 0, 1, 2, 2.5, 3];
  const latest = pairs.at(-1);
  const step = Math.max(1, Math.ceil(pairs.length / 360));
  const hoverLabel = hover ? `${Math.round(hover.fx * maxIas)} KT · ${(gMin + hover.fy * (gMax - gMin)).toFixed(2)} G` : null;

  return <article className="xmc-quad-card">
    <div className="xmc-quad-head">
      <div><b>V–N ENVELOPE</b><small>CS-25 · +2.5G / −1.0G</small></div>
      <span className="xmc-quad-stat">{hoverLabel ?? (latest ? `${Math.round(latest.ias!)} KT · ${latest.gload!.toFixed(2)} G` : 'STANDBY')}</span>
    </div>
    <div className="xmc-quad-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="V-n flight envelope plot" onPointerMove={onMove} onPointerLeave={onLeave}>
        <rect x={L} y={T} width={R - L} height={B - T} fill="#08090c" stroke="#1f242e"/>
        {iasTicks.map(v => <g key={v}>
          <line x1={toX(v)} x2={toX(v)} y1={T} y2={B} stroke="#171b23"/>
          <text x={toX(v)} y={B + 13} textAnchor="middle" fill="#a1a8b6" fontSize="9">{v}</text>
        </g>)}
        {gTicks.map(g => <g key={g}>
          <line x1={L} x2={R} y1={toY(g)} y2={toY(g)} stroke={g === 1 ? '#334155' : g === 2.5 || g === -1 ? '#614a1f' : '#1b2029'} strokeDasharray={g === 1 || g === 2.5 || g === -1 ? '4 4' : '2 5'}/>
          <text x={L - 6} y={toY(g) + 3} textAnchor="end" fill={g === 2.5 || g === -1 ? C.gold : g === 1 ? C.green : '#a1a8b6'} fontSize="8.5">{g > 0 ? `+${g}` : g}G</text>
        </g>)}
        <path d={`M${toX(vs ?? 115)} ${toY(1)} Q${toX((vs ?? 115) * 1.45)} ${toY(2.5)} ${toX((vs ?? 115) * 1.65)} ${toY(2.5)} L${toX(vne ?? maxIas * 0.92)} ${toY(2.5)} L${toX(vne ?? maxIas * 0.92)} ${toY(0)} L${toX(vno ?? maxIas * 0.78)} ${toY(-1)} L${toX(vs ?? 115)} ${toY(-1)}`} fill="none" stroke="#3c4659" strokeWidth="1.1" strokeDasharray="4 4"/>
        {vno && <g><line x1={toX(vno)} x2={toX(vno)} y1={T} y2={B} stroke={C.gold} strokeDasharray="4 4" strokeOpacity=".75"/><text x={toX(vno) - 3} y={T + 10} textAnchor="end" fill={C.gold} fontSize="8.5">VNO</text></g>}
        {vne && <g><line x1={toX(vne)} x2={toX(vne)} y1={T} y2={B} stroke={C.red} strokeDasharray="4 4" strokeOpacity=".85"/><text x={toX(vne) - 3} y={T + 10} textAnchor="end" fill={C.red} fontSize="8.5">VNE</text></g>}
        {pairs.filter((_, i) => i % step === 0).map((p, i) => <circle key={i} cx={toX(p.ias!)} cy={toY(p.gload!)} r="1.8" fill={C.cyan} opacity=".6"/>)}
        {latest && <g><circle cx={toX(latest.ias!)} cy={toY(latest.gload!)} r="4.5" fill="none" stroke="#ffffff" strokeWidth="1.2"/><circle cx={toX(latest.ias!)} cy={toY(latest.gload!)} r="2" fill={C.cyan}/></g>}
        {hover && <g><line x1={hover.x} x2={hover.x} y1={T} y2={B} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/><line x1={L} x2={R} y1={hover.y} y2={hover.y} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/></g>}
        <text x={(L + R) / 2} y={height - 3} textAnchor="middle" fill="#8e97a8" fontSize="8.5" letterSpacing="0.7">IAS (KT)</text>
      </svg>
    </div>
  </article>;
}

export function AltitudeAirspeedProfile({ points, telemetry, valid }: { points: HistoryPoint[]; telemetry: FlightTelemetry; valid: boolean }) {
  const { ref, width, height } = usePlotSize();
  const L = 44, R = width - 12, T = 14, B = height - 24;
  const { hover, onMove, onLeave } = useHoverCoord(L, R, T, B, width, height);
  const pairs = points.filter(p => finite(p.ias) && finite(p.altitude));
  const vne = valid && finite(telemetry.speedVneKnots) && telemetry.speedVneKnots > 100 ? telemetry.speedVneKnots : null;
  const vfe = valid && finite(telemetry.speedVfeKnots) && telemetry.speedVfeKnots > 60 ? telemetry.speedVfeKnots : null;
  const maxObsIas = pairs.length ? Math.max(...pairs.map(p => p.ias!)) : 0;
  const maxObsAlt = pairs.length ? Math.max(...pairs.map(p => p.altitude!)) : 0;
  const maxIas = Math.max(320, Math.ceil(Math.max(maxObsIas, vne ?? 0) / 40) * 40);
  const maxAlt = maxObsAlt <= 0 ? 40000 : maxObsAlt <= 5000 ? 6000 : maxObsAlt <= 10000 ? 12000 : maxObsAlt <= 18000 ? 20000 : maxObsAlt <= 28000 ? 30000 : Math.ceil(maxObsAlt / 5000) * 5000;
  const toX = (ias: number) => L + (clamp(ias, 0, maxIas) / maxIas) * (R - L);
  const toY = (alt: number) => B - (clamp(alt, 0, maxAlt) / maxAlt) * (B - T);
  const iasTicks = [0, .25, .5, .75, 1].map(f => Math.round(f * maxIas));
  const altTicks = [0, .25, .5, .75, 1].map(f => Math.round(f * maxAlt));
  const latest = pairs.at(-1);
  const step = Math.max(1, Math.ceil(pairs.length / 360));
  const sampled = pairs.filter((_, i) => i % step === 0 || i === pairs.length - 1);
  const pathD = sampled.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.ias!).toFixed(1)} ${toY(p.altitude!).toFixed(1)}`).join(' ');
  const fmtAlt = (a: number) => (a === 0 ? '0' : a >= 10000 ? `FL${Math.round(a / 100)}` : `${(a / 1000).toFixed(1)}K`);
  const hoverLabel = hover ? `${Math.round(hover.fy * maxAlt).toLocaleString('en-US')} FT · ${Math.round(hover.fx * maxIas)} KT` : null;

  return <article className="xmc-quad-card">
    <div className="xmc-quad-head">
      <div><b>ALT – IAS</b><small>{maxAlt >= 10000 ? 'MSL · 250 KT / FL100' : `MSL · 0–${(maxAlt / 1000).toFixed(0)}K FT`}</small></div>
      <span className="xmc-quad-stat">{hoverLabel ?? (latest ? `${Math.round(latest.altitude!).toLocaleString('en-US')} FT · ${Math.round(latest.ias!)} KT` : 'STANDBY')}</span>
    </div>
    <div className="xmc-quad-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Altitude versus airspeed flight profile" onPointerMove={onMove} onPointerLeave={onLeave}>
        <rect x={L} y={T} width={R - L} height={B - T} fill="#08090c" stroke="#1f242e"/>
        {iasTicks.map(v => <g key={v}>
          <line x1={toX(v)} x2={toX(v)} y1={T} y2={B} stroke="#171b23"/>
          <text x={toX(v)} y={B + 13} textAnchor="middle" fill="#a1a8b6" fontSize="9">{v}</text>
        </g>)}
        {altTicks.map(a => <g key={a}>
          <line x1={L} x2={R} y1={toY(a)} y2={toY(a)} stroke="#1b2029" strokeDasharray="2 5"/>
          <text x={L - 6} y={toY(a) + 3} textAnchor="end" fill="#a1a8b6" fontSize="8.5">{fmtAlt(a)}</text>
        </g>)}
        {maxAlt >= 10000 && <g>
          <path d={`M${toX(250)} ${B} V${toY(10000)} H${L}`} fill="none" stroke="#3c4659" strokeDasharray="4 4"/>
          <text x={toX(250) + 4} y={toY(10000) - 3} fill="#8b94a4" fontSize="8">250 / FL100</text>
        </g>}
        {vfe && <line x1={toX(vfe)} x2={toX(vfe)} y1={T} y2={B} stroke={C.gold} strokeDasharray="3 5" strokeOpacity=".7"/>}
        {vne && <line x1={toX(vne)} x2={toX(vne)} y1={T} y2={B} stroke={C.red} strokeDasharray="4 4" strokeOpacity=".85"/>}
        {pathD && <path d={pathD} fill="none" stroke={C.green} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"/>}
        {latest && <g><circle cx={toX(latest.ias!)} cy={toY(latest.altitude!)} r="4.5" fill="none" stroke="#ffffff" strokeWidth="1.2"/><circle cx={toX(latest.ias!)} cy={toY(latest.altitude!)} r="2" fill={C.green}/></g>}
        {hover && <g><line x1={hover.x} x2={hover.x} y1={T} y2={B} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/><line x1={L} x2={R} y1={hover.y} y2={hover.y} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/></g>}
        <text x={(L + R) / 2} y={height - 3} textAnchor="middle" fill="#8e97a8" fontSize="8.5" letterSpacing="0.7">IAS (KT)</text>
      </svg>
    </div>
  </article>;
}

export function AoaAirspeedPlot({ points, telemetry, valid }: { points: HistoryPoint[]; telemetry: FlightTelemetry; valid: boolean }) {
  const { ref, width, height } = usePlotSize();
  const L = 44, R = width - 12, T = 14, B = height - 24;
  const { hover, onMove, onLeave } = useHoverCoord(L, R, T, B, width, height);
  const pairs = points.filter(p => finite(p.ias) && finite(p.alpha));
  const vs = valid && finite(telemetry.speedVsKnots) && telemetry.speedVsKnots > 30 ? telemetry.speedVsKnots : null;
  const vso = valid && finite(telemetry.speedVsoKnots) && telemetry.speedVsoKnots > 25 ? telemetry.speedVsoKnots : null;
  const maxObsIas = pairs.length ? Math.max(...pairs.map(p => p.ias!)) : 0;
  const maxIas = Math.max(320, Math.ceil(maxObsIas / 40) * 40);
  const aMin = -4, aMax = 18;
  const toX = (ias: number) => L + (clamp(ias, 0, maxIas) / maxIas) * (R - L);
  const toY = (a: number) => B - ((clamp(a, aMin, aMax) - aMin) / (aMax - aMin)) * (B - T);
  const iasTicks = [0, .25, .5, .75, 1].map(f => Math.round(f * maxIas));
  const aTicks = [-4, 0, 5, 10, 14, 18];
  const latest = pairs.at(-1);
  const step = Math.max(1, Math.ceil(pairs.length / 360));
  const hoverLabel = hover ? `${Math.round(hover.fx * maxIas)} KT · ${(aMin + hover.fy * (aMax - aMin)).toFixed(1)}°` : null;

  return <article className="xmc-quad-card">
    <div className="xmc-quad-head">
      <div><b>AOA – IAS</b><small>α · 10° CAUT · 14° LIM</small></div>
      <span className="xmc-quad-stat">{hoverLabel ?? (latest ? `${latest.alpha!.toFixed(1)}° · ${Math.round(latest.ias!)} KT` : 'STANDBY')}</span>
    </div>
    <div className="xmc-quad-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Angle of attack versus airspeed plot" onPointerMove={onMove} onPointerLeave={onLeave}>
        <rect x={L} y={T} width={R - L} height={B - T} fill="#08090c" stroke="#1f242e"/>
        {iasTicks.map(v => <g key={v}>
          <line x1={toX(v)} x2={toX(v)} y1={T} y2={B} stroke="#171b23"/>
          <text x={toX(v)} y={B + 13} textAnchor="middle" fill="#a1a8b6" fontSize="9">{v}</text>
        </g>)}
        {aTicks.map(a => <g key={a}>
          <line x1={L} x2={R} y1={toY(a)} y2={toY(a)} stroke={a === 14 ? '#6e2b33' : a === 10 ? '#614a1f' : a === 0 ? '#323947' : '#1b2029'} strokeDasharray={a === 14 || a === 10 ? '4 4' : a === 0 ? undefined : '2 5'}/>
          <text x={L - 6} y={toY(a) + 3} textAnchor="end" fill={a === 14 ? C.red : a === 10 ? C.gold : '#a1a8b6'} fontSize="8.5">{a}°</text>
        </g>)}
        {vso && <g><line x1={toX(vso)} x2={toX(vso)} y1={T} y2={B} stroke={C.purple} strokeDasharray="3 4" strokeOpacity=".8"/><text x={toX(vso) + 3} y={T + 10} fill={C.purple} fontSize="8">VSO</text></g>}
        {vs && <g><line x1={toX(vs)} x2={toX(vs)} y1={T} y2={B} stroke={C.green} strokeDasharray="3 4" strokeOpacity=".8"/><text x={toX(vs) + 3} y={T + 20} fill={C.green} fontSize="8">VS</text></g>}
        {pairs.filter((_, i) => i % step === 0).map((p, i) => <circle key={i} cx={toX(p.ias!)} cy={toY(p.alpha!)} r="1.8" fill={p.alpha! >= 14 ? C.red : p.alpha! >= 10 ? C.gold : C.cyan} opacity=".65"/>)}
        {latest && <g><circle cx={toX(latest.ias!)} cy={toY(latest.alpha!)} r="4.5" fill="none" stroke="#ffffff" strokeWidth="1.2"/><circle cx={toX(latest.ias!)} cy={toY(latest.alpha!)} r="2" fill={C.cyan}/></g>}
        {hover && <g><line x1={hover.x} x2={hover.x} y1={T} y2={B} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/><line x1={L} x2={R} y1={hover.y} y2={hover.y} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/></g>}
        <text x={(L + R) / 2} y={height - 3} textAnchor="middle" fill="#8e97a8" fontSize="8.5" letterSpacing="0.7">IAS (KT)</text>
      </svg>
    </div>
  </article>;
}

export function EngineCrossplot({ points }: { points: HistoryPoint[] }) {
  const { ref, width, height } = usePlotSize();
  const L = 44, R = width - 12, T = 14, B = height - 24;
  const { hover, onMove, onLeave } = useHoverCoord(L, R, T, B, width, height);
  const pairs = points.filter(p => finite(p.n1L) && finite(p.n1R));
  const toX = (x: number) => L + (clamp(x, 0, 100) / 100) * (R - L);
  const toY = (y: number) => B - (clamp(y, 0, 100) / 100) * (B - T);
  const latest = pairs.at(-1);
  const split = latest ? Math.abs(latest.n1L! - latest.n1R!) : null;
  const step = Math.max(1, Math.ceil(pairs.length / 360));
  const hoverLabel = hover ? `E1 ${Math.round(hover.fx * 100)}% · E2 ${Math.round(hover.fy * 100)}%` : null;

  return <article className="xmc-quad-card">
    <div className="xmc-quad-head">
      <div><b>N1 SYMMETRY</b><small>ENG 1 / ENG 2 · ±5% · ±10%</small></div>
      <span className="xmc-quad-stat">{hoverLabel ?? (split != null ? `Δ ${split.toFixed(1)}% · ${pairs.length} PTS` : 'STANDBY')}</span>
    </div>
    <div className="xmc-quad-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Engine N1 symmetry scatter plot" onPointerMove={onMove} onPointerLeave={onLeave}>
        <rect x={L} y={T} width={R - L} height={B - T} fill="#08090c" stroke="#1f242e"/>
        {[0, 25, 50, 75, 100].map(n => <g key={n}>
          <path d={`M${toX(n)} ${T}V${B} M${L} ${toY(n)}H${R}`} stroke="#1b2029" strokeDasharray="2 5"/>
          <text x={toX(n)} y={B + 13} textAnchor="middle" fill="#a1a8b6" fontSize="9">{n}%</text>
          <text x={L - 6} y={toY(n) + 3} textAnchor="end" fill="#a1a8b6" fontSize="8.5">{n}</text>
        </g>)}
        <path d={`M${toX(0)} ${toY(0)}L${toX(100)} ${toY(100)}`} stroke={C.green} fill="none" strokeWidth="1.3" strokeDasharray="5 4"/>
        <path d={`M${toX(5)} ${toY(0)}L${toX(100)} ${toY(95)} M${toX(0)} ${toY(5)}L${toX(95)} ${toY(100)}`} stroke={C.gold} fill="none" strokeOpacity=".75" strokeDasharray="4 6"/>
        <path d={`M${toX(10)} ${toY(0)}L${toX(100)} ${toY(90)} M${toX(0)} ${toY(10)}L${toX(90)} ${toY(100)}`} stroke={C.red} fill="none" strokeOpacity=".6" strokeDasharray="3 6"/>
        {pairs.filter((_, i) => i % step === 0).map((p, i) => <circle key={i} cx={toX(p.n1L!)} cy={toY(p.n1R!)} r="1.8" fill={C.cyan} opacity=".7"/>)}
        {latest && <g><circle cx={toX(latest.n1L!)} cy={toY(latest.n1R!)} r="4.5" fill="none" stroke="#ffffff" strokeWidth="1.2"/><circle cx={toX(latest.n1L!)} cy={toY(latest.n1R!)} r="2" fill={C.cyan}/></g>}
        {hover && <g><line x1={hover.x} x2={hover.x} y1={T} y2={B} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/><line x1={L} x2={R} y1={hover.y} y2={hover.y} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/></g>}
        <text x={(L + R) / 2} y={height - 3} textAnchor="middle" fill="#8e97a8" fontSize="8.5" letterSpacing="0.7">ENG 1 N1 (%)</text>
      </svg>
    </div>
  </article>;
}

export function EgtOperatingLinePlot({ points }: { points: HistoryPoint[] }) {
  const { ref, width, height } = usePlotSize();
  const L = 44, R = width - 12, T = 14, B = height - 24;
  const { hover, onMove, onLeave } = useHoverCoord(L, R, T, B, width, height);
  const e1 = points.filter(p => finite(p.n1L) && finite(p.egtL));
  const e2 = points.filter(p => finite(p.n1R) && finite(p.egtR));
  const maxObsEgt = Math.max(0, ...e1.map(p => p.egtL!), ...e2.map(p => p.egtR!));
  const egtMin = 200, egtMax = Math.max(1000, Math.ceil(maxObsEgt / 100) * 100);
  const toX = (n1: number) => L + (clamp(n1, 0, 105) / 105) * (R - L);
  const toY = (egt: number) => B - ((clamp(egt, egtMin, egtMax) - egtMin) / (egtMax - egtMin)) * (B - T);
  const n1Ticks = [0, 25, 50, 75, 100];
  const egtTicks = [200, 400, 600, 800, 900, egtMax];
  const lat1 = e1.at(-1), lat2 = e2.at(-1);
  const deltaEgt = lat1 && lat2 ? Math.abs(lat1.egtL! - lat2.egtR!) : null;
  const s1 = Math.max(1, Math.ceil(e1.length / 260));
  const s2 = Math.max(1, Math.ceil(e2.length / 260));
  const hoverLabel = hover ? `N1 ${Math.round(hover.fx * 105)}% · ${Math.round(egtMin + hover.fy * (egtMax - egtMin))}°C` : null;

  return <article className="xmc-quad-card">
    <div className="xmc-quad-head">
      <div>
        <b>EGT – N1</b>
        <small className="xmc-legend-row">
          <span><i style={{ background: C.cyan }}/>ENG 1</span>
          <span><i style={{ background: C.gold }}/>ENG 2</span>
          <span>· 900°C LIM</span>
        </small>
      </div>
      <span className="xmc-quad-stat">{hoverLabel ?? (deltaEgt != null ? `ΔEGT ${Math.round(deltaEgt)}°C` : 'STANDBY')}</span>
    </div>
    <div className="xmc-quad-plot" ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="EGT versus N1 engine operating line" onPointerMove={onMove} onPointerLeave={onLeave}>
        <rect x={L} y={T} width={R - L} height={B - T} fill="#08090c" stroke="#1f242e"/>
        {n1Ticks.map(n => <g key={n}>
          <line x1={toX(n)} x2={toX(n)} y1={T} y2={B} stroke="#171b23"/>
          <text x={toX(n)} y={B + 13} textAnchor="middle" fill="#a1a8b6" fontSize="9">{n}%</text>
        </g>)}
        {[...new Set(egtTicks)].map(t => <g key={t}>
          <line x1={L} x2={R} y1={toY(t)} y2={toY(t)} stroke={t === 900 ? '#6e2b33' : '#1b2029'} strokeDasharray={t === 900 ? '4 4' : '2 5'}/>
          <text x={L - 6} y={toY(t) + 3} textAnchor="end" fill={t === 900 ? C.red : '#a1a8b6'} fontSize="8.5">{t}</text>
        </g>)}
        {e1.filter((_, i) => i % s1 === 0).map((p, i) => <circle key={'a' + i} cx={toX(p.n1L!)} cy={toY(p.egtL!)} r="1.8" fill={C.cyan} opacity=".65"/>)}
        {e2.filter((_, i) => i % s2 === 0).map((p, i) => <circle key={'b' + i} cx={toX(p.n1R!)} cy={toY(p.egtR!)} r="1.8" fill={C.gold} opacity=".65"/>)}
        {lat1 && <g><circle cx={toX(lat1.n1L!)} cy={toY(lat1.egtL!)} r="4" fill="none" stroke="#ffffff" strokeWidth="1.1"/><circle cx={toX(lat1.n1L!)} cy={toY(lat1.egtL!)} r="2" fill={C.cyan}/></g>}
        {lat2 && <g><circle cx={toX(lat2.n1R!)} cy={toY(lat2.egtR!)} r="4" fill="none" stroke="#ffffff" strokeWidth="1.1"/><circle cx={toX(lat2.n1R!)} cy={toY(lat2.egtR!)} r="2" fill={C.gold}/></g>}
        {hover && <g><line x1={hover.x} x2={hover.x} y1={T} y2={B} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/><line x1={L} x2={R} y1={hover.y} y2={hover.y} stroke="#ffffff" strokeOpacity=".35" strokeDasharray="2 3"/></g>}
        <text x={(L + R) / 2} y={height - 3} textAnchor="middle" fill="#8e97a8" fontSize="8.5" letterSpacing="0.7">N1 (%)</text>
      </svg>
    </div>
  </article>;
}

export function WindVectorRose({ windDir, windKt, hdg, head, cross }: {
  windDir: number | null; windKt: number | null; hdg: number | null; head: number | null; cross: number | null;
}) {
  const cx = 56, cy = 56, r = 44;
  const hasWind = finite(windDir) && finite(windKt) && finite(hdg);
  const relDeg = hasWind ? windDir - hdg : 0;
  const relRad = ((relDeg - 90) * Math.PI) / 180;
  const scale = hasWind ? clamp(windKt / 40, 0.18, 1) * (r - 6) : 0;
  const x1 = cx + Math.cos(relRad) * scale;
  const y1 = cy + Math.sin(relRad) * scale;
  return <div className="xmc-wind-rose-wrap">
    <svg viewBox="0 0 112 112" className="xmc-wind-rose" role="img" aria-label="Aircraft-relative wind vector">
      <circle cx={cx} cy={cy} r={r} fill="#08090c" stroke="#262c38" strokeWidth="1"/>
      <circle cx={cx} cy={cy} r={r * 0.66} fill="none" stroke="#191e27" strokeDasharray="2 3"/>
      <circle cx={cx} cy={cy} r={r * 0.33} fill="none" stroke="#191e27" strokeDasharray="2 3"/>
      <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="#1d222c"/>
      <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke="#1d222c"/>
      <path d={`M${cx} ${cy - 10} V${cy + 9} M${cx - 10} ${cy} H${cx + 10} M${cx - 4} ${cy + 7} H${cx + 4}`} stroke="#6e7788" strokeWidth="1.4" strokeLinecap="round"/>
      <text x={cx} y="9" textAnchor="middle" fill="#9aa3b2" fontSize="7.5">HDG</text>
      <text x={cx + r - 3} y={cy - 3} textAnchor="end" fill="#6f7889" fontSize="7">40K</text>
      {hasWind && windKt > 0.5 && <g>
        <line x1={x1} y1={y1} x2={cx} y2={cy} stroke={C.cyan} strokeWidth="2" strokeLinecap="round"/>
        <circle cx={x1} cy={y1} r="3" fill={C.cyan}/>
      </g>}
    </svg>
    <div className="xmc-wind-meta">
      <div><small>WIND</small><strong className={!hasWind ? 'xmc-dim-val' : ''}>{hasWind ? `${String(Math.round(windDir)).padStart(3, '0')}° / ${Math.round(windKt)} KT` : '—'}</strong></div>
      <div><small>HDW</small><strong className={!finite(head) ? 'xmc-dim-val' : ''}>{finite(head) ? `${head >= 0 ? '+' : ''}${head.toFixed(1)} KT` : '—'}</strong></div>
      <div><small>XWD</small><strong className={!finite(cross) ? 'xmc-dim-val' : ''}>{finite(cross) ? `${cross >= 0 ? 'R ' : 'L '}${Math.abs(cross).toFixed(1)} KT` : '—'}</strong></div>
    </div>
  </div>;
}
