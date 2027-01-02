import { describe, expect, it } from 'vitest';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { decimateTrace, tracePath, trendGroups } from './telemetryTrends';

const point = (at: number, ias: number | null) => ({ at, ias } as HistoryPoint);
describe('consolidated telemetry', () => {
  it('assigns every charted signal exactly once across all groups', () => {
    const keys = Object.values(trendGroups).flatMap(group => group.lanes.flatMap(lane => lane.traces.map(trace => trace.key)));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual([
      'actualPitch','actualRoll','agl','ailL','ailR','alpha','altitude','battV','beta','brakeL','brakeR',
      'busV','cabinAlt','cgMac','dragKn','egtL','egtR','elevL','elevR','elevTrim','flapActual','flapSelected',
      'fpa','fuelFlowL','fuelFlowR','fuelKg','gear0','gear1','gear2','gload','gs','gsDev','heading','hyd1','hyd2',
      'ias','inputPitch','inputRoll','liftKn','locDev','mach','n1L','n1R','n2L','n2R','oat','oilL','oilR',
      'pitch','pitchMom','pitchRate','reverse','risk','riskApp','riskHandling','riskProp','riskSys','roll','rollMom','rollRate',
      'rudderDeg','selectedAltitude','selectedHeading','sideKn','spoiler','tas','throttle','track','turbulence',
      'verticalSpeed','windKt','windShear','windVert','wingIce','yawMom','yawRate',
    ].sort());
  });
  it('retains extrema and missing samples when compressed', () => {
    const points = Array.from({length: 1000}, (_, i) => point(i * 100, i === 333 ? -80 : i === 551 ? 500 : i === 555 ? null : 250));
    const output = decimateTrace(points, 'ias', 50);
    expect(output).toContain(points[333]);
    expect(output).toContain(points[551]);
    expect(output).toContain(points[555]);
    expect(output[0]).toBe(points[0]);
    expect(output.at(-1)).toBe(points.at(-1));
    expect(output.length).toBeLessThan(points.length);
  });
  it('does not join nulls or source time gaps', () => {
    const points = [point(0, 20), point(100, 21), point(200, null), point(300, 30), point(10000, 40), point(10100, 42)];
    const d = tracePath(points, 'ias', n => n, n => n);
    expect(d.match(/M/g)?.length).toBe(3);
    expect(d.match(/L/g)?.length).toBe(2);
  });
});
