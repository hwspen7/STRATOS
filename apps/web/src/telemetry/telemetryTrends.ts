import type { HistoryPoint } from '../hooks/useTelemetryHistory';

export type TrendChannel = Exclude<keyof HistoryPoint, 'at' | 'latitude' | 'longitude'>;
export type TrendGroup = 'path' | 'dynamics' | 'propulsion' | 'controls' | 'advisory';
export interface Trace { key: TrendChannel; label: string; color: string }
export interface TrendLane { id: string; title: string; unit: string; traces: Trace[]; percent?: boolean }
const cyan = '#61cbe8', gold = '#efba72', green = '#61d9aa', purple = '#b3a6f7', red = '#f17e8a';
const trace = (key: TrendChannel, label: string, color: string): Trace => ({ key, label, color });
export const trendGroups: Record<TrendGroup, { label: string; lanes: TrendLane[] }> = {
  path: { label: 'Flight path', lanes: [
    { id: 'airspeed', title: 'Airspeed', unit: 'kt', traces: [trace('ias', 'IAS', cyan), trace('tas', 'TAS', green), trace('gs', 'GS', gold)] },
    { id: 'altitude', title: 'Altitude', unit: 'ft MSL', traces: [trace('altitude', 'Actual', cyan), trace('selectedAltitude', 'Selected', gold)] },
    { id: 'height', title: 'Height above ground', unit: 'ft AGL', traces: [trace('agl', 'AGL', green)] },
    { id: 'vertical', title: 'Vertical speed', unit: 'ft/min', traces: [trace('verticalSpeed', 'V/S', cyan)] },
  ] },
  dynamics: { label: 'Flight dynamics', lanes: [
    { id: 'attitude', title: 'Attitude', unit: 'deg', traces: [trace('roll', 'Bank', cyan), trace('pitch', 'Pitch', gold)] },
    { id: 'aero', title: 'Aerodynamic angles', unit: 'deg', traces: [trace('alpha', 'AoA', cyan), trace('beta', 'Sideslip', gold)] },
    { id: 'rates', title: 'Angular rates', unit: 'deg/s', traces: [trace('rollRate', 'P', cyan), trace('pitchRate', 'Q', gold), trace('yawRate', 'R', purple)] },
    { id: 'load', title: 'Normal load factor', unit: 'g', traces: [trace('gload', 'Load', green)] },
  ] },
  propulsion: { label: 'Propulsion', lanes: [
    { id: 'spool', title: 'Engine spool', unit: '% RPM', traces: [trace('n1L', 'N1 · 1', cyan), trace('n1R', 'N1 · 2', gold), trace('n2L', 'N2 · 1', green), trace('n2R', 'N2 · 2', purple)] },
    { id: 'egt', title: 'Exhaust gas temperature', unit: '°C', traces: [trace('egtL', 'Engine 1', cyan), trace('egtR', 'Engine 2', gold)] },
    { id: 'flow', title: 'Fuel flow', unit: 'kg/s', traces: [trace('fuelFlowL', 'Engine 1', cyan), trace('fuelFlowR', 'Engine 2', gold)] },
  ] },
  controls: { label: 'Control & configuration', lanes: [
    { id: 'tracking', title: 'Command vs response', unit: '%', percent: true, traces: [trace('inputRoll', 'Roll cmd', cyan), trace('actualRoll', 'Roll actual', green), trace('inputPitch', 'Pitch cmd', gold), trace('actualPitch', 'Pitch actual', purple)] },
    { id: 'actuators', title: 'Actuator configuration', unit: '%', percent: true, traces: [trace('flapSelected', 'Flap lever', cyan), trace('flapActual', 'Flap surface', green), trace('spoiler', 'Speedbrake', red), trace('throttle', 'Throttle', gold)] },
    { id: 'gear', title: 'Gear deployment', unit: '%', percent: true, traces: [trace('gear0', 'Leg 1', cyan), trace('gear1', 'Leg 2', gold), trace('gear2', 'Leg 3', green)] },
  ] },
  advisory: { label: 'Advisories', lanes: [
    { id: 'risk', title: 'Native advisory index', unit: '/100', traces: [trace('risk', 'Risk', gold)] },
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
