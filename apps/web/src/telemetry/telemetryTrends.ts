import type { HistoryPoint } from '../hooks/useTelemetryHistory';

export type TrendChannel = Exclude<keyof HistoryPoint, 'at' | 'latitude' | 'longitude'>;
export type TrendGroup = 'path' | 'dynamics' | 'propulsion' | 'controls';
export interface Trace { key: TrendChannel; label: string; color: string }
export interface TrendLane { id: string; title: string; unit: string; traces: Trace[]; percent?: boolean; scale?: number }
const cyan = '#38bdf8', gold = '#fbbf24', green = '#34d399', purple = '#c084fc', red = '#f87171';
const trace = (key: TrendChannel, label: string, color: string): Trace => ({ key, label, color });
export const trendGroups: Record<TrendGroup, { label: string; lanes: TrendLane[] }> = {
  path: { label: 'TRAJECTORY', lanes: [
    { id: 'airspeed', title: 'AIRSPEED', unit: 'KT', traces: [trace('ias', 'IAS', cyan), trace('tas', 'TAS', green), trace('gs', 'GS', gold)] },
    { id: 'altitude', title: 'ALTITUDE', unit: 'FT MSL', traces: [trace('altitude', 'ALT', cyan), trace('selectedAltitude', 'MCP SEL', gold)] },
    { id: 'height', title: 'RADIO ALT', unit: 'FT AGL', traces: [trace('agl', 'RA', green)] },
    { id: 'vertical', title: 'VERT SPEED', unit: 'FPM', traces: [trace('verticalSpeed', 'V/S', cyan)] },
  ] },
  dynamics: { label: 'AERO · DYN', lanes: [
    { id: 'attitude', title: 'ATTITUDE', unit: 'DEG', traces: [trace('roll', 'BANK', cyan), trace('pitch', 'PITCH', gold)] },
    { id: 'aero', title: 'AERO ANGLES', unit: 'DEG', traces: [trace('alpha', 'AOA', cyan), trace('beta', 'SLIP', gold)] },
    { id: 'rates', title: 'BODY RATES', unit: 'DEG/S', traces: [trace('rollRate', 'P ROLL', cyan), trace('pitchRate', 'Q PITCH', gold), trace('yawRate', 'R YAW', purple)] },
    { id: 'load', title: 'LOAD FACTOR', unit: 'G', traces: [trace('gload', 'NZ', green)] },
  ] },
  propulsion: { label: 'PROPULSION', lanes: [
    { id: 'spool', title: 'SPOOL', unit: '%', traces: [trace('n1L', 'N1-1', cyan), trace('n1R', 'N1-2', gold), trace('n2L', 'N2-1', green), trace('n2R', 'N2-2', purple)] },
    { id: 'egt', title: 'EGT', unit: '°C', traces: [trace('egtL', 'ENG 1', cyan), trace('egtR', 'ENG 2', gold)] },
    { id: 'flow', title: 'FUEL FLOW', unit: 'KG/H', scale: 3600, traces: [trace('fuelFlowL', 'ENG 1', cyan), trace('fuelFlowR', 'ENG 2', gold)] },
  ] },
  controls: { label: 'FCS · CFG', lanes: [
    { id: 'tracking', title: 'FCS TRACKING', unit: '%', percent: true, traces: [trace('inputRoll', 'ROLL CMD', cyan), trace('actualRoll', 'ROLL ACT', green), trace('inputPitch', 'PITCH CMD', gold), trace('actualPitch', 'PITCH ACT', purple)] },
    { id: 'actuators', title: 'SURFACES · TLA', unit: '%', percent: true, traces: [trace('flapSelected', 'FLAP CMD', cyan), trace('flapActual', 'FLAP POS', green), trace('spoiler', 'SPDBRK', red), trace('throttle', 'TLA', gold)] },
    { id: 'gear', title: 'LDG GEAR', unit: '%', percent: true, traces: [trace('gear0', 'NOSE', cyan), trace('gear1', 'LEFT', gold), trace('gear2', 'RIGHT', green)] },
    { id: 'risk', title: 'FOQA RISK', unit: 'IDX', traces: [trace('risk', 'RISK', gold)] },
  ] },
};
export const isFiniteValue = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n);

/** Keep extrema, discontinuities, and endpoints of the observed timeline.
 * No interpolation: explicit nulls and long time gaps are segment breaks. */
export function decimateTrace(points: readonly HistoryPoint[], key: TrendChannel, width: number): HistoryPoint[] {
  const bucketSize = Math.max(1, Math.ceil(points.length / Math.max(1, width)));
  if (bucketSize <= 3) return [...points];
  const selected = new Set<number>();
  for (let start = 0; start < points.length; start += bucketSize) {
    const end = Math.min(points.length, start + bucketSize);
    selected.add(start); selected.add(end - 1);
    let lo = Infinity, hi = -Infinity, lowIndex = -1, highIndex = -1;
    for (let i = start; i < end; i++) {
      const n = points[i][key];
      if (!isFiniteValue(n)) { selected.add(i); continue; }
      if (i > 0 && points[i].at - points[i - 1].at > 5000) { selected.add(i - 1); selected.add(i); }
      if (n < lo) { lo = n; lowIndex = i; }
      if (n > hi) { hi = n; highIndex = i; }
    }
    if (lowIndex >= 0) selected.add(lowIndex);
    if (highIndex >= 0) selected.add(highIndex);
  }
  return [...selected].sort((a, b) => a - b).map(i => points[i]);
}

export function tracePath(points: readonly HistoryPoint[], key: TrendChannel, x: (at: number) => number, y: (v: number) => number, scale = 1): string {
  let d = '', continuous = false, previousAt: number | null = null;
  for (const p of points) {
    const n = p[key];
    if (!isFiniteValue(n)) { continuous = false; previousAt = null; continue; }
    if (previousAt !== null && p.at - previousAt > 5000) continuous = false;
    d += `${continuous ? 'L' : 'M'}${x(p.at).toFixed(2)} ${y(n * scale).toFixed(2)} `;
    continuous = true; previousAt = p.at;
  }
  return d;
}
