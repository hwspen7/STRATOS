import { useState } from 'react';
import type { FlightTelemetry, ServerStatus } from '@xplane/shared';
import { value } from '../../telemetry/flightAnalytics';
import '../../styles/system-topology.css';
import { EMPTY_FLIGHT_TELEMETRY } from '../../telemetry/format';
const number=(n:number|null|undefined,unit='',d=1)=>`${value(n,d)}${typeof n==='number'?unit:''}`;
const yes=(n:number|null|undefined)=>n==null?'UNKNOWN':n>.5?'ON':'OFF';
type Row=[string,string];
function Matrix({title,rows}:{title:string;rows:Row[]}){
 return <div className="xmc-matrix-section"><h3>{title}</h3><table className="xmc-matrix"><tbody>{rows.map(([label,v])=><tr key={label}><th>{label}</th><td>{v}</td></tr>)}</tbody></table></div>;
}
export function EventWaterfall({events}:{events:{at:number;flag:number;event:string}[]}){
 const recent=events.slice(0,80).slice().reverse();const start=recent[0]?.at??0,last=recent.at(-1)?.at??start;const duration=Math.max(1000,last-start);
 const title=['OVERSPEED','LOW SPEED','BANK','TERRAIN DESCENT','N1 ASYMMETRY','GEAR DISAGREE','BUS VOLTAGE','HYDRAULICS','CABIN ALTITUDE','ICING','APPROACH'];
 return <div className="xmc-system-card xmc-event-panel"><h3>Advisory lifecycle</h3><svg viewBox="0 0 960 276" role="img" aria-label="Alert timeline with subsystem swimlanes">
   {title.map((name,i)=><g key={name}><rect x="145" y={18+i*21} width="795" height="19" fill={i%2?'#0f293b':'#163044'}/><text x="6" y={32+i*21} fill="#9cb9ca" fontSize="10">{name}</text></g>)}
   {[0,.25,.5,.75,1].map(f=><g key={f}><path d={`M${150+780*f} 18V250`} stroke="#36556b" strokeDasharray="2 5"/><text x={150+780*f} y="267" textAnchor="middle" fill="#799db4" fontSize="10">{recent.length?new Date(start+duration*f).toLocaleTimeString():'—'}</text></g>)}
   {recent.map((e,i)=><g key={`${e.at}-${i}`}><circle cx={150+780*(e.at-start)/duration} cy={27+Math.min(10,e.flag)*21} r="5" fill={e.event==='raised'?'#f38d92':'#5dd6ae'} stroke="#152d3c" strokeWidth="1"/><title>{`${title[e.flag]??'UNKNOWN'} · ${e.event} · ${new Date(e.at).toLocaleTimeString()}`}</title></g>)}
  </svg><div className="xmc-event-legend"><span>● Raised</span><span>● Cleared</span><span>{events.length} events</span></div></div>;
}
export function SystemTopology({status,connected}:{status:ServerStatus;connected:boolean}){
 const [tab,setTab]=useState('power');
 const live=connected&&status.simulator.reachable&&status.simulator.telemetryFresh;
 const t:FlightTelemetry=live?status.simulator.telemetry:EMPTY_FLIGHT_TELEMETRY;
 const tabs=[['power','Powerplant'],['electrical','Electrical & hydraulics'],['controls','Autopilot & controls'],['environment','Environment']];
 const pct=(v:number|null)=>number(v==null?null:100*v,'%',1);
 const rows:[string,string,string][]=[
  ['Running',yes(t.engineRunningLeft),yes(t.engineRunningRight)],
  ['N1 (%)',value(t.n1LeftPercent,1),value(t.n1RightPercent,1)],
  ['N2 (%)',value(t.n2LeftPercent,1),value(t.n2RightPercent,1)],
  ['EGT (°C)',value(t.egtLeftC,0),value(t.egtRightC,0)],
  ['Fuel flow (kg/s)',value(t.fuelFlowLeftKgS,3),value(t.fuelFlowRightKgS,3)],
  ['Oil pressure (psi)',value(t.oilPressureLeftPsi,1),value(t.oilPressureRightPsi,1)],
 ];
 return <section className="xmc-systems-suite xmc-subsystems">
  <div className="xmc-segment" role="group" aria-label="Subsystem group">{tabs.map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
  <div className="xmc-system-matrix xmc-local-scroll">
    {tab==='power'&&<><table className="xmc-matrix xmc-engine-matrix"><thead><tr><th>Parameter</th><th>Engine 1</th><th>Engine 2</th></tr></thead><tbody>{rows.map(([label,a,b])=><tr key={label}><th>{label}</th><td>{a}</td><td>{b}</td></tr>)}<tr className="xmc-matrix-group"><th colSpan={3}>Fuel &amp; loading</th></tr><tr><th>Fuel mass</th><td colSpan={2}>{number(t.fuelWeightKg,' kg',0)}</td></tr><tr><th>Gross mass</th><td colSpan={2}>{number(t.grossWeightKg,' kg',0)}</td></tr></tbody></table></>}
    {tab==='electrical'&&<div className="xmc-matrix-pair"><Matrix title="Electrical" rows={[[ 'Generator 1',yes(t.generatorLeftOn)],['Generator 2',yes(t.generatorRightOn)],['Battery',number(t.batteryVolts,' V')],['Bus voltage',number(t.electricalBusVolts,' V')]]}/><Matrix title="Hydraulics" rows={[[ 'Pressure channel 1 (raw)',value(t.hydraulicPressure1Raw,1)],['Pressure channel 2 (raw)',value(t.hydraulicPressure2Raw,1)],['Reservoir 1',pct(t.hydraulicFluid1Ratio)]]}/></div>}
    {tab==='controls'&&<div className="xmc-matrix-pair">
      <Matrix title="Autopilot / navigation" rows={[[ 'AP servos',yes(t.autopilotServosOn)],['Autothrottle',yes(t.autothrottleOn)],['Selected heading',number(t.selectedHeadingDegrees,'°',0)],['Selected altitude',number(t.selectedAltitudeFeet,' ft',0)],['Selected vertical speed',number(t.selectedVerticalSpeedFpm,' fpm',0)],['FD mode (raw)',value(t.flightDirectorMode,0)],['Heading mode (raw)',value(t.autopilotHeadingMode,0)],['Altitude mode (raw)',value(t.autopilotAltitudeMode,0)],['Navigation mode (raw)',value(t.autopilotNavMode,0)],['Approach mode (raw)',value(t.autopilotApproachMode,0)],['Nav deviation',number(t.navDeviationDots,' dots',2)],['Glideslope deviation',number(t.glideslopeDeviationDots,' dots',2)]]}/>
      <Matrix title="Landing & flight controls" rows={[[ 'Gear lever',t.gearHandleDown==null?'—':t.gearHandleDown>.5?'DOWN':'UP'],['Gear leg 1',pct(t.gearDeploy0Ratio)],['Gear leg 2',pct(t.gearDeploy1Ratio)],['Gear leg 3',pct(t.gearDeploy2Ratio)],['Flap lever',pct(t.flapHandleRatio)],['Actual flaps',pct(t.flapDeployRatio)],['Speedbrake',pct(t.speedbrakeRatio)],['Elevator trim',pct(t.elevatorTrimRatio)],['Wheel brakes',pct(t.wheelBrakeRatio)],['Reverse',yes(t.reverseActive)]]}/>
    </div>}
    {tab==='environment'&&<div className="xmc-matrix-pair"><Matrix title="Cabin / pressurization" rows={[[ 'Cabin altitude',number(t.cabinAltitudeFeet,' ft',0)],['Cabin vertical speed',number(t.cabinVerticalSpeedFpm,' fpm',0)],['Differential pressure',number(t.cabinDifferentialPsi,' psi',2)]]}/><Matrix title="Anti-ice / environment" rows={[[ 'Outside air temperature',number(t.outsideAirTempC,' °C')],['Wing ice ratio',pct(t.wingIceRatio)],['Wing anti-ice switch',yes(t.wingAntiIceOn)],['Pitot heat',yes(t.pitotHeatOn)]]}/></div>}
  </div>
 </section>;
}
