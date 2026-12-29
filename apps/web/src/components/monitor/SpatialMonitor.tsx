import { useMemo, useRef, useState } from 'react';
import type { ServerStatus } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { aircraftToWorld, project3d, toLocalTrack, toTrackScene, validPosition, type Vec3 } from '../../telemetry/spatialMath';
import '../../styles/spatial-monitor.css';

const finite=(v:number|null|undefined):v is number=>typeof v==='number'&&Number.isFinite(v);
const fmt=(v:number|null|undefined,n=1)=>finite(v)?v.toLocaleString('en-US',{maximumFractionDigits:n}):'—';
const aircraft:Vec3[]=[{x:1.6,y:0,z:0},{x:.25,y:-.13,z:0},{x:-.32,y:-1.15,z:0},{x:-.56,y:-1.15,z:0},{x:-.35,y:-.13,z:0},{x:-1.17,y:-.55,z:0},{x:-1.36,y:-.55,z:0},{x:-1.19,y:0,z:0},{x:-1.36,y:.55,z:0},{x:-1.17,y:.55,z:0},{x:-.35,y:.13,z:0},{x:-.56,y:1.15,z:0},{x:-.32,y:1.15,z:0},{x:.25,y:.13,z:0}];
const W=1000,H=560;
const windows=[['1m',60_000],['5m',300_000],['15m',900_000]] as const;
export function SpatialMonitor({status,connected,history}:{status:ServerStatus;connected:boolean;history:HistoryPoint[]}) {
 const live=connected&&status.simulator.reachable&&status.simulator.telemetryFresh,t=status.simulator.telemetry;
 const [az,setAz]=useState(42),[el,setEl]=useState(32),[ex,setEx]=useState(1),[zoom,setZoom]=useState(1),[windowMs,setWindowMs]=useState<number>(300_000);
 const drag=useRef<{x:number;y:number}|null>(null);
 const model=useMemo(()=>{
   const end=history.at(-1)?.at??0;
   const indexed=history.map((p,index)=>({p,index})).filter(({p})=>p.at>=end-windowMs&&validPosition({latitude:p.latitude,longitude:p.longitude,altitudeFeet:p.altitude}));
   const observed=indexed.map(({p})=>p);
   const breaks=indexed.map((v,i)=>i===0||v.index!==indexed[i-1].index+1||v.p.at-indexed[i-1].p.at>5000);
   const points=toLocalTrack(observed.map(p=>({latitude:p.latitude!,longitude:p.longitude!,altitudeFeet:p.altitude!,at:p.at})));
   return {observed,points,breaks};
 },[history,windowMs]);
 const {observed,points,breaks}=model, last=observed.at(-1);
 const range=points.length?Math.max(.05,...points.map(p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z*ex)))):1;
 const minX=Math.min(0,...points.map(p=>p.x)),maxX=Math.max(0,...points.map(p=>p.x)),minY=Math.min(0,...points.map(p=>p.y)),maxY=Math.max(0,...points.map(p=>p.y));
 const minZ=Math.min(0,...points.map(p=>p.z)),maxZ=Math.max(0,...points.map(p=>p.z));
 const pad=Math.max(.05,range*.13),floor=minZ-pad/ex;
 const bounds={x0:minX-pad,x1:maxX+pad,y0:minY-pad,y1:maxY+pad};
 const project=(p:Vec3)=>project3d(toTrackScene(p,ex),az,el);
 const corners=[{x:bounds.x0,y:bounds.y0,z:floor},{x:bounds.x1,y:bounds.y0,z:floor},{x:bounds.x0,y:bounds.y1,z:floor},{x:bounds.x1,y:bounds.y1,z:floor}];
 const projected=[...corners,...corners.map(p=>({...p,z:maxZ+pad/ex})),...points].map(project);
 const minPX=Math.min(...projected.map(p=>p.x)),maxPX=Math.max(...projected.map(p=>p.x)),minPY=Math.min(...projected.map(p=>p.y)),maxPY=Math.max(...projected.map(p=>p.y));
 const scale=Math.min((W-150)/Math.max(.01,maxPX-minPX),(H-120)/Math.max(.01,maxPY-minPY))*zoom;
 const pixel=(p:Vec3)=>{const a=project(p);return {x:W/2+(a.x-(minPX+maxPX)/2)*scale,y:H/2+(a.y-(minPY+maxPY)/2)*scale};};
 const at=(p:Vec3)=>{const q=pixel(p);return q.x.toFixed(1)+','+q.y.toFixed(1);};
 const line=(a:Vec3,b:Vec3)=>'M'+at(a)+' L'+at(b);
 const trace=(flat:boolean)=>points.map((p,i)=>{const gap=breaks[i];return (gap?'M':'L')+at(flat?{...p,z:floor}:p);}).join(' ');
 const tickHeight=Math.abs(pixel({x:bounds.x0,y:bounds.y0,z:maxZ}).y-pixel({x:bounds.x0,y:bounds.y0,z:minZ}).y);
 const tickCount=Math.min(4,Math.floor(tickHeight/20));
 const ticks=el>70?[]:tickCount>0?Array.from({length:tickCount+1},(_,i)=>i/tickCount):[1];
 const rawScale=100/scale, order=10**Math.floor(Math.log10(rawScale));
 const scaleKm=([5,2,1].find(n=>n*order<=rawScale)??1)*order;
 const scaleLabel=scaleKm<1?fmt(scaleKm*1000,0)+' m':fmt(scaleKm,3)+' km';
 const tip=points.at(-1);
 const pose=live&&last&&history.at(-1)?.at===last.at&&finite(t.rollDegrees)&&finite(t.pitchDegrees)&&finite(t.headingDegrees)?{roll:t.rollDegrees,pitch:t.pitchDegrees,heading:t.headingDegrees}:null;
 const glyph=tip&&pose?aircraft.map(p=>{
   const v=aircraftToWorld(p,pose);const size=19/Math.max(scale,.0001);
   return at({x:tip.x+v.x*size,y:tip.y+v.y*size,z:tip.z+v.z*size/ex});
 }).join(' '):null;
 const reset=()=>{setAz(42);setEl(32);setZoom(1);setEx(1);};
 return <section className="xmc-spatial-workbench" aria-label="3D trajectory">
   <div className="xmc-panel-toolbar">
     <h3>3D trajectory</h3>
     <div className="xmc-segment" role="group" aria-label="Spatial history">{windows.map(([label,ms])=><button key={ms} aria-pressed={windowMs===ms} onClick={()=>setWindowMs(ms)}>{label}</button>)}</div>
     <div className="xmc-segment" role="group" aria-label="Camera"><button onClick={reset}>Isometric</button><button onClick={()=>{setAz(0);setEl(89);setZoom(1);}}>Top</button><button onClick={()=>{setAz(90);setEl(0);setZoom(1);}}>Profile</button></div>
     <label>Vertical scale<select value={ex} onChange={e=>setEx(+e.target.value)}>{[1,2,5,10].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>
     <label>Zoom<input type="range" aria-label="Spatial zoom" min=".5" max="2.5" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
   </div>
   <div className="xmc-spatial-canvas">
     <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Observed 3D track and aircraft orientation" onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;drag.current={x:e.clientX,y:e.clientY};setAz(a=>(a+dx*.4+360)%360);setEl(a=>Math.min(89,Math.max(0,a-dy*.4)));}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
       <defs><clipPath id="xmc-spatial-clip"><rect width={W} height={H}/></clipPath></defs>
       <g clipPath="url(#xmc-spatial-clip)">
         {Array.from({length:11},(_,i)=>{const f=i/10,x=bounds.x0+(bounds.x1-bounds.x0)*f,y=bounds.y0+(bounds.y1-bounds.y0)*f;return <g key={i} stroke="#343c46" strokeWidth="1"><path d={line({x,y:bounds.y0,z:floor},{x,y:bounds.y1,z:floor})}/><path d={line({x:bounds.x0,y,z:floor},{x:bounds.x1,y,z:floor})}/></g>;})}
         {points.length>0&&<>
           <path d={trace(true)} stroke="#657b89" strokeWidth="1.3" strokeDasharray="5 5" fill="none"/>
           {points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/40))===0).map((p,i)=><path key={i} d={line({...p,z:floor},p)} stroke="#385a66" strokeDasharray="3 5" fill="none"/>)}
           <path d={trace(false)} stroke="#61d7f5" strokeWidth="2.7" strokeLinejoin="round" fill="none"/>
           {tip&&(glyph?<polygon points={glyph} fill="#e9c17d" stroke="#fff0cc" strokeWidth="1.4"/>:<circle cx={pixel(tip).x} cy={pixel(tip).y} r="5" fill="#e9c17d"/>)}
           {ticks.map(f=>{const z=minZ+(maxZ-minZ)*f;const p=pixel({x:bounds.x0,y:bounds.y0,z});return <g key={f}><path d={line({x:bounds.x0,y:bounds.y0,z},{x:bounds.x0,y:bounds.y0+(bounds.y1-bounds.y0)*.035,z})} stroke="#83909c"/><text x={p.x-8} y={p.y+3} textAnchor="end" fill="#a4aebb" fontSize="11">{fmt(observed[0].altitude!+z/.0003048,0)} ft</text></g>;})}
         </>}
         {!points.length&&<g><rect x="355" y="245" width="290" height="70" rx="6" fill="#15181d" stroke="#343c46"/><text x="500" y="285" textAnchor="middle" fill="#a5afba" fontSize="16">Awaiting position data</text></g>}
       </g>
       <g transform="translate(72 485)">
         {([{x:1,y:0,z:0,label:'E',color:'#61d7f5'},{x:0,y:1,z:0,label:'N',color:'#59d2ab'},{x:0,y:0,z:1/ex,label:'UP',color:'#e9c17d'}]).map(({label,color,...p})=>{const q=project(p);return <g key={label}><line x2={q.x*36} y2={q.y*36} stroke={color} strokeWidth="2"/><text x={q.x*45} y={q.y*45} fontSize="11" fill={color} textAnchor="middle">{label}</text></g>;})}
       </g>
       {points.length>0&&<g transform="translate(825 505)" stroke="#a4aebb" fill="#a4aebb"><path d={`M0 -5 V5 M0 0 H${scaleKm*scale} M${scaleKm*scale} -5 V5`} fill="none"/><text x={scaleKm*scale/2} y="-9" textAnchor="middle" fontSize="11" stroke="none">{scaleLabel}</text></g>}
       <text x="978" y="538" textAnchor="end" fontSize="11" fill="#909ba8">Relative MSL · reference plane</text>
     </svg>
   </div>
   <div className="xmc-spatial-values">
     {[['Samples',observed.length],['MSL',fmt(last?.altitude,0)+' ft'],['AGL',fmt(live?t.aglFeet:null,0)+' ft'],['Heading',fmt(live?t.headingDegrees:null,0)+'°'],['Pitch',fmt(live?t.pitchDegrees:null)+'°'],['Bank',fmt(live?t.rollDegrees:null)+'°']].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}
   </div>
 </section>;
}
