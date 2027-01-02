import type { HistoryPoint } from '../../hooks/useTelemetryHistory';

export type TrendChannel = Exclude<keyof HistoryPoint, 'at' | 'latitude' | 'longitude'>;
export type TrendGroup = 'path' | 'nav' | 'dynamics' | 'forces' | 'propulsion' | 'controls' | 'atmos' | 'systems';
export interface Trace { key: TrendChannel; label: string; color: string }
export interface TrendLane { id: string; title: string; unit: string; traces: Trace[]; percent?: boolean; scale?: number }
const ice = '#38bdf8', iceSoft = '#7dd3fc', white = '#e2e8f0', slate = '#94a3b8', gold = '#fbbf24', red = '#f87171';
const trace = (key: TrendChannel, label: string, color: string): Trace => ({ key, label, color });
export const trendGroups: Record<TrendGroup, { label: string; lanes: TrendLane[] }> = {
  path: { label: 'TRAJECTORY', lanes: [
    { id: 'airspeed', title: 'AIRSPEED', unit: 'KT', traces: [trace('ias', 'IAS', ice), trace('tas', 'TAS', iceSoft), trace('gs', 'GS', gold)] },
    { id: 'altitude', title: 'ALTITUDE', unit: 'FT MSL', traces: [trace('altitude', 'ALT', ice), trace('selectedAltitude', 'MCP SEL', gold)] },
    { id: 'height', title: 'RADIO ALT', unit: 'FT AGL', traces: [trace('agl', 'RA', iceSoft)] },
    { id: 'vertical', title: 'VERT SPEED', unit: 'FPM', traces: [trace('verticalSpeed', 'V/S', ice)] },
  ] },
  nav: { label: 'NAV · ILS', lanes: [
    { id: 'ils', title: 'ILS DEVIATION', unit: 'DOT', traces: [trace('locDev', 'LOC', ice), trace('gsDev', 'GS', gold)] },
    { id: 'fpa', title: 'FLIGHT PATH', unit: 'DEG', traces: [trace('fpa', 'FPA γ', iceSoft)] },
    { id: 'mach', title: 'MACH', unit: 'M', traces: [trace('mach', 'MACH', ice)] },
    { id: 'heading', title: 'HDG · TRK', unit: 'DEG', traces: [trace('heading', 'HDG', ice), trace('track', 'TRK', iceSoft), trace('selectedHeading', 'MCP HDG', gold)] },
  ] },
  dynamics: { label: 'AERO · DYN', lanes: [
    { id: 'attitude', title: 'ATTITUDE', unit: 'DEG', traces: [trace('roll', 'BANK', ice), trace('pitch', 'PITCH', gold)] },
    { id: 'aero', title: 'AERO ANGLES', unit: 'DEG', traces: [trace('alpha', 'AOA', ice), trace('beta', 'SLIP', gold)] },
    { id: 'rates', title: 'BODY RATES', unit: 'DEG/S', traces: [trace('rollRate', 'P ROLL', ice), trace('pitchRate', 'Q PITCH', gold), trace('yawRate', 'R YAW', slate)] },
    { id: 'load', title: 'LOAD FACTOR', unit: 'G', traces: [trace('gload', 'NZ', iceSoft)] },
  ] },
  forces: { label: 'FORCES · WT', lanes: [
    { id: 'aeroforce', title: 'AERO FORCES', unit: 'kN', traces: [trace('liftKn', 'LIFT', ice), trace('dragKn', 'DRAG', gold), trace('sideKn', 'SIDE', slate)] },
    { id: 'moments', title: 'MOMENTS', unit: 'kN·M', traces: [trace('rollMom', 'ROLL', ice), trace('pitchMom', 'PITCH', gold), trace('yawMom', 'YAW', slate)] },
    { id: 'cg', title: 'CG · MAC', unit: '%MAC', traces: [trace('cgMac', 'CG', iceSoft)] },
    { id: 'fuelmass', title: 'FUEL MASS', unit: 'KG', traces: [trace('fuelKg', 'FUEL', ice)] },
  ] },
  propulsion: { label: 'PROPULSION', lanes: [
    { id: 'spool', title: 'SPOOL', unit: '%', traces: [trace('n1L', 'N1-1', ice), trace('n1R', 'N1-2', gold), trace('n2L', 'N2-1', iceSoft), trace('n2R', 'N2-2', slate)] },
    { id: 'egt', title: 'EGT', unit: '°C', traces: [trace('egtL', 'ENG 1', ice), trace('egtR', 'ENG 2', gold)] },
    { id: 'flow', title: 'FUEL FLOW', unit: 'KG/H', scale: 3600, traces: [trace('fuelFlowL', 'ENG 1', ice), trace('fuelFlowR', 'ENG 2', gold)] },
    { id: 'oil', title: 'OIL PRESS', unit: 'PSI', traces: [trace('oilL', 'ENG 1', ice), trace('oilR', 'ENG 2', gold)] },
  ] },
  controls: { label: 'FCS · SURF', lanes: [
    { id: 'tracking', title: 'FCS TRACKING', unit: '%', percent: true, traces: [trace('inputRoll', 'ROLL CMD', ice), trace('actualRoll', 'ROLL ACT', iceSoft), trace('inputPitch', 'PITCH CMD', gold), trace('actualPitch', 'PITCH ACT', slate)] },
    { id: 'surfaces', title: 'SURFACES', unit: 'DEG', traces: [trace('elevL', 'ELEV L', ice), trace('elevR', 'ELEV R', iceSoft), trace('ailL', 'AIL L', gold), trace('ailR', 'AIL R', white), trace('rudderDeg', 'RUD', slate)] },
    { id: 'actuators', title: 'TRIM · CFG', unit: '%', percent: true, traces: [trace('elevTrim', 'TRIM', white), trace('flapSelected', 'FLAP CMD', ice), trace('flapActual', 'FLAP POS', iceSoft), trace('spoiler', 'SPDBRK', red), trace('throttle', 'TLA', gold)] },
    { id: 'gear', title: 'DECEL · GEAR', unit: '%', percent: true, traces: [trace('brakeL', 'BRK L', red), trace('brakeR', 'BRK R', gold), trace('reverse', 'REV', white), trace('gear0', 'NOSE', ice), trace('gear1', 'LEFT', iceSoft), trace('gear2', 'RIGHT', slate)] },
  ] },
  atmos: { label: 'ATMOS', lanes: [
    { id: 'wind', title: 'WIND · SHEAR', unit: 'KT', traces: [trace('windKt', 'WIND', ice), trace('windShear', 'SHEAR', gold)] },
    { id: 'windvert', title: 'VERT WIND', unit: 'M/S', traces: [trace('windVert', 'W-VERT', iceSoft)] },
    { id: 'oat', title: 'STATIC OAT', unit: '°C', traces: [trace('oat', 'OAT', ice)] },
    { id: 'turbice', title: 'TURB · ICE', unit: '%', percent: true, traces: [trace('turbulence', 'TURB', gold), trace('wingIce', 'WING ICE', red)] },
  ] },
  systems: { label: 'SYSTEMS', lanes: [
    { id: 'elec', title: 'ELEC BUS', unit: 'V', traces: [trace('busV', 'MAIN BUS', ice), trace('battV', 'BATT', iceSoft)] },
    { id: 'hyd', title: 'HYD PRESS', unit: 'PSI', traces: [trace('hyd1', 'SYS A', ice), trace('hyd2', 'SYS B', gold)] },
    { id: 'cabin', title: 'CABIN ALT', unit: 'FT', traces: [trace('cabinAlt', 'CAB ALT', iceSoft)] },
    { id: 'risk', title: 'FOQA RISK', unit: 'IDX', traces: [trace('risk', 'TOTAL', white), trace('riskHandling', 'HANDL', ice), trace('riskProp', 'PROP', gold), trace('riskSys', 'SYS', slate), trace('riskApp', 'APP', red)] },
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
