import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import type { FlightTelemetry } from '@xplane/shared';
import { displayValue } from '../../telemetry/common/format';

type NumericKey = Exclude<{
  [Key in keyof FlightTelemetry]-?: FlightTelemetry[Key] extends number | null | undefined ? Key : never
}[keyof FlightTelemetry], 'receivedAt'>;

interface Cell { key: NumericKey; name: string; unit: string; decimals?: number; ratio?: boolean; }
interface Group { id: string; label: string; entries: Cell[]; }

const GROUPS: Group[] = [
  {
    id: 'nav',
    label: 'NAV',
    entries: [
      { key: 'headingDegrees', name: 'True heading', unit: 'DEG', decimals: 1 },
      { key: 'magneticHeadingDegrees', name: 'Magnetic heading', unit: 'DEG', decimals: 1 },
      { key: 'latitudeDegrees', name: 'Latitude', unit: 'DEG', decimals: 5 },
      { key: 'longitudeDegrees', name: 'Longitude', unit: 'DEG', decimals: 5 },
      { key: 'flightPathDegrees', name: 'Flight path angle', unit: 'DEG', decimals: 1 },
      { key: 'groundSpeedKnots', name: 'Ground speed', unit: 'KT', decimals: 1 },
    ],
  },
  {
    id: 'dyn',
    label: 'DYNAMICS',
    entries: [
      { key: 'angleOfAttackDegrees', name: 'Angle of attack', unit: 'DEG', decimals: 2 },
      { key: 'sideslipDegrees', name: 'Sideslip', unit: 'DEG', decimals: 2 },
      { key: 'rollRateDegreesPerSecond', name: 'Roll rate', unit: 'DEG/S', decimals: 2 },
      { key: 'pitchRateDegreesPerSecond', name: 'Pitch rate', unit: 'DEG/S', decimals: 2 },
      { key: 'yawRateDegreesPerSecond', name: 'Yaw rate', unit: 'DEG/S', decimals: 2 },
      { key: 'normalLoadG', name: 'Normal load factor', unit: 'G', decimals: 2 },
    ],
  },
  {
    id: 'air',
    label: 'AIR DATA',
    entries: [
      { key: 'indicatedAirspeedKnots', name: 'Indicated airspeed', unit: 'KT', decimals: 1 },
      { key: 'trueAirspeedKnots', name: 'True airspeed', unit: 'KT', decimals: 1 },
      { key: 'machNumber', name: 'Mach number', unit: 'M', decimals: 3 },
      { key: 'altitudeFeet', name: 'Pressure altitude', unit: 'FT', decimals: 0 },
      { key: 'aglFeet', name: 'Height above ground', unit: 'FT', decimals: 0 },
      { key: 'verticalSpeedFpm', name: 'Vertical speed', unit: 'FPM', decimals: 0 },
      { key: 'outsideAirTempC', name: 'Outside air temp', unit: '°C', decimals: 1 },
      { key: 'speedVsoKnots', name: 'Vso stall (landing)', unit: 'KT', decimals: 0 },
      { key: 'speedVsKnots', name: 'Vs stall (clean)', unit: 'KT', decimals: 0 },
      { key: 'speedVfeKnots', name: 'Vfe flap limit', unit: 'KT', decimals: 0 },
      { key: 'speedVnoKnots', name: 'Vno normal limit', unit: 'KT', decimals: 0 },
      { key: 'speedVneKnots', name: 'Vne never exceed', unit: 'KT', decimals: 0 },
    ],
  },
  {
    id: 'adiru',
    label: 'ADIRU',
    entries: [
      { key: 'pilotIasKt', name: 'Pilot IAS', unit: 'KT', decimals: 1 },
      { key: 'copilotIasKt', name: 'Copilot IAS', unit: 'KT', decimals: 1 },
      { key: 'standbyIasKt', name: 'Standby IAS', unit: 'KT', decimals: 1 },
      { key: 'pilotAltitudeFt', name: 'Pilot altitude', unit: 'FT', decimals: 0 },
      { key: 'copilotAltitudeFt', name: 'Copilot altitude', unit: 'FT', decimals: 0 },
      { key: 'standbyAltitudeFt', name: 'Standby altitude', unit: 'FT', decimals: 0 },
      { key: 'pilotBaroInHg', name: 'Pilot baro', unit: 'INHG', decimals: 2 },
      { key: 'copilotBaroInHg', name: 'Copilot baro', unit: 'INHG', decimals: 2 },
      { key: 'standbyBaroInHg', name: 'Standby baro', unit: 'INHG', decimals: 2 },
    ],
  },
  {
    id: 'wb',
    label: 'LOAD · CTL',
    entries: [
      { key: 'grossWeightKg', name: 'Gross mass', unit: 'KG', decimals: 0 },
      { key: 'fuelWeightKg', name: 'Fuel mass', unit: 'KG', decimals: 0 },
      { key: 'cgPercentMac', name: 'Center of gravity', unit: '%MAC', decimals: 1 },
      { key: 'throttleRatio', name: 'Throttle lever', unit: '%', ratio: true },
      { key: 'flapHandleRatio', name: 'Flap handle', unit: '%', ratio: true },
      { key: 'flapDeployRatio', name: 'Flap deploy', unit: '%', ratio: true },
      { key: 'flapDetentCount', name: 'Flap detents', unit: '', decimals: 0 },
      { key: 'speedbrakeRatio', name: 'Speedbrake', unit: '%', ratio: true },
      { key: 'elevatorTrimRatio', name: 'Elevator trim', unit: '%', ratio: true },
    ],
  },
];

