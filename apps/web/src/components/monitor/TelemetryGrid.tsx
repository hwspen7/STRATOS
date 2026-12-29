import { useState } from 'react';
import type { FlightTelemetry } from '@xplane/shared';
import { displayValue } from '../../telemetry/format';

// The -? modifier removes optionality from the mapped result, preventing
// optional telemetry fields from introducing undefined into the key union.
type NumericKey = Exclude<{
  [Key in keyof FlightTelemetry]-?: FlightTelemetry[Key] extends number | null ? Key : never
}[keyof FlightTelemetry], 'receivedAt'>;
interface Cell { key: NumericKey; name: string; unit: string; decimals?: number; ratio?: boolean; }
interface Group { heading: string; detail: string; entries: Cell[]; }

const GROUPS: Group[] = [
  { heading: 'Navigation & position', detail: 'SIMULATOR COORDINATES', entries: [
    { key:'headingDegrees',name:'True heading',unit:'DEG', decimals:1 },
    { key:'magneticHeadingDegrees',name:'Magnetic heading',unit:'DEG',decimals:1 },
    { key:'latitudeDegrees',name:'Latitude',unit:'DEG',decimals:5 },
    { key:'longitudeDegrees',name:'Longitude',unit:'DEG',decimals:5 },
    { key:'flightPathDegrees',name:'Flight path angle',unit:'DEG',decimals:1 },
  ] },
  { heading:'Flight dynamics', detail:'BODY & VELOCITY FRAME', entries: [
    { key:'angleOfAttackDegrees',name:'Angle of attack',unit:'DEG',decimals:2 },
    { key:'sideslipDegrees',name:'Sideslip',unit:'DEG',decimals:2 },
    { key:'rollRateDegreesPerSecond',name:'Roll rate',unit:'DEG/S',decimals:2 },
    { key:'pitchRateDegreesPerSecond',name:'Pitch rate',unit:'DEG/S',decimals:2 },
    { key:'yawRateDegreesPerSecond',name:'Yaw rate',unit:'DEG/S',decimals:2 },
  ] },
  { heading:'Air data', detail:'AIRCRAFT PERFORMANCE', entries:[
    { key:'trueAirspeedKnots',name:'True airspeed',unit:'KT',decimals:1 },
    { key:'machNumber',name:'Mach number',unit:'M',decimals:3 },
    { key:'speedVsoKnots',name:'Vso landing stall reference',unit:'KT',decimals:0 },
    { key:'speedVsKnots',name:'Vs clean stall reference',unit:'KT',decimals:0 },
    { key:'speedVfeKnots',name:'Vfe flap extension limit',unit:'KT',decimals:0 },
    { key:'speedVnoKnots',name:'Vno normal operating limit',unit:'KT',decimals:0 },
    { key:'speedVneKnots',name:'Vne redline reference',unit:'KT',decimals:0 },
    { key:'selectedAltitudeFeet',name:'Selected altitude',unit:'FT',decimals:0 },
    { key:'aglFeet',name:'Height above ground',unit:'FT',decimals:0 },
    { key:'verticalSpeedFpm',name:'Vertical velocity',unit:'FPM',decimals:0 },
  ] },
  { heading:'Aircraft loading and atmosphere', detail:'WEIGHT / WEATHER / LOAD', entries:[
    { key:'normalLoadG',name:'Normal load factor',unit:'G',decimals:2 },
    { key:'outsideAirTempC',name:'Outside air temperature',unit:'°C',decimals:1 },
    { key:'grossWeightKg',name:'Current aircraft mass',unit:'KG',decimals:0 },
    { key:'fuelWeightKg',name:'Total fuel mass',unit:'KG',decimals:0 },
  ] },
  { heading:'Powerplant', detail:'ENGINE 1 / 2 CHANNELS', entries:[
    {key:'n1LeftPercent',name:'Engine 1 N1',unit:'%',decimals:1},
    {key:'n1RightPercent',name:'Engine 2 N1',unit:'%',decimals:1},
    {key:'n2LeftPercent',name:'Engine 1 N2',unit:'%',decimals:1},
    {key:'n2RightPercent',name:'Engine 2 N2',unit:'%',decimals:1},
    {key:'egtLeftC',name:'Engine 1 EGT',unit:'°C',decimals:1},
    {key:'egtRightC',name:'Engine 2 EGT',unit:'°C',decimals:1},
    {key:'fuelFlowLeftKgS',name:'Engine 1 fuel flow',unit:'KG/S',decimals:3},
    {key:'fuelFlowRightKgS',name:'Engine 2 fuel flow',unit:'KG/S',decimals:3},
    {key:'oilPressureLeftPsi',name:'Engine 1 oil pressure',unit:'PSI',decimals:1},
    {key:'oilPressureRightPsi',name:'Engine 2 oil pressure',unit:'PSI',decimals:1},
  ] },
  { heading:'Flight controls', detail:'COCKPIT & ENGINE ACTUATORS', entries:[
    { key:'throttleRatio',name:'Throttle levers',unit:'%',ratio:true },
    { key:'flapRatio',name:'Flap position',unit:'%',ratio:true },
    { key:'flapHandleRatio',name:'Flap handle',unit:'%',ratio:true },
    { key:'flapDeployRatio',name:'Flap deployment',unit:'%',ratio:true },
    { key:'flapDetentCount',name:'Configured flap detents',unit:'',decimals:0 },
    { key:'speedbrakeRatio',name:'Speedbrakes',unit:'%',ratio:true },
    { key:'elevatorTrimRatio',name:'Elevator trim',unit:'%',ratio:true },
    { key:'gearHandleDown',name:'Gear handle',unit:'',decimals:0 },
    { key:'gearDeploy0Ratio',name:'Gear 1 extension',unit:'%',ratio:true },
    { key:'gearDeploy1Ratio',name:'Gear 2 extension',unit:'%',ratio:true },
    { key:'gearDeploy2Ratio',name:'Gear 3 extension',unit:'%',ratio:true },
    { key:'autopilotServosOn',name:'Autopilot servos',unit:'',decimals:0 },
  ] },
];

