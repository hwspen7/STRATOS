import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import type { FlightTelemetry } from '@xplane/shared';
import type { HistoryPoint } from '../../hooks/useTelemetryHistory';
import { CHART_MODES, bearingDegrees, clampZoom, deltaWorldX, isLikelyFaaCoverage, project, unproject, validGeo, visibleTiles, type AviationChartMode, type GeoPoint } from '../../telemetry/navigation/aviationMap';
import '../../styles/flight-deck/aviation-chart.css';

interface Props { routeTrack?:number; t: Pick<FlightTelemetry,'latitudeDegrees'|'longitudeDegrees'|'headingDegrees'|'flightPathDegrees'>; initialMode?: AviationChartMode; history: Pick<HistoryPoint,'at'|'latitude'|'longitude'>[]; live: boolean }
const valid = (x:number|null|undefined):x is number=>typeof x==='number'&&Number.isFinite(x);
const fmt=(x:number|null|undefined,digits=2)=>valid(x)?x.toFixed(digits):'—';

export function AviationChart({t,history,live,routeTrack,initialMode='vfr'}:Props) {
  const aircraft=live && validGeo(t.latitudeDegrees,t.longitudeDegrees)
    ? {latitude:t.latitudeDegrees!,longitude:t.longitudeDegrees!} : null;
  const [mode,setMode]=useState<AviationChartMode>(initialMode);
  const [zoom,setZoom]=useState(()=>{
    if (routeTrack==null || !aircraft) return 10;
    const origin=project(aircraft.latitude,aircraft.longitude,10);
    let span=1;
    for (const p of history) {
      if (!validGeo(p.latitude,p.longitude)) continue;
      const pt=project(p.latitude!,p.longitude!,10);
      span=Math.max(span,Math.abs(deltaWorldX(pt.x,origin.x,10))/170,Math.abs(pt.y-origin.y)/110);
    }
    return clampZoom(initialMode,10-Math.ceil(Math.log2(span)));
  });
  const [follow,setFollow]=useState(true);
  const [center,setCenter]=useState<GeoPoint|null>(null);
  const [dimensions,setDimensions]=useState({width:480,height:250});
  const [failed,setFailed]=useState(false);
  const viewport=useRef<HTMLDivElement|null>(null);
  const drag=useRef<{x:number;y:number;center:GeoPoint;active:boolean}|null>(null);
  const localCenter=follow && aircraft ? aircraft : center;
  const chart=CHART_MODES.find(c=>c.id===mode)!;
  const z=clampZoom(mode,zoom);
  const canDraw=localCenter!==null&&validGeo(localCenter.latitude,localCenter.longitude);
  const coverage=aircraft&&isLikelyFaaCoverage(aircraft.latitude,aircraft.longitude);

  useEffect(()=>{if(aircraft && !center) setCenter(aircraft);},[aircraft?.latitude,aircraft?.longitude,center]);
  useEffect(()=>{
    const element=viewport.current;
    if(!element || typeof ResizeObserver==='undefined') return;
    const resize=new ResizeObserver(([entry])=>{
      if(!entry) return;
      const width=Math.round(entry.contentRect.width),height=Math.round(entry.contentRect.height);
      setDimensions(old=>old.width===width && old.height===height?old:{width,height});
    });
    resize.observe(element);
    return ()=>resize.disconnect();
  },[]);
  const tiles=useMemo(()=>canDraw&&localCenter?visibleTiles(mode,localCenter,z,dimensions.width,dimensions.height):[],[mode,localCenter?.latitude,localCenter?.longitude,z,dimensions.width,dimensions.height]);
  const centerPixels=canDraw&&localCenter?project(localCenter.latitude,localCenter.longitude,z):null;
  const screen=(latitude:number,longitude:number)=>{
    if(!centerPixels) return {x:0,y:0};
    const pt=project(latitude,longitude,z);
    return {x:dimensions.width/2+deltaWorldX(pt.x,centerPixels.x,z), y:dimensions.height/2+pt.y-centerPixels.y};
  };
  const trace=history.filter(p=>validGeo(p.latitude,p.longitude));
  const lastObserved=trace.at(-1);
  const lastMoving=lastObserved?[...trace].reverse().slice(1).find(p=>
    Math.abs(p.latitude!-lastObserved.latitude!)+Math.abs(p.longitude!-lastObserved.longitude!)>0.00005):undefined;
  const observedTrack=lastObserved&&lastMoving?bearingDegrees(
    {latitude:lastMoving.latitude!,longitude:lastMoving.longitude!},
    {latitude:lastObserved.latitude!,longitude:lastObserved.longitude!}):null;
  let track=''; let last: {x:number;y:number;at:number}|null=null;
  for(const p of trace) {
    const q=screen(p.latitude!,p.longitude!);
    if(!Number.isFinite(q.x)||!Number.isFinite(q.y)) continue;
    track+=`${last && (routeTrack!=null || p.at-last.at<=1000) && Math.abs(q.x-last.x)<(routeTrack!=null?128*2**z:dimensions.width/2)?'L':'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)} `;
    last={...q,at:p.at};
  }
  const aircraftScreen=aircraft?screen(aircraft.latitude,aircraft.longitude):null;
  // Keep an earth-referenced plot and a distance scale even if every XYZ tile fails.
  const grid = failed && centerPixels && localCenter ? {
    left: Math.floor((centerPixels.x-dimensions.width/2)/128)*128,
    top: Math.floor((centerPixels.y-dimensions.height/2)/128)*128,
    metresPerPixel: 40075016.686*Math.cos(localCenter.latitude*Math.PI/180)/(256*2**z),
  } : null;
  const updateMode=(next:AviationChartMode)=>{setMode(next);setFailed(false);setZoom(v=>clampZoom(next,v));};
  const adjustZoom=(delta:number)=>{setFailed(false);setZoom(old=>clampZoom(mode,old+delta));};
  const onWheel=(e:WheelEvent<HTMLDivElement>)=>{e.preventDefault();adjustZoom(e.deltaY<0?1:-1);};
  const pointerDown=(e:PointerEvent<HTMLDivElement>)=>{
    if(e.button!==0||!localCenter) return;
    setFollow(false);
    setCenter(localCenter);
    drag.current={x:e.clientX,y:e.clientY,center:localCenter,active:true};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const pointerMove=(e:PointerEvent<HTMLDivElement>)=>{
    if(!drag.current?.active) return;
    const base=project(drag.current.center.latitude,drag.current.center.longitude,z);
    const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;
    setCenter(unproject(base.x-dx,base.y-dy,z));
  };
  const pointerUp=(e:PointerEvent<HTMLDivElement>)=>{
    drag.current=null;
    if(e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  return <div className="xav-chart">
    <div className="xav-mode-row" role="group" aria-label="Aeronautical chart layers">
      {CHART_MODES.map(c=><button key={c.id} type="button" aria-pressed={mode===c.id} className={mode===c.id?'selected':''} onClick={()=>updateMode(c.id)}>{c.label}</button>)}
    </div>
    <div className="xav-map" ref={viewport} onWheel={onWheel} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
      {canDraw&&tiles.map(tile=><img key={tile.id} src={tile.src} style={{left:tile.left,top:tile.top}} alt="" draggable={false} decoding="async" onError={e=>{e.currentTarget.hidden=true; e.currentTarget.style.display="none";setFailed(true);}}/>)}
      {canDraw&&<svg className="xav-track" viewBox={`0 0 ${dimensions.width} ${dimensions.height}`} preserveAspectRatio="none" aria-label="Observed aircraft position and recorded ground track">
        {grid && centerPixels && <g fill="#8e97a8" fontSize="10" strokeWidth="1">
          {Array.from({length:Math.ceil(dimensions.width/128)+1},(_,i)=>{
            const px = grid.left+i*128, x = px-centerPixels.x+dimensions.width/2;
            return <g key={i}><path d={`M${x} 0v${dimensions.height}`} stroke="#3b4354" opacity=".3"/>
              {x>4 && x<dimensions.width-90 && <text x={x+4} y={15}>{unproject(px,centerPixels.y,z).longitude.toFixed(3)}°</text>}</g>;
          })}
          {Array.from({length:Math.ceil(dimensions.height/128)+1},(_,i)=>{
            const py = grid.top+i*128, y = py-centerPixels.y+dimensions.height/2;
            return <g key={i}><path d={`M0 ${y}h${dimensions.width}`} stroke="#3b4354" opacity=".3"/>
              {y>35 && y<dimensions.height-45 && <text x={5} y={y-4}>{unproject(centerPixels.x,py,z).latitude.toFixed(3)}°</text>}</g>;
          })}
          {aircraftScreen && [60,120].map(r=><g key={r}>
            <circle cx={aircraftScreen.x} cy={aircraftScreen.y} r={r} fill="none" stroke="#3b4354" strokeDasharray="4 5"/>
            <text x={aircraftScreen.x+5} y={aircraftScreen.y-r-4}>{(grid.metresPerPixel*r/1852).toPrecision(2)} NM</text>
          </g>)}
        </g>}
        <defs>
          <linearGradient id="xav-ice-track" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8"/>
            <stop offset="52%" stopColor="#38bdf8"/>
            <stop offset="100%" stopColor="#7dd3fc"/>
          </linearGradient>
        </defs>
        <path d={track} fill="none" stroke="#050608" strokeWidth="4.8" strokeLinejoin="round" strokeLinecap="round" opacity=".85"/>
        <path d={track} fill="none" stroke="url(#xav-ice-track)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>
        {aircraftScreen&&<g transform={`translate(${aircraftScreen.x} ${aircraftScreen.y}) rotate(${valid(t.headingDegrees)?t.headingDegrees:0})`}>
          <path d="M0 -15.5L-13.5 11.5L-1.4 5.6L-4.6 14.8L0 11.6L4.6 14.8L1.4 5.6L13.5 11.5Z" fill="#050608" stroke="#050608" strokeWidth="3.2" strokeLinejoin="round" opacity=".9"/>
          <path d="M-0.7 -15L-13 11L-1.5 5.4Z" fill="#ffffff"/>
          <path d="M0.7 -15L13 11L1.5 5.4Z" fill="#94a3b8"/>
          <path d="M0 5.4L-4.2 14.2L0 11.2L4.2 14.2Z" fill="#e2e8f0"/>
          <circle cx="0" cy="-2.2" r="1.7" fill="#7dd3fc"/>
        </g>}
      </svg>}
      <div className="xav-controls">
        <button type="button" title="Zoom in" onPointerDown={(e:PointerEvent<HTMLButtonElement>)=>e.stopPropagation()} onClick={()=>adjustZoom(1)}>+</button>
        <button type="button" title="Zoom out" onPointerDown={(e:PointerEvent<HTMLButtonElement>)=>e.stopPropagation()} onClick={()=>adjustZoom(-1)}>−</button>
        <button type="button" title="Follow aircraft" aria-pressed={follow} className={follow?'selected':''} onPointerDown={(e:PointerEvent<HTMLButtonElement>)=>e.stopPropagation()} onClick={()=>{if(aircraft){setFollow(true);setCenter(aircraft);}}}>⌖</button>
      </div>
      {!canDraw && <div className="xav-empty">NO POS DATA</div>}
      {mode!=='street'&&aircraft&&!coverage&&<div className="xav-notice">FAA: US coverage</div>}
      {failed&&<div className="xav-notice xav-network">Chart coverage incomplete · Coordinate grid enabled</div>}
      <div className="xav-attribution">{chart.attribution} · NOT FOR NAVIGATION</div>
      {canDraw&&<div className="xav-zoom-label">Z{z} · {follow?'FOLLOW':'FREE PAN'}</div>}
    </div>
    <div className="xav-readout"><span>LAT {fmt(aircraft?.latitude,5)}°</span><span>LON {fmt(aircraft?.longitude,5)}°</span><span>TRK {fmt(live?(routeTrack??observedTrack):null,1)}°</span><span>{trace.length} PTS</span></div>
  </div>;
}
