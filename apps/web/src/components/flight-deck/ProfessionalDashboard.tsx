/* XMC_CONTROL_INSTRUMENT_RELIABILITY_20261029 */
import { useState } from 'react';
import type { FlightTelemetry, ServerStatus } from '@xplane/shared';
import { type HistoryPoint } from '../../hooks/useTelemetryHistory';
import { picture, pathDriven } from '../../telemetry/analytics/flightAnalytics';
import { AviationChart } from './AviationChart';
import { SpatialMonitor } from './SpatialMonitor';
import { B787PrimaryFlightDisplay } from '../mobile/B787PrimaryFlightDisplay';
import '../../styles/flight-deck/professional-dashboard.css';

const finite=(v:number|null|undefined):v is number=>typeof v==='number'&&Number.isFinite(v);
const read=(v:number|null|undefined,digits=0)=>finite(v)?v.toLocaleString('en-US',{maximumFractionDigits:digits}):'—';
const fmtAlt=(ft:number|null|undefined)=>!finite(ft)?'—':ft>=18000?'FL'+Math.round(ft/100).toString().padStart(3,'0'):Math.round(ft).toLocaleString('en-US')+' ft';
const fmtPct=(ratio:number|null|undefined)=>finite(ratio)?Math.round(ratio*100)+'%':'—';
const isEmpty=(v:string)=>v==='—'||v==='— / —'||v==='— kg'||v==='UNAVAILABLE';