function cellValue(cell: Cell, telemetry: FlightTelemetry, live: boolean) {
  const value = telemetry[cell.key];
  if (!live || typeof value !== 'number' || !Number.isFinite(value)) return '---';
  if (cell.key === 'gearHandleDown') return value > .5 ? 'DOWN' : 'UP';
  if (cell.key === 'autopilotServosOn') return value > .5 ? 'ENGAGED' : 'OFF';
  return displayValue(cell.ratio ? value * 100 : value, cell.decimals ?? 0);
}

export function TelemetryGrid({ telemetry, live }: { telemetry: FlightTelemetry; live: boolean }) {
  const [group,setGroup]=useState(0);
  const [query,setQuery]=useState('');
  const items=query.trim()?GROUPS.flatMap(g=>g.entries).filter(c=>`${c.name} ${c.key} ${c.unit}`.toLowerCase().includes(query.trim().toLowerCase())):GROUPS[group].entries;
  return <section className="monitor-card telemetry-grid-card xmc-parameter-panel">
    <div className="xmc-parameter-toolbar"><div className="xmc-segment" role="group" aria-label="Parameter group">{GROUPS.map((g,i)=><button key={g.heading} aria-pressed={!query&&group===i} onClick={()=>{setGroup(i);setQuery('');}}>{g.heading}</button>)}</div><input aria-label="Search parameters" placeholder="Search parameters" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <div className="xmc-local-scroll"><table className="xmc-parameters"><thead><tr><th>Parameter</th><th>Value</th><th>Unit</th></tr></thead><tbody>{items.map(cell=><tr key={cell.key}><td>{cell.name}</td><td>{cellValue(cell,telemetry,live)}</td><td>{cell.unit}</td></tr>)}</tbody></table>{!items.length&&<p>No matching parameters</p>}</div>
    <small className="data-footnote">Unavailable or stale data is shown as dashes.</small>
  </section>;
}
