import { totalFuel,engine,engines } from '../../telemetry/airframe';
import { useState } from 'react';
import {energyHeight,windComponents} from '../../telemetry/engineering';
import type { ServerStatus } from '@xplane/shared';
import { pathDriven, value } from '../../telemetry/flightAnalytics';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { assessFlight } from './FlightAssessment';
import { TelemetryTrends } from './TelemetryTrends';
import '../../styles/flight-analytics.css';
const colors={cyan:'#56c9ed',gold:'#f2bf7d',green:'#67d1a5'};
const finite=(x:number|null):x is number=>x!==null&&Number.isFinite(x);
function EngineCrossplot({points}:{points:HistoryPoint[]}) {
 const pairs=points.filter(p=>finite(p.n1L)&&finite(p.n1R));
 const toX=(x:number)=>58+x*4.55,toY=(x:number)=>235-x*1.95;
 return <div className="xmc-advanced-card"><div className="xmc-card-head"><div><b>Engine symmetry</b><small>Left vs right N1 · ±10 percentage-point guide bands</small></div><small>{pairs.length} observations</small></div><svg viewBox="0 0 580 275" role="img" aria-label="Engine N1 symmetry scatter plot">
  {[0,25,50,75,100].map(n=><g key={n}><path d={`M${toX(n)} 40V235 M58 ${toY(n)}H515`} stroke="#26435a" strokeDasharray="3 6"/><text x={toX(n)} y="252" textAnchor="middle" fill="#9ab9c9" fontSize="10">{n}</text><text x="48" y={toY(n)+4} textAnchor="end" fill="#9ab9c9" fontSize="10">{n}</text></g>)}
  <path d={`M${toX(0)} ${toY(0)}L${toX(100)} ${toY(100)}`} stroke={colors.green} fill="none" strokeWidth="1.4" strokeDasharray="6 5"/>
  <path d={`M${toX(10)} ${toY(0)}L${toX(100)} ${toY(90)} M${toX(0)} ${toY(10)}L${toX(90)} ${toY(100)}`} stroke={colors.gold} fill="none" strokeOpacity=".8" strokeDasharray="4 7"/>
  {pairs.filter((_,i)=>i%Math.max(1,Math.ceil(pairs.length/450))===0).map((p,i)=><circle key={i} cx={toX(p.n1L!)} cy={toY(p.n1R!)} r="2.2" fill={colors.cyan} opacity=".7"/>)}
  <text x="290" y="271" textAnchor="middle" fill="#9ab9cb" fontSize="11">ENGINE 1 N1 (%)</text><text x="18" y="129" textAnchor="middle" transform="rotate(-90 18 129)" fill="#9ab9cb" fontSize="11">ENGINE 2 N1 (%)</text>
 </svg></div>;
}
export function FlightAnalytics({status,connected,history}:{status:ServerStatus;connected:boolean;history:HistoryPoint[]}) {
 const [view,setView]=useState<'trends'|'performance'>('trends');
 const t=status.simulator.telemetry,live=connected&&status.simulator.reachable&&status.simulator.telemetryFresh;
 const driven=pathDriven(status),paused=status.simulator.simPaused;
 const valid=live&&!driven&&!paused;
 const wind=valid?windComponents(t,t.headingDegrees):null;
 const power=valid?energyHeight(t):null;
 const native=status.simulator.advisoryEvents??[];
 const extraAssessment=assessFlight(status,valid,history).filter(a=>['Airspeed trend','Stall-speed reference','Altitude select','Landing gear','Flap tracking'].includes(a.name));
 const count=valid?(engines(t)??2):2;
 const keys=count>2?(['engThrottle','engRPM','engN1','engThrust','engPower','engEgt','engFlow'] as const):(['engThrottle','engRPM','engThrust','engPower'] as const);
 return <section className="xmc-pro-suite xmc-live-analysis">
  <div className="xmc-page-toolbar"><h2>Live analytics</h2><div className="xmc-segment" role="group" aria-label="Analysis view"><button aria-pressed={view==='trends'} onClick={()=>setView('trends')}>Trends</button><button aria-pressed={view==='performance'} onClick={()=>setView('performance')}>Performance</button></div></div>
  {(driven||paused)&&<p role="status">{driven?'External path control · derived telemetry suspended.':'Simulator paused · history retained.'}</p>}
  <div hidden={view!=='trends'} className="xmc-trends-wrap"><TelemetryTrends history={driven?[]:history} telemetry={t} live={valid} events={native}/></div>
  <div hidden={view!=='performance'} className="xmc-performance xmc-local-scroll">
    <div className="xmc-pro-kpis">{[
      ['ENERGY HEIGHT · FT',value(power)],['WIND FROM · °T',value(valid?t.windFromTrueDegrees:null)],
      ['HEADWIND · KT',value(wind?.head,1)],['FROM RIGHT · KT',value(wind?.cross,1)],
      ['FUEL FLOW · KG/H',valid&&totalFuel(t)!=null?value(3600*totalFuel(t)!):'—']
    ].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
    <div className="xmc-performance-grid">
      <EngineCrossplot points={driven?[]:history}/>
      <article className="xmc-advanced-card xmc-engine-data"><h3>{valid?t.aircraftIcao??'Aircraft':'Aircraft'} · Engine performance</h3>
        <div className="xmc-table-scroll"><table><thead><tr><th>Engine</th><th>Throttle</th><th>RPM</th>{count>2&&<th>N1 %</th>}<th>Thrust N</th><th>Power W</th>{count>2&&<><th>EGT °C</th><th>Fuel kg/s</th></>}</tr></thead>
        <tbody>{Array.from({length:count},(_,i)=><tr key={i}><td>{i+1}</td>{keys.map(k=><td key={k}>{value(valid?engine(t,k,i):null,k==='engFlow'?4:2)}</td>)}</tr>)}</tbody></table></div>
        <div className="xmc-system-rows">{[['Lift',value(valid?t.liftN:null)+' N'],['Drag',value(valid?t.dragN:null)+' N'],['Air density',value(valid?t.airDensity:null,3)+' kg/m³'],['Simulation rate',value(valid?t.simRate:null,2)+'×']].map(([k,v])=><div className="xmc-system-row" key={k}><span>{k}</span><b>{v}</b></div>)}</div>
      </article>
    </div>
    {extraAssessment.length>0&&<div className="xmc-performance-observations">{extraAssessment.map(a=><div key={a.name} title={a.detail}><small>{a.name}</small><strong className={a.status==='watch'?'xmc-watch':''}>{a.state}</strong></div>)}</div>}
  </div>
 </section>;
}
