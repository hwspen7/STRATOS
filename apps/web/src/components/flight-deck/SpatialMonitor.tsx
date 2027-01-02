import { useEffect, useMemo, useRef, useState, type WheelEvent } from 'react';
import type { ServerStatus } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { aircraftToWorld, project3d, toLocalTrack, toTrackScene, validPosition, type Vec3 } from '../../telemetry/navigation/spatialMath';
import '../../styles/flight-deck/spatial-monitor.css';

const finite=(v:number|null|undefined):v is number=>typeof v==='number'&&Number.isFinite(v);
const fmt=(v:number|null|undefined,n=1)=>finite(v)?v.toLocaleString('en-US',{maximumFractionDigits:n}):'—';
const fmtAlt=(ft:number|null|undefined)=>{
  if(!finite(ft)) return '—';
  return ft>=18000 ? 'FL'+Math.round(ft/100).toString().padStart(3,'0') : Math.round(ft).toLocaleString('en-US')+' ft';
};
const fmtVs=(vs:number|null|undefined)=>{
  if(!finite(vs)) return '—';
  const rounded=Math.round(vs/50)*50;
  return (rounded>0?'+':'')+rounded.toLocaleString('en-US')+' fpm';
};
const vsColor=(vs:number|null|undefined)=>!finite(vs)?'#56ccf2':vs>=150?'#7dd3fc':vs<=-150?'#f5b041':'#56ccf2';

/* Commercial swept-wing airliner geometry in body axes (x forward, y starboard, z up). */
const airlinerPlan:Vec3[]=[
  {x:1.75,y:0,z:0},{x:1.25,y:-.16,z:0},{x:.42,y:-.17,z:0},{x:-.28,y:-1.38,z:.05},{x:-.56,y:-1.38,z:.05},
  {x:-.24,y:-.17,z:0},{x:-1.18,y:-.12,z:0},{x:-1.52,y:-.58,z:.04},{x:-1.72,y:-.58,z:.04},{x:-1.46,y:0,z:0},
  {x:-1.72,y:.58,z:.04},{x:-1.52,y:.58,z:.04},{x:-1.18,y:.12,z:0},{x:-.24,y:.17,z:0},
  {x:-.56,y:1.38,z:.05},{x:-.28,y:1.38,z:.05},{x:.42,y:.17,z:0},{x:1.25,y:.16,z:0},
];
const airlinerFin:Vec3[]=[
  {x:-1.02,y:0,z:.05},{x:-1.64,y:0,z:.68},{x:-1.78,y:0,z:.68},{x:-1.48,y:0,z:.04},
];

const windows=[['1m',60_000],['5m',300_000],['15m',900_000]] as const;
const scales=[1,2,5] as const;
const clampZoom=(z:number)=>Math.min(2.6,Math.max(.55,Math.round(z*100)/100));
type CameraPreset='iso'|'top'|'profile'|'custom';