const ALL_ENTRIES = GROUPS.flatMap((g) => g.entries);

function cellValue(cell: Cell, telemetry: FlightTelemetry, live: boolean) {
  const value = telemetry[cell.key];
  if (!live || typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return displayValue(cell.ratio ? value * 100 : value, cell.decimals ?? 0);
}

export function TelemetryGrid({ telemetry, live }: { telemetry: FlightTelemetry; live: boolean }) {
  const [group, setGroup] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = group === 'all' || q ? ALL_ENTRIES : (GROUPS.find((g) => g.id === group)?.entries ?? ALL_ENTRIES);
    if (!q) return base;
    return base.filter((c) => `${c.name} ${c.key} ${c.unit}`.toLowerCase().includes(q));
  }, [group, query]);

  const copySnapshot = async () => {
    const payload = JSON.stringify(telemetry, null, 2);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const el = document.createElement('textarea');
        el.value = payload;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article className="xmc-syn-card xmc-raw-col">
      <div className="xmc-syn-head">
        <h3>RAW CHANNELS</h3>
        <div className="xmc-raw-head-right">
          <small>{items.length === ALL_ENTRIES.length ? `${ALL_ENTRIES.length} CH` : `${items.length} / ${ALL_ENTRIES.length} CH`}</small>
          <button
            type="button"
            className={`xmc-raw-copy${copied ? ' is-copied' : ''}`}
            onClick={() => { void copySnapshot(); }}
            title="Copy current FlightTelemetry JSON frame to clipboard"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            <span>{copied ? 'COPIED' : 'COPY JSON'}</span>
          </button>
        </div>
      </div>

      <div className="xmc-raw-tools">
        <label className="xmc-raw-search">
          <Search size={12} />
          <input
            aria-label="Search parameters"
            placeholder="Search channel or dataref key…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="xmc-raw-groups" role="group" aria-label="Parameter group">
          <button type="button" aria-pressed={!query && group === 'all'} onClick={() => { setGroup('all'); setQuery(''); }}>
            ALL
          </button>
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={!query && group === g.id} onClick={() => { setGroup(g.id); setQuery(''); }}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="xmc-raw-scroll">
        <table className="xmc-raw-table">
          <thead>
            <tr><th>CHANNEL</th><th>KEY</th><th>VALUE</th><th>UNIT</th></tr>
          </thead>
          <tbody>
            {items.map((cell) => (
              <tr key={cell.key}>
                <td>{cell.name}</td>
                <td className="xmc-raw-key">{cell.key}</td>
                <td className="xmc-raw-val">{cellValue(cell, telemetry, live)}</td>
                <td className="xmc-raw-unit">{cell.unit || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && <div className="xmc-fdr-empty">No matching channels.</div>}
      </div>
    </article>
  );
}
