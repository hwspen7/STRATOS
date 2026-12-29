import { describe, expect, it } from 'vitest';
import type { HistoryPoint } from '../hooks/useTelemetryHistory';
import { decimateTrace, tracePath, trendGroups } from './telemetryTrends';

const point = (at: number, ias: number | null) => ({ at, ias } as HistoryPoint);
describe('consolidated telemetry', () => {
  it('assigns every formerly charted signal exactly once', () => {
    const keys = Object.values(trendGroups).flatMap(group => group.lanes.flatMap(lane => lane.traces.map(trace => trace.key)));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual([
      'actualPitch','actualRoll','agl','alpha','altitude','beta','egtL','egtR','flapActual','flapSelected',
      'fuelFlowL','fuelFlowR','gear0','gear1','gear2','gload','gs','ias','inputPitch','inputRoll',
      'n1L','n1R','n2L','n2R','pitch','pitchRate','risk','roll','rollRate','selectedAltitude',
      'spoiler','tas','throttle','verticalSpeed','yawRate',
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