/* Boeing 787 Upper EICAS circular arc dial (sweeps 210° clockwise from 8 o'clock to 3 o'clock). */
function arcPath(cx:number,cy:number,r:number,a0Deg:number,a1Deg:number){
 const rad=(d:number)=>(d*Math.PI)/180;
 const x0=cx+r*Math.cos(rad(a0Deg)),y0=cy+r*Math.sin(rad(a0Deg));
 const x1=cx+r*Math.cos(rad(a1Deg)),y1=cy+r*Math.sin(rad(a1Deg));
 const large=Math.abs(a1Deg-a0Deg)>180?1:0;
 return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function EicasDial({value,max,warnAt,redAt,digits,live,label}:{value:number|null;max:number;warnAt?:number;redAt?:number;digits:number;live:boolean;label:string}){
 const cx=46,cy=46,r=34,start=-210,span=210;
 const hasVal=live&&finite(value);
 const frac=hasVal?Math.max(0,Math.min(1,value/max)):0;
 const endAngle=start+span*frac;
 const rad=(d:number)=>(d*Math.PI)/180;
 const nx=cx+(r-2)*Math.cos(rad(endAngle)),ny=cy+(r-2)*Math.sin(rad(endAngle));
 const isRed=hasVal&&redAt!=null&&value>=redAt;
 const isWarn=hasVal&&warnAt!=null&&value>=warnAt&&!isRed;
 const stroke=isRed?'#f87171':isWarn?'#fbbf24':'#38bdf8';
 const textVal=hasVal?value.toFixed(digits):'—';
 const warnAngle=warnAt!=null?start+span*Math.min(1,warnAt/max):null;
 const redAngle=redAt!=null?start+span*Math.min(1,redAt/max):null;

 return <svg viewBox="0 0 92 74" className="xmc-eicas-dial" role="img" aria-label={`${label} ${textVal}`}>
   <path d={arcPath(cx,cy,r,start,start+span)} fill="none" stroke="#272c36" strokeWidth="5.2" strokeLinecap="round"/>
   {warnAngle!=null&&redAngle!=null&&<path d={arcPath(cx,cy,r,warnAngle,redAngle)} fill="none" stroke="#fbbf24" strokeWidth="5.2" opacity=".4"/>}
   {redAngle!=null&&<path d={arcPath(cx,cy,r,redAngle,start+span)} fill="none" stroke="#f87171" strokeWidth="5.2" opacity=".65"/>}
   {hasVal&&frac>0.005&&<path d={arcPath(cx,cy,r,start,endAngle)} fill="none" stroke={stroke} strokeWidth="5.2" strokeLinecap="round"/>}
   {hasVal&&<line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#f8fafc" strokeWidth="1.7" strokeLinecap="round"/>}
   <circle cx={cx} cy={cy} r="2" fill="#5b6372"/>
   <rect x="44" y="47" width="45" height="20" rx="2.5" fill="#08090c" stroke={isRed?'#f87171':isWarn?'#fbbf24':'#353c4a'} strokeWidth="1"/>
   <text x="66.5" y="61" textAnchor="middle" fill={!hasVal?'#858e9e':isRed?'#fca5a5':isWarn?'#fde68a':'#f8fafc'} fontSize="11.5" fontWeight="650">{textVal}</text>
 </svg>;
}

function PrimaryDeckStack({t,live}:{t:FlightTelemetry;live:boolean}){
 const apOn=live&&finite(t.autopilotServosOn)&&t.autopilotServosOn>.5;
 const atOn=live&&finite(t.autothrottleOn)&&t.autothrottleOn>.5;
 const revOn=live&&finite(t.reverseActive)&&t.reverseActive>.5;
 const gears:[string,number|null][]=[['NOSE',t.gearDeploy0Ratio],['LEFT',t.gearDeploy1Ratio],['RIGHT',t.gearDeploy2Ratio]];
 const gearInfo=(r:number|null)=>!live||!finite(r)?{cls:'off',txt:'—'}:r>.95?{cls:'down',txt:'DN'}:r<.05?{cls:'up',txt:'UP'}:{cls:'transit',txt:'TR'};
 const mcpHdg=live&&finite(t.selectedHeadingDegrees)?Math.round(t.selectedHeadingDegrees).toString().padStart(3,'0')+'°':'—';
 const mcpAlt=live?fmtAlt(t.selectedAltitudeFeet):'—';
 const vsTarget=live&&finite(t.selectedVerticalSpeedFpm)?((t.selectedVerticalSpeedFpm>0?'+':'')+Math.round(t.selectedVerticalSpeedFpm).toLocaleString('en-US')+' fpm'):'—';
 const ffL=live&&finite(t.fuelFlowLeftKgS)?Math.round(t.fuelFlowLeftKgS*3600):null;
 const ffR=live&&finite(t.fuelFlowRightKgS)?Math.round(t.fuelFlowRightKgS*3600):null;
 const flapPct=live&&finite(t.flapDeployRatio)?Math.max(0,Math.min(100,t.flapDeployRatio*100)):0;
 const spdBrkPct=live&&finite(t.speedbrakeRatio)?Math.max(0,Math.min(100,t.speedbrakeRatio*100)):0;
 const n2Str=`${live&&finite(t.n2LeftPercent)?t.n2LeftPercent.toFixed(0):'—'} / ${live&&finite(t.n2RightPercent)?t.n2RightPercent.toFixed(0):'—'}`;
 const ffStr=`${ffL!=null?ffL:'—'} / ${ffR!=null?ffR:'—'}`;
 const oilStr=`${live&&finite(t.oilPressureLeftPsi)?Math.round(t.oilPressureLeftPsi):'—'} / ${live&&finite(t.oilPressureRightPsi)?Math.round(t.oilPressureRightPsi):'—'}`;
 const trimStr=live?fmtPct(t.elevatorTrimRatio):'—';
 const aoaStr=live&&finite(t.angleOfAttackDegrees)?t.angleOfAttackDegrees.toFixed(1)+'°':'—';
 const cabAltStr=live&&finite(t.cabinAltitudeFeet)?Math.round(t.cabinAltitudeFeet).toLocaleString('en-US')+' ft':'—';
 const diffPStr=live&&finite(t.cabinDifferentialPsi)?t.cabinDifferentialPsi.toFixed(2)+' psi':'—';
 const flapStr=live?fmtPct(t.flapDeployRatio):'—';
 const spdBrkStr=live?fmtPct(t.speedbrakeRatio):'—';

 return <div className="xmc-pfd-stack">
   <div className="xmc-fma-bar" aria-label="Flight mode annunciator and MCP targets">
     <div><small>FMA</small><strong className={!live?'xmc-dim-val':apOn?'xmc-fma-engaged':''}>{live?(apOn?'AP ENG':'AP OFF'):'—'}<span>{live&&atOn?' · A/T':''}</span></strong></div>
     <div><small>HDG SEL</small><strong className={mcpHdg==='—'?'xmc-dim-val':'xmc-fma-mcp'}>{mcpHdg}</strong></div>
     <div><small>ALT SEL</small><strong className={mcpAlt==='—'?'xmc-dim-val':'xmc-fma-mcp'}>{mcpAlt}</strong></div>
     <div><small>V/S SEL</small><strong className={vsTarget==='—'?'xmc-dim-val':''}>{vsTarget}</strong></div>
   </div>
   <div className="xmc-pfd-frame"><B787PrimaryFlightDisplay telemetry={t} live={live} desktop/></div>
   <div className="xmc-eicas-lower" aria-label="Upper EICAS engine and configuration">
     <div className="xmc-eicas-engines">
       <div className="xmc-eicas-title"><span>EICAS</span><small>ENG 1 / 2</small></div>
       <div className="xmc-dial-row">
         <EicasDial value={t.n1LeftPercent} max={110} warnAt={95} redAt={101} digits={1} live={live} label="Engine 1 N1"/>
         <span className="xmc-dial-metric">N1<small>%</small></span>
         <EicasDial value={t.n1RightPercent} max={110} warnAt={95} redAt={101} digits={1} live={live} label="Engine 2 N1"/>
       </div>
       <div className="xmc-dial-row">
         <EicasDial value={t.egtLeftC} max={1000} warnAt={850} redAt={950} digits={0} live={live} label="Engine 1 EGT"/>
         <span className="xmc-dial-metric">EGT<small>°C</small></span>
         <EicasDial value={t.egtRightC} max={1000} warnAt={850} redAt={950} digits={0} live={live} label="Engine 2 EGT"/>
       </div>
       <div className="xmc-eng-secondary">
         <div><small>N2 %</small><strong className={isEmpty(n2Str)?'xmc-dim-val':''}>{n2Str}</strong></div>
         <div><small>FF kg/h</small><strong className={isEmpty(ffStr)?'xmc-dim-val':''}>{ffStr}</strong></div>
         <div><small>OIL P</small><strong className={isEmpty(oilStr)?'xmc-dim-val':''}>{oilStr}</strong></div>
       </div>
     </div>
     <div className="xmc-eicas-status">
       <div className="xmc-eicas-title"><span>CONFIG · CABIN</span><span className={revOn?'xmc-rev-badge on':'xmc-rev-badge'}>REV {live?(revOn?'ON':'STOW'):'—'}</span></div>
       <div className="xmc-gear-tiles">
         {gears.map(([name,ratio])=>{const g=gearInfo(ratio);return <div key={name} className={'xmc-gear-tile xmc-gear-tile-'+g.cls}><small>{name}</small><strong className={g.txt==='—'?'xmc-dim-val':''}>{g.txt}</strong></div>;})}
       </div>
       <div className="xmc-surface-bars">
         <div className="xmc-eng-row">
           <div className="xmc-eng-head"><span>FLAPS</span><strong className={flapStr==='—'?'xmc-dim-val':''}>{flapStr}</strong></div>
           <div className="xmc-bar-track"><i style={{width:flapPct+'%'}}/></div>
         </div>
         <div className="xmc-eng-row">
           <div className="xmc-eng-head"><span>SPDBRK</span><strong className={spdBrkStr==='—'?'xmc-dim-val':''}>{spdBrkStr}</strong></div>
           <div className="xmc-bar-track xmc-bar-amber"><i style={{width:spdBrkPct+'%'}}/></div>
         </div>
       </div>
       <div className="xmc-cfg-grid">
         <div><small>TRIM</small><strong className={trimStr==='—'?'xmc-dim-val':''}>{trimStr}</strong></div>
         <div><small>AOA</small><strong className={aoaStr==='—'?'xmc-dim-val':''}>{aoaStr}</strong></div>
         <div><small>CAB ALT</small><strong className={cabAltStr==='—'?'xmc-dim-val':''}>{cabAltStr}</strong></div>
         <div><small>DIFF P</small><strong className={diffPStr==='—'?'xmc-dim-val':''}>{diffPStr}</strong></div>
       </div>
     </div>
   </div>
 </div>;
}

export function ProfessionalDashboard({status,connected,history}:{status:ServerStatus;connected:boolean;history:HistoryPoint[]}){
 const [navView,setNavView]=useState<'chart'|'spatial'>('chart');
 const sim=status.simulator,t=sim.telemetry,live=connected&&sim.reachable&&sim.telemetryFresh,state=picture(status,connected);
 const windText=live&&finite(t.windFromTrueDegrees)&&finite(t.windSpeedKnots)
   ? `${Math.round(t.windFromTrueDegrees).toString().padStart(3,'0')}° / ${Math.round(t.windSpeedKnots)} kt`
   : '—';
 const oatText=live&&finite(t.outsideAirTempC)?`${Math.round(t.outsideAirTempC)} °C`:'—';
 const fobText=live&&finite(t.fuelWeightKg)?`${read(t.fuelWeightKg)} kg`:'—';
 const acftText=live?t.aircraftIcao??'—':'—';
 const linkText=connected&&status.armed?status.controlPhase:'STANDBY';
 return <main className="xpd-dashboard xmc-overview" aria-label="Flight overview">
   {pathDriven(status)&&<p role="status">External path control</p>}
   <section className="xmc-instrument-board">
     <div className="xmc-instrument-pair">
       <div className="xmc-instrument-section">
         <div className="xmc-section-head">
           <h3>PFD</h3>
           <span className={live?'xmc-live-pill on':'xmc-live-pill'}>{live?'LIVE':'STANDBY'}</span>
         </div>
         <PrimaryDeckStack t={t} live={live}/>
       </div>
       <div className="xmc-instrument-section">
         <div className="xmc-section-head">
           <h3>ND</h3>
           <div className="xmc-segment" role="group" aria-label="Navigation view">
             <button type="button" aria-pressed={navView==='chart'} onClick={()=>setNavView('chart')}>CHART</button>
             <button type="button" aria-pressed={navView==='spatial'} onClick={()=>setNavView('spatial')}>3D PATH</button>
           </div>
         </div>
         <div hidden={navView!=='chart'} className="xmc-nav-pane"><AviationChart history={history} t={t} live={live}/></div>
         <div hidden={navView!=='spatial'} className="xmc-nav-pane"><SpatialMonitor status={status} connected={connected} history={history} embedded/></div>
       </div>
     </div>
     <div className="xmc-instrument-readout">
       {[
         ['ACFT',acftText],
         ['FLT PHASE',state.phase],
         ['WIND',windText],
         ['SAT',oatText],
         ['FOB',fobText],
         ['CTRL LINK',linkText],
       ].map(([label,v])=><div key={label}><small>{label}</small><strong className={isEmpty(v)||v==='STANDBY'?'xmc-dim-val':''}>{v}</strong></div>)}
     </div>
     {state.evidence.length>0&&<div className="xmc-instrument-alerts" role="status">{state.evidence.map(e=><span key={e.name}><strong>{e.name}</strong> {e.observed}</span>)}</div>}
   </section>
 </main>;
}