export function SpatialMonitor({status,connected,history,embedded=false}:{status:ServerStatus;connected:boolean;history:HistoryPoint[];embedded?:boolean}) {
  const live=connected&&status.simulator.reachable&&status.simulator.telemetryFresh,t=status.simulator.telemetry;
  const [az,setAz]=useState(40),[el,setEl]=useState(28),[ex,setEx]=useState<number>(2),[zoom,setZoom]=useState(1);
  const [preset,setPreset]=useState<CameraPreset>('iso');
  const [windowMs,setWindowMs]=useState<number>(300_000);
  const [dimensions,setDimensions]=useState({width:720,height:580});
  const canvasRef=useRef<HTMLDivElement|null>(null);
  const drag=useRef<{x:number;y:number}|null>(null);

  useEffect(()=>{
    const elNode=canvasRef.current;
    if(!elNode||typeof ResizeObserver==='undefined') return;
    const resize=new ResizeObserver(([entry])=>{
      if(!entry) return;
      const width=Math.max(320,Math.round(entry.contentRect.width));
      const height=Math.max(260,Math.round(entry.contentRect.height));
      setDimensions(old=>old.width===width&&old.height===height?old:{width,height});
    });
    resize.observe(elNode);
    return ()=>resize.disconnect();
  },[]);

  const W=dimensions.width,H=dimensions.height;

  const model=useMemo(()=>{
    const end=history.at(-1)?.at??0;
    const indexed=history.map((p,index)=>({p,index})).filter(({p})=>p.at>=end-windowMs&&validPosition({latitude:p.latitude,longitude:p.longitude,altitudeFeet:p.altitude}));
    const observed=indexed.map(({p})=>p);
    const breaks=indexed.map((v,i)=>i===0||v.index!==indexed[i-1].index+1||v.p.at-indexed[i-1].p.at>5000);
    const points=toLocalTrack(observed.map(p=>({latitude:p.latitude!,longitude:p.longitude!,altitudeFeet:p.altitude!,at:p.at})));
    return {observed,points,breaks};
  },[history,windowMs]);

  const {observed,points,breaks}=model, last=observed.at(-1);
  const originAlt=observed[0]?.altitude??0;

  /* Dominant horizontal heading for true along-track profile camera. */
  const trackBearing=useMemo(()=>{
    if(live&&finite(t.headingDegrees)) return t.headingDegrees;
    if(points.length>=2){
      const a=points[Math.max(0,points.length-20)],b=points[points.length-1];
      const dx=b.x-a.x,dy=b.y-a.y;
      if(dx*dx+dy*dy>1e-6) return ((Math.atan2(dx,dy)*180/Math.PI)+360)%360;
    }
    return 0;
  },[live,t.headingDegrees,points]);

  const range=points.length?Math.max(.18,...points.map(p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z*ex)))):1.2;
  const minX=Math.min(0,...points.map(p=>p.x)),maxX=Math.max(0,...points.map(p=>p.x));
  const minY=Math.min(0,...points.map(p=>p.y)),maxY=Math.max(0,...points.map(p=>p.y));
  const minZ=Math.min(0,...points.map(p=>p.z)),maxZ=Math.max(0,...points.map(p=>p.z));
  const spanXY=Math.max(maxX-minX,maxY-minY,.4);
  const cx=(minX+maxX)/2,cy=(minY+maxY)/2,half=spanXY/2+Math.max(.08,range*.14);
  const padZ=Math.max(.04,range*.12)/ex;
  const floor=minZ-padZ,ceil=maxZ+padZ;
  const bounds={x0:cx-half,x1:cx+half,y0:cy-half,y1:cy+half};

  const project=(p:Vec3)=>project3d(toTrackScene(p,ex),az,el);
  const corners=[
    {x:bounds.x0,y:bounds.y0,z:floor},{x:bounds.x1,y:bounds.y0,z:floor},
    {x:bounds.x0,y:bounds.y1,z:floor},{x:bounds.x1,y:bounds.y1,z:floor},
  ];
  const projected=[...corners,...corners.map(p=>({...p,z:ceil})),...points].map(project);
  const minPX=Math.min(...projected.map(p=>p.x)),maxPX=Math.max(...projected.map(p=>p.x));
  const minPY=Math.min(...projected.map(p=>p.y)),maxPY=Math.max(...projected.map(p=>p.y));
  const scale=Math.min((W-116)/Math.max(.01,maxPX-minPX),(H-110)/Math.max(.01,maxPY-minPY))*zoom;
  const pixel=(p:Vec3)=>{const a=project(p);return {x:W/2+(a.x-(minPX+maxPX)/2)*scale,y:H/2+(a.y-(minPY+maxPY)/2)*scale};};
  const at=(p:Vec3)=>{const q=pixel(p);return q.x.toFixed(1)+','+q.y.toFixed(1);};
  const line=(a:Vec3,b:Vec3)=>'M'+at(a)+' L'+at(b);

  /* Ground track shadow path */
  const groundTrace=points.map((p,i)=>(breaks[i]?'M':'L')+at({...p,z:floor})).join(' ');

  /* Translucent altitude curtain polygons split by continuity breaks */
  const curtains=useMemo(()=>{
    if(points.length<2) return [];
    const out:string[]=[];
    let start=0;
    const flush=(from:number,to:number)=>{
      if(to-from<2) return;
      const stride=Math.max(1,Math.ceil((to-from)/180));
      const idx:number[]=[];
      for(let k=from;k<to;k+=stride) idx.push(k);
      if(idx[idx.length-1]!==to-1) idx.push(to-1);
      const top=idx.map(k=>at(points[k]));
      const bot=idx.slice().reverse().map(k=>at({...points[k],z:floor}));
      out.push(`M${top.join(' L')} L${bot.join(' L')} Z`);
    };
    for(let i=1;i<points.length;i++){
      if(breaks[i]){flush(start,i);start=i;}
    }
    flush(start,points.length);
    return out;
  },[points,breaks,floor,az,el,ex,zoom,W,H]);

  /* Semantic vertical-speed colored track runs (CLB green / LVL cyan / DES amber) */
  const coloredRuns=useMemo(()=>{
    if(points.length<2) return [];
    const runs:{color:string;d:string}[]=[];
    const stride=Math.max(1,Math.ceil(points.length/360));
    const idx:number[]=[];
    for(let i=0;i<points.length;i+=stride) idx.push(i);
    if(idx[idx.length-1]!==points.length-1) idx.push(points.length-1);
    for(let k=1;k<idx.length;k++){
      const prev=idx[k-1],curr=idx[k];
      let broken=false;
      for(let m=prev+1;m<=curr;m++) if(breaks[m]){broken=true;break;}
      if(broken) continue;
      const o=observed[curr];
      let vs=o.verticalSpeed;
      if(!finite(vs)){
        const dt=(o.at-observed[prev].at)/60_000;
        vs=dt>0.001?((o.altitude??0)-(observed[prev].altitude??0))/dt:0;
      }
      const color=vsColor(vs);
      const seg='M'+at(points[prev])+' L'+at(points[curr]);
      const tail=runs[runs.length-1];
      if(tail&&tail.color===color) tail.d+=' '+seg;
      else runs.push({color,d:seg});
    }
    return runs;
  },[points,breaks,observed,az,el,ex,zoom,W,H]);

  /* Vertical altitude ticks on the back-left corner */
  const tickHeight=Math.abs(pixel({x:bounds.x0,y:bounds.y0,z:maxZ}).y-pixel({x:bounds.x0,y:bounds.y0,z:minZ}).y);
  const tickCount=Math.min(4,Math.floor(tickHeight/36));
  const ticks=el>72?[]:tickCount>0?Array.from({length:tickCount+1},(_,i)=>i/tickCount):[1];

  /* MCP selected altitude plane marker if within reasonable range of track */
  const mcpAlt=live&&finite(t.selectedAltitudeFeet)?t.selectedAltitudeFeet:null;
  const mcpZ=mcpAlt!=null&&points.length?(mcpAlt-originAlt)*0.0003048:null;
  const showMcp=mcpZ!=null&&mcpZ>=floor-padZ*1.5&&mcpZ<=ceil+padZ*1.5;

  /* Civil aviation nautical-mile scale bar */
  const rawKm=96/scale;
  const rawNm=rawKm/1.852;
  const order=10**Math.floor(Math.log10(Math.max(1e-4,rawNm)));
  const scaleNm=([5,2,1].find(n=>n*order<=rawNm)??1)*order;
  const scalePx=scaleNm*1.852*scale;
  const scaleLabel=scaleNm<0.25?fmt(scaleNm*1852,0)+' m':fmt(scaleNm,scaleNm<1?2:1)+' NM';

  /* Aircraft 3D attitude symbol + nose vector + data block */
  const tip=points.at(-1);
  const tipPx=tip?pixel(tip):null;
  const tipFloorPx=tip?pixel({...tip,z:floor}):null;
  const pose=live&&last&&history.at(-1)?.at===last.at&&finite(t.rollDegrees)&&finite(t.pitchDegrees)&&finite(t.headingDegrees)
    ?{roll:t.rollDegrees,pitch:t.pitchDegrees,heading:t.headingDegrees}:null;
  const acftSize=16/Math.max(scale,.0001);
  const projectBody=(pts:Vec3[])=>tip&&pose?pts.map(p=>{
    const v=aircraftToWorld(p,pose);
    return at({x:tip.x+v.x*acftSize,y:tip.y+v.y*acftSize,z:tip.z+v.z*acftSize/ex});
  }).join(' '):null;
  const planGlyph=projectBody(airlinerPlan);
  const finGlyph=projectBody(airlinerFin);
  const noseVec=tip&&pose?(()=>{
    const v=aircraftToWorld({x:4.4,y:0,z:0},pose);
    return {x:tip.x+v.x*acftSize,y:tip.y+v.y*acftSize,z:tip.z+v.z*acftSize/ex};
  })():null;

  /* Aircraft floating avionics data block */
  const tagPos=tipPx?{x:Math.min(W-162,Math.max(14,tipPx.x+20)),y:Math.min(H-78,Math.max(32,tipPx.y-44))}:null;
  const liveVs=live?t.verticalSpeedFpm:last?.verticalSpeed;
  const liveGs=live?t.groundSpeedKnots:last?.gs;

  /* Camera preset handlers */
  const setIso=()=>{setAz(40);setEl(28);setZoom(1);setPreset('iso');};
  const setTop=()=>{setAz(0);setEl(89);setZoom(1);setPreset('top');};
  const setProfile=()=>{setAz((trackBearing+90)%360);setEl(0);setZoom(1);setPreset('profile');};
  const adjustZoom=(delta:number)=>setZoom(z=>clampZoom(z+delta));
  const onWheel=(e:WheelEvent<SVGSVGElement>)=>{e.preventDefault();adjustZoom(e.deltaY<0?.18:-.18);};

  const cardinals:[string,Vec3,boolean][]=[
    ['N',{x:cx,y:bounds.y1+half*.08,z:floor},true],
    ['S',{x:cx,y:bounds.y0-half*.08,z:floor},false],
    ['E',{x:bounds.x1+half*.08,y:cy,z:floor},false],
    ['W',{x:bounds.x0-half*.08,y:cy,z:floor},false],
  ];
  const hudMode=preset==='top'?'TOP · NORTH UP':preset==='profile'?`PROFILE · HDG ${Math.round(trackBearing).toString().padStart(3,'0')}°`:`AZ ${Math.round(az).toString().padStart(3,'0')}° · EL ${Math.round(el)}°`;

  return <section className={embedded?'xmc-spatial-workbench xmc-spatial-embedded':'xmc-spatial-workbench'} aria-label="3D trajectory">
    <div className="xmc-panel-toolbar">
      {!embedded&&<h3>3D trajectory</h3>}
      <div className="xmc-segment" role="group" aria-label="Spatial history">
        {windows.map(([label,ms])=><button type="button" key={ms} aria-pressed={windowMs===ms} onClick={()=>setWindowMs(ms)}>{label}</button>)}
      </div>
      <div className="xmc-segment" role="group" aria-label="Camera">
        <button type="button" aria-pressed={preset==='iso'} onClick={setIso}>Iso</button>
        <button type="button" aria-pressed={preset==='top'} onClick={setTop}>Top</button>
        <button type="button" aria-pressed={preset==='profile'} onClick={setProfile}>Profile</button>
      </div>
      <div className="xmc-spatial-scale" role="group" aria-label="Vertical scale">
        <span className="xmc-spatial-scale-label">V-SCALE</span>
        <div className="xmc-segment">
          {scales.map(n=><button type="button" key={n} aria-pressed={ex===n} onClick={()=>setEx(n)}>{n}×</button>)}
        </div>
      </div>
    </div>
    <div className="xmc-spatial-canvas" ref={canvasRef}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Observed 3D track and aircraft orientation"
        onWheel={onWheel}
        onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;drag.current={x:e.clientX,y:e.clientY};setPreset('custom');setAz(a=>(a+dx*.4+360)%360);setEl(a=>Math.min(89,Math.max(0,a-dy*.4)));}}
        onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
        <defs>
          <clipPath id="xmc-spatial-clip"><rect width={W} height={H}/></clipPath>
          <linearGradient id="xmc-spatial-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#090b0e"/><stop offset="100%" stopColor="#0e1014"/>
          </linearGradient>
          <linearGradient id="xmc-curtain-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#56ccf2" stopOpacity=".24"/><stop offset="100%" stopColor="#56ccf2" stopOpacity=".02"/>
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill="url(#xmc-spatial-bg)"/>
        <g clipPath="url(#xmc-spatial-clip)">
          {/* Reference ground plane grid */}
          {Array.from({length:11},(_,i)=>{
            const f=i/10,major=i===0||i===5||i===10;
            const x=bounds.x0+(bounds.x1-bounds.x0)*f,y=bounds.y0+(bounds.y1-bounds.y0)*f;
            return <g key={i} stroke={major?'#282c35':'#181b21'} strokeWidth={major?'1.1':'0.85'}>
              <path d={line({x,y:bounds.y0,z:floor},{x,y:bounds.y1,z:floor})}/>
              <path d={line({x:bounds.x0,y,z:floor},{x:bounds.x1,y,z:floor})}/>
            </g>;
          })}
          {/* Cardinal compass labels on ground edges */}
          {cardinals.map(([lbl,pt,north])=>{
            const q=pixel(pt);
            return <text key={lbl} x={q.x} y={q.y+4} textAnchor="middle" fontSize="11" fontWeight={north?'700':'600'} fill={north?'#56ccf2':'#6c8094'}>{lbl}</text>;
          })}
          {points.length>0&&<>
            {/* Translucent altitude curtain */}
            {curtains.map((d,i)=><path key={i} d={d} fill="url(#xmc-curtain-grad)" stroke="none"/>)}
            {/* Ground shadow track */}
            <path d={groundTrace} stroke="#4e697d" strokeWidth="1.4" strokeDasharray="5 4" fill="none"/>
            {/* Sparse vertical reference drop-lines */}
            {points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/28))===0).map((p,i)=>
              <path key={i} d={line({...p,z:floor},p)} stroke="#2e4a5c" strokeWidth="0.9" strokeDasharray="2 4" fill="none"/>
            )}
            {/* MCP Selected Altitude reference line */}
            {showMcp&&mcpZ!=null&&<g>
              <path d={line({x:bounds.x0,y:bounds.y0,z:mcpZ},{x:bounds.x1,y:bounds.y0,z:mcpZ})} stroke="#d66efd" strokeWidth="1.1" strokeDasharray="5 4" opacity=".75"/>
              <path d={line({x:bounds.x0,y:bounds.y0,z:mcpZ},{x:bounds.x0,y:bounds.y1,z:mcpZ})} stroke="#d66efd" strokeWidth="1.1" strokeDasharray="5 4" opacity=".75"/>
              {(()=>{const mp=pixel({x:bounds.x0,y:bounds.y0,z:mcpZ});return <text x={mp.x-8} y={mp.y+3} textAnchor="end" fill="#e19cff" fontSize="10" fontWeight="600">MCP {fmtAlt(mcpAlt)}</text>;})()}
            </g>}
            {/* Vertical altitude axis & ticks */}
            {el<=72&&<path d={line({x:bounds.x0,y:bounds.y0,z:floor},{x:bounds.x0,y:bounds.y0,z:ceil})} stroke="#2d323c" strokeWidth="1"/>}
            {ticks.map(f=>{
              const z=minZ+(maxZ-minZ)*f;
              const p=pixel({x:bounds.x0,y:bounds.y0,z});
              return <g key={f}>
                <path d={line({x:bounds.x0,y:bounds.y0,z},{x:bounds.x0,y:bounds.y0+(bounds.y1-bounds.y0)*.03,z})} stroke="#7a90a4"/>
                <text x={p.x-8} y={p.y+3} textAnchor="end" fill="#93a7ba" fontSize="10.5">{fmtAlt(originAlt+z/.0003048)}</text>
              </g>;
            })}
            {/* Semantic CLB/LVL/DES colored 3D flight path */}
            {coloredRuns.map((run,i)=><g key={i}>
              <path d={run.d} stroke="#071018" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity=".75"/>
              <path d={run.d} stroke={run.color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            </g>)}
            {/* Aircraft vertical plumb line & ground target */}
            {tip&&tipFloorPx&&<g>
              <path d={line({...tip,z:floor},tip)} stroke="#f5d08a" strokeWidth="1.2" strokeDasharray="3 3" opacity=".85"/>
              <circle cx={tipFloorPx.x} cy={tipFloorPx.y} r="6.5" fill="none" stroke="#f5d08a" strokeWidth="1.1" opacity=".7"/>
              <circle cx={tipFloorPx.x} cy={tipFloorPx.y} r="2.2" fill="#f5d08a"/>
            </g>}
            {/* Forward heading / pitch velocity vector */}
            {tip&&noseVec&&<path d={line(tip,noseVec)} stroke="#8ee7ff" strokeWidth="1.4" strokeDasharray="4 3" opacity=".9"/>}
            {/* Commercial airliner 3D silhouette */}
            {tip&&(planGlyph
              ?<g>
                <polygon points={planGlyph} fill="#f0c879" stroke="#fff4d6" strokeWidth="1.2" strokeLinejoin="round"/>
                {finGlyph&&<polygon points={finGlyph} fill="#d8a247" stroke="#fff4d6" strokeWidth="1" strokeLinejoin="round"/>}
              </g>
              :<circle cx={tipPx!.x} cy={tipPx!.y} r="5.5" fill="#f0c879" stroke="#fff4d6" strokeWidth="1.2"/>
            )}
            {/* Floating civil avionics data block */}
            {tipPx&&tagPos&&<g>
              <line x1={tipPx.x} y1={tipPx.y} x2={tagPos.x} y2={tagPos.y+18} stroke="#6f879c" strokeWidth="1" strokeDasharray="2 2"/>
              <rect x={tagPos.x} y={tagPos.y} width="148" height="38" rx="4" fill="#0c0e12" fillOpacity=".92" stroke="#2c313b" strokeWidth="1"/>
              <text x={tagPos.x+8} y={tagPos.y+15} fill="#edf3f8" fontSize="11" fontWeight="650">{(live&&t.aircraftIcao?t.aircraftIcao:'ACFT')+' · '+fmtAlt(last?.altitude)}</text>
              <text x={tagPos.x+8} y={tagPos.y+30} fill={vsColor(liveVs)} fontSize="10.5" fontWeight="550">{'GS '+fmt(liveGs,0)+' kt · '+fmtVs(liveVs)}</text>
            </g>}
          </>}
          {!points.length&&<g>
            <circle cx={W/2} cy={H/2} r="42" fill="none" stroke="#232730" strokeWidth="1" strokeDasharray="4 4"/>
            <line x1={W/2-14} y1={H/2} x2={W/2+14} y2={H/2} stroke="#343a46" strokeWidth="1"/>
            <line x1={W/2} y1={H/2-14} x2={W/2} y2={H/2+14} stroke="#343a46" strokeWidth="1"/>
            <rect x={W/2-136} y={H/2-26} width="272" height="52" rx="5" fill="#0d0f13" fillOpacity=".92" stroke="#282d36"/>
            <text x={W/2} y={H/2-3} textAnchor="middle" fill="#eef2f8" fontSize="13" fontWeight="600" letterSpacing=".04em">Awaiting position data</text>
            <text x={W/2} y={H/2+15} textAnchor="middle" fill="#9aa3b2" fontSize="9.5" letterSpacing=".08em">3D PATH STANDBY</text>
          </g>}
        </g>
        {/* Top-left avionics HUD status */}
        <text x="14" y="22" fill="#b0b8c6" fontSize="10.5" fontWeight="600" letterSpacing=".06em">{hudMode} · V×{ex}</text>
        {/* Bottom-left ENU triad + climb/level/descent legend */}
        <g transform={`translate(46 ${H-54})`}>
          {([{x:1,y:0,z:0,label:'E',color:'#56ccf2'},{x:0,y:1,z:0,label:'N',color:'#7dd3fc'},{x:0,y:0,z:1/ex,label:'UP',color:'#f5b041'}]).map(({label,color,...p})=>{
            const q=project(p);
            return <g key={label}><line x2={q.x*24} y2={q.y*24} stroke={color} strokeWidth="1.7"/><text x={q.x*32} y={q.y*32+3} fontSize="9.5" fontWeight="600" fill={color} textAnchor="middle">{label}</text></g>;
          })}
        </g>
        <g transform={`translate(102 ${H-16})`} fontSize="10" fontWeight="600">
          <circle cx="0" cy="-3.5" r="3" fill="#7dd3fc"/><text x="7" y="0" fill="#b6becb">CLB</text>
          <circle cx="44" cy="-3.5" r="3" fill="#56ccf2"/><text x="51" y="0" fill="#b6becb">LVL</text>
          <circle cx="88" cy="-3.5" r="3" fill="#f5b041"/><text x="95" y="0" fill="#b6becb">DES</text>
          {showMcp&&<><line x1="132" y1="-3.5" x2="144" y2="-3.5" stroke="#d66efd" strokeWidth="1.5" strokeDasharray="3 2"/><text x="149" y="0" fill="#d8a2f5">MCP</text></>}
        </g>
        {/* Bottom-right nautical mile scale bar + sample count */}
        {points.length>0&&<g transform={`translate(${W-16-scalePx} ${H-38})`} stroke="#8ea4b8" fill="#b6becb">
          <path d={`M0 -4 V4 M0 0 H${scalePx} M${scalePx} -4 V4`} fill="none" strokeWidth="1.2"/>
          <text x={scalePx/2} y="-8" textAnchor="middle" fontSize="10" fontWeight="600" stroke="none">{scaleLabel}</text>
        </g>}
        <text x={W-16} y={H-16} textAnchor="end" fontSize="10" fill="#9aa3b2">{'MSL · '+observed.length+' PTS'}</text>
      </svg>
      <div className="xav-controls xmc-spatial-controls">
        <button type="button" title="Zoom in" onClick={()=>adjustZoom(.22)}>+</button>
        <button type="button" title="Zoom out" onClick={()=>adjustZoom(-.22)}>−</button>
        <button type="button" title="Reset isometric view" onClick={setIso}>⌖</button>
      </div>
    </div>
    {!embedded&&<div className="xmc-spatial-values">
      {[['Samples',observed.length],['MSL',fmtAlt(last?.altitude)],['AGL',fmt(live?t.aglFeet:null,0)+' ft'],['Heading',fmt(live?t.headingDegrees:null,0)+'°'],['VS',fmtVs(liveVs)],['GS',fmt(liveGs,0)+' kt']].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}
    </div>}
  </section>;
}
